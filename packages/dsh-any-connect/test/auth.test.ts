import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  defaultDesktopAuthCandidates,
  defaultZCodeDesktopCandidates,
  desktopAuthCandidatesFor,
  parseWorkBuddyAuth,
  parseZCodeAuth,
  WorkBuddyCredentialStore,
  WORKBUDDY_AUTH_FILE_ENV,
  type WorkBuddyCredential,
} from '../src/auth.js'
import { AI_VARIANT, CN_VARIANT, electronProfileFor, ZCODE_VARIANT } from '../src/variants.js'
import {
  defaultWorkBuddyElectronPath,
  WORKBUDDY_ELECTRON_BIN_ENV,
} from '../src/desktop-credential-protection.js'
import { openStandaloneStateStore } from '../src/state-store.js'
import { isWsl } from '../src/wsl.js'
import type { WorkBuddyStoreOptions } from '../src/auth-types.js'

function baseCredential(): WorkBuddyCredential {
  return {
    accessToken: 'base-at',
    refreshToken: 'base-rt',
    expiresAtMs: Date.now() + 3600_000,
    domain: 'www.workbuddy.cn',
    uid: 'uid-domain',
    source: 'dsh',
  }
}

async function existsAny(path: string): Promise<boolean> {
  try {
    await readFile(path, 'utf8')
    return true
  } catch {
    return false
  }
}

// node:os's ESM namespace rejects vi.spyOn (non-configurable), so homedir is
// mocked at the module level; unset state falls through to the real one.
const fakeOs = vi.hoisted(() => ({
  home: undefined as string | undefined,
  release: undefined as string | undefined,
}))
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>()
  return {
    ...actual,
    homedir: () => fakeOs.home ?? actual.homedir(),
    release: () => fakeOs.release ?? actual.release(),
  }
})

const CLEANUP: (() => Promise<void>)[] = []

afterEach(async () => {
  await Promise.all(CLEANUP.splice(0).map(clean => clean()))
})

function nestedDoc(expiresAt: number): string {
  return JSON.stringify({
    auth: { accessToken: 'at', refreshToken: 'rt', expiresAt, domain: 'www.codebuddy.cn' },
    account: { uid: 'uid-1', enterpriseId: 'ent-1', nickname: '昵称' },
  })
}

describe('parseWorkBuddyAuth', () => {
  it('reads the desktop nested form with millisecond expiry', () => {
    const credential = parseWorkBuddyAuth(nestedDoc(1_792_128_236_868))
    expect(credential?.accessToken).toBe('at')
    expect(credential?.refreshToken).toBe('rt')
    expect(credential?.expiresAtMs).toBe(1_792_128_236_868)
    expect(credential?.uid).toBe('uid-1')
    expect(credential?.enterpriseId).toBe('ent-1')
    expect(credential?.nickname).toBe('昵称')
  })

  it('normalizes second-precision expiry to milliseconds', () => {
    const credential = parseWorkBuddyAuth(nestedDoc(1_792_128_236))
    expect(credential?.expiresAtMs).toBe(1_792_128_236_000)
  })

  it('reads the flat panel form', () => {
    const credential = parseWorkBuddyAuth(JSON.stringify({
      accessToken: 'at',
      refreshToken: 'rt',
      expiresAt: 0,
      domain: '',
      uid: 'uid-2',
    }))
    expect(credential?.accessToken).toBe('at')
    expect(credential?.uid).toBe('uid-2')
    expect(credential?.expiresAtMs).toBe(0)
  })

  it('rejects documents without an access token', () => {
    expect(parseWorkBuddyAuth('{}')).toBeUndefined()
    expect(parseWorkBuddyAuth('not json')).toBeUndefined()
    expect(parseWorkBuddyAuth(JSON.stringify({ auth: { refreshToken: 'rt' } }))).toBeUndefined()
  })
})


describe('WorkBuddyCredentialStore', () => {
  it('serves a fresh desktop credential without refreshing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() + 3600_000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshes += 1
        return { accessToken: 'new' }
      },
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at', source: 'desktop' })
    expect(refreshes).toBe(0)
  })

  it('refreshes an expiring credential, persists the copy, and serves it next', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    const own = join(dir, 'own.json')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: own,
      refresh: async () => {
        refreshes += 1
        return { accessToken: 'fresh', refreshToken: 'rt2', expiresInSec: 3600 }
      },
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh', source: 'dsh' })
    const saved = JSON.parse(await readFile(own, 'utf8')) as { version: number, credential: { accessToken: string } }
    expect(saved.version).toBe(1)
    expect(saved.credential.accessToken).toBe('fresh')
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh' })
    // 副本读回时必须带正确的过期时间:字段名不对称曾让副本读回
    // expiresAtMs=0、needsRefresh 恒真,第二次 resolve 仍会刷新。
    expect(refreshes).toBe(1)
  })

  it('still returns a not-yet-expired token when refresh fails', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() + 60_000))
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refreshMarginMs: 5 * 60_000,
      refresh: async () => {
        throw new Error('refresh endpoint down')
      },
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at' })
  })

  it('fast-fails an expired token inside the refresh-failure backoff window, then retries after it', async () => {
    // 过期侧退避回归:节流窗口此前只对未过期 token 生效,刷新端点故障 +
    // token 已过期的组合下,每条请求都会串行等一次刷新失败。失败后的窗口内
    // 必须快速失败,窗口过后才允许再次尝试。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshes += 1
        throw new Error('refresh endpoint down')
      },
    })
    // 第一次:token 已过期,尝试刷新并失败(异常上抛)。
    await expect(store.resolve()).rejects.toThrow(/token refresh failed and the access token is expired/)
    expect(refreshes).toBe(1)
    // 退避窗口内:快速失败,不再打刷新端点。
    await expect(store.resolve()).rejects.toThrow(/refresh failed recently/)
    expect(refreshes).toBe(1)
    // 窗口过后:允许再试(再次失败同样上抛)。
    vi.useFakeTimers()
    try {
      vi.setSystemTime(Date.now() + 31_000)
      await expect(store.resolve()).rejects.toThrow(/token refresh failed and the access token is expired/)
      expect(refreshes).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('fails loudly when nothing is signed in', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: join(dir, 'missing.info'),
      ownPath: join(dir, 'own.json'),
      refresh: async credential => ({ accessToken: credential.accessToken }),
    })
    await expect(store.resolve()).rejects.toThrow(/no signed-in WorkBuddy account/)
  })

  it('keeps a refreshed token in memory when saving the owned copy fails', async () => {
    // H4 回归:上游可能把 refresh token 轮换为一次性新值,落盘失败时若退回
    // 磁盘旧副本,下一次刷新必然 session_dead;刷新成果必须保留在内存里,
    // 且告警要说清是「落盘失败」而非「上游刷新失败」。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    // ownPath 落在普通文件之下:withFileLock 建锁文件即失败(ENOTDIR),
    // 原子写必然走不出去;logout 的 force rm 对不存在路径无害。
    const own = join(dir, 'plain-file', 'own.json')
    await writeFile(join(dir, 'plain-file'), 'x')
    const warnings: string[] = []
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: own,
      onWarning: message => warnings.push(message),
      refresh: async () => {
        refreshes += 1
        return { accessToken: 'fresh', refreshToken: 'rt2', expiresInSec: 3600 }
      },
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh', refreshToken: 'rt2' })
    expect(warnings.some(w => w.includes('saving the plugin-owned copy failed')), '告警报告落盘失败').toBe(true)
    expect(await readFile(own, 'utf8').then(() => true, () => false), '目录路径不产生副本文件').toBe(false)
    // 内存兜底生效:后续请求不再刷新(也不丢轮换后的 refresh token)
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh' })
    expect(refreshes).toBe(1)
  })
  it('waits for an in-flight refresh before deleting the owned copy on logout', async () => {
    // 回归:logout 与在途刷新并发时,refreshNow 成功路径会无条件把刷新
    // 结果 saveOwn 回插件自有副本——不等刷新结束就删文件,「登出」会被
    // 随后落盘的刷新成果原样复活(文件回来,用户表现为仍登录)。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    let releaseRefresh: (() => void) | undefined
    let refreshStarted = false
    // 用「清凭据的调用」当 logout 走到哪一步的确定性观测点（见下面的断言）。
    let clearCalled = false
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshStarted = true
        await new Promise<void>(resolve => { releaseRefresh = resolve })
        return { accessToken: 'fresh', refreshToken: 'rt2', expiresInSec: 3600 }
      },
      state: {
        read: async () => undefined,
        write: async () => {},
        clear: async () => { clearCalled = true },
      },
    })
    const resolvePromise = store.resolve()
    await vi.waitFor(() => { expect(refreshStarted).toBe(true) }, { timeout: 5000 })
    const logoutPromise = store.logout()
    // logout 必须挂在在途刷新上：刷新未完成前它不该开始清凭据。判据是
    // **同步可见的副作用**而不是「睡 20ms 后断言没发生」（RULE-084 禁止
    // 墙钟负向断言）：logout 在进入 stateStore.clear 之前没有任何 await 点
    // （唯一的等待就是 await inflight），所以不等在途刷新的实现会在调用当拍
    // 就置位 clearCalled；等待 inflight 的实现则一直停在那个 await 上。
    expect(clearCalled, '刷新未落定前 logout 不得开始清凭据').toBe(false)
    releaseRefresh?.()
    await logoutPromise
    await resolvePromise
    expect(clearCalled).toBe(true)
    // 刷新成果曾写回 ownPath(saveOwn),但 logout 等它结束后删除——
    // 终态必须是文件不存在,而不是被刷新成果复活。
    const ownExists = await readFile(join(dir, 'own.json'), 'utf8').then(() => true, () => false)
    expect(ownExists, '登出后插件自有副本不得复活').toBe(false)
  })
  it('shares one refresh across concurrent resolves (single-flight)', async () => {
    // 回归钉死:30s 节流依赖 lastRefreshAttemptMs,而它在刷新完成后才写入
    // ——防不住并发首击,inflight ??= 单飞是唯一防重闸。单飞失效 = 刷新
    // 端点双打;上游做一次性 refresh token 轮换时第二个并发请求必用旧
    // token 失败(H4 同类场景)。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshes += 1
        return { accessToken: 'fresh', refreshToken: 'rt2', expiresInSec: 3600 }
      },
    })
    const [a, b] = await Promise.all([store.resolve(), store.resolve()])
    expect(refreshes, '并发 resolve 只允许一次刷新').toBe(1)
    expect(a).toBe(b)
  })

  it('does not re-refresh on every request when the upstream omits expiresIn', async () => {
    // H5 回归:缺 expiresIn 时沿用旧过期时间会让 needsRefresh 恒真,
    // 每条请求都打一次刷新端点;必须按保守下限外推。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshes += 1
        return { accessToken: 'fresh' }
      },
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh' })
    const served = await store.resolve()
    expect(served.accessToken).toBe('fresh')
    expect(refreshes).toBe(1)
    expect(served.expiresAtMs).toBeGreaterThan(Date.now() + 60_000)
  })

  it('throttles refreshes for very short-lived tokens within the window', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() - 1000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshes += 1
        return { accessToken: `fresh-${refreshes}`, expiresInSec: 5 }
      },
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh-1' })
    // token 未过期 + 30s 节流窗口内:不再次刷新
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'fresh-1' })
    expect(refreshes).toBe(1)
  })

  it('throttles refresh attempts when the refresh endpoint keeps failing', async () => {
    // 失败侧回归:token 在 margin 内(还剩 4 分钟)但刷新端点持续故障时,
    // 失败也必须计入节流窗口——否则每条请求都会打一次刷新端点(与「极短
    // 有效期打爆端点」同构,只是发生在失败侧)。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, nestedDoc(Date.now() + 240_000))
    let refreshes = 0
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async () => {
        refreshes += 1
        throw new Error('refresh endpoint down')
      },
    })
    // 首次:尝试刷新,失败但 token 仍可复用(>30s 寿命)。
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at' })
    expect(refreshes).toBe(1)
    // 30s 节流窗口内:不再尝试,直接返回现值。
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at' })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at' })
    expect(refreshes).toBe(1)
  })

  it('applies a desktop-path repoint on the next read', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const first = join(dir, 'workbuddy-a.info')
    const second = join(dir, 'workbuddy-b.info')
    await writeFile(first, nestedDoc(Date.now() + 3600_000))
    await writeFile(second, JSON.stringify({
      auth: { accessToken: 'at-b', refreshToken: 'rt', expiresAt: Date.now() + 7200_000, domain: '' },
      account: { uid: 'uid-b', nickname: 'B' },
    }))
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: first,
      ownPath: join(dir, 'own.json'),
      refresh: async credential => ({ accessToken: credential.accessToken }),
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at' })
    store.setDesktopPath(second)
    expect(store.desktopAuthPath()).toBe(second)
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at-b', nickname: 'B' })
  })

  it('treats a blank authFile repoint as no override and returns to platform probing', async () => {
    // 回归：settings 文档把未设置的 authFile 物化成空串，onChange 会把它原样
    // 传给 setDesktopPath——空串曾把探测路径钉死为单个空路径，插件整体变成
    // signed-out，设置页卡片因此消失。
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: join(dir, 'explicit.info'),
      ownPath: join(dir, 'own.json'),
      refresh: async credential => ({ accessToken: credential.accessToken }),
    })
    store.setDesktopPath('')
    expect(store.desktopAuthPath()).toBe(defaultDesktopAuthCandidates()[0])
    expect(store.desktopAuthPath()).not.toBe('')
    store.setDesktopPath('   ')
    expect(store.desktopAuthPath()).toBe(defaultDesktopAuthCandidates()[0])
  })
})

/** Run the case body as win32 with the given home; restore on exit. */
async function asWindows<T>(home: string, run: () => Promise<T>): Promise<T> {
  const savedPlatform = process.platform
  const savedEnv = process.env[WORKBUDDY_AUTH_FILE_ENV]
  delete process.env[WORKBUDDY_AUTH_FILE_ENV]
  fakeOs.home = home
  Object.defineProperty(process, 'platform', { value: 'win32', configurable: true })
  try {
    return await run()
  } finally {
    Object.defineProperty(process, 'platform', { value: savedPlatform, configurable: true })
    fakeOs.home = undefined
    if (savedEnv === undefined) delete process.env[WORKBUDDY_AUTH_FILE_ENV]
    else process.env[WORKBUDDY_AUTH_FILE_ENV] = savedEnv
  }
}

/** Run the case body as WSL with the given home/env; restore on exit. */
async function asWsl<T>(options: {
  home: string
  env?: Partial<Record<'APPDATA' | 'LOCALAPPDATA' | 'USERPROFILE', string>>
}, run: () => Promise<T>): Promise<T> {
  const savedPlatform = process.platform
  const savedEnv = Object.fromEntries(
    ['APPDATA', 'LOCALAPPDATA', 'USERPROFILE', 'WSL_DISTRO_NAME', 'WSL_INTEROP']
      .map(name => [name, process.env[name]]),
  )
  Object.defineProperty(process, 'platform', { value: 'linux', configurable: true })
  fakeOs.home = options.home
  fakeOs.release = '6.6.87.2-microsoft-standard-WSL2'
  delete process.env['APPDATA']
  delete process.env['LOCALAPPDATA']
  delete process.env['USERPROFILE']
  delete process.env['WSL_DISTRO_NAME']
  delete process.env['WSL_INTEROP']
  Object.assign(process.env, options.env)
  try {
    return await run()
  } finally {
    Object.defineProperty(process, 'platform', { value: savedPlatform, configurable: true })
    fakeOs.home = undefined
    fakeOs.release = undefined
    for (const [name, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

/** Run the case body as native Linux (non-WSL); restore on exit. */
async function asLinux<T>(home: string, run: () => Promise<T>): Promise<T> {
  const savedPlatform = process.platform
  const savedEnv = Object.fromEntries(
    ['APPDATA', 'LOCALAPPDATA', 'USERPROFILE', 'WSL_DISTRO_NAME', 'WSL_INTEROP']
      .map(name => [name, process.env[name]]),
  )
  Object.defineProperty(process, 'platform', { value: 'linux', configurable: true })
  fakeOs.home = home
  fakeOs.release = '6.6.0-generic'
  delete process.env['APPDATA']
  delete process.env['LOCALAPPDATA']
  delete process.env['USERPROFILE']
  delete process.env['WSL_DISTRO_NAME']
  delete process.env['WSL_INTEROP']
  try {
    return await run()
  } finally {
    Object.defineProperty(process, 'platform', { value: savedPlatform, configurable: true })
    fakeOs.home = undefined
    fakeOs.release = undefined
    for (const [name, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

describe('Windows default desktop path probing', () => {
  function windowsDoc(token: string): string {
    return JSON.stringify({
      auth: { accessToken: token, refreshToken: 'rt', expiresAt: Date.now() + 3600_000, domain: 'www.codebuddy.cn' },
      account: { uid: 'uid-w', nickname: 'Win 用户' },
    })
  }

  /** Fake a win32 home; probes are mocked in, dirs under a temp root. */
  async function fakeWindowsHome(): Promise<{ home: string, local: string, roaming: string }> {
    const home = await mkdtemp(join(tmpdir(), 'wb-win-'))
    CLEANUP.push(() => rm(home, { recursive: true, force: true }))
    const local = join(home, 'AppData', 'Local', 'CodeBuddyExtension', 'Data', 'Public', 'auth', 'workbuddy-desktop.info')
    const roaming = join(home, 'AppData', 'Roaming', 'CodeBuddyExtension', 'Data', 'Public', 'auth', 'workbuddy-desktop.info')
    return { home, local, roaming }
  }

  it('lists Local before Roaming on win32', async () => {
    const { home, local, roaming } = await fakeWindowsHome()
    await asWindows(home, async () => {
      const candidates = defaultDesktopAuthCandidates()
      expect(candidates).toEqual([
        join(home, '.workbuddy', 'auth', 'workbuddy-desktop.info'),
        local,
        roaming,
      ])
    })
  })

  it('keeps CN and AI data directories strictly per variant', async () => {
    const { home } = await fakeWindowsHome()
    await asWindows(home, async () => {
      const cn = desktopAuthCandidatesFor(CN_VARIANT)
      const ai = desktopAuthCandidatesFor(AI_VARIANT)
      // CN only looks in its own data dir and never in the AI one.
      expect(cn.some(p => p.includes('.workbuddy-ai'))).toBe(false)
      // AI prefers its own data dir, then falls back to the CN dir for installs
      // that kept the AI sign-in there — but never picks up the CN filename.
      expect(ai[0]).toBe(join(home, '.workbuddy-ai', 'auth', 'workbuddy-desktop-ai.info'))
      expect(ai[1]).toBe(join(home, '.workbuddy', 'auth', 'workbuddy-desktop-ai.info'))
      expect(ai.some(p => p.endsWith('workbuddy-desktop.info'))).toBe(false)
    })
  })

  it('prefers the 5.13 data-directory credential over the legacy file', async () => {
    const { home, local } = await fakeWindowsHome()
    const current = join(home, '.workbuddy', 'auth', 'workbuddy-desktop.info')
    await mkdir(join(current, '..'), { recursive: true })
    await mkdir(join(local, '..'), { recursive: true })
    await writeFile(current, windowsDoc('at-current'))
    await writeFile(local, windowsDoc('at-legacy'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(home, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      expect(store.desktopAuthPath()).toBe(current)
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at-current' })
    })
  })

  it('reads the Local AppData file when only it exists', async () => {
    const { home, local, roaming } = await fakeWindowsHome()
    await mkdir(join(local, '..'), { recursive: true })
    await writeFile(local, windowsDoc('at-local'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(home, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at-local', source: 'desktop' })
      await expect(store.desktopFilePresent()).resolves.toBe(true)
    })
  })

  it('falls back to Roaming when only it exists (older desktop builds)', async () => {
    const { home, roaming } = await fakeWindowsHome()
    await mkdir(join(roaming, '..'), { recursive: true })
    await writeFile(roaming, windowsDoc('at-roaming'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(home, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at-roaming', source: 'desktop' })
      await expect(store.desktopFilePresent()).resolves.toBe(true)
    })
  })

  it('prefers Local when both exist', async () => {
    const { home, local, roaming } = await fakeWindowsHome()
    await mkdir(join(local, '..'), { recursive: true })
    await mkdir(join(roaming, '..'), { recursive: true })
    await writeFile(local, windowsDoc('at-local'))
    await writeFile(roaming, windowsDoc('at-roaming'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(home, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at-local' })
    })
  })

  it('reports signed-out and lists both candidates when neither exists', async () => {
    const { home, local, roaming } = await fakeWindowsHome()
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(home, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.status()).resolves.toMatchObject({ state: 'signed-out' })
      await expect(store.desktopFilePresent()).resolves.toBe(false)
      await expect(store.resolve()).rejects.toThrow(new RegExp(local.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)))
      await expect(store.resolve()).rejects.toThrow(/AppData.*Local[\s\S]*AppData.*Roaming/)
    })
  })

  it('uses an explicit desktopPath verbatim without probing on win32', async () => {
    const { home, local, roaming } = await fakeWindowsHome()
    const explicit = join(home, 'explicit.info')
    await mkdir(join(local, '..'), { recursive: true })
    await writeFile(local, windowsDoc('at-local'))
    await writeFile(explicit, windowsDoc('at-explicit'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        desktopPath: explicit,
        ownPath: join(home, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at-explicit' })
      expect(store.desktopAuthPath()).toBe(explicit)
      void roaming
    })
  })
})

describe('macOS default desktop path probing', () => {
  async function asMacWorkbuddy<T>(home: string, run: () => Promise<T>): Promise<T> {
    const savedPlatform = process.platform
    Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true })
    fakeOs.home = home
    try {
      return await run()
    } finally {
      Object.defineProperty(process, 'platform', { value: savedPlatform, configurable: true })
      fakeOs.home = undefined
    }
  }

  it('probes the 5.13 data-directory credential before the legacy Application Support path', async () => {
    await asMacWorkbuddy('/Users/alice', async () => {
      expect(defaultDesktopAuthCandidates()).toEqual([
        join('/Users/alice/.workbuddy/auth', 'workbuddy-desktop.info'),
        join('/Users/alice/Library/Application Support', 'CodeBuddyExtension', 'Data', 'Public', 'auth', 'workbuddy-desktop.info'),
      ])
    })
  })
})

describe('WSL default desktop path probing', () => {
  const AUTH_TAIL = join('CodeBuddyExtension', 'Data', 'Public', 'auth', 'workbuddy-desktop.info')

  it('probes the matching mounted Windows profile before the Linux path', async () => {
    await asWsl({ home: '/home/alice' }, async () => {
      // findWslWindowsUserDirs 会扫描真实挂载目录，候选数量随机器而变；
      // 只断言关键路径及其相对顺序（与 ZCode 的 WSL 用例同一口径）。
      const candidates = defaultDesktopAuthCandidates()
      const winCurrent = join('/mnt/c/Users/alice/.workbuddy/auth', 'workbuddy-desktop.info')
      const winLocal = join('/mnt/c/Users/alice/AppData/Local', AUTH_TAIL)
      const winRoaming = join('/mnt/c/Users/alice/AppData/Roaming', AUTH_TAIL)
      const linuxCurrent = join('/home/alice/.workbuddy/auth', 'workbuddy-desktop.info')
      const linuxLegacy = join('/home/alice/.config', AUTH_TAIL)
      for (const p of [winCurrent, winLocal, winRoaming, linuxCurrent, linuxLegacy]) {
        expect(candidates, p).toContain(p)
      }
      expect(candidates.indexOf(winCurrent)).toBeLessThan(candidates.indexOf(winLocal))
      expect(candidates.indexOf(winRoaming)).toBeLessThan(candidates.indexOf(linuxCurrent))
      expect(candidates.indexOf(linuxCurrent)).toBeLessThan(candidates.indexOf(linuxLegacy))
      expect(candidates.some(p => p.includes('.workbuddy-ai'))).toBe(false)
    })
  })

  it('uses translated WSL environment paths when the Windows user differs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'wb-wsl-'))
    CLEANUP.push(() => rm(root, { recursive: true, force: true }))
    const windowsProfile = join(root, 'Users', 'windows-alice')
    const current = join(windowsProfile, '.workbuddy', 'auth', 'workbuddy-desktop.info')
    await mkdir(join(current, '..'), { recursive: true })
    await writeFile(current, nestedDoc(Date.now() + 3600_000))

    await asWsl({ home: '/home/linux-alice', env: { USERPROFILE: windowsProfile } }, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(root, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      expect(store.desktopAuthPath()).toBe(current)
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at', source: 'desktop' })
    })
  })

  it('converts Windows-form AppData environment paths to WSL mount paths', async () => {
    await asWsl({
      home: '/home/alice',
      env: {
        LOCALAPPDATA: String.raw`D:\Users\alice\AppData\Local`,
        APPDATA: String.raw`D:\Users\alice\AppData\Roaming`,
      },
    }, async () => {
      const candidates = defaultDesktopAuthCandidates()
      const local = join('/mnt/d/Users/alice/AppData/Local', AUTH_TAIL)
      const roaming = join('/mnt/d/Users/alice/AppData/Roaming', AUTH_TAIL)
      const iLocal = candidates.indexOf(local)
      const iRoaming = candidates.indexOf(roaming)
      expect(iLocal).toBeGreaterThanOrEqual(0)
      expect(iRoaming).toBe(iLocal + 1)
    })
  })

  it('finds the 5.13 credential under a Windows profile whose name differs from the Linux one', async () => {
    const root = await mkdtemp(join(tmpdir(), 'wb-wsl-profile-'))
    CLEANUP.push(() => rm(root, { recursive: true, force: true }))
    const windowsProfile = join(root, 'Users', 'windows-bob')
    const current = join(windowsProfile, '.workbuddy', 'auth', 'workbuddy-desktop.info')
    await mkdir(join(current, '..'), { recursive: true })
    await writeFile(current, nestedDoc(Date.now() + 3600_000))
    await asWsl({ home: '/home/linux-alice', env: { USERPROFILE: windowsProfile } }, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        ownPath: join(root, 'own.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      expect(store.desktopAuthPath()).toBe(current)
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'at', source: 'desktop' })
    })
  })
})

describe('WorkBuddyCredentialStore variants', () => {
  function aiDoc(expiresAt: number): string {
    return JSON.stringify({
      auth: { accessToken: 'ai-at', refreshToken: 'ai-rt', expiresAt, domain: 'www.workbuddy.ai' },
      account: { uid: 'ai-uid', nickname: 'AI 用户' },
    })
  }

  it('serves the AI desktop file from a variant store', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-ai-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop-ai.info')
    await writeFile(desktop, aiDoc(Date.now() + 3600_000))
    const store = new WorkBuddyCredentialStore({
      variant: AI_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own-ai.json'),
      refresh: async () => ({ accessToken: 'new' }),
    })
    await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'ai-at', source: 'desktop' })
  })

  it('refuses a CN credential in the AI variant with a fixable error', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wb-store-region-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop-ai.info')
    await writeFile(desktop, nestedDoc(Date.now() + 3600_000))
    const { AI_VARIANT } = await import('../src/variants.js')
    const { RegionMismatchError } = await import('../src/auth.js')
    const store = new WorkBuddyCredentialStore({
      variant: AI_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own-ai.json'),
      refresh: async () => ({ accessToken: 'new' }),
    })
    await expect(store.current()).rejects.toBeInstanceOf(RegionMismatchError)
    await expect(store.current()).rejects.toThrow('WORKBUDDY_AI_AUTH_FILE')
    // status() reports signed-out with the reason rather than throwing.
    const status = await store.status()
    expect(status.state).toBe('signed-out')
    expect(status.reason).toContain('WORKBUDDY_AI_AUTH_FILE')
  })
})

describe('ZCode macOS default desktop path probing', () => {
  async function asDarwin<T>(home: string, run: () => Promise<T>): Promise<T> {
    const savedPlatform = process.platform
    Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true })
    fakeOs.home = home
    try {
      return await run()
    } finally {
      Object.defineProperty(process, 'platform', { value: savedPlatform, configurable: true })
      fakeOs.home = undefined
    }
  }

  it('lists ~/.zcode before Library/Application Support candidates on macOS', async () => {
    await asDarwin('/Users/alice', async () => {
      expect(defaultZCodeDesktopCandidates()).toEqual([
        '/Users/alice/.zcode/v2/credentials.json',
        '/Users/alice/Library/Application Support/zcode/v2/credentials.json',
        '/Users/alice/Library/Application Support/.zcode/v2/credentials.json',
      ])
      expect(desktopAuthCandidatesFor(ZCODE_VARIANT)).toEqual(defaultZCodeDesktopCandidates())
    })
  })
})

describe('ZCode Windows default desktop path probing', () => {
  function zcodeDoc(apiKey: string): string {
    return JSON.stringify({
      'account-provider:coding-plan:account:bigmodel-individual-coding-plan:account:57271768622479063:api-key': apiKey,
    })
  }

  async function fakeWindowsZCodeHome(): Promise<{ home: string; profileZcode: string; localZcode: string; roamingZcode: string }> {
    const home = await mkdtemp(join(tmpdir(), 'zc-win-'))
    CLEANUP.push(() => rm(home, { recursive: true, force: true }))
    const profileZcode = join(home, '.zcode', 'v2', 'credentials.json')
    const localZcode = join(home, 'AppData', 'Local', '.zcode', 'v2', 'credentials.json')
    const roamingZcode = join(home, 'AppData', 'Roaming', '.zcode', 'v2', 'credentials.json')
    return { home, profileZcode, localZcode, roamingZcode }
  }

  it('lists profile .zcode before AppData candidates on win32', async () => {
    const { home, profileZcode, localZcode, roamingZcode } = await fakeWindowsZCodeHome()
    await asWindows(home, async () => {
      const candidates = defaultZCodeDesktopCandidates()
      expect(candidates[0]).toBe(profileZcode)
      expect(candidates).toContain(localZcode)
      expect(candidates).toContain(roamingZcode)
    })
  })

  it('reads the profile .zcode credentials when present on win32', async () => {
    const { home, profileZcode } = await fakeWindowsZCodeHome()
    await mkdir(join(profileZcode, '..'), { recursive: true })
    await writeFile(profileZcode, zcodeDoc('test.win-api-key'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: ZCODE_VARIANT,
        ownPath: join(home, 'own-zcode.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'test.win-api-key', source: 'desktop' })
      await expect(store.desktopFilePresent()).resolves.toBe(true)
    })
  })

  it('falls back to AppData/Local on win32 when profile .zcode is absent', async () => {
    const { home, localZcode } = await fakeWindowsZCodeHome()
    await mkdir(join(localZcode, '..'), { recursive: true })
    await writeFile(localZcode, zcodeDoc('test.local-api-key'))
    await asWindows(home, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: ZCODE_VARIANT,
        ownPath: join(home, 'own-zcode.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'test.local-api-key', source: 'desktop' })
      await expect(store.desktopFilePresent()).resolves.toBe(true)
    })
  })
})

describe('ZCode WSL default desktop path probing', () => {
  it('probes the mounted Windows user profile before native Linux path', async () => {
    await asWsl({ home: '/home/alice' }, async () => {
      const candidates = defaultZCodeDesktopCandidates()
      expect(candidates[0]).toBe('/mnt/c/Users/alice/.zcode/v2/credentials.json')
      expect(candidates).toContain('/mnt/c/Users/alice/AppData/Local/.zcode/v2/credentials.json')
      expect(candidates).toContain('/home/alice/.zcode/v2/credentials.json')
      expect(candidates.indexOf('/mnt/c/Users/alice/.zcode/v2/credentials.json'))
        .toBeLessThan(candidates.indexOf('/home/alice/.zcode/v2/credentials.json'))
    })
  })

  it('reads and decrypts Windows ZCode credential from WSL', async () => {
    const root = await mkdtemp(join(tmpdir(), 'zc-wsl-'))
    CLEANUP.push(() => rm(root, { recursive: true, force: true }))
    const windowsProfile = join(root, 'Users', 'windows-alice')
    const zcodePath = join(windowsProfile, '.zcode', 'v2', 'credentials.json')
    await mkdir(join(zcodePath, '..'), { recursive: true })
    await writeFile(zcodePath, JSON.stringify({
      'account-provider:coding-plan:account:bigmodel-individual-coding-plan:account:57271768622479063:api-key': 'wsl-test-key-12345',
    }))

    await asWsl({ home: '/home/linux-alice', env: { USERPROFILE: windowsProfile } }, async () => {
      const store = new WorkBuddyCredentialStore({
        variant: ZCODE_VARIANT,
        ownPath: join(root, 'own-zcode.json'),
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      expect(store.desktopAuthPath()).toBe(zcodePath)
      await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'wsl-test-key-12345', source: 'desktop' })
    })
  })
})

describe('ZCode Linux native default desktop path probing', () => {
  it('lists ~/.zcode and ~/.config paths on native Linux', async () => {
    await asLinux('/home/bob', async () => {
      expect(defaultZCodeDesktopCandidates()).toEqual([
        '/home/bob/.zcode/v2/credentials.json',
        '/home/bob/.config/zcode/v2/credentials.json',
        '/home/bob/.config/.zcode/v2/credentials.json',
      ])
    })
  })
})

describe('WorkBuddy Linux native default desktop path probing', () => {
  it('probes the 5.13 data directory before the legacy .config path', async () => {
    await asLinux('/home/bob', async () => {
      expect(desktopAuthCandidatesFor(CN_VARIANT)).toEqual([
        join('/home/bob/.workbuddy/auth', 'workbuddy-desktop.info'),
        join('/home/bob/.config', 'CodeBuddyExtension', 'Data', 'Public', 'auth', 'workbuddy-desktop.info'),
      ])
    })
  })

  it('falls back to the standard desktop filename when a custom variant omits it', async () => {
    await asLinux('/home/bob', async () => {
      const custom = { ...CN_VARIANT, desktopFilename: undefined }
      expect(desktopAuthCandidatesFor(custom)).toEqual([
        join('/home/bob/.workbuddy/auth', 'workbuddy-desktop.info'),
        join('/home/bob/.config', 'CodeBuddyExtension', 'Data', 'Public', 'auth', 'workbuddy-desktop.info'),
      ])
      const customZcode = { ...ZCODE_VARIANT, desktopFilename: undefined }
      expect(defaultZCodeDesktopCandidates(customZcode.desktopFilename)).toEqual([
        '/home/bob/.zcode/v2/credentials.json',
        '/home/bob/.config/zcode/v2/credentials.json',
        '/home/bob/.config/.zcode/v2/credentials.json',
      ])
    })
  })
})

describe('WorkBuddy 5.6 at-rest key helper wiring', () => {
  it('resolves the platform Electron binary for WorkBuddy variants and none for ZCode', () => {
    const saved = process.env[WORKBUDDY_ELECTRON_BIN_ENV]
    delete process.env[WORKBUDDY_ELECTRON_BIN_ENV]
    try {
      const workbuddy = new WorkBuddyCredentialStore({
        variant: CN_VARIANT,
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      // 组合根在 Linux+WSL 下按 Windows 规则发现（/mnt 默认布局推导），
      // 期望值与 store 同源：同样的平台与 WSL 旗标。
      expect(workbuddy.atRestHelperPath())
        .toBe(defaultWorkBuddyElectronPath(electronProfileFor(CN_VARIANT), process.platform, isWsl()))
      const zcode = new WorkBuddyCredentialStore({
        variant: ZCODE_VARIANT,
        refresh: async credential => ({ accessToken: credential.accessToken }),
      })
      // ZCode 的凭据文档是明文,没有 Electron helper 可言。
      expect(zcode.atRestHelperPath()).toBeUndefined()
    } finally {
      if (saved === undefined) delete process.env[WORKBUDDY_ELECTRON_BIN_ENV]
      else process.env[WORKBUDDY_ELECTRON_BIN_ENV] = saved
    }
  })

  it('keeps uid, enterpriseId and nickname through a plugin-owned copy', async () => {
    // 回归:自有副本平铺序列化凭据,读回时必须仍带身份字段——丢了 uid,
    // 上游请求会退化成 X-No-User-Id,目录归属键也变成 ":"。
    const dir = await mkdtemp(join(tmpdir(), 'wb-own-identity-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const ownPath = join(dir, 'own.json')
    await writeFile(ownPath, JSON.stringify({
      version: 1,
      credential: {
        accessToken: 'own-access',
        refreshToken: 'own-refresh',
        expiresAtMs: Date.now() + 3_600_000,
        domain: 'www.codebuddy.cn',
        uid: 'uid-own',
        enterpriseId: 'ent-own',
        nickname: '自有副本',
        source: 'dsh',
      },
    }))
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: join(dir, 'absent.info'),
      ownPath,
      refresh: async credential => ({ accessToken: credential.accessToken }),
    })
    await expect(store.current()).resolves.toMatchObject({
      accessToken: 'own-access',
      uid: 'uid-own',
      enterpriseId: 'ent-own',
      nickname: '自有副本',
      source: 'dsh',
    })
  })

  it('prefers the desktop file when its identity differs from a newer own copy', async () => {
    // 账号在桌面端切换后,自有副本可能属于上一个账号且过期更晚;身份不同时
    // 必须以桌面文件为准,否则会把旧账号的 token 与 uid 发给上游。
    const dir = await mkdtemp(join(tmpdir(), 'wb-own-switch-'))
    CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
    const desktop = join(dir, 'workbuddy-desktop.info')
    await writeFile(desktop, JSON.stringify({
      auth: { accessToken: 'new-account-access', refreshToken: 'rt', expiresAt: Date.now() + 60_000, domain: 'www.codebuddy.cn' },
      account: { uid: 'uid-new', enterpriseId: 'ent-1' },
    }))
    await writeFile(join(dir, 'own.json'), JSON.stringify({
      version: 1,
      credential: {
        accessToken: 'old-account-access',
        refreshToken: 'old-rt',
        expiresAtMs: Date.now() + 3_600_000,
        domain: 'www.codebuddy.cn',
        uid: 'uid-old',
        enterpriseId: 'ent-1',
        source: 'dsh',
      },
    }))
    const store = new WorkBuddyCredentialStore({
      variant: CN_VARIANT,
      desktopPath: desktop,
      ownPath: join(dir, 'own.json'),
      refresh: async credential => ({ accessToken: credential.accessToken }),
    })
    await expect(store.current()).resolves.toMatchObject({ accessToken: 'new-account-access', uid: 'uid-new', source: 'desktop' })
  })

  // 域分支（2026-10-11 起）：state 注入后自有副本的读写/logout 全部走
  // WorkBuddyStateStore（storageDomain 的 standalone 实现），文件回落只在
  // 域不可用时兜底——这三个用例钉住「域是唯一可写副本」的契约。
  describe('with a state store (storageDomain branch)', () => {
    function makeStateBackedStore(options: {
      dir: string
      desktop: string | undefined
      refresh: WorkBuddyStoreOptions['refresh']
    }): Promise<{ store: WorkBuddyCredentialStore; state: Awaited<ReturnType<typeof openStandaloneStateStore>> }> {
      return (async () => {
        vi.stubEnv('DSH_HOME', options.dir)
        const state = await openStandaloneStateStore()
        const store = new WorkBuddyCredentialStore({
          variant: CN_VARIANT,
          ...options.desktop === undefined ? {} : { desktopPath: options.desktop },
          ownPath: join(options.dir, 'own-fallback.json'),
          refresh: options.refresh,
          state,
        })
        return { store, state }
      })()
    }

    it('reads the owned copy from the state domain when the desktop file is absent', async () => {
      const dir = await mkdtemp(join(tmpdir(), 'wb-state-branch-'))
      CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
      const { store, state } = await makeStateBackedStore({
        dir,
        desktop: join(dir, 'absent-desktop.info'),
        refresh: async () => { throw new Error('no refresh in this test') },
      })
      try {
        expect(await store.current()).toBeUndefined()
        await state.write(CN_VARIANT.id, { ...baseCredential(), accessToken: 'domain-at' })
        await expect(store.current()).resolves.toMatchObject({ accessToken: 'domain-at', source: 'dsh' })
        // 域是可写副本，文件回落目录不应被写入。
        expect(await existsAny(join(dir, 'own-fallback.json'))).toBe(false)
      } finally {
        await state.close()
      }
    })

    it('persists refreshed tokens into the state domain', async () => {
      const dir = await mkdtemp(join(tmpdir(), 'wb-state-refresh-'))
      CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
      const desktop = join(dir, 'workbuddy-desktop.info')
      // 已过期 → resolve() 触发刷新；刷新结果必须落域而不是文件。
      await writeFile(desktop, nestedDoc(Date.now() - 3600_000))
      const { store, state } = await makeStateBackedStore({
        dir,
        desktop,
        refresh: async () => ({ accessToken: 'refreshed-at', refreshToken: 'refreshed-rt', expiresInSec: 3600 }),
      })
      try {
        await expect(store.resolve()).resolves.toMatchObject({ accessToken: 'refreshed-at' })
        const stored = await state.read(CN_VARIANT.id)
        expect(stored?.accessToken).toBe('refreshed-at')
        expect(stored?.refreshToken).toBe('refreshed-rt')
        expect(await existsAny(join(dir, 'own-fallback.json'))).toBe(false)
      } finally {
        await state.close()
      }
    })

    it('logout clears the state-domain copy (and stays idempotent)', async () => {
      const dir = await mkdtemp(join(tmpdir(), 'wb-state-logout-'))
      CLEANUP.push(() => rm(dir, { recursive: true, force: true }))
      const { store, state } = await makeStateBackedStore({
        dir,
        desktop: join(dir, 'absent-desktop.info'),
        refresh: async () => { throw new Error('no refresh in this test') },
      })
      try {
        await state.write(CN_VARIANT.id, baseCredential())
        await store.logout()
        expect(await state.read(CN_VARIANT.id)).toBeUndefined()
        await store.logout() // 幂等：再删一次不抛。
      } finally {
        await state.close()
      }
    })
  })
})
