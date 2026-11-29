# 任务卡 ho-C22 · 2.0 第一批新机关：必送的金元宝、抓不住的斜弹板、打松手的飞签、两人拴绳

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c22-v2-mechanics`　**前提**：`ho-C21`（人链）已合并；等 `ho-C24`（手卡住）合并以后再开始，三张卡都动 `src/physics/world.ts`。

## 为什么

`docs/hang-on-2.0/design.md` 第 5 条。人链在 C21 做完了，这张卡做剩下四样。它们是后面 24 关的料：每样都逼人合作或者逼人练，单人随手过不去。研究报告 `research.md` 3.3 有原版对照（第 2、3、6、8 条）。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「护送大元宝契约」「关卡契约」）
- `docs/hang-on-2.0/design.md`、`research.md` 3.3
- `src/physics/level.ts`、`src/physics/world.ts`（护送大元宝 `Rules.escort` 是怎么做的：扛、掉了回检查点、进终点框算送到）、`src/render/stage.ts`（机关怎么画）、`src/dev/play.ts`（开发页）

## 任务

四样都是关卡 JSON 里的新字段，老关没有这些字段，所以老关、老回放不变。每样都要能进回放、过验收（确定性，按物理步数走，不用随机数和墙上时钟）。

1. **必送的金元宝**：`"ingot": { "x", "y", "required": true }`。借护送大元宝那套（扛、掉了回到过的检查点、进终点框算送到），但这是关里的东西：回放、验收、测试里都有；写了 `required` 的关，元宝不进终点就不算过关。元宝比护送的那个小一号，一只手抓得住，抓着就少一只手。松手时带着速度能扔出去，另一个人在半空能用手接住。
2. **抓不住的斜弹板**：`"bouncers": [{ "x", "y", "w", "angle", "power" }]`。面上抓不住（手一碰就滑开），身子碰到就沿面的法线弹出去（`power` 大约 900 到 1400 px/s，`angle` -45 到 45 度）。样子按世界换（铁锅、蒸笼盖、冰板、弹簧沙发……），面上画箭头让人看出往哪弹。
3. **打松手的飞签**：`"darts": [{ "x", "y", "vx", "vy", "period", "phase" }]`。每 `period` 秒从发射口射一根，射之前 0.5 秒有预兆（发光、抖），公平。打中人的身子或胳膊不死，两只手都被打松，再往飞的方向推 350 px/s；碰到墙台就没了。样子按世界换（竹签、雪球、发夹……）。
4. **两人拴绳**：`"tethers": [[0, 1], [2, 3]]`（座位号）。开局两个人身子之间连一根最长 260 px 的软绳，不占手；那两个座位都有人才连。画成一根红绳。
5. **开发页和契约**：开发页里每样各有一个能玩的小场景（放在开发页或测试的小关里，不进 `levels/`）；`CONTRACTS.md` 加「v2 机关契约」，写清楚字段、数字、怎么画；编辑器要是加起来不麻烦就加上这四样，麻烦就在 PR 里说一声留到以后。

## 输出（只改这里）

- `src/physics/*`、`src/render/*`（画这四样）、`src/dev/*`、需要时 `src/editor/*`、对应的单元测试
- `games/hang-on/CONTRACTS.md`、`games/hang-on/README.md`
- 不动：`levels/`、`replays/`、`scripts/`

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`（0 处）、`npm run levels` 都过，老回放一个不改
- 每样至少一条用脚本输入跑的测试：金元宝扔出去被另一个人接住、送进终点才过关；斜弹板抓不住、按角度弹出去；飞签预兆、打中不死但两手松开；拴绳的两个人拉不开 260 px 以上
- PR 里贴开发页四样各一张截图（仓库的 Playwright 无头浏览器）
- 开 PR 前在 GitHub compare 上确认只有上面这些文件，写进 PR；不合并，不推 main
