---
name: dsh-plugin-release
description: 发布 DSH 插件的隔离实例实测与操作坑（仅 DSH）：独立 DSH_HOME、目标宿主版本、插件本地安装、启动日志与端口核验。分支、版本、兼容声明与 tag 规则先读 RELEASING.md。触发：准备发版、验证插件产物、起 DSH 测试实例、排查测试实例起不来。
---

# DSH 插件发布实测

分支模型、版本号、兼容声明、PR 与 tag 纪律以仓库根 `RELEASING.md` 为唯一权威；全局规则见 `git-workflow` 与 `github-ci-flow`。本 skill 只记录发布前隔离实例验证及容易误判的操作坑。

## 动手前

- 先跑 `bun run dsh-status`，按 `RELEASING.md` 确认待命 / 活跃 / 收敛期与目标分支；在本次工作区执行 `bun install` 与 `bun run test:ci`。
- 任何分支都走工作分支 + PR，不直接 push；`market` 分支由发布流水线生成，禁止手改。tag 只落在已合并的提交上，逐个推送并确认触发。
- 隔离实例验证通过即满足常规迭代的发版验证门槛，可按当次任务授权继续 PR、合并、打 tag；若验证后改动影响包产物，必须重新构建并重测。

## 隔离实例验证（发布前必做）

1. 用 `mktemp -d` 新建空 `DSH_HOME`，不要复用旧目录。旧 `cordis.patch.yml` 或凭据残留会让宿主不打印 URL 且页面 401。
2. 所有宿主 CLI 调用（含 `--help`）都带 `DSH_HOME=<验证目录>`，否则会读写真实 `~/.dsh`：
   ```bash
   DSH_HOME=$H dsh plugin --profile web add <worktree>/packages/<pkg>
   ```
3. 先 `dsh --version` 核对宿主版本；需临时切换版本时在 `.workwork/dsh-host/` 安装目标 `@deepseek-ai/dsh`，执行 `bun pm trust @deepseek-ai/dsh-subprocess-local koffi`（bun 默认拦截 postinstall）。镜像缺新子包时只对单条安装临时覆盖 `npm_config_registry=https://registry.npmjs.org`。
4. 启动并同时确认端口监听与日志中的 token URL：
   ```bash
   DSH_HOME=$H node <dsh>/lib/bin.js --profile web --port <空闲端口> --no-open
   ```
   端口被占会静默退出；`dsh web:` URL 行必须出现。无 token 访问 `/` 返回 401 属正常，用日志里的 token URL 进入。
5. 在浏览器检查本次改动的核心链路、插件卡片/设置行/模型列表与控制台零异常；同时跑 `bun run gate` 干跑核对发布包筛选。结束后关闭本次启动的进程并删除临时 `DSH_HOME`。

## 环境边界

- 每个工作区独立安装、独立构建 `lib/` / `client.cjs` / `node_modules`，不使用主检出产物。
- 沙盒报 `EPERM` 时按 `sandbox-adaptation` 把实际写目录加入当前 harness 放行配置，不重定向 `HOME`、`TMPDIR` 或缓存变量。
- 完整版本号、CHANGELOG、兼容声明与多包 tag 顺序按 `RELEASING.md`；全局 tag 纪律按 `git-workflow`。
