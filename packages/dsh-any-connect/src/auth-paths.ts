/**
 * auth-paths.ts — 认证文件路径解析：插件自有副本、桌面端候选路径与 WSL 映射。
 *
 * 2026-10-08 从 1160 行的 auth.ts 拆出：类型、路径解析、ZCode 解析、文档解析与
 * 存储类原本在一个文件里。auth.ts 退化为 re-export 门面，对外 API 不变。
 *
 * @module dsh-any-connect/auth-paths
 */

import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { dshHomePath } from '@deepseek-ai/dsh-home-paths'
import { findWslWindowsUserDirs, isWsl, windowsPathForWsl, wslPathForWindows } from './wsl.js'
import { CN_VARIANT, type WorkBuddyVariant } from './variants.js'

// WSL 判定与路径转换本体在 ./wsl.ts（desktop-discovery 链路同源共用）；这里
// re-export 维持拆分前的对外 API 不变。
export { findWslWindowsUserDirs, isWsl, windowsPathForWsl, wslPathForWindows }

/** Basename of the plugin-owned credential copy inside the Harness home. */
const WORKBUDDY_AUTH_FILENAME = '.workbuddy-auth.json'

/** Env variable that overrides the desktop auth-file location. */
export const WORKBUDDY_AUTH_FILE_ENV = 'WORKBUDDY_AUTH_FILE'

/**
 * Directory (relative to the Harness home) holding the plugin's own credential
 * copies. 2026-10-11 起自有副本收敛进这个专用子目录（`.dsh-any-connect/`），不再
 * 平铺 `$DSH_HOME` 根——宿主官方包的既有先例是 `dsh-agent-presets` 的
 * `dshHomePath('.agent-presets')` 点前缀子目录。真正的持久化位在状态域
 * （`storages/dsh_any_connect/`，见 state-store.ts）；这里的文件路径只剩
 * 「域不可用时的回落」一个用途。
 */
export const WORKBUDDY_STATE_DIRNAME = '.dsh-any-connect'

/** Plugin-owned copy path inside the Harness home state directory.
 *
 * 用宿主的 `dshHomePath` 而不是手拼 `join(resolveDshHome(), …)`：路径归一化与
 * 「DSH_HOME 相对/绝对」语义只该有宿主一个实现（同仓其它包也用它）。
 */
export function workbuddyOwnAuthPath(filename: string = WORKBUDDY_AUTH_FILENAME): string {
  return dshHomePath(WORKBUDDY_STATE_DIRNAME, filename)
}

/** Directory portion of the desktop auth path, shared by both products. */
const DESKTOP_AUTH_DIR_PARTS = ['CodeBuddyExtension', 'Data', 'Public', 'auth'] as const

/**
 * WorkBuddy 5.13 moved its data directory from `CodeBuddyExtension/Data/Public`
 * to a separate `<dataFolderName>/auth` directory (`product.json#dataFolderName`
 * is `.workbuddy`; the international app uses `.workbuddy-ai`). The desktop
 * app leaves the old file behind after migrating, so a reader that only knows
 * the legacy path sends a stale access token and gets an APISIX HTTP 401 HTML
 * page. Probe the current location first.
 *
 * The CN and AI apps are separate products: CN only ever writes under
 * `.workbuddy/auth`, AI under `.workbuddy-ai/auth`. Each variant's own
 * directory is authoritative; the other product's directory is only probed
 * for AI (some installs keep the AI sign-in under the CN data dir). This
 * mirrors provider-gateway's per-variant data-directory order.
 */
function desktopDataDirsFor(variant: WorkBuddyVariant): readonly string[] {
  return variant.id === 'workbuddy-ai' ? ['.workbuddy-ai', '.workbuddy'] : ['.workbuddy']
}

/** Current-layout auth files under a user profile, in variant-specific order. */
function currentLayoutDesktopAuthCandidates(
  profile: string,
  filename: string,
  variant: WorkBuddyVariant,
): string[] {
  return desktopDataDirsFor(variant).map(dir => join(profile, dir, 'auth', filename))
}

/** Windows desktop credential candidates visible from a WSL process. */
function wslDesktopAuthCandidates(
  home: string,
  filename: string,
  variant: WorkBuddyVariant,
): string[] {
  const profile = windowsPathForWsl(process.env['USERPROFILE'])
    ?? join('/mnt/c/Users', basename(home))
  const localAppData = windowsPathForWsl(process.env['LOCALAPPDATA'])
    ?? join(profile, 'AppData', 'Local')
  const roamingAppData = windowsPathForWsl(process.env['APPDATA'])
    ?? join(profile, 'AppData', 'Roaming')
  // WSL 用户名常与 Windows 用户名不一致；和 ZCode 凭据发现一样扫描挂载的
  // Windows 用户目录，避免新布局写在别的 profile 下时漏掉。
  const profiles = [...new Set([profile, ...findWslWindowsUserDirs(process.env, home)])]
  return [
    ...profiles.flatMap(p => currentLayoutDesktopAuthCandidates(p, filename, variant)),
    join(localAppData, ...DESKTOP_AUTH_DIR_PARTS, filename),
    join(roamingAppData, ...DESKTOP_AUTH_DIR_PARTS, filename),
  ]
}

/**
 * Platform-default candidates for the WorkBuddy desktop app's auth file, in
 * probe order. The 5.13 data-directory layout is probed first (per-variant
 * order), then the legacy CodeBuddyExtension paths: Local then Roaming on
 * Windows, Application Support on macOS, .config on Linux. WSL probes the
 * mounted Windows locations (current layout first, including other Windows
 * user profiles) before the native Linux location.
 */
export function defaultDesktopAuthCandidates(variant: WorkBuddyVariant = CN_VARIANT): string[] {
  const home = homedir()
  const filename = variant.desktopFilename ?? 'workbuddy-desktop.info'
  if (process.platform === 'darwin') {
    return [
      ...currentLayoutDesktopAuthCandidates(home, filename, variant),
      join(home, 'Library', 'Application Support', ...DESKTOP_AUTH_DIR_PARTS, filename),
    ]
  }
  if (process.platform === 'win32') {
    return [
      ...currentLayoutDesktopAuthCandidates(home, filename, variant),
      join(home, 'AppData', 'Local', ...DESKTOP_AUTH_DIR_PARTS, filename),
      join(home, 'AppData', 'Roaming', ...DESKTOP_AUTH_DIR_PARTS, filename),
    ]
  }
  if (process.platform === 'linux') {
    const linux = [
      ...currentLayoutDesktopAuthCandidates(home, filename, variant),
      join(home, '.config', ...DESKTOP_AUTH_DIR_PARTS, filename),
    ]
    return isWsl() ? [...wslDesktopAuthCandidates(home, filename, variant), ...linux] : linux
  }
  return []
}

/** Windows ZCode credential candidates visible from a WSL process. */
function wslZCodeDesktopCandidates(home: string, filename: string = 'credentials.json'): string[] {
  const profile = windowsPathForWsl(process.env['USERPROFILE'])
    ?? join('/mnt/c/Users', basename(home))
  const localAppData = windowsPathForWsl(process.env['LOCALAPPDATA'])
    ?? join(profile, 'AppData', 'Local')
  const roamingAppData = windowsPathForWsl(process.env['APPDATA'])
    ?? join(profile, 'AppData', 'Roaming')

  const candidates: string[] = [
    join(profile, '.zcode', 'v2', filename),
    join(localAppData, '.zcode', 'v2', filename),
    join(roamingAppData, '.zcode', 'v2', filename),
    join(localAppData, 'zcode', 'v2', filename),
    join(roamingAppData, 'zcode', 'v2', filename),
  ]

  // 如果 WSL 用户名和 Windows 用户名不同，通过枚举 Windows 用户目录补充候选
  const userDirs = findWslWindowsUserDirs(process.env, home)
  for (const dir of userDirs) {
    if (dir === profile) continue
    candidates.push(
      join(dir, '.zcode', 'v2', filename),
      join(dir, 'AppData', 'Local', '.zcode', 'v2', filename),
      join(dir, 'AppData', 'Roaming', '.zcode', 'v2', filename),
      join(dir, 'AppData', 'Local', 'zcode', 'v2', filename),
      join(dir, 'AppData', 'Roaming', 'zcode', 'v2', filename),
    )
  }

  return [...new Set(candidates)]
}

/**
 * Platform-default candidates for the ZCode desktop app's credentials file, in
 * probe order.
 * - macOS: ~/.zcode/v2/credentials.json, ~/Library/Application Support/(.)zcode/v2/credentials.json
 * - Windows: %USERPROFILE%\.zcode\v2\credentials.json, AppData Local/Roaming roots
 * - WSL: Windows profile & AppData via WSL mount first, then native Linux paths
 * - Linux: ~/.zcode/v2/credentials.json, ~/.config/(.)zcode/v2/credentials.json
 */
export function defaultZCodeDesktopCandidates(filename: string = 'credentials.json'): string[] {
  const home = homedir()
  if (process.platform === 'darwin') {
    return [
      join(home, '.zcode', 'v2', filename),
      join(home, 'Library', 'Application Support', 'zcode', 'v2', filename),
      join(home, 'Library', 'Application Support', '.zcode', 'v2', filename),
    ]
  }
  if (process.platform === 'win32') {
    const localAppData = process.env['LOCALAPPDATA'] ?? join(home, 'AppData', 'Local')
    const roamingAppData = process.env['APPDATA'] ?? join(home, 'AppData', 'Roaming')
    return [
      ...new Set([
        join(home, '.zcode', 'v2', filename),
        join(localAppData, '.zcode', 'v2', filename),
        join(roamingAppData, '.zcode', 'v2', filename),
        join(localAppData, 'zcode', 'v2', filename),
        join(roamingAppData, 'zcode', 'v2', filename),
      ]),
    ]
  }
  if (process.platform === 'linux') {
    const linux = [
      join(home, '.zcode', 'v2', filename),
      join(home, '.config', 'zcode', 'v2', filename),
      join(home, '.config', '.zcode', 'v2', filename),
    ]
    return isWsl() ? [...new Set([...wslZCodeDesktopCandidates(home, filename), ...linux])] : linux
  }
  return [join(home, '.zcode', 'v2', filename)]
}

/**
 * Platform-default candidates for one variant, in probe order.
 */
export function desktopAuthCandidatesFor(variant: WorkBuddyVariant): string[] {
  if (variant.kind === 'zcode') {
    return defaultZCodeDesktopCandidates(variant.desktopFilename ?? 'credentials.json')
  }
  return defaultDesktopAuthCandidates(variant)
}
