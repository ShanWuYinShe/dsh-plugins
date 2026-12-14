/**
 * Browser half: the provider-usage pill in the composer dock.
 *
 * The body is wrapped so an unexpected slot-API drift degrades to a console
 * error rather than throwing into the loader and raising the red "Failed to
 * load plugins" banner — the same defense the sibling packages use, because a
 * purely cosmetic pill must never be able to break the chat page.
 *
 * The guarded boundary itself is covered by the real-entry regression in
 * `test/bundle.test.ts` ("client apply() 的兜底边界对真实入口成立").
 *
 * 注册形状对齐宿主自带的 activity / usage pill（dsh-client-ui-chat 的
 * `statPillInject = () => ({ hooks: { performanceUsage } })`）：**`inject` 是无参
 * 常量函数，注册期不解析任何会话或服务状态**。宿主那两个 pill 从不失效，
 * 结构性原因就在这里——inject 里没有可能失败的步骤。
 *
 * 注册期绝不解析会话/服务状态（历史教训）：宿主按 (entry × 会话绑定) **永久
 * 缓存** inject 结果（`cachedSessionInject`），而 render 期抛错会经
 * `SlotErrorBoundary` / `reportEntryError({abdicate:true})` 把 entry 永久移出投影
 * （`SlotRegistry.abdicated` 只增不减）。两条都表现为「pill 莫名其妙消失、刷新
 * 才好」。因此会话数据一律在**渲染期**取：组件从 standard kit 拿 `sessionId`
 * （renderer 无条件提供），经注入的 `resolveSeat` 现解析；解析失败只影响这一次
 * 渲染，`resolveSeat` 永不抛错。目录快照的响应式订阅走 inject 的
 * `keyedHooks.modelDirectory`（renderer 绑定成组件侧 `useModelDirectory`），
 * 业务组件因此不持有任何订阅机器。
 *
 * 额度数据只有一条通道：apply 里为协议 'provider-usage' 注册的
 * ResourceProvider（`resource-provider.ts`），pill 用 standard kit 的
 * `useResource` 消费。宿主 0.2.2 的 web-app bundle 恒装配
 * `@deepseek-ai/dsh-client-resources`，本包 `dsh.client.inject` 与 Cordis
 * `inject` 都把它声明为硬依赖，因此不保留「resources 缺席时组件内轮询」的
 * 退路——缺席即插件不激活、不渲染，而不是悄悄换一条数据源。
 *
 * 模块一览（改源码时请同步本表；根 test/ 的 module-map 回归会核对双向一致）：
 *
 * - index.tsx — 浏览器侧入口：注册 composer dock 的用量 pill 与 usage 资源协议
 * - resource-provider.ts — usage 的 resource 订阅面（协议注册 + live 流）
 * - ProviderUsagePill.tsx — pill 组件（只剩渲染：早退 + 展开面板）
 * - useProviderUsage.ts — 状态与取数（目录 seat、resource live 流、交互状态）
 * - WindowRow.tsx pill-types.ts — 展开面板的一行窗口、注入面与 props 类型
 * - pill-styles.ts pill-format.ts — 样式表与注入、纯格式化助手
 * - pill-headline.ts fetch-snapshot.ts — 头行文案纯函数、路由取数（fetch+解析）
 * - pill-rate-limit-scope.ts — 限流观测与「当前选中模型」的归属判定
 * - locales.ts — pill 文案
 *
 * @module provider-usage-client
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { ModelDirectory } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { ProviderUsageLocaleKey } from './locales.js'
import { en, zh } from './locales.js'
import { registerProviderUsageResources } from './resource-provider.js'
import { ProviderUsagePill } from './ProviderUsagePill.js'
import type { ProviderUsagePillInjected, ProviderUsageSeat } from './pill-types.js'

/** 本包拥有的 locale 命名空间（dictionary 与绑定共用同一个键）。 */
const LOCALE_NAMESPACE = 'providerUsage'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Provider-usage pill copy. */
    [LOCALE_NAMESPACE]: ProviderUsageLocaleKey
  }
}

/** Stable browser-plugin name. */
export const name = 'provider-usage-client'

/**
 * Client services to wait for.
 *
 * - `slots` — the contribution registry (`@deepseek-ai/dsh-client-ui-renderer`)；
 * - `locale` — the dictionary runtime (`@deepseek-ai/dsh-client-locale`)；
 * - `resources` — the resource model and its `useResource` standard hook
 *   (`@deepseek-ai/dsh-client-resources`)。
 *
 * 三者都是 pill 运行所必需的客户端包（`dsh.client.inject` 声明同一组包名），
 * 因此作为硬依赖等待：缺任何一个，本插件不激活，而不是换一条降级数据路径。
 * 模型目录（`modelDirectories`，dsh-client-ui-model-selection 的客户端服务）
 * 不是硬依赖——没有模型选择 UI 的部署仍应挂载本插件（只是没有可报的
 * provider），它在渲染期经 `ctx.get` 探测。
 */
export const inject = ['slots', 'locale', 'resources']

/**
 * Register the pill's copy, the usage resource protocol, and its composer-dock entry.
 *
 * @param ctx - the browser plugin context.
 */
export function apply(ctx: ClientContext): void {
  try {
    ctx.effect((): (() => void) => {
      try {
        return ctx.locale.register(LOCALE_NAMESPACE, { zh, en })
      } catch (error: unknown) {
        // A duplicate registration (HMR/hot switch where the host already
        // holds this namespace) is ignored; anything else only warns. Letting
        // it escape would skip the slot registration below and the pill would
        // disappear entirely instead of falling back to host copy.
        const message = error instanceof Error ? error.message : String(error)
        if (!message.includes('already')) console.warn('provider-usage: locale dictionary registration failed: ' + message)
        return () => {}
      }
    }, 'provider-usage: pill copy')
    const t = ctx.locale.bind(LOCALE_NAMESPACE) as ProviderUsagePillInjected['t']
    // locale 快照源：宿主 renderer 会把 inject 面的 hooks.locale 绑定成组件侧
    // 的 useLocale selector hook。读的是当前语言（getSnapshot 跟随切换），
    // 数字/时间格式化因此与文案同一语言，而不是浏览器语言。
    const localeSource: ProviderUsagePillInjected['hooks']['locale'] = {
      getSnapshot: () => ctx.locale.getSnapshot(),
      subscribe: listener => ctx.locale.subscribe(listener),
    }
    registerProviderUsageResources(ctx)
    // 与宿主自带 activity / usage pill 同形：`inject` 是无参常量函数，注册期不碰
    // 会话/服务状态（原因见文件头「注册期绝不解析」）。会话数据由组件在渲染期
    // 经 standard kit 的 `sessionId` + 注入的 keyedHooks/resolveSeat 现取。
    ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
      name: 'conversation.composer.dock',
      id: 'provider-usage',
      // order 10 keeps this pill after the harness's own activity / usage
      // entries (order 0 / 1), so the readout reads as an addition to the
      // built-in stats rather than displacing them.
      order: 10,
      // 无参、无副作用、永不抛错：与宿主 statPillInject 同形。locale 快照源只是
      // 一对只读 observable，注册期不读语言、不解析会话。
      inject: (): ProviderUsagePillInjected => {
        // F-PU-11：load 闭包缓存按「这一次 inject 面」持有——宿主按
        // (entry × 会话绑定) 缓存本对象，缓存随它一起回收，不再是模块级
        // WeakMap 那种跨 HMR/reload 存活的隐式全局。
        const loadCache = new WeakMap<ModelDirectory, () => void>()
        return {
          t,
          // 组件只能拿到惰性 load；目录快照走下面的 keyedHooks（官方 reactive
          // 事实通道），组件因此不持有任何订阅机器。
          resolveSeat: (sessionId: unknown) => resolveSeat(ctx, sessionId, loadCache),
          hooks: { locale: localeSource },
          keyedHooks: {
            // 与宿主 ui-plan 的 `plans: (turn) => ObservableSnapshot` 同形：
            // key 是会话 id，值是官方 ModelDirectory.store（getSnapshot +
            // subscribe），renderer 负责把它绑成组件侧 useModelDirectory。
            // 解析失败返回 undefined → hook 返回 undefined，组件这一帧不渲染。
            modelDirectory: (sessionId: string) => resolveSeat(ctx, sessionId, loadCache)?.directory,
          },
        }
      },
    }, ProviderUsagePill))
  } catch (error: unknown) {
    // Degrade silently on the page: the host provider registry is unaffected.
    console.error('[provider-usage] client pill failed to load (host registry unaffected):', error)
  }
}

/**
 * Resolve one session's model seat **at render time**, from the component.
 *
 * 这与宿主自带 pill 的做法一致：注册时不做任何解析，解析发生在组件渲染里，
 * 失败只影响这一次渲染，不会波及 entry 的存活。
 *
 * 三种失败都收敛成 `undefined`（组件据此这一帧不渲染），**绝不抛错**——
 * render 期抛错会让宿主把 entry 永久 abdicate（见文件头）。
 *
 * @param ctx - the browser plugin context (the apply closure's context).
 * @param sessionId - the session whose directory the dock belongs to.
 * @param loadCache - 本次 inject 面私有的 `directory → load` 缓存；调用方
 * （apply 内的 inject 工厂）持有它，宿主缓存 inject 结果时一并存活、随 entry
 * 回收——模块级可变状态因此消失（F-PU-11）。
 * @returns the seat, or undefined when it cannot be resolved right now.
 */
function resolveSeat(
  ctx: ClientContext,
  sessionId: unknown,
  loadCache: WeakMap<ModelDirectory, () => void>,
): ProviderUsageSeat | undefined {
  if (sessionId === undefined || sessionId === null || sessionId === '') return undefined
  // 模型目录是可选服务：ctx.get 是宿主对可选服务的官方读取方式（严格模式下
  // 服务提供方 fiber 未 active 时返回 undefined）。这是**正常中间态**（插件
  // 加载顺序、服务重启），不是错误——等下一次 render 再来一次即可。
  const directories = ctx.get('modelDirectories')
  if (directories === undefined) return undefined
  let directory: ModelDirectory
  try {
    // SessionId 是宿主 branded 类型；本包不复制它的 brand，直接取声明参数类型。
    directory = directories.directoryFor(sessionId as Parameters<typeof directories.directoryFor>[0])
  } catch {
    // 会话 scope 尚未建立（重连期）/已销毁：下一帧再试。
    return undefined
  }
  let load = loadCache.get(directory)
  if (load === undefined) {
    // The model directory is lazy: `current` stays null until someone calls
    // `load()`, which the composer's own model seat does on mount. A pill that
    // only reads the snapshot would sit blank forever on a fresh session, so it
    // must request the load itself.
    load = () => { void directory.load().catch(() => {}) }
    loadCache.set(directory, load)
  }
  return {
    directory: directory.store,
    load,
  }
}
