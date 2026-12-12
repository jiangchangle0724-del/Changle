# 随便 · 第 2 轮「一张一张刷」

## 先读

`AGENTS.md`、`docs/briefs/suibian.md`、`tools/suibian/README.md`、`docs/DESIGN.md`。

## 目标

在 `tools/suibian/src/client/ui/Table.tsx` 的 cards 阶段，现有店卡列表上面加
「列表 | 一张一张刷」（英文 `List | One by one`），用现有 Segmented，默认列表。

一张一张刷每次只显示一张店卡，复用 PlaceCard：

- 右滑，或点「想去」：现有勾选（`.approve` 的动作）。
- 左滑，或点「跳过」：不投票，下一张。
- 上滑，或点「否决」：现有否决卡，每人一张，用过按钮变灰。
- 刷完一圈显示「刷完了」和「回到列表」按钮。

手势用 pointer events，卡片跟手移动并微微旋转，只改 transform。拖过卡片宽度
30% 或快速一甩就飞出去，否则弹回原位。每个手势都必须有等价按钮，照顾不会滑的人、
键盘和读屏。系统减少动态时不飞不转，直接换下一张。

## 文件范围

只改以下六个文件（包括本卡，一起提交）：

- `tools/suibian/src/client/ui/Table.tsx`：切换与挂载组件。
- `tools/suibian/src/client/ui/SwipeDeck.tsx`：新组件。
- `tools/suibian/src/client/styles.css`：新样式只用 `var(--…)` token，通过 design 测试。
- `tools/suibian/src/client/i18n.ts`：所有新文字均有中英文。
- `tools/suibian/tests/e2e/table.spec.ts`：切到刷卡、点想去、切回列表核对勾选；再测跳过。
- `docs/codex-tasks/suibian/swipe-deck.md`：本任务卡。

## 规矩

投票逻辑不改，复用现有发送；点击区至少 44px，并排的 48px；动画只用 transform 和
opacity，时长、缓动用 token；不加依赖。

## 验证与交付

在 `tools/suibian`：

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright test
```

浏览器测试的本地服务由 `playwright.config.ts` 启动，见 README。不能下载浏览器时，
按 README 用 `PW_CHROME=1` 使用本机 Chrome。测试环境的配置、日志写到工作目录。

完成标准：全部测试通过；PR 标题以「随便:」开头，说明改动和测试，附一张
390×844 手机宽度截图。**不要合并。**

## 实现交接

- 默认仍是列表；刷卡是本机视图，不更改服务器协议或排名。
- 两种视图共用 Cards 内的投票处理及带轮号的 ballot 发送。刷卡的想去是幂等勾选，
  再看到已选的卡不会取消；列表保留原来的勾选／取消与否决／撤回。
- 跳过只推进本机索引。刷卡按当前排名走完全部店，切回后可在列表继续修改。
- 拖动只写 transform；取消、捕获丢失和不足阈值都会复位；快速甩动看最近的指针速度。
  控件和链接可以照常点，卡面允许双指缩放；页面在卡面外滚动。
- 否决用过或已经点好时阻止对应投票。减少动态时跟手、旋转和离场位移都停止；运行中
  更改系统设置也会停止位移。按钮保持原位，进度用 status 读出，刷完后聚焦结束标题。
- 浏览器用例还检查回弹、取消、三方向动作、短距离快甩、第二次否决被阻止、减少动态和
  结束后的返回。截图由该用例生成 `swipe-deck-390x844.png`。
- 本卡保留交接记录，以遵守用户仅修改这六个文件的范围；未另改 brief。
