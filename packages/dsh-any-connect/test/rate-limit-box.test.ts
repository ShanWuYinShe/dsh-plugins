// @vitest-environment jsdom
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RateLimitBox } from '../client/RateLimitBox.js'
import type { WorkBuddyWebRateLimit } from '../src/status-paths.js'

/**
 * 卡片限流框回归。
 *
 * 这个框是用户「到底到什么时候能接着用」在卡片侧的答案，因此每条断言都在锁
 * 同一件事：**只说上游说过的事实**。有恢复时刻就说几点；没有就如实说「未提供」，
 * 并且给出被限时长——绝不按固定窗口编一个倒计时。
 */

const t = (key: string, params?: Record<string, unknown>): string => {
  if (key === 'rateLimitResetsAt') return `resets:${String(params!['time'])}`
  if (key === 'rateLimitUnknownReset') return `unknown:${String(params!['elapsed'])}`
  if (key === 'rateLimitMeta') return `meta:${String(params!['count'])}:${String(params!['model'])}`
  if (key === 'rateLimitWindow') return `window:${String(params!['seconds'])}s`
  return key
}

let root: Root | null = null
let container: HTMLDivElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => { root?.unmount() })
  container.remove()
  root = null
})

function render(rateLimits: readonly WorkBuddyWebRateLimit[] | undefined, nowMs?: number): string {
  act(() => {
    root!.render(createElement(RateLimitBox, { t: t as never, rateLimits, nowMs }))
  })
  return container.textContent ?? ''
}

describe('RateLimitBox', () => {
  it('没有限流时整块不渲染', () => {
    expect(render(undefined)).toBe('')
  })

  it('上游给了恢复时刻 → 说几点恢复', () => {
    const now = new Date('2026-10-29T10:00:00Z').getTime()
    const text = render([{ blockedAt: now - 60_000, lastSeenAt: now, resetAt: now + 30 * 60_000, status: 429, hits: 2 }], now)
    expect(text).toContain('rateLimitTitle')
    expect(text).toContain('resets:')
    expect(text).not.toContain('unknown:')
  })

  it('上游没给恢复时刻 → 如实说「未提供」，并给出已等时长', () => {
    const now = new Date('2026-10-29T10:00:00Z').getTime()
    const text = render([{ blockedAt: now - 90_000, lastSeenAt: now, status: 429, hits: 3 }], now)
    expect(text).toContain('unknown:2min')
    expect(text).not.toContain('resets:')
  })

  it('显示被拒次数与模型名', () => {
    const now = 1_000_000
    const text = render([{ blockedAt: now, lastSeenAt: now, status: 429, hits: 5, model: 'glm-5.3' }], now)
    expect(text).toContain('meta:5:glm-5.3')
  })

  it('上游披露策略信息时补一行 policy/余量/配额/窗口；没披露则不补', () => {
    const now = 1_000_000
    const text = render([{
      blockedAt: now, lastSeenAt: now, status: 429, hits: 1, model: 'glm-5.3',
      policy: 'rpm', metric: 'requests', limit: 60, remaining: 0, windowSeconds: 60,
    }], now)
    expect(text).toContain('rpm · 0 / 60 · window:60s')

    const bare = render([{ blockedAt: now, lastSeenAt: now, status: 429, hits: 1, model: 'glm-5.3' }], now)
    expect(bare).not.toContain('window:')
  })

  it('模型未知时说「全部模型」而不是留空', () => {
    const now = 1_000_000
    const text = render([{ blockedAt: now, lastSeenAt: now, status: 429, hits: 1 }], now)
    expect(text).toContain('rateLimitAnyModel')
  })

  it('秒级已等时长按秒显示', () => {
    const now = 1_000_000
    const text = render([{ blockedAt: now - 5_000, lastSeenAt: now, status: 429, hits: 1 }], now)
    expect(text).toContain('unknown:5s')
  })
})

describe('RateLimitBox：逐模型展示', () => {
  it('两个模型同时被限 → 各自一个框（标题出现两次）', () => {
    const now = 1_000_000
    const text = render([
      { blockedAt: now, lastSeenAt: now, status: 429, hits: 1, model: 'glm-5.3' },
      { blockedAt: now, lastSeenAt: now, status: 429, hits: 2, model: 'deepseek-v4-pro' },
    ], now)
    expect(text.split('rateLimitTitle')).toHaveLength(3)
    expect(text).toContain('meta:1:glm-5.3')
    expect(text).toContain('meta:2:deepseek-v4-pro')
  })

  it('空数组等同于没有限流', () => {
    expect(render([], 1_000_000)).toBe('')
  })

  it('同一模型两条策略 → 两个框，key 不碰撞（不触发 React 重复 key 警告）', () => {
    // 台账键是 provider+model+policy；此前 key 只取 model，同模型两条策略会
    // 产生重复 key，控制台报错且框可能错位不更新。
    const now = 1_000_000
    const errors: unknown[][] = []
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { errors.push(args) })
    try {
      const text = render([
        { blockedAt: now, lastSeenAt: now, status: 429, hits: 1, model: 'glm-5.3', policy: 'rpm' },
        { blockedAt: now, lastSeenAt: now, status: 429, hits: 2, model: 'glm-5.3', policy: 'tpd' },
      ], now)
      expect(text.split('rateLimitTitle')).toHaveLength(3)
      expect(errors.some(args => String(args[0]).includes('same key'))).toBe(false)
    } finally {
      spy.mockRestore()
    }
  })

  it('明确写出「插件不拦截请求」', () => {
    const now = 1_000_000
    const text = render([{ blockedAt: now, lastSeenAt: now, status: 429, hits: 1 }], now)
    expect(text).toContain('rateLimitNote')
  })
})
