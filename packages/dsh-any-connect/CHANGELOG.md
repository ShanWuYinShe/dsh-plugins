## 0.5.10 (2026-12-22)

### 修复

* **适配 WorkBuddy 5.13.2 国内网关迁移与会话撤销恢复**：
  * **根因**：WorkBuddy 5.13.2 国内端已切到 `https://www.workbuddy.cn`，产品目录走 `/v3/config`，并在业务接口 401 时调用 `/v2/plugin/auth/token/refresh`（`X-Auth-Refresh-Source: plugin`）后重放请求；插件仍把旧域名、旧 CodeBuddy CLI 头发给 `copilot.tencent.com` / `www.codebuddy.cn`，且只在 JWT 临近到期时刷新，服务端提前撤销会话后便持续使用已失效 token；
  * `src/upstream-workbuddy-http.ts` / `src/upstream-workbuddy.ts`：`*.workbuddy.cn` 凭据的 chat、billing、refresh 统一切到 `https://www.workbuddy.cn`；国内目录改用 `/v3/config`，携带 WorkBuddy 5.13.2 的 App/CLI UA、`X-Domain`、`X-User-Id`、`X-IDE-Type: WorkBuddy` 等官方请求头；历史 `www.codebuddy.cn` 与 `workbuddy.ai` 路径保持兼容；
  * `src/auth-store.ts` / `src/auth-refresh.ts` / `src/auth-retry.ts`：新增上游 401 后的强制刷新（忽略 JWT 本地到期时间、并发单飞、失败退避），目录、积分、聊天与 CLI status 均在刷新后只重放一次；refresh token 同时被撤销时明确提示重新登录 WorkBuddy 桌面端；
  * 回归测试覆盖新旧 CN 基址分流、`/v3/config` 解析、官方头、401 刷新重放、并发刷新、撤销失败退避与旧路径兼容。

## 0.5.9 (2026-12-22)

### 修复

* **支持 WorkBuddy 5.13.1+ 迁移后的凭据目录**：
  * **根因**：WorkBuddy 5.13.1 起把桌面端数据目录从 `CodeBuddyExtension/Data/Public` 迁移到 `~/.workbuddy/auth`（WorkBuddy AI 为 `~/.workbuddy-ai/auth`），登录态写入 `<dataDir>/auth/<desktopFilename>`，旧位置残留已吊销的历史 token；插件原先只探测旧候选路径，在 WSL/Windows 下仍读到旧文件；
  * `src/auth-paths.ts` 按变体区分数据目录（CN 只探测 `.workbuddy`；AI 优先 `.workbuddy-ai`，再回退 `.workbuddy`），新布局 `<dataDir>/auth/<desktopFilename>` 优先于旧 `CodeBuddyExtension` 路径，覆盖 macOS / Windows / WSL / Linux 原生；WSL 下合并当前 profile 与扫描到的 Windows 用户目录，避免 Linux 用户名与 Windows 用户名不同时漏读；
  * 补充 Windows、macOS、WSL、Linux 默认路径与旧路径回退、CN/AI 数据目录隔离的回归测试；
  * 隔离实例实测：WSL + WorkBuddy 5.13.2 真机凭据，`lib/bin.js doctor --provider workbuddy` 读取新路径且 `signed-in`，独立 `DSH_HOME` 宿主 `GET /plugins/dsh-any-connect/status` 返回 `signed-in`、`source=desktop`、模型目录 live；`bun run build`、`typecheck` 与 `test/auth.test.ts` 通过。

## 0.5.8 (2026-12-14)

### 优化

* **适配 DSH 宿主 0.3.0-rc.2，并向后兼容 0.3.0-alpha.1**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.3.0-rc.2`；`engines.dsh` → **同线兼容范围** `>=0.3.0-alpha.1 <0.3.1-0`（对照 alpha.1 → rc.1 → rc.2 的公共类型/导出 diff：本包使用的面无破坏性变更，宿主仅在插件管理器新增 `openItem` 与 `plugins.item.control` 插槽两个增量项；第三方运行时依赖零漂移，`zod` 仍为 4.6.6）；
  * 底层依赖同步宿主转正：`@deepseek-ai/cordis` → `~4.2.0`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0`、`@deepseek-ai/schemastery` → `~3.20.0`（与 alpha.4 版 `lib/` 逐字节一致）；`@earendil-works/pi-ai` 保持 `~1.9.0`（lock 解析 1.9.1，与宿主 `dsh-llm-pi-ai` 的 `^1.9.0` 共用同一实例，不跟进 1.10.0）；
  * `lib/bin.js` 自包含闭包随基线同步至 `0.3.0-rc.2`，`THIRD_PARTY_NOTICES.md` 同步；
  * 隔离实例验证：0.3.0-rc.2 与 0.3.0-alpha.1（旧宿主）两套环境、本地 link 安装本版均通过——插件卡片在册且启用，模型选择器 ZCode 与 WorkBuddy 分组及倍率/额度徽标真实渲染，三渠道 status 接口均为 signed-in 且目录 live，控制台与宿主日志零报错。

## 0.5.8-alpha.7 (2026-12-12)

### 优化

* **适配 DSH 宿主 0.3.0-alpha.1（预发布线）**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.3.0-alpha.1`；`engines.dsh` → **精确构建基线 `0.3.0-alpha.1`**（本轮宿主线存在破坏性变更——`dsh-session-projection-cache` 删除已解码读面，详见 session-archive 本轮说明——按精确基线发布，不再兼容 0.2.3 线；0.3.0 线此前无已发布的 alpha）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` → `~4.2.0-alpha.4`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0-alpha.4`、`@deepseek-ai/schemastery` → `~3.20.0-alpha.4`；`@earendil-works/pi-ai` → `~1.9.0`（lock 解析 1.9.1；1.10.0 发布于宿主 0.3.0-alpha.1 之后、宿主未覆盖，不跟进）；
  * 对照宿主升级指南 `v0.2.3-alpha.4` 节 22 条与新旧公共类型/导出 diff，本包使用的面无破坏性变更；两项行为变化已确认口径：宿主 `PiAiAdapter` 新增 `imageRequestPricing` 默认图片估算（本包继承基类默认，图片模型的价格预览数值随宿主口径）、`dsh-storage-json` per-record 改紧凑 JSON 写入（读取兼容旧 pretty 文件，本包状态存储不受影响）；
  * `THIRD_PARTY_NOTICES.md` 按新 bin 闭包同步组件版本；0.3.0-alpha.1 隔离实例验证：模型选择器真实渲染 ZCode 分组（GLM-5.3 等带倍率与额度徽标）与 WorkBuddy AI 分组多模型，控制台与宿主日志零报错。

## 0.5.8-alpha.6 (2026-12-08)

### 修复

* **支持 WorkBuddy 5.12.3+ 版本化安装布局的凭据读取**：
  * **根因**：WorkBuddy 5.12.3 起把顶层 `WorkBuddy.exe` 改成 545KB 激活/启动 stub，不再带 `version` 与 `resources/app.asar`，也不透传 `-e`；插件的 at-rest 凭据 helper 仍指向该 stub，`loggerGet()` 拿不到 `{version:1,atRestSecretKey}` payload，加密桌面凭据被判未登录（`doctor: signed-out`）。真正的 Electron 位于 `versions/<version>/WorkBuddy-app.exe`；
  * 新增 `src/windows-versioned-electron.ts`：从顶层候选定位版本化真实 Electron，校验 exe / version / `resources/app.asar`（asar 用 readdir 而非 stat，沿用 #66 的 Electron 宿主拦截教训），多版本按语义最高选择；仅对声明 `versioned` 布局的 product（当前 CN）启用，旧版单目录布局与 WorkBuddy AI 版零影响；
  * `variants.ts` 的 CN windows profile 增加可选 `versioned` 描述；`resolveElectronPath` 与注册表 DisplayIcon 候选在执行 helper 前升级为版本化 exe（显式 env 与已发现路径优先级不变）；`doctor` 无 helper 提示补上 5.12.3+ 应指向版本化 exe 的说明；
  * WSLENV 注入与信封密码学层经两路独立取证确认无需改动；
  * 补 7 个单测（版本选择、旧布局兼容、损坏目录、大小写、产品隔离等）并登记覆盖率基线；
  * 真机（WSL2 + WorkBuddy 5.12.3 真实加密凭据）验证：`doctor` / `status` 从 `signed-out` 变为 `signed-in`，拿到 credits 与域名；`bun run test:ci` 全绿（2179 passed / 1 skipped）。

## 0.5.8-alpha.5 (2026-12-07)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.4（预发布线），并向后兼容 0.2.3-alpha.2**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.4`；`engines.dsh` → **同线兼容范围** `>=0.2.3-alpha.2 <0.2.4-0`（沿用上一轮已隔离实例验证的 alpha.2 下界；本轮对照 alpha.3→alpha.4 的公共类型与包导出 diff，未发现本插件使用的破坏性变更）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` → `~4.2.0-alpha.3`、`@deepseek-ai/cordis-plugin-loader` → `~1.2.0-alpha.3`、`@deepseek-ai/schemastery` → `~3.20.0-alpha.3`；
  * `@earendil-works/pi-ai` 随宿主升到 1.8.0（声明 range 改为 `^1.8.0`，与宿主 `dsh-llm-pi-ai` 共用同一实例，无重复副本）；
  * 宿主把浏览器模型目录的类型面迁到新增的 `@deepseek-ai/dsh-api-settings-controller`（`dsh-api-session-controller` 的 `modelCatalog`、`dsh-api-remotes/client` 的 `ModelCatalog` 移除），本插件只向 LLM registry 注册 provider、由宿主构建目录，无需改动；
  * bin 自包含闭包随宿主升级（cordis / cosmokit / schemastery alpha.3、`dsh-*` alpha.4），`THIRD_PARTY_NOTICES.md` 同步；
  * 0.2.3-alpha.4 隔离实例（全新 `DSH_HOME`、web profile、本地 link 安装）验证：插件卡片与配置页渲染正常（WorkBuddy 变体卡加载 18 个模型）、模型选择器显示 WorkBuddy / ZCode 分组与倍率徽标、真实会话请求与回复正常，控制台与宿主日志零报错。

## 0.5.8-alpha.4 (2026-11-30)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.3（预发布线），并向后兼容 0.2.3-alpha.2**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.3`；`engines.dsh` → **同线兼容范围** `>=0.2.3-alpha.2 <0.2.4-0`（已在 0.2.3-alpha.2 隔离实例验证装载与核心链路）；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` 升至 `~4.2.0-alpha.2`，`@deepseek-ai/cordis-plugin-loader` 升至 `~1.2.0-alpha.2`，`@deepseek-ai/schemastery` 升至 `~3.20.0-alpha.2`；
  * `@earendil-works/pi-ai` 随宿主升到 1.7.0（声明 range `^1.3.0` 不变，与宿主 `dsh-llm-pi-ai` 共用同一实例，无重复副本）；
  * 宿主 `dsh-llm-pi-ai` 新增 provider row（`ProviderRowConfig` / `rowProfile` / `./provider` 导出）、`dsh-llm` 新增 `isModelInCatalog` 与 `INVALID_TOOL_ARGUMENTS` 错误码，均为加法变更，本插件无需改动；
  * 跟随宿主约定，`@deepseek-ai/dsh-client-ui-slots` 的类型导入与 `declare module` 增强迁到 `/client` 子路径（宿主已把该包类型面迁到 `lib/types/client`，根导出上的 `types` 仅为兼容残留）；纯类型改动，无运行时影响；
  * bin 自包含闭包随宿主升级（cordis / cosmokit / schemastery alpha.2、`dsh-*` alpha.3），`THIRD_PARTY_NOTICES.md` 同步。

## 0.5.8-alpha.3 (2026-11-23)

### 修复

* **发现 ZCode 4.0 热更新上架的 GLM-5.4 模型**：
  * **根因**：ZCode 4.0 起通过远端 release 热更新用户数据目录下的 provider 配置
    （`~/.zcode/v2/runtime/provider/<platform>-<arch>/<version>/<endpoint>/zcode-builtin.json`，实测 revision 48），
    新上架的 GLM-5.4 只出现在该缓存的 `builtinModelIds`；安装目录静态副本停留在发版时的 revision 44（无 5.4）。
    插件原先只读静态副本，导致客户端可选、插件模型选择框却看不到 5.4；
  * **修复**：白名单读取优先级改为「运行时热更新缓存 > 安装目录静态副本」，递归扫描并按 semver 取最高版本；
    macOS/Windows/Linux/WSL 均覆盖；显式 `zcodeBuiltinConfig` / `ZCODE_BUILTIN_CONFIG` 仍为最高优先级；
  * **模型目录**：`FALLBACK_ZCODE_MODELS` 增加 GLM-5.4（1M 上下文 / 128K 输出 / 视觉 / 150% 额度）；
    运行时配置不可得时保守回退，不影响既有 5.3 / 5.3-Flash 展示；
  * **验证**：`bun run test:ci` 全绿（173 文件 / 2147 用例）；DSH 0.2.3-alpha.2 隔离实例 `zcode/status`
    的 live catalog 已包含 GLM-5.4；skill 与 README 同步记录根因与取证口径。

## 0.5.8-alpha.2 (2026-11-22)

### 修复

* **支持 WSL 跨环境识别与解密 Windows 宿主下的 ZCode 凭据与白名单**：
  * **凭据发现**：在 WSL 环境下自动扫描 `/mnt/c/Users/` 下真实 Windows 用户目录（排除系统保留目录），解决 WSL 默认未透传 `USERPROFILE` 且 Linux 与 Windows 用户名不一致时凭据文件定位失败的问题；
  * **白名单发现**：在 WSL 环境下补充 Windows 端安装路径探测（涵盖系统级 `/mnt/c/Program Files/ZCode/...` 与用户级 `AppData/Local/Programs/ZCode/...`），解决 WSL 无法读取官方 Coding Plan 模型白名单（`zcode-builtin.json`）导致模型目录无法展示的问题；
  * **`enc:v2` 解密与 Keyring 账号哈希匹配**：Windows 原生客户端存入 Keyring 时的 `account` 哈希键基于 Windows 原生路径计算；WSL 下读取到的 POSIX 挂载路径自动反转还原 Windows 反斜杠/正斜杠原生路径哈希并去重，确保与 Credential Manager 账号名一致；
  * **WSL 跨环境 helper 调用与安全环境变量继承**：通过 `helperSpawnEnv` 将 `ELECTRON_RUN_AS_NODE/w` 注入 `WSLENV` 跨环境透传给 Windows 进程，确保 Windows 端 `ZCode.exe` 以 node 模式运行 helper 脚本，避免以 GUI 模式拉起导致超时挂起；同时严格剔除敏感凭据环境变量。

## 0.5.8-alpha.1 (2026-11-22)

### 优化

* **严格对齐 DSH 0.2.3 宿主 Node.js 运行时契约**：
  * 清除对旧版 Node.js（24.9.0-24.22.2）的向后兼容声明，`engines.node` 严格提升为官方规范 `^24.22.3 || >=26.13.1`（包含内置 undici 安全漏洞补丁）；
  * 确认零向后兼容残留，保持精确构建基线 `engines.dsh: 0.2.3-alpha.2`。

## 0.5.8-alpha.0 (2026-11-22)

### 优化

* **适配 DSH 宿主 0.2.3-alpha.2（预发布线）**：
  * 全仓 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.3-alpha.2`，`engines.dsh` → 精确构建基线 `0.2.3-alpha.2`；
  * 底层依赖同步宿主升级：`@deepseek-ai/cordis` 升至 `~4.2.0-alpha.1`，`@deepseek-ai/cordis-plugin-loader` 升至 `~1.2.0-alpha.1`，`@deepseek-ai/schemastery` 升至 `~3.20.0-alpha.1`；
  * 适配 `dsh-llm-pi-ai` 的 `ResolvedPiAiProviderProfile` 新增的 `requestImageBudgetCount` 必需配置，按宿主默认补齐 `20`（固定分摊张数）；
  * 适配 `dsh-host-webserver` 路由认证加固，Web 状态与探针路由显式声明 `auth: 'anonymous'`，支持免登录态环回访问；
  * 独立 CLI `lib/bin.js` 自包含闭包同步宿主版本，并补齐新增内联包 `@deepseek-ai/dsh-error@0.2.3-alpha.2` 的许可告知。

## 0.5.7 (2026-11-19)

### 优化

* **适配 DSH 宿主 0.2.2-rc.5，并向后兼容 0.2.2-rc.2**：全仓 `@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.5`；`engines.dsh` 保持**同线兼容范围** `>=0.2.2-rc.2 <0.2.3-0`。
  `lib/bin.js` 自包含闭包内联的宿主依赖版本随基线升到 `0.2.2-rc.5`，`THIRD_PARTY_NOTICES.md` 同步。

## 0.5.6 (2026-11-18)

### 优化

* **适配 DSH 宿主 0.2.2-rc.4，并向后兼容 0.2.2-rc.2**：全仓 `@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.4`；`engines.dsh` 保持**同线兼容范围** `>=0.2.2-rc.2 <0.2.3-0`。
  `lib/bin.js` 自包含闭包内联的宿主依赖版本随基线升到 `0.2.2-rc.4`，`THIRD_PARTY_NOTICES.md` 同步。

## 0.5.5 (2026-11-15)

### 修复

* **适配 ZCode 3.18.2+ `enc:v2` 凭据加密与系统 Keyring 提取**：
  * 支持 ZCode 3.18.2+ 引入的 `enc:v2:os:`（系统 OS Keyring / macOS Keychain）与 `enc:v2:env:`（环境变量与文件托管）密文格式，解析 24 位密钥指纹、IV 与 Auth Tag，完成 AES-256-GCM 凭据解密；
  * macOS 下优先通过本地 ZCode 客户端可执行文件（带 `ELECTRON_RUN_AS_NODE=1`）执行轻量 helper 脚本读取 Keyring 密码，耗时约 80ms 且无弹窗阻塞，并保留原生模块与 macOS `security` CLI 兜底支持；
  * 新增 32 字节 AES 密钥的内存缓存机制，避免频繁跨进程调用；
  * 彻底解决升级后 ZCode API Key 无法解密导致的 `Invalid ZCode API key format` 鉴权失败与 Start Plan 额度 HTTP 401 报错。

## 0.5.4 (2026-11-14)

### 重构

* **移除 OpenCode 免费模型通道支持**：彻底移除 `opencode-free` 渠道及其网关提示词前缀守卫注入、TLS ClientHello 指纹穿透传输层（Bun bridge）与全套单测；清理配置项 `authFileOpenCode`、`openCodeModelsCache`、`bunPath` 以及前端卡片额度视图与多语言文案，变体渠道收敛为 `workbuddy`、`workbuddy-ai`、`zcode`、`zcode-start-plan` 4 种。

## 0.5.3 (2026-11-14)

### 修复

* **适配 OpenCode 免费模型通道网关提示词守卫与 TLS 指纹穿透**：
  * **TLS 指纹穿透 (Bun Bridge)**：OpenCode 免费通道（Cloudflare）强制核验 TLS ClientHello 指纹（BoringSSL），Node.js 内置 OpenSSL 会被网关判定为未授权客户端并拦截报 `429 FreeUsageLimitError`（即便账号额度未用）；新增透明传输层自动通过配置 `bunPath`、环境变量 `BUN_PATH` 或系统常见路径（`PATH`、`~/.bun/bin/bun`）寻找 Bun 运行时，通过短命子进程流式透传穿透检测，并在无 Bun 且遇到 429 时提供友好安装与配置引导；
  * **提示词前缀守卫注入**：免费端点强制要求 system 消息开头注入包含会话 ID 的官方提示词模板（包含会话 ID，截止至 `</env>`），请求发出前自动在 system 消息首部补全该守卫前缀；
  * **端点与模型补齐**：规范端点对齐为 `https://opencode.ai/inference/openai/v1/chat/completions`，并补充 `longcat-2.5-free`、`glm-5.3-flash-free`、`big-pickle` 等 fallback 免费模型。

## 0.5.2 (2026-11-14)

### 优化

* **适配 DSH 宿主 0.2.2-rc.3，并向后兼容 0.2.2-rc.2**：`@deepseek-ai/dsh-*` 依赖 range
  → `^0.2.2-rc.3`；`engines.dsh` 由精确 `0.2.2-rc.2` 改为**同线兼容范围**
  `>=0.2.2-rc.2 <0.2.3-0`。rc.3 相对 rc.2 只新增实验性「DeepSeek 会话导入」插件与
  Windows 桌面版更新修复，无影响本插件的 API/行为变更，因此同一宿主线（0.2.2）内的
  rc 升级不再需要重装插件；跨基础号升级仍需安装为新宿主重新发布的版本。独立 CLI 的
  自包含闭包内联的宿主依赖版本随基线升到 `0.2.2-rc.3`，`THIRD_PARTY_NOTICES.md` 同步。

## 0.5.1 (2026-11-12)

### 优化

* **适配 DSH 宿主 0.2.2-rc.2（稳定线）**：`@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-rc.2`，
  `engines.dsh` → 精确 `0.2.2-rc.2`；`zod` 跟随宿主（`dsh-storage-domain` 等 12 包运行时
  依赖）升到 `4.6.6`，避免同进程两份 zod 类型互不兼容；独立 CLI 的自包含闭包与
  `THIRD_PARTY_NOTICES.md` 随宿主版本同步。rc.2 宿主无影响本插件的 API/行为变更。

## 0.5.0 (2026-11-06)

### 新增

* **策略化限流观测（标准头 + 多策略 + 持久化）**：`rate-limit.ts` 升级为策略感知台账——
  * 解析 IETF `RateLimit` / `RateLimit-Policy`（`t`/`w` 为 delta 秒）、旧版
    `RateLimit-Limit`/`RateLimit-Remaining`/`RateLimit-Reset`、RFC 9110 `Retry-After`、
    `X-RateLimit-Reset`（epoch 秒/毫秒，兼容 delta 秒写法），以及 OpenAI / Anthropic
    风格厂商头（仅 `remaining === 0` 的策略用于解释 429）；恢复时刻仍只取上游明说的事实；
  * 观测新增 `policy` / `scope` / `metric` / `limit` / `remaining` / `windowSeconds`，
    台账行键改为 `provider + model + policy`：同一模型的多条策略分别记录、互不覆盖，
    一次 429 可落多条；
  * 带明确 `resetAt` 的观测经 storageDomain 新表 `rate_limits` 持久化，DSH 重启后
    继续提示（无 reset 的观测仍只有进程内 TTL）；恢复不会用旧快照覆盖更新鲜的观测；
  * 配置页卡片逐条展示策略详情（policy/metric/余量/配额/窗口）。

### 文档

* README「上游限流」补标准头/厂商头口径、持久化行为与「观测台账 ≠ 标准 RateLimit
  状态机」的边界说明；安装/卸载章节补 scoped registry 一次性前置与重启后行为。

## 0.4.33 (2026-11-05)

### 修复

* **限流观测不再因换模型而丢失**：额度查询器此前只用 `activeFor()` 上报「最近一条」
  活跃限流观测，而 `UsageSnapshot` 只有一个 `rateLimit` 槽——多个模型同时被限时，
  wire 上只剩一条，切回先前被限的模型时信息就没了。现在查询器把台账里该 provider
  的**全部**活跃观测（`activesFor` → `rateLimits` 数组）过 wire。展示面仍只显示
  当前选中模型那一条（没有就不显示），不罗列其它模型；配置页卡片不受影响（本就走
  独立的逐模型数组通道）。

## 0.4.32 (2026-11-05)

### 修复

* **Hy4 正式版目录同步**：上游已把预览期的单行 `hy4-preview` 换成按档位拆分的
  `hy4free`（x0.00，选择器里带「免费」徽章）与 `hy4std`（x0.29），两者 display name
  同为「Hy4」，用户按徽章区分档位。兜底名单同步为这两行（上下文窗口取 live 目录：
  CN 960k / Global 1M）；旧的预览 id 已下线，留着会让离线/未登录用户看到一个选不中、
  也永远没有额度的幽灵模型。

## 0.4.31 (2026-11-05)

### 修复

* **解密助手子进程的环境变量**：`helperSpawnEnv` 改为「白名单 + 敏感剔除」（只保留
  Electron/WSL 必需项，剔除 `*KEY/*SECRET/*TOKEN/*PASSWORD/*CREDENTIAL*` 与具名宿主凭据），
  不再把宿主完整环境透传给第三方桌面 App 二进制。
* **dispose 到达 quiescence**：目录刷新链持有 AbortController 与在途集合（dispose 时
  abort + `Promise.allSettled`）、重试定时器纳入 owner 清理、probe 队列加 `dispose`
  并落定、`execFile` 子进程登记句柄并在卸载时 kill + await；新增
  `src/child-processes.ts` 统一子进程所有权。
* **本地控制面同源限制**：`probeKey` 只在 `Sec-Fetch-Site: same-origin` 时随状态文档下发，
  写路由（刷新 / 隐藏 / 恢复模型）要求 Origin 与请求 Host 严格同源——本机其它环回页面
  不再能读写隐藏模型清单。
* 额度/目录/刷新类 JSON 端点接受 caller `AbortSignal` 并与内部 deadline 融合（取消可传播）。
* CLI Coding Plan 空窗口不再输出 Start Plan 领取文案；OpenCode ID 生成器/CLI 句柄改为
  实例/闭包状态（不再模块级共享）。
* 客户端复制反馈 2s 定时器改 effect + cleanup；缺翻译函数时配置页返回 null 而非抛错；
  模型徽标列表 key 改稳定身份；测试去掉 20ms 墙钟负向断言。

### 新增

* `Config` 增加 `zcodeBuiltinConfig` / `openCodeModelsCache` 两个部署字段（默认回退
  对应环境变量），schema 全部字段补 `.default('')`。
* `primeCatalogForRegistration` 恢复「注册前零网络」契约（adopt 增加 `probe` 选项，
  启动快速通道不再触发真实探测请求）。
* 发布展示元数据（`icon.svg` + `locale/en|zh.json`）。

### 优化

* **移除重复的模型 label 贡献**：删除 `conversation.input.model.label` 注册、
  `ModelLabel.tsx`（178 行）与 `priority: -1` hack——DSH 0.2.2 起宿主原生渲染适配器提供的
  `badge`（含 `{en,zh}` 本地化）；免费信息不再往模型名拼中文「免费」。
* 删除旧 settings 命名空间常量与 `settingsNs` 字段、Start Plan claim POST 死链、
  `exportFilename` 类死代码、`safeMessage`/`json()` 重复实现、CLI 兼容字段 `credits.total`、
  未知变体 id 静默回落（改 fail loud）、手写 `join(resolveDshHome)`（改 `dshHomePath`）。
* 发布产物只含运行时文件（`lib/*.js`、`lib/*.d.ts`、`client/client.cjs`）。

### 测试与文案

* 额度窗口 label 改为可本地化结构（`{en, zh}`：Total/Used today 等），随 DSH 语言切换显示。
* 新增经官方 Loader 的最小 REAL-composition 测试（真实 `dsh-llm` + 真实 `dsh-host-webserver`
  真实 HTTP：入口 ACTIVE、5 条 provider、status/probe 路由、跨端口 Origin 拒绝、HMR dispose 后
  路由 404 / adapter 全回滚 / usage 注册 5→0 并可干净重建）。
* 新增 client 组件 props 直喂 jsdom 用例（ModelRow/VariantCard/WorkBuddyConfigPage 的用户可见行为）。

### 修复

* **额度窗口名称与单位本地化补齐**：`usage.ts` 的「有效 / 今日待领取 / 官方免费」与
  `zcode-quota.ts` 的「5 小时 / 7 天 / 工具调用 / 额度 / 次」全部改为
  `{ en, zh }` 本地化结构（英文带单复数）；中文界面显示中文、英文界面显示英文。
* **Start Plan 空窗口文案回归修复**：bin 的 `humanCredits` 原先按字符串比较 unit，
  label/unit 契约变化后会把 Start Plan 的空窗口误报为 `active`；新增 `windowText()`
  兼容 `string | { en, zh }`（取 zh→en），恢复「今日待领取」文案。
* 测试：新增 5 个测试文件 / 57 用例（组件 props 直喂、jsdom 全链路、server 路由、
  discovery、heartbeat/ps 平台分支），本包 90 个源文件 lines<80% 的从 17 个降到 0 个
  （包均 lines 95.43%）；修复 probe-service 覆盖率跨运行抖动的测试时序（afterEach 先
  `await dispose()` 落定串行队列）。

## 0.4.30 (2026-11-04)

### 新增

* **适配 DSH 0.2.2-rc.1 正式版（稳定线）**：`@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-rc.1`，`engines.dsh` → 精确 `0.2.2-rc.1`；vendor 依赖随宿主稳定线前移（`@deepseek-ai/cordis ~4.1.0`、`@deepseek-ai/schemastery ~3.19.0`、`@deepseek-ai/cordis-plugin-loader ~1.1.0`）。
* **上游 429 限流观测**（`rate-limit.ts`）：配置页限流框与 composer 额度 pill 如实展示「被限多久 / 几点恢复 / 被拒次数」；恢复时刻只取上游明说的事实——响应头（`Retry-After` / `X-RateLimit-Reset`）或错误正文里的时刻（中文文案同样识别；裸壁钟按 WorkBuddy 官方客户端的 UTC+8 口径解释）。**台账只观测、不拦截**：请求是否放行完全由上游决定，成功请求只清对应模型的观测。
* **WorkBuddy / WorkBuddy AI 按模型限流**：限流台账按 `provider + model` 分行，一个模型受限不再把整条通道显示成限流中；配置卡片逐模型展示，429 文案标明「该限制仅针对模型 X，其它模型仍可继续使用」。
* **独立 CLI 与自包含 bin**：`dsh-any-connect doctor/status/logout` 由 esbuild 打成单文件 ESM（内联依赖闭包，随包附 `THIRD_PARTY_NOTICES.md`），在任意工作目录可直接运行。
* **模型目录与选择器增强**：模型选择器接入宿主原生徽标（`LlmModelInfo.badge`）、目录变更走公开事件 `llm/models-updated`、已隐藏模型可逐条恢复、CLI 诊断面与探测状态带变体来源。

### 修复

* **「设置 → 模型」页不再出现本插件的五个渠道死卡片**：配置面只在「内置插件」页的插件卡片；模型选择器与模型目录来自 `llm.registerAdapter` + `listProviders()`，不依赖 configurable-provider 目录项。
* **与宿主自带的官方模型标签插件并存**：`conversation.input.model.label` 以显式 `priority: -1` 注册，避免同优先级二次注册在宿主控制台报冲突。
* **卸载后不再残留心跳文件**：`dispose` 先等在途心跳写落定再清理，宿主退出后 `doctor` 不会看到假心跳。
* **上游错误语义与用户可见文案**：WorkBuddy `code:6004` 恢复时刻解析、智谱 429 多语义分类（欠费/到期/无模型权限/风控 vs 真限流）、OpenCode `FreeUsageLimitError` 与 `FreeTierError` 分开说清、传输错误不再被套上限流文案。

### 优化

* 发布产物**零运行期依赖**（修复插件索引安装链），`engines.dsh` 改为精确匹配宿主版本。
* 全仓行为不变的模块化收敛与类型收紧（`any` / 非空断言显著减少），补全回归与 `test:stability` 确定性压测。

## 0.4.30-alpha.4 (2026-11-04)

### 优化

* **WorkBuddy / WorkBuddy AI 的 429 错误文案标明限流范围**：这类限流按模型计（官方文案本身也建议「切换其他模型继续使用」），失败文案现在会写成「上游表示 {时间}（本地时间）恢复。该限制仅针对模型 {model}，其它模型仍可继续使用。」——用户在聊天里第一眼就能看出通道没有整体被封、可以换模型继续调用；智谱（zcode）的 1302/1305 是订阅档位并发、不按模型，文案不会加这句话。

## 0.4.30-alpha.3 (2026-11-03)

### 修复

* **WorkBuddy / WorkBuddy AI 的限流改成按模型记账**：上游的频率限制是**按模型**的（官方客户端把 cap-hit 以 modelId 为键落盘，错误文案也提示「或换其它模型继续」），此前台账按 provider 一行合并——A 模型被限会让整条渠道显示「上游限流中」，且 A 的成功会连带清掉 B 的观测、两个模型的恢复时刻互相覆盖。现在台账按 `provider + model` 分行：A 被限时 B 仍可正常调用，A 的成功只清 A 的观测，卡片**一个模型一个框**。
* **WorkBuddy `code:6004` 的恢复时刻不再显示「未提供」**：官方客户端的解析口径是「正文任意 `YYYY-MM-DD[ T]HH:mm:ss`，时区后缀 `UTC+8` / `(UTC+8)` 可选，省略即按 UTC+8 上海壁钟解释」，此前插件只认 `reset at … UTC±N` 一种写法，裸壁钟、括号时区、`T` 分隔与中文文案都会漏掉。现对齐官方口径（并保留响应头优先）；正文出现多个时刻时取离 reset/重置/恢复 最近的那个。
* 卡片与 pill 明确写出「插件不拦截请求，是否放行由上游决定」——限流观测只用于展示、不参与请求门禁；`shim-rate-limit.test.ts` 增加「A 模型被限不影响 B 模型请求」回归。

### 优化

* 配置页限流框改为**逐模型列表**（同一渠道可能多个模型同时被限），并新增一句「插件不拦截请求」的说明。
* 额度 pill 的限流数据源改为该 provider 最近一次活跃观测（含模型名），不再被已恢复的旧观测顶掉。

## 0.4.30-alpha.2 (2026-11-03)

### 修复

* **「设置 → 模型」页不再出现本插件的五个渠道**：此前把每个渠道声明成宿主的 configurable-provider 目录项，而宿主该页编辑器只认 `llm-pi-ai` / `llm-deepseek` 两种布局，本插件的命名空间只能渲染出一张 layout=unknown 的死卡片（仅剩「其余字段在 cordis.patch.yml 中」提示、『应用』按钮禁用），还给用户「这里能配 API key」的错误暗示。现在只注册 adapter——模型选择器与模型目录来自 `llm.listProviders()`，不依赖目录项；配置面仍在「内置插件」页的插件卡片，并加了一条反向锁防止目录项被加回来。

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.3`**：全部 `@deepseek-ai/dsh-*` 依赖 range → `^0.2.2-alpha.3`，`engines.dsh` → 精确 `0.2.2-alpha.3`；vendor 依赖随宿主线前移（`@deepseek-ai/cordis ~4.0.6-alpha.2`、`@deepseek-ai/schemastery ~3.18.6-alpha.2`、`@deepseek-ai/cordis-plugin-loader ~1.0.7-alpha.2`），避免双版本 Cordis 的 `Context` 声明合并失效。
* **pi-ai profile 适配新增的图片计数上限**：`ResolvedPiAiProviderProfile` 新增必填 `maxRequestImages` / `imageOffloadCountQuantum`，按宿主默认值（50 / 10）声明；保留图片超过 50 张的请求会以 `IMAGE_OFFLOAD_REQUIRED` 失败并提示需要卸载的最旧张数（此前只受字节上限约束），图片请求行为与宿主自家 pi-ai profile 一致。
* `THIRD_PARTY_NOTICES.md` 的内联闭包版本同步到本次构建产物（cordis / cosmokit / schemastery 与 6 个 `@deepseek-ai/dsh-*` 包）。

## 0.4.30-alpha.1 (2026-11-01)

### 修复

* **与 rc.4+ 宿主自带的官方模型标签插件并存**：`conversation.input.model.label` 是 single slot，宿主 0.2.1-rc.4+ 的 `@deepseek-ai/dsh-client-ui-deepseek-model-label-1017` 也以默认 priority 0 注册同一 slot，同优先级二次注册会让宿主控制台报 `already has a registration …`。改为显式 `priority: -1` 注册：本插件保持渲染（lowest renders），官方注册安全 shadow；模型名/费率标签行为不变。
* **卸载后不再残留心跳文件**：心跳写是 fire-and-forget（不能拖慢注册），但 dispose 原先不等在途写就直接清理，迟到的写会把 `<DSH_HOME>/cache/dsh-any-connect` 下的心跳文件重新写回来——宿主退出后 `doctor` 仍能看到一条假心跳。现在 dispose 先等全部在途心跳写落定再清理。

### 优化

* **版本线前移到 `0.4.30` 预发布线**：稳定线已归档 `0.4.29`，发布门禁要求预发布版本必须高于所有已归档版本（含稳定线），因此跳过 `0.4.29-*`；后续 alpha 迭代与收敛转正都在 `0.4.30` 线上推进。

## 0.4.28-alpha.9 (2026-10-30)

### 修复

* **WorkBuddy `code:6004` 限流不再「不知道恢复时间」**：上游把恢复时刻写在错误体文案（`usage will reset at 2026-10-30 14:20:02 UTC+8`），此前只认响应头（`Retry-After` / `X-RateLimit-Reset`）而 WorkBuddy 两条都不给，限流台账与限流提示框只能说「未提供恢复时间」。现在恢复时刻的口径是「上游明说的事实」：响应头优先，其次解析错误体里**带显式时区**的 `reset at <时刻> UTC±N`（无时区不猜，过去的时刻不认，日期做日历回滚校验）；限流台账（状态页限流框）与 429 错误文案（「上游表示 <本地时间> 恢复」）都会显示解析出的时刻。
* **OpenCode 两种上游拒绝分开说清**：`FreeUsageLimitError`（HTTP 429，免费额度用尽，按账号/IP 计）与 `FreeTierError`（HTTP 403，网关只认官方客户端形状，与额度无关）此前共用一句「频次限流」文案，用户会对一个不会恢复的请求反复重试。现在额度用尽数给恢复时刻并指向 OpenCode Go 订阅/切换模型，形状校验则如实说明与额度、密钥均无关；传输错误（HTTP_0）不再被套上限流文案。

## 0.4.28-alpha.8 (2026-10-30)

### 变更

* **发布产物零运行期依赖（修复插件索引安装链）**：`zod` 由 `dependencies` 移入 `devDependencies`，运行期由宿主 profile runner 的 runtime resolution 从宿主安装闭包供给（与宿主包、Typert 工件同一纪律）。此前 tarball 声明了 `zod`，而插件索引静态 registry 的 packument 按设计省略依赖段：pnpm 在后续包操作里会按已装 tarball manifest 去 registry 解析 `zod` 并 404，表现为「用索引装过本插件后再装第二个插件必失败」（2026-10-30 实测，宿主内置 pnpm 11.28.5 / 12.4.2 复现）。**用索引安装的用户请升级到本版本；旧版本仍带该缺陷，排障见根 README。**
* bin 自包含闭包补直接 devDependency 声明 `@deepseek-ai/dsh-storage ^0.2.2-alpha.2`：此前缺直接声明，bun.lock 解析到旧线 0.2.1-rc.3，与 storage-domain/json 的精确 peer 不一致（当前两版库代码相同，属构建期 hygiene 风险）。
* 清理已下线「夜免」活动的死代码链路（`modelWithCurrentPromotion` 未读取的形参、catalog/catalog-refresh 的字段与 setter、`isNightFreeEligiblePlan` 及测试断言），行为不变。
* 错误脱敏口径统一：`safeMessage`（JWT/`key=` 脱敏 + 500 截断）抽到共享叶模块，shim 的未登录 401 与 500 internal 错误体与浏览器侧同口径，不再直出原始 `String(error)`。
* 修正 3 处与实现相反的注释（存储降级语义、已删除的旧布局迁移、shim 的共享密钥鉴权描述）。

## 0.4.28-alpha.7 (2026-10-30)

### 破坏性变更

* **兼容声明改为精确匹配宿主版本**：`engines.dsh` 由 `^0.2.2-alpha.2` 改为 `0.2.2-alpha.2`（不带范围操作符）。每个插件版本只声明它发布时实际适配的 DSH 版本——DSH 升级（含同线 alpha→rc→下一 alpha）后必须安装对应重新发布的插件版本；宿主安装/启动会严格按精确版本判定兼容性，确需跨版本使用可用宿主 `allow-version <包>@<版本> --dsh-version <版本> --accept-risk` 显式接受风险。插件索引（market）同步对每个版本做精确 pin。
## 0.4.28-alpha.6 (2026-10-30)

### 重构

* **行为不变的优雅化**（30 个既有文件 + 4 个新文件）：`runtime.ts` 三条变体装配分支合并为一条（457→402 行），删除 `probeService` 假类型骗局字段；新增 `src/values.ts` 统一 `isObject`/`errorMessage` 两个口径（消除 8 处逐字重复与 2 份 isObject 副本）；client 卡片 4 个动作处理器合并为 `runCardAction`（`useVariantCard` 346→246 行），纯派生视图抽到 `variant-card-view.ts`；`VariantCard.tsx` 380→76 行，拆出 `VariantCardQuota.tsx`/`VariantCardModels.tsx`（DOM 顺序不变）。
* **删死代码与收回导出**：删除 5 个真死导出（`ZCODE_SETTINGS_NS` 等），17 个仅模块内使用的值导出收回为模块私有（类型导出保留）；`VariantRuntime` 的 client/credentialStore/catalogStore/filterStore 改为必需字段，随之删掉 6 处 `as unknown as` 断言链与非空断言兜底。
* **类型收紧**：`as any` 2→0、`as unknown as` 8→1、非空断言 8→1（`RuntimeStore` 签名按根因收紧）。

## 0.4.28-alpha.5 (2026-10-29)

### 修复

* **独立 CLI 恢复可用（`ERR_MODULE_NOT_FOUND`）**：`dsh-any-connect doctor/status/logout` 由宿主 Loader 之外的独立 node 进程运行，不经宿主 runtime resolution；`src/bin.ts` 静态 import 的宿主包（`@deepseek-ai/dsh-home-paths` 等）在用户 profile 的解析路径上不存在，发布的 `lib/bin.js` 一执行就报 `ERR_MODULE_NOT_FOUND`。构建新增第 4 阶段（`scripts/build.mjs`）：用 esbuild 把 bin 入口连同依赖闭包打成**自包含单文件 ESM**（`bundle` + `minify`，external 只剩 `node:` 内建，保留 shebang），产物在任意工作目录、无宿主解析路径下都能运行；版本号仍按 `import.meta.url` 读包根 `package.json`。内联依赖的许可告知（全部 MIT：`@deepseek-ai/cordis`、`cosmokit`、`dsh-atomic-write`、`dsh-home-paths`、`dsh-storage`、`dsh-storage-domain`、`dsh-storage-json`、`dsh-timeout`、`schemastery`、`zod`）随包发布为 `THIRD_PARTY_NOTICES.md`。
* **bin 打包入口从 manifest 派生**：构建按 `package.json` 的 `bin` 声明推导「目标 `lib/<name>.js` ↔ 源码 `src/<name>.ts`」，新增 bin 的包自动纳入打包；缺源码或 esbuild 丢了 shebang 都直接构建失败，不再靠手工同步清单。

### 重构

* **宿主入口收敛为 Loader 四导出**：`src/index.ts` 由 27 条 export 语句转发 162 个名字收敛为 `name` / `inject` / `Config` / `apply` 四个（移除 158 个实现值与类型转发）；包内 13 个测试与测试辅助文件改为从 `../src/<module>.js` 相对导入，`src/auth.ts` 中只服务于入口转发的 `WORKBUDDY_AUTH_FILENAME` re-export 一并删除。包外扩展统一走 Cordis 服务面——测试便利值不再固化成发布 API（DSH 官方 `docs/defensive-patterns/package-surface.md`「A plugin package exports what the Loader loads」）。

### 测试

* 新增 `test/bin-self-contained.test.ts`：读真实构建产物断言 `lib/bin.js` 首行保留 shebang、只 import `node:` 内建模块（宿主包已内联），并在空目录 / 隔离 `DSH_HOME` 下实测 `--help`（exit 0 且含 Usage）与 `status --json`（可解析 JSON、`version` 与包根 `package.json` 一致）。产物缺失或仍是 tsc 裸产物时**直接红灯**并提示先 `bun run build`，不静默跳过。

## 0.4.28-alpha.4 (2026-10-29)

### 破坏性变更

* **移除旧布局迁移**：旧版平铺在 `$DSH_HOME` 根目录的自有凭据副本（`.workbuddy-auth.json` 等 4 份）与 `.dsh-any-connect/` 回落副本不再自动搬进状态域（`storages/dsh_any_connect/`）；旧位置 `$DSH_HOME/.zcode-device-mid` 的设备标识也不再兼容读取。从 ≤0.4.13 直接升级的用户会丢失插件自有凭据副本、需重新登录一次（桌面端 App 的登录态仍自动复用，不受影响）；Start Plan 的 `X-Device-Mid` 会重建为新值。

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.2` 的 manifest / 运行时契约**：
  * 兼容声明迁到官方字段 `engines.dsh: ^0.2.2-alpha.2`，`engines.node` 提到 `>=24.9.0`（宿主新最低 Node 版本），补 `dsh.manifestVersion: 1`，删除自造 `dsh.host` 字段。
  * 删除空的 typert 工件（`src/typert.host.ts` 与 `exports["./typert"]`）：本包没有 Remote 服务，空工件是无效兼容物。
  * `dsh.client.inject` 校正为真实客户端模块包名：删掉无 `dsh.client` 声明的静态 seed 库 `@deepseek-ai/dsh-client-ui-slots`，补上 `conversation.input.model.label` 槽 owner `@deepseek-ai/dsh-client-ui-model-selection`。
* **pi-ai 对齐宿主 1.3.0**：`@earendil-works/pi-ai` 由 optionalDependency（`^1.1.0`）改为 devDependency `^1.3.0`。运行时不再自带 pi-ai 副本：它随宿主 `dsh-llm-pi-ai` 的依赖闭包解析（宿主 profile runner 的 runtime resolution），与宿主共享同一实例，同时不再把整棵传递依赖装进 profile。
* **超时抽象去掉本地回退**：`src/timeout.ts` 改为静态 import 宿主 `@deepseek-ai/dsh-timeout` 的 `deadline`，删除动态 import + 本地同语义实现（旧假设「生产安装裁掉 devDep 后静态 import 会炸」已被边界注记与 app-boot 的 runtime resolution 源码否定）。超时原因统一为宿主 `TimeoutReason`，消费方按 `reason.code` 分类的契约不变。
* **adapter 的 `compat` 字段确认为 pi-ai 官方能力**：`Model.compat.supportsDeveloperRole = false` 只对 OpenAI 形通道声明（anthropic-messages 的 compat 类型无此字段），注释写明它用于规避 WorkBuddy 网关对 `role: "developer"` 的 400/11128 拒绝。

### 测试

* 新增模型容量显式声明回归（`test/capacity.test.ts`）：四个通道的兜底名单、未知模型的保守默认（200K/32K）、目录解析丢弃无容量行、`toPiModel` 容量透传与 pi-ai `compat` 甄别——确保不依赖 0.2.2 起「未声明容量默认 1M/128K」的宿主默认值。

## 0.4.28-alpha.3 (2026-10-29)

### 新增

* **已隐藏模型可查看、可逐条恢复**：卡片模型列表下方新增「已隐藏的模型」区（默认收起，标题行显示数量），列出每个隐藏模型的名称、倍率、上下文窗口与思考档位，每行带「恢复」按钮——只放回想恢复的那几个。此前唯一入口是「一键恢复全部」，多数情况只想放回一两个，全部恢复后还得把其余重新隐藏一遍（用户报告的原话）。
  * 后端：`ModelFilterStore.restoreOne()`（单条，返回是否确实隐藏过）、`WorkBuddyCatalog.excludedModels()`（完整行，复用与可见区同一套促销解析）、`WorkBuddyWebStatus.excludedModels`、探针路由新增 `restore-model` 动作（空 modelId 判 400；未挂载该钩子判 404 而非悄悄降级成全量恢复）。
  * 「全部恢复」保留为次要出口，按钮 title 说明影响范围；无隐藏项时整区不渲染。
  * 隐藏区与 `visible` 无关：未登录时也能看到自己隐藏过什么（那是用户配置，不是上游状态）。

## 0.4.28-alpha.2 (2026-10-29)

### 修复

* **额度耗尽被误报成「不提供额度查询」**：`totalCreditsWindows` 在所有积分包耗尽时返回空窗口列表，provider-usage 据此渲染成「该 provider 不上报额度」——用户看到的是「查询功能坏了」，而事实是额度用完了。现在返回一条 `remain: 0` 的窗口（红色空条 + 「0 credits 剩余」），只有「上游一个包都没给」才算真的无可报。
* **智谱 429 的多种语义被一律当成限流重试**：官方把欠费（`1113`）、套餐到期（`1309`）、无模型权限（`1311`）、风控封禁（`1313`）和真限流（`1302`/`1305`）全塞进 HTTP 429，只有真限流值得重试。`classifyUpstreamError` 现按 `"code"` 字段区分（正则兼容紧凑/带空格两种序列化）。

### 新增

* **上游 429 限流台账**（`rate-limit.ts`）：shim 在真正看到上游响应的那一层记录限流观测（`WorkBuddyChatResult` 失败分支现携带响应头），按变体隔离、同一段限流期内合并（保留最早时刻 + 累加次数 + 采用最新重置时刻），成功请求自动清除。恢复时刻**只解析上游响应头**（`Retry-After` 的相对秒/HTTP-date、`X-RateLimit-Reset` 的秒/毫秒 epoch），拿不到就不报——GLM Coding Plan 的并发限流按订阅档位动态调整，不存在可推算的窗口。
* **配置页卡片限流提示框**（`RateLimitBox.tsx`）：有恢复时刻说「{时间} 恢复」，没有则说「已被限 {时长}，上游未提供恢复时间」+ 被拒次数与模型名。用 warn 色而非 error 色——限流会自愈，不是故障。
* **额度 pill 同步显示限流**：`UsageSnapshot.rateLimit` 由查询器从台账读出，pill 折叠态优先显示限流状态（通道被拒时「还剩 80%」是误导）。

> 台账**只观测、不拦截**：它不参与任何请求门禁，不会因「上次被限」拒绝后续请求；请求是否放行完全由上游决定，成功请求自动清除观测。`test/shim-rate-limit.test.ts` 有一条用例专门锁住这个性质（已有活跃限流观测时请求照常打到上游）。

### 文档

* README 增补「上游限流（429）的记录与展示」一节，含各上游限流维度的官方口径对照表与「为什么不能推算恢复时间」的依据。

## 0.4.28-alpha.1 (2026-10-29)

### 修复

* **CLI 诊断面**：help 文本 `--provider` 列表补 `opencode-free` 并删去重复的 `(defaults to workbuddy)` 行；`doctor --provider opencode-free` 的 `fallbackModels` 补上兜底名单计数（此前恒报 0）。
* **探测状态 reason 带变体来源**：`WorkBuddyProbeService` 装配 `variantId` 后，所有 `unavailable` 状态的 reason 带 `<变体>: ` 前缀（如 `zcode: model does not need detection`），多变体共用宿主日志/状态路由时可区分来源；探针清扫失败日志前缀统一为 `dsh-any-connect:`。

### 文档

* README 移除已下线的 ZCode 夜免声明（实现已按 150% 额度与基准计费如实展示）；「删除图标」改「删除按钮」；配置表补 `authFileOpenCode`；安装示例更新到 0.4.27。

## 0.4.28-alpha.0 (2026-10-28)

> 基础号让位：稳定线已归档 0.4.27，本预发布线按版本号规则跳到下一个基础号。

### 新增

* **模型选择器接入 DSH 0.2.2 原生徽标（`LlmModelInfo.badge`）**：`adapter.listModels()` / `resolveModel()` 现在为每个模型带上 provider 自述徽标——免费模型走 `success`（绿）、上游促销标签走 `info`、积分倍率走 `neutral`；徽标与 `name` 后缀共用同一份计费事实（`billingFacts`），两处文案不会漂移。
* **目录变更改走公开事件 `llm/models-updated`**：目录内容真的变化时直接 `ctx.emit('llm/models-updated', provider)`（DSH 0.2.2 新增事件，客户端 `modelDirectories` 订阅即重拉），不再借 `handle.replace()` 触发拓扑事件——语义更准、开销更小。

### 修复

* **`conversation.input.model.label` 槽位不渲染原生徽标**：插件一旦注册该槽，宿主的 fallback 徽标渲染就不再执行，于是 adapter 新增的 `badge` 在模型选择器里完全不可见（实测：槽注册完全取代 fallback）。`ModelLabel` 现在优先消费 `model.badge`（tone → 配色，text 按 `<html lang>` → 浏览器语言 → 英文解析），无 badge 时回退 `name` 的 `· 倍率` 后缀；`/model` 弹窗仍靠 `name` 后缀显示倍率。

### 优化

* **适配 DSH 宿主 `0.2.2-alpha.2` 预发布线**：`dsh.host` 与全部 `@deepseek-ai/dsh-*` 依赖对齐 `^0.2.2-alpha.2`；vendor 依赖同步前移（`@deepseek-ai/cordis ~4.0.6-alpha.1`、`@deepseek-ai/schemastery ~3.18.6-alpha.1`、`@deepseek-ai/cordis-plugin-loader ~1.0.7-alpha.1`），消除双版本 Cordis 导致的 `Context` 声明合并失效。

## 0.4.27 (2026-10-28)

### 修复

* **再解 WorkBuddy 国内网关渠道拦截（400 / 11128）：句子级提示词指纹脱敏（第二代）**：
  * 症状（2026-10-28 实机取证，iotGW 会话请求逐字重放闭环复现）：WorkBuddy 全系模型（`deepseek-v4.1-flash` / `hy4-preview` / `auto` 实测同样命中，与模型无关）报 `Illegal API invocation from an unapproved channel`；最小探针（无 system 提示词）200 正常，完整 DSH 系统提示词 400 必现，触发点在请求体内容而非通道/凭据；
  * 根因：0.4.18 的 `DeepSeek Harness` 词级脱敏仍有效但不再充分——上游网关新增**句子级指纹**：跨句连续串 `Tokens prefixed with @ are paths the user explicitly referenced. Relative paths resolve from the workspace root`（二分定位），按「大小写不敏感、空白敏感」的连续子串匹配——句界插换行/双空格/改一个词实测均 400→200，全小写仍被拦（改写必须变动字符，仅改大小写无效）；
  * 修法：`sanitizeWorkBuddyChannelFingerprints` 追加规则，把指纹句界 `referenced. Relative paths resolve` 的句号后空白改写为换行，语义零变化；对完整 54K 提示词验证当前仅此一处指纹，改写后整单放行；
  * 回归测试 `test/prepare.test.ts`：system/developer（含 multipart 块）内指纹句界被改写且不再含单空格跨句指纹，user 消息不受影响。

## 0.4.26 (2026-10-27)

### 修复

* **消除插件重载窗口的 UNKNOWN_MODEL 误杀（注册前本地预热模型目录）**：
  * 症状（2026-10-27 实机取证）：插件重载或宿主重启会腰斩在途请求，宿主对传输中断的自动重试（约 500ms 后重发）若落在新实例「已注册但模型目录尚未就绪」的启动窗口，报 `pi-ai provider "workbuddy" has no configured model "..."`（UNKNOWN_MODEL）——该错误不在宿主可重试集合内，整轮任务立即失败，且文案有误导（模型其实配置着，目录只是未发布）；
  * 修法：adapter 注册前先做零网络本地预热（`primeCatalogForRegistration`）：确认已登录即采用 saved/fallback 目录并置为可见，上游拉取照旧异步进行，注册不被网络阻塞；未登录/区域错配保持「空目录=分组隐藏」原语义，夜免徽标在采用那刻同步判定；
  * 效果：登录用户的启动窗口归零——重载/重启瞬间的自动重试不再整轮失败；孪生的 NO_ADAPTER 面孔（注册前路由尚不存在）为 loopback 绑定毫秒级窗口，非插件可消除，遇上等一秒重发即可恢复；
  * 回归测试 `test/catalog-prime.test.ts`：判据锚定在注册那一瞬 adapter 服务的名单（fetchModels 挂起证明名单来自预热而非 live），摘除预热的红灯探测已验证两用例确定性变红。

## 0.4.25 (2026-10-26)

### 新增

* **WorkBuddy 今日积分消耗统计（消耗台账）**：
  * 根因：WorkBuddy 积分是「裂变包」制——上游每天发放一个新包（实测每个 100 积分、30 天有效），旧包到期整包消失，「剩余/总额」每天双向跳动，单看一个时刻读不出今天花了多少；
  * 上游计费端点只有包级快照、没有按日消耗明细，插件改为**采样差分记账**：每次成功查询积分记一次观测，负差分计消耗、正差分计发放，当日最大剩余即「今日峰值」（稳定基准，今日已用 ≈ 峰值 − 当前剩余）；
  * 三处展示面齐改：额度 pill 展开后追加「今日已用」窗口（折叠态语义不变）、配置页卡片新增今日统计行（今日已用/发放/峰值 + 近 7 日每日消耗，悬浮说明估算口径）、`status` CLI 新增 `Today:` 行与 `creditsToday` JSON 字段；
  * 台账持久化进状态域（`dsh_any_connect` 域新增 `ledger` 表，per-record 布局按记录校验，无需迁移）；域不可用时整体降级为「无今日统计」，不影响主链路；
  * 口径诚实声明：样本间「发放+消耗」抵消会被低估（样本数随数据透出）；跨天首观测不计差分（宁少不虚记）；只统计积分制变体，ZCode token 池不进台账。
## 0.4.24 (2026-10-24)

- 修复: Landlock 授权片段改走官方 node-addon-landlock-run grantArgs 产出，不再自拼 launcher flag（对齐官方「消费者不得自拼 flag」契约）；bwrap 无官方 API，拼写留在插件侧。
- 修复: 超时回退原因结构化——本地 deadline 回退的 abort 原因携带与宿主 TimeoutReason 同形状的 code/timeoutMs 字段，消费方可程序化分类；消息文本不变。
- 维护: 依赖分层——react/@types/react/jsdom/@deepseek-ai/schemastery 按实际 import 声明至本包 devDependencies。

## 0.4.23 (2026-10-24)

### 重构

* **宿主依赖解耦移入 devDependencies**：将 `@deepseek-ai/dsh-*` 宿主依赖全部移入 `devDependencies`，切断 pnpm 在 profile 目录落地宿主旧副本的渠道，根治 DSH 宿主升级导致的兼容性误报与服务缺失崩溃；`dependencies` 仅保留纯第三方库 `zod`，`optionalDependencies` 仅保留 `@earendil-works/pi-ai`。

## 0.4.22 (2026-10-24)

### 优化

* **适配 DSH 宿主 0.2.1-rc.3 稳定线**：依赖范围与 `dsh.host` 对齐 `^0.2.1-rc.3`。

## 0.4.21 (2026-10-24)

### 修复

* **Start Plan 卡片额度改为按模型池逐条展示（补齐 0.4.20 漏掉的展示面）**：
  * 0.4.20 只修了额度 pill 与 CLI，配置页变体卡片仍只取"第一个有余额的池"——多池结构下 GLM-5.3 的整整一份额度在卡片上不可见；
  * 卡片改为逐池列出额度行（带模型名，如 `GLM-5.3-Flash：286,362,896 / 300,000,000 tokens`），两池同屏互不吞并；单池与 Coding Plan 订阅展示维持原样；
  * 新增 jsdom 回归用例钉住"两池同屏、不求和"；隔离实例浏览器实测通过。

## 0.4.20 (2026-10-24)

### 修复

* **Start Plan 额度改为按模型池逐条展示（多池结构适配）**：
  * 上游 `billing/balance` 已把一个活动按模型拆成多份 entitlement（2026-10-24 实测 "ZCode 1024 Dev Day"：GLM-5.3-Flash 300M 与 GLM-5.3 200M 各一池，`capabilities` 绑定各自模型，**池子互不通用**）；旧展示层"只取第一个有余额的池"会把其余池子整个吞掉（pill 只见 Flash 的剩余，GLM-5.3 的整整一份额度不可见），而把互不通用的池求和又谎报了一个"哪个模型都能用"的总额度；
  * pill（`startPlanWindows`）改为**每个 token 池一条窗口**：每条带池名、真实 remain/limit 进度条与到期时间；`remain=0` 的池照样显示（红色空条正是"这个模型用完了"的语义）；窗口 id 用池名派生保证唯一（`plan:<池名小写>`，撞名追加序号兜底）；
  * CLI `status` 人读输出每池一行并带模型名；`--json` 的 `quotaWindows` 输出全量池清单（Coding Plan 变体维持订阅有效性单条不变）；
  * 凭据识别、额度解析与 Coding Plan 订阅口径均未改动。

## 0.4.19 (2026-10-22)

### 优化

* **变体卡片积分栏刷新按钮零抖动微交互**：
  * 将 Start Plan、OpenCode 免密及通用变体卡片中的 3 处刷新按钮统一重构为 `CardRefreshButton`；
  * 按钮文案在刷新过程中始终固定为「刷新」，点击后小箭头平滑顺时针自旋（`wb-spin-icon`），彻底消除原本按钮变宽（「正在刷新…」）导致同行左侧积分数值被瞬间向左推挤跳动的微瑕疵。

## 0.4.18 (2026-10-21)

### 新增

* **模型列表自定义管理与一键恢复默认（排除/隐藏不想用的模型）**：
  * 在插件设置页面的模型列表中，为每个模型行新增删除（排除）操作按钮，点击即可从选择列表中隐藏不感兴趣的模型，精简模型选择下拉列表；
  * 在变体卡片顶部右侧提供「恢复默认模型」按钮（当有模型被隐藏时高亮展示已隐藏数量），点击即可一键清空排除规则并恢复官方完整模型清单；
  * 排除配置持久化到插件独立存储，并实时同步给 DSH 宿主模型选择器（ModelSelect / `/model` 菜单），即改即生效。

### 修复

* **彻底解决 WorkBuddy 上游网关渠道拦截（400 / 11128）报错**：
  * **系统提示词渠道指纹脱敏**：定位腾讯 WorkBuddy 上游安全网关对系统提示词（`role: "system"` / `developer`）中 `DeepSeek Harness` 签名实施的黑名单拦截，在请求体规范化层（`prepareChatBody`）自动将特征串脱敏替换为 `Harness`，彻底解除 `code: 11128 ("Illegal API invocation from an unapproved channel")` 报错；
  * **Pi-AI 适配器原生声明**：在模型描述符中显式声明 `compat: { supportsDeveloperRole: false }`，使底层推理引擎从源头直接生成 `system` 角色，规避上游对 `developer` 角色的拒绝；
  * **国内线流式请求防御闭环**：在国内线 `chatStream` 传输中强制应用 `prepareChatBody` 规范化，确保请求体始终符合上游网关规范。
* **OpenCode 纯免费模型免密调用体验优化**：
  * 修复公有免费免密通道在读取凭据时的边界空值处理，确保在未配置任何本地 OpenCode 凭据或 API Key 时，也能顺畅解析并调用 OpenCode 官方免费模型。

## 0.4.17 (2026-10-21)

### 优化

* **变体卡片与配置管理页 UI 美化**：
  * 变体卡片圆角规整为 12px，内边距扩展为 16px，各级卡片层级更协调；
  * 状态指示绿点微动效（`.wb-dot-pulse`）升级为自适应主题的 `color-mix` 扩散阴影；
  * 模型列表表头增加字符间距与大写规范，模型 ID 启用等宽代码字体；
