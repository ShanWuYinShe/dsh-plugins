## 0.3.41 (2026-12-14)

### 优化

* **适配 DSH 宿主 0.3.0-rc.2，并向后兼容 0.3.0-alpha.1**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.3.0-rc.2`；`engines.dsh` → **同线兼容范围** `>=0.3.0-alpha.1 <0.3.1-0`（对照 alpha.1 → rc.1 → rc.2 的公共类型/导出 diff：projection 缓存读面除注释外无变化，本包桥接层继续走 `checkpointRowsForHeader(header, { acceptLowerFormatVersion: true })` 未解码行口径，无破坏性变更；第三方运行时依赖零漂移）；
  * 底层依赖同步宿主转正：`@deepseek-ai/cordis` → `~4.2.0`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0`、`@deepseek-ai/schemastery` → `~3.20.0`（与 alpha.4 版 `lib/` 逐字节一致）；
  * 隔离实例验证：0.3.0-rc.2 与 0.3.0-alpha.1（旧宿主）两套环境、本地 link 安装本版均通过——插件卡片在册且启用，侧边栏「归档」入口与归档面板空态正常渲染，控制台与宿主日志零报错。

## 0.3.41-alpha.4 (2026-12-12)

### 优化

* **适配 DSH 宿主 0.3.0-alpha.1（预发布线）**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.3.0-alpha.1`；`engines.dsh` → **精确构建基线 `0.3.0-alpha.1`**（本轮宿主存在破坏性变更，按精确基线发布，不再兼容 0.2.3 线）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` → `~4.2.0-alpha.4`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0-alpha.4`、`@deepseek-ai/schemastery` → `~3.20.0-alpha.4`；
  * **projection 缓存读面迁移（破坏性变更适配）**：宿主删除 `SessionProjectionCache.cachedSnapshot()` / `cachedPredecessorTitle()` 已解码读面，归档列表标题改走 `checkpointRowsForHeader(header, { acceptLowerFormatVersion: true })` 读取未解码行；桥接层复刻官方 State Map 解码口径（只认 `title` 行、`ver` 须等于官方 title 状态版本 1、`val` 为非空字符串或 null），不满足即按未命中回落原有批量/直读路径；
  * Typert 工件按新宿主契约重新生成；0.3.0-alpha.1 隔离实例验证：侧边栏「归档」入口与归档面板空态正常渲染，控制台与宿主日志零报错。

## 0.3.41-alpha.3 (2026-12-07)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.4（预发布线），并向后兼容 0.2.3-alpha.2**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.4`；`engines.dsh` → **同线兼容范围** `>=0.2.3-alpha.2 <0.2.4-0`（沿用上一轮已隔离实例验证的 alpha.2 下界；本轮对照 alpha.3→alpha.4 的公共类型与包导出 diff，未发现本插件使用的破坏性变更）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` → `~4.2.0-alpha.3`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0-alpha.3`、`@deepseek-ai/schemastery` → `~3.20.0-alpha.3`；
  * 宿主的 `dsh-session` 内部模块重整（`preparation` / `request-header` / `tool-history` 移除，新增 `session` / `store`）、`dsh-api-session-controller` 移除 `fileReferences` 远程命名空间与 `dsh-file-reference` 依赖，均非本插件使用的面；
  * 0.2.3-alpha.4 隔离实例验证：侧边栏「归档」入口与归档面板空态正常渲染，控制台与宿主日志零报错。

## 0.3.41-alpha.2 (2026-11-30)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.3（预发布线），并向后兼容 0.2.3-alpha.2**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.3`；`engines.dsh` → **同线兼容范围** `>=0.2.3-alpha.2 <0.2.4-0`（已在 0.2.3-alpha.2 隔离实例验证装载与核心链路）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` 升至 `~4.2.0-alpha.2`，`@deepseek-ai/cordis-plugin-loader` 升至 `~1.2.0-alpha.2`，`@deepseek-ai/schemastery` 升至 `~3.20.0-alpha.2`；
  * 跟随宿主约定，`@deepseek-ai/dsh-client-ui-slots` 的类型导入与 `declare module` 增强迁到 `/client` 子路径（宿主已把该包类型面迁到 `lib/types/client`，根导出上的 `types` 仅为兼容残留）；纯类型改动，无运行时影响；
  * 宿主 `SessionHeader.origin` 扩为 `'subagent' | 'side'`（新增 side conversation 分类），本插件不依赖该字段；`dsh-client-ui-sidebar` 的 `sidebar.session.action` 契约变更不影响本插件使用的 `sidebar.footer.action`；Typert 工件按新宿主契约重新生成，隔离实例验证归档面板链路正常。

## 0.3.41-alpha.1 (2026-11-22)

### 优化

* **严格对齐 DSH 0.2.3 宿主 Node.js 运行时契约**：
  * 清除对旧版 Node.js（24.9.0-24.22.2）的向后兼容声明，`engines.node` 严格提升为官方规范 `^24.22.3 || >=26.13.1`（包含内置 undici 安全漏洞补丁）；
  * 确认零向后兼容残留，保持精确构建基线 `engines.dsh: 0.2.3-alpha.2`。

## 0.3.41-alpha.0 (2026-11-22)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.2（预发布线）**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.2`，`engines.dsh` → 精确构建基线 `0.2.3-alpha.2`；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` 升至 `~4.2.0-alpha.1`，`@deepseek-ai/cordis-plugin-loader` 升至 `~1.2.0-alpha.1`，`@deepseek-ai/schemastery` 升至 `~3.20.0-alpha.1`；
  * 宿主 0.2.3-alpha.2 会话持久化与投影缓存契约无破坏性变更。

## 0.3.40 (2026-11-19)

### 优化

* **适配 DSH 宿主 0.2.2-rc.5，并向后兼容 0.2.2-rc.2**：全仓 `@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.5`；`engines.dsh` 保持**同线兼容范围** `>=0.2.2-rc.2 <0.2.3-0`。
  rc.5 相对 rc.4 宿主无影响本插件的 API/行为变更，第三方运行时依赖零漂移。

## 0.3.39 (2026-11-18)

### 优化

* **适配 DSH 宿主 0.2.2-rc.4，并向后兼容 0.2.2-rc.2**：全仓 `@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.4`；`engines.dsh` 保持**同线兼容范围** `>=0.2.2-rc.2 <0.2.3-0`。
  rc.4 相对 rc.3 宿主无影响本插件的 API/行为变更，第三方运行时依赖零漂移。

## 0.3.38 (2026-11-14)

### 优化

* **适配 DSH 宿主 0.2.2-rc.3，并向后兼容 0.2.2-rc.2**：`@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.3`；`engines.dsh` 由精确 `0.2.2-rc.2` 改为**同线兼容范围**
  `>=0.2.2-rc.2 <0.2.3-0`。rc.3 相对 rc.2 无影响本插件的 API/行为变更（归档面板使用的
  `sessionProjectionCache` 与侧边栏 slot 契约均未变），同一宿主线内的 rc 升级不再需要重装插件。

## 0.3.37 (2026-11-12)

### 性能

* **大量归档时归档面板加载慢**：列表标题此前走 `sessionQuery.readTitleSnapshots()`，
  官方实现对 cold 会话是**逐条完整读取会话日志**折 title——归档越多、日志越大，
  面板打开与 30s 静默刷新越慢，且每次刷新都重复读。现在：
  - 标题优先读宿主官方持久化 projection 缓存
    （`ctx.sessionProjectionCache.cachedSnapshot()`，与官方会话列表同一数据源，
    零 I/O），仅缓存未命中才回退批量/逐条读日志，并把结果按文件 mtime 缓存在进程内；
  - 行元数据（体积/修改时间）复用 stat 快照 `location` 的单次文件 stat，
    不再逐行重跑 `persistence.stat()` + 代际目录扫描。
  实测（200 个归档、19MB 合成日志、隔离宿主 0.2.2-rc.2）：面板打开从基线平均
  526ms 降到稳态 52ms（两轮 6 次平均 92ms，含首轮 223ms）；即使 projection 缓存
  缺失（headless/旧数据），首轮后也稳定在 57–79ms，不再每次刷新读日志。

### 文档

* README「工作原理」更新列表标题来源（projection 缓存优先）与回退边界；
  「限制」补充未挂载 projection 缓存的部署的首次读日志成本。

## 0.3.36 (2026-11-12)

### 优化

* **适配 DSH 宿主 0.2.2-rc.2（稳定线）**：`@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-rc.2`，
  `engines.dsh` → 精确 `0.2.2-rc.2`；`zod` 跟随宿主升到 `4.6.6`；Typert 客户端声明映射
  `lib/typert.remote-client.d.ts.map` 按官方生成器 rc.2 的 `validateExport` 新要求随包发布。
  rc.2 对 `dsh-api-session-controller` 的破坏性调整不在本插件 import 面内，无需代码改动。

## 0.3.35 (2026-11-06)

### 修复

* **在线重载后插件入口消失（`$mount` 卸载钩子被丢弃）**：客户端 `apply` 此前丢弃
  `ctx.remote.$mount()` 返回的 TypertDisposer，宿主在线重组合/重载后 Remote 仍视为
  「已挂载」而新入口无法重新挂载。现在收集全部卸载 disposer，并在 `apply` 返回的
  清理函数与失败路径中逐个调用，重载后入口可正常恢复。

### 文档

* README 安装/卸载章节补 scoped registry 一次性前置与重启后行为说明。

## 0.3.34 (2026-11-05)

### 修复

* **归档列表的访问控制**：`list()` / `count()` 对非 owner Peer 逐会话
  `ctx.remoteAccess.allows({kind:'session'})` 过滤（与官方 `session/list` 同一模型），
  不再返回未过滤的归档会话元数据聚合。
* locale 字典注册交回 `ctx.effect` 的 disposer；删除确认计时器加卸载清理。
* 客户端 Remote 失败按 code 本地化（`session-archive/not-archived`、`remote-access/denied`、
  `gateway/cancelled`），未知 code 回退「技术文本 + code」。
* **符号链接防护**：会话目录与代际文件清理先 `lstat`——目录被换成符号链接、或目录内
  条目是符号链接时不跟随、不递归删除目标，只删除持久化定位到的真实文件并告警。
* 消息列表 key 改稳定身份（时间 + 序号）；`:hover` 规则加 `@media (hover: hover)`。

### 新增

* 导出官方 `Config` schema（`detailMaxMessages` 200 / `messagePreviewChars` 2000 /
  `titleReadConcurrency` 4，正整数校验）；patch 非法值经 logger 告警并回退默认。

### 优化

* 删除旧宿主兼容分支：`count()` 失败回退 `list()`、history `live` 失败原因映射、
  `exportFilename` 死助手；内容块识别只认 0.2.2-rc.1 的 `tool-call` 形状并让仅含工具调用的
  助手消息计入总数与占位摘要。
* 清理死代码/无效 props，`t: any` 统一为 `TFunc`；发布产物只含运行时文件。

### 重构

* **破坏性删除的保护从墙钟启发式改为显式状态**：删除前读宿主 `ctx.sessions` 判断会话是否
  仍在内存（命中即 `busy` 拒绝），删除后做一次无等待的文件复验；移除 60s mtime 窗、300ms
  沉降窗与体积增长判定。内存中的归档会话不再可删，宿主重启/会话卸载后可删；`needsRestart`
  在实践中不再产生（字段保留为删除竞态兜底）。
* **Remote 取消能力（RULE-037）**：5 个方法末尾声明 `signal: AbortSignal`（Gateway 注入，
  非 wire 参数），透传持久化 `open/read/stat`、标题索引、并发限流与批量循环；入口预取消即拒。
* **@Remote 能力方法**：detail 在方法内做归档成员闸门并抛 `RemoteError`；delete/unarchive
  在方法内完成入参断言/去重、归档成员分流与结果合并，不再是单行转发。
* **客户端类型取生成面**：删除手写 Remote 形状，`ArchiveRemoteService` 从
  `TypertRemoteNamespaceMap` 推导；面板组件 props 改为官方 `PropsRuntime`/`InjectFace`/
  `PropsLocale` 组合，去掉 `any`；分页/可见数量改 render 期派生，notice 清空移入手势。
* **测试分层**：新增真实 `cordis-plugin-loader` 装配真实包入口 + 真实文件世界的
  composition 用例（含 dispose→移除→重装）、jsdom 面板行为用例、Remote 取消用例。

### 重构

* **@Remote 能力方法彻底落位**：`list` / `count` / `detail` / `delete` / `unarchive` 的业务方法体
  整体搬进 `SessionArchiveGateway`（@Remote 方法即能力实现），删除 `archive-host*.ts` 三个
  转发层；`createHostContext` 收敛为内部依赖装配。行为不变。
* 测试：host 夹具改为真实 `Context` + `ctx.plugin(Gateway)` 装配；新增 client slot 的 HMR
  dispose→移除用例、jsdom 面板全链路（22 用例：筛选/分页/全选/详情/恢复/两段式删除/
  部分失败本地化/导出/轮询/焦点陷阱等）与格式化全分支用例；本包 lines 覆盖 93.86%，
  逐文件全部 ≥85%。

## 0.3.33 (2026-11-04)

### 新增

* **适配 DSH 0.2.2-rc.1 正式版（稳定线）**：`@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-rc.1`，`engines.dsh` → 精确 `0.2.2-rc.1`；vendor 依赖随宿主稳定线前移（`@deepseek-ai/cordis ~4.1.0`）。
* 文件定位改用宿主公开快照 `SessionPersistenceSnapshot.location.path`；Remote 服务面 @Remote 装饰器化、Typert 工件由官方生成器产出。

### 修复

* **批量删除 / 恢复的会话级授权**：`delete` / `unarchive` 把批量 `sessionIds` 逐项声明为 session 资源，非 owner 调用也按每个会话逐项授权，不再退化成 global 判定。
* **彻底删除的降级路径**清理同目录同会话的旧代际文件；仍有残留或归属无法确认时该 id 记 `failed` 而非 `deleted`。
* detail 的「非归档成员」错误改用官方 `RemoteError`（稳定 code `session-archive/not-archived` + details）。
* 客户端入口面收敛 / 删除死元数据导出。

### 优化

* 行为不变的模块化收敛与类型收紧；精确匹配宿主 `engines.dsh`。

## 0.3.33-alpha.2 (2026-11-03)

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.3`**：全部 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-alpha.3`，`engines.dsh` → 精确 `0.2.2-alpha.3`；vendor 依赖 `@deepseek-ai/cordis` 前移到 `~4.0.6-alpha.2`。`dsh-session` / `dsh-session-persistence` / `dsh-session-query` / `dsh-session-title` / `dsh-workspace` 在 alpha.3 均无源码变化；`dsh-api-session-controller` 的投影帧内部改动不影响本插件（仅作为客户端模块图依赖声明），无代码适配。

## 0.3.33-alpha.1 (2026-11-01)

### 优化

* **版本线前移到 `0.3.33` 预发布线**：稳定线已归档 `0.3.32`，发布门禁要求预发布版本必须高于所有已归档版本（含稳定线），本次仅前移版本号、无功能改动；后续 alpha 迭代与收敛转正都在 `0.3.33` 线上推进。

## 0.3.32-alpha.6 (2026-10-30)

### 破坏性变更

* **批量删除/恢复的 `@Remote` 声明 session 资源**：`delete`/`unarchive` 增加 resources reader，把批量 `sessionIds` 逐项声明为 session 资源。官方访问控制不会检查方法未声明的资源——此前批量删除/恢复在非 owner 调用下按 global 判定，可绕过会话级授权；现在按每个会话逐项授权（owner 正常使用不受影响）。

### 变更

* detail 的「非归档成员」错误改用官方 `RemoteError`（稳定 code `session-archive/not-archived` + details），调用方不再只拿到 gateway/internal 折叠错误。
* 彻底删除的降级路径清理同目录同会话的旧代际文件（`session[.vN].jsonl[.zstd]`）：仍有残留或归属无法确认时该 id 记 `failed` 而非 `deleted`，不再出现「报告已删除、旧代际仍留在磁盘」。
* 新增 `test/remote-resources.test.ts`，用官方反射 API 钉住各 Remote 方法的资源声明与端点集合。

## 0.3.32-alpha.5 (2026-10-30)

### 破坏性变更

* **兼容声明改为精确匹配宿主版本**：`engines.dsh` 由 `^0.2.2-alpha.2` 改为 `0.2.2-alpha.2`（不带范围操作符）。每个插件版本只声明它发布时实际适配的 DSH 版本——DSH 升级（含同线 alpha→rc→下一 alpha）后必须安装对应重新发布的插件版本；宿主安装/启动会严格按精确版本判定兼容性，确需跨版本使用可用宿主 `allow-version <包>@<版本> --dsh-version <版本> --accept-risk` 显式接受风险。插件索引（market）同步对每个版本做精确 pin。
## 0.3.32-alpha.4 (2026-10-30)

### 重构

* **行为不变的优雅化**（与 sandbox-extra-roots 同批）：`limitedConcurrency<T>` 泛型化 + `SNAPSHOT_CONCURRENCY` 常量替代魔法数；`messageText` 去 `(b.function as any)` 强转；client `archive-format` 的 formatBytes/formatTime/shortId/sameItems 具体类型化（structured row）；locales `en` 改为 `Record<keyof typeof zh, string>`（缺键即 typecheck 红）；删死代码 `validateConfig`、悬空焦点陷阱注释与两处未使用变量；修正 `rowFor` 错位文档块。

## 0.3.32-alpha.3 (2026-10-29)

### 重构

* **客户端入口面收敛**：`client/index.tsx` 只保留 `apply` / `inject`；11 个值转发、3 个类型转发与 `css` 转发删除，测试改从 `../client/archive-entries.js` / `../client/styles.js` 直接导入；`styles.ts` 的 CSS 注入改为入口显式副作用 `import './styles.js'`（行为等价）。
* **删除死元数据导出**：服务入口不再导出小写 `config`（Cordis 只认大写 `Config`，entry 的 config 来自 profile patch，小写导出从未被读取）。

## 0.3.32-alpha.2 (2026-10-29)

### 重构

* **适配 DSH 宿主 `0.2.2-alpha.2` 契约**：`dsh.host` → 官方 `engines.dsh`（`^0.2.2-alpha.2`）；`engines.node` 提升到 `>=24.9.0`；补 `dsh.manifestVersion: 1`；`dsh.client.inject` 由 cordis 服务名改为真实客户端包名（`@deepseek-ai/dsh-client-ui-renderer` / `dsh-client-locale` / `dsh-api-remotes` / `dsh-api-workspace-controller` / `dsh-api-session-controller`）并声明 devDependencies。
* **Typert 工件改官方生成器产出**：`./typert` 与 `./remote` 由 `@deepseek-ai/dsh-typert-generator` 在构建期生成；删除手写 `typert.host.ts`、`typert-loader.ts`（createRequire 多级 fallback + 手写装饰器模拟）、入口的动态 import 兜底与类型别名 `dsh.d.ts`；入口不再导出测试便利值 `createArchiveHost`（测试改相对路径导入）。
* **Remote 服务面 @Remote 装饰器化**：`src/remote.ts` 直接 `import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'`（`super(ctx, 'sessionArchive')` 字面量服务键），方法参数/返回类型收敛到新增的 `src/types.ts`（`./types` 子路径）；客户端改为消费生成的 `./remote` 工件，删除手写 `REMOTE_CONTRIBUTION` 与 passthrough codec。
* **清除旧兼容实现**：删除 `legacy-migrate.ts` 与未使用的 `config-store.ts`（会话归档没有配置保存入口；配置迁移随旧版删除）；`archive-host-queries` 的消息时间标注改为官方 `number` 以对齐 Remote 边界类型。

## 0.3.32-alpha.1 (2026-10-29)

### 文档

* README 对齐当前实现：删除 `unarchiveSession` 缺失降级的过时描述（宿主必填契约，缺失即 typecheck 红灯）；`failed` 词表 `live` 标注 0.3.20 起宿主不再产出；删除拒绝统一为 busy 沉降观察口径。顺带修正仓库内 0.3.32-alpha.0 小节的 locate 表述（该节原文「回退 locate 诊断钩子」与实现相反）。

## 0.3.32-alpha.0 (2026-10-28)

### 新增

* **文件定位改用宿主公开快照 `SessionPersistenceSnapshot.location.path`**：`fileInfo` 先读 `persistence.stat()` 快照里的标准 `location`（DSH 0.2.2 新增）；location 缺失按 `unknown` 谨慎拒绝，不再回退已废弃的 `locate` 诊断钩子——本次适配整体移除了 locate 兼容分支（宿主 0.2.2 公开契约的 `SessionPersistence` 只剩 `create`/`open`/`flush`/`stat`/`list`）。

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.2` 预发布线**：`dsh.host` 与全部 `@deepseek-ai/dsh-*` 依赖对齐 `^0.2.2-alpha.2`，vendor 依赖同步前移。

## 0.3.31 (2026-10-24)

- 维护: 依赖分层——react/@types/react/@deepseek-ai/cordis/vitest 按实际 import 声明至本包 devDependencies;无功能变化。

## 0.3.30 (2026-10-24)

### 重构

* **宿主协议依赖移入 devDependencies**：将 `@deepseek-ai/dsh-typert-protocol` 移入 `devDependencies`，全包保持零运行时依赖声明，运行时通过宿主环境解析，防止本地 profile 产生旧版本副本。

## 0.3.29 (2026-10-24)

### 优化

* **适配 DSH 宿主 0.2.1-rc.3 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-rc.3`。

## 0.3.28 (2026-10-22)

### 优化

* **归档面板表头刷新按钮增加矢量旋转动效**：
  * 在表头刷新按钮中补充精致的矢量刷新图标（SVG），刷新中图标平滑顺时针自旋（`sa-spin-icon`）；
  * 文本恒定保持「刷新」，兼顾无布局位移与直观的加载反馈。

## 0.3.27 (2026-10-21)

### 优化

* **会话归档面板 UI 全面对齐 DSH 原生视觉规范**：
  * 弹窗容器升级为 16px 圆角，外层遮罩引入 6px 虚化效果（`backdrop-filter: blur(6px)`），投影使用宿主标准大浮层阴影 `var(--dsw-shadow-lv3)`；
  * 搜索输入框聚焦时采用 `var(--dsw-alias-brand-primary)` 品牌色光圈（`box-shadow: 0 0 0 2px color-mix(...)`）；
  * 会话项卡片圆角规整为 12px，悬停采用 `var(--dsw-alias-bg-layer-2)` 微升动效，选中态采用品牌色柔和底色与边框高亮；
  * 危险与确认操作按钮的文本色改用 `var(--dsw-alias-label-primary-foreground, #fff)` 规范 token，确保深色模式对比度；各处计数器与时间启用等宽数值。

## 0.3.26 (2026-10-17)

### 新增与优化

* **适配 DSH 0.2.1-rc.2 正式版（稳定线）**：依赖基线与 `dsh.host` 对齐 `^0.2.1-rc.2`；
* **归档管理空状态交互升级**：筛选无结果时提供一键「清空筛选条件」按钮，快速重置搜索状态；
* **单行一键导出 Markdown 与状态细化**：每行支持独立导出 Markdown，细化运行中会话导出提示；
* **消息摘要提取兜底**：纯工具调用消息自动提取 `[tool_name]` 占位摘要；
* **架构模块化重构**：面板逻辑拆解为单一职责状态与操作 hook，提高稳定性与维护性。

## 0.3.26-alpha.12 (2026-10-16)

### 优化

* **归档管理空状态与交互体验提升**：
  * 在搜索关键词无匹配时，空状态区域提供一键「清空筛选条件」按钮，点击立即重置过滤词，无需手动选中输入框清空，提升快速定位会话时的操作流体验。

## 0.3.26-alpha.11 (2026-10-16)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.5` 预发布线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-alpha.5`。

## 0.3.26-alpha.10 (2026-10-16)

### 优化

* **归档列表支持单行一键导出 Markdown**：在每行归档项中直接提供「导出 Markdown」快捷操作，提升单个会话归档保存效率。
* **批量导出状态提示细化**：当勾选的会话全为运行中状态时，提供针对性提示文案（运行中会话仅支持结束后导出），替代宽泛的未勾选提示。

### 修复

* **纯工具调用消息的文本摘要提取兜底**：当消息中无 text 块仅包含工具调用块时，自动提取工具名生成占位摘要 `[tool_name]`，防止归档列表中标题与摘要留白。

## 0.3.26-alpha.9 (2026-10-16)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.4` 预发布线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-alpha.4`。

## 0.3.26-alpha.8 (2026-10-15)

### 优化

* **单会话单行一键恢复**：在列表每行的操作区直接提供「恢复」按钮，用户恢复单个会话无需再经历「勾选复选框 → 滚动至工具栏 → 点击恢复所选 → 复位勾选」的冗长路径；同时底层批量操作与状态同步保持单行与多选兼容。

### 修复

* **Markdown 导出文件名空格替换正则修正**：修正 `exportFilename` 中由于字面正则多转义反斜杠（`\\s`）导致标题中空格无法被替换为连字符的问题，并补充单测覆盖。

## 0.3.26-alpha.7 (2026-10-14)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.3` 预发布线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-alpha.3`。

## 0.3.26-alpha.6 (2026-10-10)

### 修复

* **批量删除在畸形应答下谎报成功数**：`useArchiveActions.runBatch` 原用 `result.deleted || result.restored || []` 取值，是「真值即取」——`{deleted: "x", restored: ["r"]}` 会取到字符串 `"x"`，随后 `doneIds.length` 得到的是字符串长度而非删除条数，面板会把 1 个失败项报成成功。改为按「是数组才取」回退，并把决策核抽成纯函数 `summarizeBatchResult`（另过滤非字符串元素作纵深防御）。正常应答逐例与旧实现等价（已用旧实现逐字复刻对拍确认）。
* **旧版配置迁移会覆盖用户的行编辑**：迁移改用 `edit(current)` 以 Loader 侧当前值为合并基，不再用 `apply` 时刻的配置快照——否则 `apply` 与迁移完成之间发生的一次行 reload（用户新编辑）会被旧快照覆盖。

### 变更

* **sessionQuery 可选探测收敛为单一来源**：新增 `session-query-bridge.ts`，host 上下文不再直接 import 官方 query 类型。服务缺席（返回 `null` → 逐行回退直读）的语义逐字不变；保留该快路径是因为 `list()` 是徽标关闭态每 5 秒每标签页的轮询端点，删掉会让轮询退化成「每条会话开整条事件流取标题」。
* **client 远程贡献描述符的最小类型收敛**：新增 `passthroughCodec(typeSymbol): TypertCodec` 取代 `any` 泛滥的 `passthroughSchema`；描述符本身保持逐条内联字面量——仓根 `typert-surface-parity` 用正则从源码文本解析路由键，抽工厂会让静态解析漏条目。
* 删除 `@deepseek-ai/dsh-session-projection` devDependency（包内零引用，且其实测并非类型链必要件）。

## 0.3.26-alpha.5 (2026-10-10)

### 修复

* **client 打包按行缩进污染模板字面量**：`scripts/build.mjs` 的按行缩进会把 esbuild minify 产出的跨行模板字面量（`join("\n")` 被 minify 成含真换行的模板字面量）内部注入缩进空格，归档条目文本的分隔符被改写。打包改为 body 直接嵌入不做按行缩进（单测直跑源码不经 minify+缩进故未覆盖，端到端核查发现）。

### 变更

* **配置持久化切换官方 configEditor**：与 sandbox-extra-roots 同批改造（config-store.ts 两包逐字一致）——退役自建的 `~/.dsh/plugins/session-archive/config.json`，0.3.x 的旧配置在启动时一次性并入 profile patch，旧文件改名 `*.imported` 保留。
* **配置作用域从全局一份变为 per-profile**（官方 patch 模型即如此）。该包远程服务本无配置写入端点，此变化主要影响启动时旧配置文件的读取位置。

## 0.3.26-alpha.4 (2026-10-09)

### 修复

* ** locales 导出 `TFunc` 类型并收紧 ArchiveDeleteAck 的 props**：`t` 此前标为 `any`，键名拼错只能等运行时空白上屏；收紧后拼错直接 typecheck 报红。行为不变（插值仍按面板既有口径手动 replace）。

## 0.3.26-alpha.3 (2026-10-09)

### 修复

* **依赖对齐宿主 `0.2.1-alpha.2`**：全部 `@deepseek-ai/dsh-*` 依赖 range 升到 `^0.2.1-alpha.2`。
## 0.3.26-alpha.2 (2026-10-05)

### 修复

* **依赖树整体对齐宿主 `0.2.1-alpha.1` 线，清除旧基线残留**：`bun.lock` 从零重新解析，清掉上一轮适配遗留的 `0.2.0-rc.2` 旧线子树（`packages` 条目 611 → 362），`@deepseek-ai/*` 不再同名双版本并存；`cordis` 可选 peer 随之修正（`cordis-plugin-include` 1.0.9 → 1.0.10-alpha.1、`cordis-plugin-group` 1.0.4 → 1.0.5-alpha.1）。
* **工具链依赖升到最新补丁**：`@types/node` `^26.6.3` → `^26.6.4`、`jsdom` `^30.1.1` → `^30.1.2`。

## 0.3.26-alpha.1 (2026-10-04)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.1` 预发布线**：依赖范围与 `dsh.host` 对齐 `~0.2.1-alpha.1`。

## 0.3.25 (2026-09-29)

### 优化

* **适配 DSH 宿主 0.2.0-rc.2 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.0-rc.2`。

## 0.3.24 (2026-09-28)

### 优化

* **适配 DSH 宿主 0.2.0-rc.1 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.0-rc.1`；本次宿主契约变化均为纯新增。
* **移除不可达的宿主降级分支**：`stat` 与 `unarchiveSession` 在宿主契约上均为必填，删除「缺失时回退全量 list() / 返回空」的死代码与对应测试（行为不变，纯清理）。

## 0.3.23 (2026-09-28)

### 修复

* **深色主题下用户消息白底白字**：会话详情的用户气泡底色是 `--dsw-alias-brand-primary`（浅色主题近黑、深色主题近白），文字却写死 `#fff`，深色主题下对比度仅 1.05:1、整条用户消息看不见；改用主题令牌 `--dsw-alias-label-primary-foreground`（与宿主主按钮同一配对），两种主题都约 18:1。
* **用户角色标签压白底看不见**：`用户` 标签是气泡上方的兄弟节点，落在行背景而非品牌色气泡内，白色字在浅色主题下同样不可见；改用 `--dsw-alias-label-secondary`。

## 0.3.22 (2026-09-28)

### 优化

* **归档弹窗视觉层级**：遮罩加深（0.25→0.55）并模糊背后页面，面板由 640px/72vh 放大到 780px/84vh、背景抬到 layer-1，头部新增数量 pill（筛选时显示命中/总数），解决弹窗与页面“融在一起”、列表太小的问题。
* **选中行高亮**：勾选的行加品牌色描边，批量操作时看得清选了哪几行；搜索框与行内边距同步放大，补键盘焦点描边与窄屏适配。

## 0.3.21 (2026-09-27)

### 新增

* **归档筛选**：工具条输入框按标题、工作区路径或会话 ID 子串即时筛选（前端过滤，不发请求）；筛选无匹配时有独立提示。
* **归档排序**：排序按钮在最近修改/体积/标题间循环切换；标题排序不区分大小写、无标题行排最后，排序比较跨环境确定。
* **批量导出 Markdown**：勾选多个会话一键导出为单个 Markdown 文件（`---` 分页线分隔）；任一会话详情加载失败跳过并在提示中说明。
* **状态跨重载保留**：筛选条件与排序方式持久化到 sessionStorage，页面刷新后不丢失（隐私模式静默降级）。
* **筛选纯函数化**：`filterArchived`/`sortArchived` 导出为纯函数并补 12 个单测，面板与测试共用同一实现。

### 修复

* **detail/标题路径剔除畸形事件行**：损坏日志里 `data` 缺失或整行为 null 的行不再炸掉整个详情请求或让标题静默变 null。
* **标题读取失败不再缓存固化**：瞬时 I/O 失败此前会被按 mtime 缓存为长期「（无标题）」。
* **删除的 rename 型格式迁移盲区**：宿主格式迁移恰好落在删除复核之间时不再误报「已删」。
* **排序确定性**：标题排序改用小写后码元序，不再依赖宿主 locale（CI 与本机顺序一致）。

## 0.3.20 (2026-09-25)

### 修复

* **detail/标题路径剔除畸形事件行**：损坏/异构日志里 `data` 本体缺失的 `user/message` 或整行为 null 的行，此前会让 `event.data.content` 抛 TypeError 炸掉整个 detail 请求（标题路径同样被 null 行炸掉、标题静默变 null）；现在 scanSession 统一剔除，两个消费方都不必各自防御。
* **标题读取失败不再缓存**：瞬时 I/O 失败此前被按 mtime 缓存固化，归档文件几乎不再变化，一次失败显示为长期「（无标题）」且永不重试；现在失败不写缓存，下次轮询自然重试。
* **删除的 rename 型格式迁移盲区**：宿主格式迁移（写临时文件 + rename）恰好落在锁外定位与删除复核之间时，旧代际路径 stat 落空会被记成「已删」，而新代际文件仍在——出现「已删却仍在列表」。现在复扫目录：扫到实际代际文件转常规删除流，确认无任何代际文件才记账（并补目录清理）。
* **方法层与 codec 层会话 id 校验对齐**：抽 `session-id.ts` 共享断言（非空字符串 + 批量 5000 上限），此前方法层 delete/unarchive 漏了这两条与 codec 层漂移。
* **删除永不可达的 `live` 失败分支**：归档成员按 isLive 定义恒非 live，分支是死代码；真正的「内存中仍挂着的归档会话」删除保护由 busy 沉降观察承担。
* **面板列表请求纪元防护**：打开态三条并发 list 来源（30s 轮询、订阅事件、批量操作收尾）乱序落地时，后到的旧响应会把刚删除/恢复的行「复活」；落地前核对是否最新请求。
* **静默刷新成功清除旧错误提示**：加载失败提示一旦出现，静默刷新成功也不清除，会长期挂在已填充列表上方。
* **formatTime 判 Invalid Date**：`new Date(不可解析值)` 不抛错，catch 兜不住，畸形 time 行此前显示「Invalid Date」。
* **关闭动画期间点徽标取消关闭并重开**：150ms 动画进行中的点击此前被当成「再次关闭」吞掉，要点两次才能重开；并补卸载清理。

## 0.3.19 (2026-09-25)

### 优化

* **适配 DSH 宿主 0.1.7-rc.2 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.1.7-rc.2`。

# Changelog

## 0.3.18 (2026-09-25)

### 修复

* **启动崩溃**：sessionQuery 可选探测改走 `ctx.get`（真实 ctx 是 Proxy，未声明 inject 的服务直接读属性即抛 `cannot get property without inject`，只有 `get()` 对缺席服务返回 undefined）；极简 ctx（无 get 方法）与 get 抛错同样回退直读。附真 Proxy 语义回归测试（变体验证：旧代码下变红）。

## 0.3.17 (2026-09-25)

### 新增

* **大批量删除确认闸**：勾选 ≥5 项时的彻底删除必须先勾选确认框（抄宿主 RiskConfirmation“先勾选后可点”行为），防“全选→双击节奏穿透”。
* **归档列表分页**：每页 50 + 加载更多，大归档量不再全量渲染。
* **标题优先走 sessionQuery 批量索引**：O(1)/id，不用 open 整条事件流；索引缺席/失败时回退原直读路径。

### 修复

* **对话框焦点陷阱**：Tab 在面板内首末环绕，不再跑到遮罩后的侧边栏。
* **关闭按钮换内联 SVG**：不再用 Unicode “✕” 当图标。
* **全选半选态**：部分选中显示 indeterminate，不再误导为全不选。
* **typer 参数加真 schema 校验**：畸形输入在方法分发前即被拒绝。
* **apply 加 slot 兜底边界**：与兄弟包一致。
* **英文提示分隔符进 locale**：不再硬编码全角分号；详情在途请求去重；确认计时器可清理。

## 0.3.16 (2026-09-24)

### 优化

* **模态弹窗进退场平滑动画**：支持平滑缩放与淡入淡出（Enter/Exit Transitions），避免关闭与打开时的跳跃感。
* **会话行项交互强化**：鼠标悬停列表行项时展示左侧 3px 品牌主题色强调边框与平滑背景过渡。
* **空状态指引**：当无历史归档会话时显示专属居中插画图标与引导提示。
* **操作反馈优化**：底部批量操作状态消息采用气泡卡片设计并支持动态淡出。
* **无障碍改进**：弹窗外层包裹元素增加 `aria-modal="true"` 标准无障碍属性。

## 0.3.15 (2026-09-24)

### 优化

* **归档管理面板样式重构**：由左下角浮动面板调整为视口居中模态弹窗，增加半透明遮罩背景并支持点击遮罩快捷关闭。

## 0.3.14 (2026-09-24)

### 优化

* **浮层视觉质感升级**：侧边栏归档管理浮层引入高级毛玻璃模糊（`backdrop-filter: blur(12px)`）与进阶立体阴影，优化列表项 hover 动效。
* **健壮性修复**：增强 unarchive 抛错时的异常兜底，防止会话状态丢失。
* **适配 DSH 宿主 0.1.7-rc.1 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.1.7-rc.1`。

## 0.3.14-alpha.6 (2026-09-24)

### 优化

* 侧边栏浮层卡片应用进阶立体阴影与 `backdrop-filter: blur(12px)` 高级毛玻璃材质。
* 列表项与操作按钮增强 hover 交互微动效与边框反馈。

## 0.3.14-alpha.5 (2026-09-23)

### 适配

* 跟进 DSH 宿主 0.1.7-alpha.2：依赖 range 与 `dsh.host` 同步，无代码改动。

## 0.3.14-alpha.4 (2026-09-22)

### 适配

* 跟进 DSH 宿主 0.1.7-alpha.1：依赖 range 与 `dsh.host` 同步，无代码改动。

## 0.3.14-alpha.3 (2026-09-20)

### 修复

* unarchive 的 confirm 复核路径补上意外异常的兜底：confirm 抛错时该会话
  id 此前既不进 restored 也不进 failed（违反"restored 之外的每个请求 id
  都必须有下落"的自约定），现一律如实计入 failed('not-restorable')。
  fileInfo 自身全路径兜底，该分支当前不可达，纯防御性收口

## 0.3.14-alpha.2 (2026-09-17)

### 适配

* TypertCodec 改用惰性 `create` 工厂（typert-loader 强制校验 `create()`
  存在），客户端 `$mount` 描述符与 `typert.host` 工件同步迁移；侧栏
  归档入口不受影响（`sidebar.footer.action` 契约未变）

## 0.3.14-alpha.1 (2026-09-15)

### Fixes

* 修复删除的归档会话仍出现在宿主原生「设置 → 已归档会话」页：该页按
  「归档集合 ∩ 会话摘要（`session.list`，含内存 live 会话）」渲染，而删除
  为防内存会话重回侧边栏**保留**了归档集合里的 ghost id，于是已彻底删除的
  条目在宿主重启前一直被列出。现按内存状态区分处理：
  - 删除后在客户端主动刷新会话列表（`sessions.refresh()`，**惰性解析**服务
    ——实测插件 apply 早于 sessions 挂载，apply 期间 `ctx.get("sessions")`
    可能是 undefined），cold 会话（不在内存）即时从原生页消失；
  - 内存会话无官方消亡 API，仍只能随宿主重启消失，`delete` 返回新增
    `needsRestart` 如实列出这类 id，面板提示「其中 N 个会话仍在内存中，
    设置 → 已归档会话的条目将在宿主重启后消失」，不再让用户以为删除没生效
* 新增 3 条 `needsRestart` 断言（冷删除为空、内存会话命中、内存清空后为空）；
  build + typecheck + 全量测试通过，并在隔离实例真实验证：不重载页面删除
  两个 cold 归档会话后，原生「已归档会话」页由 3 条即时降为 1 条（仅剩内存
  会话）；删除内存会话时面板正确显示重启提示

## 0.3.14-alpha.0 (2026-09-15)

### Fixes

* 同步稳定线 0.3.13 的全仓审查修复：count/list/delete/unarchive 改逐 id
  `stat()`（不再全量枚举）、标题/详情事件流分块读取（块长 200，峰值内存
  有界）、unarchive 补 `failed` 语义（unenumerable/not-archived/
  not-restorable）、absent 快速路径纳入 exclusive 临界区、二次 rm 异常
  真实上报、失败原因本地化与部分成功如实提示
* 归档集合移除改调官方 `WorkspaceRegistry.unarchiveSession()`。该方法不做
  存在性检查、内部串行化写入，因此「文件仍存在」的 confirm 复核仍由本插件
  在调用前完成，并与 `deleteArchived` 经 exclusive 互斥；registry 未提供该
  方法时恢复返回空（列表仍按存在性过滤幽灵 id）

### Fixes

* 修复删除谎报成功的又一同源变体：`fileInfo` 外层兜底把 locate 抛错（后端
  异常/契约漂移）误判为「文件不存在」（absent），删除路径随后把它记成幂等
  删除成功——文件实际可能还在。现按语义表返回 `unknown`，对应删除路径的
  `unlocatable` 拒绝；恢复路径同样谨慎拒绝
* 收窄删除与恢复的并发竞态：`deleteArchived` 与 `unarchive` 的「检查 → 生效」
  窗口经插件闭包内的 promise 链互斥。registry 写锁只串行化归档集合写入而
  挡不住删除，此前并发时可能出现「文件被删、归档标记也被移出」——内存会话
  重回侧边栏，等同误恢复；反向则可能删掉刚恢复的会话文件。删除临界区内
  同时复验归档成员资格
* `detail` 对畸形 assistant 事件（缺 `data.message`）容错：一条损坏/异构
  日志不再让整个详情请求 TypeError
* 标题缓存加 500 条 FIFO 上限（已删会话的条目不再被 mtime 命中更新，长驻
  宿主进程下无界累积）；并发限制器宽度下限 1，直调传入 0/负数不再静默
  返回全 undefined 的列表
* 测试夹具的 `archivedSessionIds` 改为 getter（官方契约形态）：静态属性会在
  `setState` 后与内部 state 脱钩，host 侧集合快照永远读到旧值
* 新增 3 用例（locate 抛错拒绝删除、删除↔恢复互斥两变体、畸形事件容错）；
  build + typecheck + 全量测试通过，并在隔离测试实例真实验证

## 0.3.11 (2026-09-12)

### Fixes

* 修复已停止的归档会话删除报「运行中的会话不能删除，请先停止」（busy 误报）：
  归档会话因 web 客户端重连恢复 tab 而长期挂在宿主内存，而宿主的批量落盘
  timer、write-open 格式迁移、flush 检查点都会在没有生成的情况下刷新日志
  mtime——旧判定「内存存在且 60s 内有写入」因此把早已停止的会话永远判成
  busy。现改为沉降观察：仅当内存存在且 mtime 在窗口内时，等待一个沉降窗口
  （300ms）后对比文件体积，仍在增长（活跃生成流持续 append）才拒绝；
  体积静止照删，不在内存的冷文件不做观察直接删
* 修复 ghost 会话删除谎报成功：枚举不到的 ghost id 没有 header、拿不到
  cwd，jsonl 后端按 cwd 分目录，探测只能落缺省目录（`_no-cwd` 一类），
  既探不到真实文件也确认不了缺失——旧代码在探测落空时计入 deleted，
  文件实际可能仍在磁盘上（0.3.9「删除谎报成功」的同源变体）。现 ghost id
  一律按 `unenumerable` 拒绝，由列表存在性过滤隐藏；顺带移除探测路径上
  恒为 `undefined` 的死参数与相应死代码
* 客户端补 `ctx.locale.register` 重复注册防护（HMR/热切换下重复 apply 时
  异常会穿透 effect 阻断插件激活并触发宿主红条），与 sandbox-extra-roots
  对齐
* build + typecheck + 全量测试通过，并在隔离测试实例真实验证

## 0.3.10 (2026-09-11)

### Changes

* build + typecheck + 全量测试通过，并在隔离测试实例真实验证

## 0.3.9 (2026-09-10)

### Fixes

* 修复归档面板恒空：`sessionPersistence.list()` 返回
  `SessionPersistenceSnapshot[]`（header 在 `.header` 上），直接读
  `item.id` 全为 undefined，归档 id 一个也匹配不上，列表永远为空。现按
  快照形状取 header
* 修复详情/标题读取：持久化契约已移除 `readFrom`，改为 `open(id,'read')`
  句柄读事件流（用完 close）
* 修复恢复/删除对历史会话失效：`locate()` 只按当前格式版本拼日志文件名，
  历史代际文件（`session.jsonl[.zstd]`、`session.v1.jsonl` 等）stat 落空，
  恢复被判「文件不存在」全部拒绝（「已恢复 0 个」）、删除谎报成功但文件
  还在。现按会话目录扫描实际代际文件（一会话一目录，目录路径不随代际
  变化）；同目录的 `session*` 同名族文件视为本会话历史代际而非他者日志
* 新增失败语义 `unlocatable`：文件存在但宿主后端无 `locate` 定位钩子时，
  删除不谎报成功也不误删，按失败上报并保留文件

### Changes

* 全面接入官方契约类型：`dsh.d.ts` 不再手写任何宿主方法形状，改为映射
  `@deepseek-ai/dsh-workspace` / `dsh-session` / `dsh-session-persistence` /
  `dsh-session-title` 官方 d.ts（新增 devDependencies，自带 cordis Context
  增强）——宿主契约漂移从此在 typecheck 期暴露，而非运行时
* host 逻辑仅走官方契约路径：标题折叠改用官方 `foldSessionTitle`
  （`dsh-session-title` 纯函数，行为与宿主逐字一致，含 `ignorable`/来源
  语义），替代手写折叠；assistant 消息文本按官方 `SessionEventMap` 从
  `data.message.content` 提取
* 测试夹具重写为官方契约形状（快照 + 句柄 + 官方事件 data），新增快照形状、
  旧代际文件名、无 locate 降级三组回归用例；build + typecheck + 全量测试
  通过，并在隔离测试实例真实验证

## 0.3.8 (2026-09-05)

### Refactoring

* 可维护性清理，无功能变更：`BUSY_WRITE_WINDOW_MS`（忙碌写入窗口）
  与 `REAPPEAR_SETTLE_MS`（复验沉降等待）提为命名常量。

## 0.3.7 (2026-09-05)

### Fixes

* 上一版本（0.3.6）的 `dsh.host` 字段因改动散落两个工作树未随发布提交进入发布产物——本版本重新包含该字段。此外无任何变更。

## 0.3.6 (2026-09-05)

### Metadata

* package.json 新增 `dsh.host` 字段：声明本包适配的 DSH 版本，随每次
  宿主适配由 `adapt-dsh.mjs` 自动维护；`npm view <包名> dsh.host` 可查，
  README 安装节与仓库 `dsh-v*` 归档 tag 同步标注。无功能变更。

## 0.3.5 (2026-09-05)

### Fixes

* 删除归档会话时对会话目录做两道归属校验（目录名包含 sessionId 字面、
  目录内不含其他会话的 .jsonl 日志），任一不过则只删文件、保留目录并
  告警——官方布局是"一会话一目录"，但布局契约一旦变化（哈希目录名、
  多会话共目录），此前的递归删除会不可逆地连带其他会话数据

## 0.3.4 (2026-09-03)

### Changes

* 功能与 0.3.3 一致（依赖基线同步）

## 0.3.3 (2026-08-29)

### Features

* 加载反馈：列表与详情加载中显示 spinner +「加载中…」（respect
  `prefers-reduced-motion`），替代原先孤零零的 "…"；手动刷新列表时同样可见
  （静默刷新不打扰）

## 0.3.2 (2026-08-28)

### Bug Fixes

* 支持从源码运行的 DSH：typert-protocol 解析链首插安装闭包共享 fallback
  `$DSH_HOME/profiles/node_modules/<pkg>`，以 realpath 导入保证与 harness 同一
  模块实例；失败回落原有解析链

## 0.3.1 (2026-08-28)

### Bug Fixes

* 依赖基线同步，无功能变更

## 0.3.0 (2026-08-25)

### Features

* **实时徽标与列表**：订阅宿主 workspaces 服务的归档集合 store——会话菜单点
  「归档」、其它标签页变更、宿主推送 `host/archived-sessions-changed` 都即时
  反映到侧边栏徽标与打开中的面板，不再等 5s 轮询；集合含 ghost id 与 `count()`
  口径不同，故仅作触发信号、数目仍以 `count()` 为准；store 不可用时降级为纯轮询
* `count()` 调用失败自动退回一次 `list()` 取数并同步徽标：任何 host 版本组合下
  徽标都能自我纠正，不再卡在过期值
* **徽标 hover 与「设置」入口对齐**：几何与官方侧边栏设置触发按钮逐字一致
  （收起态 36×36 圆形、图标 18px）；根因修复：`.sa_root` 作为 flex 项会收缩到
  内容宽，显式撑满后 hover 命中面积与设置入口完全一致

### Bug Fixes

* `deleteArchived` 冷文件快速路径：不在内存且 60s 内无写入的归档删除跳过固定
  2×300ms settle 复验，批量清理陈旧归档从 ~12s/20 个降到 <1s；可能活跃的会话
  维持原两段复验与 `reappeared` 语义
* 徽标关闭态轮询在标签页隐藏时暂停、恢复可见立即刷一次并重启；面板打开期间
  新增 30s 静默刷新（数据不变不重渲染、不打断勾选）
* 批量删除成功后清理 `details`/`expanded` 缓存：内存不再随操作缓慢增长，
  展开态不再指向已删除的行

### Accessibility / UI

* 面板焦点管理：打开时焦点移入面板、关闭时归还徽标按钮
* 徽标按钮补回 `aria-label`（icon-only 场景 accessible name 自带语义与数量）
* warn 级通知独立 warn 色，不再与错误同红
* 面板 150ms 入场动画（淡入 + 轻微上移，respect `prefers-reduced-motion`）

## 0.2.4 (2026-08-23)

### Bug Fixes

* `SessionArchiveGateway` 缺少 0.2.3 引入的 `count()` 方法认领——徽标轮询端点
  实际返回 404（客户端静默吞错，表现为计数不更新）；补齐方法与 marker
* `detail()` 达到 `detailMaxMessages` 后只递增计数、不再做文本提取；响应新增
  `totalMessageCount` 与 `truncated`，客户端如实显示「共 N 条消息（已截断）」
* `deleteArchived` 对 ghost id 先经 `locate()` 探测孤儿文件：首行损坏、被
  `persistence.list()` 静默跳过的日志计入 `failed('unenumerable')`，不再谎报
  成功并把文件留在磁盘上
* rm 后约 300ms 复验：文件被进行中的生成流重建则再删一次，仍压不掉计入
  `failed('reappeared')`
* 客户端：列表浅比较未变化跳过重渲染；选择集自动剔除已消失项；批量异常提示带
  请求数量；零体积显示 "—"；`detail.messages` 渲染前加形状防御

### Accessibility

* 行标题由 span 改为真 button（键盘可达）；面板补 `role="dialog"` 与
  aria-label；Escape 关闭面板

## 0.2.3 (2026-08-22)

### Features

* `count()` 轻端点 + 按 mtime 的标题缓存：面板关闭态的徽标轮询不再每 5 秒
  全量解析归档事件流
* 删除失败原因端到端透出（`not-archived` / `busy` 等）
* 客户端：成功通知独立样式；删除确认锁定选择集并显示数量；批量失败原因逐条
  展示；detail 加载失败可重试；复选框 aria-label

### Bug Fixes

* `deleteArchived`/`detail` 前置校验归档成员资格：未归档的持久化会话不再可能
  经远程端点被不可逆删除/读取
* busy 判定 TOCTOU：rm 前重取 mtime 复核；unarchive 的存在性确认移入 registry
  写锁临界区，并发删除不再能把已删会话「复活」回侧边栏

## 0.2.2 (2026-08-22)

### Dependencies

* `@deepseek-ai/*` 更新到 0.1.0-rc.8

## 0.2.1 (2026-08-22)

### Refactor

* 重新发布 TypeScript 重构后的构建产物（tsc + esbuild 流水线）

## 0.2.0 (2026-08-21)

### Bug Fixes

* 展开态徽标的文字/图标状态跟随侧边栏 wide 属性

## 0.1.3 (2026-08-18)

### Bug Fixes

* 确认删除按钮 hover 红字红底不可读，改为红底白字

## 0.1.2 (2026-08-18)

### Bug Fixes

* 删除归档会话后保留归档集合占位 id，内存中的会话不再重新出现在侧边栏

## 0.1.1 (2026-08-17)

### Bug Fixes

* 归档会话不再被误标为运行中；恢复可勾选删除

## 0.1.0 (2026-08-17)

### Features

* 首个归档会话插件：归档列表、只读详情、批量恢复与彻底删除
