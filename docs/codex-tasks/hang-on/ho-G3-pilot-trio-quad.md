# 任务卡 ho-G3 · 2.0 试手感：三人「九宫涮肉锅」、四人「狮门大甩鞭」

**负责**：Antigravity（Gemini）　**审查**：Claude Code　**分支**：`gemini/ho-g3-pilot`　**前提**：`ho-C21`（人链）、`ho-C22`（新机关）、`ho-G2`（你写的 v2 验收器）都已合并，从最新 main 开分支。另外两关（单人、两人）在 `ho-C25`，Codex 做。

## 为什么

`docs/hang-on-2.0/design.md` 第 6 条和顺序表第 3 步：24 个新关先做 4 关给 Steve 试手感，他玩过点头再铺开剩下 20 关。Steve 要多人「连在一起才能爬得很高，过很长的峡谷」。这两关是人链的招牌：人少一个就过不去，一关只有一个独有的那一下。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/hang-on-2.0/design.md`，你写的 `research.md` 3.1（三人链 850 到 1050 px、四人链 1100 到 1380 px）、3.4 的第 1 条和第 5 条
- `docs/levels/README.md`、`docs/levels/validation.md`：怎么做关、怎么离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）
- `levels/table-*.json`、`levels/van-*.json`（世界的材料、样子）、`levels/multi/*.json`（多人关放哪、回放怎么放）

## 任务

两关都写 `"v2": true`、`"tier": 2`，名字、`teaches`、故事中英都有，不提原版、不出现别的游戏的名字。数字是起点，`scripts/v2-rules.mjs` 说了算，过不了就改关，不改物理、不放松验收器。

1. **`table-201`《九宫涮肉锅》/ Hotpot Pendulum｜三人 `players: [3, 4]`**，放 `levels/multi/table-201.json`。
   - 四口沸腾的红油锅隔出约 920 px 没底的跨度（底下 `hot`），锅沿上方有蒸笼钩（挂桩或短摆锤），中间三道蒸汽柱。
   - 那一下：三个人手扣手挂在锅沿的钩上，荡成一串长长的肉串摆锤，把最末端的人甩过三道蒸汽柱去抓对岸的铜锅耳；他抓住以后整串荡过去。
   - 两个人过不去（920 px 超过两人链的 580 到 720 px），一个人门全开也 0/300；至少一处 750 px 以上的真空隙。
2. **`van-205`《狮门大甩鞭》/ Lions Gate Whip｜四人 `players: [4, 4]`**，放 `levels/multi/van-205.json`。
   - 约 1180 px 宽的海峡，半空只有一根随风摆的吊桥缆绳（`ropes`），阵风用现有的 `winds` 做窗口（没有就用缆绳自己的摆动当窗口）。
   - 那一下：四个人满链挂上缆绳一起荡到水平，在顺风那一下把 4 号像炮弹一样甩向对岸灯塔的墙；他抓住以后，后面的人再挂成三人长链半空接应。
   - 两个人的探针 300 次过不去（验收器 4b），回放里至少一次三个人以上连成一串（4d）。
3. **两关共同**：最多 1 个检查点，死亡预算每人最多 3；安全平地加起来不超过关宽三成，单块（出生台、终点台以外）不超过 260 px。
4. **截图**：`docs/levels/table-201.png`、`docs/levels/van-205.png`（出生全关图，`npm run levels -- --screenshots` 那套），逐张看一遍路线、旗、终点。

## 回放

- `table-201`：`levels/multi/replays/table-201.json` 3 个人，另加 `table-201.p4.json` 4 个人。
- `van-205`：`levels/multi/replays/van-205.json`，4 个人。
- 只用 60 Hz 普通手柄输入（seq 从 0 递增），没有传送、初速、复活覆盖、物理改动。时间在 `par` 的 0.5 到 2 倍之间。

## 输出（只改这里）

- `games/hang-on/levels/multi/table-201.json`、`games/hang-on/levels/multi/van-205.json` 和它们在 `games/hang-on/levels/multi/replays/` 里的回放
- `docs/levels/table-201.png`、`docs/levels/van-205.png`，`docs/levels/README.md` 里这两关各一节（做法、那一下在哪、回放怎么过的）
- 不动：`src/`、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；`npm run levels` 的 v2 表里有这两关
- 老关的回放一份不变（这张卡不碰物理，本来就不该变）
- PR 里贴：两关的截图、v2 验收那张表、两人和一人探针的次数、最长人链；开 PR 前看 GitHub compare 只有上面这些文件。不合并，不推 main，Claude Code 审完合并
