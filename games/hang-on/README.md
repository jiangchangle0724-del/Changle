# 抓紧了 · Hang On

changle.ca 的合作攀爬游戏：两只长胳膊抓来荡去，几个人连成一串，摔死了还笑。方案在
`docs/hang-on.md`，契约在 `CONTRACTS.md`（所有人先读），A1 的物理说明在 `docs/physics-notes.md`。

关卡写 `v2: true` 才启用手拉手人链、按链长甩力与双固定锚点手酸减免，并用 `players: [最少, 最多]` 按大厅人数挑关；旧关和回放沿用旧物理，详见契约「v2 物理契约」。`v2: true` 关卡由 `scripts/v2-rules.mjs` 按平移查重、安全平地封顶、真空隙真高墙、探针反证与回放人链正证、单人防乱按及检查点死亡预算六条铁律把关（契约「v2 验收契约」）。

C22 新机关由关卡字段启用：`ingot.required` 必送占手元宝、`bouncers` 抓不住的斜弹板、`darts` 预兆半秒后打松双手的飞签、`tethers` 两人间最长 260 px 红绳。字段、数字和画法见契约「v2 机关契约」。开发页四个练习（不进正式关池）：`/hang-on/play.html?mechanic=ingot&players=2`，把 ingot 换成 bouncer、dart、tether；可加 `&world=snow` 等换六个世界。P1 WASD/QE，P2 IJKL/UO，录制按钮保存真实输入。编辑器与远端飞签列表的网络快照留后续卡（边界原因见契约）。

C30 第二批机关也由新字段单独启用：`fog` / `bells` 定时雾和转杆铜钟、`rects[].hidden` / `flour` 隐形台子和可扔的面粉袋、`grills` 只挡物件的烤网、`movers[].shake` / `kind: 'gull'` 定时抖手的海鸥。开发页练习（不进关池）：`/hang-on/play.html?mechanic=fog&players=2`，把 fog 换成 flour、grill、gull；`&world=` 同 C22。雾和钟、扑翅预兆共用模拟时钟；显出的台子、面粉爆开和物件返回位置由手机局快照同步。字段、数字、减弱动效和编辑器暂缓原因见契约「v2 机关契约」。

C31 第三批机关同样由新字段单独启用：`peppers` 胡椒雾里攒满就憋 0.6 秒再打喷嚏，连着队友时整串人沿摇杆方向一起飞、单独喷身子不动；`crafts` 酱瓶和飞船，抓住长在上面的把手就沿把手方向喷（`pair` 要两人同时抓），推力过重心、有阻尼和限速；`flipZones` / `flips` 新抓开关后 1 秒预兆、区里重力 0.4 秒翻过来，天花板变成地；`claw` 天花板夹娃娃机，第一个到终点的人用摇杆挪车收绳、抓键夹队友身子吊进终点，拉力有上限。开发页练习（不进关池）：`/hang-on/play.html?mechanic=sneeze&players=2`，把 sneeze 换成 craft、flip、claw；`&world=` 同 C22。喷嚏条、喷口、区的翻转钟和夹爪由手机局快照同步。字段、数字和编辑器暂缓原因见契约「v2 机关契约」。

## 现在有什么

| 路径 | 是什么 |
| --- | --- |
| `src/physics/` | Rapier2D 物理（A1）：`world.ts` 世界和玩家，`config.ts` 手感参数，`level.ts` 关卡类型、样例关和机关样板关，`motion.ts` 会动的台子和转杆在第几秒在哪（物理和画面共用），`replay.ts` 无头回放 |
| `src/physics/feel.test.ts` | 原型的 20 条手感检查，移植到 Rapier 版 |
| `src/physics/extras.test.ts` | 检查点、跷跷板和箱子、回放、步长 |
| `src/physics/gameplay.test.ts` | A3 的玩法：饼干平台、弹簧蜡烛、背叛判定、召唤、落地事件 |
| `src/physics/hazards.test.ts` | A6 的机关：碰到就死的尖刺、烫、电，会动的台子，会转的杆子，按人数摆的关 |
| `src/physics/arenas.ts` | 坐不住（A7）的两个场地：转盘（桌上）、海湾浮台（温哥华），平台按 `until` 一块块塌；抢金元宝（A9d）的两个场地：元宝席、金元宝浮台 |
| `src/physics/modes.test.ts` | A7：6 个人每关都站得住、每个检查点都复活得了，比谁先（各跑各的、分两队）、坐不住、定时塌、手滑 |
| `src/physics/drone.test.ts` | 卡太久来帮手（A9c，外卖无人机）：没打开帮手不来、比谁先坐不住不来、卡久了来没人抓就走、摔多了早来、抓住带到下一个检查点 |
| `src/physics/gold.test.ts` | 抢金元宝（A9d）：两块场地站得住、一个人抓着攒够 5 秒赢、两个人一起抓谁都不算、元宝掉出去回中间、摔了回自己那边 |
| `src/physics/kitchen.test.ts` | 后厨（A10）：蒸笼喷汽（喷的时候托人托东西、停的时候不托、先报快喷了），端托盘（放着不翻、歪久了翻、掉下去和碰热锅也翻、翻了回存档的地方、过了检查点存档、抓中间端得平抓一头就翻、端着托盘在空中推不上天、托盘不到终点不算过关、手机局快照） |
| `src/physics/snow.test.ts` | 雪山（A10）：缆车（椅子从起点站走到终点站再从起点出来、站在座板上跟着走、抓着横杆跟着走到站松手、缆车厢能站），冰溜子（抓着几秒就滑、别的台子不滑、手机局快照） |
| `src/physics/tide.test.ts` | 新机关（A12）：涨潮（没写不涨；delay 秒后按 speed 涨、报 rise；站着不动被淹算 tide 死、回来时水退到下面 tideGap 再停一会儿；快照带水面），会塌的台子（站上去报 creak、到点塌、人掉下去、过 regrow 秒长回来；没人碰不塌；快照带台子） |
| `src/physics/swing.test.ts` | 新机关（A12）：摆锤（pendulumAt 最低点和摆幅；站在路上被撞飞报 bonk；抓着跟着荡到另一边；烫的碰到就死 hot），阵风（windState 先停后刮、起风丝；刮的时候矩形里悬空的人被推、外面的不推、报 warn 和 on） |
| `src/physics/stamina.test.ts` | 手酸（A11）：没开手酸一只手挂 30 秒也不松；中等一只手挂 staminaOneMedium 秒左右两只手都滑脱、报 tired 和 slip、一会儿抓不了；两只手挂得久、困难累得快；身上挂着人累得快；松手站在地上回满；手机局快照带力气 |
| `src/physics/space.test.ts` | 太空站（A10）：失重区（飘着不往下掉、摇杆喷气快不过 floatMax、飘出去重力回来掉下去、物件也飘、没有失重区的关重力照旧），拉杆（一根拉着门（all）不开、两个人一起拉门开、松手过 hold 秒关上），手机局快照带拉杆 |
| `src/physics/house.test.ts` | 老宅（A10）：钥匙（是物件、碰到它的门门就一直开着、钥匙用掉；头一回抓住报找到了；掉下去、碰到炭盆回开局或存档的检查点；门锁着隔几秒提醒一次），墙上的灯（人、灯笼碰一下就点着），手机局快照带钥匙和灯、没有的关不带 |
| `src/physics/gates.test.ts` | 踩板门（11-13）：踩着开门、走开过一会儿关、有人挡着不夹人、箱子也算、几块一起按、按人数摆、手机局快照 |
| `src/physics/items.test.ts` | A9 的道具：速冻（冻住不掉、队友能站能抓、冷却）、拉面（要先抓着墙、垂下来能挂人、到点断）、荷叶（掉得慢、能横着飘），比谁先和坐不住里没有 |
| `src/physics/boulder.test.ts` | 推大石头（11-26）：放着不动不穿地、一个人拽得慢两个人快得多、压踏板开门、掉出去回原地、半径翻倍重一倍、手机局快照 |
| `src/physics/scroll.test.ts` | 卷屏（11-26）：屏幕开局停着、按时挪、到头停（往右、往上）；落在后面被甩掉、复活在屏幕里最靠前的检查点、屏幕里没有就等；跑在前头没事 |
| `src/items.ts`、`src/item-text.ts` | 道具（A9）有哪几样、小图标（物理和房间协议也用，什么都不 import）；名字和一句话说明（中英两套） |
| `src/goals.ts`、`src/goal-text.ts`、`src/host/progress.ts` | 每关小目标和红包（A9b）：三颗星（准时、少摔、红包拿齐）怎么算、给人看的话、这台主机上记下的星和红包；`src/goals.test.ts` 测它们 |
| `src/party.ts`、`src/party-text.ts` | 派对夜（12-23）：排一晚五局、一局得几分、一晚上的账、颁奖的名头（纯逻辑，`src/party.test.ts` 测它）；给人看的话。记分板、领奖台在 `src/ui/party.ts`、`party-art.ts`，主机那一层在 `src/host/main.ts`。见 CONTRACTS「派对夜契约」 |
| `src/chase.ts`、`src/server/chase.ts`、`src/host/chaser.ts`、`chase-net.ts` | 来追我（12-24）：把自己最快一次的影子发给朋友。`chase.ts` 是主机页和服务器共用的（发什么、怎么收拾、怎么排、标题怎么写），`server/chase.ts` 存，`chaser.ts` 是主机页记的账，`chase-net.ts` 联网和记着自己发过哪几条；界面在 `src/ui/chase.ts`、`chase-sheets.ts`、`chase-card.ts`（出图）。见 CONTRACTS「来追我契约」 |
| `src/render/` | 画面（A3，Pixi 8；A8 加了 2.5D）：`stage.ts` 镜头（开局从终点扫回起点、过关推近）、图层、事件→动效、慢动作、落地影子；`backdrop.ts` 两个世界的视差背景（远景画虚化、灯的斜光）；`depth.ts` 台子的侧面，跟着镜头透视；`fore.ts` 近景虚化的光斑和热气；`terrain.ts` 平台按材质贴图、饼干、蜡烛、灯、旗；`hazards.ts` 尖的和火锅、`boulder.ts` 大石头、`crafts.ts` 酱瓶和飞船、`chase.ts` 卷屏后面追过来的雪崩、黑影、蒸汽；`dark.ts` 黑屋子的光；`dumpling.ts` 糯米团（明暗和高光、脸、帽子、眼镜、挤压拉伸、复活掉落）；`fx.ts` 粒子池（纸屑会翻面）；`framewatch.ts` 掉帧就少画（画多细三级：电脑全画，手机不画近景光斑和斜光，再掉帧台子不画侧面）；`art.ts` 色板和贴图（`art/tex/` 里画好的图，用到哪种下哪种；没下来之前用程序画的顶着，地址在 `plates.ts`、`paints.ts`） |
| `src/render/mood.ts`、`mood.test.ts` | 表情（A14）：物理给的五种之外，画面看处境加几种：被摆锤撞晕（转圈的眼睛、头上三颗星转）、底下的水离脚不到 230 像素吓（瞪眼、小圆嘴、冒汗）、手酸了累（耷拉眼皮、张嘴喘）、在刮着的风里眯眼（身子往风那边歪）、过检查点乐；谁先：晕 > 吓 > 累 > 风里 > 乐。镜头抖改成 trauma（出事往上加、每秒掉 1.5，幅度按平方，几个正弦叠起来，减弱动效时不抖） |
| `src/audio/sfx.ts` | 音效（A3）：全部 WebAudio 现场合成，没有音频文件；每个人的尖叫音高不同。什么时候能响、断了怎么接回来归主站的 `site/src/lib/audio/core.ts` |
| `src/audio/music.ts`、`themes.ts`、`composer.ts`、`tension.ts` | 背景音乐（11-13）：每个场景一首（难关是小调版），跟着局面紧张起来（有人快掉下去时更快、鼓更密）；全部现场合成。`music.test.ts` 测曲子、紧张和合成的音高 |
| `music.html` + `src/dev/music.ts` | 背景音乐试听页：选场景、拖紧张、点事件，40 秒演示，能离线导出 WAV |
| `src/look.ts` | 换装的选项（帽子、眼镜、眼睛、脸、袖子、嗓子）和中英名字，手柄页和主机共用 |
| `src/i18n.ts` | 中文 / English：`tr()`、`data-en`、语言键 |
| `src/levels.ts` | 关卡表：`levels/*.json`（C1 的 12 关，旧关 7 号起归中等，v2 关归困难）按 id 末尾的号排，最后是彩蛋关「桌上杂技」；`levelsFor(玩法)` 给每种玩法自己的一串（大团队是 `levels/team/`，坐不住是场地）；节日关 `levels/fest/` 节日那几天排在简单那一串最前面 |
| `src/fest.ts`、`src/render/festive.ts` | 节日关（11-26）：哪天是哪个节日（春节、中秋、圣诞、万圣节，按本地日期；`?fest=xmas` 当成圣诞、`?fest=none` 不要节日），画面上挂的装饰（灯笼、彩灯、南瓜灯、月亮、烟花、孔明灯、蝙蝠）。`src/fest.test.ts` 测日历和节日关排在哪（CONTRACTS「节日关契约」） |
| `src/server/` | 房间服务（A2）：`worker.ts` 是 Cloudflare Worker 和 Durable Object `HangOnRoom`，`room.ts` 是房间逻辑（纯，有测试）。Cloudflare 只做三件事：发房间码、交换 WebRTC 信令、直连失败时中转输入。联机桌（A15）：`GET /hang-on/api/rooms/CODE` 回这局在大厅、在玩还是结束了；主机连房间带钥匙，一局只有一个主机（另一台是 `hostTaken`）。闪退自动记录（11-25）：`reports.ts` 和 Durable Object `HangOnReports`（一个盒子），页面那头是 `src/report.ts`，见 CONTRACTS「闪退记录契约」。每日一关的排行榜（11-26）：`board.ts` 和 Durable Object `HangOnBoard`（一个盒子），`POST/GET /hang-on/api/daily`，见 CONTRACTS「每日一关契约」 |
| `editor/index.html` + `src/editor/` | 关卡编辑器（11-26，12-22 换成 3.0）：`/hang-on/editor/`，画关、试玩、分享（整关在链接里）；`model.ts` 是关和工具（`model.test.ts` 测它），`main.ts` 画和点，`still.ts` 给游戏的画面一个停着的局面，`play.ts` 试玩，`sheets.ts` 几张纸，`templates.ts` 搭好的样子，`words.ts` 和 `tool-art.ts` 是字和图。见 CONTRACTS「关卡编辑器契约」 |
| `src/custom.ts` | 自制关（11-26）：码怎么压、怎么解，别人给的关怎么收拾（`cleanCustom`，只留编辑器放得出来的、数夹在范围里）；主机页 `?custom=码`、手机局的 `Cast.custom` 用。`src/custom.test.ts` 测它 |
| `src/daily.ts` | 每日一关（11-26）：温哥华的日期、每天挑第几关、成绩怎么收拾和排（主机页和房间服务器共用）；挑哪关在 `src/levels.ts` 的 `dailyLevel`。`src/daily.test.ts`、`src/server/board.test.ts` 测它们 |
| `src/today.ts`、`src/host/today.ts`、`src/ui/today.ts`、`src/climb.ts` | 追今天的第一名（12-24）：每日一关里和今天最快的那个人的影子一起跑，超过他就换成你。`climb.ts` 是影子怎么收拾、信不信得过（来追我也用）。CONTRACTS「追今天的第一名契约」 |
| `src/lessons.ts` + `src/lessons/`、`src/host/lesson.ts`、`src/host/teacher.ts`、`src/ui/lesson.ts`、`src/render/prints.ts` | 叫陪练（12-24）：一个人卡住了，陪练从屏幕底下探头，把这一段做一遍给你看。示范是录好的单人回放整个局面（`npm run lessons`），什么时候问、放哪一段在 `lesson.ts`，规矩见 CONTRACTS「叫陪练契约」 |
| `src/guides.ts` + `src/guides/`、`src/host/guide.ts`、`src/host/clockwork.ts` | 陪练（12-24）：每日一关第一名还空着的时候带路的那一个。`npm run guide` 把每关录好的回放在真的物理里跑一遍，存成他怎么爬、在哪儿停下来等、下一段照哪一样机关的钟；每日一关里的关改过就要再跑一次 |
| `src/boot.js` + `src/again.ts` | 网站更新、断网的时候文件没下到：打开那一下归 `boot.js`（四个页面原样带着，最普通的写法），晚下的那几块归 `again.ts`。见 CONTRACTS「网站更新的时候」 |
| `src/net/` | 链路（A2）：`protocol.ts` 房间和链路的消息，`host-link.ts` 主机这头（发 offer、不可靠无序的数据通道、每 250 ms 量往返、3 秒没通就绕路），`pad-link.ts` 手柄这头（答 offer、每帧发输入、断了自己回来），`latency.ts` 往返统计，`snap.ts` 手机局的画面快照（主机压、手机拼成 `RemoteSim`） |
| `index.html` + `src/host/` | 主机页：开房、跑物理、画画面、发菜单。在手机上打开就是手机局（房主也玩），电脑、电视上打开是大屏。大厅、结算、各张纸在 `src/ui/`；精彩回放在 `highlights.ts`，大厅里自己动的糯米团在 `idle.ts`，一个人闯关时和自己最快的一次一起跑在 `shadow.ts` |
| `src/ui/` | 界面（3.0）：四种屏幕（房主手机、加入的手机、电视、电视局的手柄）共用的大厅 `home.ts`（`front.ts` 管它和它的几张纸）、选关地图 `map.ts`、邀请 `invite.ts`、换装和道具 `wardrobe.ts`、扭蛋机和成就和排行 `prizes.ts`、设置 `options.ts`、菜单 `pause.ts`、结算 `results.ts`、加入那页 `join.ts`、顶上那一条 `hud.ts`、摇杆和手套 `thumb.ts`、锁着竖屏也能玩 `rotate.ts`、第一次玩手把手教 `coach.ts`（走到哪一步看手上做到了没有：`coach-steps.ts`）、结算页「晒一下」出一张图 `share-card.ts`（到顶那一刻的画面是 `Stage.photo`）、邀请页的「邀请图」`invite-card.ts`、代替 emoji 的小图和表情的脸 `pics.ts`。见 CONTRACTS「界面契约」 |
| `watch/index.html` + `src/watch/` | 观众页（11-26）：不玩的人手机上押谁先掉、投票帮一把或捣个乱、起哄；只连房间不走直连，不画画面。账和单子在 `src/crowd.ts`，大屏和手机局共用的飘字、盖一层在 `src/crowd-ui.ts`（CONTRACTS「观众契约」） |
| `pad/index.html` + `src/pad/` | 加入的手机。扫码进来只问名字（来过的直接进去）。手机局里 `view.ts`（带 Pixi，用到才下载）在后面画画面，电视局里就是手柄。左半边按住拖动是浮动摇杆，右半边两只手套按住就是抓，一个拇指能来回滚（`controls.ts`，手机局的房主也用）；手套上面是道具键（速冻、拉面、荷叶），队友摔死时亮救生圈（召唤）；右上角的笑脸是八句表情和放屁。大厅和结算跟主机一样：谁按开始、下一关、回大厅都行，电视那边不用碰。iPhone 不给网页全屏：设置里写了怎么「添加到主屏幕」（`public/pad.webmanifest`，主机页是 `app.webmanifest`） |
| `play.html` + `src/dev/` | 物理开发页：不联网，键盘 / 鼠标 / 触屏直接玩，画面和主机页同一套，能录回放。样板关 `?level=proto-10`（推大石头）、`proto-11`（卷屏）在 CONTRACTS「推大石头、卷屏」；`?fest=xmas`（cny、midautumn、halloween）挂节日的装饰 |
| `scripts/link-check.mjs` | 联机检查：一台主机页加两个手柄页对着本地房间服务跑一遍（直连、绕路、掐线 5 秒内回来；线哑了、没人说断了，十来秒自己回来） |
| `scripts/lobby-check.mjs` | 大厅检查：真点开始、切语言、到顶出结算、下一关、回大厅；手柄上选关、换难度、改名字；小屏幕上的键点得到 |
| `scripts/party-check.mjs` | 派对夜检查：三部手机走一晚五局，每部手机上的分和主机的账一样，打到一半回大厅能接着打，皇冠落在分最高的人头上，五种大小的屏幕上键都点得到；电视上再看一局 |
| `scripts/chase-check.mjs` | 来追我检查：一部手机发影子、另一部点开链接追，没追上、追上、改名、回敬、发的人回来看到有人追过；链接过期、来了别人、电脑上点开；长名字、英文、宽字体，七种大小的屏幕上键都点得到 |
| `scripts/away-check.mjs` | 主人出去再回来（12-31）：切出去几秒，别人的手机就说一声，回来接着原来那一局；网页重新打开、换个标签页打开，还是原来的房间、原来那一关、派对夜的比分；他按了大厅，别人马上知道；一个人玩的回大厅，还是那一关；两种引擎都跑 |
| `scripts/table-check.mjs` | 联机桌和大屏检查（12-26）：浏览器不让响的时候大屏上说一声、点一下真的有声音、手机上开关得了；玩到一半页面重开，竖着拿的手机照样转过来、键不叠；桌子主人按「大家一起回桌上」，大屏和每部手机都回，别人按只是自己走；大屏关掉了、主人先一个人回了桌子也收得了；手机竖着当大屏；两种引擎都跑 |
| `scripts/lesson-check.mjs` | 叫陪练检查：摔三次他探头问、这一局停着、两根拇指画在键上、抓着的手不松、手印、再看一遍放慢、过去了收掉；从暂停里叫、切出去、返回键、朋友进来、电脑按 C、英文、七种大小 |
| `scripts/daily-check.mjs` | 追今天的第一名检查：第一名空着由陪练带路、坐上第一、改名、第二个人来追（慢了、断网、超过他）、原来的人看到被抢走了再抢回来；乱交的不收；第一次玩、来了别人、断网打开、电脑、长名字、英文、过了半夜。和 `chase-check` 合用的在 `scripts/check-kit.mjs` |
| `scripts/lessons.mjs` | 示范（`npm run lessons`）：把一个人能过的每一关录好的回放在真的物理里跑一遍，整个局面一秒记 20 张，写 `src/lessons/`；改了关卡、换了回放就要再跑（`npm run lessons -- table-01` 只看不写） |
| `scripts/guide.mjs` | 陪练怎么爬（`npm run guide`）：把每日一关里每一关录好的回放在真的物理里跑一遍，挑几处停下来等人的地方，写 `src/guides/`；这些关改过就要再跑 |
| `scripts/phone-check.mjs` | 手机局检查：一部手机开房自己也玩，两部手机进来都有画面，倒数、到顶、结算、再来一次跟着走，直连 20 张一秒、绕路 10 张一秒，电视局的手柄不下载画面；锁着竖屏开局画面自己转过来、摇杆跟着转 |
| `scripts/finger-fuzz.mjs` | 三根手指在真页面上乱按：手指按着手套手就得抓着，全抬起来就得松。改了摇杆、手套、菜单、补 click 以后跑几遍（`node scripts/finger-fuzz.mjs 2 120`、`… 3 120 tall`） |
| `scripts/hand-scan.mjs` | 手会不会卡住：每关、每种人数照真人玩的规则乱按一阵，摇杆推着、空手却到不了该去的地方多久、在哪儿，有没有谁被弹飞（`--ids 关,关 --seconds 40 --seeds 2`）。改了手、胳膊、出生点以后跑 |
| `scripts/safari-check.mjs` | iPhone 的引擎检查：用 Playwright 的 WebKit（Safari 的引擎）照三种 iPhone 的大小、中英文各把每个界面走一遍，键不出画面、不被切、不被盖、不互相叠，招牌整个露着，页面不报错，大文件只下一遍；派对夜的大厅、记分板、领奖台、出的图也看；再装作网站刚更新、旧文件没了，看页面能不能自己好 |
| `scripts/ios-look.mjs` + `scripts/ios-look-page.js` | 苹果的 iPhone 模拟器里走一遍，竖着横着各拍一套：给 PR 贴标签 `ios-hang-on` 就跑（`.github/workflows/hang-on-ios.yml`），图在那次运行的 artifact 里。页面自己点（只有 `LOOK=1` 打的包带着，上线的没有） |
| `scripts/level-shots.mjs` | 给每一关拍小图（照录像跑到好看的地方拍一张，存 `art/shots/<关>.webp`）：新关、改了画法以后跑 `node scripts/level-shots.mjs [关的编号…]` |
| `scripts/pictures.mjs` | 对外的图：发链接时的大图、来追我链接的大图（`chase`）、主屏幕图标、主站游戏页「看图就会」的三张，全从游戏里拍。画法大改以后重跑（主站那三张已经上线的要换名字，见 `docs/ART.md`） |
| `scripts/textures.py` | 台子的贴图：木板、青花瓷、钢板、茶布、冰、雪、青砖、舱壁、竹编，全是代码画的，存 `art/tex/`（要 cairocffi、numpy、opencv、pillow） |
| `scripts/ui-font.py` | 界面字体：把代码里写到的中文字挑出来做成小文件。加了新的中文要重跑 |
| `scripts/run-levels.mjs` | 关卡验收（`npm run levels`）：每关的格式、大小、检查点、机关、回放都得过；难关和按人数摆的关另有规则（`CONTRACTS.md`「关卡契约」） |
| `scripts/probe.mjs` | 乱按探路（`npm run probe`）：每一段让 1 个人、2 个人乱按，看到不到得了下一个检查点；大关每关至少两段一两个人过不去（`CONTRACTS.md`「大关（C9）」） |
| `scripts/ip-check.mjs` | 法律线：docs/ 之外不出现原版的名字 |
| `proto/` | 最早的 Verlet 软体手感原型，零依赖，留作参照（`node proto/sim.test.mjs`） |

`npm run levels` 的 v2 探针按关、种类和段分批交给 `availableParallelism()` 个线程（回放时留一个 CPU 槽位给主线程，回放后用满），用 `HANG_ON_LEVELS_THREADS=1` 可串行跑，种子、次数与结果顺序不变。

## 命令

```sh
npm ci
npm test            # 物理 20 条 + 附加 + 房间逻辑 + 往返统计（vitest，node 里无头跑）
npm run typecheck   # 页面和 Worker 各一套类型
npm run build       # 三个页面 → dist/hang-on
npm run dev         # 整套本地跑：http://<这台电脑的 IP>:8787/hang-on/，手机同一个 Wi-Fi 扫码进来
npm run link-check  # 先 npm run dev，再开一个终端跑它（需要 playwright 的 Chromium：npx playwright install chromium）
npm run lobby-check # 同上：大厅、结算、下一关
npm run phone-check # 同上：手机局（RENDER=1 房主也画画面，看截图用）
npm run party-check # 同上：派对夜（一分多钟）
npm run chase-check # 同上：来追我（四分钟）
npm run daily-check # 同上：每日一关、追今天的第一名（五分钟）
npm run away-check   # 同上：主人的手机就是主机，他切出去、网页被收掉再打开（ENGINE=webkit 用 Safari 的引擎）
npm run table-check  # 同上：联机桌和大屏（声音、大家一起回桌上、玩到一半回来；一分钟；ENGINE=webkit 用 Safari 的引擎）
npm run lesson-check # 同上：叫陪练（两分钟；SHOTS=1 画出来看截图）
                    # 背景音乐试听：npm run dev 以后开 http://localhost:8787/hang-on/music.html
npm run safari-check # 同上：Safari 的引擎里走一遍每个界面（npx playwright install webkit）
npm run play        # 只跑物理：http://localhost:5173/play.html（?level=table-03 选关，?players=6 放 6 个人量帧时间，?level=proto-02 / proto-03 是机关样板关，proto-04 是踩板门样板关，proto-05 是后厨样板关（蒸笼喷汽、端托盘），proto-06 是雪山样板关（缆车、冰溜子），proto-07 是老宅样板关（钥匙开门、黑屋子、灯笼、点灯），proto-08 是太空站样板关（失重区、拉杆，`&players=2` 两个人一起拉），proto-09 是新机关样板关（会塌的台阶、摆锤、阵风、涨潮），?stamina=1 不管关写没写都开手酸，?helper=1&helpLate=5 打开外卖无人机、卡 5 秒就来，
                    #   ?mode=race（&teams=1 分两队）/ ?mode=last&level=arena-01 / ?mode=gold&level=gold-01 试玩法，?phone=1 照手机的画法画，
                    #   ?item=freeze / noodle / leaf 每人带一样道具，P1 按 F、P2 按 P 用，?live=1 正式玩的手感）
npm run levels      # 关卡验收：每关的规则加回放（-- --screenshots 重拍 docs/levels/ 的截图）
npm run envelopes   # 红包：从四人回放里给每关挑 3 个藏红包的地方（回放或关卡改了以后重跑）
npm run probe       # 乱按探路：大关每关至少两段一两个人过不去（-- table-06 只报告一关，--quick 少按几次，--live 照正式玩的手感按）
python3 scripts/textures.py # 台子的贴图：改了画法以后重画（写名字只画那几张：wood ceramic…）
python3 scripts/ui-font.py  # 界面字体：加了新的中文字以后重新挑一遍（src/ui/fonts/，要 fonttools 和 brotli）
npm run record      # 同上，一进来就录输入，停止时下载回放 JSON
npm run ip-check    # 法律线，CI 里为零才合并
npm run reports     # 闪退自动记录：线上的页面报过哪些毛病（node scripts/reports.mjs http://127.0.0.1:8787 看本机的）
```

主机页：只在接电视的那台电脑上开。「键盘加入」后 WASD 指方向、Q E 抓、R 召唤、F 用道具、1 到 8 说一句表情、P 放屁，自己一个人也能试。
「绕路模式」是测试用的：不直连，全部经 Cloudflare 中转，看看备用路好不好用，地址带 `?relay=1`。`?render=0` 只跑物理不画画面（联机检查用）。
控制台里 `hangOn.sim`、`hangOn.peers()`、`hangOn.pickLevel(i)` 看状态和换关；手柄页 `hangOnPad.link.simulateDrop()` 模拟关 Wi-Fi。

## 玩法（A7）

单人列表按 `src/levels.ts` 的 `soloLevel` 筛选；`npm run levels` 要求其中每个老关（包括彩蛋「桌上杂技」）有 `levels/replays/<id>.p1.json`，从正常出生用一个人的普通输入过关，并按原规则档启用手酸。v2 单人关的主回放本身必须是一人回放。`solo: false` 和必须同时拉远处双拉杆的关不进单人列表；四人回放不能代替单人证明。

新增单人证明检查输入、真实通关、用时和死亡预算；若终点先于某个检查点，不要求绕路。原有四人、按人数摆法及简单/中等新场景与节日单人回放的检查点和机关教学验收继续保留。

大厅里开局前先选单人还是多人（没人点过就跟着人数走），多人再选玩法：一起闯关、大团队（4 到 6 个人的大关，C9 做好才出）、比谁先（各跑各的，或者甜队对咸队）、坐不住（摔了不复活，平台会塌，一个地方抓久了手会滑，最后挂着的赢）、抢金元宝（只有你一个人抓着元宝时攒时间，攒够 5 秒赢一局，先赢 5 局的赢）。闯关和比谁先最后选难度：简单（旧关 1 到 6 号和彩蛋关，显式 `tier: 0` 的旧关照旧）、中等（旧关 7 号起，含原困难关；显式 `tier: 1` 照旧）、困难（`v2: true`、`tier: 2` 的 24 个新关）。单人困难只有 table-204、van-208、kitchen-212、snow-216、house-220；多人困难按房间人数筛。旧关显式 `tier: 2` 也归中等，关卡自己的手酸、检查点、死亡预算和回放设置保持原样。每日一关仍用重排前的 26 关，节日档不变。

Easy keeps the original levels 1–6, the bonus level and older levels explicitly marked `tier: 0`. Medium contains the older levels from 7 onward, including former Hard levels; explicit `tier: 1` stays Medium. Hard contains the 24 new 2.0 levels (`v2: true`, `tier: 2`), filtered by player count. Solo Hard has five levels: table-204, van-208, kitchen-212, snow-216 and house-220. Older levels marked `tier: 2` also move to Medium. Each level keeps its original stamina, checkpoints, death budget and replay settings. The daily pool stays at its original 26 levels, and the Holiday tier is unchanged.
最多 6 个人：电视局 6 个手柄，手机局房主加 5 部手机。规则在 `CONTRACTS.md`「玩法契约」；主机页 `?mode=race&teams=1`、`?mode=last`、`?mode=gold`、`?side=solo&tier=2` 直接开到那里。

单人和多人「一起闯关」的难度里选「节日」，全年都能按圣诞、春节、万圣节、中秋的顺序只玩这四关；节日期间「简单」仍把当期节日关放在最前面。

## 小目标和红包（A9b）

闯关和大团队每关三颗星：准时到顶、全队少摔、关里的 3 个红包都拿到。倒数时写着，玩的时候顶上数红包，结算页打星，大厅的关卡卡片和地图上是拿到过的星。记在开房的那台设备上（换一台从头来）。规则在 `CONTRACTS.md`「小目标和红包契约」。

## 手机局（没有电视、没有电脑）

在手机上打开 `changle.ca/hang-on`（或者 `?phone=1`）就是手机局：这部手机开房，房主自己也玩（摇杆和抓键压在画面上），
别的手机扫码进来，每部手机上都有画面。房主那部手机跑物理，每 50 ms（绕路 100 ms）给每部手机发一张快照，
别的手机不跑物理，只在两张快照之间匀着画；声音各放各的人。细节在 `CONTRACTS.md`「手机局契约」。
触屏设备在大厅的设置里换手机局和电视局（比如平板想当电视用）；投屏到电视、用电视局（`?phone=0`）时，开局也全屏、不让屏幕睡着。
手机锁着竖屏也能玩：大厅竖着横着都排好了，开局画面自己转过来（`src/ui/rotate.ts`）。
iPhone 的 Safari 横着只有 750 × 342 左右（上下的栏占掉一截）：大厅的开始、结算的下一关、加入那页的「进去玩」都不用往下滚就点得到，
`npm run lobby-check`、`npm run phone-check` 按这个大小查。
Safari 排版和 Chrome 不一样的地方只有它自己的引擎看得出来（12-22：「晒一下」的键被挤出纸外、二维码成了长条、913 KB 的物理下了两遍，
Chrome 里都是好的）：改了界面跑一遍 `npm run safari-check`，CI 里也有。写样式时留心：图片放进 `auto` 宽的格子要写明宽，`svg` 的高不写 100%。
中文一行放不下时在逗号、空格那儿断，不把词拆开（`ui.css` 里 `body:lang(zh)` 的 `keep-all`）；数字和「秒」「次」之间写不断开的空格（`\u00a0`），网址包一层 `.nb`。

## 画面是怎么画的（A3）

Pixi 8，WebGL（没有就退到 canvas）。远景是画，台子的贴图是代码画好存成图的，别的都是现场画的：

- 屏幕空间：天空渐变 → 三层视差剪影（年夜饭桌：灯笼、碗、茶壶、蒸笼；温哥华：雪山、吊桥、楼群的灯、海边的树；中餐馆后厨（A10）：白瓷砖墙、调料架、挂着的锅铲炒锅、一排灶眼的火；雪山（A10）：雪峰、松树和缆车塔架、亮灯的木屋；老宅（A10）：月亮、马头墙、老梅树、月亮门、窗棂、红漆柱子和灯笼；太空站（A10）：星云、带光环的大行星、空间站的桁架和太阳能板、舱段、钢梁）→ 蒸汽 / 雨 / 雪 / 萤火虫 / 流星 → 世界 → 黑屋子的光照图（老宅，有 `dark` 的关才有：乘在世界上，只有灯照到的地方看得见）→ 暗角。
- 世界空间：深渊的汤 → 平台（九种贴图，从左上角铺起，越往下越暗；顶上一道亮边，一眼看出哪儿能站；细木条画成筷子）→ 物件 → 绳子（面条）→ 拖尾 → 糯米团 → 粒子 → 汤面（人掉进去就被盖住）。
- 镜头跟着活着的人的中心走，人散开就缩到都能看见，关卡比画面窄就居中。
- 动效读 `docs/hang-on.md` 的「动效清单」：抓上冒星闪手套、沿速度拉伸、落地压扁、眼睛跟摇杆、拖尾、摔死慢 0.3 秒加抖镜头加闪一下、复活从天上掉、过关纸屑加一起跳、「×× 松手了」横幅。`prefers-reduced-motion` 下不抖不闪不拉伸、粒子减半。
- 换装：大厅里点自己，帽子、眼镜、眼睛、脸（胡子、雀斑、创可贴）、袖子颜色、嗓子（摔下去怎么叫）都是图，点哪个戴哪个，经房间发给主机。手套左蓝右橙不能换。
- 中英：加入那页右上角、大厅的设置和玩的时候的菜单里各有语言键；默认跟主站的设置或手机语言。
- 远景画：六个世界和圣诞各一张（`art/<世界>-far.webp`，来源记在 `art/README.md`），铺满、下半截压暗、跟镜头横着竖着挪一小段，剪影藏掉；删掉图就回到全程序画。
- 打开得快（3.0）：Rapier 的 wasm 单独一个文件（`vite.config.ts` 的 `wasmFile`，字节和包里的一模一样），边下边编译，主机页一打开就先要它；以前是 base64 塞在 3.5 MB 的脚本里。
- 界面（3.0）：`src/ui/`，普通 DOM，不用框架。颜色、键、纸在 `ui.css`；图标 `icons.ts`（Phosphor，MIT）、手套红包这些 `glyphs.ts` 自己画的；字体自己发（`fonts/`，Chiron GoRound 和 Baloo 2，都是 OFL）。大小用 cqw / cqh，不用 vw / vh。

## 链路是怎么走的

手机局里同一条路反过来也走：主机把画面快照从同一条数据通道发回每部手机（没直连就经房间，100 ms 一张）。

```
手机手柄页 ──WebRTC 数据通道（unordered, maxRetransmits 0），同一 Wi-Fi 直连──▶ 主机页（唯一跑物理的地方）──HDMI──▶ 电视
     │                                                                        │
     └──────── 房间 WebSocket：进房、座位、信令、（直连没通时）输入中转 ────────┘
                                   Cloudflare Worker + Durable Object（一个房间一个）
```

- 手柄每次连上房间就对主机说 hello，主机发 offer，手柄答，ICE 候选边走边发。通道开了就是「直连」；
  3 秒没开就标成「绕路中」，输入照样经房间转过来（30 Hz），通道什么时候通了什么时候切回去。
- 主机每 250 ms ping 一次每个手柄（走通道，没通道就绕路），往返的中位数显示在左上角：60 以下绿，
  120 以下黄，再高红。每 250 ms 还给手柄发一个小包：颜色、两只手、摔死次数、往返、阶段、直连还是绕路。
- 手柄的 WebSocket 断了自己回来（0.4、0.8、1.6…最多 2 秒一试），回来再说 hello，主机重新发 offer。
- 断了不一定有人说（走到 Wi-Fi 边上、Wi-Fi 换流量，浏览器自己要一两分钟才知道，12-24）：页面亮着的时候每 4 秒问一声「?」，
  Cloudflare 替房间回「!」（`setWebSocketAutoResponse`，不叫醒房间），9.5 秒什么都没听到就当断了重连；去连的那一下 6 秒没接通也不等了
  （接连几次等 9 秒、14 秒）；从别的 App 回来、解开锁屏马上问一声。主机、手柄、观众三种页面都是这一个 `src/net/socket.ts`，和主站的
  `site/src/online/socket.ts` 一套数。
  断着的时候主机把它的方向归零但手不松，角色原地挂着不死。
- 主机不在，房间等它十分钟（一个别人都没有就一直等到闲太久）；网页被系统收掉、又打开，回到原来的房间、原来那一关（`src/host/carry.ts`）。手柄断开座位留 2 分钟。

## 用物理

```ts
import { createSim, sampleLevel } from './src/physics';

const sim = await createSim(sampleLevel(), 2);   // 初始化 wasm，搭关卡，放 2 个人在起点
sim.setInput(0, { ax: 1, ay: -0.3, gl: false, gr: true });   // 手柄输入（CONTRACTS 的 PadInput）
sim.step(1 / 60);                                 // 内部固定 120 Hz
sim.players[0].body;     // { x, y, vx, vy }
sim.players[0].arms[1];  // { hand, pts, grip }
sim.events;              // 本帧的 grab / release / death / respawn / checkpoint / win
```

关卡是 JSON（`Level` 类型，字段见 `CONTRACTS.md`「关卡契约」），`runReplay(level, replay)` 按录好的输入无头跑一关。

## 上线

和一起跳（`games/party-server`）一个模式：自己的 Worker，合并 `main` 就部署。2026-11-04 连上 Cloudflare：
Workers Builds 名字 `hang-on`（和 `wrangler.jsonc` 的 `name` 一样），根目录 `/games/hang-on`，构建命令 `npm run build`，
部署命令 `npx wrangler deploy`，监视路径 `games/hang-on/*`，预览分支的构建关着（Durable Object 不在预览里），
API token「suibian build token」。没有密钥。两个 Durable Object：房间（一房一个）、闪退记录的盒子（一个，`wrangler.jsonc` 的 migrations v2）。
`changle.ca/hang-on/`（主机）和 `changle.ca/hang-on/pad/`（手柄）答话；网址以后要改只改 `wrangler.jsonc` 的 `routes` 和 `vite.config.ts` 的 `base`。
`BASE=https://changle.ca npm run link-check` 对着线上跑一遍联机检查（11-04 全过：直连往返约 20 ms，绕 Cloudflare 约 120 ms）。
