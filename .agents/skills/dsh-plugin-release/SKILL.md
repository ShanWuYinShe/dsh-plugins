---
name: dsh-plugin-release
description: DSH 插件双分支发布体系。触发：发版、升版本号、写 CHANGELOG、开 PR 合入 main 或 alpha、逐个推 tag 发版、合 alpha 回 main、查发布门禁规则时加载。分支与版本号权威约定见 RELEASING.md。
---

# 插件发布：分支、纪律与版本

动手前先读 RELEASING.md（分支 / 版本号 / 发布流程的唯一权威约定）。

## 分支模型

- `main` = dsh 稳定线适配（发正式 Release），工作树必须始终处于可直接发布
  状态（停在被搁置的最后一版，需要时能立刻放紧急热修）；`alpha` = dsh 进行
  中的 alpha 预发布线（`-alpha.N`，进入 rc 阶段换 `-rc.N`，Release 的
  prerelease 标记由版本后缀自动决定）。**alpha 是按需创建、用完即弃的适配线**，每轮生命周期固定四步：**DSH 出新 alpha 线时从最新
  main 分叉创建 → 迭代若干提交 → 压缩成单个提交合回 main 并发布 → 远程与本地彻底删除
  alpha**。待命期仓库不创建也不维护 alpha 分支。起点永远是当下的 main，因此 alpha 恒为
  main 的后代（基线自动继承稳定线成果，不靠人工搬运）；收敛时以 PR 合回 main
  （`gh pr merge --rebase`，保持线性历史），本地用 `git fetch --prune && git pull --ff-only` 同步。详见 RELEASING.md「双线生命周期」。
- **功能收敛原则（alpha 只进不出）**：活跃 alpha 线期间，功能开发与修复一律
  落在 alpha，**不往 main 搬**——两分支此时有功能差异是预期的，不是漂移。只有
  dsh 该线发完最新 rc（**rc 即 dsh 的正式版**，dsh 从不发无后缀纯 X.Y.Z）之后，
  才把 alpha 的改动一次性合回 main（详见 RELEASING.md「功能收敛原则」与「双线
  生命周期」）。
- **main 搁置**：只要 dsh 有进行中的 alpha 线，**一切改动都落在 alpha**——源码、
  文档、`scripts/`、workflows、根配置一律不往 main 搬，main 停在原地不开发不
  发布。唯一例外是稳定线紧急热修（需明确指示，且修完必须把改动带回 alpha）；main 的 `publish.yml` 走
  GitHub Release 流水：热修开 PR 合入 main → CI 全绿 → 打 tag，由该流水产出 Release。
  收敛时随整条线一次搬过去，详见 RELEASING.md「跨分支同步」。
- **待命期原则（目标分支 main，不创建/维护 alpha）**：上一条线终结、DSH
  尚无更高基础号的新 alpha 线时（`bun run dsh-status` 报告「进行中预发布线: 无」），
  **无需创建 `alpha` 分支，也不用更新 `alpha` 分支**；仓库保持单主干 `main` 运转。
  **此时日常功能演进与 bug 修复以 `main` 为目标分支，仍走工作分支 + PR 合入，不在主检出直接提交；使用纯 semver 版本号（如 `0.4.1`），
  发布正式 Release**。直到 DSH 发布更高基础号的新 alpha 线时，才从最新 `main` 创建 `alpha` 分支。
- 依赖 range、`bun.lock` 只在所属分支重建，不跨分支搬运。

## 发布纪律（重要）

**任何插件更新（功能、修复、依赖调整一律适用）：必须先在本地的隔离测试
环境中全部测试通过，才能更新版本号、提交、推工作分支开 PR——PR / 分支推送只跑测试，打 tag
发版永远排在验证之后，顺序不可颠倒，无例外。**
版本号是发布动作的一部分，不是开发动作——功能有问题就修功能，绝不靠
"再发一版"解决。一次功能开发的完整顺序：

0. **核对宿主阶段与目标分支（动手第一步）**：必须先跑 `bun run dsh-status`。
   - 若为**待命期**（进行中预发布线为“无”）：**无需创建或更新 `alpha` 分支**，目标分支直接为 **`main`**，版本号使用**纯 semver 正式版**（如 `0.4.1`），发正式 Release；
   - 若为**活跃期**（存在进行中的新 alpha 线）：若尚未创建 `alpha` 分支，先从最新 `main` 建 `alpha` 工作树（`git worktree add -b alpha <worktree 目录> main`，主检出常驻 `main`），进入后 `bun install` 并跑 `bun run adapt <新线版本>`；目标分支（PR 的 base）为 **`alpha`**，版本号带 **`-alpha.N` / `-rc.N`**，发 prerelease Release；`main` 搁置。
   **所有分支（含 `main` / `alpha`）一律不接受直接 push 代码**：从目标分支拉工作分支（worktree 隔离）开发，推远程后开 PR（base = 目标分支），CI 全绿后 `gh pr merge --rebase --delete-branch`，tag 只落在已合并的提交上。
1. 在**工作分支**开发（基于目标分支）+ `bun run test:ci`（build + typecheck + test）全绿；
2. 启动隔离测试实例真实验证（不占用用户的 `~/.dsh`）：

   ```bash
   DSH_HOME=/tmp/dsh-verify/home node <dsh>/lib/bin.js --profile web --port 3181 --no-open
   # 浏览器打开（alpha 线宿主要用启动日志里带 token 的 URL），检查：
   # 页面渲染、插件卡片/设置行、模型列表，控制台零报错
   ```

   宿主版本必须与本次适配目标一致（先 `dsh --version` 核对——全局 `dsh` 常落后于最新 rc）。
   不一致时在 `.workwork/dsh-host/` 临时装目标版本：

   ```bash
   cd .workwork/dsh-host   # 一次性 init：echo '{"name":"dsh-verify-host","private":true}' > package.json
   bun add @deepseek-ai/dsh@<目标版本> && bun pm trust @deepseek-ai/dsh-subprocess-local koffi
   # ↑ bun 默认拦截 postinstall，不 trust 这两个包宿主起不来/子进程 spawn helper 缺失
   DSH_HOME=/tmp/dsh-verify/home node node_modules/@deepseek-ai/dsh/lib/bin.js --profile web --port 3181 --no-open
   ```
   （根路径探测返回 401 属正常——服务在跑、只是要 token。）

   **隔离 home 必须是全新目录，宿主启动后必须核对 URL 行**：

   - 复用旧验证 home 会混入用户全局配置的残留（`cordis.patch.yml` 的
     agent-default-model/welcomeNotice patch、旧 `.credentials.yaml` 等），
     表象是**宿主正常监听、插件心跳也在写，但 `dsh web:` URL 行永远不打印、
     页面 401**——极像插件把宿主搞挂。重建全新 home 后同样操作一切正常。
     判定法：验证 home 必须是 `mktemp -d` 新建目录；出现 `cordis.patch.yml` / 旧 `.credentials.yaml` 等用户全局残留即视为污染，整目录删掉重建。
   - 宿主**端口被占（EADDRINUSE）时静默退出、无任何输出**——起宿主后必须
     同时确认 `lsof -iTCP:<port> -sTCP:LISTEN` 有监听**且**日志/终端里出现了
     `dsh web: http://…token=` 行，二者齐备才算启动成功。
   - 启动日志里 URL 的 `token=` 每次启动随机变化，重启后旧 token 一律失效；
     后台起宿主用双重 fork（`( nohup … >log 2>&1 & )`）——普通 `… &` 会让
     bash 等待整棵进程树直到超时。
   - **任何宿主 CLI 调用都必须带 `DSH_HOME=<验证 home>`，`--help` 也不例外**：不带时
     CLI 落到用户真实 `~/.dsh`——`dsh web --help` 会按真实 profile 装载并尝试改写
     `~/.dsh/profiles/web/cordis.yml`（受限沙盒下 EPERM 拦住；无沙盒时会真的写），
     还会把真实 profile 里旧插件的 `incompatible with dsh … / skipping profile bundle`
     日志混进输出。装插件同样带 `DSH_HOME`：
     `DSH_HOME=<验证 home> node <host>/lib/bin.js plugin --profile web add <本地路径>`
     （profile 首次使用自动初始化，可在起宿主前装好）。

   **沙盒下 bun 装包**：`~/.bun/install/cache` 按当前 harness 的沙盒目录放行配置处理（DSH 的放行清单见 `sandbox-adaptation`），
   `bun install` 无需任何重定向。未配放行的环境会报 `error: bun is unable to write
   files to tempdir: EPERM`——报错有误导，真因是默认缓存目录不可写（重定向 `TMPDIR` 无效），
   解法是给它一个工作区内的缓存目录：

   ```bash
   BUN_INSTALL_CACHE_DIR=<repo>/.workwork/bun-cache bun install
   ```

   **新 alpha 线刚发布时 npmmirror 会同步滞后**：
   在 `.workwork/dsh-host` 装目标宿主时 `bun add` 可能报个别子包 404，漏的恰是
   宿主刚新增/刚发版的子包（本机 npm/bun 默认走 npmmirror，镜像同步滞后）。解法是单次
   安装显式覆盖官方源（env 前缀即可，不落任何配置）：

   ```bash
   npm_config_registry=https://registry.npmjs.org bun add @deepseek-ai/dsh@<目标版本>
   ```

   `bun pm trust` 同样要带 `BUN_INSTALL_CACHE_DIR` 重定向（漏了报同款
   `unable to write files to tempdir: EPERM`——trust 也要写缓存/临时目录）。

   **适配 rc 时务必检查传递依赖的版本漂移**：`adapt-dsh` 只改 `@deepseek-ai/dsh-*`
   的 range，**不会动第三方依赖**。若宿主新增/升级了某个被插件直接依赖的库
   （如 `@earendil-works/pi-ai`），会出现两版并存、同名类型互不兼容，`typecheck`
   报一大段 `TS2322 ... is not assignable to ...`（报错里能看到两个版本号路径）。
   解法：把插件的 range 提到宿主依赖的同一版本，`bun install` 后确认
   `node_modules/.bun` 下只剩一份（pi-ai 就是典型受害者）。

   插件用本地路径安装（`dsh plugin --profile web add /abs/path/to/packages/<pkg>`，
   符号链接即装；`--profile` 以各包 README 的用户口径为准），**验证的是工作树
   产物，与 GitHub Release 分发的 tarball 同源**；
3. 验证通过后才：bump `package.json` 版本 + 写 CHANGELOG → 提交。验证之后
   若有任何影响包产物的改动（src / client / 依赖 / 构建），必须用最终代码
   重新 build 并重走第 2 步——**送验产物必须与待发布产物一致**（版本号
   bump 本身不算产物改动，bump 后的产物 version 可用 heartbeat/
   `doctor` 核对）；
4. **推送前逐提交复核**：`git log --oneline origin/<分支>..HEAD` 与
   `git diff origin/<分支>..HEAD` 对照——提交信息声称的每项变更都要在
   diff 里找到，diff 里每处行为变更都要有 CHANGELOG 与版本号对应；
   对不上就不要推。另跑一遍 `bun run gate` 干跑确认。然后推**工作分支**
   并开 PR（base = 目标分支；PR / 分支推送只跑测试，不发布），CI 全绿后
   `gh pr merge --rebase --delete-branch` 合入目标分支。
5. **PR 已合并后才打 tag，且一次只推一个 tag**：`git fetch --prune && git pull --ff-only`
   同步目标分支，确认发版提交已由 PR 合入。然后
   `git tag -a <目录>-v<版本> -m "<包名> v<版本>"`，**逐个**执行
   `git push origin <目录>-v<版本>`——推一个、确认它触发了流水并跑完、再推
   下一个。tag 推出去即发版——CI（`.github/workflows/publish.yml`）对该 tag
   执行：测试 → 门禁校验（tag 形态、annotated、tag 与 package.json 版本
   一致、版本不落后已归档）→ 建 GitHub Release。**tag 由你明确打出，CI 绝不
   创建 tag**。发版后核对 Release 资产 tarball 与 `engines.dsh` 兼容声明
   符合预期（解包 `tar -xOf <tgz> package/package.json` 读 `engines.dsh`——
   有破坏性变更的适配是**精确构建基线**，无破坏性变更的适配是
   `>=<下界> <下一线>-0` **同线兼容范围**；其他形态一律视为发布门禁漏拦）。

   必须逐个推、且推完确认再推下一个，原因两条（**都不报错，只会静默失败**）：
   **单次推超过 3 个 tag 时 GitHub 不产生任何 `push` 事件**（CI 完全不触发）；
   本仓库 `publish.yml` 的仓库级并发组 `group: publish` 只允许「1 个 running + 1 个 pending」，
   **新排队的 run 会取消前一个 pending 的 run**（中间流水被顶成 cancelled，Release 永远不建）。
   机制权威见全局 `git-workflow`「打 tag 与推送纪律」，本仓库命名与操作口径见下节。

   多包同发时顺序固定为：**先推工作分支 → 开 PR → CI 全绿后合并入目标分支**
   （分支 / PR 推送只跑测试）→ **再逐个 tag 推送并逐条确认**。
6. **验证通过即推发（常设约定：实例验证即发版授权）**：改动在**独立 dsh 测试
   实例**（独立 `DSH_HOME`、link 装待发产物、真实宿主版本与适配目标一致）中
   完成端到端验证且无问题后，**自动继续推工作分支 → 开 PR → CI 全绿后合并 → 打 tag 发版**，无需每次再向
   用户确认——第 2 步的实例验证本身就是发版授权。要点：
   - 「实例验证」的标准：真实宿主跑起来、覆盖本次改动的核心链路（如设置页
     读写、卡片读回、迁移）、控制台与宿主日志零异常。`test:ci` 全绿只是前置，
     **不算**实例验证——产物级行为（minify/打包）只有实例能暴露（例：build.mjs 缩进污染只在打包产物中暴露）。
   - 待发产物必须与验证产物同源（第 3 步已约定），验证通过后不再改任何影响
     产物的代码；若改了，重走第 2 步再发。
   - 范围边界：本条覆盖本 skill 定义的常规迭代发版（含多包各自 bump 逐个
     tag）；跨线收敛合 `main`、以及积压多包的批量清账式发版，仍按当次用户
     指示定范围。

反例见
RELEASING.md「日常发布流程」——工作未完成期间代码可以本地 commit（worktree
隔离），分支推送只跑测试；**不要打 tag**——推 tag 即发版。

## Tag 操作

- 包发布 tag 使用 `<目录>-v<版本>`，版本必须与对应 `packages/<目录>/package.json` 完全一致；宿主适配归档 tag 使用 `dsh-v<基线>`，只打在已合并的 `main` 提交上。
- 发布 tag 必须是 annotated；能启用 SSH 签名时可保留 GitHub Verified，但密钥只留在本机配置，不进仓库。
- PR 合并并同步目标分支后再打 tag。显式指定发布提交，不写“失败后打到 HEAD”的兜底：

  ```bash
  bun run gate
  git tag -a <tag> -m "<包名> v<版本>" <发布提交>
  git rev-parse <tag>^{commit}
  git rev-parse <发布提交>
  git push origin <tag>
  RUN=$(gh run list --workflow=publish.yml --branch <tag> --limit 1 \
    --json databaseId,event --jq 'map(select(.event=="push")) | .[0].databaseId // empty')
  test -n "$RUN" || { echo "$tag 未触发 publish"; exit 1; }
  gh run watch "$RUN" --exit-status
  ```

  两次 `rev-parse` 必须相同；流水成功后再处理下一个 tag。单次推送超过 3 个 tag 以及本仓库并发组会静默丢触发，原因见全局 `git-workflow`。
- 尚未推送的错 tag 可本地删除重打。已推送但尚无同名 Release 时，可确认后逐个删除本地与远程 tag，再原样重打；已建 Release 的 tag 永不移动或删除，只能升版本发新 tag。
- 已发布版本号不可复用，已推 tag 不可 force 更新；存量轻量 tag 只读，不改写、不补签名。

## 版本与推送约定

- 版本号只在本地手工改（各包 `package.json` 的 `version`），CI 绝不改写。
  升完版本重跑一次 `bun install` 同步 `bun.lock` 里 workspace 包的 `version` 字段
  （lockfile 记录本地包版本；漏跑会让提交里的 lockfile 与 `package.json` 不一致）。
  升版本必须同时补该包 `CHANGELOG.md` 的 `## <版本> (YYYY-MM-DD)` 小节
  （GitHub Release 说明自动取自这里）：**CHANGELOG 只保留当前适配线的条目**（更早历史以 GitHub Releases 为准），
  适配小节把 `engines.dsh`（兼容声明：精确构建基线或同线兼容范围
  `>=<下界> <下一线>-0`，取值以 `bun run dsh-status` 的基线为准）与依赖 range（`^版本`）分开表述。
- 合入 `main` / `alpha` 的 PR 与工作分支推送只跑测试（test.yml），永远不发布；发版只由 tag 推送触发
  （GitHub Release tarball 分发，不经过 npm）。**tag 由你明确打出，CI 绝不创建 tag**——没推 tag 就没有任何 Release。
  命名、annotated、逐个推送与逐条确认见下节「Tag 操作」。
  门禁规则（打 tag 发版时强制执行）：版本号**严格低于**已归档版本会直接红；「改了代码没升版本号」
  不是 CI 红灯——那种推送只跑测试，想发版就升版本打新 tag。版本与已归档 tag 相同则幂等跳过。
  任何情况下不满足发布条件的包不会出现在 Release 资产里。
- **待命期版本形态约束**：待命期发版必须为纯 semver 正式版，严禁发布 `-alpha.N` 预发布版本。发布门禁会校验 `engines.dsh` 与版本形态的一致性：发布包的 `engines.dsh` 必须是精确构建基线或覆盖基线的同线兼容范围（私有根必须精确等于基线），且带 `-alpha` 后缀的包其**构建基线**必须落在进行中的 alpha/beta 宿主线上，否则门禁直接拒绝。
