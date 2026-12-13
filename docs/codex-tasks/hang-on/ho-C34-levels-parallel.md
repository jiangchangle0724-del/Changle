# 任务卡 ho-C34 · `npm run levels` 的 v2 乱按探针并行跑

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c34-levels-parallel`　**前提**：从最新 main 开分支；不碰关卡，可以和关卡卡同时做。

## 为什么

v2 关多了以后，`npm run levels` 里 G2 验收器（`scripts/v2-rules.mjs`）的乱按探针一关一关串着跑：每关一个人门全开 300 次、四人关两个人 300 次、单人关 200 次……19 个 v2 关时 CI 的 checks 任务跑了 26 分 49 秒（#1491），时限只好从 30 分钟提到 50 分钟（#1498），还会再加 5 关。`scripts/probe.mjs` 早就用 `worker_threads` 按 `availableParallelism()` 并行了，v2 验收器没有。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 验收契约」）
- `scripts/run-levels.mjs`（调 v2 验收器的地方）、`scripts/v2-rules.mjs`、`scripts/v2-rules.test.mjs`、`scripts/probe.mjs`（并行的做法）
- `.github/workflows/hang-on.yml`（checks 任务）

## 任务

1. v2 验收器的探针分给多个 worker 跑（按关、按探针种类切），线程数 `availableParallelism()`，可以用环境变量压到 1。每次探针的种子和次数不变，结果和现在一模一样（每关每种探针过关次数、判定、报出来的字都一样），输出顺序固定。
2. 一个 worker 出错时整体失败，报出是哪关哪种探针。
3. `v2-rules.test.mjs` 加一条：同一组关，串着跑和并行跑结果一样。
4. CI 的 checks 任务跑完后（看 PR 的 CI），把 `.github/workflows/hang-on.yml` 里 checks 的 `timeout-minutes` 改回 30。

## 输出（只改这里）

- `games/hang-on/scripts/run-levels.mjs`、`games/hang-on/scripts/v2-rules.mjs`、`games/hang-on/scripts/v2-rules.test.mjs`，需要时新加一个 `games/hang-on/scripts/` 下的 worker 文件
- `.github/workflows/hang-on.yml`（只改 checks 的时限）
- `games/hang-on/README.md`（一句话：线程数和环境变量）
- 不动：`src/`、`levels/`、`replays/`、别的脚本

## 验收

- `npm test`、`npm run typecheck`、`npm run levels` 全过；PR 里贴改之前和改之后 `npm run levels` 的输出比对（只有耗时不同）和两边的耗时
- CI 的 checks 任务比 #1498 快一半以上
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并。开 PR 前看 compare 只有上面这些文件
