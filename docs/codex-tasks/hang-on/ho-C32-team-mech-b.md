# 任务卡 ho-C32 · 2.0 多人困难 4 关（用第二批机关上）：转盘空接传元宝、雾港盲荡听钟、暴躁海鸥顺风车、面粉显形隐形案

**负责**：Codex（忙不过来时 WorkBuddy）　**审查**：Claude Code　**分支**：`codex/ho-c32-team`　**前提**：`ho-C30` 合并以后，从最新 main 开分支；字段以合并后的 `CONTRACTS.md`「v2 机关契约」为准。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 4 步。这 4 关要 `ho-C30` 做的新机关（烤网、雾和钟、抖手的海鸥、隐形台子和面粉）。点子在 `docs/hang-on-2.0/research.md` 3.4 的第 3、6、7、10 条。人少一个就过不去，一关只有一个独有的那一下。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/codex-tasks/hang-on/ho-C28-team-four.md`：同样的规矩、同样的写法；开发页里 `ho-C30` 的四个小场景
- `docs/levels/validation.md`：离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）

## 任务

四关都放 `levels/multi/`，写 `"v2": true`、`"tier": 2`，名字、`teaches`、故事中英都有，不提原版。数字是起点，`scripts/v2-rules.mjs` 说了算，过不了就改关，不改物理、不改验收器。雾和隐形只管画面，乱按的探针看不见它们，所以「非配合不可」要靠台子和缝的摆法做出来，不能只靠看不见。

1. **`table-203`《转盘空接传元宝》/ Ingot Toss over the Grill｜`players: [2, 2]`**：两座相隔约 650 px 的瓷盘孤岛，中间一道竖着的通电烤网（`grills`：人穿得过去，拿着的东西一碰就回去），金元宝写 `required: true`。那一下：左岸的人单手抡圆了把元宝从网顶上高抛过去，右岸倒挂在酱油瓶上的队友一手抓瓶、一手在半空接住。对岸没有能接住元宝的地面（落下去就回检查点），所以一个人扔过去再自己走过去捡不行。
2. **`van-206`《雾港盲荡听钟》/ Foghorn Swing｜`players: [2, 4]`**：港口上空几座转着的吊臂（`spinners`），每 6 秒一场浓雾遮白 3.5 秒（`fog`），吊臂转到能抓的角度就敲铜钟（`bells`）。那一下：雾里看不见，全队听着钟声在半空两人交接，从一座吊臂换到下一座。
3. **`van-207`《暴躁海鸥顺风车》/ Grumpy Gull Ferry｜`players: [2, 3]`**：海湾上空没有固定的台子，只有两只来回横渡的大海鸥（`movers`、`"kind": "gull"`、`"shake": { "every": 3 }`，错开 `phase`）。那一下：两人上下挂成一串，上面的人被抖下来的那一刻，下面的人往上反抓另一只海鸥，空中换乘。
4. **`kitchen-210`《面粉显形隐形案》/ Flour Reveals the Board｜`players: [2, 4]`**：灶台蒸汽弥漫，半空的切菜板全是隐形的（`"hidden": true`），起点有几袋面粉（`flour`）。那一下：先把面粉扔出去，一块块把半空的隐形阶梯「画」出来（前锋碰到也能显出来），再搭人链一段段过去。

四关共同：最多 1 个检查点，每人死亡预算最多 3；安全平地不超过关宽三成，单块（出生台、终点台以外）不超过 260 px；一个人门全开 0/300；能到 4 人的关两个人也要过得去、三人四人的探针照 `ho-C28` 的做法；回放里至少 3 次两人同时悬空互抓；回放 25 到 60 秒、只用普通输入。

## 回放

`levels/multi/replays/<id>.json` 用最少人数录；人数范围能到 4 的另录一份 `<id>.p4.json`。

## 输出（只改这里）

- `games/hang-on/levels/multi/` 下这四关的 JSON，`games/hang-on/levels/multi/replays/` 下它们的回放
- `docs/levels/<id>.png` 四张出生全关图（van-206 再贴一张起雾的），`docs/levels/README.md` 里每关一节（做法、那一下在哪、回放怎么过的、各种探针的次数）
- 关卡列表的测试（`src/levels.test.ts`、`src/sides.test.ts`）如果因为多了关要改，只改期望的列表、不改逻辑
- 不动：`src/` 其余文件、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；v2 表里有这四关
- 老关的回放一份不变
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并；PR 里贴截图、v2 表那几行、探针次数。开 PR 前看 compare 只有上面这些文件
