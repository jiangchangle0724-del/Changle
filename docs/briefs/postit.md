# 游戏 · 额头便利贴（postit）

对话名「游戏 · 额头便利贴」。网址 changle.ca/g/post-it。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

每个人额头上一张便利贴，别人都看得到，只有你看不到。轮流问是非题，猜错喝一口，最后一个没猜出来的喝一杯。一部手机就举到额头上，大家给提示。

2 到 15 人。单机：手机举到额头上，竖着横着都行，整块屏幕是一本便利贴，低头撕下来算猜对，仰头翻过去算跳过；25 本词分经典、派对、世界三类，圣诞和过年当季排最前。

## 文件

全部在 `site/src/party/postit/`，除非另写。

单机（2026-12-22 重做，纸的手感）：
- `Postit.tsx`、`postit.css`：流程。选词 → 换人 → 举起来 → 3 2 1 → 猜 → 时间到 → 这轮的便利贴墙 → 看谁头上最高
- `paper/`：会弯的纸，自己写的 WebGL，没有用库。`shaders.ts` 怎么弯和打光，`engine.ts` 画，`peel.ts` 怎么撕，`pad.ts` 一整本（撕、翻、跟着头或手指动；没有 WebGL 时是平的），`ink.ts` 马克笔写字和排版，`faces.ts` 每张上写什么
- `head.ts`：额头在干什么（举稳了没有、低头、仰头、横着竖着），纯计算，有测试
- `HeadsStage.tsx`、`heads.css`：举在额头上的那块屏幕
- `Shelf.tsx`、`shelf.css`：滑着选的便利贴本
- `Haul.tsx`、`Podium.tsx`、`notes.tsx` 和各自的 css：便利贴墙、头顶一摞、小便利贴和额头贴着便利贴的团子
- `poster.ts`、`PosterSheet.tsx`、`poster.css`：战报（带 changle.ca 二维码）
- `feel.ts`：纸的声音和震动。`words.ts`：一晚上不重复出词。`art.ts`：图和每本词的颜色
- 字体 `paper/marker*.woff2` 由 `site/scripts/marker_font.py` 从霞鹜漫黑裁出来，词里加了新字要重跑（`tests/postit.test.ts` 会说缺哪个字）
- 图由 `site/scripts/art/postit.py` 画，见 `docs/ART.md`

联机和大屏（2026-12-22 重做，同样的纸和团子）：
- 规则（在房间服务器上跑）：`site/src/shared/engine/games/postit.ts`；数据 `PostitView`、`PostitClue` 在共用的 `site/src/shared/protocol.ts`
- `NetPostit.tsx`、`net.css`：写、问、答、猜、判、结束。`parts.tsx`：手机和大屏共用的（谁戴着什么、举的牌子、已经知道的）
- `WriteNote.tsx`、`write.css`：在便利贴上写、画、打字或随机，贴到下一位额头上。`scribble.ts`：画的东西压成一小段字；`paper/scribbled.ts`：再画出来
- `Reveal.tsx`、`reveal.css`：猜中以后自己把便利贴撕下来
- `site/src/data/postitQuestions.ts`：78 张是非题牌，按已经知道的出下一手
- 主人选随机的词从哪本出：`DeckPicker.tsx`（就是单机那排本子加一本大杂烩）
- `TvPostit.tsx`，样式 `site/src/styles/tv-postit.css`
- `setup.css` 没有东西用它了，要删先问 Steve

内容：`site/src/data/postit.ts`（联机随机发的 `NOTES`、判断猜对的 `guessMatches`、25 本词 `HEADS_DECKS`）。中文词里的 `｜` 是可以换行的地方。
首页卡片：`site/src/games/registry.ts` 里 id 是 `postit` 的那一项（共用文件，只改这一项）。

## 先读

- `HANDOFF.md` 的 Add a party game 和 House rules
- `docs/DESIGN.md` 的游戏壳一节

## 测试

- `site/tests/postit.test.ts`：低头仰头、出词、字体、手画的便利贴；`site/tests/engine.test.ts` 里名字以 `postit` 开头的：联机规则
- `site/scripts/party_test.py postit`（单机和联机）
- `site/scripts/watch_test.py zh postit`（大屏）、`site/scripts/watch_players_check.py`（只看的座位）
- 动作感应只能在真手机上试。本地用假的传感器读数测过：竖着、横着两个方向、锁定旋转和不锁定、放平、减弱动效

## 定过的事

- 只有一部手机时举到额头上，大家给提示。
- 2026-11-04 Steve 同意按这些修：
  - 中途入座的人发一张随机便利贴，直接加入。写便利贴的时候入座，排到链子的最后。
  - 每个人的轮数一样。别人都猜出来了、还少一轮的人有最后一次机会：猜错或放弃喝一杯（不先喝一口），猜对谁都不喝。
  - 别人都走了、只剩一个人还在猜，谁都不喝。
  - 每局「再来一局」换下一个人先问。
- 游戏结束以后，主人不能再「算猜对」（那杯已经喊出去了）。
- 「我是猫」「I am a cat」这样整句猜也算对：先去掉「我是」「是不是」「吗」「I think I'm a」「right?」这些话再比。中文名字不拆（只狼不是狼）。
- 单机没有动作感应时：点屏幕下半边算猜对，上半边跳过，和低头、仰头一样（往下撕、往上翻也行，电脑上按上下键）。左右两边对举着手机的人是反的，所以不用。
- 单机的词按屏幕大小写到最大，英文词不拆开，中文长词只在标了 `｜` 的地方换行。
- 单机 25 本词，三类：经典、派对、世界。世界类只放这个文化出名、受欢迎的东西：吃的、地方、节日、电影、名人，不拿人开玩笑。有点辣只到约会和夜生活，不露骨，家庭模式不出现。平时的词一个词只在一本里；圣诞和过年两本可以和别的重（`words.ts` 保证一晚上不出两次）。
- 2026-12-22 Steve 要大升级（「最惊艳的产品」），由我定做法。单机定的：
  - 整块屏幕就是一本便利贴，颜色跟着词走。低头撕、仰头翻；还没到算数的角度时，纸已经跟着头翘起来。
  - 低头仰头从这个人自己的平常姿势算起（各 36 度），不从笔直算起；回到平着才算下一次。
  - 换人那一屏的按钮才要动作感应权限，不在倒数时弹。举到额头上、拿稳 0.65 秒自己开始倒数。
  - 时间到的那个词也贴在墙上，算没猜出来，点一下可以改成猜对（低头算错了也这么改）。
  - 能暂停；来电话、切出去自动暂停。暂停时不露出词。
  - 结尾大家头上的便利贴一起往上长，最高的赢；最矮的 2.4 秒后罚。只有一个人（没写名字）时不排名。
  - 不做整屏设置：默认能直接玩，按钮上面一行改时间（45、60、90、120 秒）。
- 2026-12-22 联机和大屏定的：
  - 面对面玩为主：问题大声问、答案大声猜，手机只记。不方便说话的可以点牌、打字。
  - 猜：点「我要猜」，大声说，大家点「就是它」或「不对」，两个人说了就算（只有一个别人时一个就算）；一半一半算猜的人对。打字猜还是服务器自己比，画的便利贴比不了，交给大家判。
  - 六成的人回答了、多数说不是：8 秒后自动换人（最后一次机会除外），按钮上看得到还剩多久。
  - 问过的、答案是什么都留着，换回来还在。是非题牌跟着已经知道的走，不出问过的，也不出已经有答案的。
  - 戴着的人收不到自己那张（字和画都不发到那部手机），大屏在猜中以前只显示问号。
  - 换人以后第一秒的「是/不是」不算（那一下是答上一个人的）。
  - 每轮回到页首，正在问的人和要按的按钮都在第一屏。墙上的小便利贴是图片不是按钮，不然共用外框会把页面往下滚去照顾它们。
  - 主人的「不等了」在自己写完、或时间过半以后才出现。
- 服务器把整桌的状态每次都重新发一遍：拿便利贴的内容比，不拿对象比，不然别人贴一张，正在重写的人就会被打断（2026-12-22 修过）。
- 测试里新加的 postit 测试不动共用的随机种子（`sameDice`），不然后面戏精大赏的测试抽到的人会变。
- 2026-11-05 Steve 要：联机时主人可以选「随机来一个」和到时间没写的便利贴从哪组出。默认还是大杂烩（`NOTES`：人物、动物、东西），也可以选单机的 19 组之一。写便利贴的时候和一局结束时能选，玩的时候不能；已经贴上的不变；再来一局还用这组。词组里的词如果大杂烩里也有，别的叫法照样算对（孙悟空也能猜美猴王）。
- 大屏上写便利贴时，选了别的组，就写在「几张写好了」那一行后面（大杂烩不写）。不另起一行，免得字压到下面的小人。

## 现在

- 2026-12-22 单机重做上线（#1926）：纸、25 本词和各自的玩具、选词架、便利贴墙、头顶一摞、战报。
- 2026-12-22 联机和大屏重做（分支 `claude/postit-online`）：手写便利贴、是非题牌、大声猜大家判、线索、自己撕下来揭晓、整桌战报；大屏同样的纸和团子。
- 11 月的设计改版（#235，分支 `claude/postit-design`）被这次取代。

## 还剩什么

1. 回放：前置摄像头录大家给提示的样子（自愿，只留在手机上）。
2. 自己写一本词，或者让 AI 出一本。
- 在真手机上试：举起来自动开始、低头仰头的灵敏度（`head.ts` 的 `NOD`、`TIP`、`LEAST`）、iPhone 上的动作权限、声音和震动。
- 英文名 Post-it 是 3M 的商标，要不要改名等 Steve 定。

## 交给别的对话

- 平台 · 首页与上线：#182 的合并提交（0102e18）改了 `site/src/shared/` 和 `site/src/data/`，Cloudflare 却没有构建 changle-rooms，合并提交上只有 Cloudflare Pages 和 been-there。之后 #184 合并时才部署上。要查一下 Workers Builds 那边为什么这次跳过了（build watch paths，或者是不是和紧接着的合并撞了）。
- 平台 · 全站设计：
  - `site / visual` 的 game-superlatives 截图对比时好时坏：main 上 #178、#180 两次是红的，#171 和 #182 是绿的。不碰最佳称号的 PR（比如 #183）也会因为它显示失败，重跑一次可能就过。
  - 联机底部的表情按钮高 42，不到 44；桌号按钮的读屏名字不含屏幕上的人数（axe 的 label-content-name-mismatch）。两处都在共用的 NetFrame。
  - 单机游戏壳横屏时，`.game-body` 能滚动、里面却没有能按的东西（比如结果页），axe 报 scrollable-region-focusable（GameShell）。
- 游戏 · 戏精大赏：`engine.test.ts` 里 those who watched get on stage next 靠共用随机种子的顺序，前面多一个抽随机数的测试就会失败。建议这个测试自己定种子。
- 游戏 · 真心话大冒险、游戏 · 最佳称号：`watch_players_check.py` 里这两段在 main 上失败。只看的手机现在显示大屏画面，脚本还在找手机画面。便利贴这段 #182 里已经改好。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-11-05 (#209) 额头便利贴 online: the host picks the deck the notes nobody writes come from
- 2026-11-05 (#185) 额头便利贴 on one phone: 13 new decks on three shelves (Party, World)
- 2026-11-05 (#197) ui(C10): resume Post-it behind its curtain
- 2026-11-05 (#183) 额头便利贴 on one phone: hold it upright or sideways; the word turns, the nod is read either way
- 2026-11-05 (#182) 额头便利贴 online: the question stays, late arrivals play, everyone gets as many turns
- 2026-11-04 ui-C2：额头便利贴接入底部动作区与玩家条 (#145)
- 2026-11-03 A seat that just watches is never counted as a player: the bottle, the lists, the scores and the counts
- 2026-11-03 Watching, batch 3: King's Game, Never Have I Ever, Post-it and Freeze Dance on the big screen
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-10-31 Players' figures in Truth or Dare, Post-it, Limbo and Freeze Dance

## 记录

- 2026-12-22 单机合并上线，在 changle.ca 上中英文各走了一遍。联机和大屏接着做完：2、3、4、5、9、15 人，中英文，320 到 1280 宽，横屏、平板、减少动态、没有 WebGL 都拍下来看过。
- 2026-12-22 Steve 要用最新的模型全面扫一遍、大升级。单机、联机、大屏都玩了一遍拍下来，发现家庭模式还能选有点辣、词会重复、倒数在手机举起来之前就开始、画面是一块平的黄色。先做单机。
- 2026-11-02 建档案。
- 2026-11-04 全面检查：单机、联机 2 到 15 部手机、大屏，中英文、竖屏横屏都玩了，找到联机 5 个问题、单机 4 个问题和几处小问题。
- 2026-11-05 全部修好，开了 #182、#183、#185。仓库改名为 jiangchangle0724-del/Changle，这个对话接上了新名字。
- 2026-11-05 Steve 说合并 #182、#183，#185 加截图标签，联机随机也要能选词组。合了 #182、#183，#185 的基准更新了，开了 #209。
- 2026-11-05 Steve 说先合并再做设计。#185 的截图检查两次卡在 GitHub 装字体超时，第三次过了，合并。#209 合 main 时和 #185、#197 有冲突，解决后合并。开始做设计改版。
