# 任务卡 ho-C36 · 单人能玩到的老关，每关都要有一个人过关的回放

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c36-solo-proof`　**前提**：从最新 main 开分支；可以和 `ho-C35`（难度重排）同时做，谁后合并谁改关卡列表测试里的数。

## 为什么

Steve 12-13 一个人玩，卡在「压轴合宴」（kitchen-30）和「风口压雪」（snow-35）开头。查下来：老关的回放（`levels/replays/<id>.json`）都是 4 个人录的；有一个人回放（`<id>.p1.json`）的只有每个世界的前 4 关（kitchen-25 到 28、snow-31 到 34、house-37 到 40、space-43 到 46）。每个世界最后两关（kitchen-29、30，snow-35、36，house-41、42，space-47、48）和桌面、温哥华两个世界的 1 到 24 号都在单人列表里，却从来没证明过一个人过得去。乱按探针（`node scripts/probe.mjs <id>`）：kitchen-30 一个人第 1 次就过第一段；snow-35 一个人、两个人前 5 段都 0 次（要把大雪球推进风里压机关，乱按不会，说明不了什么）。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「关卡契约」）、`docs/levels/validation.md`（离线录回放）
- `src/levels.ts` 的 `soloLevel`、`scripts/run-levels.mjs`（怎么认 `.p1.json`）
- 已有的 `levels/replays/kitchen-25.p1.json` 这类一个人回放

## 任务

1. 单人列表里（`soloLevel` 为真、不是 v2）还没有一个人回放的老关，每关录一份 `levels/replays/<id>.p1.json`：1 个人、照游戏里的设置（那一档的手酸，和 `scanRules` 一样）、只用普通输入，从出生到终点。先做 Steve 碰到的 kitchen-30、snow-35，再做另外 6 个世界最后两关，最后桌面、温哥华 1 到 24 号。
2. 真的一个人过不去的关（不是难，是做不到，比如非要两个人同时压两块板），关卡 JSON 里写 `"solo": false`，它就只在多人里出现；在 PR 里写清楚是哪一下一个人做不到。不改关卡的样子（别为了一个人能过去挪台子），要改就在 PR 里先问。
3. `npm run levels` 加一条规则：单人列表里的每一关都要有一个人回放（v2 关本来就有），没有就报错，报出关卡号。
4. `docs/levels/README.md` 的老关一节写一句：单人列表里的关都有一个人回放。

## 输出（只改这里）

- `games/hang-on/levels/replays/` 下新加的 `*.p1.json`；需要时老关 JSON 里只加 `"solo": false`
- `games/hang-on/scripts/run-levels.mjs`（加那条规则）和它的测试
- 关卡列表的测试（`src/levels.test.ts`、`src/sides.test.ts`）里因为 `solo: false` 要改的期望列表
- `docs/levels/README.md`、`games/hang-on/README.md`
- 不动：`src/` 其余文件、关卡的台子和机关、别的回放

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过，老的 4 人回放一份不变
- PR 里一张表：每关一个人回放的秒数和死亡数，或者为什么 `solo: false`
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并。开 PR 前看 compare 只有上面这些文件
