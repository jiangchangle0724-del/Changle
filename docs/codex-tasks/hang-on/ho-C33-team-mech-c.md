# 任务卡 ho-C33 · 2.0 多人困难最后 5 关（用第二批机关下）：挤辣酱飞船、喷嚏顶人梯、舱内掌舵、重力反转双子廊、终局大合体

**负责**：Codex（忙不过来时 WorkBuddy）　**审查**：Claude Code　**分支**：`codex/ho-c33-team`　**前提**：`ho-C31`（#1498）合并以后，从最新 main 开分支；字段以合并后的 `CONTRACTS.md`「v2 机关契约」为准。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 4 步的最后一张：24 个新关里剩下的 5 关，要 `ho-C31` 做的新机关（喷嚏、推进器、反重力区、救援夹爪）。点子在 `docs/hang-on-2.0/research.md` 3.4 的第 9、18、21、23、24 条。人少一个就过不去，一关只有一个独有的那一下；`space-224` 是整个 2.0 的终章。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/codex-tasks/hang-on/ho-C32-team-mech-b.md`：同样的规矩、同样的写法；开发页里 `ho-C31` 的四个小场景（`play.html?mechanic=...`）
- `docs/levels/validation.md`：离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）

## 任务

五关都放 `levels/multi/`，写 `"v2": true`、`"tier": 2`，名字、`teaches`、故事中英都有（故事 40 字左右、口语，不写像素和秒数），不提原版。数字是起点，`scripts/v2-rules.mjs` 说了算，过不了就改关，不改物理、不改验收器。

1. **`kitchen-209`《双人挤辣酱飞船》/ Hot Sauce Rocket｜`players: [3, 4]`**：深渊左岸吊着一只巨型辣椒酱挤压瓶（`crafts`，`look: "bottle"`，瓶肚两侧一对 `pair` 把手），对岸隔着约 780 px 的灶火坑。那一下：一个人挂在瓶嘴掌方向，两个人在瓶肚两边同时攥紧挤，酱喷出去的反推力把瓶子连同全队推过火坑。
2. **`house-218`《胡椒喷嚏顶人梯》/ Pepper Sneeze Ladder｜`players: [3, 4]`**：阁楼天窗离唯一的悬梁约 580 px，四周没墙。那一下：三个人竖着叠成人梯还差一个身位，挂在最底下的人在胡椒雾里（`peppers`）攒满喷嚏、朝下一喷，把整串人梯往上顶，最上面的人扣住天窗沿。
3. **`space-221`《舱内掌舵·舱外清障》/ Helm and Hull｜`players: [3, 4]`**：一艘穿梭舱（`crafts`，`look: "ship"`，舱里上下左右四个喷口把手），要穿过一段带电弧的陨石带（`hazards`）。那一下：舱里一两个人轮流拉把手开船，舱外的人死死抓着天线，路过时伸手拉开两道舱外门栓（`levers` 开 `gates`），船才过得去。
4. **`space-223`《重力反转双子廊》/ Flip Corridor｜`players: [2, 4]`**：走廊上下全是致命电网，中间只悬着一串反应堆圆球（能抓的小台子）。走廊是一块反重力区（`flipZones`），开关（`flips`）在半路。那一下：有人一扳开关，全队得同时从球底荡到球顶互相抓牢，不然就掉进头顶的电网。
5. **`space-224`《四圣兽终局大合体》/ Grand Finale｜`players: [4, 4]`**：终章，最多 1 个检查点，四拍连着来：4 人满链大甩鞭甩过约 1200 px → 抓不住的斜弹板（`bouncers`）上弹飞、半空接住 → 失重区（`zerog`）和正常重力的交界单手传金元宝（`ingot`，`required: true`）→ 最后一个人留下拉闸开门（`levers` 开 `gates`），先进终点的人开救援夹爪（`claw`）把他吊回来。少一个人哪一拍都过不去。

五关共同：最多 1 个检查点，每人死亡预算最多 3；安全平地不超过关宽三成，单块（出生台、终点台以外）不超过 260 px；一个人门全开 0/300；能到 4 人的关两个人也要过得去、三人四人的探针照 `ho-C28` 的做法；回放里至少 3 次两人同时悬空互抓、三人以上的关至少一次三人连成一串；回放 25 到 60 秒（`space-224` 可以到 90 秒）、只用普通输入。

## 回放

`levels/multi/replays/<id>.json` 用最少人数录；人数范围能到 4 的另录一份 `<id>.p4.json`。

## 输出（只改这里）

- `games/hang-on/levels/multi/` 下这五关的 JSON，`games/hang-on/levels/multi/replays/` 下它们的回放
- `docs/levels/<id>.png` 五张出生全关图（`space-223` 再贴一张翻过来的），`docs/levels/README.md` 里每关一节（做法、那一下在哪、回放怎么过的、各种探针的次数）
- 关卡列表的测试（`src/levels.test.ts`、`src/sides.test.ts`）如果因为多了关要改，只改期望的列表、不改逻辑
- 不动：`src/` 其余文件、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；v2 表里有这五关
- 老关的回放一份不变
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并；PR 里贴截图、v2 表那几行、探针次数。开 PR 前看 compare 只有上面这些文件
