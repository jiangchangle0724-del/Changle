# 任务卡 ho-G2 · 2.0 验收器：只认真难、真合作、不重样的关

**负责**：Antigravity（Gemini）　**审查**：Claude Code　**分支**：`gemini/ho-g2-v2-validator`　**前提**：无，从最新 main 开分支。和 `ho-C21`（Codex 做新物理）同时做，别动 `src/physics/`。

## 为什么

`docs/hang-on-2.0/design.md` 第 4 条。你写的 `research.md` 3.2 那六条铁律，现在落到验收器里：以后 2.0 的关（JSON 里 `"v2": true`）不够难、不是真合作、跟别的关长得像，CI 就红。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md`
- `docs/hang-on-2.0/design.md`、`docs/hang-on-2.0/research.md` 的 2.3 和 3.2
- `scripts/run-levels.mjs`（现在的查重：`CELL = 40` 的格子 Jaccard，约 172 到 200 行）、`scripts/probe.mjs`（`probeLevels`、`probeMultiLevels`）

## 任务

只管 `"v2": true` 的关，老关的规矩不变（第 1 条的查重例外，见下）。

1. **挪着比也不能像**：任意两关上下左右挪着比（步长 20 px，各 ±240 px），平台面的最大重合不超过 35%；机关种类和相对位置也比，不超过 40%。v2 关跟所有关比，比不过就红。老关之间比出来的，只在输出里列成警告，不红（那些关以后会重做或挪档）。
2. **安全平地封顶**：能站的平地（`ground`，上面没有危险）宽度加起来，困难档不超过关宽的 30%；除了出生台和终点台，单块平地不超过 260 px。
3. **真空隙、真高墙**：扣掉一切会动的、能挂的东西以后：
   - 两人关至少两处 460 到 700 px 的空隙（或 320 到 420 px 抓不住、带电的高墙）
   - 三四人关至少一处 750 px 以上的空隙（或 500 px 以上的那种高墙）
4. **人数反证、回放正证**：
   - 门全打开、拉杆全拉下，一个人的探针 300 次也过不去（0/300）
   - 四人关，两个人的探针 300 次也过不去
   - 两人关的回放里，至少 3 次一个人抓着另一个人、两人同时悬空
   - 四人关的回放里，至少有一次三个人以上连成一串（谁抓着谁连起来的最长那条）
5. **单人关乱按过不去**：单人困难关除了回放能过，探针乱按 200 次，过得去的不超过 5 次。
6. **检查点和死亡预算**：困难档检查点最多 1 个（长关 2 个），检查点之间至少 1100 px，每人死亡预算最多 3。

现在还没有 v2 关（新物理在 C21 里做，关在后面的卡），所以每条规矩都用测试里的小关（fixture）证明：一个违反就红、改对就过。抓人连成串用现在已有的抓队友（`grip.kind === 'player'`）来数，C21 加了手拉手以后照样能数。

## 输出（只改这里）

- `scripts/run-levels.mjs`、`scripts/probe.mjs`，新文件 `scripts/v2-rules.mjs`（或你起的名字）和它的测试（比如 `scripts/v2-rules.test.mjs`，接进 `npm test`）
- `games/hang-on/CONTRACTS.md` 加「v2 验收契约」，`games/hang-on/README.md` 一句话
- 不动：`src/physics/`、`levels/`、`replays/`

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`（0 处）、`npm run levels` 都过（老关一关都不红）
- PR 里贴：每条规矩一个违反的小关报出来的错；老关之间挪着比的警告名单（哪两关、重合多少）；`npm run levels` 改前改后各用了几分钟
- 开 PR 前在 GitHub compare 上确认只有上面这些文件，写进 PR；不合并，不推 main
