# 平台 · 房间与联机（rooms）

对话名「平台 · 房间与联机」。服务器在 rooms.changle.ca。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

多部手机坐一桌：房间服务器（Cloudflare Worker `changle-rooms`，一桌一个 Durable Object），游戏规则在服务器上跑，每部手机只收到自己该看的那一份；桌号、入座、邀请二维码、断线重连；惩罚印章的发放。

## 文件

- 一桌的服务器：`site/worker/index.ts`（Room）；配置 `site/worker/wrangler.jsonc`
- 规则引擎：`site/src/shared/engine/`（`room.ts`、`api.ts`、`games/index.ts`）
- 协议：`site/src/shared/protocol.ts`
- 联机画面：`site/src/online/`（大厅、入座、邀请、桌子）
- 给有自己网址的工具开的门（问 Claude、计数，只能用 service binding 进来）：`site/worker/tool.ts`，规矩在 `docs/membership.md` 的「已经有的（第 1 步，平台）」
- 有自己舞台的游戏在桌上的接法（一起跳、抓紧了）：`site/src/party/stage/`（共用的进出、手机画面、电视卡片）、`site/src/party/dance/link.ts`、`site/src/party/hangon/link.ts`、`site/src/shared/engine/games/stage.ts`
- 联机画面里各是什么：大厅 `Lobby.tsx`、门口 `JoinScreen.tsx`、入座 `OnlineSheet.tsx`、投屏 `TvSheet.tsx`、桌子菜单 `TableSheet.tsx`、一条线 `socket.ts`、桌子的文件到了再换页 `door.ts`、亮屏 `useLit.ts`
- 程序还没到时的第一张画面：`site/scripts/openings.ts`（`/t/桌号` 和 `/tv`，`postbuild.ts` 写进 `dist/t.html`、`dist/tv.html`），画的就是 `table/TablePage.tsx` 和 `tv/TvLoading.tsx` 那一屏
- 桌子本身：`site/src/online/table/`（手机和电视同一份）：`RoundTable.tsx` 转桌加一圈人，`layout.ts` 谁坐哪、多大，`Sitter.tsx` 桌边的一个人（有公仔的 `Mini.tsx`，没有的 `Guest.tsx` 一个团子；要画人就用它，别直接用 `Guest`），`useTurning.ts` 大家一起转，
  `useCrowd.ts` 表情和头上的话，`Serve.tsx` 上菜，`Shouts.tsx` 游戏里喊话，`DressUp.tsx` 换装，`Night.tsx` `nightAwards.ts` `nightPoster.ts` 今晚战绩和战绩图，`BackToTable.tsx` 首页的回桌。
  转桌的算法在 `site/src/home/round.ts`，和首页共用；电视的大厅是 `site/src/tv/TvLobby.tsx`
- 每个游戏的手机画面：`site/src/online/games/screens.ts` 登记，一个游戏一个文件，用到才下载；第一幕要的图写在旁边的 `ahead.ts`，还要别的（3D 舞台）就写 `NetXxx.ahead = () => …`，它的菜停在面前时就会跑。认罚盖章在 `online/Overlays.tsx`（第一局才下载），喊话、提示条、断线条在 `online/Edges.tsx`
- 长什么样（颜色、帽子）：`site/src/shared/looks.ts`

## 先读

- `HANDOFF.md` 的「Add a party game to the site」

## 测试

- `site/tests/engine.test.ts`（每个游戏的规则，按服务器的跑法；换主人的三条在「leave」后面）
- `site/tests/tool-door.test.ts`（工具的门：真的 hub，假的 Claude；每天 3 次、每月上限、写坏了只算钱、什么能计数）
- `site/tests/stage.test.ts`（一起跳、抓紧了的桌上版本：引擎、在桌单里的位置、每台手机和舞台的网址）
- `site/tests/table.test.ts`（座位、今晚的称号、名字、回桌；CI）；`site/tests/visual` 里 `table-*` 十一张截图带无障碍检查（CI，桌子是 `tables.ts` 编的）
- `site/tests/visual/openings.spec.ts`（第一张画面和程序接手后的画面逐个部件对位置，手机竖横、小手机、电视各一遍；CI）
- `site/scripts/net_test.py`（`lobby` `lifecycle` 两段 12-22 重写，全过；真心话、我从来没有、国王、卧底几段还在找这些游戏改版前的按钮，要各自更新。四部手机一桌，全部游戏；`ORDER` 要和 `ONLINE_GAMES` 一样，加游戏时两边都加）
- `site/scripts/watch_players_check.py`（三个玩家加一个只看的座位：瓶子停在服务器选的人上，名单和计数里没有只看的人，只看的手机显示大屏画面）
- `site/scripts/stale_tap_check.py`（锁屏回来那一下点的按钮：桌上翻了卡就丢掉，没翻就算）
- `site/scripts/cast_check.py`（大厅里投屏：客人只能选自己的手机、主人能选别人的、回来玩、游戏里显示大屏画面）
- `site/scripts/dance_table_check.py`（一起跳从桌上进去再回来；要本地跑 games/party-server，见 HANDOFF.md）
- `site/scripts/party_test.py`（七个新游戏，单机和联机；`ORDER` 同上。猜歌名单机那段走的是旧网址 `#/g/tune`，等不到 `.vinyl`，11-19 还没改）
- 服务器写了几次存储：`worker/.dev.vars` 里 `DEV_COUNT_WRITES=1`（只在本地），每次 put 和 setAlarm 打一行 `COUNT put` / `COUNT alarm` 到 wrangler 的日志里数

## 定过的事

- **公仔坐到桌边**（12-22，账号那个对话做的，细节在 `accounts.md`）：座位的 `fg` 到了 2000000 就是有公仔（`shared/seat.ts` 的 `isSeated`），图是 `/figure/<id>/seat?v=<fg>`，一张图里十二个表情。表情和团子的对上了（`moods.ts`），所以 `useCrowd` 不用知道坐着的是谁。图没到或下不来就先画团子。画布上要人用 `drawMood()`。
- 12-22 大升级（Steve 12-21：「对这个程序进行迭代大升级……我希望这是你见过世面的最惊艳的产品」）：
  - 大厅就是首页那张转桌，人坐在远的那一边脸朝你。主人坐正中（主位）戴皇冠；新来的坐两头，别人不换边（`layout.ts`，`tests/table.test.ts` 看着）；九个人以内一排，再多两排，后排踮脚。
  - 颜色由服务器发：先给你要的，有人用了就给跟全桌最不像的那个（OKLab 算距离）。第一次给的颜色就是你的，下次还要它。所有画人的地方都用 `seatColor(seat)`，别再按 id 算颜色。
  - 主人的手转桌子，每 90 毫秒告诉大家一次，大家的桌子跟着转；随便转落在大家想玩的里面（至少两样不同的时候），名字到停下才说，转的时候开始按不了。客人自己转只是自己看，一有新动静就跟回去。
  - 「想玩」是一个座位的事（`want`），那个游戏开始就清掉。
  - 桌号牌、二维码、空凳子都能叫人；主人一个人时二维码直接立在桌子中间。
  - 入座不问名字：没名字的手机在门口看见整桌人和自己的位置，名字可写可不写；有名字的直接坐下。桌号四个格子，第四个字母打完就坐下。
  - 游戏开始时大厅的样子留半秒（复制一份），盘子飞起来、颜色盖上来、大家举手，一共 1.3 秒；游戏在第一刻就已经在下面了，什么都不等它。减少动态效果时没有。
  - 线断没断：手机每 4 秒问一次（`LINE_ASK`），服务器自动答，不叫醒桌子、不花钱；9.5 秒没答就算断。
  - 今晚的记录在服务器那张桌子里（`nightOf`），不到 20 秒的局不算；谁赢由游戏自己说：`api.won(pids)`，现在十一个游戏说了。战绩图在手机上画，不上传。
  - 人离开首页那么久还能回桌：`lastRoom()` 记桌号和时间，5 小时内、桌上有人才显示；自己离桌、被请出去就忘掉。
- **慢网和 iPhone**（12-22，看真 Safari 的录像查出来的）：
  - Safari 的规矩：页面正在等一份样式文件时，新加进页面的东西一律先不画。Vite 给每个晚加载的部分都加一份样式，所以弱网时首页的桌子是空的、转到新游戏时名字不见、按钮往上跳。`site/scripts/styles-ahead.ts` 改了 Vite 的加载：样式先下好再放进页面（#1894，全站都好了）。Vite 升级后写法变了，构建会停下来提醒。
  - 扫码进来、打开大屏，程序没到之前先画桌子（盖着罩子、写着桌号），程序到了原地接手。1.6 兆、往返 150 毫秒的网：看到桌子从 7.0 秒到 1.9 秒，能坐下从 7.2 秒到 2.8 秒。改 `TablePage.tsx`、`TvLoading.tsx` 的布局时 `openings.ts` 要一起改，测试会提醒。
  - 从首页去桌子：先不换页，桌子的文件到了再换（最多等 6 秒），按下去的那个按钮自己在闪。去桌子都走 `goToTable()`，别直接 `navigate("/t/…")`。
  - 图：Safari 换图时会先空一下，没人拿着的图会忘掉。团子的脸等下一张到了才换（`Guest.tsx` 的 `useHere`），身体和脸一起出来；先下的图都留着引用。
  - 3D 的桌面外面别套 `filter`，有的 WebKit 会把它压平；要变暗就加在每张图上。
- **手机在桌上不锁屏**（12-22，`useLit.ts`）：锁了屏线就断，轮到自己还要解锁再连。桌上十分钟没动静才让它睡。Safari 要先点过一下才给，所以第一下点击会再要一次。
- **扫码进来的人只下载桌子，不下载游戏**（12-22）。原来 23 个游戏的画面都在第一次下载里（gzip 后 1350 KB，120 个文件），现在 232 KB。游戏的文件在它转到面前 0.35 秒后开始下，主人一般还没点开始就到了；没到时显示游戏的框和占位。谁都别从大厅、`OnlineRoom`、`NetFrame` 直接 import 一个游戏。`/t/*` 有自己的页面（`dist/t.html`，`public/_redirects`）：预览图、先连房间服务器、先下桌子的文件。它代表很多地址，所以不写正式地址，不然聊天软件会去读首页的卡片。

- 有人锁屏或关了页面时，投票照样等倒计时走完（最佳称号 45 秒、戏精 50 秒、便利贴），主持人可以点「现在揭晓」；主持人写的中文惩罚在英文手机上照样是中文。Steve 11-02 定的：都先不改。
- 规则只写一份（`shared/engine`），单机和联机共用。
- 秘密（词、票、手牌）不进别人的那一份。
- 只看的座位不是玩家（11-03）：服务器上 `players()`、游戏的 `api.ids()` 和 `api.has()` 都不算它。手机上的瓶子圈、点人和投票的名单、计分表、「几人好了」这类计数，都用 `site/src/online/players.ts` 的 `usePlayers()`（只有玩家，顺序和服务器一样）；`room.seats` 只用来按 id 找名字和头像。只看的人在游戏里按什么，服务器都不收，它的手机上也没有投票、答题、抢答的按钮；主人只看时，主人的按钮（跳过、下一轮、揭晓）照样能用，但不能投票、答题、猜。
- 桌号四位，只用不容易看错的字母和 2 到 9（没有 I、L、O、0、1）。
- 惩罚可以带次数（`times`），自定义惩罚时印章上写 ×次数（#84）。
- 改到 `site/worker/`、`site/src/shared/`、`site/src/data/`、`site/src/i18n.ts` 或 `site/package-lock.json` 时，合并后服务器自动重新部署。
- 同一桌不会有两个人同名：后来的叫「Steve 2」「Steve 3」（不分大小写和全角半角），回到桌上名字不变，最多 14 个字（`uniqueName`，`shared/engine/room.ts`）。11-02 全站体检（PR #141）修的。
- 大厅的「开始」连点两下不会把刚开始的游戏重开一遍；主持人的「跳过」带上要跳过的是谁（`at`），连点两下只跳一个人（11-02 全站体检）。
- 换主人（11-19，#644）：主人只是不在（锁屏、切了 app）时，25 秒后桌子交给一个**在线的玩家**，只看的座位永远不接；到点没人能接，之后只要有人到桌上或回到桌上而主人还不在，就重新数 25 秒；主人干脆离桌，先给玩家（在线优先，然后桌上任何玩家），一个玩家都没有才给只看的人；主人在 25 秒内回来桌子还是他的，之后不自动还给原来的主人（要还用「让他当主人」）。
- 锁屏回来那一下的按钮（11-19，#642）：没有每个游戏各带轮次，改在手机这一头一处管所有游戏。`socket.ts` 知道画面什么时候可能过期（页面被藏起来、线断了）、什么时候又是新的（同一条线上服务器回了 pong，或新线上来了房间视图）；`RoomContext.tsx` 在可能过期时把游戏里的动作（`a: "g"`，游戏里的 `spin`）攥着并记下当时的 `room.game`，画面新了以后游戏没变就发，变了就丢，最多攥 6 秒；离桌、改名、反应、喝了这些随时发。副作用：亮屏那几百毫秒里别人刚好答了题（`answered` 变了），你的那一下也会被丢，再点一次就是。最佳称号自己本来就带 ballot 号，服务器那边也挡。
- 服务器少写存储（11-19，#641）：闹钟只在要挪的时候重设（提前一定设；推后不到一分钟不动，让它早一点响再设准；刚响过或冷启动设）。免费额度一天十万次写，一桌画画一晚上原来一分钟几百次。量过：大厅 20 个反应 20 → 0 次写，10 秒画画 168 → 5 次。
- 有自己舞台的游戏（一起跳、抓紧了）在桌上的接法（11-19，#654）：照到此一游、藏在人群里。主人的手机去那边开房，房间码进桌子（`DanceView`、`HangOnView`，只记码和开的时间；抓紧了多一个 `phone`：没大屏时开的是手机局），每台手机自己过去当玩家，电视或只看的手机去那边的舞台页，回到桌上的手机看到「还在进行 / 回到这局」，主人「结束这局」。一起跳那边谁先进谁是主人，所以桌子的主人先走，其他人晚 1.2 秒。名字、语言、房间码先写进那边认的存储（`party:name`、`party:lang`、`party:room`；`hang-on:name`、`hang-on:lang`），进去不出表单。「转一个」不会转到这种要离开桌子的游戏（registry 里带 `stage` 的）。
- 抓紧了在桌单里（#681，A15）：桌子开好房，主机页用 `?room=CODE` 接管；一局只有一个大屏。观众页 `/hang-on/watch/?code=CODE&auto=1` 有了，桌上已经有大屏时「只看」的手机可以改去那里（`party/hangon/link.ts` 的 `phoneUrl`），还没做。
- 投屏的入口（12-22 改过）：大厅右上角的电视按钮打开「投到电视」（`TvSheet.tsx`）：电视能上网就开网址；用手机投就点一个团子，主人能点任何人的，客人只能点自己的，投屏中的手机上写着怎么投（iPhone 屏幕镜像、安卓投屏）。游戏里从桌子菜单进。下面是 11-19 的原话，座位「只看」的意思没变。
- 投屏（11-19，#656）：一个座位「只看」（`{ a: "watch", pid, on }`）就是投屏电视：游戏里整屏显示大屏画面，不参加游戏。大厅里每个客人有「这台手机投屏电视」，主人没有（游戏等主人按按钮）；主人点头像有「用这台手机投屏电视 / 让 TA 回来玩」；投屏中的手机大厅里有一条说明和「回来玩」，座位上的小字是「投屏」。桌子菜单里的「我只看，不参加」和每个座位的「旁观」还在，是同一个状态。
- 只看的人能做的动作（2026-12-02，木头人的对话加的）：只看的座位平时做不了游戏里的动作（`room.ts` 的 `gameAct`），游戏可以在 `GameDef.watcherActs` 里列出例外。现在只有木头人用：只看的手机立在桌上当摄像头裁判（`cam`、`camsaw`、`camdone`、`catch`）。木头人的摄像头手机不显示大屏画面，显示游戏自己的画面（`NetGame.tsx` 的例外）。

## 现在

- 11-19 七个 PR 都合并上线了：#630 两个手机检查脚本跟上桌子；#641 服务器少写存储；#642 锁屏回来那一下的按钮；#644 换主人；#654 一起跳上桌、抓紧了桌子这边做好；#656 大厅投屏按钮和主人指定；#657 档案。都没在真手机上试过。

## 还剩什么

- 投屏的手机在大厅里现在还是手机的大厅加一条说明；电视的大厅现在是单独的组件（`tv/TvLobby.tsx`），要换成它很容易，等 Steve 用过再说。
- 锁屏那条的副作用（亮屏那几百毫秒里别人刚好动了，你的那一下被丢，再点一次）要不要再细，看真手机上的感受。
- `party_test.py` 猜歌名单机那段走旧网址 `#/g/tune`（见「测试」）；尤克牌那段偶尔被惩罚盖章挡一下（重跑就过）。
- 每个连接的消息频率限制 12-22 做了（`worker/index.ts` 的 `BURST` 160、`PER_SECOND` 45，画画够用）。
- 真手机上试：锁屏回来点按钮、主人锁屏 25 秒后换人、一起跳从桌上进去、投屏按钮。

## 交给别的对话

- 心里有数（12-22）：`web/app/screenStyles.ts` 的 `stylesheet()` 直接往页面加 `<link rel="stylesheet">`，在 iPhone 上，那份文件到之前，页面上新出来的东西都不显示（Safari 的规矩，见「定过的事」）。先用 `rel="preload" as="style"` 下好，`onload` 里再换成样式：`const ahead = document.createElement("link"); ahead.rel = "preload"; ahead.as = "style"; ahead.href = …; ahead.onload = ahead.onerror = () => ahead.before(link)`。弱网最明显。
- 抓紧了（12-22）：`games/hang-on/vite.config.ts` 也是 Vite，有三处晚加载，同一个毛病。把 `site/scripts/styles-ahead.ts` 拿过去，`plugins` 里加 `stylesAhead()` 就好。
- 戏精大赏（12-22）：在联机桌上开始时要下 786 KB 的代码，别的游戏是 38 到 110 KB。最大的一块是 `ceremony`（572 KB，最后颁奖才用），然后是 `drama`（146 KB）。让颁奖那块到时候再下（`lazy`，开演时预先取），弱网的手机就不会在开头等。
- 真心话、我从来没有、国王游戏、谁是卧底（12-22）：`site/scripts/net_test.py` 里你们那几段还在找改版前的按钮（`.picker .chip`、「做完了」），跑起来会红，跟着新画面改一下。
- 所有做游戏的对话（12-22，知会）：
  0. 开局那一刻不想空台：第一幕要的图（`public/art/v1/prop`）写进 `site/src/online/games/ahead.ts`，手机和电视一起用；还要 3D 舞台的代码，就在手机画面（和 `TvXxx`）后面写一行 `NetXxx.ahead = () => …`。它在大家还看着你那盘菜的时候跑，所以别放太大的。真心话、七八九、我从来没有已经写了；七八九换成 3D 桌子以后（#1914），把它那一行换掉。
  1. 新游戏的手机画面登记在 `site/src/online/games/screens.ts`（不再是 `NetGame.tsx` 的 `case`），电视画面登记在 `site/src/tv/views.tsx` 的 `FILES`。
  2. 有输赢的游戏在分出来的时候叫一次 `api.won([pid…])`，今晚战绩和战绩图就知道谁赢了。
  3. 桌上一个人的颜色只用 `seatColor(seat)`（`account/Avatar.tsx`）。
  4. 游戏里的喊话现在是本人从屏幕底边冒出来（`online/table/Shouts.tsx`），不挡点击。
- 大屏对话（11-19）：投屏的手机在大厅里显示大屏的大厅（桌号、二维码、谁进来了；`Lobby.tsx` 里 `casting` 为真那一段现在只是一条说明），`TvLobby` 要能从 `TvApp.tsx` 里拿出来用；#654 在 `TvApp.tsx`（import、两行 `else if`、两行开场说明）、`tv/views.tsx`（`watchable`）、`tv/Watch.tsx`（`StageAway`、角标例外）加了行，都照藏在人群里的样子。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-11-03 A seat that just watches is never counted as a player: the bottle, the lists, the scores and the counts
- 2026-11-02 打碟 · DJ Booth: a night of the host's own songs (我的歌)
- 2026-11-02 打碟 · DJ Booth: a new song every two minutes, and the room's rules for songs asked for by name
- 2026-11-01 feat(games): a countdown under dares and king's commands that name a time (#108)
- 2026-11-01 打碟 · DJ Booth deck: fixes from the second code review
- 2026-11-01 Rooms server: the alarm always sets the next one
- 2026-11-01 打碟 · DJ Booth deck: fixes from the code review

## 记录

- 2026-12-22 下午 看真 iPhone 的录像又查出一批（都是弱网和 Safari 才有的）：晚到的样式让桌子变空（#1894，单独先上线）；扫码后几秒白屏、灰条；换表情时脸空一下；身体没到先看见两只眼睛；横着拿手机时门口那页桌子被切掉、坐下的按钮看不见；喊话盖住「横过来玩」的卡；手机在桌上会锁屏。都在 #1878 里修了。罩子现在是一个个掀起来的，首页、手机、电视一样。
- 2026-12-22 大升级上线：#1841（服务器：颜色、帽子、想玩、拍一拍、一起转、今晚的记录、断线问答、频率限制）、#1878（页面和电视）。做之前完整扫了一遍，找到的事和怎么处理的都在「定过的事」最上面。顺手修的：两个人同色、转的时候先说出结果、断线 40 秒才知道、离开那张纸的大按钮是「离开」、弱网扫码要等所有游戏下完、桌子在缩小的电视画面里盘子叠成一堆、点脸点不到。

- 2026-11-19 Steve 11-18 要的都做了，六个 PR（见「现在」）：修 bug（两个脚本、服务器写存储、锁屏回来的按钮、换主人），一起跳上桌、抓紧了桌子这边做好，大厅投屏按钮和主人指定。一起跳、抓紧了、大屏各要改的写进了它们档案的「交给别的对话」。

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-02 记下 Steve 11-02 的回答。
- 2026-11-03 修好「只看的座位被当成玩家」。以前桌上有人只看时，真心话大冒险的瓶子圈多一个空位，瓶子会停在只看的人身上，服务器其实选的是下一个人；点人、投票的名单里有只看的人，点了也没人罚；「几人好了」「几人投了」的总数、计分表、谁是卧底的「几人在座」都把只看的人算进去。现在这些都只算玩家，服务器也不收只看的人的操作。加了 engine 测试，和浏览器检查 `site/scripts/watch_players_check.py`（三个玩家加一个只看的座位）。
- 2026-11-05 别的对话收尾时（`claude/watch-leftovers` 那个 PR）把「交给别的对话」的三条都做了：大屏大厅「还差几人」只数玩家，打碟大屏的舞池只画玩家，林波舞只看的手机（主人只看时还是手机画面）没有动作感应按钮，也不向游戏报动作感应。服务器没动。查到到此一游、藏在人群里时换主人的一个空子，写进了「还剩什么」。
