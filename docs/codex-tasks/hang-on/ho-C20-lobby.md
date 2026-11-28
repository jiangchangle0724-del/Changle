# 任务卡 ho-C20 · 大厅两件小事：二维码别被挡，加「节日限定」

**负责**：Codex　**审查**：Claude Code　**分支**：`codex/ho-c20-lobby`　**前提**：无，从最新 main 开分支。

## 为什么

Steve 11-27 在 iPhone 上开手机局：大厅左上角的二维码被顶栏的 😀 键盖住一角（顶栏 😀 💨 🔊 EN 四个键一排，压在二维码右上角）。他还要节日关随时能玩：「专门开一个节日限定的选项给玩家」。

## 先读

- `AGENTS.md`、`games/hang-on/README.md`、`games/hang-on/CONTRACTS.md` 的「节日关契约」
- `games/hang-on/index.html` 约 270 到 285 行：手机局（`body.phone`、`body.short`）大厅的 `#lobby` 顶上不留空，卡片顶到最上面。原来大厅顶栏只有 🔊 和 EN 两个键，落在卡片右上角；11-25 加了 😀 💨，四个键一排就宽到二维码上了
- `src/host/main.ts` 的 `renderButtons`（`emoteBtn`、`fartBtn` 在 `localOn()` 时出来）、`onPhase`、`emoteFrom`（大厅里的表情挂在座位卡上，是功能，别去掉）
- `src/levels.ts` 的 `levelsFor`、`FEST_LEVELS`、`festLevel`；`src/fest.ts`；大厅难度那一排键怎么画、手柄上怎么跟（`src/net/protocol.ts` 的 `Menu`、`src/pad/view.ts`）

## 任务

1. **二维码别被挡**：手机局大厅里 😀 💨 出来的时候，卡片顶上让出一排键的高度，二维码、标题、难度键都不跟顶栏的键重叠。竖屏、横屏都要对。没有 😀 💨 的时候（电视局、没人用键盘加入），样子跟现在一样。表情、放屁键在大厅里照样能按。
2. **「节日限定」**：大厅难度那一排（简单、中等、困难）后面加一个「🎉 节日」（英文 Holiday）。选了以后关卡只有四个节日关（🎄 圣诞、🏮 春节、🎃 万圣节、🥮 中秋），用 ‹ › 翻。单人和「一起闯关」都能选；别的玩法（比谁先、坐不住、抢元宝、大团队）不出这个键。节日那几天，节日关照旧排在「简单」最前面，这条不变。星星、红包、成就照「节日关契约」现在的规矩，不改。手柄（手机局别人的手机、电视局的手柄）上显示的关名跟着变。中英文都有。
3. **契约和说明**：`CONTRACTS.md` 的「节日关契约」、`README.md` 各写一句节日限定怎么选。

## 输出（只改这里）

- `games/hang-on/index.html`、`src/host/main.ts`、`src/levels.ts`（需要时）、`src/net/protocol.ts` 和 `src/pad/*`（需要时）、相关的单元测试
- `games/hang-on/CONTRACTS.md`、`games/hang-on/README.md`
- 不动：`levels/`、`replays/`、`scripts/run-levels.mjs`、物理

## 验收

- `npm test`、`npm run typecheck`、`npm run ip-check`（0 处）都过；`npm run build` 之后起本地服务器（README 里写了怎么起），`npm run lobby-check`、`npm run phone-check`、`npm run link-check` 都过
- PR 里贴截图（用仓库里的 Playwright 无头浏览器，别控制这台电脑上的 Chrome）：
  - 手机局大厅三张：iPhone 15 竖屏（393×852，顶上安全区 59）、横屏（852×393）、iPhone SE（375×667）。二维码完整，跟键不重叠
  - 电视局大厅一张，样子没变
  - 选了「节日」的大厅一张（竖屏手机局），翻到第二个节日关一张
- 新加单元测试：选了节日那一档，`levelsFor` 给出四个节日关、顺序固定；别的玩法不受影响
- PR 里写：改了什么、怎么选节日关。开 PR 前在 GitHub compare 上确认 Files changed 只有上面这些文件，并写进 PR
