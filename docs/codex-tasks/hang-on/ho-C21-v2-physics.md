# 任务卡 ho-C21 · 2.0 新物理：手拉手的人链、手酸、单人多人关分开

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c21-v2-physics`　**前提**：无，从最新 main 开分支。和 `ho-G2`（Antigravity 做验收器）同时做，别动 `scripts/`。

## 为什么

`docs/hang-on-2.0/design.md` 第 1 到 3 条，量出来的数在 `docs/hang-on-2.0/research.md` 的 2.1 和 3.1。现在一个人随手能扑过 400 px，挂上队友不到 4 秒就手酸松手，所以没人敢做要连成一串才过得去的长峡谷。2.0 的「困难」要靠人链才过得去。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`
- `docs/hang-on-2.0/design.md`；`research.md` 的 2.1（1 到 4 人能跨多远）、3.1（物理改动 1、2、3）
- `src/physics/config.ts`、`src/physics/world.ts`（抓队友：碰撞体已经分 `part: 'body' | 'arm' | 'hand'`，先查清楚现在抓到队友的手、胳膊是锚在哪；`tickStamina`）、`src/physics/level.ts`、`src/physics/feel.test.ts`
- `src/levels.ts` 的 `levelsFor`（单人那一串里混进了 `space-47`、`space-48`，这两关要两个人同时拉两根拉杆）

## 任务

1. **只给新关用**：`Level.v2?: boolean`（关卡 JSON 写 `"v2": true`）。只有 v2 关用下面的新规矩；老关、老回放一点不变，`npm run levels` 照样全过，回放文件一个都不改。
2. **手拉手的人链**（v2）：
   - 抓住队友的手，锚在那只手上：每多连一个人，链长多 200 px 上下（现在抓身子只多 130）
   - 挂在人链下面的人荡起来阻尼小一些（报告建议 `hangDamp` 1.0 降到 0.45）
   - 松手时按身后连着几个人多给一点甩力（报告建议每人多 180 px/s，最多 1250）
   - 调到下面这张表的数（同一高度、中间没有任何东西可抓，从平台边起步）。数字是目标，差一点没关系，PR 里写实测值：

     | 几个人 | 最远能过 |
     | --- | --- |
     | 1 人怎么扑都 | 不超过 400 px |
     | 2 人手拉手甩 | 580 到 720 px |
     | 3 人 | 850 到 1050 px |
     | 4 人 | 1100 到 1380 px |
3. **手酸**（v2）：
   - 人链最上面那个人两只手都抓着固定的墙或台子时，挂人的累得慢（`staminaLoad` 0.6 降到 0.15 上下），够四个人荡三个来回
   - 只用一只手挂全队的，照旧很快松手
   - 手拉着队友的手本身不扣手酸
4. **单人、多人关分开**：单人那一串只出一个人过得去的关（`space-47`、`space-48` 这种不进单人）。v2 多人关在 JSON 里写几个人能玩（比如只能 2 人、3 到 4 人、只能 4 人），大厅按现在的人数只给能玩的关；人数不对就不出这关，别让四个人进一个两人关卡住。
5. **契约和说明**：`CONTRACTS.md` 加「v2 物理契约」，写清楚上面每一条和数字；`README.md` 一句话。

## 输出（只改这里）

- `src/physics/*`、`src/levels.ts`、大厅按人数挑关需要动的 `src/host/*`、对应的单元测试
- 新的测试：`src/physics/chain.test.ts`（或你起的名字），用脚本输入真的让 1、2、3、4 个人连起来甩，量出上面那张表
- `games/hang-on/CONTRACTS.md`、`games/hang-on/README.md`
- 不动：`levels/`、`replays/`、`scripts/`

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`（0 处）、`npm run levels` 都过；`git diff --stat` 里没有 `levels/`、`replays/`、`scripts/`
- PR 里贴：1 到 4 人实测能过多远的表；手酸前后对比（四人链最上面那人双手、单手各挂多久松手）；单人那一串改前改后的关名单
- 开 PR 前在 GitHub compare 上确认只有上面这些文件，写进 PR
