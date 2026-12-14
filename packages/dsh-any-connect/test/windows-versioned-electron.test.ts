import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resolveVersionedElectron } from '../src/windows-versioned-electron.js'
import { AI_VARIANT, CN_VARIANT, electronProfileFor } from '../src/variants.js'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'wb-versioned-electron-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

async function versionedLayout(
  installRoot: string,
  versions: readonly { dir: string, runtimeVersion?: string, asar?: boolean }[],
): Promise<void> {
  await mkdir(installRoot, { recursive: true })
  await writeFile(join(installRoot, 'WorkBuddy.exe'), 'stub')
  for (const version of versions) {
    const versionDir = join(installRoot, 'versions', version.dir)
    await mkdir(join(versionDir, 'resources'), { recursive: true })
    await writeFile(join(versionDir, 'WorkBuddy-app.exe'), 'electron')
    await writeFile(join(versionDir, 'version'), version.runtimeVersion ?? '37.10.3-43')
    if (version.asar !== false) await writeFile(join(versionDir, 'resources', 'app.asar'), 'asar')
  }
}

describe('resolveVersionedElectron：5.12.3 版本化安装布局', () => {
  it('从顶层 stub 定位到版本化真实 Electron', async () => {
    await versionedLayout(join(root, 'WorkBuddy'), [{ dir: '5.12.3' }])
    expect(resolveVersionedElectron(
      join(root, 'WorkBuddy', 'WorkBuddy.exe'),
      electronProfileFor(CN_VARIANT),
    )).toBe(join(root, 'WorkBuddy', 'versions', '5.12.3', 'WorkBuddy-app.exe'))
  })

  it('多个版本目录选语义最高的版本，而不是字典序', async () => {
    await versionedLayout(join(root, 'WorkBuddy'), [
      { dir: '5.9.2' },
      { dir: '5.12.3' },
    ])
    expect(resolveVersionedElectron(
      join(root, 'WorkBuddy', 'WorkBuddy.exe'),
      electronProfileFor(CN_VARIANT),
    )).toBe(join(root, 'WorkBuddy', 'versions', '5.12.3', 'WorkBuddy-app.exe'))
  })

  it('旧版单目录布局（无 versions/）返回 undefined，保持原路径', async () => {
    await writeFile(join(root, 'WorkBuddy.exe'), 'electron')
    expect(resolveVersionedElectron(
      join(root, 'WorkBuddy.exe'),
      electronProfileFor(CN_VARIANT),
    )).toBeUndefined()
  })

  it('没有 versioned 布局声明的产品（AI）绝不升级', async () => {
    await versionedLayout(join(root, 'WorkBuddy'), [{ dir: '5.12.3' }])
    expect(resolveVersionedElectron(
      join(root, 'WorkBuddy', 'WorkBuddy.exe'),
      electronProfileFor(AI_VARIANT),
    )).toBeUndefined()
  })

  it('版本文件损坏 / 缺 app.asar / exe 缺失的目录被排除', async () => {
    const installRoot = join(root, 'WorkBuddy')
    await versionedLayout(installRoot, [
      { dir: '5.9.0', runtimeVersion: 'not-a-version' },
      { dir: '5.10.0', asar: false },
      { dir: '5.11.0' },
    ])
    await rm(join(installRoot, 'versions', '5.11.0', 'WorkBuddy-app.exe'))
    expect(resolveVersionedElectron(
      join(installRoot, 'WorkBuddy.exe'),
      electronProfileFor(CN_VARIANT),
    )).toBeUndefined()
  })

  it('versions/ 下的普通文件条目被忽略', async () => {
    const installRoot = join(root, 'WorkBuddy')
    await versionedLayout(installRoot, [{ dir: '5.12.3' }])
    await writeFile(join(installRoot, 'versions', 'README.txt'), 'not a version')
    expect(resolveVersionedElectron(
      join(installRoot, 'WorkBuddy.exe'),
      electronProfileFor(CN_VARIANT),
    )).toBe(join(installRoot, 'versions', '5.12.3', 'WorkBuddy-app.exe'))
  })

  it('版本附加后缀按主版本号正确比较', async () => {
    const installRoot = join(root, 'WorkBuddy')
    await versionedLayout(installRoot, [
      { dir: '5.12.3-alpha.1' },
      { dir: '5.12.3' },
    ])
    expect(resolveVersionedElectron(
      join(installRoot, 'WorkBuddy.exe'),
      electronProfileFor(CN_VARIANT),
    )).toBeDefined()
  })
})
