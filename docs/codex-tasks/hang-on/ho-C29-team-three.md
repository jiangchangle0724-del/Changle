# 任务卡 ho-C29 · 2.0 多人困难 3 关：缆车震落接力网、流萤盲接大书架、悬空吊灯活闸门

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c29-team`　**前提**：从最新 main 开分支。和 `ho-C27`、`ho-C28` 互不相干，可以同时做。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 4 步。这 3 关用现有的机关就能做，只差两样画法和一个只管画面的「会走的灯」。点子在 `docs/hang-on-2.0/research.md` 3.4 的第 14、17、19 条。人少一个就过不去，一关只有一个独有的那一下。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/codex-tasks/hang-on/ho-C28-team-four.md`：同样的规矩、同样的写法
- `src/physics/level.ts` 里 `LiftDef`（缆车）、`DartDef`、`LeverDef`（有人的手抓着就算拉下）、`GateDef`（`hold`）、`LampDef` 和 `dark` 的注释
- `docs/levels/validation.md`：离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）

## 任务

三关都放 `levels/multi/`，写 `"v2": true`、`"tier": 2`，名字、`teaches`、故事中英都有，不提原版。数字是起点，`scripts/v2-rules.mjs` 说了算，过不了就改关，不改验收器。

1. **`snow-214`《缆车震落接力网》/ Avalanche Cable Catch｜`players: [2, 4]`**：峡谷上两根缆绳（`lifts`）：上面一根快索，椅子少、要队友托上去才够得着；下面一根慢的缆车厢。下层经过雪崩区时，雪球（`darts`，打中两手松开）一定把车上的人打下去。那一下：先送一个人坐快索到对岸，倒挂在崖壁上张开手，下一秒在深渊半空把被打下来的队友一把捞住。
2. **`house-217`《流萤盲接大书架》/ Firefly Bookcase Climb｜`players: [3, 4]`**：全黑的藏书阁（`dark`），只有一团光按 8 字慢慢游走，照亮半径约 180 px。中间一座约 800 px 高、抓不住的漆木高柜（`grab: false`），能抓的铜环和暗格横梁只有光扫过时才看得见。那一下：锚点的人留在黑暗里凭记忆抓住铜环，整串人竖着往上挂，最上面的人追着光去够高处的横梁。
   - 会走的光是新加的一小样，只管画面：`"lights": [{ "path": [...], "speed", "r", "loop", "phase" }]`，在 `dark` 上挖一个会走的亮圈。位置只由关卡和时间算（照 `movers` 的做法放在 `motion.ts`），大屏、手机局、回放看到的一样；物理不看它，灭着的灯也不会被它点着。
3. **`house-219`《悬空吊灯活闸门》/ Chandelier Gate｜`players: [2, 3]`**：去终点的隔扇门（`gates`，`hold: 0.6`）前面是刺坑（`hazards` 的 `spike`），刺坑正中半空挂着一盏铜吊灯，它其实是一根拉杆（`levers`：有人的手抓着门就开），画成吊在链子上的吊灯。那一下：1 号单手挂在吊灯上把门撑开，其余的人踩着他荡过门，再从门那边倒挂成链伸回来，1 号一松手，门 0.6 秒后开始关，要在门合上之前隔着门缝把他拽过来。

三关共同：最多 1 个检查点，每人死亡预算最多 3；安全平地不超过关宽三成，单块（出生台、终点台以外）不超过 260 px；一个人门全开 0/300；三四人关两个人 0/300（四人关用验收器 4b，三人关照 table-201 的做法在内存里请求探针、不提交改动）；回放里至少一次三人以上连成一串（两人起的关至少 3 次两人同时悬空互抓）；回放 25 到 60 秒、只用普通输入。

## 回放

`levels/multi/replays/<id>.json` 用最少人数录；人数范围能到 4 的另录一份 `<id>.p4.json`。

## 输出（只改这里）

- `games/hang-on/levels/multi/` 下这三关的 JSON，`games/hang-on/levels/multi/replays/` 下它们的回放
- 会走的光：`src/physics/level.ts` 里只加 `lights` 这个类型，`src/physics/motion.ts` 里加它的位置函数（纯函数，`world.ts` 不调用），`src/render/` 里画它；配一条测试（同一时刻算出来的位置一样，走完一圈回到起点）
- 吊灯：`src/render/` 里给 house 世界的拉杆加吊灯的画法（只画，不动物理）
- `docs/levels/<id>.png` 三张出生全关图，`docs/levels/README.md` 里每关一节（做法、那一下在哪、回放怎么过的、各种探针的次数、最长人链）
- 关卡列表的测试（`src/levels.test.ts`、`src/sides.test.ts`）如果因为多了关要改，只改期望的列表、不改逻辑
- 不动：`src/` 其余文件（`world.ts` 一行不改）、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；v2 表里有这三关
- 老关的回放一份不变
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并；PR 里贴三关的截图（house-217 贴一张光走到半路的）、v2 表那几行、探针次数和最长人链。开 PR 前看 compare 只有上面这些文件
