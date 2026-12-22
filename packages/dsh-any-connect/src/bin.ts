#!/usr/bin/env node
/**
 * bin.ts — dsh-any-connect 的独立诊断 CLI（doctor / status / logout）。
 *
 * 与插件本体共用同一份凭据存储与上游客户端，因此 doctor 看到的就是插件运行时
 * 会看到的状态；密钥类输出经 safeMessage 脱敏。
 *
 * @module dsh-any-connect/bin
 */
/** Standalone status/diagnostics CLI for the dsh-any-connect bundle. */

import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { WorkBuddyCredentialStore, workbuddyOwnAuthPath, WORKBUDDY_AUTH_FILE_ENV } from './auth.js'
import { openStandaloneStateStore } from './state-store.js'
import { safeMessage } from './values.js'
import type { WorkBuddyCreditAccount } from './upstream.js'
import { FALLBACK_WORKBUDDY_AI_MODELS, FALLBACK_WORKBUDDY_MODELS, FALLBACK_ZCODE_MODELS } from './catalog.js'
import { FALLBACK_ZCODE_START_PLAN_MODELS } from './zcode-plan-models.js'
import { CN_VARIANT, variantFor, PROVIDER_VARIANTS, WORKBUDDY_VARIANTS, ZCODE_START_PLAN_VARIANT, ZCODE_VARIANT } from './variants.js'
import type { WorkBuddyVariant } from './variants.js'
import { ANYCONNECT_VERSION } from './version.js'
import { currentPlanWindow, startPlanWindows } from './usage.js'
import { summarize } from './credit-ledger.js'
import type { CreditLedgerState } from './credit-ledger.js'
import { isHeartbeatProcessAlive, readHostHeartbeat, workbuddyHostHeartbeatPath } from './host-heartbeat.js'
import { WORKBUDDY_ELECTRON_BIN_ENV } from './desktop-credential-protection.js'
import { createVariantCredentialStore, upstreamClientFor } from './variant-wiring.js'
import { variantIsStartPlan } from './variant-runtime.js'
import { retryWorkBuddyAfterUnauthorized } from './auth-retry.js'

type Action = 'doctor' | 'logout' | 'status'

const JSON_SCHEMA_VERSION = 1

function printHelp(): void {
  process.stdout.write([
    'Usage: dsh-any-connect <doctor|status|logout> [--provider <id>] [--json]',
    '',
    '  doctor   secret-free sign-in and environment diagnostics',
    '  status   sign-in state, remaining WorkBuddy credit, and host-bundle health',
    '  logout   remove the plugin-owned credential copy (the desktop app keeps its sign-in)',
    '  --provider  which product to inspect: workbuddy, workbuddy-ai, zcode,',
    '              or zcode-start-plan (defaults to workbuddy)',
    '  --json   emit one secret-free JSON document (doctor/status only)',
    '',
  ].join('\n'))
}

function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value)}\n`)
}

/**
 * 一次 run() 的进程内句柄：standalone 状态域与台账只读口。
 *
 * 刻意是 run() 的局部变量而不是模块级变量（RULE-051：共享状态必须有 owner）：
 * 模块级句柄在「同一进程内多次调用 run()」（测试、嵌入式调用）时会互相覆盖，
 * 前一次的状态域永远不会被释放。
 */
interface CliState {
  /** standalone 状态域关闭句柄；run() 收尾统一释放。 */
  stateClose?: () => Promise<void>
  /**
   * CLI 侧的台账只读（standalone 单元里的 ledger 表）：status 命令展示「今日已用」。
   * 只读不写——宿主进程是唯一的记账者，短命 CLI 写域有跨进程窗口。
   */
  ledgerReader?: (variantId: string) => Promise<CreditLedgerState | undefined>
}

/** Credential store wired for CLI diagnostics. */
async function makeWorkBuddyStore(variant: WorkBuddyVariant, cli: CliState): Promise<WorkBuddyCredentialStore> {
  // 与插件运行时同一份装配（见 variant-wiring.ts）：计划语义 / 刷新通道都由它
  // 决定，CLI 不再自己拼一遍——历史上正是这里漏掉 transformCredential，把
  // zcode-start-plan 的额度查询指到了 coding 池子。
  // 状态域独立打开（与插件运行时同一存储单元，见 state-store.ts）：logout 删的
  // 域副本与插件运行时所见一致；域打不开时降级文件回落并告警，诊断照常工作。
  // 句柄进程内只开一份（单命令单次），close 由 run() 的收尾统一调用。
  let state
  try {
    const standalone = await openStandaloneStateStore()
    state = standalone
    cli.stateClose = () => standalone.close()
    cli.ledgerReader = variantId => standalone.readLedger(variantId)
  } catch (error: unknown) {
    console.warn(`dsh-any-connect: state domain unavailable (${String(error)}); owned-copy operations use the file fallback`)
  }
  return createVariantCredentialStore({ variant, client: upstreamClientFor(variant), ...state === undefined ? {} : { state } })
}

/** run() 收尾：释放状态域句柄（幂等；未打开过则空操作）。 */
async function closeState(cli: CliState): Promise<void> {
  const close = cli.stateClose
  cli.stateClose = undefined
  cli.ledgerReader = undefined
  await close?.().catch(() => {})
}

/** Compiled-in roster size per provider id. */
const FALLBACK_COUNT_BY_ID = new Map<string, number>([
  [CN_VARIANT.id, FALLBACK_WORKBUDDY_MODELS.length],
  [WORKBUDDY_VARIANTS[1]!.id, FALLBACK_WORKBUDDY_AI_MODELS.length],
  [ZCODE_VARIANT.id, FALLBACK_ZCODE_MODELS.length],
  [ZCODE_START_PLAN_VARIANT.id, FALLBACK_ZCODE_START_PLAN_MODELS.length],
])

function fallbackFor(variant: WorkBuddyVariant): number {
  return FALLBACK_COUNT_BY_ID.get(variant.id) ?? 0
}

async function doctor(jsonOutput: boolean, variant: WorkBuddyVariant, cli: CliState): Promise<number> {
  const store = await makeWorkBuddyStore(variant, cli)
  const status = await store.status()
  const desktopPresent = await store.desktopFilePresent()
  const desktopPath = await store.resolvedDesktopAuthPath()
  // 关键诊断三者:文件在不在(desktopFilePresent)、是不是 5.6 加密信封
  // (desktopFormat)、以及加密时要去执行哪个二进制取密钥(helper)。凭据
  // 存在却仍未登录,只可能是后两者之一。
  const desktopFormat = await store.desktopAuthFormat()
  const helperPath = store.atRestHelperPath()
  const heartbeat = await readHostHeartbeat()
  const hostAlive = heartbeat !== undefined && isHeartbeatProcessAlive(heartbeat)
  const report = {
    schemaVersion: JSON_SCHEMA_VERSION,
    package: 'dsh-any-connect',
    version: ANYCONNECT_VERSION,
    provider: variant.id,
    node: process.version,
    desktopAuthFile: {
      path: desktopPath ?? store.desktopAuthPath() ?? `(no platform default; set ${variant.env ?? WORKBUDDY_AUTH_FILE_ENV})`,
      present: desktopPresent,
      format: desktopFormat,
    },
    atRestHelper: helperPath ?? `(not configured; set ${variant.electron?.envVar ?? '(no helper for this variant)'})`,
    ownAuthFile: workbuddyOwnAuthPath(variant.ownFilename),
    hostHeartbeat: {
      path: workbuddyHostHeartbeatPath(),
      present: heartbeat !== undefined,
      ...heartbeat === undefined ? {} : { registeredAt: heartbeat.registeredAt, pid: heartbeat.pid },
      processAlive: hostAlive,
    },
    signIn: status.state,
    ...status.reason === undefined ? {} : { signInReason: status.reason },
    fallbackModels: fallbackFor(variant),
    hints: [
      ...status.state === 'signed-in' ? [] : [`Sign in once in the ${variant.appName} desktop app, then run status again.`],
      ...desktopPresent ? [] : [`No ${variant.appName} desktop auth file at the expected path; set ${variant.env ?? WORKBUDDY_AUTH_FILE_ENV} if it lives elsewhere.`],
      ...desktopFormat !== 'encrypted' || helperPath !== undefined
        ? []
        : [`The desktop credential is encrypted (WorkBuddy 5.6+) and no ${variant.appName} Electron binary was found; set ${variant.electron?.envVar ?? WORKBUDDY_ELECTRON_BIN_ENV} to the app's Electron executable (for 5.12.3+, versions/<version>/WorkBuddy-app.exe, not the top-level launcher).`],
      ...hostAlive ? [] : ['Host bundle not running in this DSH profile (or the process exited). The browser card and provider are unavailable until DSH starts the plugin.'],
    ],
  }
  if (jsonOutput) {
    printJson(report)
  } else {
    process.stdout.write([
      `${variant.displayName} Connect ${ANYCONNECT_VERSION} on ${process.version}`,
      `Desktop auth file: ${report.desktopAuthFile.present ? 'present' : 'missing'} (${report.desktopAuthFile.path})`,
      `Desktop credential format: ${report.desktopAuthFile.format}`,
      `At-rest key helper: ${report.atRestHelper}`,
      `Host bundle: ${hostAlive && heartbeat !== undefined ? `running (pid ${heartbeat.pid})` : heartbeat !== undefined ? 'stale heartbeat (process exited)' : 'not started'}`,
      `Sign-in state: ${report.signIn}`,
      ...status.reason === undefined ? [] : [`Sign-in reason: ${status.reason}`],
      `Static fallback models: ${report.fallbackModels}`,
      ...report.hints.map(hint => `Hint: ${hint}`),
      '',
    ].join('\n'))
  }
  return status.state === 'signed-in' && desktopPresent ? 0 : 1
}

/**
 * One human-readable credit line per provider family: WorkBuddy speaks in
 * credits, while the two ZCode variants speak the same language as the
 * composer-dock pill (per-model token pools for Start Plan, subscription
 * validity for Coding Plan) — printing the raw total would read "1" for a
 * healthy Coding Plan subscription and an unlabelled token count for Start
 * Plan. Start Plan 上游按模型分池且池子互不通用（2026-10-24 实测），每池一行；
 * Coding Plan 维持订阅有效性单行。
 */
/**
 * 窗口字段的本地化文本：provider-usage 的 i18n 契约允许 `label`/`unit` 是
 * `{en, zh}` 结构（pill 按语言解析）。CLI 的**语义判定**（如「今日待领取」
 * 这个 unit 决定空窗口文案）必须先把两种形态归一成字符串，否则对象永远
 * 不等于字符串字面量——2026-11 回归：Start Plan 的空窗口因此被误报成
 * "Start Plan: active"。
 */
function windowText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value !== null) {
    const zh = (value as { zh?: unknown }).zh
    if (typeof zh === 'string') return zh
    const en = (value as { en?: unknown }).en
    if (typeof en === 'string') return en
  }
  return ''
}

export function humanCredits(
  variant: WorkBuddyVariant,
  credits: { total: number; error?: string } | undefined,
  accounts: readonly WorkBuddyCreditAccount[] | undefined,
): string {
  if (credits?.error !== undefined) return `Remaining credit: unavailable (${credits.error})`
  if (credits === undefined || accounts === undefined) return 'Remaining credit: unknown'
  if (variant.kind !== 'zcode') return `Remaining credit: ${credits.total}`
  const isStartPlan = variantIsStartPlan(variant)
  const windows = isStartPlan ? startPlanWindows(accounts) : currentPlanWindow(accounts)
  const startPlanEmptyCopy = 'Start Plan quota: no active balance today (claim it in the ZCode client)'
  if (windows.length === 0) {
    // 空窗口的结论必须对应当前产品：Start Plan 今天还没领取（去客户端领一次）；
    // Coding Plan 没有「领取」这回事，只能说订阅窗口没返回，并指引 --json 排查。
    return isStartPlan
      ? startPlanEmptyCopy
      : 'Coding Plan quota: no subscription window returned (run with --json for details)'
  }
  const prefix = isStartPlan ? 'Start Plan quota' : 'Coding Plan quota'
  return windows.map(window => {
    if (window.remain === undefined || window.limit === undefined) {
      // Start Plan 的「今日待领取」是一个**没有数字的窗口**（startPlanWindows 的
      // 兜底形态）：文案必须说领取，不能落到通用的 "active"。
      if (isStartPlan && windowText(window.unit) === '今日待领取') return startPlanEmptyCopy
      return `${windowText(window.label)}: active`
    }
    const reset = window.resetsAt !== undefined
      ? `, expires ${new Date(window.resetsAt).toLocaleString()}`
      : ''
    return `${prefix}: ${window.remain.toLocaleString()} / ${window.limit.toLocaleString()} tokens (${windowText(window.label)})${reset}`
  }).join('\n')
}

async function status(jsonOutput: boolean, variant: WorkBuddyVariant, cli: CliState): Promise<number> {
  const store = await makeWorkBuddyStore(variant, cli)
  const authStatus = await store.status()
  const heartbeat = await readHostHeartbeat()
  const hostAlive = heartbeat !== undefined && isHeartbeatProcessAlive(heartbeat)
  const hostState = hostAlive ? 'running' : heartbeat !== undefined ? 'stale' : 'not-started'
  if (authStatus.state !== 'signed-in') {
    if (jsonOutput) {
      printJson({ schemaVersion: JSON_SCHEMA_VERSION, package: 'dsh-any-connect', version: ANYCONNECT_VERSION, provider: variant.id, status: 'signed-out', hostBundle: hostState })
    } else {
      process.stdout.write(`${variant.displayName} Connect: signed out\nHost bundle: ${hostState}\n`)
    }
    return 1
  }
  const workbuddyStore = store as WorkBuddyCredentialStore
  let credits: { total: number; error?: string } | undefined
  let creditAccounts: readonly WorkBuddyCreditAccount[] | undefined
  try {
    const credential = variant.kind === 'workbuddy'
      ? await workbuddyStore.resolve()
      : await workbuddyStore.current()
    if (credential !== undefined) {
      const client = upstreamClientFor(variant)
      const answer = await retryWorkBuddyAfterUnauthorized({
        store: variant.kind === 'workbuddy' ? workbuddyStore : undefined,
        credential,
        request: candidate => client.fetchCredits(candidate),
      })
      credits = { total: answer.total }
      creditAccounts = [...answer.accounts]
    }
  } catch (error: unknown) {
    credits = { total: 0, error: safeMessage(error) }
  }
  let expiresAt: string | undefined
  if (authStatus.expiresAtMs !== undefined && Number.isFinite(authStatus.expiresAtMs)) {
    try {
      expiresAt = new Date(authStatus.expiresAtMs).toISOString()
    } catch {
      expiresAt = undefined
    }
  }
  // 今日消耗统计（credit-ledger）：宿主进程记账、CLI 只读展示；台账缺席
  // （域打不开/今天还没有样本）时省略字段，不编数字。
  let creditsToday: ReturnType<typeof summarize> | undefined
  if (variant.kind === 'workbuddy' && cli.ledgerReader !== undefined) {
    try {
      const ledgerState = await cli.ledgerReader(variant.id)
      creditsToday = ledgerState === undefined ? undefined : summarize(ledgerState.days)
    } catch {
      creditsToday = undefined
    }
  }
  if (jsonOutput) {
    printJson({
      schemaVersion: JSON_SCHEMA_VERSION,
      package: 'dsh-any-connect',
      version: ANYCONNECT_VERSION,
      provider: variant.id,
      status: 'signed-in',
      ...expiresAt === undefined ? {} : { accessTokenExpires: expiresAt },
      ...authStatus.nickname === undefined ? {} : { nickname: authStatus.nickname },
      ...authStatus.domain === undefined || authStatus.domain === '' ? {} : { domain: authStatus.domain },
      source: authStatus.source,
      // credits.total 只对积分制的 WorkBuddy 是一个事实；ZCode 的额度语义是
      // 窗口（quotaWindows），给一个订阅有效性折算的裸 total 只会误导脚本。
      ...variant.kind === 'workbuddy' ? { credits: credits?.total } : {},
      ...credits?.error === undefined ? {} : { creditsError: credits.error },
      ...creditsToday === undefined ? {} : {
        creditsToday: {
          consumed: creditsToday.today.consumed,
          granted: creditsToday.today.granted,
          peak: creditsToday.today.peak,
          samples: creditsToday.today.samples,
        },
      },
      // ZCode 的额度语义与 WorkBuddy 点数不同：窗口按 pill 同一口径给出
      // (Start Plan 是按模型分池的 token 计数池、每池一条，Coding Plan 是
      // 订阅有效性)；这里只给窗口，不给折算后的裸 total。
      ...variant.kind === 'zcode' && creditAccounts !== undefined
        ? { quotaWindows: variantIsStartPlan(variant) ? startPlanWindows(creditAccounts) : currentPlanWindow(creditAccounts) }
        : {},
      hostBundle: hostState,
    })
    return 0
  }
  process.stdout.write([
    `${variant.displayName} Connect: signed in${authStatus.nickname === undefined ? '' : ` as ${authStatus.nickname}`}`,
    ...expiresAt === undefined ? [] : [`Access token expires ${expiresAt} (refresh is automatic)`],
    humanCredits(variant, credits, creditAccounts),
    // 今日消耗（估算口径：宿主进程运行期间的采样差分，样本间「发放+消耗」
    // 抵消的量会被低估；今天还没有样本时不输出这一行）。
    ...(creditsToday === undefined ? [] : [
      `Today: used ${creditsToday.today.consumed}, granted +${creditsToday.today.granted}, peak ${creditsToday.today.peak}`
        + ` (${creditsToday.today.samples} samples, estimated)`,
    ]),
    `Host bundle: ${hostAlive && heartbeat !== undefined ? `running (pid ${heartbeat.pid})` : hostState === 'stale' ? 'stale heartbeat (DSH process exited)' : 'not started in this profile'}`,
    'Client card: load failures are logged to the browser console only; the host provider is unaffected.',
    '',
  ].join('\n'))
  return 0
}

/** Execute one boot-free command. */
export async function run(argv: readonly string[]): Promise<number> {
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h') {
    printHelp()
    return 0
  }
  const [rawAction, ...flags] = argv
  const actions: readonly Action[] = ['doctor', 'logout', 'status']
  if (!actions.includes(rawAction as Action)) {
    process.stderr.write(`dsh-any-connect: expected doctor, logout, or status; got ${JSON.stringify(rawAction)}\n`)
    return 1
  }
  const action = rawAction as Action
  const jsonOutput = flags.includes('--json')
  // 本次 run 的进程内句柄（见 CliState）：不放到模块级，避免同一进程内多次
  // run() 互相覆盖/泄漏状态域。
  const cli: CliState = {}

  // `--provider <id>` (or `--provider=<id>`); absent means the CN provider, so
  // every existing invocation keeps its behaviour.
  let providerId: string | undefined
  const rest: string[] = []
  for (let index = 0; index < flags.length; index += 1) {
    const flag = flags[index]!
    if (flag === '--provider') {
      // 末尾缺值(--provider 后没有参数)必须报错而非静默回落 CN 默认:
      // 「没传 flag」与「传了 flag 没给值」是两种意图,混同会让用户以为
      // 查询的是别的 provider,拿到 CN 的诊断且退出码正常。
      const value = flags[index + 1]
      if (value === undefined) {
        process.stderr.write(`dsh-any-connect: --provider expects a value; expected one of ${PROVIDER_VARIANTS.map(v => v.id).join(', ')}\n`)
        return 1
      }
      providerId = value
      index += 1
      continue
    }
    if (flag.startsWith('--provider=')) {
      providerId = flag.slice('--provider='.length)
      continue
    }
    rest.push(flag)
  }
  const variant = providerId === undefined ? CN_VARIANT : variantFor(providerId)
  if (variant === undefined) {
    process.stderr.write(
      `dsh-any-connect: unknown provider ${JSON.stringify(providerId)}; expected one of ${PROVIDER_VARIANTS.map(v => v.id).join(', ')}\n`,
    )
    return 1
  }
  const unknown = rest.filter(flag => flag !== '--json')
  if (unknown.length > 0 || (jsonOutput && action === 'logout')) {
    process.stderr.write(`dsh-any-connect: invalid options for ${action}: ${flags.join(' ')}\n`)
    return 1
  }
  try {
    switch (action) {
      case 'doctor':
        return await doctor(jsonOutput, variant, cli)
      case 'status':
        return await status(jsonOutput, variant, cli)
      case 'logout': {
        const store = await makeWorkBuddyStore(variant, cli)
        await store.logout()
        process.stdout.write(`${variant.displayName} Connect: removed the plugin-owned credential copy (state domain, file fallback ${workbuddyOwnAuthPath(variant.ownFilename)}); the desktop app's sign-in is untouched\n`)
        return 0
      }
    }
  } catch (error: unknown) {
    process.stderr.write(`dsh-any-connect: ${action} failed: ${safeMessage(error)}\n`)
    return 1
  } finally {
    // 所有出口（含各分支的 return 与异常路径）之后统一释放状态域句柄。
    await closeState(cli)
  }
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = await run(process.argv.slice(2))
}
