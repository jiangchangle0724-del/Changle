# 游戏 · 最佳称号（superlatives）

对话名「游戏 · 最佳称号」。网址 changle.ca/g/superlatives。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。现状一页看完在 [docs/status/superlatives.md](../status/superlatives.md)。

## 它是什么

一场颁奖夜。每轮一个称号（「群里永远不回消息」），给全桌最像的那个人；上台领奖，也要喝。最后拍一张大合照，每个人都有一个称号带走。3 到 15 人。

- **一起指**（单机默认）：手机放中间，灯牌上的称号降下来，数三下一起指人，点一下被指得最多的人。
- **悄悄投**（单机）：手机只传一圈，每人一口气把这一套 5 个奖投完，然后手机放中间，一个信封一个信封地拆。
- **悄悄投**（联机）：各自手机上投，投完每轮换一个人开奖。
- **偷偷问**：一个人偷看题、当众点名，被点名的喝一口才能看题，或者不看；所有题最后大合照时揭晓。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/superlatives.ts`
- 画面：`site/src/party/superlatives/`
  - 单机 `Superlatives.tsx`，联机 `NetSuper.tsx`，大屏 `TvSuper.tsx`（样式 `site/src/styles/tv-superlatives.css`）
  - `night/`：舞台的零件，三处共用，样式都在 `night.css`：`Theatre`（剧场、灯、幕布、纸屑）`Sign`（灯牌）`Cast`（站成一排的团子）`Count`（三二一）`Envelope`（信封）`Slip`（卡片正面）`Winner`（领奖台）`House`（台下的人、扔东西）`Finale`（大合照）`Words`（称号按词换行）`place.ts`（东西在舞台里的位置，按版面算，不按屏幕算：大屏是缩放的，旁观的手机还会横过来）
  - `parts.tsx`（几处共用的整段画面）、`last.ts`（每个人最后的称号、谁是全场最佳）、`flavor.ts`（揭晓时那一行花样）、`words.ts`（中文按词断行）、`sounds.ts`（自己合成的声音）、`art.ts`（图的名字）
  - `poster.ts`、`PosterSheet.tsx`：大合照和个人卡（1080×1440，带二维码 `?from=poster`）
  - `moment.ts`：每个画面开始时回到顶部；刚换上来的按钮 350 毫秒内不接受点击（防连点）
  - `seats.ts`：记住这局见过的座位，离桌的人还有名字和颜色
- 图：`site/public/art/v1/awards/`，脚本 `site/scripts/art/awards.py`；游戏卡的三张实拍和分享链接的大图 `site/scripts/art/superlatives_how.py`（docs/ART.md）
- 内容：`site/src/data/superlatives.ts`：195 个称号，6 个题库 `PACKS`（日常、饭桌、温村、职场、过年全家、辣一点 18+），默认开前三个；其中 10 个标了和喝酒有关，全家模式不出（`packsFor`、`defaultPacks`、`deckFor(packs, family)`）。辣一点是成人题库（Steve 2026-11-26）：一夜情、床上、前任这类，点到为止，不写露骨描写，不涉及未成年和强迫。
- 首页卡片 `site/src/games/registry.ts`、玩法三格 `site/src/games/rules/frames.ts`、长说明 `site/src/games/how.ts`：都是共用文件，只改 `superlatives` 那一项。联机画面的类型 `SuperView` 在 `site/src/shared/protocol.ts`。海报弹层的样式和别的游戏还在借的老样式在 `site/src/styles/party.css`。

## 测试

- `site/tests/engine.test.ts`：名字以 `superlatives` 开头的几组，都包在 `ownDice` 里（发牌的洗牌次数随题库长度变，不能影响后面靠随机数的别家测试）
- `site/scripts/party_test.py superlatives`：一起指、悄悄投、偷偷问（单机）、小屏和横屏八个人、联机一整局、联机偷偷问
- `site/scripts/watch_test.py zh superlatives`：大屏和只看的手机
- `site/scripts/watch_players_check.py superlatives`：只看的人不在台上、不在名单里
- Safari：PR 打 `ios-look` 标签，苹果的 iPhone 模拟器会拍 `superlatives-film`、`superlatives-envelope-film`、`superlatives-photo` 三段（`site/scripts/ios_scenes.mjs`）；本机也能装 Playwright 的 WebKit 先看（信封没拆时露出里衬就是这样发现的）

## 定过的事

- **颁奖夜**（2026-12-22，Steve「要最惊艳」）：画面是一个剧场，不是一张张卡片。每个人整晚都是自己颜色的骰子团子：站台上、坐台下、上领奖台、进合照。
- **单机默认一起指**：不用传手机，三秒一轮。悄悄投改成传一圈投完一整套（原来 6 个人 8 个奖要传 48 次）。
- **默认 5 个奖**（5/8/12），一局大约 10 分钟。
- **信封**：手指往上拉，卡片跟着手指走，松手会缩回去，拉过三分之二或者快速一甩就出来；点一下信封或「拆开」也行。出来以后停一下给人念（单机 1.2 秒，联机 2.2 秒），再往上飞走，得奖的人从那里掉下来。
- **联机开奖**：投完票进 `open` 阶段，每轮换一个人开奖（`opener`）。他的手指每 80 毫秒发一次 `pull`，服务器只转发不存盘（`api.fx` 加 `api.quiet()`）。名单只给开奖的人看，别人和大屏拿到的 `winners` 是空的，所以是他先知道、念出来。16 秒不拆服务器自己拆；7 秒没动静主人可以帮他拆。
- **往台上扔东西**：玫瑰、爱心、鼓掌、番茄、拖鞋。单机点自己的团子；联机点屏幕任何地方（得奖的人不能扔）。联机动作 `throw`，每人最快 70 毫秒一次，数进 `threw`。
- **印章**：不再揭晓 2.6 秒后就盖住得奖的人。单机按「XX 喝一口」才落；联机主人按（`toast`），没人按 9 秒后自己落；最后的全场干杯 15 秒。落过以后主人的按钮才变成「下一个奖」。
- **每个人都有称号**（`last.ts`）：得过奖的拿票最多的那个；没得过的依次看「差一点就拿奖」「读心术大师」「全场气氛组」「零差评」，剩下的发安慰奖，不重样。拿两个奖以上、最多两人并列才算全场最佳。
- **得票那一行**（`flavor.ts`）：平票 > 同一个人连拿 3 个 > 全票（得奖人自己除外）> 一票险胜。全票时不列别人的票，免得「全票通过」旁边写着「Jay 1」。
- **全家模式**：没有辣一点，没有和喝酒有关的称号，首页标「全家可玩」（2026-12-22）。联机跟主人的手机。
- 自定惩罚：按钮、印章、说明都跟着变，不出现「喝」。
- 每张选票带选票号（`ballot`）：手机锁屏回来那一秒投的票带着旧号，服务器不算。
- 得奖的人揭晓时离桌：还是得奖者，名字颜色照旧，大合照里也有他；不再给他落印章。
- 换题、自己出题：有人投票（或指人、点名）之前都行。自己出的题只显示一种文字。
- 单机存进度：私密的画面（选票、只给一个人看的题）存成它前面那道幕布。
- 只看的手机把大屏画面缩小显示，横过来时手机的横屏排版不能套到它身上：`night.css` 里按屏幕大小写的规则都带 `:not(.is-tv)`。
- 舞台高度用 `--vh` 算（iPhone 的 Safari 只有 664 高）；顶上有断网、旁观的横条时 `--vh` 变小，舞台让出位置。

## 还剩什么

- 主持人念题的声音（中英文）：要 Steve 听过再定。iPhone 上浏览器自带的语音会停掉音乐，得用录好的。
- AI 按这桌人出称号：走现有的 AI 路由（`/api/ai`），受每月上限管。
- iPhone 网页不能震动，信封的「咔哒」只有安卓有。

## 交给别的对话

- 全站设计：惩罚印章 `.stamp-layer` 是对话框但没有名字，axe 报 `aria-dialog-name`（`components/PenaltyStamp`）。
- 房间（联机框架）：
  - 顶栏「这桌」按钮的读屏名字不含上面显示的人数，axe 报 `label-content-name-mismatch`（`NetFrame.tsx` 的 `.table-btn`）。
  - 底部表情按钮高 42px，规矩是 44（`online.css` 的 `.react-btn`）。
- 全站设计（游戏壳）：底部动作区的按钮一换，原位置的新按钮会接到连点的第二下（`moment.ts` 里 `useFreshTapGuard` 是本游戏自己的挡法）。别的游戏也会遇到，放进壳里更好。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-22 最佳称号：颁奖夜（剧场、信封、往台上扔东西、大合照和海报、单机默认一起指、联机轮流开奖、大屏同一套舞台、全家模式）
- 2026-11-26 最佳称号：偷偷问模式（Paranoia），单机、联机、大屏
- 2026-11-26 最佳称号：颁奖典礼多一张能发群里的颁奖海报
- 2026-11-26 最佳称号：辣一点改成 18+ 成人题库，加 28 条
- 2026-11-26 最佳称号：揭晓花样（平票、连拿三个、全票、一票险胜、获奖感言）和颁奖典礼的读心术奖
- 2026-11-26 最佳称号：题库（日常、饭桌、温村、职场、过年全家、辣一点），联机开局主人选题库和几个奖，称号加到 168 个
- 2026-11-20 最佳称号：单机先选人再按「投好了」、单机也能换题和自己出题、称号加到 94 个

- 2026-11-11 最佳称号：主人等印章落下再翻页、票记在选票号上、每个画面回到顶部、底部按钮防连点、八人计数一行、离桌的得奖者还在、单机颁奖典礼全场干杯
- 2026-11-05 ui(C10): resume Superlatives votes and awards (#196)
- 2026-11-04 Merge pull request #157 (a seat that just watches is never counted as a player)
- 2026-11-04 Merge pull request #149 (watching: every game's own big-screen view)
- 2026-11-04 Merge pull request #141 (one phone: the winner's stamp no longer lands on the next award)
- 2026-11-04 refactor(party): the pass curtain can leave its button to the shell's bottom bar (#164)
- 2026-11-04 ui-C2：最佳称号接入底部动作区、玩家条和轮次 (#143)
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-10-31 Players' figures in the lobby, King's Game, Superlatives and Undercover

## 记录

- 2026-11-02 建档案。
- 2026-11-04 全面试玩（单机、联机、大屏，中英文，手机尺寸），列出 7 个小问题。
- 2026-11-11 7 个都修了，一个 PR。
- 2026-11-20 复查：全部测试在最新 main 上通过，没发现新 bug。做了三项升级（见「定过的事」）。交给别的对话的四条（房间三条、游戏壳一条）还没人做。这次对话没连上 Steve 的电脑，都在云端做的。
- 2026-11-26 Steve 让看 GitHub 和网上的同类游戏，借鉴着深度优化。GitHub 上只有几十行的小作业；有东西的是 Jackbox 的 Role Models（投中大多数得分、最后拼一个总称号）、几款 Most Likely To 应用（分类题库、自定义题、情侣模式）、桌游圈的变体（Paranoia 偷偷问、同一个人连赢三轮换人、全票/平票、两指投票、获奖者申辩）。Steve 选了四项：题库、颁奖海报、揭晓花样 + 读心术奖、偷偷问模式。分四个 PR 做完（#842 题库、#848 揭晓花样和读心术奖、#855 海报、偷偷问见最近的改动），中间加了一个 #850 把辣一点改成 18+ 成人题库（Steve 说原来的不够辣）。
- 2026-12-22 Steve：「完整的扫描，找出问题……迭代大升级……我希望这是你见过世面的最惊艳的产品」。扫描出的老问题：单机 6 个人 8 个奖要传 48 次手机；揭晓是平的，2.6 秒后印章就盖住得奖的人；联机的按钮和票数条被表情栏挡住，得奖的人画了两遍；一起指没有真的倒数；典礼是一张被截断的名单，没得奖的人只有「今晚低调」；海报是 emoji 名单，没有二维码；偷偷问不管自定惩罚都写「喝一口」；没管全家模式。都在这次改版里改了。Codex 的额度到 12-26 才恢复，WorkBuddy 的钥匙报 401，所以全是自己写的。
