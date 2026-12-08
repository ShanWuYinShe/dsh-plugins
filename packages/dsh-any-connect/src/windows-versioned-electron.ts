/**
 * windows-versioned-electron.ts — 新版 WorkBuddy 版本化安装布局发现。
 *
 * WorkBuddy 5.12.3 起，顶层 `WorkBuddy.exe` 变成 545KB 的激活/启动 stub，
 * 不再带 `version` 与 `resources/app.asar`，也不透传 `-e`；真正的 Electron
 * 在 `<installRoot>/versions/<product-version>/WorkBuddy-app.exe`。插件的
 * 凭据 helper 必须在真正的 Electron 里跑 `loggerGet()`，所以发现流程需要
 * 把顶层候选「升级」到版本化 exe。
 *
 * 本模块只做纯文件系统检查（无子进程），显式 env 与旧版单目录布局都不受影响。
 *
 * @module dsh-any-connect/windows-versioned-electron
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { WorkBuddyElectronProduct } from './variants.js'

/** Semantic comparison of three-part numeric versions with an optional suffix. */
const VERSION_DIR_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$/u

/**
 * Resolve the real Electron for a versioned Windows install, or `undefined`
 * when this is not a versioned layout / no candidate passes validation.
 *
 * Expected layout (all checks are cheap synchronous I/O):
 *   <installRoot>/versions/<version>/WorkBuddy-app.exe
 *   <versionDir>/version
 *   <versionDir>/resources/app.asar                  (listed, never stat'ed — #66)
 */
export function resolveVersionedElectron(
  topLevelExe: string,
  product: WorkBuddyElectronProduct,
): string | undefined {
  const versioned = product.windows.versioned
  if (versioned === undefined) return undefined
  if (basename(topLevelExe).toLowerCase() !== product.windows.exeBasename.toLowerCase()) return undefined

  const installRoot = dirname(topLevelExe)
  let entries
  try {
    entries = readdirSync(join(installRoot, versioned.versionsDirName), { withFileTypes: true })
  } catch {
    return undefined
  }

  let best: { path: string, version: string, parts: [number, number, number] } | undefined
  for (const entry of entries) {
    if (!entry.isDirectory() || VERSION_DIR_PATTERN.test(entry.name) === false) continue
    const versionDir = join(installRoot, versioned.versionsDirName, entry.name)
    let exe: string | undefined
    try {
      // Windows paths are case-insensitive and real installs vary in
      // casing (`WorkBuddy-app.exe`); match the on-disk spelling so this
      // works both on drvfs (WSL) and on case-sensitive filesystems (tests).
      const exeName = readdirSync(versionDir)
        .find(name => name.toLowerCase() === versioned.exeBasename.toLowerCase())
      if (exeName === undefined) continue
      exe = join(versionDir, exeName)
      if (!statSync(exe).isFile()) continue
      // The `version` file holds the Electron runtime version (e.g.
      // 37.10.3-43), not the product version used as the directory name
      // (e.g. 5.12.3) — only require a well-formed version, not equality.
      const runtimeVersion = readFileSync(join(versionDir, 'version'), 'utf8').trim()
      if (!VERSION_DIR_PATTERN.test(runtimeVersion)) continue
      // readdir instead of stat: under an Electron host app.asar is intercepted
      // as a directory, which deterministically rejects every candidate (#66).
      if (!readdirSync(join(versionDir, 'resources')).includes('app.asar')) continue
    } catch {
      continue
    }
    const parts = VERSION_DIR_PATTERN.exec(entry.name)!.slice(1, 4).map(Number) as [number, number, number]
    if (best === undefined || compareVersions(parts, best.parts) > 0) {
      best = { path: exe, version: entry.name, parts }
    }
  }
  return best?.path
}

function compareVersions(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  for (let i = 0; i < 3; i += 1) {
    if (a[i]! !== b[i]!) return a[i]! - b[i]!
  }
  return 0
}
