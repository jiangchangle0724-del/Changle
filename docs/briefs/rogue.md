# 游戏 · 流氓十三张（rogue）

对话名「游戏 · 流氓十三张」。网址 changle.ca/g/rogue-thirteen。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

轮流抽牌，A 到 K 每张都有一条规矩：指定喝、陪酒、厕所券、摸鼻子……

2 到 15 人。单机传一部手机，联机每人一部。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/rogue.ts`
- 单机画面：`site/src/games/Rogue13.tsx`
- 联机画面：`site/src/online/games/NetRogue.tsx`
- 内容：`site/src/data/rogue13.ts`（规矩、每张技能牌叫什么、罚单上的那行字；每张牌的别的玩法在 `VARIANTS`，查当前玩法用 `ruleFor(rank, house)`）
- 换玩法：`site/src/games/rogueHouse.tsx`（玩法那张单子，每张牌底下一排可选的玩法；单机的选择存在 `localStorage` 的 `changle.rogue.house`）
- 五个技能的音效：`site/src/games/rogueSounds.ts`（合成的，没有音频文件；单机、联机、大屏用同一套）
- 牌桌：`site/src/games/rogueCards.tsx`（这副牌的牌面和牌背、牌堆、下滑抽牌、翻牌、弃牌堆、手里的技能牌）和它的样式 `site/src/styles/rogue.css`（单机、联机、大屏用同一副牌）
- 牌谱和结算：`site/src/games/rogueLog.tsx`（点弃牌堆打开的那张单子：每种牌还剩几张，翻过的牌谁抽的谁喝的；一副牌打完它自己弹出来，上面多一段这副牌的结算；单机、联机共用，样式也在 `rogue.css`）
- 摇一摇洗牌：`site/src/games/rogueShake.tsx`（牌堆空了时听手机的动作感应；那行提示和开启按钮）
- 录音：`site/public/sounds/rogue/`（陪酒那声「hello」，来源和处理写在那里的 README）
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `rogue` 的那一项（共用文件，只改这一项）

## 测试

- `site/tests/engine.test.ts` 里名字以 `rogue` 开头的测试（牌谱和剩牌那条写明了日志、剩牌数、技能罚不记在牌上、重洗清零）
- `site/scripts/local_check.py`（单机）
- `site/scripts/net_test.py`（联机）

## 定过的事

- A 到 K 每张牌一条规矩，规矩写在 `site/src/data/rogue13.ts`。
- 单机时快速点两下不会跳过下一个人。底部按钮换了意思（抽牌 → 记住了 → 抽牌）之后的 450 毫秒内不接第二下，因为它一直在拇指底下。
- 单机也能用技能（2026-11-11）。技能牌出来后，小标签底下多一排按钮：照相机、摸鼻子、谁接话了、上厕所。持牌人喊，谁拿着手机谁按。照相机：闪一下，全屏「定格」3.5 秒，然后点出动了的人（或「没人动」）。摸鼻子：点出最后一个摸到的。谁接话了：点出接话的人。上厕所：点谁要去，持票人第一次不罚（票作废，标签上写「已用」，下一张 8 再发），其他人先罚再去。陪酒不做按钮：有人被罚时罚单上多一行「喊一声陪酒，X 陪着喝」，口头执行，不计进 X 的杯数。技能的罚单不换人，牌留在原地。
- 联机照相机的「谁动了」有 20 秒时限（2026-11-11）：定格 3.5 秒后持牌人 20 秒内不点，算没人动，全桌照常。每部手机上都有倒计时。时间都写在 `rogue13.ts` 的 `ROGUE_MS` 里，单机、联机共用。
- 联机逛三园、抢数字、逢七过进行中，照相机和摸鼻子按不了（2026-11-11）：规则里不接，按钮也变灰。等这张牌打完再按。选园子、选起点的时候可以按，那两步没有倒计时。
- 联机逛三园的判罚（2026-11-11）：抽牌人（或主人）看到两个按钮，「X 刚才重复了或说错了」（刚按过说完了的人，红的）和「Y 重复了或说错了」（正在说的人，灰的）。因为话说出口之后才判，说的人常常已经按了说完了。第一个人说的时候只有一个按钮。
- 联机小修（2026-11-11）：WC 票用过的持票人再点上厕所，提示写「你的 WC 票用过了」；逢七过不能从 7、14、17 起头（起点是说出口的，那几个得说过），数字格子里灰掉；手机不在线（锁屏、切走）的人不参加抢数字和摸鼻子，不被罚最后一个、没摸到，回来了照常。
- 每个技能一个专属音效，第二版（2026-11-11，Steve 听过第一版后定的）：陪酒是一个女声低低的、带气声的「hello」，真人录音（2026-11-25，Steve 要的「真人女声、妩媚一点」；freesound 的 CC0 片段，截好放在 `public/sounds/rogue/hi.mp3`），进游戏时就先下载，第一张 2 出来之前基本都到了，没到就用 `rogueSounds.ts` 里合成的备用嗓音顶一次。不再用手机自带的语音：iPhone 上那个会把页面的音乐掐掉还不一定回来（WebKit 218815、273511，打碟那边踩过）。照相机是狗仔队连闪三下加灯泡爆、小铃；摸鼻子是小丑喇叭两声加吱一声加弹簧；WC 票是拉把手、冲水、打漩、咕噜咕噜到最后一吸；神经病是口哨调戏（上去、下来）加布谷鸟两声。抽到那张牌时响一次，用的时候再响。联机和大屏用同一套。
- 照相机和摸鼻子一张牌只能用一次（2026-11-13，Steve 在真机上玩过后定的，替掉 11-11 的一分钟冷却）：单机、联机都是。用过之后按钮灰掉、写「已用」，大家都看得见的小标签上也写「已用」，和 WC 票一样；下一张 5 或 6 出来，新持牌人（哪怕还是同一个人）重新有一次；重洗清零。规则卡上写「你有一次机会喊」。单机的「已用」存在进度里，刷新了还在。陪酒、神经病、上厕所不限次。
- 牌桌大升级，只动画面和手感，规则不动（2026-11-18，Steve 定的范围）：
  - 这游戏有自己的一副牌：牌面按真牌排点（2 到 10 的点阵、下半截倒着），J Q K 是框里一个大字母加羽毛、宝石、王冠，A 一个大花色；每张牌底下一条珊瑚色的带子写这条规矩的名字（当前语言大字，另一种语言小字），五张技能牌右上角戴着自己的标记。牌背还是格子加 13。颜色（纸白、墨色、红）在 `rogue.css` 开头当道具色定义。
  - 牌堆有厚度（剩 30 张以上三层边、12 张以上两层、1 张以上一层），底下一滩牌桌的光。抽牌是把顶上那张抬起来翻过去落回牌堆上（0.6 秒，游戏编排）；罚完或下一位时牌飞到右边的弃牌堆（堆上有数字），技能牌则飞到下面手里的牌那里。
  - 牌发完：弃牌堆飞回牌堆，牌堆洗一下再出下一张。洗牌的样子（2026-11-26 起）照 deck.of.cards 的思路：九张牌从底到顶一张张飞向两侧再收回（每张随机偏移、每张隔 26 毫秒，`rg-spray`），不再是整叠左右晃。单机真等这 1.2 秒再抽；联机是服务器先发了牌，手机上把那张牌扣住 1.2 秒演完再翻（`useTable`）。
  - 手里的技能牌不再是小标签，是一排小牌（`HeldCard`）：牌下面写谁的，能点的写点了干什么（拍照、喊摸鼻子、谁接话了、上厕所），用过的灰掉、斜盖「已用」。联机只有持牌人自己的牌能点，WC 票谁都能点；没人有 WC 票时才单独留一个「上厕所」按钮。
  - 照相机的定格和看照片都在一张正在显影的拍立得里；摸鼻子的手晃两下，开门的门转一下，神经病的气泡弹出来。
  - 开桌时牌堆从上面落下来（弹簧），减弱动态时直接在位。玩的时候屏幕常亮（`useWakeLock`，单机、联机、大屏都是）。牌面、牌背、小牌、弃牌堆都 memo 了，计时器跳动不再重画整副牌。
  - 减弱动态时：翻牌、飞牌都只剩淡入淡出，洗牌和拍立得的 keyframes 不跑。
- 牌谱和剩牌（2026-11-26，Steve 从开源喝酒游戏的四样里选的，第一样）：弃牌堆是个按钮，角上的标签写「牌谱 N」，点开一张单子：上面 13 个格子是每种牌还剩几张（点数加数字，剩 0 的划掉），下面是这副牌翻过的牌，最新的在最上，每行是小牌面、这条规矩的名字、谁抽的、这张牌罚了谁（自定义惩罚时写「受罚」）。只记牌自己的罚：技能（照相机、摸鼻子、神经病、没票上厕所）罚的人落在别人的牌上，不写进那张牌那一行。重洗就从头记。联机的牌谱是房间的（引擎 `S.log`，视图里 `log`、`stock`，老房间没有就不显示剩牌、牌谱从下一张起记）；单机自己记在进度里（`Kept.log`，存的是名字，刷新了还在），剩牌从牌堆算。大屏不开单子，弃牌堆还只是图。
- 一副牌打完的结算页（2026-11-26，四样里的第二样）：第 52 张牌走了、牌堆空了，牌谱那张单子自己弹出来，标题「这副牌打完了」，上面一段是结算：谁喝得最多（并列都写）、几个人几次、一次没中的是谁、每人这副牌的次数（技能罚的也算进去，和牌谱那行「只记牌自己的罚」不一样，因为结算问的是这副牌谁喝了多少）。底下还是整副牌的牌谱，剩牌那排全是 0 就不画了。底部两个按钮：「知道了」关掉（之后点弃牌堆还能再看），「洗牌，下一副」直接洗牌发下一张——单机谁都能按，联机只有下一位抽牌的人和主人有这个按钮。下一副的第一张发出来，所有手机上的单子自己收起。引擎记 `tally`（每副重数），单机存进度里（`Kept.tally`，按名字）。
- 每张牌可换玩法（2026-11-26，四样里的最后一样）：「玩法」那张单子就是换的地方，有别的玩法的牌底下一排选项，点一下就换；单机谁都能换，手机记住，下次开局还是；联机只有主人能换，全桌一起变（引擎 `house`，视图里带着），客人的单子只看不选。每种牌的玩法：A 指定｜瀑布（全场喝）；2 陪酒｜点名；3 逛三园｜自己喝｜押韵；4 抢数字｜摸地；5 照相机｜举手；6 摸鼻子｜真心话；7 逢七过｜举手；8 WC 票｜左右（两边都喝）；9 自己喝｜押韵；10 神经病｜问题大师｜定规矩；J 左边｜分类；Q 右边｜真心话；K 国王｜国王请客（全场喝）。押韵、分类、举手、摸地、真心话都是「桌上玩，玩完抽牌的人点出输的人（或没人输）」这一种机制（引擎 kind `judge`，联机 phase `judge`，单机就是原来的 group-loser 画面）；问题大师、定规矩和神经病是同一张技能牌换了说法（power 还是 trouble，牌上的按钮和罚单那行字跟着变）。技能牌不换主人：照相机、摸鼻子、WC 票、陪酒只在自己那张牌上，两张牌不会同时发同一个技能。一张牌换走了技能（比如 8 换成左右），手里那张票就收回牌堆；换回来再发。正在玩的那张牌的那一行锁着，写「这张牌打完再换」。大屏的字也跟着桌上的玩法（`TvRogue.tsx` 外面包了一层 `HouseContext`，一行 `ruleFor`——大屏那边的文件，只加了这几行）。
- 摇一摇洗牌（2026-11-26，四样里的第三样）：牌堆空了、轮到洗牌时，使劲摇一下手机就等于拉牌堆：弃牌堆飞回去、洗牌、发下一张。单机哪部手机都行，联机只有下一位抽牌的人和主人的手机听。只认真摇（0.7 秒内四下够劲的动、持续至少 0.2 秒，门槛是蹦迪那边的四倍），拿起放下、磕一下都不算；摇到了震一下。动作感应一局只要开一次，必须从点一下开始要（iPhone 会弹窗；Chrome 不点就去要，回的是 prompt 不是 granted，所以不能悄悄要）：结算页和空牌堆底下那行先是「开启摇一摇洗牌」按钮，开了之后变成「摇一摇手机也能洗牌」；没有感应器的手机（电脑、拒绝过的）不显示这行。用的是 `party/sensors.ts` 里蹦迪、Limbo 那套 `enableSensors`、`useMotionWatch`，没改它们。
- 抽牌是往下滑（2026-11-25，Steve 定的）：手指按住牌堆顶上那张往下拉，牌跟着手指走（略歪一点），拉过 72 像素药丸变成「松手」，松手才翻；没拉到位就弹回去，快甩一下也算。拉的时候页面不滚（那张牌 `touch-action: none`，页面别处照常滚）。点一下不抽，只晃一下示意；牌发完了点一下是洗牌。键盘上回车、空格也抽。翻牌从松手的位置开始飞回牌堆上翻过来。联机一样，服务器的牌没来之前那张牌停在原处，0.7 秒没来弹回去。单机底部的「抽牌」按钮还在，不想滑可以按。大屏不抽牌，不受影响。

## 还剩什么

- 陪酒那声「hello」Steve 还没在真机上听过（2026-11-25 换的）。对话里另发了几个候选（耳语的、清亮的），要换就把新文件放成 `public/sounds/rogue/hi.mp3`，README 写了规格。
- 每张牌的别的玩法是我按 Kings Cup 的常见规矩配的（`rogue13.ts` 的 `VARIANTS`），Steve 还没看过：想加、想删、想改字都在那一处，加一种新机制才要动引擎。桌上自己写的玩法只有四种罚法可选，想要「左右都喝」「干杯」之类再加 kind。
- 摇一摇的门槛 Steve 还没在真机上试过（本地只有合成的事件）：`rogueShake.tsx` 开头的 `SHAKES`、`WINDOW_MS`、`SPAN_MS`，和传给 `useMotionWatch` 的灵敏度 0.25（越小越难触发）。
- 下滑抽牌的手感要调：拉多远算抽在 `rogueCards.tsx` 的 `PULL_PX`（72）、甩的速度 `FLICK`；翻牌的时长和抬起的高度在 `FLYER`，洗牌散开的幅度在 `sprayOf`、每张的间隔 `SPRAY_STEP_MS`，两个画面等洗牌的时间是 `GATHER_MS + RIFFLE_MS`。

## 交给别的对话

- 平台 · 大屏：`TvRogue.tsx` 2026-11-26 被我加了三处（`HouseContext` 外层、`ruleFor`、`NO_HOUSE`），为了换过玩法的牌在大屏上字对。没改别的。大屏的技能牌 `POWERS` 还按点数写死（2、5、6、8、10），技能只在这几张牌上，不受换玩法影响。
- 平台 · 大屏：照相机的快门声和闪光，手机上 2026-12-02 起改到定格结束那一刻（拿牌的手机到点才真的拍）；大屏还在开头闪、开头响，差 3.5 秒。要对齐的话大屏收到 `camera` 的 fx 后延 `ROGUE_MS.freeze` 再闪再响。
- 平台 · 大屏：`TvRogue.tsx` 的照相机只在定格阶段画钟。现在「谁动了」阶段也有 20 秒时限（`ROGUE_MS.judge`，`interrupt.endsAt` 已经是那个时刻），大屏可以照样画一个钟，不画也不影响。
- 平台 · 大屏：大屏的牌已经自动换成新牌面（`PlayingCard` 还从 `games/Rogue13` 导出）。想要牌堆厚度跟着 `v.left` 变、牌飞到弃牌堆，可以改用 `rogueCards.tsx` 的 `RogueTable`（`canDraw={false}`），底下的技能牌也可以用 `HeldCard`。不改也不影响。（2026-11-19 全站设计做了，Steve 要电视和手机画面一致）
- 平台 · 全站设计：游戏壳的底部按钮换了意思还留在原地，快速点两下会连走两步。2026-11-04 在 main 上粗查，我从来没有、最佳称号、额头便利贴都这样（流氓十三张自己修了，见「定过的事」）。要么壳里统一挡一下，要么各游戏自己挡。
- 平台 · 联机：`site/scripts/net_test.py`（`watch_test.py` 大概也是）在大厅点游戏还用 `.lobby .tile[data-tile=…]`，大厅的格子已经换成 `.board-cell[data-tile=…] .ui-tile`，所以 2026-11-13 跑 `net_test.py rogue` 一个游戏都开不起来，卡在 `start_game` 那一行。改那一行就好。流氓十三张自己的联机检查是拿改了选择器的临时脚本跑的。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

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
