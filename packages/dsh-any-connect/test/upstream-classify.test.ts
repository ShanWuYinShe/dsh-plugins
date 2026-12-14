import { describe, expect, it } from 'vitest'
import { classifyUpstreamError } from '../src/upstream-shared.js'

/**
 * 上游失败分类回归。
 *
 * 关键点：**HTTP 状态码不是语义**。智谱把欠费、套餐到期、无模型权限、风控封禁
 * 和真限流全塞进 HTTP 429（官方错误码表），而只有「限流」值得重试。按状态码
 * 一刀切会让不可重试的失败被无限重试，用户永远等不到成功。
 */

describe('classifyUpstreamError：智谱 429 里的多种语义', () => {
  it('1302 触发用户速率限制 = 真限流，可重试', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":1302,"message":"您的账户已达到速率限制"}}')).toBe('soft_rate')
  })

  it('1305 平台服务过载 = 真限流，可重试', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":1305,"message":"该模型当前访问量过大"}}')).toBe('soft_rate')
  })

  it('1113 账户已欠费 = 不可重试（重试永远不会成功）', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":1113,"message":"您的账户已欠费"}}')).toBe('hard_credit')
  })

  it('1309 套餐已到期 = 不可重试', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":1309,"message":"套餐已到期"}}')).toBe('hard_credit')
  })

  it('1311 套餐未开通该模型 = 换模型而非重试', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":1311,"message":"当前套餐未开通该模型"}}')).toBe('auth_forbidden')
  })

  it('1313 账号被风控封禁 = 申诉而非重试', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":1313,"message":"账号已被封禁"}}')).toBe('auth_forbidden')
  })

  it('带空格的 code 形态同样识别（上游序列化不统一）', () => {
    expect(classifyUpstreamError(429, '{"error": {"code": 1113}}')).toBe('hard_credit')
  })

  it('字符串形态的 code 同样识别（上游序列化不统一）', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":"1113","message":"您的账户已欠费"}}')).toBe('hard_credit')
    expect(classifyUpstreamError(429, '{"code": "1305"}')).toBe('soft_rate')
  })

  it('更长数字不误判：11135 不是 1113', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":11135}}')).toBe('soft_rate')
  })

  it('未知错误码的 429 仍按限流处理（默认可重试是更安全的姿态）', () => {
    expect(classifyUpstreamError(429, '{"error":{"code":9999,"message":"something"}}')).toBe('soft_rate')
  })

  it('错误码只在 429 分支生效：非 429 的 1113 不改变原分类', () => {
    // 400 走 client，不该因为正文里出现错误码就被当成欠费。
    expect(classifyUpstreamError(400, '{"error":{"code":1113}}')).toBe('client')
  })

  it('401/403 里也按 code 字段归类：12153 登录态失效 → session_dead', () => {
    expect(classifyUpstreamError(401, '{"code":12153,"msg":"登录态已失效"}')).toBe('session_dead')
    expect(classifyUpstreamError(403, '{"code":"12153"}')).toBe('session_dead')
  })

  it('12153 不再裸子串匹配：requestId 里碰巧含 12153 的 5xx 仍是服务端故障', () => {
    // 旧实现 body.includes('12153') 会把它判成 session_dead → shim 回 401 →
    // 宿主显示「API 密钥无效」，与真实原因（上游 500）完全无关。
    expect(classifyUpstreamError(500, '{"request_id":"a12153b","message":"boom"}')).toBe('server')
  })
})

describe('classifyUpstreamError：既有口径不回退', () => {
  it('402 余额耗尽 = hard_credit', () => {
    expect(classifyUpstreamError(402, 'insufficient balance')).toBe('hard_credit')
  })

  it('普通 403 仍是授权拒绝', () => {
    expect(classifyUpstreamError(403, '{"code":11140}')).toBe('auth_forbidden')
  })

  it('5xx 归为服务端故障', () => {
    expect(classifyUpstreamError(503, 'busy')).toBe('server')
  })
})
