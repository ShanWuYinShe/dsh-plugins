# 发布与分支管理（RELEASING）

本仓库是「一套插件 × 两条 DSH 宿主线」的 monorepo。本文是分支、版本号、
发布流程的唯一权威约定，README 只留速查；两者冲突时以本文为准。

## 分支模型

| 分支 | 适配的 DSH 线 | 跟随的宿主版本 | 版本号形态 | Release 形态 |
|---|---|---|---|---|
| `main` | DSH 稳定线 | **dsh 已发布版本中最新的一版 rc**（没有正式版期间，rc 即正式版；当前值以 `bun run dsh-status` 为准） | 纯 semver（如 `0.10.3`） | 正式 Release |
| `alpha`（按需创建） | DSH 进行中的 alpha 线 | 基础号高于上述 rc 的最新 `-alpha`（**无新线时不创建/不维护 alpha 分支**） | `-alpha.N` 后缀（进入 rc 阶段换 `-rc.N`，如 `0.10.4-alpha.0`） | prerelease Release |

**按需分叉与单主干待命**：DSH 快速迭代期间，稳定线与 alpha 预发布
线可能同时存在。但**当 DSH 没有新预发布线时，仓库保持单主干 `main` 运行，无需创建
或维护 `alpha` 分支**。不变式只有一条：**main 的工作
树必须始终处于「可直接发布」状态**（版本号与依赖线 = 稳定线目标的下一个
候选），任何时刻都能直接热修稳定线。分支跟随的是 **DSH 宿主线**，不是「开发/
测试」阶段；用户装到哪个版本完全由版本号后缀决定（见 Release 形态规则），与改动
发生在哪个分支无关。

### 宿主跟随规则

DSH 的发布习惯：每条版本线都是 `<基础号>-alpha.N` 迭代若干版 → 进入 rc
（即稳定候选，也就是该线的正式版）→ **该基础号就此终结**——出了正式版就不
会有同基础号的 alpha——下一条线从一个更高基础号的 `<新基础号>-alpha.0`
重新开始（如 `0.1.2` 终结后是 `0.1.3-alpha.0`）。

> **宿主侧没有「正式版」这个独立产物：最新的一版 rc 就是该线的正式版。**
> dsh **从不发布无后缀的纯 `X.Y.Z`**（历数 npm 上的已发布版本，全部带
> `-alpha.N` / `-rc.N`，无一例纯 `X.Y.Z`；`npm view @deepseek-ai/dsh versions`
> 可随时复核），例如 `0.1.5-rc.*` 之后直接进 `0.1.6-alpha.1`。
> 因此不要等「dsh 0.1.6 正式版」这种不存在的版本；判断当前线是否终结、main
> 该跟哪一版，一律看**已发布版本里最新的 rc**。

归属判据是**版本号语义，不是任何 dist-tag**：dist-tag 会滞后或错位——同一条
rc 迭代多版时可能只有首版拿到 `latest`（2026-09-15 曾实测 `latest` 指
`0.1.5-rc.1`，而更新的 `0.1.5-rc.2` 挂在 `next`），`alpha` tag 则在线进入 rc
后就不再更新。拿 dist-tag 当目标会把已经跟到最新 rc 的 main 误报成「超前」
（2026-09-15 即因此误报过 `0.1.5-rc.2`）。脚本 `dsh-follow-status.mjs` 因此只读
npm 的**版本列表**：稳定线目标 = 非进行中预发布的最高版（rc 即正式版；将来若
真发无后缀正式版，它天然高于同基础号 rc，会自动成为目标）。

- **main 跟「最新 rc」（稳定线本身）**。
- **alpha 跟「基础号高于该 rc 的进行中 `-alpha` 线」**。这样的线存在
  时，从最新 main 分叉创建 alpha 分支跟进；**不存在时不用创建 alpha 分支，
  也不用更新 alpha 分支**——仓库保持单分支 main 运转，日常功能演进与修复
  一律以 PR 合入 main 的方式推进，等 dsh 出更高基础号的新 alpha 线再建分支 `adapt` 跟进。

配套不变式：

- **待命期无需 alpha 分支**：没有进行中预发布线时，仓库仅有 main 分支。此状态下不维护 alpha，日常开发以 PR 合入 main 并发纯 semver 正式版；直到 dsh 发布新 alpha 线，才从最新 main 创建 alpha 分支并 bump 成 `-alpha.N` 推出。
- **不再维护「上一条线的 alpha 锚点」**：旧流程会让 alpha 维持
  `^0.1.2-alpha.5` 这类锚点，靠同基础号的 prerelease range 向上覆盖稳定线。
  现改为分支直接由 main 重建，基线天然等于稳定线目标，无需靠 semver 技巧
  覆盖，也不会出现两分支基线不同的中间态。

核对手段：`bun run dsh-status`（本地随时跑，输出稳定线、进行中线与两分支
基线的对照）；CI 的 `dsh-follow.yml` 每日定时核对（push 仅在核对脚本自身
变更时触发），不一致发
warning（刻意非阻塞——提醒，不是门禁）。

发布侧的强校验由 `node scripts/dsh-baseline.mjs`（发布门禁步骤
「Verify dsh baseline」）执行：所有 dsh-* 依赖必须是 `^<构建基线>` 形态；
根 `package.json` 的 `engines.dsh` 必须精确等于构建基线；发布包的
`engines.dsh` 必须是精确构建基线或覆盖基线的同线兼容范围（形态
`>=<下界> <下一线>-0`）——判据与理由见「兼容声明与 engines.dsh」一节；任一不满足即
exit 1 阻断发布。旧字段 `dsh.host` 已废弃，残留同样会被该脚本拦下。
本地干跑直接执行该脚本即可（无网络、无 git 依赖，纯 manifest 校验）。

依赖漏洞审计由 `bun run audit`（发布门禁步骤「Audit dependencies」）
执行：读根 node_modules 的实际安装版本批量查 OSV.dev 公共 API，命中
已知漏洞 exit 1 阻断发布；网络不可达 exit 2 同样阻断（发布时网络异常
应排查或重试，不带病发版）。零外部依赖，可随时本地跑。

### dsh 适配归档 tag（main 专属）

main 分支的每次 dsh 稳定版适配都归档为一个 git tag，**由用户手工打，CI
绝不自动创建**（推送这类 tag 只跑测试，不触发任何发布）：

- **命名**：`dsh-v<dsh 版本>`（如 `dsh-v0.1.2-rc.1`），与包发布归档 tag
  （`<目录>-v<版本>`）同一模式、互不冲突——`dsh` 不是任何包的目录名。
- **时机**：跟进新稳定版、验证通过后手工打在对应提交上：
  `git tag -a dsh-v<基线> -m "dsh v<基线> 适配归档"` 然后单独
  `git push origin dsh-v<基线>`（基线值取
  `bun run dsh-status` 的输出）。dsh 基线没变的日常开发不打；alpha 分支
  **不打**：它永远追随 dsh 最新的 alpha 线，没有按宿主版本回退的管理需求。
  **推送同样受「一次最多 3 个 tag」限制**（见下方「tag 推送纪律」）：这类归档
  常与包发布 tag 在同一批出现，凑够 4 个一起推会全部静默漏发，务必逐个推。
- **用途**：「该提交 = 对 dsh 此稳定版的已验证适配」。回退场景（如某次
  适配引入问题、或需要为旧版 dsh 维护热修）从对应 tag 拉：

  ```bash
  git checkout dsh-v0.1.2-rc.1          # 查看某次适配的代码状态
  git worktree add -b hotfix/dsh-0.1.2 .agents/worktrees/hotfix/dsh-0.1.2 dsh-v0.1.2-rc.1   # 以它为基线热修
  ```

  回退后重新发布需要按「版本号规则」把包版本跳到高于已归档版本（tag
  归档的旧版本号不可复用）。
- **历史说明**：tag 体系自 2026-09-05 起；更早的适配（`0.1.1-rc.2` 等）
  的提交点被历史回退与补丁打断，不做回填——需要时以提交信息定位。

### 功能收敛原则（alpha 只进不出）

**活跃 alpha 线期间，改动只落在 alpha，不回移 main。** alpha 是开发前沿：功能
开发、bug 修复、宿主适配、**文档与基础设施改动全部先在 alpha 落地**并发布为
prerelease Release；此时两分支**存在差异是预期状态**，不是需要立即抹平的漂移。
只要 dsh 开了 alpha 版本（有进行中的 alpha 线），**main 就整体搁置**——不
cherry-pick、不同步、不发布，直到该线发出最新 rc（即正式版）时，才把 alpha
累积的全部改动一次性合回 main（见「双线生命周期」第 4 步），并同步适配该正式版。

> 这条规则对**一切文件**生效，包括根文档（`AGENTS.md` / `RELEASING.md` /
> `README.md`）、`scripts/` 与 `.github/workflows/` 等通常被视为「基础设施」
> 的文件：alpha 期间它们也只在 alpha 上更新，不往 main 搬。理由是搁置期
> main 不发布、不开发，提前同步只会制造两处需要维护的副本；等收敛一次带过去
> 更省事、也不会出现「同一规则两个分支表述不同」的漂移。

允许的唯一例外：

- **稳定线紧急热修**：只在 dsh 稳定线用户遇到严重问题、且经明确指示时才动
  main——在该分支修复、打 tag 发 `latest`，随后把这处修复**带回 alpha**（避免收敛时
  被 alpha 的旧代码覆盖）。非紧急问题一律等 alpha 收敛，不在搁置期开热修。

这样规定的理由是**回移往往根本无处生效**：alpha 上的功能常依赖宿主新增能力，
在稳定线宿主上不成立。2026-09-15 的 session-archive 修复即为此例——它修的是
DSH 0.1.6-alpha 新增的原生「设置 → 已归档会话」页（0.1.5 稳定线既无该页面、
也无 `unarchive` 相关代码），强行回移 main 只会凭空多出一个用户拿不到的版本，
并让 main 的「可直接发布」状态掺入无法在稳定线验证的改动。

由此推论：

- **不写「两分支功能集一致」这类实时要求**：一致性是**收敛时点的结果**，不是
  活跃期的约束。活跃期只有一件事要做：所有改动都落在 alpha。
- **CHANGELOG 不做双记录**：alpha 线期间改动只记在 alpha 分支的
  `CHANGELOG.md`（`-alpha.N` / `-rc.N` 小节）；收敛进 main 时去掉预发布后缀，
  在 main 补写对应的正式版小节。
- **周期性体检**（每次宿主适配后跑一次）——目的是确认「没有不该出现的改动」，
  而不是要求零差异。因为搁置期**一切文件**都不搬 main，查的是全仓而非只有
  `packages/`：

  ```bash
  git diff main alpha          # 全仓；搁置期预期只有 alpha 单方面领先
  ```

  活跃期：差异 = alpha 线累积的全部改动（源码/文档/脚本/配置），属预期；要
  确认的是 **main 上没有本应只属于 alpha 的改动**（main 落后 alpha 是对的，
  反向超前才是出问题）。收敛后（alpha 已由 main 重建）：两分支预期**零差异**，
  此时若仍有差异即为漏合，需排查。

  另一项必查：`git merge-base --is-ancestor main alpha` 必须成立——**alpha 必须
  是 main 的后代**。若失败说明本轮 alpha 不是从最新 main 分叉的（历史上出过：
  从旧 main 分叉、缺一次稳定线修复），此时 baseline 只能靠人工同步补内容，
  属流程违规，应尽快按「双线生命周期」第 1 步重建。

### 待命期原则（无新 alpha 线时：目标分支 main，无需创建/维护 alpha 分支）

当上一条 alpha 线已收敛（发完最新 rc），而 DSH **尚无更高基础号的新 alpha 线**时（`bun run dsh-status` 报告「进行中预发布线: 无」），处于**待命期**：
1. **仓库不保留 alpha 分支**：收敛合入 main 并发布后，删除本地与远程 alpha 分支；在 DSH 发布新 alpha 线之前，**无需创建 `alpha` 分支，也不用更新 `alpha` 分支**；
2. **日常功能演进与日常修复一律在 `main` 推进**，版本号使用**纯 semver**（如 `0.4.1`），打 tag 发布正式 Release；
3. 严禁在待命期单独创建 alpha 分支做功能开发或发 `-alpha.N` 预发布版本——直到 DSH 发布了更高基础号的 alpha 线，才从最新 main 分叉创建 alpha 分支开启新一轮预发布周期。

## 版本号规则

- 遵循 semver：破坏性变更 MAJOR、新功能 MINOR、修复 PATCH。版本号只在本地
  手工修改（直接编辑各包 `package.json` 的 `version`），CI 绝不改写。
- **版本号是全时间线，alpha 线永远是开发前沿**：一个包的下一个预发布版本必须
  高于所有已归档版本（git tag `<目录>-v<版本>`，含稳定线）。不存在预发布版本
  低于稳定版的状态，发布门禁会强制这一点。
- **转正默认只去后缀，基础号不动**：alpha 线迭代时同一个基础号递增后缀
  （`0.3.14-alpha.0` → `0.3.14-alpha.1` → …；进 rc 后 `0.3.14-rc.1`），收敛
  进 main 时**保持基础号、仅去掉后缀**即成为正式版（`0.3.14-alpha.1` →
  `0.3.14`）。唯一的跳号例外见下方「稳定线热修占用基础号」——那是被迫让位，
  不是常规操作。
- **插件版本号与 dsh 版本号无关**：跟随宿主升级只改依赖 range（仍是 `^版本`）与
  `engines.dsh`（改为新的构建基线：有破坏性变更写精确版本，无破坏性变更写覆盖旧宿主的
  同线兼容范围，见「兼容声明与 engines.dsh」），不改插件自身版本号的基础号；`0.3.14-alpha.1` 收敛得到的是 `0.3.14`，不是
  「dsh 的版本」。
- 预发布线发版：在 alpha 分支升 `-alpha.N` 的 N；dsh 线进入 rc 阶段后后缀换
  `-rc.N`（同一基础号内递增，`0.10.2-alpha.2` → `0.10.2-rc.1`），Release 自动
  带 prerelease 标记。
- 稳定线热修可能占用 alpha 线正在迭代的基础号（如稳定线发了 `0.3.2` 而 alpha
  在 `0.3.2-alpha.1`）——此时 alpha 线跳到下一个基础号（`0.3.3-alpha.0`）
  继续；门禁会拒绝一切低于已归档版本的发布。
- `dsh-any-connect` 历史遗留（npm 时代）：`0.3.1-alpha.0` / `0.3.1-alpha.1`
  低于稳定线的 `0.3.1`（旧约定产物，npm 上已发布无法撤回）。alpha 线自
  `0.3.2-alpha.0` 起回归上述不变式，不得再发布低于稳定线的版本。

## Release 形态规则

版本后缀自动决定 GitHub Release 的形态（`scripts/publish-gate.mjs` 派生）：
`-alpha.N` / `-rc.N` / `-beta.N` → 带 prerelease 标记的 Release；无后缀 →
正式 Release（按创建时间自然成为 Releases 页的 Latest）。安装命令：从
Releases 页取对应版本 tarball 资产的 URL，`dsh plugin add <tarball URL>`
（命令模板见各包 README；正式版/预发布版都按版本号装，不做隐式跟随）。

## 日常发布流程

**发布门槛：功能完全实现 + CI `test.yml` 全绿（PR 与 main）+ dsh 测试实例真实
验证通过，三者齐备才 bump 版本并合并发布。** 正式版 tag 的 publish 流水还会执行
`node scripts/dsh-follow-status.mjs --strict`：main 基线必须等于 npm 最新正式版
（最新 rc），否则阻断发布；活跃期 alpha 预发布不受此约束（main 按设计搁置）。 版本一旦归档（git tag + Release）不可
撤回，"发布后
再验证发现问题再发一版"会产生大量无意义的版本号（2026-09-03 单日 6+ 版本、
2026-09-05 连发 0.10.4/0.10.5 的教训——后者是改动散落两个工作树，提交信息
声称新增的字段实际不在提交里，发布产物缺字段）。

1. **核对宿主阶段与目标分支（动手第一步）**：
   先跑 `bun run dsh-status` 确认状态：
   - **待命期**（进行中预发布线为“无”）：**无需创建或维护 `alpha` 分支**，目标分支（PR 的 base）为 **`main`**，版本号使用**纯 semver 正式版**（如 `0.4.1`），发正式 Release。
   - **活跃期**（存在进行中的新 alpha 线）：若尚未创建 `alpha` 分支，先从最新 `main` 建 `alpha` 工作树（`git worktree add -b alpha .agents/worktrees/alpha main`，主检出常驻 `main`），进入后 `bun install` 并跑 `bun run adapt <新线版本>`；目标分支（PR 的 base）为 **`alpha`**，版本号带 **`-alpha.N` / `-rc.N`**，发 prerelease Release；`main` 搁置。
   **所有分支（含 `main` / `alpha` 长期分支）一律不接受直接 push 代码**。确认目标分支后，**从目标分支拉出一个工作分支**（如 `fix/glm54-whitelist`、`adapt/0.2.3`，用 worktree 隔离），在工作分支修改代码、提交、推远程、开 PR（base = 目标分支，head = 工作分支），CI `test.yml` 全绿后 `gh pr merge --rebase --delete-branch` 合入目标分支。禁止把改动直接提交/推送到目标分支。
2. 启动隔离测试实例（独立 `DSH_HOME` + 本地路径安装插件），在真实浏览器
   里验证功能与控制台（详见 AGENTS.md「CI 门禁与本地验证分工」）。未通过就回到 1，
   **不要 push**。
3. 验证通过后，为每个受影响的包：
   - 在 `CHANGELOG.md` 顶部新增 `## <版本> (YYYY-MM-DD)` 小节——GitHub
     Release 说明自动取自这里（`scripts/release-notes.mjs`），不写就没有说明；
     CHANGELOG 只保留当前适配线的条目（更早历史以 GitHub Releases 为准），
     适配小节把 `engines.dsh`（兼容声明：精确构建基线如 `0.2.2-rc.3`，或无破坏性变更时的
     同线兼容范围如 `>=0.2.2-rc.2 <0.2.3-0`）与依赖 range（`^版本`）分开表述；
   - 升 `package.json` 的 `version`（bump 是最后一步），随后重跑一次 `bun install`：
     `bun.lock` 会记录 workspace 各包的 `version` 字段，漏跑会让提交里的 lockfile
     仍停在旧版本号（收敛压缩提交时会被一起带进 main）。
4. **推送前逐提交复核**（`git log --oneline origin/<分支>..HEAD` +
   `git diff origin/<分支>..HEAD`）：版本号、CHANGELOG 小节、实际 diff 三者
   必须互相印证——提交信息声称的每一项变更都要能在 diff 里找到，diff 里的
   每一处行为变更都要有 CHANGELOG 与版本号对应。**任何一项对不上就不要推**。
   另跑一遍 `bun run gate` 干跑，确认门禁视角下该版本可发布。
5. 推**工作分支**并开 PR（base = 目标分支，head = 工作分支；**不要直接推目标分支**）。CI（`.github/workflows/test.yml`）只跑测试，永远不发布；全绿后 `gh pr merge --rebase --delete-branch` 合入目标分支，随后 `git fetch --prune && git pull --ff-only` 同步并清理 worktree 与工作分支。
6. **明确要发版时才打 tag**（annotated，详见 skill dsh-plugin-tag）：先
   `git fetch --prune && git pull --ff-only` 让本地目标分支与远程一致（tag 必须落在已合并的提交上），再
   `git tag -a <目录>-v<版本> -m "<包名> v<版本>"`，然后**逐个**执行
   `git push origin <目录>-v<版本>`——一次只推一个 tag，推完确认它触发了流水
   并跑完，再推下一个（纪律见下节）。
   tag 推出去即发版——CI（`.github/workflows/publish.yml`）对该 tag 执行：测试 →
   稳定性回归（`bun run test:stability`）→
   门禁校验（tag 形态、annotated、tag 与 package.json 版本一致、版本不落后已归档）→
   `bun pm pack` 出 tarball 并创建 GitHub Release 挂为资产（prerelease 版本带
   prerelease 标记）。**tag 由你明确打出，CI 绝不创建 tag**：没推 tag 就没有任何
   Release，不存在「顺手多发一版」。发版后核对 Release 的资产 tarball 与
   `engines.dsh` 字段符合预期（解包资产读 `package/package.json` 的
   `engines.dsh`：`tar -xOf <tgz> package/package.json`——与发布计划同源：
    有破坏性变更的适配写精确构建基线，无破坏性变更的适配写 `>=<下界> <下一线>-0` 兼容范围）。

### tag 推送纪律（一次一个，推完确认再推下一个）

**发布动作是「逐个推 tag」，不是「批量推 tag」。** 两条静默失败机制（单次推超
3 个 tag 时 GitHub 不产生任何 `push` 事件；连推会被并发组顶掉流水）**与仓库无关，
通用纪律见全局 `git-workflow` skill「打 tag 与推送纪律」**，此处只记本仓库特有的
后果与实测：2026-09-24 `dsh-any-connect-v0.4.2`、`provider-usage-v0.1.1`、
`sandbox-extra-roots-v0.4.14`、`session-archive-v0.3.16` 四个 tag 一条命令同时推送，
Actions 里零条 push 流水，4 个 Release 全靠事后手工 `workflow_dispatch` 补出；
补发时连推又被 `publish.yml` 的并发组顶掉一条（run 36014030331 成功、
36014048743 被顶成 cancelled、36014057179 成功）。等待不增加总耗时——并发组本来
就把这些 run 串行化了。

多包同发（monorepo 常态）的固定顺序：**先合并 PR**（分支 push / PR 的 CI 只跑
测试、不发布；tag 落在合并后的目标分支提交上）→ **再逐个 tag 推送并逐条确认**：

```bash
bun run gate                       # 干跑，确认该版本可发布
git fetch --prune && git pull --ff-only  # 确认目标分支已包含要发布的提交（PR 已合并）
git tag -a <目录>-v<版本> -m "<包名> v<版本>"
git show <tag> --stat              # 核对 tag 指向的提交与内容

for t in <目录1>-v<版本1> <目录2>-v<版本2>; do
  git push origin "$t" || break
  RUN=$(gh run list --workflow=publish.yml --branch "$t" --limit 1 \
    --json databaseId,event --jq 'map(select(.event=="push")) | .[0].databaseId // empty')
  [ -n "$RUN" ] || { echo "$t 未触发 CI，停止后续推送"; break; }
  gh run watch "$RUN" --exit-status || break
done
```

`gh run list --branch <tag>` 接受 tag 名（实测 `gh 2.101.0` 可用），**查询为空
即该 tag 没有触发 push 流水**——立即停止后续推送并排查（多半是批量超限），
按「打错处理」情形 B 删 tag 重打重推。不要用 `git push --tags`、不要
`git push origin <tag1> <tag2> <tag3> <tag4>`，也不要用 `--follow-tags`。

发布门禁（`scripts/publish-gate.mjs --tag <tag>`，只在 tag 流水里强制执行；
本地可用 `bun run gate` 干跑全仓计划）的判定，对该 tag 的包：

| 状态 | 结果 |
|---|---|
| tag 形态非法 / 目录未知 / 与 package.json 版本不一致 | **CI 失败**（tag 打错了，删 tag 重打） |
| 已归档版本中存在**更高**版本 | **CI 失败**（不许给落后版本发版；请升版本打新 tag） |
| 其余（版本高于已归档） | 发布（pack → Release 资产） |
| `dsh-v*` 归档 tag / 非发布形态 tag | 跳过（只跑测试，不发布） |

「更高版本」的比较口径按目标版本类型分两种，这决定了转正能否通过：

- **目标是预发布版本**（`-alpha.N` / `-rc.N`）：必须高于**所有**已归档版本，
  含稳定线——预发布永远在开发前沿。
- **目标是正式版**（无后缀）：只与已归档的**稳定版**比较（`publish-gate.mjs`
  的 `(isStable(version) ? isStable(v) : true)` 过滤）。因此 `0.3.14` 即便低于
  在途的 `0.3.14-alpha.1` 也允许发布——这正是「去后缀转正」的合法路径
  （semver 保证同基础号的正式版大于其预发布）。

发布中途失败：重跑该 tag 的流水（Actions 页面 Re-run jobs，或
`gh workflow run publish.yml -f tag=<tag>`）。tag 与已建的 Release 都已存在，
重跑只会补传缺失的资产，不会重复发布。

## 跨分支同步

**alpha 进行期间 main 整体搁置，什么都不搬。** 只要 dsh 有进行中的 alpha 线，
所有改动（源码、文档、`scripts/`、workflows、根配置）一律只落 alpha；main
停在原地，不 cherry-pick、不发布。本节规则只服务于**收敛**这一个时机——dsh
该线发完最新 rc（即正式版）后，按「双线生命周期」第 4 步把 alpha 的累积改动
压缩成单个提交搬进 main 并适配该正式版。

- **工作区隔离**：主检出常驻 `main` 不切分支；`alpha` 按需用 `git worktree add -b alpha
  .agents/worktrees/alpha main` 建独立工作树，两条线各自 `bun install` + `bun run build`——
  `lib/` 与 `node_modules` 不受 git 管理，只在所属工作树生效。进入任一工作树后先
  `bun install`，构建产物可疑就重新 build。
- **收敛时搬源码**：只搬 `src/`、`client/`、`CHANGELOG.md` 和 `package.json`
  里与依赖无关的字段；**依赖 range 与 `bun.lock` 永不跨分支搬运**——
  到达 main 后按稳定线宿主版本核对依赖，`bun install` 重新生成 lockfile。
  两分支的 lockfile 差异巨大，跨分支直接 merge 它们必然冲突。收敛的完整做法
  （`adapt` 到该线最新 rc、去预发布后缀、`reset --soft origin/main` 压缩成单个
  提交、以 PR 合入 main）见「双线生命周期」第 4 步。
- **搁置期不搬「基础设施」**：根文档（`AGENTS.md` / `RELEASING.md` /
  `README.md`）、`scripts/`、`.github/workflows/`、根 `package.json` 等也只在
  alpha 更新，不在搁置期 cherry-pick 到 main——搁置期 main 不开发不发布，提前
  同步只会产生两处副本与表述漂移，收敛时随整条线一次带过去即可。各包
  `packages/*/README.md` 属包内容，同样随该包走。
- 根 `package.json` 的 `workspaces` 两分支保持一致（声明是静态的，不跟随
  宿主基线）；各分支的依赖差异只体现在 `bun.lock` 里，收敛时按 main 的新
  基线重建，不直接搬运 lockfile。

## 兼容声明与 engines.dsh

插件对 DSH 的兼容性由官方 manifest 字段 `engines.dsh` 声明。宿主安装与 profile 启动按
**SemVer range** 判定：`semver.satisfies(runtimeVersion, engines.dsh, { includePrerelease: true })`
（`packages/boot/app-boot/src/plugin-compatibility.ts`；存在 `engines.dsh` 时单独生效，
peer 依赖不再参与）。本仓的声明分三类位置，各司其职：

| 位置 | 形态 | 作用 |
|---|---|---|
| 发布包 `packages/*/package.json` 的 `engines.dsh` | **同线兼容范围** `>=<下界> <下一线>-0`（如 `>=0.2.2-rc.2 <0.2.3-0`）；**有破坏性变更时**写**精确构建基线**（如 `0.2.2-rc.3`） | 决定用户能看到/安装哪些版本：范围 = 该宿主线上已验证可跑的宿主版本集合 |
| 发布包的全部 `@deepseek-ai/dsh-*` 依赖 range | `^<构建基线>` | npm 依赖语义；构建与测试永远针对最新 rc |
| 根 `package.json`（`private`）的 `engines.dsh` | **精确构建基线** | 全仓「当前对着哪个宿主构建」的唯一事实源；`bun.lock` 与解析基线锁以它为准 |

### 什么时候可以写范围（精确 vs 范围）

**只有确认没有破坏性变更、且旧宿主隔离实例验证通过后，才写兼容范围**。判断依据：
宿主 release notes 与 rc→rc 公共类型/运行时导出 diff、第三方依赖漂移核对，以及
**旧宿主隔离实例的实际装载验证**（见「日常发布流程」第 2 步）。任何影响插件 API、客户端
契约或依赖的变更，本轮只能写精确构建基线——范围会过度声明兼容性，让用户在不兼容的宿主
上装上插件。

范围是**同线**的：下界与构建基线必须同一宿主基础号（DSH 每条线是完整 `X.Y.Z` 基础号，
下一线 = 补丁号 +1），当前不支持跨基础号的兼容声明。DSH 进入下一条线（如 `0.2.3-alpha.0`）
后，旧范围不再匹配，插件仍需重新适配发布。

### 上界为什么必须写 `-0`

宿主判定带 `includePrerelease: true`：`<0.2.3` 会放过 `0.2.3-alpha.0`（下一线的预发布），
只有 `<0.2.3-0`（数字标识符 `0` 小于任何 `alpha`/`rc`）才能把下一线的全部预发布挡在外面。
上界因此固定写成「构建基线的下一线 + `-0`」。唯一判据实现在
`scripts/lib/engines-compat.mjs`（adapt-dsh / dsh-baseline / dsh-follow-status / dsh-deps /
索引生成器共用），手写其他形态会被发布门禁拒绝。

### 索引侧行为

新范围版本的 `engines.dsh` **原样进索引**，宿主按 range 判定兼容（同线多个 rc 都能看到可安装）；
历史 tarball 的单界范围（`^X`）仍按「取最低满足版本」映射成精确 pin——已发布版本不可变，
索引保留当时的严格语义。详见下方「插件索引与静态 registry」的收录规则。

## DSH 宿主升级适配

DSH 出新的 rc（稳定线跟进）或新高基础号的 alpha 线（如 `0.1.2` 终结后的
`0.1.3-alpha.0`）后，在对应分支（稳定线在 `main`，预发布线在 `alpha`）：

```bash
node scripts/adapt-dsh.mjs 0.1.3-alpha.0                      # 有破坏性变更：只写精确构建基线
node scripts/adapt-dsh.mjs 0.1.3-alpha.0 --compat 0.1.2-rc.5  # 无破坏性变更：发布包写同线兼容范围
# 必须从零重生成 lock：增量 bun install 只会同步 workspace 版本字段，不会重解 peer 图，
# 历史实例会永久留在 lock 里（CI --frozen-lockfile 会静默安装混版图）。
# 这是 test/dep-resolution-baseline.test.ts 的锁面。
rm -rf node_modules packages/*/node_modules bun.lock && bun install
bun pm why @deepseek-ai/dsh-agent            # 验收：应为唯一基线实例（无 pre-rc 混入）
bun run build                               # 重新生成 lib/ 与 Typert 工件（见下节）
# 对照新宿主的 diff 复核用到的契约（参照历史 CHANGELOG 的记录方式），
# 升版本号、写 CHANGELOG，然后推工作分支并开 PR（禁止直接推目标分支）：
git push -u origin <工作分支>       # 在 PR 上触发 CI test.yml（test:ci）
```

宿主升级后必须重跑 `bun run build`：Typert 工件由构建期生成器按当前宿主契约
的类型分析产出，手工复用旧工件会让 `./typert` / `./remote` 与新宿主失配。

`adapt-dsh.mjs` 只改 `@deepseek-ai/dsh-*` 的 range，另外三处会随宿主漂移、每次适配都要人工复核：

- **第三方运行时依赖漂移**：宿主包自己的 `dependencies` 可能升级（如 0.2.2-rc.2 把
  `zod` 4.4.3 → 4.6.6，涉及 12 个宿主包）。插件直接 import 的库必须跟到宿主同一版本
  （精确 pin），否则同进程存在两份实例、类型互不兼容；`bun pm why <库名>` 应只剩基线
  版本，`bun run build` 报「`ZodObject<...>` is missing ...」这类两份同名类型的
  报错即典型症状。
- **Typert / 打包契约**：`@deepseek-ai/dsh-typert-generator` 可能新增发布契约（如
  0.2.2-rc.2 的 `validateExport()` 要求发布 `./remote` 的包在 `package.json#files` 中
  逐条列出 `lib/typert.remote-client.d.ts.map`）。`bun run build` 抛
  `TypertAnalysisError` 时按报错补 `files`，并同步 `test/bundle.test.ts` 的清单锁。
- **漏洞豁免复核**：`scripts/audit-deps.mjs` 的 `ACCEPTED_ADVISORIES` 里登记的豁免要
  随宿主升级复核删除（如 zod 4.4.3 的 GHSA 豁免即随 rc.2 升级消解）。

`adapt-dsh.mjs` 支持 `--dry-run` 预览（只打印计划、不写文件）；它同时改写依赖 range 与
`engines.dsh`。若 `bun install` 报某 dsh 包解析不到，先检查 adapt 是否已把 range 改写。
稳定线（main）跟进 dsh 新的 rc（如 `0.1.1-rc.2` → `0.1.2-rc.1`）时同样在 main 上执行同一
流程，并按「兼容声明与 engines.dsh」决定要不要 `--compat`。

`adapt-dsh.mjs` 对 `engines.dsh` 的改写规则：
- 不带 `--compat`：发布包写**精确构建基线**（如 adapt 到 `0.2.2-rc.3` 就写 `0.2.2-rc.3`）——
  适用于有破坏性变更、或尚未验证旧宿主兼容的适配；
- 带 `--compat <下界>`：发布包写**同线兼容范围** `>=<下界> <下一线>-0`
  （如 `>=0.2.2-rc.2 <0.2.3-0`）——仅当确认无破坏性变更、且旧宿主隔离实例验证通过时使用；
- 私有根 `package.json` 两种情况都写精确构建基线（全仓「当前对着哪个宿主构建」的事实源）。

`engines.dsh` 是 DSH 官方 manifest 字段（`@deepseek-ai/dsh-package-manifest` 的
`DshEnginesManifest`），宿主按 SemVer range 判定兼容性。`dsh-follow-status.mjs` 会核对声明与
依赖基线的一致性（漂移即 warning）；`dsh-baseline.mjs` 在发布门禁里严格核对「依赖 range `^X`
↔ 私有根精确 `X` ↔ 发布包精确 `X` 或覆盖 `X` 的同线兼容范围」。旧字段 `dsh.host`
已废弃，adapt 会把残留一并删除。

同一命令也用于让重建后的 alpha 分支跟进新预发布线：adapt 不比较新旧、按
指定版本整块覆写，因此「待命的 alpha 分支等到 dsh 新 alpha 线后开始适配」
就是 `node scripts/adapt-dsh.mjs <新线版本>` + `bun install`。

## 双线生命周期（常态循环）

alpha 分支是**一条用完即弃的适配线**：dsh 每出一条新 alpha 线，就从**最新的
main** 重新拉一条 alpha 分支来适配它；该线发完最新 rc（即其正式版）后，适配
成果压缩成单个提交合回 main，alpha 分支的**远程与本地一并删除**，等下一条线
再从最新 main 重建。alpha 分支**不需要长期存活**，因此不存在「把旧分支对齐回
最新」这类历史搬运。

> **起点必须是「当下的最新 main」**，不能复用上一轮的旧分支、也不能从旧
> main 分叉。这样 alpha 永远是 main 的后代：收敛时以 PR 合入 main 必然可合并，
> 且**基线天然继承稳定线的全部成果**，不依赖人工搬运。反例（2026-09-15
> 实际发生）：某轮 alpha 从 09-13 的旧 main 分叉，而 main 在 09-14 又落了
> 一次稳定线修复，导致 alpha 祖先链上**缺那次修复**，只能靠提交信息里的人工
> 「同步稳定线修复」补内容——一旦漏搬，收敛时就会把稳定线的修复覆盖掉。

1. **待命期（无 alpha 分支）**：上一条线已终结，DSH 尚无新预发布线。仓库保持
   单主干 `main` 运转，**无需创建 `alpha` 分支，也不用更新 `alpha` 分支**。日常
   功能与 bug 修复以 `main` 为目标分支，从 `main` 拉工作分支、开 PR 合入；不在
   主检出直接提交。版本号为纯 semver 正式版，打 tag 发布正式 Release。
2. **DSH 出新高基础号的 alpha 线（从最新 main 分叉创建 alpha）**：当 `bun run dsh-status`
   检测到 DSH npm 上出现更高基础号的新 alpha 线（如 `0.1.3-alpha.0`）时，
   **才从当下的最新 main 分叉创建 alpha 分支**：

   ```bash
   git worktree add -b alpha .agents/worktrees/alpha main   # 主检出常驻 main
   cd .agents/worktrees/alpha
   node scripts/adapt-dsh.mjs <新线版本>   # 改全部 @deepseek-ai/dsh-* range 与 engines.dsh
   # ↑ 确认无破坏性变更、旧宿主验证通过后可加 --compat <同线下界> 写兼容范围（见「兼容声明与 engines.dsh」）
   bun install                             # 重新生成 lockfile
   ```

   把包版本 bump 成 `-alpha.0`，打 tag 发 prerelease Release。**main 就此整体搁置**——不再
   开发、不再发布、不接受任何 cherry-pick，直到该线发出正式版（第 4 步）；
   这期间的稳定线用户继续用 main 上已发布的最后一版 `latest`。
3. **alpha 线进入 rc**：该线开始发同基础号的 rc（如 `0.1.3-rc.1`、`0.1.3-rc.2`
   …）。rc 是稳定候选，**最新的一版 rc 就是这条线的正式版**——dsh 不会再发
   同基础号的 alpha，该线就此归 main 线，进入下面的收敛。
4. **dsh 该线发完最新 rc 后，插件收敛进稳定线**：触发条件是 dsh 已发布该线
   最新的 rc（无论是 `0.1.3-rc.1` 还是后续 rc.2/rc.3，**以版本列表里最新那版
   为准**，不看 `latest` tag 指向谁），**此前不动 main**。收敛必须在 alpha 的
   工作树里完成（不在主检出目录操作），分三件事：

   a. **`adapt` 到新正式版并去掉预发布后缀**：`node scripts/adapt-dsh.mjs
      <该线最新 rc>` + `bun install`，让依赖基线与兼容声明对齐这条线
      的正式版；把包版本去掉后缀（`0.3.2-alpha.0` → `0.3.2`；若稳定线热修已
      占用该基础号，先跳到下一个基础号），写 CHANGELOG。

   b. **压缩成单个提交**：整条 alpha 线的累积改动只留**一个**基于 main 的
      提交——历史干净、main 上不出现 alpha 的迭代过程：

      ```bash
      git fetch origin
      git reset --soft origin/main     # 内容全部保留在暂存区，历史回到 main
      git commit -m "…本轮适配与功能的完整说明…"
      ```

      `reset --soft` 只移动 HEAD、**不动工作区与暂存区**，因此 alpha 的全部
      成果原样保留，随后一次提交即得「一个 main 的后代提交」。**禁止
      `git merge`（会产生 merge commit）；禁止 `git merge --squash`（会绕过
      alpha 历史，且本条流程要求压缩在 alpha 侧完成）。**

   c. **验证后合入 main 并发布**：CI `test.yml` 全绿 + 隔离实例真实
      验证；从 alpha 开 PR（base `main`，head `alpha`）→ CI 全绿 →
      `gh pr merge --rebase`。合并后在主工作树 `git fetch --prune && git pull --ff-only`，
      再给各包打 tag 发版（无后缀正式版即 `latest`；**逐个推 tag、逐个确认**，
      见「tag 推送纪律」）。alpha 分支保留到收敛发布完成，再按第 5 步彻底删除。

   > 若收敛期间 main 因**紧急热修**又前进了，`origin/main` 已不是刚才那位，
   > 需先把这条已压缩的提交 rebase 到最新 `origin/main` 之上（`git rebase
   > origin/main`），再推送 alpha 分支开 PR——`reset --soft` 的目标必须始终是当下的
   > `origin/main`。

   > **索引源 URL 固定，不受分支变化影响**：站点发布在独立的 `market` 分支，`alpha` 线、
   > `rc` 线与正式版任一条线发版都会更新同一个索引 URL；收敛合入 `main`、删除 `alpha`
   > 分支都不会改变它，用户添加一次永久有效，无需公告或迁移。

5. **删除 alpha 分支（远程与本地都删），进入待命期**：发布完成后该 alpha 分支即完成使命
   （它的全部内容已进 main），**远程和本地都必须彻底删除**，不留残留：

   ```bash
   git push origin --delete alpha   # 先删远程（远程只留 main 主干）
   git branch -D alpha              # 再删本地（-D 而非 -d：alpha 已被压缩成
                                    # 单个提交，不再是原分支的祖先，-d 会拒绝）
   ```

   **删除后不再从 main 重建 alpha 分支**。仓库回到第 1 步待命期（保持单主干 `main`
   运行，日常演进以 PR 合入 `main`），直到 DSH 出下一条更高基础号的 alpha 线，
   才再次按第 2 步分叉。

若某个时期同时活跃的宿主线超过两条，照同样模型再拉一条分支即可——分支数
跟随活跃宿主线数，Release 形态（prerelease 与否）始终由版本后缀决定、与分支
名无关。

> 历史说明：旧流程让 alpha 分支长期存活并「休眠」（维持上一条线的 alpha
> 锚点），收敛后还要反向 `git merge main` 对齐、再 `adapt` 回锚点。这既需要
> 额外发一轮 alpha 版本（否则门禁因 npm 已有更高版本变红），又会累积两分支
> 的平行历史。现改为「压缩 + 删旧建新」：alpha 迭代期间可以有很多提交（便于
> 逐步 review 与回退），但**合回 main 时压缩成一个**；alpha 分支本身随即
> 删除（远程与本地）再重建，因此它的起点永远是当下的 main，main 的历史里
> 也看不到 alpha 的迭代过程。

## Typert 工件与 @Remote 服务面

Web client 通过 `ctx.remote` 调用的 Host 能力（本仓 `sandbox-extra-roots`、
`session-archive` 的配置/归档网关）用 DSH 官方 Typert 机制实现，禁止手写工件：

- **服务面**：`TypertRemoteService` 子类 + 具体业务方法上的标准装饰器 `@Remote`；
  参数与返回类型定义在包的 `src/types.ts`，经 `package.json` 的 `./types` 子路径导出
  （生成器的 `./remote` 调用面按该子路径引用类型）。JSDoc 会被收进工件的线上描述与
  JSON Schema，改类型时一并维护注释。
- **工件**：`./typert`（Host 工件，typert-loader 注册进 `ctx.typert.local`）与
  `./remote`（Client 调用面，client `ctx.remote.$mount` 挂载）由
  [`@deepseek-ai/dsh-typert-generator`](https://github.com/deepseek-ai/deepseek-harness)
  在 `bun run build` 的第二阶段生成到 `lib/`（gitignore 产物）。新增/修改 `@Remote`
  方法或签名后必须重新构建；client 源码用包自引用子路径 `import "@chaoset/<pkg>/remote"`，
  因此生成必须先于 client 打包。
- **登记**：新增一个带 `./typert` 导出的包时，必须同时登记进根 `tsconfig.host.json`
  的 `references`；`scripts/typert.mjs` 对「声明了 `./typert` 却未登记」直接报错。
- **构建期类型契约 shim**：`scripts/lib/typert-protocol.d.ts` 是生成器 program 的
  输入契约（官方 `@deepseek-ai/dsh-typert-protocol` 的公开类型面），只经
  `tsconfig.host.json` 的 `paths` 提供给生成器；包编译/typecheck 不使用它。
  仅当官方生成器支持从 `node_modules` 解析协议包类型（不再要求协议包是已登记的
  工作区包）时才可删除该 shim。
- **无 Remote 的包**不要声明 `./typert` / `./remote`（空工件是历史兼容物，
  2026-10-29 已清除）。
- **工件跨平台字节一致**（2026-10-29 实测）：同一源码在 macOS arm64 与
  Linux arm64（Docker `node:24`）上生成的 10 个 typert 工件 sha256 完全相同，
  `bun.lock` 也未被 Linux 冻结安装改写。CI 若想防生成器升级静默改字节，可记录
  一份 sha 清单做对比。
- **发布前干净构建**：直接 `bun run build` 即可——`scripts/build.mjs` 阶段 0 会整目录
  清空每包 `lib/` 与 `client/client.cjs` 再编译（2026-11-04 起）。tsc 不清理已删源码
  留下的旧产物，历史上沿用旧 `lib/` 曾把 `zcode-*`/`gateway`/`legacy-migrate`/
  `typert.host` 等死模块打进本地 tarball；`test/build-hygiene.test.ts` 锁住这一不变量。

## 独立 CLI（`dsh-any-connect`）的构建约定

插件的 Host 源码静态 import 宿主包（`@deepseek-ai/dsh-home-paths` 等，只声明在
devDependencies），由宿主 profile runner 的 runtime resolution 在进程内补齐；
**但 `bin` 是宿主 Loader 之外的独立 node 进程**，解析路径上没有这些包，直接跑
tsc 产出的 `lib/bin.js` 会 `ERR_MODULE_NOT_FOUND`。因此构建的第 4 阶段用 esbuild
把 bin 入口连同依赖闭包打成**自包含单文件 ESM**（`bundle` + `minify`，external
只剩 `node:` 内建，保留 shebang），产物脱离 `node_modules` 也能运行。

- bin 清单从 `package.json#bin` 派生（`lib/<name>.js` ↔ `src/<name>.ts`），新增 bin 的包自动纳入；
- 内联第三方包（均 MIT）的许可告知放包根 `THIRD_PARTY_NOTICES.md` 并列入 `files`；
- 回归由包内 `test/bin-self-contained.test.ts` 守住（shebang、仅 `node:` import、
  空目录 `--help`/`status --json` 实测）；**只跑 `tsc` 会把 `lib/bin.js` 覆盖回裸产物**，
  该测试会按设计红灯——完整 `bun run build` 后才是发布态。

## 插件索引与静态 registry

DSH 0.2.2 的「自定义插件索引」（实验性 bundle，`@deepseek-ai/dsh-experimental-plugin-market-bundle`）
让用户在插件页的**发现**标签里浏览索引并一键安装/查看版本。索引的安装源只有 npm registry
与 git 仓库两种；本仓的发布产物是 GitHub Release tarball，且 npmjs 发布已放弃（commit
926cbb8：Trusted Publishing 拒绝 + passkey 2FA），因此本仓自建一个**静态 npm 协议 registry**，
与索引一起作为站点发布在独立的发布产物分支 `market` 上——该分支长期存在，根目录即站点根，
通过 raw.githubusercontent 以 `market` 分支为 ref 提供固定 URL。

站点不放在 GitHub Release 资产里：**Release 资产名中的斜杠会被 GitHub 静默替换成点号**
（已实测），而 pnpm 请求静态 registry 时用 `<registry>/@scope/<pkg>` 这种带子路径的 URL，
Release 资产无法承载；git ref 支持任意子路径，因此站点由 `market` 分支承载。
Release 本身仍是插件 tarball 的分发渠道（不变）。

### 站点布局（`market` 分支根目录，CI 生成，禁止手工编辑）

```text
index.json          索引源
README.md           生成器写入的「勿手工编辑」说明
icons/<slug>.svg    索引里相对引用的插件图标（raw 返回 image/svg+xml）
npm/@chaoset/<pkg>  静态 registry 的 packument；pnpm 以 %2F 编码请求 scoped 名
```

站点 URL 固定：

```text
索引源：        https://raw.githubusercontent.com/ShanWuYinShe/dsh-plugins/market/index.json
静态 registry： https://raw.githubusercontent.com/ShanWuYinShe/dsh-plugins/market/npm/
图标：          https://raw.githubusercontent.com/ShanWuYinShe/dsh-plugins/market/icons/<slug>.svg
```

索引里每个版本的 `source` 是 `{ "type": "npm", "registry": "https://raw.githubusercontent.com/ShanWuYinShe/dsh-plugins/market/npm/" }`；
packument 的 `dist.tarball` 直接指向对应 GitHub Release 资产（标准 npm tarball），
`dist.integrity`（sha512 SRI）与 `dist.shasum`（sha1）由生成器下载资产后计算。
用户安装/更新仍走 DSH 自带的 pnpm 与 bundle 对账，不经过 npmjs。

### 收录规则

生成器只从 **GitHub Releases** 收集，不遍历 git tag：

- tag 形如 `<包目录>-v<精确 SemVer>`，资产为 `chaoset-<包目录>-<版本>.tgz`；
- 资产内 `package.json` 必须能确定该版本的**宿主兼容声明**，且包名/版本与 tag 一致：
  1. 声明了**同线兼容范围**（严格形态 `>=<下界> <下一线>-0`，即「兼容声明与 engines.dsh」
     一节的口径）→ **原样收录**：索引与 packument 的 `engines.dsh` 都写这个范围，宿主按
     range 判定兼容；形态不合规（`*` / `latest` / `||` 组合 / 未加界的范围等）→
     fail-safe 跳过并记 `invalid-engines-dsh`；
  2. 声明了**精确 `engines.dsh`** → 原样收录（`rangeSource=exact`，有破坏性变更的适配）；
  3. 声明的是**历史单界范围**（`^X` / `~X` / `>=X`，旧 tarball 全部如此）→ 取**最低满足
     版本** X 作为精确 pin（即发布时适配的宿主版本），保留 `dshMarket.declaredEnginesDsh`
     供离线复核；无法判定精确版本 → 跳过并记 `invalid-engines-dsh`；
  4. 旧字段 `dsh.host` 是**精确版本**（如 `0.2.1-rc.3`）→ 原样作为精确 pin；
     不是精确版本则跳过并记 `invalid-dsh-host-pin`；
  5. 都没有 → 继续排除（`missing-engines-dsh`）。
- **兼容矩阵**：索引保留每个版本声明的**生效形态**——新版本是兼容范围（同线多个宿主可见可装），
  历史版本是精确 pin（只对那一版宿主显示可安装）：
  - 声明 `>=0.2.2-rc.2 <0.2.3-0` 的版本：`0.2.2-rc.2`、`0.2.2-rc.3` 乃至该线后续 rc
    都显示可安装（宿主按 `semver.satisfies(..., { includePrerelease: true })` 判定）；
  - 历史精确 pin 版本（如 `0.2.1-rc.3`）只对那一版宿主可见——已发布 tarball 不可变，
    索引保留当时的严格语义（旧版本不因新策略被"放行"到不兼容的宿主）；
  - DSH 跨基础号升级（如 `0.2.3-*`）后旧范围不再匹配，插件需重新适配发布。
- 映射来源保留供离线复核：历史单界范围取整的版本在 packument 里写
  `dshMarket: { source: "engines-range", declaredEnginesDsh: "^X" }`；旧 `dsh.host` 版本
  保留原 `dsh.host` 字段。`check` 据此验算精确 pin（`engines.dsh` 必须等于来源推出的版本）；
  兼容范围版本的 `engines.dsh` 是范围本身（不写来源字段，`check` 校验其严格形态）。
  不为旧 tarball 重打包补 `engines.dsh`（Release 不可变），严格化只发生在索引/registry 侧；
  安装期检查对历史版本仍宽松（CLI 仍可强制装旧包），发现页不误导由索引保证。
- `publishTimestamp` 取 Release `published_at`；同一版本重复出现时取发布时间较新的那条。
- **外部插件的运行期依赖必须为空**：`dependencies` / `optionalDependencies` 里不能有宿主
  包（`zod`、`@deepseek-ai/*` 等），只能放 `devDependencies`；本仓 `@chaoset/*` 之间互引不计。
  原因（2026-10-30 实测，pnpm 11.28.5 / 12.4.2）：DSH 安装索引版本时执行
  `pnpm add <spec> --registry=<静态 registry>`，pnpm 不只读 packument，还会按 tarball 自带的
  `package.json` 解析依赖；**装过一个带运行期依赖的版本后，同 profile 的下一次 `pnpm add` 会对
  既有 lockfile 条目重新解析**，去静态 registry 请求 `zod` 之类并 `ERR_PNPM_FETCH_404`，安装链
  断掉（已发版本无法回改）。运行期依赖由宿主 profile runner 的 runtime resolution 从宿主安装闭包
  补齐（官方外部插件机制），因此运行期零依赖既正确也必要；与直接装 tarball（依赖从常规 registry
  安装到 profile）在“依赖落地位置”上不同，但插件运行行为一致。
- 索引侧对运行期依赖的强制（策略生效时刻 `RUNTIME_DEPENDENCY_POLICY_SINCE =
  "2026-10-30T00:00:00Z"`，定义在 `plugin-market-core.mjs`；**按发布时间而不是「最新版本」判定**，
  避免等待新版本发布造成发布顺序死锁）：
  - 生成器扫描每个收录版本 tarball manifest 的 `dependencies`/`optionalDependencies`（排除
    `@chaoset/*` 自身包），在 `plan`/`build` 的 stderr 与 summary（`runtimeDependencies`）里
    逐条呈报；
  - packument 仍**不写** `dependencies`/`optionalDependencies`/`peerDependencies`（写了 pnpm
    同样会去静态 registry 解析并 404；`check` 拒绝带依赖段的 packument）；曾声明的运行期依赖以
    `dshMarket: { runtimeDependencies: { 名: 范围 } }` 记录，供离线复核与 `--previous` 重建；
  - `check` / build 自校验对**策略生效时刻之后发布**的版本仍带运行期依赖时 **fail**（防未来
    回归）；该时刻**之前**发布的 tarball 不可变，只进 `warnings` 不阻断；发布时间缺失同样只告警。
    汇总里对应 `runtimeDependencies.blocking` / `.legacy` 两组，排障与变通见 README「常见安装排障」。
- **索引侧排除表**（`INDEX_EXCLUDED_VERSIONS`，定义在 `plugin-market-core.mjs`，key 为
  `<包目录>@<版本>`）：已发布、tarball 不可变但**索引安装会坏**的版本不进索引（仍可经 Release
  tarball 直接安装）。典型场景是策略生效后仍声明运行期依赖的版本——静态 registry 解析不到它们，
  pnpm 会 404；策略校验对这种版本仍 fail，排除表是发布后不收坏版本的唯一修正手段。条目在修正
  版本发布后继续保留，新增条目必须写明原因。

新增发布包必须同时补 `scripts/lib/plugin-market-core.mjs` 的 `PACKAGE_DISPLAY`
（标题/描述/分类/图标/排序），否则 `bun run market:build` 直接报错，不会静默漏收录。

### 生成与校验

```bash
bun run market:plan    # 查 Releases → 输出收录/排除清单（JSON 到 stdout，日志到 stderr）
bun run market:build   # 生成站点到 .workwork/plugin-market-site（缓存 .workwork/plugin-market-cache）
bun run market:check   # 离线校验站点（官方 parseMarketIndex + 索引/registry 交叉一致 + 规范序列化）
```

等价 CLI：`node scripts/plugin-market.mjs <plan|build|check>`；`build/check` 需要 `--out`，
并支持 `--repo`、`--cache`、`--base-url`、`--registry-url`、`--concurrency`；`build --previous <dir>`
复用既有站点里历史版本的摘要与元数据、只下载新增版本的 tarball（增量生成用）；
`build --allow-partial` 仅为本地排障放行 tarball 失败（CI 不传）。
生成器只下载并读取 tarball 内 `package.json`，从不安装或执行包代码；输出确定性——同一批
Releases 重复 build 逐字节相同，`check` 输出的 `digest` 可直接对比。缓存与站点目录都在
gitignore 的 `.workwork/` 下。

`build` 的失败语义（2026-10-30 起）：任一 tarball 下载/解析失败即**非零退出且不写站点**
（`--allow-partial` 例外），避免「跳过一个版本却 exit 0 → CI 提交缺版本的站点」这种静默退化；
写盘前还会用官方 `parseMarketIndex` 自校验（等价 `validateSite`），不把官方校验器拒绝的索引
落盘。`check` 与 build 自校验把「策略生效时刻（2026-10-30T00:00:00Z）之后发布且带运行期依赖」
记为错误、把「更早发布（或时间缺失）且带运行期依赖」记为告警；summary 携带
`runtimeDependencies`（`policySince`/`blocking`/`legacy`）/`failures`/`warnings`，stderr
逐条打印，CI 日志可直接看到。

`check` 的判据：文件集合恰为上述布局；JSON 为规范序列化（手改会被发现，README 内容必须与
生成器内置一致）；官方 `parseMarketIndex` 接受；每个版本的 registry 常量、版本集合、
`engines.dsh`（单个精确宿主版本 pin，或严格的同线兼容范围；映射版本还能由保留的来源字段
离线复核）、
`publishTimestamp`、`dist.integrity/shasum` 形态与 `dist.tarball`
（精确等于该版本的 Release 资产 URL）都与索引一致；图标存在且是 SVG。

本地端到端（配合任意静态服务器；pnpm 请求 scoped 名时用 `%2F`，服务器需 decode）：

```bash
node scripts/plugin-market.mjs build --out /tmp/market-site --registry-url http://127.0.0.1:PORT/npm/
```

### CI 发布流程

`publish.yml` 在任一 `<包目录>-v<版本>` tag 产生新发布后（「Pack and publish」之后；
`workflow_dispatch` 回填时无新发布也照常生成）自动：

1. 从**全部 GitHub Releases** 汇总收录清单并生成站点（`build`）：取 `market` 分支既有站点
   作为 `--previous` 输入，只下载新增版本的 tarball；该分支尚不存在时全量生成；
2. `check`（显式传 `--base-url`/`--registry-url`，与索引里声明的 URL 一致；build 自身也已
   严格失败 + 官方 `parseMarketIndex` 自校验，check 是第二道复核）；
3. 提交到 `market` 分支：首次没有该分支时创建一个仅含站点的**孤立根提交**，之后在其上
   累积提交；站点树无变化则跳过（幂等）；并发推送导致 non-fast-forward 时重取最新头、
   重新生成提交再推，至多重试 3 次。commit message：`市场: 更新插件索引与静态 registry（<tag>）`
   （首次是 `市场: 初始化插件索引与静态 registry`）。

`market` 分支与 `alpha`/`main` 的双分支发布体系正交，站点只提交到 `market` 分支，
`alpha`/`main` 上不含站点文件。站点提交用 `GITHUB_TOKEN` 推送（不会触发其它 workflow），
且只含站点文件，`test.yml` / `dsh-follow.yml` 的 push 触发又带路径过滤（`packages/**`、
`scripts/**`、`test/**`、工作流文件等），因此站点更新不会产生测试或发布流水。

**回填/修复**：手动触发 publish workflow（`workflow_dispatch`）填一个已发布的 tag——发布
步骤因已归档跳过，市场步骤照常从全部 Releases 重新生成并提交到 `market` 分支。

> **收敛前稳定线补发的市场回填**：`main` 在收敛前仍是旧版 `publish.yml`（无市场步骤），
> 给 `main` 打 tag 只产出 Release、不会更新 `market` 分支。稳定线补发后需在 `alpha` 工作树
> 用本仓生成器手动回填一次：`git fetch --depth=1 origin market` 取既有站点作 `--previous`
> → `node scripts/plugin-market.mjs build/check`（`--base-url`/`--registry-url` 用固定 URL）
> → 执行 `publish.yml` 里「Publish market branch」步骤的脚本推送。收敛后 `main` 获得新版
> 流水，自动更新恢复。

### 更新链路的真实边界（DSH 0.2.2 行为）

- **安装**：发现页选版本 → `pluginManager.installBundle` → pnpm add 走索引里的 registry，可用。
- **更新（同一进程内）**：安装成功后 plugin-manager 把 registry 记在内存，同一会话的
  「已安装」页版本检查/更新沿用该 registry，可用。
- **更新/卸载（重启后）**：管理器只在内存里记「本进程安装时用的 registry」，重启后回落到 pnpm 配置。
  只要 profile 的 `.npmrc` 里有 scoped `@chaoset:registry=<market>/npm/`（包 README「首次使用前」的一次性配置），
  pnpm 的查询与 remove 都会命中自建 registry：重启后 GUI「已安装 → 插件详情 → 版本」仍能检查并更新，
  GUI 卸载与 `dsh plugin add/remove` 也都不再需要 `--registry`。
  未配置 scoped registry 的 profile 才会回退 npmjs 并报 404 / 查不到更新。
- **只允许 scoped 形式**：profile 的 `.npmrc` 写 `@chaoset:registry=<market>/npm/`（只影响 `@chaoset` 包，是安装后的必要一次性配置）；
  **禁止**写不成 scope 的全局 `registry=`——那会劫持该 profile 的所有 npm 解析，影响其它插件安装。
  索引里的 `source.registry` 只对单次安装生效。

## 手动兜底

> main 的 `publish.yml` 已是迁移后的 GitHub Release 流水（`bun pm pack` +
> `gh release create`；alpha 线 926cbb8 完成迁移，已随收敛进入 main）：
> 稳定线紧急热修同样走 PR 合入 main（不得直推 main；已开启分支保护时如需
> 紧急合并，由管理员按平台规则绕过），再打 tag 走 CI 产出 Release。下述完全手工
> 兜底只在 CI 整体不可用时才需要。

CI tag 流水失败、或需要完全手工发版时，按顺序兜底：

1. **先在仓库根执行干净构建**：`bun run build`（阶段 0 会自动清空
   `packages/*/lib` 与 `client/client.cjs`）——两者都是 gitignore 的构建产物，跳过构建
   直接 pack 会打出缺文件的 tarball（装上即坏）。
2. 自己打 tag 并推出，让 CI 走完发布：`git tag -a <目录>-v<版本> -m "<包名> v<版本>"`
   然后**逐个** `git push origin <目录>-v<版本>`（一次一个 tag，推完确认触发与
   成败再推下一个，见「tag 推送纪律」；tag 流水会自动测试 → 门禁 → 建 Release）。
3. CI 实在不可用时才完全手工：构建完成后 `cd packages/<pkg> && bun pm pack`
   （产物 `chaoset-<目录>-<版本>.tgz`），然后 `gh release create <目录>-v<版本>
   <tgz> --title "<npm 包名> v<版本>" --notes "<说明>"`（prerelease 版本加
   `--prerelease`；tag 须事先自己打好推出，`gh release create` 只建 Release；
   说明可用 `node scripts/release-notes.mjs <目录> <版本>` 生成）。

## 分支保护（暂不开启）

合并按 PR + CI 全绿流程执行；当前未开启平台分支保护，required status checks 只是
流程约定、不是平台强制（不要因为能合并就跳过等待）。若未来开放协作，建议给
`main` 与 `alpha` 开保护并要求 "Test" check 通过；发版 tag（`<目录>-v*`）
建议另用 ruleset 限制推送者——推 tag 即发版，tag 推送本身没有二次确认。
