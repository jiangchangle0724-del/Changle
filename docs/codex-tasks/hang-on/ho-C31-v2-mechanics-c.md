# 任务卡 ho-C31 · 2.0 第二批新机关（下）：喷嚏、推进器（酱瓶和飞船）、反重力开关、救援夹爪

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c31-v2-mechanics`　**前提**：`ho-C30` 合并以后，从最新 main 开分支（两张都动 `src/physics/world.ts`）。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 4 步。24 关里要新机关的 10 关，这张卡做剩下 5 关要的 4 样：`house-218`（喷嚏）、`kitchen-209` 和 `space-221`（推进器）、`space-223`（反重力）、`space-224`（救援夹爪，终章）。点子在 `docs/hang-on-2.0/research.md` 3.4 的第 9、18、21、23、24 条。关卡等这张合并以后另出卡。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「关卡契约」）
- `docs/codex-tasks/hang-on/ho-C22-v2-mechanics.md`、`ho-C30-v2-mechanics-b.md`：前两批机关的卡，同样的规矩
- `src/physics/world.ts`（`zerog` 失重区、拉杆、站立和手卡住的规则、`deathY`、过关的人 `done`）、`src/physics/level.ts`、`src/net/snap.ts`、`src/render/`、`src/dev/play.ts`

## 任务

四样都是关卡 JSON 里的新字段，老关没有，所以老关、老回放不变。按物理步数走，不用随机数和墙上时钟；物理决定的状态进快照，手机局看到的一样。操作还是只有摇杆和两个抓键，不加新键。

1. **喷嚏**：`"peppers": [{ "x", "y", "w", "h", "charge": 1.5, "power": 900 }]`，胡椒雾。人在雾里，头顶的喷嚏条在 `charge` 秒里攒满，出了雾慢慢掉回去。攒满以后憋 0.6 秒（脸鼓起来，「啊……」），然后打出来：身子往摇杆指的方向冲 `power` px/s（摇杆不动就往上），喷嚏的那团雾往反方向出去；他抓着的人、抓着他的人顺着人链一起被带走。喷完条清零。
2. **推进器（酱瓶和飞船）**：`"crafts": [{ "x", "y", "w", "h", "mass", "look": "bottle", "handles": [{ "id", "x", "y", "w", "h", "dir": { "x", "y" }, "power", "pair" }] }]`。一个能动的大物件：会撞墙台，能被人抓着、骑着、带着走；在 `zerog` 里飘着，别处像箱子一样受重力。`handles` 是长在它身上的把手（位置跟着它一起转）。有人抓着一个把手，这个把手就往 `dir`（跟着物件转）喷，推力 `power`；写了 `pair` 的把手要和那一个同时有人抓着才喷（两个人从两边挤酱瓶）。喷的样子看得见（酱汁、火焰）。`look` 有 `bottle`（辣酱挤压瓶）和 `ship`（穿梭舱）两样画法。酱汁把对岸铁板涂滑这一层先不做。
3. **反重力开关**：`"flips": [{ "x", "y", "w", "h" }]`，一个开关把手。有人新抓上它（不是一直抓着），1 秒预兆（箭头、画面变色）后全关重力上下翻过来，最快 2 秒翻一次。重力朝上时：天花板就是地，站立、手卡住、手酸、镜头这些规则照样对；掉出关卡顶上也算摔下去（和 `deathY` 对着）。只在写了 `flips` 的关里有，别的关一行不变。
4. **救援夹爪**：`"claw": { "rail": { "x1", "x2", "y" }, "reach": 400, "speed": 300 }`，天花板轨道上的一台夹娃娃机。第一个到终点的人接手开它：摇杆左右挪车，上下放绳收绳（最长 `reach`），按任何一个抓键夹子合上，能像手一样夹住一个人的身子或手，松键就放。用来把殿后的队友吊进终点。别的人操作不变。
5. **开发页和契约**：开发页里每样一个能玩的小场景（不进 `levels/`）；`CONTRACTS.md` 的「v2 机关契约」加这四样的字段、数字、怎么画；编辑器加起来不麻烦就加，麻烦就在 PR 里说一声。

## 输出（只改这里）

- `src/physics/*`、`src/net/*`、`src/render/*`、`src/audio/*`、`src/dev/*`、需要时 `src/editor/*`、对应的单元测试
- `games/hang-on/CONTRACTS.md`、`games/hang-on/README.md`
- 不动：`levels/`、`replays/`、`scripts/`

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`（0 处）、`npm run levels` 都过，老回放一个不改
- 每样至少一条用脚本输入跑的测试：在雾里攒满才喷、方向跟摇杆、出雾条会掉；抓一个把手就喷、`pair` 要两个人同时抓、物件被推着走并带着抓它的人；新抓开关 1 秒后重力翻过来、2 秒内不再翻、重力朝上时掉出顶上算摔下去；只有第一个到终点的人能开夹爪、夹住队友吊进终点
- PR 里贴开发页四样各一张截图（仓库的 Playwright 无头浏览器）
- 开 PR 前在 GitHub compare 上确认只有上面这些文件，写进 PR；不合并，不推 main
