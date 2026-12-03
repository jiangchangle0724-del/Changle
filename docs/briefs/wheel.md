# 游戏 · 命运转盘（wheel）

对话名「游戏 · 命运转盘」。网址 changle.ca/g/wheel-of-fate。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

转盘上写满惩罚，可以自己改。转到什么做什么。

1 到 15 人。单机传一部手机，联机每人一部。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/wheel.ts`
- 单机画面：`site/src/games/WheelOfFate.tsx`
- 联机画面：`site/src/online/games/NetWheel.tsx`
- 两个画面共用的：`site/src/games/wheelUi.tsx`（格子颜色、字怎么塞进格子 `fitLabel`、改转盘的弹层 `SliceEditor`、把题卡顶到底部按钮上面 `liftAboveActions`）
- 内容：`site/src/data/wheel.ts`（默认格子；`untouched` 判断一格的字还是不是默认的）
- 大屏画面：`site/src/online/games/TvWheel.tsx`、`site/src/styles/tv-wheel.css`（大屏对话也在动，改之前看一眼 `docs/briefs/tv.md`）
- 现状一页：`docs/status/wheel.md`
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `wheel` 的那一项（共用文件，只改这一项）

## 测试

- `site/tests/engine.test.ts` 里的 `dice + wheel` 测试
- `site/scripts/local_check.py`（单机）
- `site/scripts/net_test.py`（联机）

## 定过的事

- 转盘上的惩罚格可以自己改，默认的格子在 `site/src/data/wheel.ts`。
- 12-02：改字不改效果。内置的格子只改字，id 和 kind 不变：「喝一杯」改成「喝一杯啤酒」还是罚一杯，「指定一人喝」改了字还是让选人，「真心话」改了字还是出题；只有「加一格」加出来的才是普通惩罚（自己喝一口）。设了自定义惩罚时，只有没改过字的内置喝酒格才显示成「自己罚」那套字（`sliceLabel`）。Steve 11-04 说按我的建议办。
- 12-02：单机只有真的转才算，规矩和联机一样（`MIN_TRAVEL` 270 度）：按「转一个」或者用手甩起来才出结果；点一下、慢慢拨只会让它回到一格上，并提示「再用力一点」。转着的时候手指按不停，结果亮着的时候拨不动（`disabled`）。
- 12-02：格子上的字按字本身定大小和截断，不看界面语言：有中文就按中文的号，拉丁字母按小一号、每个字算 0.52 em（在渲染出来的转盘上量过）。超出的截掉加「…」。默认格子的画面一个像素都没变。
- 12-02：改转盘的弹层按位置给 key，不按 id：打字时输入框不再丢焦点。空格子保存时丢掉，至少留两格有字的。联机、单机都要按「保存」才生效，关掉就不改。
- 12-02：一个人开的桌，转到「指定一人喝」「左右两人喝」就是自己喝一口，不再卡在选人（规则层改的，单机也一样）。
- 12-02：结果亮着时主人按「重置」，回到这个人的「转一个」，不再留一行空结果（和「改转盘」保存后一样）。

## 还剩什么

- 真心话 / 大冒险的题卡在矮屏幕上会被底部按钮挡住：现在题卡（和选人的名字）出现后自动往上顶到按钮上面（`liftAboveActions`）。竖屏的 iPhone SE、带浏览器栏的 iPhone 14 都试过了；横屏那一栏本来就能手动滚，没再管。
- 减少动态效果打开时，转盘还是转 3 秒多才停（`useTurntable` 是共用的，瓶子也一样）。要不要改成直接跳到结果，是全站的事。

## 交给别的对话

- 房间服务器（rooms）：轮到的人中途离开或改成旁观，`leave` 里拿不到他原来的座位，只能把转盘交给第一个座位，不是下一位。`dice`、`truth` 也一样。要修得在 `room.ts` 里把座位摘掉之前先告诉游戏，或者给 `api.next` 一个「他原来在哪」。
- 大屏（tv）：`TvWheel.tsx` 还是按界面语言截字（中文 6 个、英文 12 个）。可以换成 `site/src/games/wheelUi.tsx` 的 `fitLabel`（大屏字号 15.5 / 13.5，要传进去）。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-02 Wheel of Fate: only a real spin counts on one phone, a reworded slice keeps its effect, the editor keeps the keyboard, a table of one, reset mid-result, labels fitted by their own script, the card lifted above the buttons
- 2026-11-05 ui(C10): resume Wheel of Fate after a reload (#191)
- 2026-11-04 ui-C2：命运转盘接入底部动作区与玩家条 (#138)
- 2026-11-02 Watching, batch 2: Truth or Dare, Wheel of Fate, Seven Eight Nine and Rogue Thirteen on the big screen
- 2026-11-02 feat(games): one game shell for every game: the shared top bar, tonight's people, buttons by the thumb (UI plan A5) (#131)
- 2026-11-01 feat(games): a countdown under dares and king's commands that name a time (#108)
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-11-01 Small fixes from the play-test: unit price, the wheel's editor, sign-in and profile forms

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-04 单机、联机各在本地玩了一遍，列出 6 个没修的问题和「改字不改效果」的建议，Steve 让按建议做。
- 2026-12-02 6 个问题一个 PR 修完（上面「定过的事」），加了规则测试 `wheel: a table of one, a reworded slice, and reset mid-result`；默认画面前后逐像素比过，没变。开了 `docs/status/wheel.md`。
