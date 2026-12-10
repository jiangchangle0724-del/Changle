# 任务卡 ho-C27 · 2.0 单人困难 4 关：竹签雨走钢丝、涨潮集装箱速攀、逆风碎冰独木行、滚筒洗衣房追逃

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c27-solo`　**前提**：从最新 main 开分支（试手感 4 关 `kitchen-212`、`snow-215`、`table-201`、`van-205` 已合并，照它们的做法）。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 4 步：试手感 4 关之后铺开剩下 20 关。这张卡是单人困难的 4 关，点子在 `docs/hang-on-2.0/research.md` 3.4 的第 4、8、16、20 条。Steve 要的是「最难的关一点也不难」反过来：一个人随手乱按过不去，每关只有一个独有的那一下。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/codex-tasks/hang-on/ho-C25-pilot-solo-duo.md` 和 `docs/levels/README.md` 里 kitchen-212 那一节：同样的规矩、同样的写法
- `docs/levels/validation.md`：离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）

## 任务

四关都放 `levels/`，写 `"v2": true`、`"tier": 2`、`"players": [1, 1]`，开困难手酸；名字、`teaches`、故事中英都有，不提原版。只用已经有的机关（`rects` 的 `slip`、`until`、`grab: false`，`fading`、`darts`、`tide`、`scroll`、`hazards`、`movers`、`winds`、`springs`、`ropes`、`pendulums`、`spinners`、`bouncers`；每样怎么用看 `src/physics/level.ts` 的注释），数字是起点，`scripts/v2-rules.mjs` 说了算，过不了就改关，不改物理、不改验收器。

1. **`table-204`《竹签雨走钢丝》/ Skewer Rain Tightrope**：底下整屏滚油（`hot`），头顶只有一排脆春卷皮，抓上 1 秒手就滑脱（`rects` 的 `slip: 1`；可以夹几张会隐没的 `fading`），每 2.5 秒斜着射来竹签（`darts`，打中两手松开）。那一下：卡着竹签的空档连续反荡，春卷皮碎之前换到下一张，最后一口气飞过约 380 px 到终点。
2. **`van-208`《涨潮集装箱速攀》/ Rising Tide Container Sprint**：竖着约 1600 px 高的集装箱井，海水（`tide`）从底下快速往上涨，两侧井壁一段一段轮流带电：`hazards` 没有开关，用 `movers`（`deadly: true`、`hazard: "zap"`）贴着井壁来回挪，带电的那段轮着换。那一下：在两面墙之间来回扑着往上爬（墙对墙三角反扑），跑赢海面冲到顶，大约 40 秒。
3. **`snow-216`《逆风碎冰独木行》/ Shattering Ice Headwind**：暴风雪横吹，方向一会儿一换（两块方向相反的 `winds`，用 `on`、`off`、`phase` 轮流吹），落脚的全是薄冰柱，一只手最多抓 0.8 秒就滑（`rects` 的 `slip: 0.8`，还可以用 `until` 让几根到点塌掉），中间有几个避风的岩缝能抓牢。那一下：顺风时连扑两柱抢距离，风一转向立刻钻进岩缝双手抓死，节奏错半拍就被吹下去。
4. **`house-220`《滚筒洗衣房追逃》/ Laundry Drum Chase**：横着约 2400 px 的阁楼走廊，没有地板，身后一颗大樟木桶追着滚：用卷屏（`scroll`，`dir: "right"`），落在屏幕后面那条边外头就算被桶撞下去；那条边上画一颗滚着的大桶。路上是吊环、转衣架（`spinners`）、弹簧沙发背（`springs`）。那一下：一气呵成高速连荡，慢半秒就被桶追上。

四关共同：最多 1 个检查点，每人死亡预算最多 3；安全平地加起来不超过关宽三成；一个人乱按 200 次过得去的不超过 5 次（验收器第 5 条）；回放 25 到 60 秒、零传送、只用普通输入。

## 回放

`levels/replays/<id>.json`，1 个人，开困难手酸（照验收器的设置）。

## 输出（只改这里）

- `games/hang-on/levels/` 下这四关的 JSON，`games/hang-on/levels/replays/` 下它们的回放
- `docs/levels/<id>.png` 四张出生全关图（`npm run levels -- --screenshots` 那套，逐张看一遍），`docs/levels/README.md` 里每关一节（做法、那一下在哪、回放怎么过的、乱按多少次）
- 关卡列表的测试（`src/levels.test.ts`、`src/sides.test.ts`）如果因为多了关要改，只改期望的列表、不改逻辑
- house-220 的大桶：`src/render/` 里加这一样画法（只画，不动物理）
- 不动：`src/` 其余文件、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；v2 表里有这四关
- 老关的回放一份不变
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并；PR 里贴四关的截图、v2 表那几行、乱按次数。开 PR 前看 compare 只有上面这些文件
