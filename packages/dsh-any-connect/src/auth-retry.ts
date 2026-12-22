/**
 * auth-retry.ts — WorkBuddy 401 后的单次刷新重试。
 *
 * 官方客户端把业务接口的 401 交给 AuthenticationManager 刷新会话后重放
 * 原请求（WorkBuddy 5.13 的日志可见 `business API 401, deferring to
 * refreshSession`）。插件此前只按本地 expiresAt 刷新；服务端提前撤销会话时，
 * JWT 仍有 28 天有效期，插件便持续发送已撤销的 token。
 *
 * 这里只负责「收到 401 → 刷新一次 → 重放一次」的公共编排。真正强制刷新与
 * 落盘在 WorkBuddyCredentialStore.refreshAfterUnauthorized；ZCode 不传 store，
 * 不参与这条恢复链。
 *
 * @module dsh-any-connect/auth-retry
 */

import type { WorkBuddyCredential } from './auth-types.js'
import { isWorkBuddyUnauthorizedError } from './upstream-workbuddy-http.js'

/** The only credential-store capability this retry layer needs. */
export interface UnauthorizedRefreshStore {
  refreshAfterUnauthorized(staleAccessToken: string): Promise<WorkBuddyCredential>
}

/**
 * Run one upstream request and, on an unauthorized result/error, refresh the
 * WorkBuddy session and replay it exactly once.
 *
 * `isUnauthorized` covers clients such as chatStream that return a classified
 * result instead of throwing. JSON clients throw WorkBuddyHttpError, which is
 * detected here directly.
 */
export async function retryWorkBuddyAfterUnauthorized<T>(options: {
  store?: Partial<UnauthorizedRefreshStore>
  credential: WorkBuddyCredential
  request: (credential: WorkBuddyCredential) => Promise<T>
  isUnauthorized?: (result: T) => boolean
}): Promise<T> {
  let first: T | undefined
  let unauthorizedError: unknown
  try {
    first = await options.request(options.credential)
    if (options.isUnauthorized?.(first) !== true) return first
  } catch (error: unknown) {
    if (!isWorkBuddyUnauthorizedError(error)) throw error
    unauthorizedError = error
  }

  if (options.store?.refreshAfterUnauthorized === undefined) {
    if (unauthorizedError !== undefined) throw unauthorizedError
    return first as T
  }
  const refreshed = await options.store.refreshAfterUnauthorized(options.credential.accessToken)
  return await options.request(refreshed)
}
