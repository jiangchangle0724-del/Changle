# 游戏 · 命运转盘（wheel）

对话名「游戏 · 命运转盘」。网址 changle.ca/g/wheel-of-fate。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

转盘上写满惩罚，可以自己改。转到什么做什么。

1 到 15 人。单机传一部手机，联机每人一部。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/wheel.ts`
- 单机画面：`site/src/games/WheelOfFate.tsx`
- 联机画面：`site/src/online/games/NetWheel.tsx`
- 两个画面共用的：`site/src/games/wheelUi.tsx`（转盘本体 `WheelDisc`：格子、钉子、簧片指针、落格点亮；字怎么塞进格子 `fitLabel`；三套现成的转盘 `PRESETS`；改转盘的弹层 `SliceEditor`，带尺度开关；「让命运决定」`FateButton`；把题卡顶到底部按钮上面 `liftAboveActions`）和它的样式 `site/src/games/wheel.css`（随游戏加载，不进首页的下载）
- 内容：`site/src/data/wheel.ts`（默认格子；`untouched` 判断一格的字还是不是默认的）
- 大屏画面：`site/src/online/games/TvWheel.tsx`、`site/src/styles/tv-wheel.css`（12-03 起也用 `WheelDisc` 画盘面，只是不接手；大屏的壳是大屏对话的，改之前看一眼 `docs/briefs/tv.md`）
- 给 Codex 的卡：`docs/codex-tasks/wheel/`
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
- 12-02（深度优化，Steve：「我希望这是你见过最优质经验的游戏作品，大胆一点」）：
  - 转盘本体重画：格子有深浅（盘心暗、近边缘一道亮）、金属外圈、每格之间一颗钉子；指针变成底部带轴的簧片，钉子经过时顺着转向弹开再回来（直接跟着 motion value 改 transform，不走 React 渲染）。停下来那一格提亮并描一圈白边，整盘闪一下它的颜色（700 毫秒）。字在转盘静止时全部正着读：按静止位置决定左半边翻转，转的过程中不翻，停下再重排。
  - 自己写的格子是「要做的事」：转到它，盖章就写它的字（`say`），不再盖「喝一口」。联机、单机一样；放弃仍是认罚一口。
  - 三套现成的转盘一键换：经典（默认 10 格）、清醒局（不喝酒：真心话、大冒险、唱一句歌、学动物叫、夸左边的人、深蹲十个、模仿一个人、讲个冷笑话、免罪、再转一次，共 12 格）、猛局（酒多话少，10 格，免罪一格）。在改转盘的弹层顶上，点了只改草稿，按「保存」才生效。
  - 真心话、大冒险的尺度可选：温和 / 辣（转盘上有题卡格时才显示）。单机存在 `lazysusan.wheel.heat`，联机由主人定（`heat` 动作，只有主人；换尺度时牌堆清空重发）。辣的题用 `promptText`：设了自定义惩罚的桌看到不喝酒的写法。轮到谁那一行旁边有个红色「辣」标。
  - 指定一人喝：名字下面多一个「让命运决定」，随机指一个（不含转的人；两个人以上才有）。
  - 声音：甩起来一声风（`whoosh`）；全桌喝落格一声小锣，再转一次一声 pop；免罪的震动多两下。盖章仍是全站最响的一刻，别的都轻。
  - 减弱动态效果：转盘不再转三四秒，0.4 秒后直接落到那一格（联机每部手机各自看自己的设置：`useNetSpin` 加了 `still`）。
  - 横屏：转盘原来 `height: 100%` 多出顶栏那 46px，簧片被裁掉；`landscape.css` 里转盘自己那条规则改成 `calc(100% - 46px)`（联机 `- 106px`，留出表情行）。

- 12-03（第三轮，Steve：「我要这是你见过最惊艳的，超过市面上所有类似的软件」）：
  - 转的时候灯追着指针走：指针下面那一格经过时亮一下（`is-under`，直接改 class，不走渲染），快亮慢灭，像灯在追。真转的时候镜头推近 3.5%，盘子后面的灯池亮起来；停了再退回。
  - 落格的小戏：结果那行字用那一格的颜色；真心话 / 大冒险的卡片顶边一道那一格的颜色；全桌喝整屏呼吸一下那一格的颜色（`WheelPulse`，900 毫秒）；结果弹出带一点回弹。减弱动效时都不动。
  - 第一次进来：盘子上方一道弧形箭头画两遍（甩的方向），下面一行「用手指把转盘甩起来，或者按下面的按钮」；第一次真转完就记住（`lazysusan.wheel.taught`），以后不再出现。
  - 退出时的小结（‹ 打开的这局小结）多了「今晚的运气」：转了几把、转盘最偏心（免罪最多）、今晚最惨（自己喝最多）、害全桌喝最多、大冒险 / 真心话最多（`WheelStats`，随这局一起保存，刷新不丢）。
  - 我的转盘：改好的转盘可以起名存在这部手机上（最多 8 套，`lazysusan.wheel.mine.v1`），在改转盘里一键换、可删。联机主人的手机一样能用。
  - 大屏的转盘换成同一个 `WheelDisc`（钉子、簧片、追光、落格点亮），`.tvw-slice` 还在，大屏测试照跑。
  - 结果那行加了 `role="status"`，读屏会念。
  - 给 Codex 写了第一张卡 `docs/codex-tasks/wheel/wheel-C1-streaks.md`（运气连击的提示），Steve 的电脑连上时发给它。

## 还剩什么

- 真心话 / 大冒险的题卡在矮屏幕上会被底部按钮挡住：现在题卡（和选人的名字）出现后自动往上顶到按钮上面（`liftAboveActions`）。竖屏的 iPhone SE、带浏览器栏的 iPhone 14 都试过了；横屏那一栏本来就能手动滚，没再管。
- 运气连击的提示：卡在 `docs/codex-tasks/wheel/wheel-C1-streaks.md`，等 Codex 做。
- 想过没做：转盘分享链接（把一套转盘编进网址给朋友）、格子大小不等（稀有格）、免罪落格时一声更特别的响。

## 交给别的对话

- 房间服务器（rooms）：轮到的人中途离开或改成旁观，`leave` 里拿不到他原来的座位，只能把转盘交给第一个座位，不是下一位。`dice`、`truth` 也一样。要修得在 `room.ts` 里把座位摘掉之前先告诉游戏，或者给 `api.next` 一个「他原来在哪」。
- 大屏（tv）：12-03 起 `TvWheel.tsx` 用 `WheelDisc` 画盘面；盘子的样式在 `games/wheel.css`，随 TvWheel 一起加载。大屏的壳、侧栏、字号还是大屏对话的。
- 设计（design）：`useNetSpin` 多了可选的 `still`（减弱动态效果时直接落格），瓶子那边想要也能用。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-03 Wheel of Fate, round three: the chase light under the flapper, the camera and the lamp on a spin, the landing in the slice's colour, a first-time arrow, tonight's luck in the tally, my wheels, and the big screen on the same disc
- 2026-12-02 Wheel of Fate, the deep pass: a dish with pegs and a flapper, the landed slice lit, written slices as their own stamp, three ready-made wheels, mild or spicy cards, let fate pick, reduced motion lands at once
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
- 2026-12-02 第二个 PR 深度优化（上面 12-02 那一组）。初始画面变了（钉子、外圈、簧片），PR 加 `update-screenshots` 换 `game-wheel-of-fate.png` 的基准图。规则测试补了尺度和自写格子的章。
- 2026-12-03 第三个 PR（上面 12-03 那一组）。初始画面又变了（第一次的箭头和提示行），再换一次基准图。这个对话连不上 Steve 的电脑，Codex 等调不动，所以活自己做了，给 Codex 留了一张卡。
