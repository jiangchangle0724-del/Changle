# 游戏 · 国王游戏（king）

对话名「游戏 · 国王游戏」。网址 changle.ca/g/kings-game。档案建于 2026-11-02；2026-12-22 整个重做后重写。

## 它是什么

一轮：每人从签筒里拔一支签，按住才看得到 → 大家一起敲屏幕，皇冠转着落到国王头上 → 国王从三道圣旨里挑一道，点号码，盖章 → 追光找出是谁 → 做，或者认罚，或者造反（抛皇冠，一半一半，输的喝两口）→ 下一轮。3 到 15 人，单机传一部手机，联机每人一部，大屏幕看同一场。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/king.ts`（状态 `v: 2`，旧的牌局用 `mend()` 补上）；协议 `site/src/shared/protocol.ts` 的 `KingView`、`KingOffer`
- 圣旨：`site/src/data/king.ts`（150 道：温和 62、辣 52、特辣 36；`offerThree` 三选一）
- 画面都在 `site/src/party/king/`：单机 `KingsGame.tsx`，联机手机 `NetKing.tsx`，大屏 `TvKing.tsx`，几台设备怎么对齐时间 `useKingShow.ts`，国王挑旨 `Choose.tsx`，圣旨、印章、倒计时 `Edict.tsx`，声音 `sound.ts`，样式 `king.css`（大屏的在 `site/src/styles/tv-king.css`）
- 大殿：`Court.tsx` 把它放在页面后面，`.kg-window` 是页面空出来的那一块（手指在那里拔签，镜头照着它取景）。3D 在 `stage/`（`stage.ts` 是导演，`deal.ts` 是手指拔签，`people.ts` 是小人，`props.ts` 是签、皇冠、宝座，`court.ts` 是房间，`boot.ts` 管清晰度：画不动就降，再不行换图片版）；图片版 `Flat.tsx`，图在 `art/`，从 3D 截的。每次都先用图片版开玩，3D 准备好了，在没人拿着签的时候换上来
- 人的颜色、帽子、额头上的字：`who.ts`、`colors.ts`。联机时是座位自己的颜色和帽子（`site/src/shared/looks.ts`），没选帽子的给一顶别人没有的；名字开头一样的（小明、小雨）额头上写分得开的那个字
- 留影：`Keep.tsx` 是按钮和那张纸，`edictPicture.ts` 画图（1080×1440，用到才下载）。大殿由 `stage.ts` 的 `picture()` 当场拍一张，图片版手机用 `guestArt.ts` 画；「拍现场」换成手机刚拍的照片，只在本机合成。图上的二维码带 `?from=poster`
- `site/src/games/KingsGame.tsx`、`site/src/online/games/NetKing.tsx`、`TvKing.tsx` 只剩一行转出去
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `king` 的那一项（共用文件，只改这一项）；玩法文字 `site/src/games/how.ts`，三格图 `site/src/games/rules/frames.ts`。三张实景图和分享图 `public/og/kings-game.png` 用 `site/scripts/art/king_how.py` 拍：改了大殿就重拍，已经上线的实景图要换新名字

## 测试

- `site/tests/king.test.ts`（圣旨、发签、三选一、图上的断行、颜色帽子和字），`site/tests/engine.test.ts` 里名字以 `king` 开头的四个（服务器规则、谁看得到什么、造反、旧牌局）
- `site/scripts/king_check.py`：浏览器里从头玩到下一轮，单机、小手机、横屏、联机加电视。`king_moves.py` 是拔签、下旨的几个动作，别的检查也用它
- 真 iPhone 的 Safari：PR 上贴 `ios-look` 标签，模拟器里会自己玩一轮国王游戏并录像（`king-film.mp4`；动作在 `site/scripts/ios_look/king.js`，由 `ios_scenes.mjs` 放进去；左下角写着是 3D 还是图片版、一秒几帧）
- GitHub 的 Mac 排不上时，本机也能用 Safari 的内核（WebKit）看：装 `webkit2gtk-driver` 和 `xvfb`，用 selenium 打开 `ios_scenes.mjs` 生成的 `/ios-king-film.html`，它自己玩一轮（2026-12-22 这样看过，3D 大殿和留影都正常）
- iPhone 的轻震：`site/scripts/king_tick_check.py`（只要网站开着；加 `3d` 看 3D 大殿）。它给 Chromium 一个 iPhone 的名字和照 WebKit 源码写的开关，数每一下该不该震。真的震不震只有真 iPhone 知道。
- 没有图形芯片的机器（CI）画的是图片版；想看 3D 加 `3d`，或者在页面里先设 `window.__kingAnyGl = true`（只在本地有）

## 定过的事

- iPhone 上也有手感：网页在 iPhone 上不能震动，但手指拨一个开关（`<input switch>`）手机会轻震一下。所以签筒和大鼓上面铺了看不见的开关（`site/src/lib/tick.tsx` 的 `feelOn`）：拔签时一格一格地震，拔出来那一下震两次，敲屏幕时每个手指都震；挑旨、点号、盖章、留影这些按钮里各放一个（`Tick`）。拖着的时候 Safari 要手指按住 0.2 秒以后才跟，所以很快地一拔只在拔出来时震。安卓照旧用 `haptic()`，盖章那一下也加上了。别的手机和电脑上什么都不多。
- 签比人多一支，没人看，是国王自己的号码：点到它就是国王点到自己。
- 连着当国王的机会一次比一次小（0.45 倍）。
- 没写名字就开始的（马上开始），不叫 1号、2号，叫头上戴的：小猫、兔兔……（`who.ts` 的 `byHat`）。号码只留给签，不然「3号」不知道说的是谁。
- 没写名字的桌子，几个人在游戏里定：每一轮还没人拔签的时候，左下角「－ 4 个人 ＋」，3 到 15 人（`KingsGame.tsx` 的 `Headcount`），加一个就多一只团子、多一支签。卡片上写「先来 4 个人，进去能加」（`registry.ts` 的 `unnamed`，`{n}` 是先来几个）。写了名字的桌子没有这个。
- 谁的号码只在自己手机上；国王手里的三道旨，别人和大屏都看不到；被点到的，追光找到才亮名字（脚下的名牌也是，`stage.ts` 的 `named`）。
- 皇冠落下来（声音和画面同一下）才写谁是国王。
- 皇冠一落，脚下生出一朵祥云，把国王托到大家头顶上面，再驾着云上宝座（`props.ts` 的 `makeCloud`，`stage.ts` 的 `lift`、`alight`）：五个人以上站两三排，原来国王在后排会被前排的背影挡住。图片版里国王也升到大家前面。
- 被点到的人站前排，每人头上各一盏追光（`stage.ts` 的 `lamp`），国王从两个人中间露出来（大屏上站得更开，`spots.ts` 的 `front`）。灯柱是一张平面，要放在人的后面（`court.ts` 的 `makeBeam`，`back`），不然会斜着切过举起来的签。灯在别人身上时，宝座上的国王自己发一点光（`people.ts` 的 `lit`），不黑着脸。
- 国王说自己的旨可以不打字，直接说，只点号码。
- 留影在每个玩的人自己的手机上都能按（大屏没有，只看的手机看的是大屏的画面，也没有）；图上写真名字，不写「你」。
- 圣旨不碰真的危险、羞辱、陌生人、吃喝奇怪的东西，不用手机给别人发消息；全家模式只有温和；自定惩罚时不出现喝。
- 国王的命令说了时长的，圣旨里出倒计时（#108）。
- 罚的章上不是杯子，是认罚的那个人自己颜色的团子在喝（`games/rogueDrinkers.tsx`，和流氓十三张、真心话一样）；联机的手机和大屏也是。

## 还剩什么

- 真 iPhone 和安卓上看一遍：拔签的手感（轻震跟不跟手）、流畅、声音。
- 「谁来了」（#1986）合并以后：`KingsGame.tsx` 的 `AtCourt` 里减人只留 `setCount`，去掉 `removePlayer` 那一半。
- 想法：AI 现写圣旨（要花钱，等 Steve 定；12-22 起 AI 的东西只给会员）。

## 交给别的对话

- 所有游戏：想让 iPhone 也有手感，用 `site/src/lib/tick.tsx`：按钮里放一个 `<Tick />`（按钮要 `position: relative`），要拖要敲的地方用 `feelOn(el)`。两清自己的那份在 `site/src/split/parts.tsx`，做法一样。
- 全站：新首页没有 `.acct-signin` 了，几个检查脚本（`stage_check.py`、`account_check.py`、`figure_check.py`、`moments_check.py` 等）还在找它，登录那一步过不去。
- 设计：`site/src/games/StickCup.tsx`（12-22 上线的 3D 签筒）只有老的国王游戏在用，现在没人用了，要不要留由设计对话定。
- 命运转盘：`site/scripts/dare_timer_check.py` 第 6 段还在找老转盘的「转一个」按钮，新转盘上线后找不到了（前 5 段包括国王游戏都过）。

## 记录

- 2026-11-02 建档案。
- 2026-12-22 Steve：「进行完整的扫描，找出问题以及可以优化的地方，进行迭代大升级……我希望这是你见过世面的最惊艳的产品」。扫出来的老问题：3 人时三个人的命令会点到同一个号两次；有人不做没有回头路，还把所有人都列出来；联机重新发签，最后一部手机拔不动；不等了直接开，没拔的人没有号码；小手机上号码被按钮挡住；命令和号码都是随机的，国王没得选；单机不揭晓谁是几号；只有 48 道。全部重做，见上面。
- 2026-12-22 晚：上线后又看了一遍（#1932）。最要紧的一条：「马上开始」不写名字，大家就叫 1号、2号，和签上的号码混在一起，改成叫头上戴的。另外号码圆牌和字对齐、标题保持一行、辣度画成小辣椒、卡片和分享图换成大殿实景。另外点到三个人时镜头站到旁边一点，不让中间那支签挡住国王；拔签、敲鼓、盖章在 iPhone 上也有轻震了（#1968、#1976）。别人发来的链接打开就按「马上开始」，原来只有 4 个人，多出来的人没有签：现在进去能加减人数。皇冠落下来那一刻，国王踩着祥云升到大家头顶，再飞上宝座（卡片第二张图换成了这一刻，`king-cloud.webp`；旧的 `king-crown.webp` 没人用了，留着没删）。
