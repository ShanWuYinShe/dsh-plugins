/**
 * Same-origin status route for the WorkBuddy plugin card: sign-in state,
 * token expiry, and remaining credit, fetched by the browser half. The route
 * answers loopback browser requests only and never carries token material.
 *
 * @module dsh-any-connect/web-status
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type { WorkBuddyAuthStatus, WorkBuddyCredential } from './auth.js'
import type { WorkBuddyCredits } from './upstream.js'
import { normalizeCredits } from './upstream.js'
import { retryWorkBuddyAfterUnauthorized } from './auth-retry.js'
import { safeMessage } from './values.js'
import type { WorkBuddyModelInfo } from './catalog.js'
import type { CreditLedgerSummary } from './credit-ledger.js'
import type { RateLimitObservation } from './rate-limit.js'
import { hostIsLoopback, originIsLoopback } from './loopback.js'
import { writeJson } from './shim-http.js'
import type { WorkBuddyWebCatalog, WorkBuddyWebCreditDay, WorkBuddyWebCreditToday, WorkBuddyWebModelRow, WorkBuddyWebProbeSection, WorkBuddyWebRateLimit, WorkBuddyWebStartPlanClaim, WorkBuddyWebStatus } from './status-paths.js'
import type { StartPlanPreviewResult } from './zcode-plan-claim.js'

// WorkBuddyWebStartPlanClaim 的形状定义在 status-paths.ts（客户端与宿主共用同一
// 份契约，避免两处各写一遍后漂移）。这里只转出，不再重复声明。

export type { WorkBuddyWebCatalog, WorkBuddyWebModelRow, WorkBuddyWebProbeSection, WorkBuddyWebRateLimit, WorkBuddyWebStartPlanClaim, WorkBuddyWebStatus } from './status-paths.js'

/**
 * 台账观测 → 卡片文档里的限流块。
 *
 * 刻意逐字段搬运而不是展开对象：文档契约在 status-paths.ts 里是对外的稳定面，
 * 台账内部形状（kind/provider 等诊断字段）不该顺带漏出去。
 *
 * @param observation - rate-limit.ts 的一条观测。
 * @returns 卡片可渲染的限流块（策略字段可选，上游没披露就缺席）。
 */
export function toWorkBuddyWebRateLimit(observation: RateLimitObservation): WorkBuddyWebRateLimit {
  return {
    blockedAt: observation.blockedAtMs,
    lastSeenAt: observation.lastSeenAtMs,
    ...observation.resetAtMs === undefined ? {} : { resetAt: observation.resetAtMs },
    status: observation.status,
    ...observation.model === undefined ? {} : { model: observation.model },
    ...observation.policy === undefined ? {} : { policy: observation.policy },
    ...observation.scope === undefined ? {} : { scope: observation.scope },
    ...observation.metric === undefined ? {} : { metric: observation.metric },
    ...observation.limit === undefined ? {} : { limit: observation.limit },
    ...observation.remaining === undefined ? {} : { remaining: observation.remaining },
    ...observation.windowSeconds === undefined ? {} : { windowSeconds: observation.windowSeconds },
    hits: observation.hits,
  }
}

/** Constructor dependencies. */
export interface WorkBuddyStatusRouteOptions {
  /**
   * Structural minimum both credential stores satisfy: sign-in summary for
   * the document, and the current credential (opaque; only consumed when
   * {@link fetchCredits} is provided, which is WorkBuddy-only).
   */
  store: {
    status(): Promise<WorkBuddyAuthStatus>
    current(): Promise<unknown>
    resolve?(): Promise<unknown>
  }
  /**
   * WorkBuddy 5.13 may revoke the access token before its JWT expiry. Runtime
   * supplies this only for the WorkBuddy variants, so a credited 401 can force
   * one refresh and replay the billing request.
   */
  refreshCredentialAfterUnauthorized?: (staleAccessToken: string) => Promise<WorkBuddyCredential>
  /**
   * Live billing answer for the card's credit section.
   *
   * `signal` 是装配方（runtime）的卸载信号（AC-33）：dispose 时在途额度查询
   * 立即中断，而不是等内部 30s 超时。
   */
  fetchCredits?: (credential: WorkBuddyCredential, signal?: AbortSignal) => Promise<WorkBuddyCredits>
  /**
   * 今日消耗台账（credit-ledger.ts，仅积分制变体提供）：fetchCredits 成功后记
   * 一次观测。契约上从不 reject（内部吞错），调用侧仍兜一层——统计故障绝不
   * 拖垮 status 文档。
   */
  recordCredits?: (total: number) => Promise<void>
  /** 回读今日统计 + 近 7 天历史；台账缺席或今日无样本时返回 undefined。 */
  creditSummary?: () => Promise<CreditLedgerSummary | undefined>
  /** Resolve the current model catalog for the card's unified model list. */
  models: () => readonly WorkBuddyModelInfo[]
  /** Resolve where the served models came from, for the card's catalog line. */
  catalog: () => WorkBuddyWebCatalog
  /** Resolve the count of excluded models for this variant. */
  excludedCount?: () => number
  /**
   * 已隐藏模型的完整行（供卡片逐条恢复）。缺席则不展示隐藏区。
   *
   * 与 {@link excludedCount} 并存而非替换：计数用于折叠态的一行摘要，
   * 完整行只在展开隐藏区时才需要渲染。
   */
  excludedModels?: () => readonly WorkBuddyModelInfo[]
  /** Resolve the probe section, for the card's detection controls. Omitted hides it. */
  probe?: () => WorkBuddyWebProbeSection
  /**
   * 今日 Start Plan 待领取探测；只由 Start Plan 变体提供，其余变体省略即不出
   * 该字段。**必须是短超时且不抛错的**：它挂在卡片每 60s 轮询的读路径上，一次
   * 挂死的上游不能拖住整份 status 文档。
   */
  fetchStartPlanClaim?: (credential: WorkBuddyCredential) => Promise<StartPlanPreviewResult>
  /**
   * 装配方的插件卸载信号（AC-33）：额度查询等「消费侧可取消」的在途请求与它
   * 融合，dispose 时立即中断。缺席（纯文档组装/单测）时只受各自内部超时约束。
   */
  signal?: AbortSignal
  /** In-process key authorizing probe control writes; handed to the card. */
  probeKey: string
  /**
   * 当前生效的上游限流（rate-limit.ts 的台账读数），**按模型一条**。
   * 返回 undefined 或空数组即「现在没被限」。可选：没有台账的装配（CLI/测试）
   * 不展示这一块。
   */
  rateLimits?: () => readonly WorkBuddyWebRateLimit[] | undefined
  /** Route path; one per variant. */
  path: string
}

/**
 * Assemble the card's status document. Sign-in state is read-only; credit is
 * a live billing answer whose failure degrades to `creditsError` rather than
 * failing the whole document.
 */
export async function workBuddyWebStatus(
  deps: WorkBuddyStatusRouteOptions,
): Promise<WorkBuddyWebStatus> {
  const authStatus = await deps.store.status()
  if (authStatus.state !== 'signed-in') {
    return authStatus.reason === undefined ? { status: 'signed-out' } : { status: 'signed-out', reason: authStatus.reason }
  }
  const status: WorkBuddyWebStatus = {
    status: 'signed-in',
    ...authStatus.nickname === undefined ? {} : { nickname: authStatus.nickname },
    ...authStatus.domain === undefined || authStatus.domain === '' ? {} : { domain: authStatus.domain },
    ...authStatus.source === undefined ? {} : { source: authStatus.source },
    ...authStatus.expiresAtMs === undefined ? {} : { expiresAt: authStatus.expiresAtMs },
    catalog: deps.catalog(),
    ...deps.excludedCount !== undefined ? { excludedCount: deps.excludedCount() } : {},
    ...deps.probe === undefined ? {} : { probe: deps.probe() },
    // 限流读在「已登录」分支里：未登录时不存在模型通道，报一个空限流块只会
    // 让卡片多一行噪音。上游按模型限流，因此携带的是逐模型数组。
    ...(() => {
      const rateLimits = deps.rateLimits?.()
      return rateLimits === undefined || rateLimits.length === 0 ? {} : { rateLimits }
    })(),
    probeKey: deps.probeKey,
  }
  // One unified row per served model: display name, working window, billing
  // facts, declared efforts, and the larger selectable windows. The rate is
  // normalized here (not in the card) so both halves agree on one display
  // form; the card additionally localizes badge labels.
  const toRow = (model: WorkBuddyModelInfo): WorkBuddyWebModelRow => {
    const rate = model.billing?.free === true ? undefined : normalizeCredits(model.billing?.credits)
    const efforts = model.reasoning?.supportedEfforts
    return {
      id: model.id,
      name: model.name,
      contextWindow: model.contextWindow,
      contextWindows: [...(model.supportedContextWindows ?? [])].sort((a, b) => a - b),
      ...model.billing?.free === true ? { free: true as const } : {},
      ...model.billing?.badges !== undefined && model.billing.badges.length > 0 ? { badges: model.billing.badges } : {},
      ...rate === undefined ? {} : { credits: rate },
      ...model.billing?.rateUnknown === true ? { rateUnknown: true as const } : {},
      ...efforts === undefined || efforts.length === 0 ? {} : { efforts: [...efforts] },
    }
  }
  const models: readonly WorkBuddyWebModelRow[] = deps.models().map(toRow)
  // 隐藏区与可见区用**同一个** toRow：同一个模型在两处必须显示同一个价格与
  // 同一组档位，否则用户会以为隐藏后模型"变了"。
  const excludedModels = deps.excludedModels?.().map(toRow) ?? []
  const statusWithModels: WorkBuddyWebStatus = {
    ...status,
    models,
    ...excludedModels.length === 0 ? {} : { excludedModels },
  }
  const statusWithClaim = { ...statusWithModels, ...await startPlanClaimSection(deps) }
  try {
    if (deps.fetchCredits !== undefined) {
      const credential = deps.store.resolve === undefined
        ? await deps.store.current()
        : await deps.store.resolve()
      if (credential !== undefined) {
        const typedCredential = credential as WorkBuddyCredential
        const credits = await retryWorkBuddyAfterUnauthorized({
          ...deps.refreshCredentialAfterUnauthorized === undefined
            ? {}
            : {
                store: {
                  refreshAfterUnauthorized: deps.refreshCredentialAfterUnauthorized,
                },
              },
          credential: typedCredential,
          request: candidate => deps.fetchCredits!(candidate, deps.signal),
        })
        // 今日统计（credit-ledger）：先记本次观测再回读，读到的一定含刚记的样本。
        // record/summary 按契约从不 reject，这里仍兜一层——统计故障只降级为
        // 「没有今日统计」，绝不把 status 文档变成 500。
        if (deps.recordCredits !== undefined) {
          try {
            await deps.recordCredits(credits.total)
          } catch {
            // 台账写失败不影响积分展示。
          }
        }
        let todayFrame: WorkBuddyWebCreditToday | undefined
        let history: readonly WorkBuddyWebCreditDay[] | undefined
        if (deps.creditSummary !== undefined) {
          try {
            const summary = await deps.creditSummary()
            if (summary !== undefined) {
              const { today } = summary
              todayFrame = {
                consumed: today.consumed,
                granted: today.granted,
                peak: today.peak,
                samples: today.samples,
              }
              history = summary.history.map(day => ({ date: day.date, consumed: day.consumed, granted: day.granted }))
            }
          } catch {
            // 台账读失败同上：省略 today/history 字段。
          }
        }
        return {
          ...statusWithClaim,
          credits: {
            ...credits,
            ...todayFrame === undefined ? {} : { today: todayFrame },
            ...history === undefined ? {} : { history },
          },
        }
      }
    }
  } catch (error: unknown) {
    return { ...statusWithClaim, creditsError: safeMessage(error) }
  }
  return statusWithClaim
}

/**
 * 今日 Start Plan 领取提示（仅 Start Plan 变体）。
 *
 * 三种状态的映射是这一段的核心：
 * - 探测成功且清单非空 -> `available`（带 plan_id/name + captchaRequired）；
 * - 探测成功但清单为空 -> `none`（今日已领取，是**正常**结论）；
 * - 探测失败/超时/没凭据 -> `unknown`（**绝不塌成 none**）。
 *
 * 本函数自身**从不抛错**：status 是卡片的读路径，一次探测故障不能把整份文档
 * 变成 500。任何异常都在这里收敛成 `unknown` + 脱敏原因。
 */
async function startPlanClaimSection(
  deps: WorkBuddyStatusRouteOptions,
): Promise<{ startPlanClaim?: WorkBuddyWebStartPlanClaim }> {
  if (deps.fetchStartPlanClaim === undefined) return {}
  try {
    const credential = await deps.store.current()
    if (credential === undefined) return { startPlanClaim: { state: 'unknown', reason: '未读取到凭据' } }
    const preview = await deps.fetchStartPlanClaim(credential as WorkBuddyCredential)
    if (preview.status === 'ok') {
      const first = preview.plans[0]
      if (first === undefined) return { startPlanClaim: { state: 'none' } }
      return {
        startPlanClaim: {
          state: 'available',
          planId: first.planId,
          ...first.name === undefined ? {} : { planName: first.name },
          // 领取必须过一次阿里云验证码（客户端渲染进程签发，Node 侧无法生成），
          // 所以插件能自动做的到此为止：探测自动、领取手动。
          captchaRequired: true,
        },
      }
    }
    return { startPlanClaim: { state: 'unknown', reason: safeMessage(preview.message) } }
  } catch (error: unknown) {
    return { startPlanClaim: { state: 'unknown', reason: safeMessage(error) } }
  }
}

/**
 * The status route's handler, extracted so tests can mount it on a bare server.
 *
 * 威胁模型（AC-11）：`probeKey` 是写路由（probe-route）的准入门槛，此前它随
 * **无鉴权**的 GET 状态文档发给任何「环回 Origin」的页面——本地另一个端口上的
 * 页面/被投毒的开发服务器同样满足环回，等于把门槛送给它。现在：
 * - 宿主 webServer 不设 CORS 头，跨源页面本来就**读不到响应体**；
 * - 再由这里要求 `Sec-Fetch-Site: same-origin`（浏览器填、页面 JS 无法伪造）
 *   才下发 key——两层任一失效都 fail closed。
 * 同用户的本机进程不在威胁模型内：它不经过这条路由也能直接改状态文件。
 */
export function workBuddyStatusHandler(
  deps: WorkBuddyStatusRouteOptions,
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  return async (req, res) => {
    if (req.method !== 'GET') {
      writeJson(res, 405, { error: 'method not allowed' })
      return
    }
    // 与探针路由同口径：Host 必环回（挡 DNS 重绑定导航/表单）+
    // Origin 必环回（挡跨站读），缺一即 403。
    if (!hostIsLoopback(req.headers.host) || !originIsLoopback(req.headers.origin)) {
      writeJson(res, 403, { error: 'request-not-trusted' })
      return
    }
    try {
      const document = await workBuddyWebStatus(deps)
      // 只在同源页面请求下下发 probeKey（见上方威胁模型）。
      if (req.headers['sec-fetch-site'] !== 'same-origin' && 'probeKey' in document) {
        delete (document as { probeKey?: string }).probeKey
      }
      writeJson(res, 200, document)
    } catch (error: unknown) {
      writeJson(res, 500, { error: safeMessage(error) })
    }
  }
}

/** Mount the GET status route on an optional webServer context. */
export function registerWorkBuddyStatusRoute(ctx: Context, deps: WorkBuddyStatusRouteOptions): void {
  ctx.effect(() => {
    const dispose = ctx.webServer.register({
      kind: 'exact',
      path: deps.path,
      handler: workBuddyStatusHandler(deps),
      auth: 'anonymous',
    })
    return () => {
      dispose()
    }
  }, 'dsh-any-connect: Web status route')
}
