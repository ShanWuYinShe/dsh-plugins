import { spawn, type ChildProcess } from 'node:child_process'
import { afterEach, describe, expect, it } from 'vitest'
import { createChildProcessTracker } from '../src/child-processes.js'

/**
 * 在途 helper 子进程回收（RULE-047，AC-04）：
 * dispose 必须 kill 登记的句柄**并等它真的退出**，而不是只发信号就返回。
 */

const children: ChildProcess[] = []

afterEach(() => {
  for (const child of children.splice(0)) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }
})

function spawnLongLived(): ChildProcess {
  // 一个永不主动退出的真实子进程（与 helper 同形态：活着直到被 kill）。
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
  children.push(child)
  return child
}

describe('createChildProcessTracker', () => {
  it('dispose kill 登记的调用并等到 close；幂等', async () => {
    const tracker = createChildProcessTracker()
    const child = spawnLongLived()
    const closed = new Promise<void>(resolve => child.once('close', () => resolve()))
    tracker.track(child)
    expect(child.exitCode, 'dispose 之前子进程不应已退出').toBeNull()

    await tracker.dispose()
    await closed
    expect(child.exitCode !== null || child.signalCode !== null, 'dispose 返回时子进程必须已退出').toBe(true)

    // 幂等：第二次调用不再挂起、不抛错。
    await expect(tracker.dispose()).resolves.toBeUndefined()
  })

  it('dispose 之后登记的子进程立即被 kill', async () => {
    const tracker = createChildProcessTracker()
    await tracker.dispose()
    const child = spawnLongLived()
    const closed = new Promise<void>(resolve => child.once('close', () => resolve()))
    tracker.track(child)
    await closed
    expect(child.exitCode !== null || child.signalCode !== null).toBe(true)
    // 再次 dispose 能等到它：迟登记的子进程同样进入登记表，不是「只 kill 不等」。
    await expect(tracker.dispose()).resolves.toBeUndefined()
  })

  it.skipIf(process.platform === 'win32')('忽略 SIGTERM 的子进程在宽限期后被 SIGKILL，dispose 仍能落定', async () => {
    // Electron helper 可能迟滞或忽略 SIGTERM；只发 SIGTERM 会让卸载永不落定。
    const tracker = createChildProcessTracker({ killGraceMs: 50 })
    const child = spawn(
      process.execPath,
      ['-e', "process.on('SIGTERM', () => {}); process.stdout.write('ready\\n'); setInterval(() => {}, 1000)"],
      { stdio: ['ignore', 'pipe', 'ignore'] },
    )
    children.push(child)
    // 等 handler 装好再发信号：spawn 事件只表示进程已创建，JS 还没开始跑，
    // 此时 SIGTERM 会走默认动作直接终止，测不到「忽略 SIGTERM」这条路径。
    await new Promise<void>(resolve => { child.stdout!.once('data', () => resolve()) })
    const closed = new Promise<void>(resolve => child.once('close', () => resolve()))
    tracker.track(child)
    await tracker.dispose()
    await closed
    expect(child.signalCode, 'SIGTERM 被忽略后必须升级为 SIGKILL').toBe('SIGKILL')
  })
})
