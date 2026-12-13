---
name: dsh-plugin-worktree
description: DSH 插件跨分支 worktree 操作纪律。触发：跨 main / alpha 建 worktree、跨分支 cherry-pick、确认 lib 构建产物归属、排查命令改错目录时加载。
---

# 跨分支工作：worktree 纪律

## 何时需要 worktree（先跑 `bun run dsh-status`）

- **待命期**（无进行中的 alpha 预发布线）：仓库单主干 `main` 运转，**不创建也不维护 `alpha` 分支**；日常改动仍从 `main` 拉功能 worktree/工作分支，PR 合入 `main`，不在主检出直接提交。
- **活跃期**（DSH 发布了新 alpha 线）：**主检出常驻 `main` 不切分支**；从最新 `main` 用 `git worktree add -b alpha .agents/worktrees/alpha main` 建出 `alpha` 工作树，每个工作树各自 `bun install` + `bun run build`——`lib/` 与 `node_modules` 被 gitignore，只在所属工作树生效（RELEASING「跨分支同步」的工作区隔离）。

## 创建与使用

```bash
# 在主检出（常驻 main）执行；待命期无 alpha，见上
git worktree add -b alpha .agents/worktrees/alpha main    # 活跃线独立工作树
cd .agents/worktrees/alpha && bun install && bun run build # 每个工作树独立安装构建
```

跨分支 cherry-pick 在主检出与 alpha 工作树之间进行，互不污染；进入任一工作树后先确认 `lib/` 是当前分支的产物（不确定就重新 build）。

## 命令执行目录纪律

一切会产生文件改动的操作——`node -e` 内联脚本、`sed -i`、代码生成——都必须先 `cd` 进目标 worktree 再执行，
或在命令里写绝对路径。在 cwd 跨调用保留的 harness 下，shell 的当前目录容易"以为在 worktree、实际改了主检出"；
提交前用 `pwd` + `git status` 确认所在位置与预期一致。

分支模型与发布流程见 skill dsh-plugin-release。
