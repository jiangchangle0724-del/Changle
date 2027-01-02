# 3D 图：每个游戏和工具都是一个玩具

首页的转桌、游戏卡、所有列表、电视画面用的图，都是这里自己建模、自己渲染的（Blender，代码在 `site/scripts/art/`），
没有买图，也没有用别人的图。同一个镜头、同一套灯、同一种质感（亮面搪胶玩具），所以放在一起是一家的。

## 在哪、怎么用

- 图在 `site/public/art/v1/`，网页里只写名字：`art("thumb", "king")`（`site/src/lib/art.ts`），或者直接用组件
  `<Art name="king" />`（`site/src/ui/Art.tsx`，`set="hero"` 是大图）。名字就是游戏的 id；工具是 `when` `go` `eat` `tuan`
  `split` `finance` `jian` `currency` `clock` `price`，另有 `wish`（星星罐）`tip`（啤酒）`join`（红凳子）`nye`（香槟）`cny`（灯笼）`vip`（戴皇冠的团子，会员页）。
- 派对用的（`site/scripts/art/party.py`，打碟先用，别的页面随便拿，只有 `hero` 和 `thumb`）：`fire` `clap` `heart` `popper`
  `cheers` `laugh` `rose` `cold`，`xmas`（圣诞树）`cake` `gift` `camera` `mic` `duet` `speaker` `guitar` `taxi`（红色的士）
  `lightstick` `tape`（磁带）`family` `crate`（唱片箱）`star`（戴墨镜唱歌的星星），`megaphone` `rocket` `shock` `fail` `taunt` `rude`。
- 题卡用的（`site/scripts/art/cards.py`，我从来没有先用，别的页面随便拿，只有 `hero` 和 `thumb`）：`cozy`（日常：抱枕头的团子）
  `abroad`（海外：贴枫叶的行李箱）`desk`（职场校园：转圈眼的笔记本）`imp`（特辣：红色小恶魔，拿着辣椒）`pencil`（自己出题）`oracle`（AI 出题）`count-1` `count-2` `count-3`（数到三的手套）。
- 纸袋人（`site/scripts/art/bag.py`，我从来没有的「谁干的」，只有 `hero` 和 `thumb`）：`bag-left` `bag-right`（眼睛往两边瞄）`bag-smug`（得意）
  `bag-wow`（被抓到）。和 `guest/` 的团子用同一套机位画，叠在谁头上都正好盖住，摘掉以后人还在原地。网页里是 `<Bag />`（`site/src/games/WhoCard.tsx`）。
- 一个玩具三张：`dish`（摆在盘子上，给转桌，448）、`hero`（单独一个，大，640）、`thumb`（单独一个，小，288）。
- 玩什么有自己的一套（`tools/events/art/`，README 写着怎么重画）：转盘上的小温哥华一天 48 张、12 个分类玩具、出门的团子（围巾、
  雨伞、帽子、跨年帽）、会滚的骰子、太阳月亮云。网址 `/go/a/v1/…`，同一个域名的别的页面也能直接用，比如 `/go/a/v1/toy/festivals.webp`。
- `mascot/`：骰子团子的表情：idle blink left right wave cheer dizzy wow point。
- `guest/`：坐在联机桌边的人（`site/scripts/art/guests.py`，网页里 `<Guest c={4} hat="cat" mood="cheer" />`，`site/src/online/table/Guest.tsx`）：
  骰子团子换二十种颜色（`shared/looks.ts` 的 `SEAT_COLORS`，桌上没有两个人同色；`tests/twenty.test.ts` 数每一套图够不够二十个），头上戴一样东西。一层一张，都在同一个位置画的，叠起来就是一个人：
  `body-0`…`body-19`、`arm-0`…`arm-19`（一只手，竖直向上，网页放到两边再转）、`face-*`（smile blink left right down happy wow dizzy squeeze）、
  `hat-*`（`HATS` 十六样加主人的 `crown`）。360 见方，脚在 86.7% 高的地方。加一顶帽子：`guests.py` 里画，`HATS` 末尾加名字，
  `online/table/DressUp.tsx` 的 `HAT_NAME` 写中英文。最佳称号的台上也戴它们（`party/superlatives/night/Hat.tsx`）。有季节的（圣诞帽、羊角帽）在 `online/table/season.ts` 的 `inSeason`。
  心情（`site/scripts/art/feels.py`，`shared/loud.ts` 的 `FEELS` 十二种）也在这一套里：`face-rage` 这样的脸，会变色的五种（暴怒、发财、冻住、石化、灵魂出窍）另有
  `body-*` `arm-*`，暴怒背后的火 `feel-flames`，冻住头上的冰 `feel-ice`；冒出来的气、眼泪、心、金币、闪电、雪花、星星、小灵魂在 `feel/`。被主人禁言的人嘴上贴两条胶带（`hush`，叠在脸上面、帽子下面）。变色的团子在真心话大冒险里要自己的三个姿势
  （`truth.py rage`…，`truth/rage-rest`），在谁是卧底里要自己的手（`undercover.py felt`，`undercover/v1/arm/rage`）。
  联机桌中间的桌号牌是 `table/sign`。分享图（`public/og/`，聊天里发链接时的预览）也用这些图：`og.html` 排版，`python3 scripts/og_images.py` 拍下来。游戏的是「上菜」那一幕（游戏自己的颜色、盘子里的玩具、名字），首页和联机桌的是一桌人。
- `stand/`：队伍站的圆台和他们身上的东西（`site/scripts/art/stand.py`，2026-12-26）。`round` 是一圈灯泡的圆台，`round-top` 是台面的白色遮罩，网页给它套上队伍的颜色。
  其余的和 `guest/` 同一个机位、同样 360 见方，叠上去就是戴着：`glass` `glass-over`（顶着的水杯、翻掉的）、`bowl` `bowl-over` `bowl-gold`（汤碗、扣在头上的、金的）、
  `bomb`（引线炸弹）、`bang`（炸开的一团，垫在人后面）、`camera`（举着的手机，配 `wave`）、`hat-red` `hat-blue` `cap-red` `cap-blue`（特工帽，队长的带墨镜）、
  三张脸 `face-stone` `face-hold` `face-burst`。网页里是 `<Stand>`（`site/src/party/stand/`）：几个人都站得下，后排从前排的空里露脸，名字不互相盖。
  加一样东西：`stand.py` 里画、`Stand.tsx` 的 `Wear` 加名字。追着镜头跑的六十个动作是网页现画的身体，头是玩家自己的（`party/shot/Poser.tsx`）。
- `wheel/`：命运转盘每一格的小玩具（320；别的格子借 `thumb/` 的，单子在 `src/data/wheelPlays.ts` 和 `games/wheel/pictures.ts`）和盘心抬头看的骰子团子 `up` `upshut`（640）。脚本是 `scripts/art/wheel.py`：`python wheel.py 名字`，小样加 `--draft`。
- `prop/`：游戏台面上的道具（`site/scripts/art/props.py`，网页里 `prop("bottle")`，`site/src/ui/props.ts`）：
  从正上方看的 `table` `bottle` `wheel` `hub` `flap`（网页转它们），`lid` `saucer`（盖子能掀），骰子六个面 `die-1`…`die-6` 和
  翻滚的 12 格 `tumble`，杯子分三层 `glass` `beer` `foam`（酒面能升降），签筒 `cup`、签 `stick` `stick-number` `stick-king`，
  手套 `hand-0`…`hand-5`（伸几根手指）。每张都是正方形，正中就是它转动的那个点。画一样：`python draw.py bottle`。
- `deck/`：猜歌名的唱片机，从正上方看（`site/scripts/art/deck.py`）：`base`（转盘、金边、一圈灯泡，亮不亮由网页画）、`vinyl`
  （一张唱片，反光不转，网页只转中间的标签）、`arm`（唱臂，从转轴垂下来，网页来摆）。`python deck.py`，小样加 `--draft`。
- `record/` 和 `label/`：猜歌名每张唱片的玩具，封套上一张大的（480）、唱片标签上一张小的（200），`site/scripts/art/records.py`：
  `python records.py ktv`，不写名字就全部。加一张唱片：在那里画一个，再到 `site/src/data/records.ts` 登记。
  `both`（中外都会）是首页的 `duet` 缩小往下放的，免得盖住封套上的字。一张唱片的英文版（`hits-en`）用中文版的那个玩具（`art`）。
  它卡片上的三张图和分享图（`public/og/name-that-tune.png`）：先 `tune_shots.py` 拍游戏，再 `how_tune.py` 把画面、封套和人放进 3D 里画。
- `awards/`：最佳称号「颁奖夜」的舞台（`site/scripts/art/awards.py`，网页里用 `site/src/party/superlatives/art.ts`）：剧场竖的横的两张
  `stage-tall` `stage-wide`，幕布 `drape`，灯牌 `sign` 和轮流亮的两层灯泡 `sign-0` `sign-1`，信封分四层 `env-back` `env-front`
  `flap-out` `flap-in` 加火漆 `seal`（卡片夹在中间，真的能拉出来），领奖台 `podium` 和灯圈 `halo-0` `halo-1`，台下扔的 `tomato` `splat`
  `slipper`；`who/` 里二十种颜色的团子各三张：举奖杯的身子 `win`、举杯的那只手 `arm`（单独一层，会晃）、坐在台下的背影 `back`。
  站在台上的团子借十三张牌桌的 `rogue/seat/`。游戏卡上的三张实拍和分享链接时的大图（`public/og/superlatives.png`）是 `superlatives_how.py` 用这些图拼的。
- `postit/`：额头便利贴自己的（`site/scripts/art/postit.py`，网页里从 `site/src/party/postit/art.ts` 拿）：每本词一个小玩具
  `deck-animals`…（480），六种颜色的便利贴本 `pad-lemon`…（480）和单张 `note-lemon`…（320）；玩家的团子举着手看额头
  `who-0`…`who-19`（二十种座位颜色，480），和贴在它额头上的便利贴 `stuck-lemon`…（同样大小，叠上去就位）。
- `table/`：转桌的底盘 `base`、会转的金线 `inlay.svg`、一圈灯泡 `bulbs.svg`（真心话大冒险过节时用 `bulbs-xmas` `bulbs-nye` `bulbs-cny`）、菜还没端上来时的盖子 `cloche`、联机桌的桌号牌 `sign`。
- `art/xmas/v1/`（和 `art/v1/` 并排）：圣诞皮肤（`site/scripts/art/xmas.py`）。12 月 17 到 29 日由 `site/src/styles/xmas.css` 换上，平时一张都不下载。
  `table`（墨绿漆、金边、底下一圈冷杉枝的转桌）、`inlay.svg`（金雪花）、`garland`（每页最上面那条冷杉，横着能一直接下去）和轮流亮的两层灯泡
  `lights-a` `lights-b`、`snow`（压在按钮上沿的雪：两头照原样，中间重复）、`hat`（站名戴的圣诞帽）、`ball-red` `ball-gold` `ball-green`（玻璃球），
  大屏的包厢 `room` `room-dusk` `room-day`（还是 `tv_room.py` 那间，红丝绒卡座、窗边一棵树、沿着卡座挂的枝条；桌子的位置没动，网页那边不用改）。
  `jar/`（许愿罐过圣诞：同一张墨绿转桌，罐口一条红丝绒蝴蝶结，盖子是薄荷糖，桌上一根拐杖糖；`scene` `front` `pile` 三张跟 `v1/jar/` 的一一对上，星星照样落在里面）。
  `python xmas.py table snow` 画这几张，`python xmas.py jar` 画罐子，小样加 `--draft`。
- `art/newyear/v1/`：新年皮肤（`site/scripts/art/newyear.py`），12 月 30 日到 1 月 20 日由 `site/src/styles/newyear.css` 换上。跟圣诞的一张对一张，画框一样大，
  所以样式共用（`skin.css`）：`table`（墨蓝漆、香槟金边、底下一圈气球的转桌）、`inlay.svg`（一面停在零点前两分钟的钟，菜和菜之间是烟花）、`garland` 和
  `lights-a` `lights-b`（气球、金星、箔条）、`confetti`（落在按钮上沿的彩纸）、`dock`（「入座」的金色镜面球）、`ball-silver` `ball-gold`（大屏窗前的镜面球）、
  `digit/0`…`digit/9`（铝箔气球数字：年份是网页自己拼的，明年不用重画）、`room` `room-dusk` `room-day`（宝蓝丝绒卡座、窗边一座立钟、沿着卡座的气球）、`jar/`（许愿罐，旁边两杯香槟）。
- `art/cny/v1/`：春节皮肤（`site/scripts/art/spring.py`；`cny.py` 画的是 /cny 那条街），1 月 21 日到元宵节由 `site/src/styles/cny.css` 换上。跟前两套一张对一张：
  `table`（红漆、金边、底下一圈橘子、梅花、小灯笼和元宝的转桌）、`inlay.svg`（金纸剪的：回纹、七条鲤鱼、菜和菜之间一枝梅花，剪掉的地方透出红漆）、`garland` 和
  `lights-a` `lights-b`（开花的梅枝、灯笼、鞭炮；亮着的灯笼轮着暗下去）、`petals`（落在按钮上沿的花瓣）、`drift`（六片飘着的花瓣）、`hat`（站名戴的瓜皮帽）、
  `dock`（「入座」的灯笼）、`fu`（每天第一次打开落下来、倒过来的福字）、`word/`（大屏窗前的新、春、快、乐）、`lantern-fu` `lantern-chun`（窗前的灯笼）、
  `room` `room-dusk` `room-day`（红丝绒卡座、窗边一棵金桔树和一瓶梅花、卡座两头的鞭炮）、`jar/`（许愿罐，罐口挂着小福字，旁边红包、橘子、元宝）。
  没有画生肖，每年都能用（羊角是主人团子自己长的：`online/table/season.ts`）。毛笔字是马善政体（Ma Shan Zheng，OFL），重画之前先做出 `out/ma-shan-zheng.ttf`：
  `npm pack @fontsource/ma-shan-zheng`，用 fontTools 把里面有「福春吉新快乐」这几个字的几份 `woff2` 合成一份 TTF。桌上的金纸进许愿罐那张画要 `pip install cairosvg`。
- `start/`：开局的四张图（`site/scripts/art/start.py`，网页里 `home/Ways.tsx`、`online/StartSheet.tsx`）：`one` 三个团子围着一部手机，`own` 同样三个团子一人一部，
  `cast` 横着的手机和电视上是同一张画面，`web` 电视开着 changle.ca/tv、一部手机对着它的码。前两张人和位置一样，只差手机，两种玩法一眼看得出。
- `people/crew`：五个公仔站一排，第三次来时那张纸上的（`site/scripts/art/crew.mjs`，网页里 `account/ThirdTime.tsx`）。不是画的，是网站自己的照相棚（`account/toy/studio.ts`）拍的，
  所以谁都能在 /me/toy 捏出一样的；公仔的零件或灯光改了，跑一遍就是新的（先 `npm run dev`）。
- `party/`：庆祝的六个地方（`site/scripts/art/parties.py`，网页里 `online/fire/says.ts` 的 `PLACES`）：`birthday` 生日房间、`toast` 酒吧、
  `congrats` 领奖台、`welcome` 红毯、`xmas` 雪地小屋、`thanks` 花田和孔明灯。每个两张：`-wide`（1440x960，电视）和 `-tall`（720x1440，竖着的手机），
  加按钮上的小图 `-card`。人站在最下面、字挂在上面三分之一，这两块留空、别太亮。扔的东西 `beer` `champagne` `coin` `balloon` `snowball`
  （`parties.py things`），别的用 `thumb/` 里现成的。一张在两个核上画两到五分钟，`--draft` 出小样，`pack` 打包。
- `tv/`：大屏的包厢（`site/scripts/art/tv.py`，网页里 `site/src/tv/Room.tsx`）。窗外的温哥华画了三遍，天空都是透的：`city-night`
  `city-dusk` `city-day`（狮门桥、加拿大广场、Harbour Centre、BC Place、科学世界、北岸的山，`tv_city.py`），天色由网页按太阳的高度上
  （`tv/daylight.ts`）；`city` 是带天空的夜景（放烟花用）。房间也是三种光：`room`（夜里）、`room-dusk`、`room-day`（卡座、落地窗、地板、
  窗帘，窗户是透的，`tv_room.py`）。天气用的：`front`（山前面的一切，一张模子，云从山和楼之间过）、`mist`（每一点离得多远，雾和雨按它盖，
  `tv_masks.py`）、`clouds-*`（三朵泥塑的云）和 `bank-*`（阴天的云层，`tv_clouds.py`，用一盏白灯画一次，三种颜色是打包时上的）、`stars`、
  `grain`（细颗粒，电视上天空的渐变才没有一道一道）、`plane`（白天进港的水上飞机，`tv_plane.py`）。其余：`gel`（灯带照亮的地方，一张
  模子，网页灌上这个游戏的颜色）、`soft`（整间房虚化，垫在游戏画面后面）和 `soft-dusk` `soft-day`（图没到之前垫着）、`lantern` 加
  `lantern-glow`（灯笼和它的光）、`step-gold` `step-silver` `step-bronze` 加 `step-light`（领奖台，`tv_props.py`）。房间是照着网页那张桌子
  画的：`tv_room.py` 的 `HUB`、`U` 和 `tv/tv-lobby.css` 里桌子的位置是同一组数，动一边另一边要重画。
- `euchre/`：尤克牌的牌桌（`site/scripts/art/euchre.py`）：桌子 `table`，四个电脑玩家 `bot/mochi-front-happy` 这样的名字（麻薯、芝麻、芒果、
  芋圆，正面和侧面，8 种表情），人头牌 `court/JH`，花色 `suit/H`，主牌硬币 `coin/H`（`P` 是庄家的），牌背 `back.svg`。
- `truth/`：没有脸的骰子团子（`site/scripts/art/truth.py`，真心话大冒险用）：每个人的颜色（0 到 14，和 `personColor` 一样的顺序）加白色 `m`，
  三个姿势 `rest` `wow` `up`，还有一张有脸的 `sip`（端着啤酒喝，题卡图片上认罚的人）。脸由网页画在上面（`site/src/games/TruthDumpling.tsx`），所以能一眨眼换表情，眼睛能跟着东西转。
  `shot-truth` `shot-dare` 是题卡存成图片时的舞台（1080 × 1440，`site/scripts/art/truth_shot.py`）：转桌、灯泡、躺在卡片上的玻璃瓶，卡片空着，手机把题画上去。
  `bottle-1` `bottle-2` `bottle-3` 是游戏自己的玻璃瓶躺着不动拍的照片（`site/scripts/art/truth_bottle.py`，三档尺度各一张，瓶口朝上，带影子，商标空着）：
  手机画不动玻璃时用它，网页把当晚的商标贴上去。它在桌子上的位置写在 `TruthDare.css` 的 `.td-drawn-bottle`，和脚本里是同一组数。
  这个游戏「看图就会」的图和分享链接时的大图（`public/og/truth-or-dare.png`）是用游戏自己的瓶子、人和牌拍的：`site/scripts/art/truth_how.py`。
- `tv/set`：一台电视，屏幕那块留空，网页往里放东西（`site/scripts/art/telly.py`，屏幕在图里的位置它会打印出来，网页的在 `online/table/tv-set.css`）；
  `tv/lobby-zh` `tv/lobby-en` 是空着的大屏真的样子（`site/scripts/tv_set_shots.py`）。组件是 `online/table/TvSet.tsx`。
- `cny/`：春节页的唐人街（`site/scripts/art/cny.py`，不照着片打街那座牌楼描，是我们自己的）：`street` 是牌楼和两边的老楼（2160 × 1080，天空透明，烟花能放在屋顶后面；
  牌楼占中间 45% 宽，路面在底下 13.5%），`cracker` 是一个鞭炮的四个面，`packet` 是飘下来的红包的四个姿势，`open` 是打开的红包（600 × 660，卡片和红纸空着，网页把字写上去）。
  怎么晃、怎么炸在 `src/season/crackers.ts`。牌楼整张要画 10 分钟，先用 `--draft` 看。
- 分享图（`public/og/`，聊天里发链接时的预览）也用这些图：`og.html` 排版，`python3 scripts/og_images.py` 拍下来。游戏的是「上菜」那一幕（游戏自己的颜色、盘子里的玩具、名字），首页和联机桌的是一桌人。
- `how/`：游戏卡片「看图就会」里的实景图，1080 × 454，不到 80 KB（`src/games/rules/frames.ts`：图里没有字用 `real`，有字的中英各一张用 `pages`）。
  林波舞的三张和它的链接图在自己的 3D 舞台上拍（`scripts/art/how_limbo.py`，2026-12-22）。
  打碟的三张是把游戏自己的页面放进 3D 的电视和手机里拍的（`scripts/art/how_dj.py`，2026-12-22），电视、手机、飞出去的光都能拿去用。
  木头人蹦迪的三张和它的分享图（`public/og/freeze-dance.png`）是在它自己的 3D 舞厅里拍的（`scripts/art/how_freeze.py`，2026-12-22）。
  命运转盘的三张和它的分享图（`public/og/wheel-of-fate.png`）是游戏自己的 3D 转盘、小玩具和人摆好了拍的（`scripts/art/wheel_how.py`，舞台在 `wheel_stage.tsx`，没有显卡也能跑，半分钟）。
  你画我猜的三张和它的分享图（`public/og/draw-and-guess.png`）是游戏自己的霓虹墙和霓虹街拍的（`scripts/art/draw_how.py`，没有显卡也能跑，一分钟）。
  国王游戏的三张和它的分享图（`public/og/kings-game.png`）是游戏自己的 3D 大殿摆好了拍的（`scripts/art/king_how.py`，没有显卡也能跑，一分钟）。
  抓紧了的三张和它的分享图（`public/og/hang-on.jpg`）是游戏自己的画面，照验收用的回放摆好了拍（`games/hang-on/scripts/pictures.mjs`，2026-12-22）。
  一本正经的三张和它的分享图是用它自己的词典、讲台和团子摆的（`scripts/art/serious_how.py`，2026-12-22）。
  我从来没有的三张和它的分享图（`public/og/never-have-i-ever.png`）是用它自己的卡片、手套和真心话那桌的人摆出来拍的（`scripts/art/prompts_how.py`，2026-12-22）。
  戏精大赏的三张和它的分享图（`public/og/drama-queens.png`）是游戏自己的布景、幕布、纸偶和番茄摆的（`scripts/art/drama_how.py`，舞台在 `drama_stage.tsx`，十秒，2026-12-22）。
  额头便利贴的三张和它的分享图（`public/og/post-it.png`）是游戏自己的团子、便利贴和马克笔摆的（`scripts/art/postit_how.py`，舞台在 `postit_stage.tsx`，二十秒，2026-12-22）。宽卡片（电脑、横屏手机）只露出图中间三分之二的高度，要紧的东西放在里面。
  谁是卧底的三张和它的分享图（`public/og/undercover.png`）是游戏自己的屋子、团子、词卡和笼子摆的（`scripts/art/undercover_how.py`，舞台在 `undercover_stage.tsx`，半分钟，2026-12-22）。
  接头暗号的三张（`passphrase-eyes`、`-word`、`-knock`）和它的分享图（`public/og/passphrase.jpg`，微信只露正中间一块方的）是游戏自己的楼、窗户、电报纸和团子摆的（`scripts/art/passphrase_how.py`，舞台在 `passphrase_stage.tsx`，十秒，2026-12-31 换的）；红蓝两队的特工和刺客在 `passphrase/`（`scripts/art/passphrase.py`），二十个住户、九间屋子、砖墙、面包车、降落伞和雨也在那里（`scripts/art/passphrase_night.py`，每个住户十几秒）。
  端稳了的三张也一样（`scripts/art/spill_how.py`）；它的碗、金碗、团子和洒掉的那一碗在 `spill/`（`scripts/art/spill.py`）。
  追着镜头跑的三张也一样（`scripts/art/shot_how.py`）；追镜头的和没入镜的团子在 `shot/`（`scripts/art/shot.py`）。
  接得上的三张也一样（`scripts/art/saynext_how.py`）；拿着引线话筒的和炸过的团子在 `saynext/`（`scripts/art/saynext.py`）。
  顶住了的三张也一样（`scripts/art/topoff_how.py`）；顶着水杯的、躺着的和摔了杯子的团子，还有装水的玻璃桶 `tub`（水是网页画在它后面的，`party/topoff/Tubs.tsx`）在 `topoff/`（`scripts/art/topoff.py`）。
  憋住别笑的三张也一样（`scripts/art/crack_how.py`）；它的几种脸、石头脸和立着的手机在 `crack/`（`scripts/art/crack.py`）。
  神回复的三张是它自己的两个演员和舞台摆的（`scripts/art/punchline_how.py`，十秒，2026-12-22）。
  趁热打铁的三张和它的分享图（`public/og/strike-while-hot.jpg`）是游戏自己的 3D 桌子打到那一刻拍的（`scripts/strike_shots.py`，没有显卡也能跑，半分钟，2026-12-31）；玩具上的「天」用的是游戏自己的毛笔字（`fonts.py` 的 `BRUSH`）。
  到此一游、神回复、七八九、打碟的分享图是 `scripts/art/link_pictures.py` 摆的（各自的桌子、演员、骰子、唱机，一分钟，2026-12-22）。微信只露正中间一块方的，名字和主角都要在里面。
- `prop/` 里一本正经的东西（`scripts/art/serious.py`；名字带 `-big` 的两个占满一部手机的屏幕，所以画成 1200）：词典的封面（灰的，网页上套玩家的颜色）、烫金、书页，讲台、法槌和底座、问号贴纸，
  戴在脸上的假发、光环、胡子、学士帽，骰子团子当裁判、老实人、瞎编的人，和裁判看穿、被骗、瞎编被抓、骗成了的样子。
- 每个登录的人自己的公仔不在这里：它是手机上实时画的 3D，零件在 `site/public/models/toy/`，怎么做见 `site/scripts/toy/README.md`。
- 网站自己的图标（手机桌面、浏览器标签）：`scripts/art/icon.py` 画，转桌上笑着歪头的骰子团子，图在 `public/icons/`；标签上那个太小，另有平面的 `public/favicon.svg`。
  手机按地址记图标，换图要换文件名（现在是 `-v2`），`index.html` 和两份 `public/manifest*.webmanifest` 一起改。安卓安装时给人看的三张图是 `scripts/install_shots.mjs` 拍的。
- 图片在访客手机上存一年（`public/_headers`）。**改一张已经上线的图，要放进新的 `v2/` 文件夹**：在 `lib/art.ts` 的 `REDRAWN` 和
  `scripts/art/draw.py` 的 `AGAIN` 里写上它的名字（木头人蹦迪 2026-12-22 是第一个；同一天命运转盘的小转盘也重画了，跟游戏里转的那个一模一样，模型在 `models.py` 的 `wheel`，格子上的小玩具是 `wheel.py` 的），别的图留在 `v1/`。往 `v1/` 里加一张新名字的图不用。
- 看新图上线没有，在地址后面加 `?z=随机数`，别直接打开它的地址：没上线时网站拿首页顶替，Cloudflare 会把首页当成这张图存一年，
  之后只能换文件名（2026-12-22 到此一游的卡片就这么坏过一次）。
- 独立的小应用（/eat、/when……）同一个域名，直接写 `/art/v1/thumb/eat.webp` 就行。

## 加一个新游戏的图

1. `models.py` 里写一个函数，把玩具摆在原点：大约 2 宽、1.6 高，站在 z = 0，正面朝 -Y。底部的 `GAMES`（或 `TOOLS`）里登记名字和盘子边的颜色。
2. `python draw.py --draft 名字` 出小样（`scripts/art/out/`），看着改；满意了 `python draw.py 名字` 出正式的三张。
3. 首页的转桌自动会有它（`home/Hero.tsx` 的 `STARTERS` 决定先后）。

好看的规矩：一件一眼认得出的东西，最多配一两件小的；圆角大一点；颜色用 `kit.py` 里 `GEL` 那几个；
字用 `text(..., face=UNB)`，中文用 `CJK`；软的、不规则的形状用 `sdf_mesh`（像捏黏土）。骰子团子直接用 `dumpling(...)`，可以戴帽子、换表情。

环境：Python 3.11，`pip install -r requirements.txt`（bpy 就是 Blender 本体），加系统里的 Noto 中文字体。没有显卡也能跑，一张大约一分钟。

## 许愿罐

`site/scripts/art/wishjar.py` 画许愿罐（/wish）的静的部分，星星是网页现场画的（`src/home/wish/jar/`），夹在两张图中间。图在 `public/art/v1/jar/`：
`scene`（转桌、罐子的背面、盖子）、`front`（罐子的正面，盖在星星上面）、`pile`（没有 WebGL 的手机看的一罐星星，摆法由 `wishpile.ts` 用同一套物理算好）、
`stars`（七种颜色的折纸星，列表和按钮上用）。罐子的尺寸、镜头跟 `src/home/wish/jar/shape.ts` 是同一套数，七种纸的颜色跟 `papers.ts` 是同一套，改一边要改另一边，不然星星会从玻璃里掉出去。
画：`python draw.py jar`。

## 神回复的舞台
`site/scripts/art/show.py` 画神回复演出用的那一套，图在 `site/public/art/v1/show/`：两个对话气泡演员 `a-`、`b-`（idle、talk、wow、win、lose
五个表情，同一个位置，网页换图就换表情）、金话筒 `mic`、王冠 `crown`、钩人下台的拐杖 `hook`、幕布 `curtain`（左右接得上，平铺用）、
`vs`，还有立体字 `word-zh/en`（神回复！）和 `round-1/2/3-zh/en`。画一样：`python draw.py show:mic`，全部：`python draw.py show`。

## 谁是卧底的舞台

`site/scripts/art/undercover.py` 画团子分局那一套（灯、转桌、房间、二十种颜色的团子、手、帽子、笼子、词卡），图在
`site/public/art/undercover/v1/`，自己一个版本号，不走 `lib/art.ts`。跟别的玩具不同，它们要叠在一起动，所以同一盏头顶的灯、
说好的镜头（桌子往下看 30 度、离它 3.2 圈远；团子往下看 24 度），图的大小和网页里的算式（`src/party/undercover/layout.ts`、`stage.css`
开头那段）对得上，改一边要改另一边。

- `python undercover.py all`（全部）或 `python undercover.py skins wear table`，单画一顶帽子写它的名字（`python undercover.py crown`，法官的假发是 `wig`）；
  `--draft` 出小样，在 `scripts/art/out/uc/`。要画的有：`skins` `arms` `wear` `table` `lamp` `room` `cards` `cage`。
- 每种颜色两张：`skin/0-lit`（灯下）和 `skin/0-dim`（灯外），网页让它们一张叠一张地淡进淡出，不用现算光。
- 加一顶帽子：写一个 `w_名字()`，登记进 `WEAR`，画出来，再在 `cast.ts` 里用上。
