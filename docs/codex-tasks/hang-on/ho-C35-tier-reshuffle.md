# 任务卡 ho-C35 · 2.0 第 5 步：难度重排（新关进「困难」，老困难进「中等」）

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c35-tiers`　**前提**：24 个 v2 关都已合并（最后是 #1511），从最新 main 开分支。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 5 步。Steve 11-27 说最难的关一点也不难；2.0 的 24 个新关（`"v2": true`、`"tier": 2`）要成为新的「困难」，原来的困难关（关卡表 13 号往后、没写 `tier` 的）挪到「中等」。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「关卡契约」「v2 验收契约」）
- `src/levels.ts`（`tierOfLevel`、`levelsFor`、`levelForPlayers`、每日一关的选关）、`src/levels.test.ts`、`src/sides.test.ts`
- 大厅里选难度的地方和所有写着关卡号范围的说明（中英）

## 任务

1. **分难度**：v2 关（`tier: 2`）是困难；老关 1 到 6 号和彩蛋关还是简单，7 号往后（原来的中等加原来的困难，按关卡表的顺序）都是中等。写了 `tier` 的老关照写的算；要是有老关写着 `tier: 2` 又不是 v2，在 PR 里列出来，按 7 号往后归中等处理。
2. **单人和多人**：单人的困难是一个人能过的 v2 关（现在 5 关：kitchen-212、table-204、van-208、snow-216、house-220）；多人的困难按房间人数筛（`levelForPlayers`），和现在一样。
3. **不变的**：每关自己的规矩（手酸、检查点、死亡预算、回放用的设置）一样都不改，所有回放照样过；每日一关的关卡池还是原来的简单加中等（关卡表 12 号以前），选出来的关和现在一模一样；节日关那一档不变。
4. **说明文字**：大厅、说明、注释里写着「7 到 12 关中等，13 号往后困难」这类话的，改成新的分法，中英都改。
5. **测试**：各档的关数（单人简单、中等、困难，多人 2、3、4 人的困难）、老困难的几关现在在中等、v2 关都在困难、每日一关在一串日期上选的关和改之前一样。

## 输出（只改这里）

- `src/levels.ts`、大厅和说明里有关的界面文件、`src/levels.test.ts`、`src/sides.test.ts`、需要时别的测试
- `games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`、`docs/hang-on-2.0/design.md`（第 5 步标上做完）
- 不动：`levels/`、`replays/`、`scripts/`、`src/physics/`

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过，回放一份不变
- PR 里贴新的各档关卡清单（单人、多人各人数），和大厅选难度的截图
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并。开 PR 前看 compare 只有上面这些文件
