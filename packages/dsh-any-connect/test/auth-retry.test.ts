import { describe, expect, it, vi } from 'vitest'
import type { WorkBuddyCredential } from '../src/auth.js'
import { retryWorkBuddyAfterUnauthorized } from '../src/auth-retry.js'
import { WorkBuddyHttpError } from '../src/upstream-workbuddy-http.js'

const CREDENTIAL: WorkBuddyCredential = {
  accessToken: 'stale-at',
  refreshToken: 'rt',
  expiresAtMs: Date.now() + 24 * 3600_000,
  domain: 'www.workbuddy.cn',
  uid: 'uid-1',
  source: 'desktop',
}

describe('retryWorkBuddyAfterUnauthorized', () => {
  it('returns a non-401 result untouched without requiring a refresh store', async () => {
    const request = vi.fn(async () => 'ok')
    await expect(retryWorkBuddyAfterUnauthorized({
      credential: CREDENTIAL,
      request,
    })).resolves.toBe('ok')
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('refreshes once and replays a thrown upstream 401 with the new token', async () => {
    const refreshAfterUnauthorized = vi.fn(async () => ({ ...CREDENTIAL, accessToken: 'fresh-at' }))
    const request = vi.fn(async (credential: WorkBuddyCredential) => {
      if (credential.accessToken === 'stale-at') throw new WorkBuddyHttpError(401, 'session revoked')
      return 'ok'
    })

    await expect(retryWorkBuddyAfterUnauthorized({
      store: { refreshAfterUnauthorized },
      credential: CREDENTIAL,
      request,
    })).resolves.toBe('ok')

    expect(refreshAfterUnauthorized).toHaveBeenCalledWith('stale-at')
    expect(request.mock.calls.map(call => call[0].accessToken)).toEqual(['stale-at', 'fresh-at'])
  })

  it('retries a result-returned 401 through the caller-provided classifier', async () => {
    const refreshAfterUnauthorized = vi.fn(async () => ({ ...CREDENTIAL, accessToken: 'fresh-at' }))
    const request = vi.fn(async (credential: WorkBuddyCredential) => credential.accessToken === 'stale-at'
      ? { ok: false as const, status: 401 }
      : { ok: true as const, status: 200 })

    await expect(retryWorkBuddyAfterUnauthorized({
      store: { refreshAfterUnauthorized },
      credential: CREDENTIAL,
      request,
      isUnauthorized: result => !result.ok && result.status === 401,
    })).resolves.toEqual({ ok: true, status: 200 })
    expect(refreshAfterUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('passes through a 401 result when no refresh capability is configured', async () => {
    const unauthorized = { ok: false as const, status: 401 as const }
    await expect(retryWorkBuddyAfterUnauthorized({
      credential: CREDENTIAL,
      request: async () => unauthorized,
      isUnauthorized: result => !result.ok && result.status === 401,
    })).resolves.toBe(unauthorized)
  })

  it('rethrows the original 401 error when no refresh capability is configured', async () => {
    const unauthorized = new WorkBuddyHttpError(401, 'session revoked')
    await expect(retryWorkBuddyAfterUnauthorized({
      credential: CREDENTIAL,
      request: async () => { throw unauthorized },
    })).rejects.toBe(unauthorized)
  })

  it('does not refresh or replay non-401 failures', async () => {
    const refreshAfterUnauthorized = vi.fn(async () => ({ ...CREDENTIAL, accessToken: 'fresh-at' }))
    const request = vi.fn(async () => { throw new WorkBuddyHttpError(500, 'boom') })

    await expect(retryWorkBuddyAfterUnauthorized({
      store: { refreshAfterUnauthorized },
      credential: CREDENTIAL,
      request,
    })).rejects.toThrow('boom')
    expect(refreshAfterUnauthorized).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledTimes(1)
  })
})
