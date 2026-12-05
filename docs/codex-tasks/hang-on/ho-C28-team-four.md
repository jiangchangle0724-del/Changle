# 任务卡 ho-C28 · 2.0 多人困难 4 关：独臂护金饺、深井捞汤勺、冰尖顶上搭索桥、弹板飞越真空捕虫网

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c28-team`　**前提**：从最新 main 开分支（试手感 4 关已合并，照 `snow-215`、`table-201`、`van-205` 的做法）。和 `ho-C27` 互不相干，可以同时做。

## 为什么

`docs/hang-on-2.0/design.md` 顺序表第 4 步。Steve 要多人「连在一起才能爬得很高，过很长的峡谷」：人少一个就过不去，一关只有一个独有的那一下。点子在 `docs/hang-on-2.0/research.md` 3.4 的第 2、11、13、22 条。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`（「v2 物理契约」「v2 机关契约」「v2 验收契约」「关卡契约」）
- `docs/codex-tasks/hang-on/ho-G3-pilot-trio-quad.md` 和 `docs/levels/README.md` 里 table-201、van-205 那两节：同样的规矩、同样的写法（多人探针、最长人链）
- `docs/levels/validation.md`：离线录回放（只用 `setInput`、`step`，60 Hz 普通手柄输入）

## 任务

四关都放 `levels/multi/`，写 `"v2": true`、`"tier": 2`，名字、`teaches`、故事中英都有，不提原版。只用已经有的机关（人链、`ingot`、`keys`、`gates`、`spinners`、`bouncers`、`hazards`、`pendulums`、`ropes`、`vents` 等），数字是起点，`scripts/v2-rules.mjs` 说了算，过不了就改关，不改物理、不改验收器。

1. **`table-202`《独臂护金饺》/ One-Arm Dumpling Escort｜`players: [2, 4]`**：全关没有能站的平地。一个人单手攥着烫手的金饺子（`ingot`，`required: true`）挂在队友背上，其余的人倒挂在转着的竹筷阵（`spinners`）下面把他一路抬过去，送进终点的醋碟。那一下：饺子一直在一只手里，另一只手只能抓队友。
2. **`kitchen-211`《深井捞汤勺》/ Ladle from the Deep Well｜`players: [3, 4]`**：终点蒸笼门锁着（`gates`），钥匙（`keys`）沉在约 620 px 深的竖井底，井壁全是烫铜管（`hot`）。那一下：上面的人双手扣死井口吊杆，竖着垂成一根「活人钓竿」，把最下面的人放到井底单手捞钥匙，再一起荡上来开门。
3. **`snow-213`《冰尖顶上搭索桥》/ Rope Bridge on Ice Spires｜`players: [3, 4]`**：约 900 px 宽的冰刺大峡谷，中间只有两根顶上光滑抓不住（`grab: false`）的尖冰柱。那一下：后面的人从起点岩壁拉出一条横着绷紧的人链，像放风筝一样拽住前锋，不让他从冰尖上滑下去，一段一段架过峡谷。
4. **`space-222`《弹板飞越真空捕虫网》/ Vacuum Catch Net｜`players: [3, 4]`**：左舱只有一块抓不住的强力斜弹板（`bouncers`），中间约 950 px 的激光真空带（`hazards`）。那一下：先由两三个人搭桥把一个接应的人送到右舱顶上倒挂成「人形捕虫网」，再让左边的人一个个跳上弹板横飞过去，被网在半空接住。

四关共同：最多 1 个检查点，每人死亡预算最多 3；安全平地不超过关宽三成，单块（出生台、终点台以外）不超过 260 px；一个人门全开 0/300；三四人关两个人 0/300（四人关用验收器 4b，三人关照 table-201 的做法在内存里请求探针、不提交改动）；回放里至少一次三人以上连成一串（两人关至少 3 次两人同时悬空互抓）；回放 25 到 60 秒、只用普通输入。

## 回放

`levels/multi/replays/<id>.json` 用最少人数录；人数范围能到 4 的另录一份 `<id>.p4.json`。

## 输出（只改这里）

- `games/hang-on/levels/multi/` 下这四关的 JSON，`games/hang-on/levels/multi/replays/` 下它们的回放
- `docs/levels/<id>.png` 四张出生全关图，`docs/levels/README.md` 里每关一节（做法、那一下在哪、回放怎么过的、各种探针的次数、最长人链）
- 关卡列表的测试（`src/levels.test.ts`、`src/sides.test.ts`）如果因为多了关要改，只改期望的列表、不改逻辑（多人困难的列表按房间人数筛，见 `sides.test.ts` 现在的写法）
- 不动：`src/` 其余文件、`scripts/`、别的关和它们的回放、`package.json` 和锁文件

## 验收

- `games/hang-on` 里 `npm test`、`npm run typecheck`、`npm run ip-check`、`npm run levels` 全过；v2 表里有这四关
- 老关的回放一份不变
- 用 git 推分支，开一个可以审的 PR（不是草稿），不合并；PR 里贴四关的截图、v2 表那几行、探针次数和最长人链。开 PR 前看 compare 只有上面这些文件
