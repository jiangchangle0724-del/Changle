# 任务卡 ho-C23 · 手机局：左手、右手键别挡住自己

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c23-pad-view`　**前提**：无，从最新 main 开分支。另一个 Codex 对话在做 `ho-C21`（`src/physics/`），别动物理。

## 为什么

Steve 11-28 晚上用手机局玩（截图在 `shots-1128/`）：

- 右边的「左手」「右手」两个大键、上面的道具键（速冻、拉面）、「召唤队友」把画面右边盖住了一大块，键还带毛玻璃，后面什么都看不清
- `2.jpg` 是太空的关：他自己的人在右下角，正好在两个大键底下，「我都看不到自己的人了」
- `4.jpg`、`5.jpg`：人跑到右边，也被道具键、手键盖住

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md` 里手柄和手机局的部分
- `pad/index.html`（`.grab` 两个大键、道具键、召唤队友、方向区的样式；有没有 `backdrop-filter`）
- `src/pad/view.ts`（手机局每部手机自己画画面：镜头怎么跟、关比屏幕小的时候怎么摆）、`src/pad/main.ts`、`src/render/stage.ts` 的镜头

## 任务

1. **键看得透**：两个手键、道具键、召唤队友不要毛玻璃，后面的画面要看得见：细边框、很淡的底，字照样看得清。按下去要有反馈。大小可以小一点，但拇指还是好按（不小于 48 px，手键比现在矮一些也行，你量一下写进 PR）。
2. **镜头别把自己的人放到键底下**：手机局每部手机的镜头，让自己的人待在键盖不住的那块（左边和中间，键的上面）：
   - 关比屏幕大、镜头跟人的时候，跟的中心往左、往上挪
   - 整关塞得下一屏、镜头不动的时候，画面整体往左让一让，或者缩一点，右边键那一条尽量不放要紧的东西
   - 实在躲不开（比如终点就在右下角），自己的人跑到哪个键底下，那个键就变得几乎透明
3. **电视局不变**：大屏的画面、电视局的手柄（不画画面的那种）都不动。
4. **契约**：`CONTRACTS.md` 手机局那段写一句镜头怎么躲键、键怎么变透明。

## 输出（只改这里）

- `pad/index.html`、`src/pad/*`、镜头需要时 `src/render/stage.ts`（只动镜头）、对应的单元测试
- `games/hang-on/CONTRACTS.md`
- 不动：`src/physics/`、`levels/`、`replays/`、`scripts/run-levels.mjs`

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`（0 处）都过；`npm run build` 后起本地服务器，`npm run phone-check`、`npm run link-check` 都过
- PR 里贴截图（仓库的 Playwright 无头浏览器，横屏 852×393 和 667×375 两种尺寸）：
  - 跟 `2.jpg` 同一关、自己的人在右下角：看得见人
  - 自己的人在关的最右边：看得见人
  - 少动画（reduced motion）下样子对
  - 电视局大屏一张，没变
- 开 PR 前在 GitHub compare 上确认只有上面这些文件，写进 PR；不合并，不推 main
