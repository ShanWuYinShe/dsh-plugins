/**
 * session-projection-bridge.ts — 官方持久化 projection 缓存（`ctx.sessionProjectionCache`）
 * 的唯一探测入口。
 *
 * 归档面板的列表标题此前走 `sessionQuery.readTitleSnapshots()`，官方实现会先
 * `persistence.list()` 再逐个 **整条读取会话日志**（`readColdSessionLog`）折
 * title——归档会话越多、日志越大，面板打开越慢（全量日志读 + JSON 解析）。
 * 宿主的官方会话列表对 cold 会话并不读日志：它读
 * `sessionProjectionCache.checkpointRowsForHeader()`，
 * 从 storageDomain 的内存表零 I/O 取 projection 行（title 是其一）。
 *
 * 0.3.0-alpha.1 起官方读面去掉了已解码的 `cachedSnapshot()` /
 * `cachedPredecessorTitle()`：`checkpointRowsForHeader(header, { acceptLowerFormatVersion: true })`
 * 一次返回身份匹配的未解码行（`key → {ver, seq, val}`，同格式与低格式代际通吃，
 * 高格式永不下发）。官方 State Map 解码 title 行的条件是 key 命中注册、
 * `ver` 等于 title 状态版本、且 `val` 通过 `string().min(1).nullable()` schema；
 * 本桥复刻这三件最小校验，任一不满足按未命中回落——行不可用时宁可慢读，
 * 不可把异形值当标题展示。
 *
 * 本模块只做「探测 + 最小契约收窄」，不把官方 d.ts 漂移渗进 host 上下文：
 * - 服务缺席 / 形状不符 / 探测抛错 → 返回 `undefined`，调用方回落原有
 *   sessionQuery 批量标题 / 逐条直读；
 * - 每次读取都自带 try/catch：一个损坏的缓存行不得让整个列表失败。
 *
 * 为什么探测走 `ctx.get` 而非 inject：`sessionProjectionCache` 由
 * `@deepseek-ai/dsh-session-projection-cache` 提供，并非所有 profile 都挂载
 * （headless/SDK 可能没有）；声明为必填会让插件在这些部署上无法激活。
 *
 * @module @chaoset/session-archive/session-projection-bridge
 */

import type { SessionHeader } from '@deepseek-ai/dsh-session'
import type { SessionProjectionCache } from '@deepseek-ai/dsh-session-projection-cache'

/** 官方服务键（抽常量让注入面与测试桩共用同一处字面量）。 */
export const SESSION_PROJECTION_CACHE_SERVICE = 'sessionProjectionCache'

/** title projection 行的键（官方 `titleProjectionDefinition.key`）。 */
const TITLE_ROW_KEY = 'title'

/**
 * title 状态版本（官方 `titleProjectionDefinition.stateVersion`，0.3.0-alpha.1）。
 * 宿主若升版改 schema，本桥校验不过即回落慢读路径——慢但不会错，不追随猜测。
 */
const TITLE_ROW_STATE_VERSION = 1

/**
 * 零 I/O 读取一个会话标题：命中缓存返回 `string`，缓存明确记录「无标题」
 * 返回 `null`，缓存里没有该会话/行不可用返回 `undefined`（调用方回落
 * 原有读路径）。
 */
export type CachedArchiveTitle = (header: SessionHeader) => string | null | undefined

/**
 * 探测官方持久化 projection 缓存。
 *
 * @param get - `ctx.get` 的绑定；极简 ctx 可能连 get 都没有，故取可选。
 * @returns 零 I/O 标题读取函数；服务缺席或形状不符时 `undefined`。
 */
export function resolveCachedArchiveTitle(get: unknown): CachedArchiveTitle | undefined {
  if (typeof get !== 'function') return undefined
  let cache: unknown
  try {
    cache = (get as (name: string) => unknown)(SESSION_PROJECTION_CACHE_SERVICE)
  } catch {
    // 探测本身抛错（极简 ctx / 代理语义变化）：照样回落。
    return undefined
  }
  if (cache === null || typeof cache !== 'object') return undefined
  const readRows = (cache as Partial<SessionProjectionCache>).checkpointRowsForHeader
  if (typeof readRows !== 'function') return undefined
  const service = cache as SessionProjectionCache
  return (header) => {
    try {
      // acceptLowerFormatVersion：只读 title 一键——跨 Session-format 代际的
      // 低格式记录只暴露这一行，其它 projection 语义不保证兼容（官方接口
      // 要求调用方自担被点名的键跨代际可信，此处即 title）。
      const rows: unknown = readRows.call(service, header, { acceptLowerFormatVersion: true })
      if (rows === null || typeof rows !== 'object') return undefined
      const row: unknown = (rows as Record<string, unknown>)[TITLE_ROW_KEY]
      if (row === null || typeof row !== 'object') return undefined
      const { ver, val } = row as { ver?: unknown; val?: unknown }
      if (ver !== TITLE_ROW_STATE_VERSION) return undefined
      if (typeof val === 'string') return val.length > 0 ? val : undefined
      // null = 该会话在缓存记录里就是「无标题」，是有效事实；其它形状 = 不可用。
      return val === null ? null : undefined
    } catch {
      // 缓存行损坏/版本不匹配：本次按未命中处理，不连累整表。
      return undefined
    }
  }
}
