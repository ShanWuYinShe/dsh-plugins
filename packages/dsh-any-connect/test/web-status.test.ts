import { createServer, get, type Server } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WorkBuddyCredential } from '../src/auth.js'
import type { WorkBuddyCredentialStore } from '../src/auth.js'
import type { WorkBuddyModelInfo } from '../src/catalog.js'
import { toWorkBuddyWebRateLimit, workBuddyStatusHandler, workBuddyWebStatus } from '../src/web-status.js'
import type { WorkBuddyStatusRouteOptions, WorkBuddyWebStatus } from '../src/web-status.js'
import { WorkBuddyHttpError } from '../src/upstream-workbuddy-http.js'

/** Signed-in 成员：测试以已登录 store 构造，联合的 signed-out 分支没有模型/账单字段。 */
type WorkBuddySignedInStatus = Extract<WorkBuddyWebStatus, { status: 'signed-in' }>

/**
 * Offline unit tests for the status document the plugin card renders: the
 * unified per-model rows (one row per served model carrying window, billing
 * facts, and declared efforts) and the rate suppression for models whose
 * 免费 chip already says it all.
 */

const CREDENTIAL: WorkBuddyCredential = {
  accessToken: 'at',
  refreshToken: 'rt',
  expiresAtMs: 1234,
  domain: 'www.codebuddy.cn',
  uid: 'uid-1',
  source: 'desktop',
}

function storeWith(credential: WorkBuddyCredential | undefined): WorkBuddyCredentialStore {
  return {
    status: async () => credential === undefined
      ? { state: 'signed-out' }
      : { state: 'signed-in', expiresAtMs: credential.expiresAtMs, nickname: 'tester', source: credential.source },
    current: async () => credential,
  } as unknown as WorkBuddyCredentialStore
}

function clientWith(result: Promise<unknown>): WorkBuddyStatusRouteOptions["fetchCredits"] {
  return (async () => result) as WorkBuddyStatusRouteOptions["fetchCredits"]
}

function model(overrides: Partial<WorkBuddyModelInfo>): WorkBuddyModelInfo {
  return {
    id: 'm',
    name: 'M',
    contextWindow: 1000,
    maxTokens: 100,
    supportsImages: false,
    billing: { free: false },
    ...overrides,
  } as WorkBuddyModelInfo
}

describe('workBuddyWebStatus', () => {
  it('returns a bare signed-out document without touching credits', async () => {
    const fetchCredits = vi.fn()
    const status = await workBuddyWebStatus({
      store: storeWith(undefined),
      fetchCredits: fetchCredits as unknown as NonNullable<WorkBuddyStatusRouteOptions['fetchCredits']>,
      models: () => [],
      catalog: () => ({ source: 'fallback' }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    })
    expect(status).toEqual({ status: 'signed-out' })
    expect(fetchCredits).not.toHaveBeenCalled()
  })

  it('keeps the multiplier on a promo model and suppresses it on a free one', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 43, accounts: [] })),
      models: () => [
        model({ id: 'promo', name: 'Promo', contextWindow: 200000, billing: { credits: 'x0.79 credits', badges: ['夜间折扣'], free: false } }),
        model({ id: 'free', name: 'Free', contextWindow: 192000, billing: { credits: 'x0.00', badges: ['限时免费'], free: true } }),
      ],
      catalog: () => ({ source: 'live', fetchedAt: 1700000000000 }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(status.status).toBe('signed-in')
    // 统一行：每个被服务的模型一行，窗口字段恒在；免费行的倍率被抑制
    //（免费 chip 已说明一切），促销行保留归一化后的倍率。
    expect(status.models).toEqual([
      { id: 'promo', name: 'Promo', contextWindow: 200000, contextWindows: [], badges: ['夜间折扣'], credits: 'x0.79' },
      { id: 'free', name: 'Free', contextWindow: 192000, contextWindows: [], badges: ['限时免费'], free: true },
    ])
  })

  it('serves a row for every model, not only the promo ones', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 1, accounts: [] })),
      models: () => [model({ id: 'plain', name: 'Plain', contextWindow: 256000, billing: { credits: 'x1.62', free: false } })],
      catalog: () => ({ source: 'saved', fetchedAt: 1700000000000 }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    // 统一模型列表是全量行：普通倍率模型同样有一行（倍率裸显）。
    expect(status.models).toEqual([
      { id: 'plain', name: 'Plain', contextWindow: 256000, contextWindows: [], credits: 'x1.62' },
    ])
    expect(status.credits).toEqual({ total: 1, accounts: [] })
  })

  it('carries the catalog source, fetch time, and last error through', async () => {
    const live = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 1, accounts: [] })),
      models: () => [],
      catalog: () => ({ source: 'live', fetchedAt: 1700000000000 }),
      probe: () => ({ running: true, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(live.catalog).toEqual({ source: 'live', fetchedAt: 1700000000000 })
    expect(live.probe).toEqual({ running: true, results: [] })
    expect(live.probeKey).toBe('test-key')
    const failed = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 1, accounts: [] })),
      models: () => [],
      catalog: () => ({ source: 'saved', fetchedAt: 1699999999999, error: 'upstream down' }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(failed.catalog).toEqual({ source: 'saved', fetchedAt: 1699999999999, error: 'upstream down' })
  })

  it('degrades a credits failure to creditsError and keeps the model facts', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.reject(new Error('boom'))),
      models: () => [model({ id: 'free', name: 'Free', contextWindow: 192000, billing: { credits: 'x0.00', free: true } })],
      catalog: () => ({ source: 'fallback', error: 'boom' }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(status.creditsError).toBe('boom')
    expect(status.models).toEqual([
      { id: 'free', name: 'Free', contextWindow: 192000, contextWindows: [], free: true },
    ])
  })

  it('refreshes and replays the billing request once after an upstream 401', async () => {
    const refreshed = { ...CREDENTIAL, accessToken: 'fresh-at' }
    const refreshCredentialAfterUnauthorized = vi.fn(async () => refreshed)
    const fetchCredits = vi.fn(async (credential: WorkBuddyCredential) => {
      if (credential.accessToken === 'at') throw new WorkBuddyHttpError(401, 'session revoked')
      return { total: 12, accounts: [] }
    })
    const status = (await workBuddyWebStatus({
      store: {
        status: async () => ({ state: 'signed-in', expiresAtMs: CREDENTIAL.expiresAtMs, source: CREDENTIAL.source }),
        current: async () => CREDENTIAL,
        resolve: async () => CREDENTIAL,
      },
      refreshCredentialAfterUnauthorized,
      fetchCredits,
      models: () => [],
      catalog: () => ({ source: 'saved' }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)

    expect(status.credits).toEqual({ total: 12, accounts: [] })
    expect(refreshCredentialAfterUnauthorized).toHaveBeenCalledWith('at')
    expect(fetchCredits.mock.calls.map(call => call[0].accessToken)).toEqual(['at', 'fresh-at'])
  })

  it('carries declared effort levels and larger windows on the unified rows', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 1, accounts: [] })),
      models: () => [
        model({ id: 'plain', name: 'Plain', contextWindow: 200000 }),
        {
          ...model({
            id: 'tiered',
            name: 'Tiered',
            contextWindow: 300000,
            reasoning: { supports: true, onlyReasoning: true, supportedEfforts: ['low', 'high', 'max'], defaultEffort: 'high', canDisableThinking: true },
          }),
          supportedContextWindows: [300000, 1000000],
          maxInputTokens: 1000000,
        },
      ],
      catalog: () => ({ source: 'live' }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(status.models).toEqual([
      { id: 'plain', name: 'Plain', contextWindow: 200000, contextWindows: [] },
      {
        id: 'tiered',
        name: 'Tiered',
        contextWindow: 300000,
        contextWindows: [300000, 1000000],
        efforts: ['low', 'high', 'max'],
      },
    ])
  })
})

/**
 * 今日 Start Plan 领取提示（task-3）。
 *
 * 这个字段挂在卡片每 60s 轮询的读路径上，判据只有一条：**探测失败绝不能
 * 塌成 none**。none 是"今天已领取"的确定结论，用户读到就会收工；unknown 才是
 * "没探到"。两者混同 = 让用户白丢一次本可以完成的领取。
 */
describe('workBuddyWebStatus startPlanClaim', () => {
  const base = {
    store: storeWith(CREDENTIAL),
    fetchCredits: clientWith(Promise.resolve({ total: 1, accounts: [] })),
    models: () => [],
    catalog: () => ({ source: 'live' as const }),
    probeKey: 'test-key',
    path: '/workbuddy-status-test',
  }

  it('有待领取项 -> available，带 planId/planName，且标注需要验证码', async () => {
    const status = (await workBuddyWebStatus({
      ...base,
      fetchStartPlanClaim: async () => ({
        status: 'ok',
        plans: [{ planId: 'zcode-v3-start-plan-trust-0930', name: 'ZCode Trust Build', priority: 9 }],
      }),
    }) as WorkBuddySignedInStatus) as WorkBuddySignedInStatus & { startPlanClaim?: unknown }
    expect(status.startPlanClaim).toEqual({
      state: 'available',
      planId: 'zcode-v3-start-plan-trust-0930',
      planName: 'ZCode Trust Build',
      captchaRequired: true,
    })
  })

  it('探测成功但清单为空 -> none（今日已领取，是确定结论）', async () => {
    const status = (await workBuddyWebStatus({
      ...base,
      fetchStartPlanClaim: async () => ({ status: 'ok', plans: [] }),
    }) as WorkBuddySignedInStatus) as WorkBuddySignedInStatus & { startPlanClaim?: { state: string } }
    expect(status.startPlanClaim).toEqual({ state: 'none' })
  })

  it('探测失败 -> unknown 且带原因，绝不塌成 none', async () => {
    const status = (await workBuddyWebStatus({
      ...base,
      fetchStartPlanClaim: async () => ({ status: 'failed', message: 'preview 失败（HTTP 502）' }),
    }) as WorkBuddySignedInStatus) as WorkBuddySignedInStatus & { startPlanClaim?: { state: string; reason?: string } }
    expect(status.startPlanClaim?.state).toBe('unknown')
    expect(status.startPlanClaim?.reason).toContain('502')
  })

  it('auth-failed 也归 unknown（登录态问题不是"没得领"）', async () => {
    const status = (await workBuddyWebStatus({
      ...base,
      fetchStartPlanClaim: async () => ({ status: 'auth-failed', message: '登录态已失效' }),
    }) as WorkBuddySignedInStatus) as WorkBuddySignedInStatus & { startPlanClaim?: { state: string; reason?: string } }
    expect(status.startPlanClaim?.state).toBe('unknown')
    expect(status.startPlanClaim?.reason).toContain('登录态已失效')
  })

  it('探测器抛错不炸整份文档：收敛成 unknown，credits 与 models 照常', async () => {
    const status = (await workBuddyWebStatus({
      ...base,
      models: () => [model({ id: 'glm-5.3-flash', name: 'GLM-5.3-Flash', contextWindow: 1000000 })],
      fetchStartPlanClaim: async () => { throw new Error('socket hang up') },
    }) as WorkBuddySignedInStatus) as WorkBuddySignedInStatus & { startPlanClaim?: { state: string; reason?: string } }
    expect(status.startPlanClaim?.state).toBe('unknown')
    expect(status.startPlanClaim?.reason).toContain('socket hang up')
    expect(status.credits).toEqual({ total: 1, accounts: [] })
    expect(status.models).toHaveLength(1)
  })

  it('未提供探测器（其余变体）-> 字段整个不出现，不是 unknown', async () => {
    const status = await workBuddyWebStatus({ ...base })
    expect('startPlanClaim' in status).toBe(false)
  })

  it('已登录但这一拍读不到凭据 -> unknown 且不调用探测器', async () => {
    const fetchStartPlanClaim = vi.fn(async () => ({ status: 'ok' as const, plans: [] }))
    // status() 报已登录、current() 却返回 undefined：凭据文件瞬态不可读。
    // 此时报 none 会骗用户"今天没得领"，报 unknown 才对。
    const flakyStore = {
      status: async () => ({ state: 'signed-in' as const, expiresAtMs: 1234, source: 'desktop' as const }),
      current: async () => undefined,
    }
    const status = (await workBuddyWebStatus({
      ...base,
      store: flakyStore as unknown as WorkBuddyStatusRouteOptions['store'],
      fetchStartPlanClaim,
    }) as WorkBuddySignedInStatus) as WorkBuddySignedInStatus & { startPlanClaim?: { state: string; reason?: string } }
    expect(status.startPlanClaim?.state).toBe('unknown')
    expect(fetchStartPlanClaim).not.toHaveBeenCalled()
  })
})

describe('workBuddyWebStatus context', () => {
  it('lists working budgets and larger options for every served model', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 1, accounts: [] })),
      models: () => [
        model({ id: 'plain', name: 'Plain', contextWindow: 200000 }),
        {
          ...model({ id: 'tiered', name: 'Tiered', contextWindow: 300000 }),
          supportedContextWindows: [300000, 1000000],
          maxInputTokens: 1000000,
        },
      ],
      catalog: () => ({ source: 'live' }),
      probe: () => ({ running: false, results: [] }),
      probeKey: 'test-key',
      // 路由注册的必填项；本文件只测状态文档组装，不挂路由。
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    // 旧 context 区块已并入统一行：窗口与可选更大窗口随每行携带。
    expect(status.models).toEqual([
      { id: 'plain', name: 'Plain', contextWindow: 200000, contextWindows: [] },
      { id: 'tiered', name: 'Tiered', contextWindow: 300000, contextWindows: [300000, 1000000] },
    ])
  })
})

describe('workBuddyWebStatus credits ledger', () => {
  it('fetchCredits 成功后记台账并附今日统计；台账缺席时省略字段', async () => {
    const recordCredits = vi.fn(async () => {})
    const creditSummary = vi.fn(async () => ({
      today: { date: '2026-10-26', peak: 793, last: 693, consumed: 45, granted: 100, samples: 9, updatedAtMs: 0 },
      history: [{ date: '2026-10-25', peak: 700, last: 580, consumed: 120, granted: 100, samples: 12, updatedAtMs: 0 }],
    }))
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 693, accounts: [] })),
      recordCredits,
      creditSummary,
      models: () => [],
      catalog: () => ({ source: 'fallback' }),
      probeKey: 'test-key',
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    // 先记本次观测再回读：total 作为观测值进入台账。
    expect(recordCredits).toHaveBeenCalledWith(693)
    expect(creditSummary).toHaveBeenCalledTimes(1)
    expect(status.credits).toMatchObject({
      total: 693,
      today: { consumed: 45, granted: 100, peak: 793, samples: 9 },
      history: [{ date: '2026-10-25', consumed: 120, granted: 100 }],
    })
  })

  it('未提供台账依赖时不带 today/history（降级不占位）', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 693, accounts: [] })),
      models: () => [],
      catalog: () => ({ source: 'fallback' }),
      probeKey: 'test-key',
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(status.credits).toEqual({ total: 693, accounts: [] })
  })

  it('台账故障不拖垮 status 文档（统计降级为省略字段）', async () => {
    const status = (await workBuddyWebStatus({
      store: storeWith(CREDENTIAL),
      fetchCredits: clientWith(Promise.resolve({ total: 693, accounts: [] })),
      recordCredits: async () => {
        throw new Error('disk gone')
      },
      creditSummary: async () => {
        throw new Error('disk gone')
      },
      models: () => [],
      catalog: () => ({ source: 'fallback' }),
      probeKey: 'test-key',
      path: '/workbuddy-status-test',
    }) as WorkBuddySignedInStatus)
    expect(status.credits).toEqual({ total: 693, accounts: [] })
    expect(status.creditsError).toBeUndefined()
  })
})


describe('status route 的 probeKey 下发（AC-11 威胁模型）', () => {
  let server: Server | undefined

  afterEach(async () => {
    await new Promise<void>(resolve => {
      if (server === undefined) { resolve(); return }
      server.close(() => resolve())
    })
    server = undefined
  })

  async function fetchStatus(headers: Record<string, string>): Promise<{ status: number; body: Record<string, unknown> }> {
    const handler = workBuddyStatusHandler({
      store: storeWith(CREDENTIAL),
      models: () => [],
      catalog: () => ({ source: 'fallback' }),
      probeKey: 'test-key',
      path: '/workbuddy-status-test',
    })
    const mounted = createServer((req, res) => { void handler(req, res) })
    server = mounted
    await new Promise<void>(resolve => mounted.listen(0, '127.0.0.1', resolve))
    const address = mounted.address()
    if (typeof address !== 'object' || address === null) throw new Error('no port')
    return await new Promise((resolve, reject) => {
      const req = get({
        host: '127.0.0.1',
        port: address.port,
        path: '/workbuddy-status-test',
        headers,
      }, res => {
        let text = ''
        res.on('data', (chunk: Buffer) => { text += chunk.toString() })
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode ?? 0, body: JSON.parse(text) as Record<string, unknown> })
          } catch (error: unknown) {
            reject(error)
          }
        })
      })
      req.on('error', reject)
    })
  }

  it('同源页面（Sec-Fetch-Site: same-origin）才下发 probeKey', async () => {
    const res = await fetchStatus({ 'sec-fetch-site': 'same-origin' })
    expect(res.status).toBe(200)
    expect(res.body['probeKey']).toBe('test-key')
  })

  it('跨源/无 Sec-Fetch-Site 的请求不带 probeKey（写路由门槛不白送）', async () => {
    const cases: Record<string, string>[] = [{}, { 'sec-fetch-site': 'same-site' }, { 'sec-fetch-site': 'cross-site' }]
    for (const headers of cases) {
      const res = await fetchStatus(headers)
      expect(res.status).toBe(200)
      expect(res.body['probeKey'], `headers=${JSON.stringify(headers)}`).toBeUndefined()
      // 文档其余部分照常（只摘门槛，不影响卡片渲染）。
      expect(res.body['status']).toBe('signed-in')
    }
  })
})

describe('toWorkBuddyWebRateLimit（台账观测 → 卡片文档）', () => {
  it('策略字段齐全时逐字段搬运', () => {
    expect(toWorkBuddyWebRateLimit({
      provider: 'workbuddy',
      blockedAtMs: 1,
      lastSeenAtMs: 2,
      resetAtMs: 3,
      status: 429,
      kind: 'soft_rate',
      model: 'glm-5.3',
      policy: 'rpm',
      scope: 'model',
      metric: 'requests',
      limit: 60,
      remaining: 0,
      windowSeconds: 60,
      hits: 2,
    })).toEqual({
      blockedAt: 1,
      lastSeenAt: 2,
      resetAt: 3,
      status: 429,
      model: 'glm-5.3',
      policy: 'rpm',
      scope: 'model',
      metric: 'requests',
      limit: 60,
      remaining: 0,
      windowSeconds: 60,
      hits: 2,
    })
  })

  it('可选字段缺席时只保留必填（不塞 undefined）', () => {
    expect(toWorkBuddyWebRateLimit({
      provider: 'workbuddy',
      blockedAtMs: 1,
      lastSeenAtMs: 2,
      status: 429,
      kind: 'soft_rate',
      hits: 1,
    })).toEqual({ blockedAt: 1, lastSeenAt: 2, status: 429, hits: 1 })
  })
})
