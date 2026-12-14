## 0.4.37 (2026-12-14)

### 优化

* **适配 DSH 宿主 0.3.0-rc.2，并向后兼容 0.3.0-alpha.1**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.3.0-rc.2`；`engines.dsh` → **同线兼容范围** `>=0.3.0-alpha.1 <0.3.1-0`（对照 alpha.1 → rc.1 → rc.2 的公共类型/导出 diff：本包使用的面无破坏性变更；第三方运行时依赖零漂移）；
  * 底层依赖同步宿主转正：`@deepseek-ai/cordis` → `~4.2.0`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0`、`@deepseek-ai/schemastery` → `~3.20.0`（与 alpha.4 版 `lib/` 逐字节一致）；
  * 隔离实例验证：0.3.0-rc.2 与 0.3.0-alpha.1（旧宿主）两套环境、本地 link 安装本版均通过——插件卡片在册且启用，0.3.0-rc.2 环境下设置页预设写入/保存/回读/清空闭环正常，控制台与宿主日志零报错。

## 0.4.37-alpha.4 (2026-12-12)

### 优化

* **适配 DSH 宿主 0.3.0-alpha.1（预发布线）**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.3.0-alpha.1`；`engines.dsh` → **精确构建基线 `0.3.0-alpha.1`**（本轮宿主线存在破坏性变更、且为跨基础号升级，按精确基线发布，不再兼容 0.2.3 线）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` → `~4.2.0-alpha.4`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0-alpha.4`、`@deepseek-ai/schemastery` → `~3.20.0-alpha.4`；
  * Typert 工件按新宿主契约重新生成（生成器与协议包本身无规则变化，本包工件与上一版字节一致）；宿主 `SandboxPolicyService` 新增 `contextPolicy` 只改模型可见的政策文本（执行 host 独占模式下不再列出额外根），本包包装的 `resolve()` 强制执行路径不变；
  * 0.3.0-alpha.1 隔离实例验证设置卡片：预设 `~/.npm` 保存成功（「已保存，下次沙盒调用生效」）且回读一致，随后清空恢复并复验删除路径，控制台与宿主日志零报错。

## 0.4.37-alpha.3 (2026-12-07)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.4（预发布线），并向后兼容 0.2.3-alpha.2**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.4`；`engines.dsh` → **同线兼容范围** `>=0.2.3-alpha.2 <0.2.4-0`（沿用上一轮已隔离实例验证的 alpha.2 下界；本轮对照 alpha.3→alpha.4 的公共类型与包导出 diff，未发现本插件使用的破坏性变更）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` → `~4.2.0-alpha.3`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0-alpha.3`、`@deepseek-ai/schemastery` → `~3.20.0-alpha.3`；
  * 宿主 alpha.4 的沙盒面以加法为主（新增 `remoteSandboxPolicy`、escalation 文案带执行环境），本插件使用的 `SandboxExecutionPolicy` / `canonicalPath` / `writableRoots` 契约未变；
  * Typert 工件按新宿主契约重新生成；0.2.3-alpha.4 隔离实例验证设置卡片读取与保存链路正常（保存后写入 profile `cordis.patch.yml`），控制台与宿主日志零报错。

## 0.4.37-alpha.2 (2026-11-30)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.3（预发布线），并向后兼容 0.2.3-alpha.2**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.3`；`engines.dsh` → **同线兼容范围** `>=0.2.3-alpha.2 <0.2.4-0`（已在 0.2.3-alpha.2 隔离实例验证装载与核心链路）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` 升至 `~4.2.0-alpha.2`，`@deepseek-ai/cordis-plugin-loader` 升至 `~1.2.0-alpha.2`，`@deepseek-ai/schemastery` 升至 `~3.20.0-alpha.2`；
  * 宿主 `dsh-sandbox` 的 escalation 语义调整（请求更弱目标由报错改为 no-op），本插件只使用 `canonicalPath` / `writableRoots` / `SandboxExecutionPolicy`，不受影响；Typert 工件按新宿主契约重新生成，隔离实例验证配置读写链路正常。

## 0.4.37-alpha.1 (2026-11-22)

### 优化

* **严格对齐 DSH 0.2.3 宿主 Node.js 运行时契约**：
  * 清除对旧版 Node.js（24.9.0-24.22.2）的向后兼容声明，`engines.node` 严格提升为官方规范 `^24.22.3 || >=26.13.1`（包含内置 undici 安全漏洞补丁）；
  * 确认零向后兼容残留，保持精确构建基线 `engines.dsh: 0.2.3-alpha.2`。

## 0.4.37-alpha.0 (2026-11-22)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.2（预发布线）**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.2`，`engines.dsh` → 精确构建基线 `0.2.3-alpha.2`；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` 升至 `~4.2.0-alpha.1`，`@deepseek-ai/cordis-plugin-loader` 升至 `~1.2.0-alpha.1`，`@deepseek-ai/schemastery` 升至 `~3.20.0-alpha.1`；
  * 宿主 0.2.3-alpha.2 沙盒与 Typert 契约无破坏性变更。

## 0.4.36 (2026-11-19)

### 优化

* **适配 DSH 宿主 0.2.2-rc.5，并向后兼容 0.2.2-rc.2**：全仓 `@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.5`；`engines.dsh` 保持**同线兼容范围** `>=0.2.2-rc.2 <0.2.3-0`。
  rc.5 相对 rc.4 宿主无影响本插件的 API/行为变更，第三方运行时依赖零漂移。

## 0.4.35 (2026-11-18)

### 优化

* **适配 DSH 宿主 0.2.2-rc.4，并向后兼容 0.2.2-rc.2**：全仓 `@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.4`；`engines.dsh` 保持**同线兼容范围** `>=0.2.2-rc.2 <0.2.3-0`。
  rc.4 相对 rc.3 宿主无影响本插件的 API/行为变更，第三方运行时依赖零漂移。

## 0.4.34 (2026-11-14)

### 优化

* **适配 DSH 宿主 0.2.2-rc.3，并向后兼容 0.2.2-rc.2**：`@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.3`；`engines.dsh` 由精确 `0.2.2-rc.2` 改为**同线兼容范围**
  `>=0.2.2-rc.2 <0.2.3-0`。rc.3 相对 rc.2 无影响本插件的 API/行为变更，同一宿主线内
  的 rc 升级不再需要重装插件。

## 0.4.33 (2026-11-12)

### 优化

* **适配 DSH 宿主 0.2.2-rc.2（稳定线）**：`@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-rc.2`，
  `engines.dsh` → 精确 `0.2.2-rc.2`；`zod` 跟随宿主升到 `4.6.6`；Typert 客户端声明映射
  `lib/typert.remote-client.d.ts.map` 按官方生成器 rc.2 的 `validateExport` 新要求随包发布。
* Windows 降级说明按 rc.2 官方语义更新（进程沙盒忽略额外根、文件工具仍按策略生效；rc.1 的
  `SandboxUnsupportedPolicyError` 已删除）。行为不变：Windows 上仍不并入额外根，
  避免「文件工具可用、每条受限命令都失败」的能力分叉。

## 0.4.32 (2026-11-06)

### 修复

* **在线重载后插件入口消失（`$mount` 卸载钩子被丢弃）**：客户端 `apply` 此前丢弃
  `ctx.remote.$mount()` 返回的 TypertDisposer，宿主在线重组合/重载后 Remote 仍视为
  「已挂载」而新入口无法重新挂载。现在收集全部卸载 disposer，并在 `apply` 返回的
  清理函数与失败路径中逐个调用，重载后入口可正常恢复。

### 文档

* README 安装/卸载章节补 scoped registry 一次性前置与重启后行为说明。

## 0.4.31 (2026-11-05)

### 修复

* **设置页保存的合并基**：写回改为官方 `configEditor.edit(current, inherited)` 契约——
  以当前值为合并基并只并入白名单字段 `extraWritableRoots`，不再用 apply 时刻快照整体
  覆盖本行 config（不丢 profile patch 里的其它 key、不把 bundle 继承层固化成 override）；
  保存成功后实例快照立即更新，同一 fiber 后续 get()/set() 看到新值。
* **Remote 失败归一化**：`set` 的失败统一抛官方 `RemoteError`——`sandbox-extra-roots/invalid-config`
  （details `{field,value}`）与 `sandbox-extra-roots/config-unavailable`；设置页按 code
  展示本地化提示，不再退化成网关折叠后的内部错误。
* locale 字典注册交回 `ctx.effect` 的 disposer（HMR/卸载后字典会回收），删除 "already" 吞错分支。
* 模块级状态收进 apply 实例：目录存在性 TTL 缓存改为 `createRootsFilter()` 实例、
  landlock 启动器改为实例级懒加载；`Symbol.for("cordis.original")` 改用官方 `symbols.original`。

### 新增

* 导出官方 `Config` schema（`extraWritableRoots` 默认 `[]`），patch 非法值在 apply 时告警回退。
* `~` 展开改用宿主 `@deepseek-ai/dsh-home-paths` 的 `expandHomePath`（与本地实现逐字等价）。
* 发布展示元数据（`icon.svg` + `locale/en|zh.json`）与 `THIRD_PARTY_NOTICES.md`
  （浏览器产物内联 `@deepseek-ai/dsh-typert-protocol` remote-info 的 MIT 告知）。

### 优化

* 设置卡片 `:hover` 规则加 `@media (hover: hover)`、补齐 `prefers-reduced-motion` 关闭
  transition/animation；问题行预览 key 改稳定身份；`WrappedService` 收敛为最小方法面 interface。
* 发布产物只含运行时文件（`lib/*.js`、`lib/*.d.ts`、`client/client.cjs`），不再发布
  client 源码与 sourcemap。

### 重构

* **向官方能力收敛（去私有面）**：强制力改为包装官方 `ctx.sandboxPolicy.resolve()`，把配置根并入
  `SandboxExecutionPolicy.additionalWritableRoots`，由官方 Seatbelt / bwrap / Landlock 与文件系统围栏
  从同一来源消费（与官方 headless `--add-dir` 同字段）。删除对私有面 `ctx.fs.checkedTarget`、
  `ctx.sandbox.confine` 的包装，以及 SBPL/bwrap/containerd 参数拼接、`isPathUnder`/landlock-exec 等
  宿主内部实现复制；`inject` 收敛为 `['sandboxPolicy']`。
* 保留设置卡的 UX 与护栏：危险根/相对路径校验、常用缓存预设、缺失目录过滤、realpath 身份校验
  （canon 变化即剔除并告警，官方 enforcement 侧同样拒绝符号链接根）。
* 降级可见：初始化失败不再静默，`get()` 返回 `degraded` 原因，设置卡顶部展示「额外根当前未生效」。
* 依赖：新增 `@deepseek-ai/dsh-sandbox-policy` / `@deepseek-ai/cordis-plugin-loader`（dev）；
  删除已无引用的 `@deepseek-ai/node-addon-system`。
* 测试：新增真实 Loader + 真实 `SandboxPolicyService` 的 REAL-composition 用例、设置卡 jsdom 行为用例；
  重写策略合并/引用计数/还原/过滤用例；删除 wrap/confine/landlock 旧测试。

### 修复

* **Windows 平台护栏**：官方 Windows ACL 进程沙盒不消费 `additionalWritableRoots`
  （0.2.2-rc.1 在 `workspace-write` + 有额外根时直接抛 `SandboxUnsupportedPolicyError`）。
  插件现在在 win32 上不把额外根并入策略、不安装包装，并以 `degraded` 在设置卡明确提示
  「额外可写根当前未生效」，避免「文件工具可用但每条 bash/terminal 命令都失败」的分叉；
  README 新增「已知限制」说明。非 Windows 平台行为不变（macOS/Linux 完整支持）。
* 覆盖率：本包可执行行 lines 100%（client 入口/样式、policy merge、remote、roots 等全部补齐
  行为测试与边界），新增 6 个测试文件（client 入口编排、样式注入/非 DOM、policy-merge 边界、
  roots 分类、Windows 护栏等），共 13 文件 / 105 用例。

## 0.4.30 (2026-11-04)

### 新增

* **适配 DSH 0.2.2-rc.1 正式版（稳定线）**：`@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-rc.1`，`engines.dsh` → 精确 `0.2.2-rc.1`；vendor 依赖随宿主稳定线前移（`@deepseek-ai/cordis ~4.1.0`）。
* **「额外允许写入目录」设置卡片**：per-profile 配置（官方 configEditor 持久化），支持一键添加常用工具缓存预设；保存校验拒绝根目录 / 整盘 / 用户主目录祖先，破坏隔离边界的路径一律禁止保存。
* **Remote 服务面 @Remote 装饰器化**，Typert 工件由官方生成器产出；Landlock 启动器换官方新包。

### 修复

* **运行期额外根身份校验**：配置期按 realpath 规范化，运行期若 canon(目录) 与配置物理路径不一致（目录或路径组件被换成符号链接），该根直接剔除并告警，绝不跟随重定向；身份一致的根再做危险根复查。
* 修复 macOS 上配置额外根后受限命令全部执行失败、设置页保存的目录列表整体失效；配置作用域从全局一份改为 per-profile 并自动迁移旧配置。
* 宿主日志告警带插件来源；客户端入口面收敛为官方三导出。

### 优化

* 行为不变的模块化收敛与类型收紧；精确匹配宿主 `engines.dsh`。

## 0.4.30-alpha.2 (2026-11-03)

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.3`**：全部 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-alpha.3`，`engines.dsh` → 精确 `0.2.2-alpha.3`；vendor 依赖 `@deepseek-ai/cordis` 前移到 `~4.0.6-alpha.2`。`@deepseek-ai/dsh-sandbox` 在 alpha.3 只有版本号变化（sandbox / sandbox-local / sandbox-policy 的 src 未改），包装契约无变化，无代码适配。

## 0.4.30-alpha.1 (2026-11-01)

### 优化

* **版本线前移到 `0.4.30` 预发布线**：稳定线已归档 `0.4.29`，发布门禁要求预发布版本必须高于所有已归档版本（含稳定线），本次仅前移版本号、无功能改动；后续 alpha 迭代与收敛转正都在 `0.4.30` 线上推进。

## 0.4.28-alpha.6 (2026-10-30)

### 破坏性变更

* **运行期额外根改为身份校验，符号链接重定向一律拒绝**：配置期已 canonical 化的根，运行期若 `canon(root)` 与配置的物理路径不一致（目录或祖先被换成符号链接）即剔除并告警、不再跟随重定向；身份一致的根再做危险根复查。此前实现会跟随重定向、只复查危险根：若额外根位于 agent 可写区（/tmp、workspace、或嵌套在另一个已授权根下），沙盒内 agent 可把它换成指向 `~/.ssh` 等 home 敏感目录的链接，下一次沙盒调用就会被追加写权限（条件性沙盒逃逸，与官方 `dsh-sandbox` 对额外根「realpath !== resolve 即拒绝」的姿态不一致）。**若你配置的额外根本身位于符号链接路径下，升级后该根会被拒绝授予——请改配真实物理路径（绝对且无链接的路径不受影响）。**

### 变更

* fs fence 包装 fail-closed 硬化：官方 `checkedTarget` 不是函数时不再安装包装（不凭空新增属性）；返回的 `targetKey` 不是本地绝对路径时保持官方 `FS_SANDBOX_DENIED`（官方契约明确 `FsTargetKey` 是不透明身份、消费者不得解析），不再按不透明 key 猜测放行。
* 移除对官方 `Context.sandboxPolicy` 的自写类型增强（与官方 `SandboxPolicyService` 属性类型不同，消费者同时看到两份官方类型会 TS2717），改为局部类型 + 使用点取用，并新增 host-contract 锁。
* mounts 引用计数移入 `ctx.effect` 注册体内：effect 注册失败不再留下永不回收的计数（此前会导致卸载不还原包装）。
* 发布产物零运行期依赖：`@deepseek-ai/node-addon-system` 由 `optionalDependencies` 移入 `devDependencies`（运行期由宿主 runtime resolution 供给），配合插件索引安装链修复。

## 0.4.28-alpha.5 (2026-10-30)

### 破坏性变更

* **兼容声明改为精确匹配宿主版本**：`engines.dsh` 由 `^0.2.2-alpha.2` 改为 `0.2.2-alpha.2`（不带范围操作符）。每个插件版本只声明它发布时实际适配的 DSH 版本——DSH 升级（含同线 alpha→rc→下一 alpha）后必须安装对应重新发布的插件版本；宿主安装/启动会严格按精确版本判定兼容性，确需跨版本使用可用宿主 `allow-version <包>@<版本> --dsh-version <版本> --accept-risk` 显式接受风险。插件索引（market）同步对每个版本做精确 pin。
## 0.4.28-alpha.4 (2026-10-30)

### 重构

* **行为不变的优雅化**（29 文件 + 新模块 `wrap.ts`，净 −72 行，`any` 词元 225→157）：`apply.ts` 278→96 行，两个宿主服务的包装安装与共享挂载生命周期抽到 `wrap.ts`（消除 sandbox/fs 两套逐字重复的挂载还原逻辑）；远程配置校验收敛到 `config-validate` 单点；session 侧 `statOrNull`/`warn` 助手去重、补 Remote 边界返回类型；官方 `SandboxExecutionPolicy` 类型贯通 seatbelt/confine-runners/roots，删 `as never` 等断言 hack；配置全链 `SessionArchiveConfig` 类型化；客户端入口与配置卡 8 处 any 类型化；删死代码 `validateConfig` 与错位/过期注释。

## 0.4.28-alpha.3 (2026-10-29)

### 重构

* **客户端入口面收敛**：`client/index.tsx` 只保留 `apply` / `inject`；原先供测试使用的 5 个纯函数转发导出（`analyzeRootsText` 等）删除，测试改从 `../client/roots-preview.js` 直接导入（DSH client 入口纪律：实现值不冻结为包 API；根新增入口面锁 `test/entry-surface.test.ts`）。
* **删除死元数据导出**：服务入口不再导出小写 `config`——Cordis 只认大写 `Config` schema，entry 的 config 来自 profile patch，小写导出从未被读取。

## 0.4.28-alpha.2 (2026-10-29)

### 重构

* **适配 DSH 宿主 `0.2.2-alpha.2` 契约**：`dsh.host` → 官方 `engines.dsh`（`^0.2.2-alpha.2`）；`engines.node` 提升到 `>=24.9.0`；补 `dsh.manifestVersion: 1`；`dsh.client.inject` 由 cordis 服务名改为真实客户端包名（`@deepseek-ai/dsh-client-ui-renderer` / `dsh-client-locale` / `dsh-api-remotes`）并声明 devDependencies。
* **Typert 工件改官方生成器产出**：`./typert`（宿主工件）与 `./remote`（客户端调用面）由 `@deepseek-ai/dsh-typert-generator` 在构建期生成；删除手写 `typert.host.ts`、`typert-loader.ts`（createRequire 多级 fallback + 手写装饰器模拟）与 `gateway.ts` 的动态 import 兜底。
* **Remote 服务面 @Remote 装饰器化**：`src/remote.ts` 直接 `import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'`，方法参数/返回类型收敛到新增的 `src/types.ts`（`./types` 子路径）；客户端改为消费生成的 `./remote` 工件，删除手写 `REMOTE_CONTRIBUTION` 与 passthrough codec。
* **清除旧兼容实现**：删除 `legacy-migrate.ts` 与 `config-store.ts` 的旧版 `config.json` 迁移（配置只走官方 config-editor）；官方 sandbox 依赖改静态导入（`@deepseek-ai/dsh-sandbox` 的 `canonicalPath`/`writableRoots`），移除 profile 依赖树/createRequire 回退与模块求值期 await；`src/dsh.d.ts` 收敛为 `sandboxPolicy.resolve` 的最小 augmentation（引用官方 `SandboxExecutionPolicy` 并注明出处）。
* **Landlock 启动器换官方新包**：`@deepseek-ai/node-addon-landlock-run` 已不在 0.2.2 宿主安装内，改依赖 `@deepseek-ai/node-addon-system/landlock-run`（官方 `launcherPath`/`grantArgs` 契约不变）。

## 0.4.28-alpha.1 (2026-10-29)

### 修复

* **宿主日志告警带插件来源**：`warnOnce` 五条告警（windows-acl / unknown-runner / seatbelt 分隔符×2 / bwrap-Landlock 分隔符）统一加 `[sandbox-extra-roots]` 前缀，宿主日志中可区分错误源。

### 文档

* README 与设置卡片 hint 对齐宿主 0.2.2：官方白名单枚举补策略级 `additionalWritableRoots`；一键添加预设补 Bun（实际 6 条，含 `~/.bun/install/cache`）。

## 0.4.28-alpha.0 (2026-10-28)

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.2` 预发布线**：`dsh.host` 与全部 `@deepseek-ai/dsh-*` 依赖对齐 `^0.2.2-alpha.2`，vendor 依赖同步前移。宿主 0.2.2 新增策略级 `additionalWritableRoots` / `workspaceWritableRoots`，但那是部署配置（运行时改需重配宿主行，且 Windows ACL 后端直接拒绝），本插件继续走包装 `confine`/`checkedTarget` 的运行时注入，行为不变。

## 0.4.27 (2026-10-24)

- 修复: Landlock 授权片段改走官方 node-addon-landlock-run grantArgs 产出（apply 侧经 getLandlockRuntime 注入），消除对 launcher flag 拼写的硬编码；bwrap 无官方 API 维持现状。
- 修复: 删除 dsh.d.ts 对 dsh-sandbox 与 node-addon-landlock-run 的手写模块声明——两包类型已在依赖树内，官方 .d.ts 是唯一契约源，宿主漂移从运行时提前到 typecheck。
- 维护: 依赖分层——react/@types/react/@deepseek-ai/cordis/vitest 按实际 import 声明至本包 devDependencies。

## 0.4.26 (2026-10-24)

### 重构

* **宿主依赖解耦移入 devDependencies**：将 `@deepseek-ai/dsh-sandbox` 和 `@deepseek-ai/dsh-typert-protocol` 移入 `devDependencies`，切断宿主包在用户 profile 目录的本地落盘；`optionalDependencies` 仅保留原生二进制可选包 `@deepseek-ai/node-addon-landlock-run`。

## 0.4.25 (2026-10-24)

### 优化

* **适配 DSH 宿主 0.2.1-rc.3 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-rc.3`。

## 0.4.24 (2026-10-22)

### 优化

* **设置卡片保存按钮尺寸锁定**：
  * 为底部操作栏的保存按钮 `.ser_save` 设置最小宽度 `min-width: 86px` 与盒模型约束，杜绝在「保存」与「保存中…」文本切换时的按钮外框伸缩跳动。

## 0.4.23 (2026-10-21)

### 优化

* **设置页授权根卡片视觉美化与细节调优**：
  * 卡片容器规范化为 12px 圆角，展开状态支持 `var(--dsw-shadow-lv1)` 轻量阴影；
  * 多行路径编辑 Textarea 增加薄滚动条（`scrollbar-color: var(--dsw-alias-scrollbar-bg-l2) transparent`）与品牌色聚焦高亮外圈；
  * 预设路径 Chips 采用等宽代码字体 `var(--ds-font-family-code, monospace)` 与微胶囊样式，悬停呈现柔和品牌色背景；
  * 路径冲突与警告提示框采用 `color-mix` 柔和对比度背景，保存按钮对齐 Primary Button 规范及微投影。

## 0.4.22 (2026-10-17)

### 新增与优化

* **适配 DSH 0.2.1-rc.2 正式版（稳定线）**：依赖基线与 `dsh.host` 对齐 `^0.2.1-rc.2`；
* **UI 交互与暗色模式对比度优化**：按钮文字颜色对齐官方 token（对比度 18.9:1），优化卡片与警告提示块对比度，增加保存旋转指示器；
* **路径问题国际化文案与提示增强**：补齐危险根、相对路径等异常的容错与本地化提示；
* **架构模块化重构**：客户端逻辑与配置校验拆分为单一职责模块，补充测试回归。

## 0.4.22-alpha.10 (2026-10-16)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.5` 预发布线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-alpha.5`。

## 0.4.22-alpha.9 (2026-10-16)

### 优化

* **根目录概览预览文案优化**：优化单根目录与多根目录预览逻辑，提供直观路径描述，防止单根目录时文案混淆。

## 0.4.22-alpha.8 (2026-10-16)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.4` 预发布线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-alpha.4`。

## 0.4.22-alpha.7 (2026-10-15)

### 修复

* **主保存按钮与警告条暗色模式对比度修复**：在深色主题下主按钮背景解析为 near-white，此前文本色使用了同样为 near-white 的 token 导致白底白字无法辨识；现将按钮文字对齐官方按钮规范 `var(--dsw-alias-label-primary-foreground, #fff)`，深色下对比度达到 18.9:1。同步为保存中的按钮补充旋转指示器。
* **恢复路径问题提示的本地化文案**：补充此前误删的 5 种问题类型（`rootDanger`、`rootHomeAncestor`、`rootInvalid`、`rootDuplicate`、`rootSystem`）在中英文字典中的定义与 `{n}`、`{v}` 占位符，并在卡片组件中添加兜底容错，避免输入危险根或相对路径时文案异常。
* **标签与警告提示块对比度优化**：`.ser_card` 显式声明主文本色，`.ser_badge` 与 `.ser_problem--warn` 改用专用标签色 token 并调谐警告背景浓度，彻底解决亮暗主题下黄底黄字可读性不足的问题。

## 0.4.22-alpha.6 (2026-10-14)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.3` 预发布线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-alpha.3`。

## 0.4.22-alpha.5 (2026-10-10)

### 修复

* **macOS 上配了额外可写根的会话，每条受限 bash 命令都执行不了**：`confine-runners.ts` 的 `seatbeltArgv` 重建 argv 时用 `a.slice(sbSep + 1)` 取 `--` 之后的 inner 命令，却没把 `"--"` 本身补回去——`sandbox-exec` 收到 `[-p, <profile>, bash, -c, …]` 会把 `bash` 当 profile/参数解析，命令无法执行。触发条件是三条同时成立（macOS + 配了 `extraWritableRoots` + profile 文本通过漂移自检），Linux 侧走 bwrap/Landlock 不受影响。**该缺陷自 0.4.11 起的所有已发布版本都存在**（引入于 `修复: 全仓审查问题集中修复`），本轮补测时发现：既有用例只覆盖「拒绝重建」的 fail-closed 分支，成功路径零覆盖，故长期未被发现。修复为补回 `"--"`，并补成功路径回归（断言分隔符保留且位置为 3、inner 命令原样、额外根进 profile）。

## 0.4.22-alpha.4 (2026-10-10)

### 修复

* **设置页保存的目录列表整体失效**：client 打包脚本（`scripts/build.mjs`）对 bundle 按行加缩进时，会把 esbuild minify 产出的跨行模板字面量（`split("\n")` 被 minify 成含真换行的模板字面量）内部注入缩进空格，分隔符变成 `split("\n    ")`——多行文本不再被拆分成数组，整段文本作为单元素落库后被 `normalizeRoots` 拒绝，保存静默失效。打包改为 body 直接嵌入不做按行缩进（该缺陷影响所有 client 源码含 `\n` 字面量的包，单测直跑源码不经 minify+缩进故未覆盖，端到端核查发现）。

### 变更

* **配置持久化切换官方 configEditor**：设置页保存经 `ctx.configEditor.edit()` 写入当前 profile 的 `cordis.patch.yml` 本行 config（与 Web 设置编辑器同一途径，dsh-base 内置），由 Loader 对账后 reload 生效。退役自建的 `~/.dsh/plugins/<name>/config.json` 目录（harness 官方目录布局中不存在该目录，清理时会连带丢配置；且 `$DSH_HOME` 只读环境变量、未走宿主完整解析链）。
* **配置作用域从全局一份变为 per-profile**（官方 patch 模型即如此）：desktop 与 web profile 各自保存各自的插件配置。
* **旧配置自动迁移**：0.4.x 的 `~/.dsh/plugins/sandbox-extra-roots/config.json` 在启动时一次性并入 profile patch，旧文件改名 `*.imported` 保留（官方 settings.yaml.imported 同款模式）。

## 0.4.22-alpha.3 (2026-10-09)

### 修复

* **依赖对齐宿主 `0.2.1-alpha.2`**：`@deepseek-ai/dsh-sandbox`、`dsh-typert-protocol` range 升到 `^0.2.1-alpha.2`。
## 0.4.22-alpha.2 (2026-10-05)

### 修复

* **依赖树整体对齐宿主 `0.2.1-alpha.1` 线，清除旧基线残留**：`bun.lock` 从零重新解析，清掉上一轮适配遗留的 `0.2.0-rc.2` 旧线子树（`packages` 条目 611 → 362），`@deepseek-ai/*` 不再同名双版本并存；`cordis` 可选 peer 随之修正（`cordis-plugin-include` 1.0.9 → 1.0.10-alpha.1、`cordis-plugin-group` 1.0.4 → 1.0.5-alpha.1）。
* **工具链依赖升到最新补丁**：`@types/node` `^26.6.3` → `^26.6.4`、`jsdom` `^30.1.1` → `^30.1.2`。

## 0.4.22-alpha.1 (2026-10-04)

### 优化

* **适配 DSH 宿主 `0.2.1-alpha.1` 预发布线**：依赖范围与 `dsh.host` 对齐 `~0.2.1-alpha.1`。

## 0.4.21 (2026-09-29)

### 优化

* **适配 DSH 宿主 0.2.0-rc.2 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.0-rc.2`。

## 0.4.20 (2026-09-28)

### 优化

* **适配 DSH 宿主 0.2.0-rc.1 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.0-rc.1`；本次宿主 0.1.7-rc.2 → 0.2.0-rc.1 的契约变化均为纯新增，无需代码改动。

## 0.4.19 (2026-09-28)

### 修复

* **保存按钮文字不可见**：此前写死的品牌蓝底白字在深色主题下对比度不足，禁用态叠透明后直接看不见；改用宿主原生主按钮色板（fill/hover/dimmed + 反色文字），明暗主题都由宿主保证可读。

### 优化

* **授权卡片信息层级**：头部加盾牌图标与旋转 chevron，预设 chips 补上缺失的样式并收进虚线分组盒，输入区标签行显示目录计数，校验提示改三色卡片（去 emoji），成功提示变绿。

## 0.4.18 (2026-09-25)

### 修复

* **Seatbelt 分隔符位置漂移时放弃重建**：官方 argv 为 `[sandbox-exec, -p, <profile>, --, inner]`，此前只校验分隔符存在、不校验位置——官方若在 profile 与 `--` 之间新增参数，整表重建会把它静默丢掉，沙盒比官方更宽；漂移自检只比对 profile 文本，检不出这种形态。现在分隔符不在位置 3 时告警一次并保持官方 argv 原样（fail-closed，bash 侧额外根失效、fs 侧放行不受影响）。
* **危险根预览的 `$` 序列注入**：设置卡的预览文本此前用字符串替换插入用户输入的原始行，`$&`/`` $` ``/`$'` 等特殊序列会把模板前后文拼进预览，显示的路径与实际输入不符；改函数替换。

### 测试

* Landlock runner 路径补平台 mock 用例（`--rw` 插入位置、存在性过滤、无分隔符 fail-closed）——三条 runner 路径此前测了两条。
* 多挂载点引用计数用例：双挂载先后 dispose，第一次退出包装必须保留、最后一次才还原（loader 热切换的设计目标）。

## 0.4.17 (2026-09-25)

### 优化

* **适配 DSH 宿主 0.1.7-rc.2 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.1.7-rc.2`。

# Changelog

## 0.4.16 (2026-09-25)

### 新增

* **常用工具缓存一键添加**：设置页预设 chips（npm/pip/cargo/go，按平台过滤），点选即追加进列表并走同一套保存前校验；含明文凭证的目录永不进预设。

## 0.4.15 (2026-09-25)

### 修复

* **主题变量拼写修正**：未保存徽标改用 `--dsw-alias-state-warn-primary`、等宽字体改用 `--ds-font-family-code`（此前两个名字宿主不存在，暗色/高对比主题下静默回退硬编码）；配套新增 CSS 变量白名单回归测试。
* **错误消息独立展示**：保存/加载失败改走块级 `role="alert"`（此前复用 footer 状态行）。
* **apply 加 slot 兜底边界**：与 dsh-any-connect / provider-usage 一致，slot API 破坏时降级 console 而不是炸宿主红条。
* **set 网关参数加真 schema 校验**：畸形输入在方法分发前即被拒绝。

### 优化

* **展开卡片时静默重读配置**：CLI/别处改过后页面不显示陈旧值；有未保存编辑时不覆盖，dirty 按新基准重算。
* **成功提示 5 秒自动消失**：与 session-archive 的 notice 策略统一；错误常驻到下一次编辑。
* **无障碍**：折叠头关联 `aria-controls`，问题行 emoji 前缀对读屏隐藏。

## 0.4.14 (2026-09-24)

### 优化

* **路径校验分级视觉指示**：对不可用、不存在、警告提示等路径校验结果提供差异化语义图标与渐进色彩标识。
* **等宽字体统一**：路径输入框与列表展示统一使用 DSW 等宽字体 Token（`var(--dsw-font-family-mono)`），确保跨平台排版整齐。

## 0.4.13 (2026-09-24)

### 优化

* **UI 交互质感打磨**：卡片圆角统一为 12px，优化边框、未保存警告琥珀色徽标与输入框聚焦光晕（Focus Ring）。
* **保存阻塞逻辑重构**：将保存判据抽离为具名函数 `hasBlockingProblems`，保证与单测及导出契约一致。
* **适配 DSH 宿主 0.1.7-rc.1 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.1.7-rc.1`。

## 0.4.13-alpha.5 (2026-09-24)

### 优化

* 卡片圆角统一为 12px 并增强边框与阴影过渡。
* 未保存修改徽标调整为醒目的警告琥珀色。
* 路径多行输入框增加品牌主色聚焦高亮光晕（Focus Ring）与平滑过渡。
* 操作按钮微调内边距与 hover 反馈。

## 0.4.13-alpha.4 (2026-09-23)

### 重构

* 保存按钮的「阻塞级问题」判据抽成入口级具名函数 `hasBlockingProblems`（组件与
  导出的客户端入口共用）：此前该判据只存在于组件内联表达式里，单测只能在用例
  中自造一份局部谓词，产品改了禁用条件测试照样绿——对产品零覆盖。现在的单测
  直接调用产品判据，并逐个钉住 invalid / danger / homeAncestor 三个 kind
  （变体验证：判据里删掉任一个 kind，用例即红）。

## 0.4.13-alpha.3 (2026-09-23)

### 适配

* 跟进 DSH 宿主 0.1.7-alpha.2：依赖 range 与 `dsh.host` 同步，无代码改动。

## 0.4.13-alpha.2 (2026-09-22)

### 适配

* 删除 `registerSettingsNamespace` 及其调用——卡片可见性由
  Loader profile entry 与 `plugins.bundle.config` slot 决定，卡片读写仍走
  config gateway。核心沙盒包装无改动。

## 0.4.13-alpha.1 (2026-09-17)

### 适配

* 配置卡片改由 `plugins.bundle.config` 承接（key 为 npm 包名），显示在本插件
  的 Plugins 页（描述与组件列表之间）；非 page 视图防御性返回一句话
  summary（该 slot 契约只 dispatch page），view 判断留在无 hooks 的外层组件
* TypertCodec 改用惰性 `create` 工厂（typert-loader
  强制校验 `create()` 存在）：客户端
  `$mount` 描述符与 `typert.host` 工件同步迁移

## 0.4.13-alpha.0 (2026-09-15)

### Fixes

* 同步稳定线 0.4.12 的全仓审查修复：Seatbelt 漂移自检改 fail-closed
  （检出漂移放弃重建、保持官方 argv，bash 侧额外根随之失效并告警）、
  fs 侧包装内部异常兜底 rethrow 官方 `FS_SANDBOX_DENIED`、客户端预览补
  `/private`、主目录祖先与裸 `~` 的 danger 判定（阻塞级行禁用保存）
* `confine` 包装为 `async`：`await` 原实现并把第三参数 `signal` 透传
  （宿主 terminal-bash 以 `await` + `signal` 调用），否则 `wrapped.argv`
  为 `undefined`、每次 bash 执行都抛 `TypeError`；`dsh.d.ts` 宿主契约同步
  更新。测试 mock 覆盖 async + signal 透传；在真实 `dsh-sandbox-local`
  （bwrap）上端到端验证额外根注入

### Fixes

* 危险根校验升级词法祖先判定：授予危险根的任一祖先等价于授予该危险根本身。
  此前只做精确相等匹配，授予 `/Users`（macOS）或 `/home`（Linux）等于放开
  整个 home 区、授予 `/private` 等于放开其下 canonical 后的 `/private/etc`
  等系统目录。现 home 的祖先按 reject 拒绝、系统目录的祖先按 filter 剔除；
  危险根的后代比危险根更窄，照常放行
* Seatbelt 的内部命令改从 `--` 分隔符之后定位（此前硬编码 `slice(3)`，官方
  在 `-p` 前后追加参数会静默错位）；分隔符缺失（契约漂移）时保持官方 argv
  原样并告警一次，与 bwrap/Landlock 同策略
* 目录存在性缓存声明上移到配置存储创建之前：配置热更新回调引用它，构造期
  同步触发回调会触发 TDZ ReferenceError
* fs 侧放行路径的 `resolve` 显式绑定底层实例：宿主以解绑形式调用
  `checkedTarget` 时不再以插件内部 TypeError 盖过官方的 `FS_SANDBOX_DENIED`
  拒绝文本
* 新增 2 用例（home 祖先拒绝/后代放行并断言授予生效、macOS `/private`
  过滤）；build + typecheck + 全量测试通过，并在隔离测试实例真实验证

## 0.4.10 (2026-09-11)

### Fixes

* 修复设置页「沙盒额外允许目录」卡片不渲染：本插件注册的 settings
  namespace `sandboxExtraRootsConfig` 含大写字母，不满足宿主 dsh-settings
  的 `^[a-z][a-z0-9-]*$` 校验，`settings.register()` 抛 TypeError 且在
  inject 回调里被静默吞掉；设置页 describe 镜像因此不含本插件 namespace，
  卡片（按 namespace 配对）从不出现。现改为 `sandbox-extra-roots-config`，
  宿主侧注册与客户端卡片 key 同步改名；typert 远程通道与 config.json
  存储不受影响。已在隔离实例实测卡片渲染与保存落盘恢复正常

## 0.4.9 (2026-09-10)

### Changes

* build + typecheck + 全量测试通过，并在隔离测试实例真实验证

## 0.4.8 (2026-09-05)

### Refactoring

* 可维护性清理，无功能变更：修正 confine 包装区「1./1a.」重复标题
  （前一块实际是 sandboxAvailable 可用性检查）。

## 0.4.7 (2026-09-05)

### Fixes

* 上一版本（0.4.6）的 `dsh.host` 字段因改动散落两个工作树未随发布提交进入发布产物——本版本重新包含该字段。此外无任何变更。

## 0.4.6 (2026-09-05)

### Metadata

* package.json 新增 `dsh.host` 字段：声明本包适配的 DSH 版本，随每次
  宿主适配由 `adapt-dsh.mjs` 自动维护；`npm view <包名> dsh.host` 可查，
  README 安装节与仓库 `dsh-v*` 归档 tag 同步标注。无功能变更。

## 0.4.5 (2026-09-05)

### Fixes

* 安全：confine 与 fs fence 每次调用重新 canonical 化（跟随符号链接）
  之后，对最新指向重跑危险根复查——沙盒可写区内的额外目录被替换成
  指向 `/`、主目录等危险根的符号链接时立即剔除、不授予。此前危险根
  过滤只在配置期执行一次，「跟随重定向」会被符号链接交换反制成沙盒
  逃逸通道（bash profile 与文件工具双双全盘可写）
* `dsh.d.ts` 的 confine 签名与官方同步实现对齐（返回包装对象而非
  Promise），消除类型层面的契约误导

### Docs

* README 补充运行期符号链接重定向的防护说明

## 0.4.4 (2026-09-03)

### Changes

* 功能与 0.4.3 一致（依赖基线同步）

## 0.4.3 (2026-08-29)

### Features

* 设置卡片初次读取配置时在状态栏显示 spinner +「加载中…」（respect
  `prefers-reduced-motion`）：此前只显示禁用的空白表单，无法区分加载中与加载失败

## 0.4.2 (2026-08-28)

### Bug Fixes

* 支持从源码运行的 DSH：官方包解析链首插安装闭包共享 fallback
  `$DSH_HOME/profiles/node_modules/<pkg>`（harness 启动时 heal 的依赖闭包
  symlink 镜像），以 realpath 导入保证与 harness 同一模块实例；失败回落原有
  解析链。全局不安装 `@deepseek-ai/*`、`dsh plugin add` 本地路径链接安装时，
  官方包不再依赖 profile 内的 npm 副本

## 0.4.1 (2026-08-28)

### Bug Fixes

* fs fence 包装对 `sandboxPolicy` 的解析加防御：宿主策略服务缺失/契约变化时
  rethrow 原始 `FS_SANDBOX_DENIED`，插件内部异常不再盖过沙盒拒绝语义

## 0.4.0 (2026-08-25)

### Features

* **`~` 展开**：设置页允许 `~` / `~/x` 拼写，host 在 validate 与 normalize
  两个入口前统一展开为用户主目录——最常见的缓存目录写法不再被「非绝对路径」拒绝
* **保存前即时反馈**：设置卡片在编辑期词法预检草稿并逐行提示将被拒绝/忽略/
  去重的条目（危险根 / 系统目录 / 非绝对路径 / 重复行）。此前 host 会在保存时
  静默剔除这些行并只打 host 日志，UI 一律显示「已保存」，用户以为生效了
* textarea 加 `spellCheck=false` 与示例 placeholder

### Bug Fixes

* 目录存在性判定加 5s TTL 缓存（配置热更新时整体失效）：bwrap/Landlock 每次
  confine 与 fs fence 每次拒绝复核不再逐根 `statSync`（同步 IO 落在 bash 启动
  热路径上）；代价是新建目录最多延迟 TTL 被授予，可接受

## 0.3.0 (2026-08-22)

### Features

* **危险根校验**：`remote.set` 拒绝规范化的 `/`、Windows 盘根（`C:` 等）与
  用户主目录本身（`TypeError`）——授予它们等于放弃沙盒边界；`normalizeRoots`
  告警并过滤系统目录（`/etc` `/usr` `/bin` `/sbin`）作为 patch/YAML 路径绕过
  严格校验时的兜底；字面与规范化拼写都匹配（覆盖 macOS `/etc → /private/etc`）
* 声明 `engines: { node: ">=22.19.0" }`

### Bug Fixes

* bwrap/Landlock 分支合并官方可写根与额外根（去重、剔除官方 argv 已授予的根）
  而非直接追加——不再有重复 `--bind`/`--rw` 授予，与 Seatbelt 重建 profile 的
  语义对齐
* 每次 confine/fs-fence 调用重新规范化额外根，符号链接重定向实时生效；fs fence
  与 bash 侧一致过滤非目录根——已配置但尚未创建的目录不再被 fs 预先授予
  （行为变更；Seatbelt 子路径匹配不受影响）
* 配置网关与 settings 命名空间注册移到核心沙盒包装之后并独立 try/catch：一侧
  失败不再影响另一侧
* client `locale.register` 对重复注册（HMR 重挂）静默容忍，其余错误仅告警
* `dsh.d.ts`：`sandboxPolicy.resolve()` 声明为同步——宿主契约是同步的，异步
  类型会诱导 await 把额外根从 fs fence 中静默丢失

## 0.2.9 (2026-08-22)

### Bug Fixes

* fail-safe 模块初始化：`@deepseek-ai/dsh-sandbox` 解析不到时降级为告警 +
  no-op，不再让顶层 await rejection 中断 harness 启动
* 设置卡片编辑期保留 textarea 原始草稿（换行只在保存时解析）——此前输入
  `/tmp/a` ⏎ `b` 会被静默合并成 `/tmp/a/b`

## 0.2.8 (2026-08-22)

### Dependencies

* 对齐 `@deepseek-ai/*` 与 dsh 0.1.0-rc.8

## 0.2.7 (2026-08-22)

* 重新发布 TypeScript 重构后的构建产物（无运行时变化）

## 0.2.6 (2026-08-17)

### Bug Fixes

* 注册设置命名空间时把实时配置快照作为 `base` 传入：无默认值的 schema 曾使
  `settings.describe()` 返回 `value: undefined`，设置页 wire 校验失败、整个
  设置 UI 挂掉；传入 `base` 后返回值始终是完整配置对象

## 0.2.5 (2026-08-17)

### Bug Fixes

* 把配置命名空间注册进宿主 settings 服务（`ctx.settings.register`），设置页
  「插件配置」tab 才会列出卡片。注册只管可见性，卡片读写仍走插件自己的配置
  网关（config.json 权威、热更新保留）；settings 服务缺失时 fail-safe，
  重复注册（HMR）静默忽略

## 0.2.4 (2026-08-17)

### Bug Fixes

* 设置卡片注册补 `key`（settings 命名空间，与 host 侧 service key 一致）：
  宿主 `dsh-client-ui-slots` 0.1.0-rc.7 声明为 keyed slot，缺 `key` 会让整个
  client bundle 激活失败（"Failed to load plugins: keyed slot requires options.key"）

## 0.2.3 (2026-08-16)

### Bug Fixes

* `engines.node` 提到 >=22.19.0（node 20 已 EOL）

## 0.2.2 (2026-08-16)

### Bug Fixes

* 经 typert-loader host artifact（lib/typert.host.js）注册配置网关端点，
  api-gateway 不再受模块实例身份影响：npm registry 安装时包内 typert-protocol
  副本与 harness 不同源，Remote 装饰器 SRC 标记对网关不可见，设置页调用报
  "transport failure ... HTTP 404"

## 0.2.1 (2026-08-16)

### Bug Fixes

* client bundle 挂载远程配置命名空间（修复 web boot "did not activate"）

## 0.2.0 (2026-08-15)

### Features

* 插件转为 DSH bundle 安装方式
* host 插件包（vision-router + sandbox-extra-roots）：设置 UI、远程配置网关、
  双模式安装
* 加固插件并简化 vision 图片替换

### Bug Fixes

* file:// 部署懒加载官方依赖；补测试套件与文档
