# 任务卡 ho-C25 · 2.0 试手感：单人「颠勺弹板三连跳」、两人「同命红绳双星旋」

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c25-pilot`　**前提**：`ho-C21`（人链）、`ho-C22`（新机关）、`ho-G2`（v2 验收器）都已合并，从最新 main 开分支。另外两关（三人、四人）在 `ho-G3`，Antigravity 做。

## 为什么

`docs/hang-on-2.0/design.md` 第 6 条和顺序表第 3 步：24 个新关先做 4 关给 Steve 试手感，他玩过点头再铺开剩下 20 关。Steve 说现在最难的关「一点也不难，随便就过去了」，多人要「连在一起才能爬得很高，过很长的峡谷」。这两关要做到：一个人随手乱按过不去，一关只有一个独有的那一下，玩完记得住。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/hang-on-2.0/design.md`，`docs/hang-on-2.0/research.md` 3.1（各人数能跨多远）、3.4 的第 12 条和第 15 条
- `docs/levels/README.md`、`docs/levels/validation.md`：怎么做关、怎么离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）
- `src/dev/mechanics.ts`（C22 四样机关的小场景）、`levels/kitchen-*.json`、`levels/snow-*.json`（世界的材料、样子）

## 任务

两关都写 `"v2": true`、`"tier": 2`，名字、`teaches`、故事中英都有，不提原版、不出现别的游戏的名字。数字是起点，验收器的规矩（`scripts/v2-rules.mjs`）说了算，过不了就改关，不改物理、不放松验收器。

1. **`kitchen-212`《颠勺弹板三连跳》/ Wok Toss Triple｜单人 `players: [1, 1]`**，放 `levels/kitchen-212.json`。
   - 出生台以后没有能站的平地，底下整片烫的（`hot`）。路上是 4 块抓不住的斜弹板（`bouncers`，铁锅样子），中间夹短摆锤（`pendulums`）和少数挂桩。
   - 那一下：身子砸到弹板被弹飞，在弧线最高点扣住摆锤，借摆锤的劲甩向下一块弹板；连着三次，最后一下从摆锤飞过约 380 px 落到终点台。
   - 每块弹板的 `angle`、`power` 算好，弹出去的弧线要真够到下一个摆锤（差一点就落进锅里），不靠运气。
   - 最多 1 个检查点，死亡预算每人最多 3。乱按 200 次过得去的不超过 5 次（验收器第 5 条）。
2. **`snow-215`《同命红绳双星旋》/ Red String Twin Spin｜两人 `players: [2, 2]`**，放 `levels/multi/snow-215.json`。
   - 两个人腰上拴一根绳（`"tethers": [[0, 1]]`，260 px，C22 做的）。一排悬着的冰锥（挂桩或短摆锤），相邻两根隔约 480 px，底下是冰刺深谷。
   - 那一下：一个人抓稳冰锥当圆心，另一个人什么也不抓，靠绳子绕着他甩一大圈，飞出去抓下一根冰锥；然后换他当圆心，两人轮流往前滚。
   - 一个人过不去（门全开也 0/300），至少两处 460 到 700 px 的真空隙，回放里至少 3 次一人抓着另一人或绳子拽着、两人同时悬空（验收器第 3、4 条）。
   - 安全平地加起来不超过关宽三成，单块（出生台、终点台以外）不超过 260 px。
3. **截图**：`docs/levels/kitchen-212.png`、`docs/levels/snow-215.png`（出生全关图，`npm run levels -- --screenshots` 那套），逐张看一遍路线、旗、终点。

## 回放

- `kitchen-212`：`levels/replays/kitchen-212.json`，1 个人，开手酸（困难档照验收器的设置）。
- `snow-215`：`levels/multi/replays/snow-215.json`，2 个人。
- 只用 60 Hz 普通手柄输入（seq 从 0 递增），没有传送、初速、复活覆盖、物理改动。时间在 `par` 的 0.5 到 2 倍之间。

## 输出（只改这里）

- `games/hang-on/levels/kitchen-212.json`、`games/hang-on/levels/replays/kitchen-212.json`
- `games/hang-on/levels/multi/snow-215.json`、`games/hang-on/levels/multi/replays/snow-215.json`
- `docs/levels/kitchen-212.png`、`docs/levels/snow-215.png`，`docs/levels/README.md` 里这两关各一节（做法、那一下在哪、回放怎么过的）
- 不动：`src/`、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；`npm run levels` 的 v2 表里有这两关
- 老关的 121 份回放一份不变（这张卡不碰物理，本来就不该变）
- PR 里贴：两关的截图、v2 验收那张表、乱按和反证的次数；开 PR 前看 GitHub compare 只有上面这些文件。不合并，不推 main，Claude Code 审完合并
