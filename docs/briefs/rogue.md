# 游戏 · 流氓十三张（rogue）

对话名「游戏 · 流氓十三张」。网址 changle.ca/g/rogue-thirteen。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

一张圆桌，每人是一个骰子团子，轮流从中间抽牌，A 到 K 每张都有一条规矩：指定喝、陪酒、WC 票、摸鼻子……
每张牌是一个小剧场：牌上的团子演这条规矩。

2 到 20 人。单机一部手机放中间，联机每人一部，能投到大屏。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/rogue.ts`
- 内容：`site/src/data/rogue13.ts`（每张牌的规矩，`line` 是牌上那一口气念完的话；别的玩法在 `VARIANTS`，查当前玩法用 `ruleFor(rank, house)`；几个人算人多是 `MANY`，快慢两套时长在 `PACE`，等人喝多久在 `REST_MS`）
- 单机画面：`site/src/games/Rogue13.tsx`；联机画面：`site/src/online/games/NetRogue.tsx`；大屏：`TvRogue.tsx`。联机和大屏共用 `rogueOnline.ts`（`useOnlineTable`：谁坐哪、牌在哪、灯照谁）和 `rogueColors.ts`（团子的颜色就是座位自己的颜色）
- 三个画面共用的零件（`site/src/games/`）：
  - `rogueTable.tsx` 圆桌和一圈人（点人就点座位），`rogueDeck.tsx` 牌堆和下拉抽牌，`rogueBig.tsx` 立在桌前的大牌，`rogueHand.tsx` 留着的牌那一排
  - `rogueCards.tsx` 牌面牌背，`rogueArt.ts` 哪张牌用哪张图、颜色，`roguePlaces.ts` 图的位置（`rogue.py` 生成，别手改）
  - `rogueRound.tsx` 单机的三个小游戏（逛三园、抢数字、逢七过）和圆盘上的钟，`rogueParts.tsx` 选园子、选起点、点脸
  - `rogueDrinkers.tsx` 罚单上在喝的团子
  - `rogueTrio.tsx` 上家、下家那几张牌底下的三个人（上家、抽牌的、下家，谁喝谁红）
  - `countOff.tsx` 报数排座位的那一屏（单机、主人的手机、别人的手机、大屏四种样子），还有人多时点人用的格子，哪个游戏都能用；样式 `count-off.css`（前缀 `rgq-`）；声音 `countVoice.ts`。联机的报数从 2027-01-02 起是房间的（`online/table/Count.tsx`，规矩在 `rooms.md`「座位和真人一样」）；`rogueSeats.tsx` 是这个游戏的团子和第一张牌前那块「报数」
  - `rogueLady.tsx` 罚单上的小姐（按钮、动作、台词气泡、亲一下），`rogueLadyVoice.ts` 她的声音，`rogueLadyLines.ts` 台词（`scripts/rogue_lady.py` 生成，别手改；录音是 `scripts/rogue_lady_voices.ts` 录的，要花钱）；大屏的是 `tv/TvLady.tsx`，样式 `rogue-lady.css`
  - `rogueSnatch.tsx` 抢票：一人半边的画面、声音、单机的计时；联机的在 `online/games/rogueSnatchNet.tsx`，大屏的在 `TvRogue.tsx`（`Fight`），样式 `rogue-snatch.css`（前缀 `rgf-`）
  - `rogueTape.ts` 放录音的（主持人和小姐共用：一个文件里存很多句，谁说话另一个就停）
  - `rogueCup.tsx` 国王杯：桌上的金杯（倒、满、倒扣）和牌上那句话；规则在 `rogue13.ts` 的 `CUP`、`cupNow`
  - `rogueHouse.tsx` 玩法单子，`rogueLog.tsx` 牌谱和结算，`rogueTitles.ts` 结算的称号，`rogueReport.ts` 战报图，`rogueCamera.tsx` 真拍照（开镜头、快门、红圈、存成拍立得），`rogueEye.ts` 定格那几秒盯着看哪里动了，`rogueShake.tsx` 摇一摇，`rogueSounds.ts` 音效，`rogueWarm.ts` 提前下载图和声音
- 样式 `site/src/styles/`：`rogue-card.css` 牌，`rogue-table.css` 桌子和人，`rogue-play.css` 单机页和共用的，`rogue-sheets.css` 几张单子，`rogue-net.css` 联机，`rogue-drinkers.css`，`rogue-cup.css` 国王杯，`rogue.css` 只剩照片，`tv-rogue.css` 大屏
- 图：`site/public/art/v1/rogue/`（2.2 MB；`card/` 每条规矩一张，`shade/` 影子，`seat/` 十五色团子的几种表情，`garden/`，`round-table`、`crown`，国王杯的 `goblet-0` 到 `-3`、`-over`、`pour`，抢票的 `pass`），代码画的：`site/scripts/art/rogue.py`、`rogue_table.py`（用法和 docs/ART.md 一样；杯子是 `rogue_table.py goblet`，位置跟桌子用同一只眼睛算的，`CUP_AT`、`CUP_W` 和 `rogue-cup.css` 要一起改）
- 小姐的图：`site/public/art/v2/rogue/lady/`（六套动作，每套 24 帧一张大图，一套 0.4 MB，要用哪套才下哪套），2 的新牌面在 `v2/rogue/card/buddy.webp`；`site/scripts/art/rogue_lady.py` 画的（`strip` 先看小样，`move` 出成品，六套要半小时）。旧的 `v1/rogue/card/buddy.webp` 还留着，没人用了
- 主持人的声音：`site/src/games/rogueHost.ts`（什么时候说、谁的手机说），`rogueHostLines.ts` 和 `site/public/sounds/rogue/host-*.mp3` 是 `site/scripts/rogue_voice.py` 生成的，别手改
- 录音：`site/public/sounds/rogue/`（来源和处理写在那里的 README）
- 首页那张卡上的三张照片：`site/public/art/v1/how/rogue-*.webp`，`site/scripts/art/rogue_how.py` 从真游戏里拍的（`site/src/games/rules/frames.ts` 里 `rogue` 那一段）；分享链接带的图 `site/public/og/rogue-thirteen.png` 也是它拍的
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `rogue` 的那一项（共用文件，只改这一项）
- 小姐在共用文件里的几行：`PenaltyStamp.tsx` 的 `company`（谁能请上来、她站的地方，字和按钮让位的动画），`GameShell.tsx` 传过去，`online/Overlays.tsx`（联机的按钮），`online/useTableSounds.ts`、`tv/moments.tsx`、`tv/penalty.tsx` 各一两行
- 人多那次在共用文件里加的：`PenaltyStamp.tsx` 的 `watch`（别人的罚单：安静地铺在桌子上，不响不震不红）和 `doneWord`（按钮上写轮到谁），`online/Overlays.tsx`（只有这个游戏走这两条），`shared/engine/api.ts` 和 `room.ts` 的 `placed`、`sit`、`drank`（报完的座位整个房间都记得，别的游戏也用得上；喝完了告诉游戏）
- 共用文件里为它加的几行：`store.tsx` 的 `swapPlayers`（现在是真心话大冒险在用），`GameShell.tsx` 的 roster `hidden` 和 `figure`，`PenaltyStamp.tsx` 的 `figure`，`online/Overlays.tsx`、`tv/moments.tsx`（罚单上换成喝酒的团子；下一张牌一抽，别人的罚单让开）

## 测试

- `site/tests/engine.test.ts` 里名字以 `rogue` 开头的和「小姐」那条；`site/tests/rogue-lady.test.ts`（每句台词都有录音和动作，不喝酒的桌子听不到酒字；录音没到、读不出来、卡住时会再要一次）；`site/tests/rogue-eye.test.ts`（照相机看不看得出谁动了）
- `site/tests/visual/rogue-fight.spec.ts`：单机抢一次票（竖着、横着）、抢跑一次，CI 每次都跑
- `site/tests/visual/rogue-crowd.spec.ts`：十几个人一桌，报数（竖着、横着）、上家下家的牌停住等人看、罚单上写着轮到谁、点人用格子，CI 每次都跑
- `python3 site/scripts/rogue_eye_sim.py 130 <种子>`：几百段假的定格（假人、聚会房间、手抖、噪点），数一数圈对多少。要改 `rogueEye.ts` 开头的门槛，先跑它
- `site/scripts/ios_touch/rogue.mjs`：苹果的 iPhone 模拟器里真手指点小姐，听她出没出声；`rogue-fight.mjs`：抢一次票，看两个半边铺没铺满、拍哪边算哪边、页面有没有被放大；`rogue-crowd.mjs`：七个人，抽一张 J，再从「玩法」里重新报数（GitHub 上 `gh workflow run ios-touch.yml --ref <分支> -f only=rogue-fight`，仓库公开时免费；Mac 有时排不到，或者慢到手指按不动，过一会儿再要）
- `site/scripts/local_check.py`（单机）、`net_test.py http://127.0.0.1:5173/ rogue`（联机）、`watch_test.py http://127.0.0.1:5173/ zh rogue`（大屏）。后两个要开发服务器（`npm run dev`，它们读 `window.__room`），网址末尾要有斜杠；2026-12-22 两个都全过

## 定过的事

牌和桌（2026-12-22 起，替掉 11-18、12-02 的牌面、牌堆和弃牌堆）：

- 牌面是首页那种 3D 玩具：每条规矩一个团子在演（照相机举着相机、WC 票坐在马桶上票被人拽住、上家伸手往左推），图能伸出牌框。换了玩法，图跟着换；桌上自己写的规矩用通用的那张。
- 圆桌转着坐：单机时抽牌的人永远在最前面，联机时自己在最前面。往右轮：下家在屏幕右边，上家在左边。名字是按打字、进房间的顺序来的，不是按坐的顺序，所以第一张牌前能报数排座位（见下面「人多的时候」；12-22 的「点两个人换位置」让它替掉了）。
- 每人一个颜色，就是全站那个（单机按名单的第几个，`lib/people.ts`；联机是座位自己的 `seatColor`），跟人走，换位置不变。被罚的团子会喝、会晕；上一副被罚最多的戴王冠打下一副。
- 桌沿一圈是十三种牌各剩几张（灯灭一盏少一张，抽到的那种亮一下）。右上角那个数是剩几张，点开是牌谱。
- 抽牌往下拉（2026-11-25 Steve 定的，手感还在）：按住顶上那张往下拉，牌跟着手指变大，过 70 像素松手才翻；没到位弹回去，快甩一下也算；拉的时候页面不动。底部「抽牌」按钮和键盘也行。

人多的时候（2027-01-01，Steve 跨年派对回来：「我发现人多之后玩起来就很混乱，比如左边右边都很不明确，节奏有点快。玩的很混乱」）：

- **J、Q、8 不再说左右**：叫「上家喝」「下家喝」「上下家喝」（在你前面抽的、后面抽的），网上常见的玩法也这么叫。牌底下直接画出三个人，喝的那个红着，主持人也这么念；罚单上写「某某 的上家」。代码里 id 还是 `left`、`right`、`sides`。
- **报数排座位**（第一张牌前；6 个人以上提醒得大一点，人少只有一行小字）：第一个人是一号，坐他右手边的是二号，一个一个来，主持人跟着喊「一号！二号！」。联机每人按自己的手机，屏幕上问「谁坐在某某右手边？」，不是你就不按；两个人同时按，后到的不算；按错了自己能退；主人能替没拿手机的人点，也能「就这样坐」。在线的都报完就自动坐好。单机一个一个点，或者手机往右传、自己点自己。座位单机记 12 小时；联机从 2027-01-02 起是房间的事：大厅里报过，进来就照着坐，这里报的别的游戏也认（房间按顺时针存，这个游戏往右轮，`seatsOf` 倒一下）。
- **来晚的人**：排过座位的桌子，新来的人自己手机上先问一句「谁坐在你左手边？」，点一下就插到那个人后面；不知道就排最后，只问一次（房间的 `late`、动作 `beside`，在哪个游戏里都一样）。有人换了位置，打到一半也能重新报数：「玩法」最底下，两张牌中间，轮到谁还是谁。
- **只有被罚的人手机变红**（不分人多人少）：写一个大大的「你」。别人的手机只安静地看到谁在喝、为什么、下一个是谁，点一下就收起；自己欠的永远排在别人的前面；手上正有牌要处理（在点人、在说、在抢）的那部手机，别人的罚单不去挡它。别人的只显示最新的一张；上一张牌的罚还没落、下一张就抽了（老网页会），先落再翻新牌（`Api.land`），不会盖在新牌上。大屏照旧大大地喊。
- **慢慢来**（6 个人以上自动，`MANY`；开局那行字或「玩法」最底下能换，联机主人定，单机手机记住）：牌多停一会儿，罚的人点了「我喝了」才轮到下一个。没人点也不会卡住：一口最多等 12 秒，全场 15 秒，干杯 20 秒（`REST_MS`）；喝的人点「等会儿」就不等他；下一个人等了 5 秒能按「不等了，我先抽」。单机的罚单按钮写着「喝完了，轮到 某某」，牌也不会自己走。照相机、摸鼻子、抢票只能在两张牌中间用。三个小游戏的钟也慢一半。补点上一次欠的「我喝了」不算数，桌子还在等这张牌的（引擎 `drank` 的 `at`）。
- **一直看得到轮到谁**：「轮到 某某」底下写「下一个 某某」，没轮到的手机上写「还有 4 个人到你，下一个是 某某」。
- 九个人以上点人换成一格一格的（`RING_MAX`），手指点得准。
- 那天晚上还有一个真的错：有人锁屏时，牌上写的人和被罚的人不是同一个，轮到谁也跟着错，下一个人的手机抽不了，只有主人能替。房间会跳过睡着的手机，屏幕没跳；现在屏幕听房间的（`RogueView.next`）。9 个人睡 3 个试过：以前 8 张上下家的牌错 5 张，52 张里 25 张只有主人抽得动；改完一张不错。

少点几下（2026-12-22；人少，或者选了「快一点」）：

- 单机：说清楚就完的牌（自己喝、左右、国王、全场）亮 2.3 秒自己走到罚单，点一下牌就快进；要动手的牌才有按钮。罚单点掉就是下一个人，没有「下一位」。
- 联机：下一个人直接抽，等于前一张完了，谁都不用先按。别人的罚单在新牌出来时自己让开（自己的那张留着，欠的还是要点）。
- 指定的牌有「随便点一个」，转一圈停在谁就是谁。
- 牌自己的罚等牌亮完才落（`PACE` 的 `told`），大家先看清楚是什么牌。抢数字也是先亮牌 2.4 秒（慢慢来 3.6 秒）再开抢（引擎 `opens`），不然抽牌的人先看到先抢。
- 洗牌和抽第一张分开了（引擎 `shuffle` 动作）：洗完先看到戴王冠的人，下一个人自己拉第一张。老手机在空牌堆上发 `draw` 还照旧两件一起做。
- 联机时主人看不到抽牌人的选项，除非那部手机 12 秒没动静或掉线，才能替他按。

一部手机当裁判（2026-12-22，之前单机只问「谁输了」）：

- 逛三园：灯照到谁谁说，说完点中间的大圆，时间越来越短（8.5 秒减到 4 秒），到点灯在谁身上谁喝；「重复了」罚刚说完的。
- 抢数字：手机放中间，喊「抢」才拍自己的小人，最后一个喝，抢跑也喝。
- 逢七过：按数字或「过」，按错、按慢都喝。

技能（留着的牌，摆在下面一排，谁的牌角上是谁的脸）：

- 单机：点牌就用，持牌人喊、谁拿着手机谁点。联机：自己的牌能点，WC 票谁都能点。还没人抽到 WC 票时没有「上厕所」按钮。
- 照相机、摸鼻子一张牌一次（2026-11-13，Steve 真机玩过定的），用过变灰；换人或再抽到重新有一次；新一副清零。陪酒、神经病不限次。WC 票持票人第一次免罚，别人先罚再去，或者抢（见下面「抢票」）。
- 照相机真的拍（2026-12-02）：定格 3.5 秒到点自动拍，照片只在拿牌的手机上，不上传。「谁动了」20 秒不点算没人动。大屏的快门声和闪光也在到点那一刻（2026-12-22 对齐）。
- 快局（2026-12-22，Steve 点头做的）：一副只用半副牌，黑桃和红桃，每个点数正好两张，十分钟上下。开局前「抽牌」上面那行字里选，抽了第一张就锁住，下一副照旧（换不换都行）；单机记在手机上（`changle.rogue.quick`），联机主人定、只管这一局。不用随机抽 26 张：那样有的点数会没有，K 也说不准有几张。国王杯在快局里是第一张 K 倒、第二张 K 喝，杯子一次倒得多一点（`KingsCup` 的 `per`）。
- 照相机会圈出谁动了（2026-12-22）：**镜头开了才定格**（第一次手机要问权限，以前 3.5 秒在问的时候就走完了）；喊完 0.9 秒开始看，到快门为止；动得最多的地方在照片上用红笔圈出来（第二名有第一名六成也圈），主持人在那部手机上喊「抓到了！别想赖！」。它只指地方，**罚谁还是拿牌的人点**。说不准（镜头开得太晚、手机一直在晃）就不圈，照老样子问「谁动了」。不认人、不下载模型、照片和画面都不出手机。
- 存下来的照片是一张拍立得：白边、红圈、底下一句「说了别动。」（没人动是「一个都没动。」）。
- 牌还亮着、小游戏进行中，技能按不了。
- 陪酒：被罚的人喊一声，持牌人一起喝（单机写在罚单上，联机是按钮）。
- 每个技能一个音效（2026-11-11 第二版，Steve 定的）。陪酒是小姐在说话（见下面「小姐」）；她的录音还没下好时，用以前那声真人的「hello」顶一下（2026-11-25，freesound CC0）。不用手机自带的语音：iPhone 上会把页面的音乐掐掉还不一定回来（WebKit 218815、273511）。

抢票（2026-12-31，Steve：「可不可以设置厕所牌可以被别的玩家抢」）：

- 有人拿着 WC 票、票还没用，别人就能抢。两个人比手快：随机等 1.4 到 4.2 秒，屏幕喊「抢！」，先拍的拿票，输的喝一口；没喊就拍算输。都没拍，票不动，没人喝。
- 每个人对同一个拿票的人只能抢一次（`tried`，"谁>谁"）；票换了人，对新的人重新有一次。用掉的票不能抢；再抽到 8 全部清零。没开抢之前点 × 不算用掉这一次。
- 8 的默认玩法就是它（id `snatch`，牌面是绿团子来拽票）。老规矩还在「玩法」里，叫「抢不走的票」（id `wc`，牌面、台词都是原来的）。
- 单机：点那张票，点要去的人，没票的有「先喝」和「抢票」。手机放两个人中间，一人一半，远的那半倒过来；两个人都按一下「准备好就按」才开始等。横着拿时两半并排、都正着。那一层挂在 `body` 上（横屏时游戏里的东西会被收成一列）。结束的画面等手停了 0.6 秒才走，不然还在拍的手会把罚单拍掉。
- 联机：别人那张票下面写「抢票」。拿票的人手机上有 12 秒选「接招」或「让给他」，不理就算让，没人喝。两个人的手机各拍各的，别人的手机和大屏一起看。拿票的人手机不亮着时不能抢。
- 联机比的是**各自手机上从看到「抢」到拍下去的毫秒**，不是谁的消息先到，网慢不吃亏；先到的那个等后到的 0.7 秒。一样快算守住。引擎动作 `snatch`、`take`（`no` 是让）、`slap`（`ms` 或 `early`），时长都在 `SNATCH_MS`。
- 抢的时候全桌停：不能抽牌、不能用票、主人不能改 8 的玩法；小游戏进行中不能抢。
- 声音：等的时候是不变速的心跳（听不出什么时候喊）。没有大屏时两个人的手机有鼓点，主持人只在来抢的那部手机上说；有大屏全在大屏。主持人四句在 `host-*-wc.mp3`。

主持人报牌（2026-12-22）：

- 牌一翻出来他就念：是什么牌、怎么做，不用凑过去看手机。三个小游戏他也喊：快抢、抢跑了、时间到了、说错了；一副打完、新的一副也说一句。中英文各一套，界面是哪种语言就说哪种。
- 桌上有自定义惩罚时换一套说法，一个「喝」字都没有。换了玩法的牌也有自己的词；桌上自己写的牌他说「你们自己定的规矩，看牌」。
- 一桌只有一个声音：单机就是那部手机；联机有大屏时大屏说（得先点一下开声音），没有大屏时抽牌那个人的手机说。
- 说清楚的牌等他说完才落罚单；手点快进他就闭嘴。
- 跟着顶栏的声音开关走，「玩法」单子最底下还能单独关（`changle.rogue.host`，每部手机自己记）。
- 声音是 Kokoro（开源，Apache-2.0）说的，和木头人蹦迪一个做法，音调往上提了一点，像团子。改词、换人见 `public/sounds/rogue/README.md`。

小姐（2026-12-24，Steve：「陪酒的声音还不够性感，多设几句台词；别人在喝的时候有一个叫小姐的选项，点了之后小姐会说一些助兴、让喝酒的人开心的话，可以搔首弄姿一些」；2026-12-26：「小姐不需要一直出现。只有抽到牌的玩家可以当小姐」）：

- 2（陪酒）的牌面换成她：旗袍、牡丹、红唇、举杯眨眼。翻出来她先打招呼（五句轮着来），主持人等她说完才念牌。有人喊陪酒时她应一声（三句）。
- **小姐就是抽到 2 的那个人**（2026-12-30 上线）。没人拿着 2，罚单上就没有「小姐」；拿着 2 的人自己被罚、全场一起喝，也没有。她头上的气泡写着「小姐 · 名字」。
- 单机：别人被罚时，「继续」左边是「小姐」，下面一行小字是那个人的名字。点一下，她从旁边扭着走上来，说一句、换一个姿势（眨眼勾手指、摇扇子、撩头发、飞吻、跳舞、举杯），在喝的团子跟着开心；飞吻会落在脸上，印子留到罚单收起。按钮变成「再来一句」，十六句说完一轮才重复。「继续」随时能点，她话说一半也停。罚单上那行字从「点“小姐”，某某 来陪着喝」变成「某某 陪着喝」，收起罚单后两个人的团子一起喝。
- 联机：「小姐」只在拿着 2 的那部手机上（别人的罚单在那部手机上多留几秒）。在喝的人手机上是「喊陪酒：某某」，一按，某某就作为小姐出场说一句，也陪着喝一口；喊过之后他能再点「再来一句」。旁边看的人没有按钮，全桌手机和大屏一起看到同一句。房间只认这两种人（动作 `lady`、`buddy` 带的 `line`，事件 `lady`：`pid` 是谁当小姐，`by` 是谁的手机点的）。只有一处出声：有大屏是大屏，没有就是点的那部手机。
- **一定要让人听见**（Steve 2026-12-26 在他的 iPhone 上：「我听不到这些声音，线上也没有」）。录音没问题：苹果模拟器（iOS 26.5、27）自己的解码器每一份都读得出来，也够响。以前第一下点得比录音快就没声音，而且不会补；读不出来也没人知道。现在：有人一拿到 2 就把录音下好；没到就等它，最多八秒，到了再说（飞吻跟着重来）；丢了、卡住了再要一次，还不行就记到后台「出错」；这一句真的没放出声，气泡里有一个静音的小喇叭。iPhone 会因为别人一条通知把网页的声音弄没了、还说自己在放（`core.ts` 开头写的那几个毛病），全站只在安静二十秒后才重新开一次，这张桌子从来没有那么安静，所以每一轮完了、她开口之前，没别的声音时停一下再开（`refreshIfQuiet`，约 0.1 秒）。
- 桌上有自定义惩罚时，她不说「喝」「酒」，也不举杯。全家模式没有她。
- 按钮写「小姐」，没写「叫小姐」：这三个字在微信里容易被当成违规内容，封的是整个域名。字能在网站上长按改（改字）。
- 声音是 MiniMax `speech-2.8-hd`，用 Steve 的账号录的（2026-12-24 问过他，他说「用」；试音加全部录完一共约 0.19 美元）：中文 `wumei_yujie`（妩媚御姐），英文 `English_AttractiveGirl`。每句在哪停、在哪笑、在哪叹气写在 `scripts/rogue_lady_voices.ts` 的 `DIRECTED`，屏幕上的字不带这些。上午先上线的是免费的 Kokoro（`rogue_lady.py` 不带 `--from`），像念台词，换掉了。
- 飞吻跟着录音走：「来，亲一个」那句，手一直贴在嘴上，录音里亲出声的那一下（中文第 2.5 秒，英文第 2.2 秒，`rogueLady.tsx` 的 `SMACK`）才吹出去。重录这句要重新量。

国王杯（2026-12-22，Steve 答应做的）：

- K 的另一种玩法，**默认不开**，原来的规矩一条没动。桌上站一个大空杯，每张 K 往里倒一点自己的酒；这副牌**最后一张 K** 整杯喝掉（看牌堆里还有没有 K，不是数到第四张，所以中途才打开也对）。杯子是空的时候抽到最后一张 K，就照老规矩干自己的。
- 开局前「抽牌」上面有一行字（经典玩法 / 国王杯 · 换），点开是国王杯和主持人两个开关，再往里是十三张牌的玩法单子。第一张牌一抽就收起来；一副新牌开始前又有。联机只有主人看得到这行字，换了全桌都换。单机手机记住选过什么。
- 杯子每倒一次换一种颜色，越来越不像能喝的东西。只剩一张 K 时杯子发光、发抖；喝完了倒在桌上，这副牌剩下的时间都躺着，下一副重新站起来。
- 桌上有自定义惩罚时不倒酒：每张 K 先不罚，往杯子里攒一次（杯边写 ×2），最后一张 K 攒了几次罚几次（罚单上 ×3，次数也按几次算）。
- 最后一张 K 的牌有自己的画面（空杯子扣在头上，图 `cupAll`），罚单上的团子捧着金杯喝（`seat/*-cup`），一副打完还有个称号「一口闷」。
- 主持人的四句在单独的文件里（`host-*-cup.mp3`），只有开了国王杯才下载。

牌谱、结算、战报：

- 牌谱是一墙小牌，角上是抽的人的脸，点一张看谁抽的、谁喝的。只记牌自己的罚，技能罚的不写在牌上（算进每人的次数）。
- 一副打完单子自己弹出来：酒王在台上，其他人各有一个称号（坑人高手、自己坑自己、道具大户、滴酒未沾……，`rogueTitles.ts` 从牌谱里读）。「洗牌，下一副」单机谁都能按，联机是下一位和主人；使劲摇手机也行（0.7 秒内四下，门槛在 `rogueShake.tsx` 开头）。
- 战报是这张桌子的一张海报（1080×1920），人都坐在上面，底下二维码带 `?from=poster`。

换玩法（2026-11-26 Steve 选的四样之一）：

- 「玩法」单子里每张牌翻着选，图和字一起换；单机谁都能换、手机记住，联机只有主人能换。每张牌还能自己写（名字、怎么玩、谁受罚四选一）。
- 押韵、分类、举手、摸地、真心话是「桌上玩，玩完点出输的人」（kind `judge`）。问题大师、定规矩和神经病是同一个技能换了说法。技能牌不换主人，一张牌换走了技能就收回来。

其他：

- 联机逛三园的判罚：抽牌人（或主人）能罚正在说的，也能罚刚说完的（2026-11-11）。逢七过不能从 7、14、17 起头。手机不在线的人不参加抢数字和摸鼻子。
- 单机底部按钮换了意思之后 450 毫秒内不接第二下（一直在拇指底下）。
- 刷新了还在（`Kept`，版本 2）：停在一副牌的末尾，回来还是那张结算。
- 省动效：不眨眼、不转桌、不飞牌，只剩淡入淡出；声音都在。
- 桌子以外不许横向滚；`.app:has(.rgp)` 用 `overflow: clip`，灯光才不会把页面撑宽。

## 还剩什么

- 下次人多的时候再看：慢慢来会不会太慢（一张牌连喝带抽 15 秒上下；`rogue13.ts` 的 `PACE.slow`、`REST_MS`），几个人开始算人多（`MANY` 6），报数要不要变成每次开局都先来一遍。
- Steve 真机试：下拉的手感（`rogueDeck.tsx` 的 `PULL` 70、`FLICK` 0.55）、人少时牌自己走的快慢（`rogue13.ts` 的 `PACE.quick`）、三个小游戏的快慢（`rogueRound.tsx` 开头）、摇一摇的门槛、iPhone 上照相机第一次问权限、红圈圈得准不准（假人的模拟里动一只手那么远的 97% 圈对，真人没试过；门槛在 `rogueEye.ts` 开头，`SOMEBODY` 大一点就不那么爱圈）；主持人的声音喜不喜欢（机器听写核对过每一句，人耳还没听过；换声音改 `rogue_voice.py` 的 `HOST`，中文一百种可选）。
- 小姐的声音：12-24 给 Steve 的那页试听他手机上没声音（网页里的录音在 Claude 的 App 里放不出来，页面还不说），12-30 换成一段视频发给他（中文 A、B、C，英文 1、2、3），线上是「中 A 英 1」。以后给他听声音，发视频。他要是挑别的：在 GitHub 跑「rogue lady voices」，参数 `--take zhC,en2` 这样（一种语言约 0.05 到 0.09 美元，先告诉他），下载产物，把 `rogue_lady.py` 里的 `TAKE` 加一（换文件名：手机把声音留四个小时，旧录音配新的秒数会说错话），再跑 `rogue_lady.py --from <文件夹> --take zhC,en2`，画面不用动。
- 抢票等真人玩过再看：等多久喊、4 秒没拍算没人拍、12 秒接招，合不合适（`rogue13.ts` 的 `SNATCH_MS`）。
- Steve 的 iPhone 上还听不到的话：先问翻牌、主持人报牌的声音听不听得到，再看气泡里有没有那个静音的小喇叭（有，就是录音没放出来，后台「出错」里有原因；没有，就是手机这一头：音量、蓝牙、投屏）。
- 可以接着做的：客人的帽子（`shared/looks.ts` 的 `HATS`）戴到桌边的团子头上。国王杯要不要改成默认，看 Steve 玩过之后怎么说。

## 交给别的对话

- 平台 · 全站设计（声音）：`core.ts` 多了一个 `refreshIfQuiet`：没有声音在放时才停一下再开。全站自己的那次要等二十秒没人出声，一直有响动的游戏等不到；别的游戏可以在一轮结束时调一下。
- 平台 · 首页与上线：发布后旧文件就没了，开着的页面第一次要用时整页会刷新。卧底、尤克、DJ、流氓十三张都各自补过一次（把要用的先下好），根治是发布时把最近一天的旧 `/assets/` 文件一起带上（文件名带指纹，不会撞；构建时从正式网站的清单里取回来，过一天再丢），以后哪个游戏都不用再操心。急的是存图的弹窗 `components/PictureOut`：`lib/handOut` 点了才去下，发布过后在微信里就弹不出来，图存不了。流氓十三张自己提前下了（`rogueWarm.ts`），别的用 `handOut` 的游戏还没有，在 `handOut.ts` 里统一提前下最省事。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2027-01-01 Rogue Thirteen: the table waits for the drink on this card, not for an older one, and the others see only the latest
- 2027-01-01 Rogue Thirteen with a crowd: who sits next to whom, one thing at a time, and only the drinker's phone goes red
- 2027-01-01 Rogue Thirteen: with phones asleep, the card names whoever really drinks, and the next player can draw
- 2026-12-31 Rogue Thirteen: the bathroom pass can be snatched: two people, half a screen each, and the faster hand has it
- 2026-12-30 流氓十三张: 小姐 is whoever drew the 2, and she is heard
- 2026-12-26 ios touch: 流氓十三张, a finger asks 小姐 over and she has to be heard
- 2026-12-24 Rogue Thirteen: 小姐 speaks with a voice of MiniMax's, and her blown kiss leaves when it is heard
- 2026-12-24 Rogue Thirteen: a way to record 小姐 with MiniMax voices
- 2026-12-24 Rogue Thirteen: 小姐, whom anyone can have over to whoever is drinking: a voice of her own, twenty-four lines, six moves; the 2 is her
- 2026-12-22 Rogue Thirteen: the king's cup, a golden goblet on the table that every king pours into and the last one drinks; one line above the first card to choose it
- 2026-12-22 Rogue Thirteen: a host who calls the cards out loud and referees the rounds, in Chinese and English; its card shows the real table
- 2026-12-22 Rogue Thirteen made over: thirteen cards that act out their rule, a round table everyone sits at, one phone that referees the rounds, the same table online and on the TV, a deck's end with a title for everyone
- 2026-12-02 Rogue Thirteen: a smaller deck on short phones; each rank's form has ids of its own
- 2026-12-02 Rogue Thirteen: a rank can play a way the table writes itself: a name, a line, who pays
- 2026-12-02 Rogue Thirteen: a deck's recap draws a picture to share: the tally, the crown, a code to scan
- 2026-12-02 Rogue Thirteen: the camera card takes a real photo on the holder's phone, kept only there
- 2026-12-02 Rogue Thirteen: each kind of card has its moment as it turns up: the king's horns and gold, the ace's crack and ring, a round's drum roll and knock, everyone's wave and ripples, a power's stamp
- 2026-12-02 Rogue Thirteen: the court cards wear emblems, the ace its halo, the paper its grain, the turn its sheen
- 2026-11-26 Rogue Thirteen: every rank can play another way, chosen on the rules sheet
- 2026-11-26 Rogue Thirteen: shake the phone to shuffle when the deck has run out
- 2026-11-26 Rogue Thirteen: the deck runs out: the log opens by itself as the deck's recap, and deals the next deck
- 2026-11-26 Rogue Thirteen: the pile opens the deck's log: what is left of each rank, and who drew and drank each card
- 2026-11-26 Rogue Thirteen: the shuffle sprays and gathers, the deck drops in, the screen stays on
- 2026-11-25 Rogue Thirteen: pull the top card down to draw it, and a real woman's hello for the buddy
- 2026-11-18 Rogue Thirteen: a real table, with the game's own deck, a stack, a pile, the powers as cards and a riffle
- 2026-11-13 Rogue Thirteen: the camera and the nose go once per card, not on a cooldown
- 2026-11-11 Rogue Thirteen: the powers' sounds, take two, and a minute's rest for the camera and the nose
- 2026-11-11 Rogue Thirteen online: the used pass says so, sevens never starts on a seven, a phone that is away sits out the grab and the nose
- 2026-11-11 Rogue Thirteen online: the garden's judge can name the one who just finished, not only the one speaking
- 2026-11-11 Rogue Thirteen online: the camera and the nose wait while a timed round is on
- 2026-11-11 Rogue Thirteen online: the camera's judgement has a deadline, so a holder who walks away can't freeze the table
- 2026-11-11 Rogue Thirteen: the five powers can be used on one phone, and each has a sound of its own
- 2026-11-11 Rogue Thirteen, one phone: a quick double tap on the bottom button is one step, not two
- 2026-11-05 ui(C10): resume Rogue Thirteen after a reload (#192，Codex)
- 2026-11-04 ui-C2：流氓十三张接入游戏壳（#139，Codex）：按钮到底部，加玩家条
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-11-01 Site: fix layouts that broke on small and sideways phones
- 2026-11-01 One phone: a double tap no longer skips a player; the blank plays on the undercover's side

## 记录

- 2026-11-02 建档案。
- 2026-11-04 查了一遍：游戏壳迁移（#139）做完了，这里的「还剩什么」就此清空；查出上面那一串联机问题和单机点两下连走两步，都是现有测试没盖到的。
- 2026-11-11 Steve 说开修，另加两条：单机也要能用技能，每个技能一个专属音效。先修单机点两下，再做单机技能和音效，然后联机的四个 PR（照相机时限、小游戏中不许按技能、逛三园判罚、小修）。六个 PR 一个接一个叠着，按顺序合。共用文件动了这几行：protocol.ts 的 Fx 加了 trouble、buddy；room.ts 的 buddy 发一个 fx；useTableSounds.ts 和 tv/moments.tsx 里 camera、nose、wc 三行改成新音效，加了 trouble、buddy 两行。
- 2026-11-11 Steve 听了第一版音效：陪酒改成诱惑女声说 Hi，WC 票改成冲厕所，其他的更搞笑些；冷却要加；然后合并。第七个 PR 叠在第六个上，七个一起按顺序合。本地联机测试要先 `VITE_ROOMS_URL=ws://127.0.0.1:8787` 再起网站，不然本地网页连的是线上的房间服务器，新规则测不到（这次踩过一回）。
- 2026-11-11 22:27 七个 PR（#326 #328 #329 #331 #333 #345，加早先的 #319）按顺序合进 main，网站和房间服务器都部署了，线上单机试过技能按钮和冷却。合之前先把整摞叠到当天的 main 上本地跑过 CI 的几步：没冲突，只有 main 自己带的两个问题（打碟的测试、首页预算，11-13 时都已经好了）。
- 2026-11-13 Steve 在真机上玩了，说照相机、摸鼻子应该一张牌只能用一次，不是冷却。改成一次（引擎 `used`，两个画面、规则卡和说明都改了），冷却的 `ROGUE_MS.cool` 删了。
- 2026-11-18 Steve 发来另一个对话（藏在人群里）用 /find-skills 找到 5 个 GitHub 技能的截图，要流氓十三张也来一次大升级；问过后定了只做画面和手感，规则不动。那 5 个技能里 threejs 的四个对口三维游戏，和这个二维牌桌不沾边，game-feel 讲的那套（蓄力、回弹、落地的分量）直接照着做了，都没装。换掉了 `components.css` 里旧的 `.pcard*` 那一块（只有这个游戏用），新样式都在 `rogue.css`。首屏变了，PR 加 `update-screenshots` 标签换了基准图。
- 2026-11-25 Steve 要两样：陪酒换成网上找的真人女声、妩媚一点；抽牌改成往下滑、松手才看到牌、滑的时候页面不动。声音在 freesound 挑的（搜索页对脚本不开放，走的标签页；候选都用 whisper 听过一遍再选），CC0。六个测试脚本里抽牌那几行改了：单机的点底部「抽牌」按钮，联机的用 `pull_deck` 拖。首屏的药丸从「抽牌」变成「下滑抽牌」加箭头，又换了一次基准图。另外从这次起每次收尾也写 `docs/status/rogue.md`（十行以内的现状）。
- 2026-11-26 Steve 要看看 GitHub 上有没有类似的开源项目，借思路深度优化。看了 Kings Cup / Ring of Fire 一类的牵牌喝酒游戏（OwenKDuffy/KingsCup、kabirseth4/deck-of-fire-client、frontend-rob/ring-of-fire、fernandomema/drinking-game、The-Huginn/party-game）和 pakastin/deck-of-cards 牌库。能借的：deck-of-cards 的洗牌（每张牌各自飞出再收回）和发牌入场；喝酒类 app 常有的牌谱、剩牌统计、每张牌可换玩法（自定义牌组）、一副牌打完的结算、摇一摇。问过 Steve，四样玩法都要，分几个 PR 做：先手感和工程（#836），再牌谱和剩牌、结算页、摇一摇洗牌，最后每张牌可换玩法（动引擎最多）。
- 2026-11-26 牌谱和剩牌做了（第二个 PR）。引擎加了 `log`（每张牌：牌、谁抽、罚了谁）和视图里的 `stock`（每种牌剩几张，从牌堆数，不靠日志，老房间也对）；技能的罚单改走 `penPower`，不记在牌上。单子用 `src/ui/Sheet`（新组件库的）。共用文件动了 `protocol.ts` 的 `RogueView`（加 `stock`、`log` 两个可选字段）。CI 的截图是开局那张，没有弃牌堆，基准图不用换。#844 合了。
- 2026-11-26 结算页做了（第三个 PR）：就是牌谱那张单子在牌堆空了时自己弹出来，多一段结算和两个按钮，没有另做一页。引擎加 `tally`（`pen` 和 `penPower` 都计），视图多一个可选字段。联机整副牌跑过一遍（3 部手机，52 张，4 分钟）：三部都弹，抽牌的和主人有「洗牌，下一副」，发了牌全收起。#852 合了。
- 2026-11-26 摇一摇洗牌做了（第四个 PR）。本地用合成的 devicemotion 事件试的（Playwright 的 Chromium 没有真感应器）：牌没发完摇了没事、一下短促的磕不算、持续摇才洗；真机的手感 Steve 得试，门槛在 `rogueShake.tsx` 开头（`SHAKES`、`WINDOW_MS`、`SPAN_MS`，和 `useMotionWatch` 的灵敏度 0.25）。顺带发现 Chromium 153 起 `DeviceMotionEvent.requestPermission` 不从点击里调会回 `prompt`，`sensors.ts` 的 `enableSensors` 会把它当拒绝——蹦迪、Limbo 都是从按钮里调的，不受影响，但谁想「自动开」会踩到。#858 合了。
- 2026-12-02 Steve：「对整个游戏继续进行深度的优化，我希望这是你见过最优质经验的游戏作品，大胆一点」。排了六步：牌面重画 → 每张牌的仪式（声、光、震）→ 照相机真的拍照 → 一键战报长图 → 自己写玩法 → 小屏横屏省动效体检。第一步：J、Q、K 不再是框里一个大字母加小图标，改成自己画的徽记，上半张画一次、转过来当下半张（小丑帽三只角带铃铛加菱形、冠冕加玫瑰、王冠加交叉权杖，珠宝用游戏色）；A 是一枚大花加光环；纸面加了一层极淡的颗粒（SVG feTurbulence，只在大牌上，小牌不加）；翻牌时一道光从牌面扫过（`.rg-sheen`，省动效时不动）。#1122 合了。
- 2026-12-02 第二步，每张牌的仪式（`rogueSounds.ts` 的 `stingOf`、`playSting`，`rogueCards.tsx` 的 `.rg-moment`）：按牌问的事分五种——国王三声铜管加金光和金色火星、A 一声鞭响加一圈白光、3/4/7 和判输的牌一段渐快的鼓点收在一记通鼓加牌敲两下、全场喝一阵上扬的风加三圈涟漪、普通罚一口两声木头轻响；技能牌还是各自的音效，牌角的徽章盖章式弹出。每种配一组震动（安卓才有）。单机和联机的手机都放（翻过来 0.46 秒时），大屏只有画面没有声（大屏的声音归大屏对话）。省动效时只有声音。#1132 合了。
- 2026-12-02 第三步，照相机真的拍照（`rogueCamera.tsx`）：点「拍照」，这部手机的摄像头（先后置，角上按钮换前置）在拍立得框里打开，定格的 3.5 秒就是摆姿势的时间，到点快门响、闪一下，把框里那个正方形存成 1080 的 JPEG 显影出来，拿着牌的人看着照片点谁动了，还能「存这张照片」（有分享面板走分享，没有就下载）。照片不上传、不进房间状态，别的手机只看到「定格」；没有摄像头或不给权限就是原来的玩法。联机里快门声和闪光改到定格结束时响（`useTableSounds.ts` 和 `Interrupts` 里延后 `ROGUE_MS.freeze`），大屏那边还是开头闪，差 3.5 秒，写在交给别的对话里。拍立得框现在是真的纸白（`.rg-photo` 以前没拿到 `--rg-paper`，一直是透明的）。本地用 Chromium 的假摄像头跑过单机和联机。#1145 合了。
- 2026-12-02 第四步，一键战报（`rogueReport.ts`）：结算页上多一个「生成战报，发给大家」，手机上用 canvas 画一张 1080×1920 的图（夜色、花色暗纹、「战报」、日期和第几副牌、金王冠下这副牌喝得最多的人、每人一条横条、一次没中的人、底下一个扫了就到 changle.ca/g/rogue-thirteen 的二维码，用的是仓库里已有的 `qr` 包），画好了在同一张单子里预览，「分享或保存」走手机的分享面板（能直接发微信），没有分享面板就下载；长按图也能存。字体等 `document.fonts` 加载完再画。引擎和单机都多记了第几副牌（`decks`，视图 `deck`）。图完全在手机上生成，不经过服务器。#1155 合了。
- 2026-12-02 第五步，自己写玩法：「玩法」单子里每张牌的选项末尾多一个「自己写」，点开一个小表单：叫什么（上限 20 个单位，汉字算 2，正好填满牌面那条）、怎么玩（80 字）、谁受罚（指定一个人／抽牌的人／全场／玩完点出输的人，就是引擎已有的 pick、self-sip、all、judge 四种），「就这么玩」生效。`House` 的值现在可以是 id 字符串或 `CustomWay` 对象，`ruleFor` 把对象拼成一条 Rule（两种语言都是打的那几个字，牌面那条第二行相同就不画）；`customWay()` 负责校验和裁剪，引擎的 `house` 动作和单机的存储都走它。单机、联机都试过（主人写、客人只读、A 照写的玩法全场喝）。#1168 合了。
- 2026-12-02 第六步，体检：单机在 320×568、375×667（省动效）、390×844、430×932、844×390 横屏各截了一张，联机 320×568 和横屏各一张，都没有横向溢出；矮屏（竖屏且高 ≤ 640）牌堆缩到 136×190、弃牌堆和拉牌的药丸跟着缩，规则和按钮能留在屏里。自己写的表单两张牌同时打开时 id 重了，改成带点数的 id；玩法单子开着表单跑 axe 没有 serious。包的大小：共用那块（牌桌、牌谱、玩法、声音）17 KB gzip，单机壳 6 KB，战报 3 KB 按需加载，首页预算没动（123.4/124）。六步到此做完。
- 2026-11-26 每张牌可换玩法做了（第五个 PR，四样齐了）。规矩数据加了 `id`、`play`、`action`、`note` 字段和 `VARIANTS`、`ruleFor`、`POWER_RANK`；引擎加了 `house`（主人的 `house` 动作）、`judge`、`all`、`sides` 三种 kind，`group` 按 `play` 分流而不是按点数；所有 `RULE_BY_RANK[rank]` 的查法换成 `ruleFor(rank, house)`（牌面、小牌、牌谱走 `HouseContext`）。共用文件：`protocol.ts` 的 `RoguePhase` 加 `judge`、`RogueView` 加 `house`；`TvRogue.tsx` 加了外层的 context 和一行 `ruleFor`（大屏那边的文件）。单机、联机各跑了一遍：瀑布全场喝、押韵判输、问题大师／定规矩的牌、刷新还在、恢复经典、客人只读、正在玩的牌锁着、大屏的字跟着变。
- 2026-12-21/22 Steve：「用最新的模型对这个小程序进行完整的扫描，找出问题以及可以优化的地方，对这个程序进行迭代大升级……设计美观，触摸交互，用户体验，是否使用简单轻松易懂……我希望这是你见过世面的最惊艳的产品」。先把单机、联机、大屏全走了一遍，找出五件事：牌是平的，和首页的 3D 玩具不像一家；一轮要点三四下、最多八行字；一部手机时三个小游戏只会问「谁输了」；左右是按打字顺序；联机的牌会滑出屏幕、大屏上没有人。于是整个重做：Blender 画了二十来张会演戏的牌、十五色团子的表情、一张圆桌、王冠和三个园子；一张真的圆桌取代牌堆加弃牌堆；三个小游戏由手机当裁判；联机和大屏换成同一张桌子；结算有称号，战报就是这张桌子。中途给 Steve 发过两张预览图。
- 2026-12-22 重做时踩到、以后别再踩的：桌上的灯和牌的光晕是伪元素，会挡住手指（要 `pointer-events: none`）；灯会把手机页面撑到 438 宽（`overflow: clip`，不是 hidden，hidden 会让吸底的按钮失灵）；大牌在页面缩放动画里量尺寸会量小（用 `offsetWidth`）；React 重画会冲掉手动加的 class（拉过头的标记改成 `data-over`）；axe 4.14 会查按钮里画出来的字有没有在名字里，所以小牌上的点数是 `data-t` 加 `::before` 画的。`/art/` 的图在访客手机上存一年，上线后要改就换文件名或进 `v2/`。
- 2026-12-22 检查：引擎测试加了「直接抽、换座位、先洗牌、戴王冠」一条；单机 320×568 到 1280×800、横屏、15 人都没有溢出；单机、联机、大屏的中英文在每种状态下 axe 没有 serious；4 部手机加大屏打满一副，没有报错。
- 2026-12-22 大改版 #1877 半夜上线，#1884 补了一张图的名字（见「交给别的对话」第一条）。早上 Steve 说「继续」，接着做了主持人报牌：先让 100 个中文声音各念三句，用 SenseVoice 听写，看听不听得清、听着高不高兴，挑了 `zf_038`；英文用 `af_bella`，和木头人蹦迪一样。听写听错的词都换了说法（「左边的，喝」只剩一个字听不清，改成「你左边的，喝一口」）。顺手把首页那张卡上的三张示意图换成了真游戏的照片。
- 2026-12-22 国王杯：Steve 早上说「继续」，这是上一条里提的下一步。引擎多一个 kind `cup` 和状态 `cup`（倒了几张 K），`cupNow` 一个函数管三个画面的「杯子里现在有多少」（牌还亮着时，这一张还没倒进去）。画图时踩到的：四层杯子叠着放，影子也叠了四遍，成了一团死黑，所以只有空杯那张带影子；瓶子第一版是绿瓶红星，太像喜力，改成蓝瓶、标签上是骰子的五点。桌沿的人名后面那个数字，自定义惩罚时前面还画着啤酒杯，顺手改成了 ×。
- 2026-12-22 国王杯的检查：引擎测试一条（倒三次、最后一张喝、自定义惩罚三次、洗牌清零、中途换进换出）；单机 320×568 到 1280×800、横屏、15 人没有溢出，杯子不挡牌堆也不挡脸；4 部手机加大屏打过一副，中英文、自定义惩罚都过；关掉页面再回来杯子还在；省动效时直接满一格；axe 没有 serious。
- 2026-12-22 国王杯 13:55 上线（那天下午网页排队，合并后等了一个多小时）。上线后在 changle.ca 上开了一桌，发现联机主人那行字没有样式：`.game-setup` 的样式在 `games/GameShell.css`，联机的页面要自己 import（别的联机游戏都这样做），本地 `npm run dev` 里别的页面带进来过，所以看不出来。补上了，单子里的「好了」也改放进 `ui/Sheet` 的 footer。**以后联机的新样式要拿真的构建看一遍**：`VITE_ROOMS_URL=ws://127.0.0.1:8787 npx vite build --outDir …` 再 `vite preview`。
- 2026-12-22 下午，在正式网站上开桌核对时查出两件小事，都补了。一是**发布**：网站一天发布很多次，一副牌二十分钟，中途发布过的话，还没下载过的旧文件就没了，第一次要用时整页会刷新（`lib/freshness.ts`）。我们只有战报的画图代码是打完才下的，点「战报」会刷新、结算页也没了；现在牌面图下完就把它下好留着（`rogueWarm.ts` 的 `loadReport`）。**以后别再写「用到才 import」**。二是**拉空**：上一张大牌飞走的那三分之一秒还盖在牌堆上接手指，手快的人第一下拉不动（单机点完「收下」马上拉，三次空三次）；现在一开始飞走就放手指过去（`.rgb.is-here`）。平台交来的大屏测试那几条红的，一半就是这个，另一半是测试没先收下家的罚单，测试也改了；重复的 key 早改过了。
- 2026-12-22 下午 Steve 又说「继续」，做了照相机的裁判。先想搬木头人蹦迪的（`party/freeze/camjudge.ts`，认人形），那套要下几 MB 的模型，照相机一副牌最多用四次，不值。自己写了 `rogueEye.ts`：每秒看十二次 128×128 的灰度小图，先把每一张和第一张对齐（平移、转动、远近、亮度六个数一起解，动了的人当离群点不算），再记每个点最暗和最亮到过多少，差得多的一整块就是有人动了。踩过的：第一版只和四分之一秒前比，慢慢放下手的人看不出来；窗户、灯泡过曝成一片白，曝光一变就像动了（过曝的点不算）；手抖时人比墙近，边上会留一圈细线（细线滤掉，只认成块的）。
- 2026-12-22 照相机的检查：假镜头（Chromium 的 `--use-file-for-fake-video-capture`）在单机、联机（三部手机加大屏）和真的构建里都走过；手机还在问权限、点了不允许、「先不拍」「不用摄像头」、省动效、320×568 到 768×1024、横屏、15 个人都看过；axe 没有 serious。横屏时照相机那层以前没盖满、照片切掉一截，顺手修了。红笔那声比快门轻一半；三句新词机器听写核对过（「动了」老被听成「懂了」，所以改说「抓到了」）。
- 2026-12-22 照相机的裁判 #2116 17:18 上线，在正式网站上用假镜头走过一遍。当时别的对话正好又发布了几次，碰上「存这张照片」点了没反应：存图的弹窗也是用到才下载的。和战报的代码一起提前下好了（模拟发布前后各跑一遍，之前弹不出来，之后照常）。
- 2026-12-22 晚上 Steve 说「可以」，做了快局。规则里多 `cardsOf(quick)`、`perRank(quick)`，房间多一个动作 `quick`（只有主人、只在第一张牌之前），三个画面的灯、牌谱、杯子都按 `per` 数。开局那行字从「经典玩法 · 主持人报牌」改成「52 张 · 经典玩法」：一眼看得出能换张数，主持人一开口就知道有他，不用再写。
- 2026-12-24 小姐：Steve 发来两张截图（2 的牌面和罚单）要的。先量了 55 个声音（音高、起伏、气声），再写台词，再在 Blender 里照着站台的团子做了一个人：大头、小腰、旗袍开衩，每一帧重新算衣服，头和首饰只做一次。踩到的：Blender 的 `use_persistent_data` 会让换掉的部件（腿、手）时有时无，关掉就好；`bpy.ops` 每加一个小球都要刷新整个场景，八十个球一帧要五秒，改成直接建网格后不到两秒；样式里 `.rgl` 是小游戏的钟，她的前缀是 `.xj`。检查：单机 320×568 到 768×1024、横屏、中英文、自定义惩罚、一个到六个人喝都放得下；联机四部手机，有大屏和没大屏各走一遍，每次只有一处出声；省动效时是一张静止的姿势；axe 没有问题；`net_test`、`watch_test` 都过。
- 2026-12-30 小姐改规矩、查没声音：Steve 12-26 在 iPhone 上发来的（中间用量到上限停了四天）。先在苹果的模拟器上让真手指去点：录音每一份都读得出来，也够响，所以不是录音坏。慢的那台（iOS 27）重现了「第一下没声音，后面都有」：牌局刚开时手机最忙，一份录音要十来秒才到、才读完。以前是罚单出来才下她的录音，点得早就一声不吭，也不补。改成有人拿到 2 就下、没到就等它。中间自己加过「十秒读不完就重来」，在慢手机上反而更糟，换成谁先读完用谁的。两台（iOS 26.5、27）都连点四下，四下都响。真机上还可能有第二种：别的 App 一响，网页的声音就没了、还以为自己在放；每一轮停一下再开就是防它，模拟器里试不出来。检查：四部手机一桌，有大屏没大屏各走一遍，每次只有一处出声；`net_test`、`watch_test`、axe 都过；320×568 到 768×1024、横屏、中英文、长名字都放得下。本机跑全套截图比对要用 GitHub 的字体（`scripts/check.py` 会配好），直接跑 `playwright test` 会有二十几张假的不一样。
- 2026-12-31 抢票：Steve 早上要的，当晚跨年派对前上线（18:00 起不能发布）。踩到的：给样式起的前缀 `sn-` 和「接下一句」撞了，`tokens.test.ts` 查出来，改成 `rgf-`；半边在「接招」和「拍」之间从 div 变成 button，React 会重新挂一次、进场动画再放一遍，所以半边一直是 div，拍的地方是盖在上面的一个透明按钮。新牌面和单独那张票是 `rogue.py snatch`、`rogue.py pass` 画的。检查：引擎测试一条；十一种屏幕、中英文、长名字、四种画面共一千六百多张量过，没有盖住和切掉的；四部手机带和不带大屏各打过一遍；axe 干净，键盘也能打。10:34 上线（#2779），在 changle.ca 上四部手机和单机各抢过一遍。横屏时先只盖住中间一列（`landscape.css` 把游戏里的东西都收成 640 宽），所以挂到了 `body` 上；赢的人背后那圈光一开始做得太大（手机上是一整层 170 MB 的图），改成刚好够转。
- 2027-01-01 人多的时候：Steve 晚上 18:50 说的。先搭了一张 14 人的桌子照着玩（三部真网页、十一个假人），找出四样：有人锁屏时喊错人（程序的错，#2873 先单独修掉，19:27 上线）；左右按进房间的先后排，对不上真人；14 部手机同一秒全弹大红「喝」；被罚的还没喝，下一个人已经能抽。查了国内几个版本的规则，J、Q 都叫上家、下家喝，就跟着改。踩到的：牌面底下三个人太挤，名字改到牌的下半张整块给它；横着拿时格子里的脸被压没；报数念「一、二、三」机器听不清，改成「一号！」；主持人、罚单、牌面三处要一起换词。检查：4、5、9、12、14、20 个人，中英文，320×568 到 844×390，720p 到 1440p 的大屏；9 个人、14 个人各自动打完一整副，中途睡一部手机，没卡住过；苹果模拟器（iPhone 18 Pro，iOS 27）真手指走了一遍；axe 干净。#2879 22:12 上线，当场在 changle.ca 上八个人走了一遍，发现补点旧的「我喝了」会让桌子不等新的，又补了一个小的（#2883，22:41 合并：房间服务器当场上线；网页那次 Cloudflare 没构建出来，同一份代码在本机构建没问题，23:05 随 #2885 上线。失败的构建不会自己重来，合并后要看一眼那条提交上的「Cloudflare Pages」）。
- 2027-01-02 报数搬到房间里（Steve 01-01 23:32 说「可以」）：见 `rooms.md`。这边：引擎里自己的报数、晚来的人都删了，用 `api.seated`；主持人那句「都坐好了！开抽！」换成「开玩！」（`host-zh-line2.mp3`，别的游戏也用它）；格子里最后几个人站中间，不再靠左。
