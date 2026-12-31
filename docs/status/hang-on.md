# 游戏 · 抓紧了 · 状态

- 现状：changle.ca/hang-on，48 关闯关、9 关多人、6 关大团队、4 个节日关，电视局和手机局。2.0（Steve 11-27「最难的关一点也不难、多人要真配合」，12-13 做完）：24 个 v2 新关是「困难」，老困难挪「中等」，计划在 docs/hang-on-2.0/；单人列表里每关都有一个人的回放，space-47、space-48 一个人过不了，写了 solo: false。3.0（Steve 12-21「完整扫描、迭代大升级」）：手感、大厅、结算、手把手教、贴图、关卡编辑器、影子、出图，四步都上线了（#1883 到 #2044）。
- 派对夜（12-24）：两个人以上，大厅「开始」旁边，一晚五局、每局记分、领先的戴皇冠、最后领奖台。规矩在 `src/party.ts`，CONTRACTS「派对夜契约」，`npm run party-check`。
- 来追我（12-24）：一个人到顶以后把自己最快一次的影子换成一条链接 `/hang-on/c/编号`，朋友点开就追，追上了「回敬」。`src/chase.ts`、`src/host/chaser.ts`，CONTRACTS「来追我契约」，`npm run chase-check`。30 天没人追就清掉。
- 追今天的第一名（12-24）：一个人在每日一关上，和今天最快的那个人的影子一起跑，超过他，皇冠和影子就换成你；第一名还空着由「陪练」带路（上线前半个月，单人榜一天都没有人）：每一关都停下来等人，要坐台子的等台子来了才上。`src/today.ts`、`src/host/today.ts`、`src/host/guide.ts`，CONTRACTS「追今天的第一名契约」，`npm run daily-check`。改了每日一关里的关要跑 `npm run guide`。
- 叫陪练（12-24）：一个人闯关，在一个地方摔了三次或者十八秒没往前，陪练从屏幕底下探头问；点了这一局停着，他把过不去的那一下做一遍，拇指画在你自己的键上，留下手印。放的是录好的回放整个局面（`src/lessons/`，改了关卡、换了回放要跑 `npm run lessons`）。`src/lessons.ts`、`src/host/lesson.ts`、`src/host/teacher.ts`，CONTRACTS「叫陪练契约」，`npm run lesson-check`。
- 联机桌和大屏（12-30，Steve 12-26 说的三样）：声音用主站的 `site/src/lib/audio/core.ts`，没响就在大屏上说一声（`src/ui/sound-ask.ts`），手柄上开关得了；桌子主人的手柄（`&host=1`）「大家一起回桌上」，别人的「我先回桌上」（`src/ui/table-key.ts`、`src/host/table.ts`）；玩到一半回来画面照样转过来（`rotate.ts`）；手机竖着当大屏缩小放正（`upright.ts`）。CONTRACTS「联机桌契约」，`npm run table-check`。
- 主人出去再回来（12-31）：房间等他十分钟（没有别人的一直等），别人的手机说一声；网页重新打开回原来的房间、原来那一关、派对夜的比分（`src/host/carry.ts`）；他按大厅就把房间关了。CONTRACTS「主人出去再回来」，`npm run away-check`。
- 有人来有人走（12-24）：玩到一半进来的加到最后、走了的只收他自己的身体，谁都不换身体；6 秒没消息算走开了，过关不等他。CONTRACTS「玩到一半有人来、有人走」。
- 断线（12-24）：没有人说断了的线（Wi-Fi 边上、Wi-Fi 换流量）十来秒自己看得出来、自己重连，`src/net/socket.ts`，数和主站的 `site/src/online/socket.ts` 一样；`link-check` 里有一道会哑的门。
- 不迷路（12-22）：升降台有路线和到站的牌子（`src/render/rails.ts`）、6 秒没往前走边上指路（`wayfind.ts`）、掉到下面几层底下冒「回检查点」（`#fellBtn`）、升降台压下来人站到上面（`hopOn`）、按「回检查点」会记一份在哪儿卡的（`npm run reports` 里 `stuck` 开头的）。
- 决定：手机摇杆和手套（`src/pad/controls.ts`，手柄页和房主页共用）：手指看 touch 事件、鼠标看 pointer 事件，每一下和屏幕上真有的手指对一遍（12-23，浏览器有时候再也不发 pointer 事件，摇杆和手套一起死掉）；新按下去总是接管，被收起、切后台都回中松手（12-13 Steve「摇杆完全卡死，手可以动」）；菜单开着抓着的手不松（`src/pad/keep.ts`）；玩的时候要点的键写 click 就行，第二根手指的 `second-finger.ts` 会补。改了这些跑 `node scripts/finger-fuzz.mjs`。手不许卡住（12-22 Steve「手还是会卡住」）：真人玩的局面打开 `Sim.loosen()`，出生点旁边有墙就换个方向摆胳膊，手被挡着去不了摇杆指的地方 0.2 到 0.45 秒就摆回来，胳膊穿在台子里 0.1 秒就摆出来，两只手被往两边拉过头自己滑脱、人不会弹飞；回放不开，一字不差。改了手和出生点跑 `node scripts/hand-scan.mjs`（`--climbs` 照真爬法）；暂停里有「卡住了？回检查点」；出生就动不了的 table-06、table-13、van-10 不进单人（`node scripts/stuck-scan.mjs` 每关每种人数扫）。v2 新物理只给写了 `"v2": true` 的关；胳膊绕住只在玩家使劲时管（光挂着等人不动它，回放里有挂好几秒的）；动不了的关不挪台子，按规矩剔出单人。
- 派活：Codex 优先（Steve 换了 Pro）；DeepSeek 暂时不用（余额没了，12-13）；WorkBuddy、豆包多用（WorkBuddy 机器上没有 gh，补丁经 Downloads 交回）；Antigravity 不到万不得已不用。
- CI：`safari` 那一项用 Safari 的引擎把每个界面走一遍（`npm run safari-check`，这台机器上也跑得了：`npx playwright install webkit`）。v2 探针并行（#1510）后 checks 约 16 分钟；时限 45 分钟（同样的东西有一次跑了 37 分钟）。phone-check 的「房主是 0 号颜色」偶尔失败，重跑就过。
- 待办（要 Steve）：下次用大屏的时候听听声音、在自己手机上按一次「大家一起回桌上」；没有大屏的时候，主人切去微信一两分钟再回来，看是不是接着原来那一局；派对夜五局的先后、一局多长、分数公不公平；一个人玩一关、故意在一个地方摔三次，看陪练教得明不明白；发一条「来追我」给朋友，看他点开以后会不会玩；在 iPhone 上玩一局，看摇杆还卡不卡、抓上去手机震不震；玩一下 2.0 的新困难关，说哪关手感不对。
- 待办（自己）：过几天看后台 `hangon-coach`（叫了几次、看完过去了几次、到顶几次）和 `npm run reports` 里 `stuck` 开头的，看哪几处最难；看 `hangon-daily` 有没有人点进来、`npm run reports` 里有没有 `daily run refused`（冤枉了真玩的人）；每日一关还是没人玩的话，想办法把它送到人眼前（主站首页、来追我的链接）。
- 详细历史在 docs/briefs/hang-on.md。
