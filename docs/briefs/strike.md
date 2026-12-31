# 趁热打铁 · Strike While Hot

changle.ca/g/strike-while-hot，2026-12-31 上线。一条石道两头各一座炉子，按住手机把烧红的铁珠打出去，把铁饼撞进对面的炉子。最多 8 对 8，一人一部手机，电视当大桌面；一个人对电脑、两个人在一部手机两头也行。

## Steve 要什么

- 12-25（一张沃尔玛桌游的截图）：「设计一套这个游戏电子版的方案放在changle.ca上，要最惊艳的，immersive，看看能不能用上motion 等」。
- 12-26：「this is great，但是我还想要更多人加入进来玩最多可以做到8v8 吗？一定不要有延迟，并且再多设计几个玩法进去，音效，用minimax录制声音播报之类的也放进去」。
- 12-30：「j可以」，把第一步放上网站：一人一部手机扫码进桌，五种玩法都有，一个人也能打。
- 只借「滚珠把东西撞进对面」这个玩法。名字、样子、故事、声音都是我们自己的：中国的炉子、铁花和灯会。那家桌游的名字是别人的商标，不写进网站、代码和搜索用的文字，也不画它的样子。

## 怎么玩

- 按住就打，手指到哪就打到哪（或者打开「倾斜瞄准」）。打空了松手，炉口自己从火里舀珠子；等珠子烧白了再舀，打得重。
- 五种：抢天地（圆的「天」和方的「地」）、推磨（一块大磨盘）、点灯（珠子滚过哪盏归哪边）、打年兽（两边一起）、五行（两边一起，把五块石头推回圈里）。
- 每边 1 到 8 个炉口，人少的一边和空着的由学徒、师傅或宗师来打。2 对 2 以上可以「会变天」：下雪、下铁雨、熄灯。
- 谁掉线了，电脑先替着打，回来接着打；半路来的人接电脑的炉口。人最多 16 个：这个游戏上桌（或者转到最前面）时多一把椅子，别的游戏还是 15。

## 没有延迟是怎么做到的

- 每部手机自己把整张桌子算一遍（`party/strike/sim.ts`）：同样的手势，算出来一模一样，一个比特都不差。所以那里面只用加减乘除和开方，正弦是自己写的；iPhone 和安卓的引擎算过是一样的。
- 自己开的炮下一帧就出去，不等任何人。路上走的只有手势，每人每拍两个字节。别人的手势晚到，就退回那一刻、改过来、再往前算一遍（`net.ts` 的 `Rewind`），画面上滑过去，不跳。
- 进球、赢了这种收不回来的事，等每个人的手势都到齐才宣布。
- 手机之间直接连（WebRTC，`link.ts`），服务器只帮它们互相找到；连不上的从房间服务器走，慢一点，也能打。一部手机负责把大家的手势转给大家（主人的优先），它走了，桌子马上换一部（`shared/engine/games/strike.ts` 的 `crown`），从它知道的地方接着打。
- 两边不一样了自己会发现（每 2.5 秒对一次数），把整张桌子重新发给它。
- 改了规则、物理或消息的格式，要把 `shared/strike/wire.ts` 的 `WIRE_VERSION` 加一：上线那一刻开着旧页面的手机会自己刷新，不会和新的混在一起打。

## 文件

- 规则和物理 `site/src/party/strike/sim.ts`，电脑怎么打 `bots.ts`，网络 `net.ts`、`link.ts`、`together.ts`，一部手机的桌子 `play.ts`。
- 画面 `stage.ts`（自己写的 WebGL2，没有用 three.js）、`sparks.ts`，导演 `scene.ts`，声音 `sound.ts`，播报 `call.ts` `lines.ts` `voice.ts`，字 `say.ts`，战报 `poster.ts`。
- 页面：一部手机 `Strike.tsx`；一桌 `site/src/online/games/NetStrike.tsx`；大屏 `TvStrike.tsx`。样式都在 `strike.css`。
- 桌子的规则 `site/src/shared/engine/games/strike.ts`、`shared/strike/rules.ts`；手机之间的信封 `shared/strike/wire.ts`；服务器转发 `site/worker/index.ts` 的 `strikeWire`。
- 毛笔字是马善政体（OFL），只装了用到的那些字：加一个字要跑 `site/scripts/strike_font.py`。

## 播报

- 一个打铁的老师傅，中英各 82 句，加围观的人喊的「好！哇！哎呀！加油！」。MiniMax 录的（中文 `Humorous_Elder`，英文 `Jovialman`，各自候选里的一号），录一次，玩的时候不花钱。
- 改了或加了 `lines.ts` 里的一句，要重录那一句：GitHub 上跑「strike voices」（`--take --names 那一句`，全部重录约 0.36 美元，先问 Steve），下载回来交给 `site/scripts/strike_voice.py`；没重录的原样不动。
- 谁出声：桌上有大屏时，所有声音都从大屏出来，手机只震动（Steve 12-26 定的，全站一样，`online/oneSound.ts`）。没有大屏时，播报、鼓点和全桌的声音从主人的手机放，别的手机只响自己打的那几下；「播报」按钮可以换到别的手机。
- 换一个人来喊：`--try` 每个候选念一遍，Steve 说几号，改 `strike_voices.ts` 的 `VOICE` 再全部重录。

## 图

- 玩具在 `scripts/art/models.py` 的 `strike`；三张「看图就会」和链接的图是 `site/scripts/strike_shots.py` 在游戏自己的桌子上摆好了拍的。

## 检查

- `npx tsx tests/strike.test.ts`：规则、16 部手机在各种网络上（虚拟时间）、桌子、信封。`… net 40` 打印每种网络的数字。
- `node scripts/strike_check.cjs 5 duel 11`：真页面走一整晚，5 部手机、大屏，再加 11 部没有页面的凑满 16；掉线、回来、主人的手机走了、打完记分。
- `npx tsx scripts/strike_relay.ts 16`：16 部全走服务器。
- `node scripts/strike_live_check.cjs`：线上的 changle.ca 走一遍（卡片、一部手机、三部手机加大屏），不算进统计。
- `node scripts/autopilot/ears.mjs 45 趁热打铁`：有大屏时只有大屏出声；`tables.mjs`、`accidents.mjs`、`solo.mjs` 也都过了（2026-12-31）。

## 还没试过的

- 真手机、真 Wi-Fi 和流量、真电视。最想知道的：在同一个 Wi-Fi 下几部手机是不是「都直接连上了」（主人的手机在开炉前那一屏会说）；便宜的安卓画不画得动；播报在 iPhone 上响不响；倾斜瞄准顺不顺手。
- 酒吧、餐厅的客用 Wi-Fi 常常不让手机互相看见，那时会走服务器，别人的炮会晚一点看到，自己的不会。

## 下一步（要 Steve 点头）

- 第二步：手机当炉口、画面只在电视上。第三步：两部手机头对头拼成一张桌子、对着麦克风拉风箱。
- 后厨喊单、五个团队游戏的点子在 Project 文档里。

## 交给别的对话

- 平台 · 房间与联机：这个游戏上桌时有 16 把椅子（`protocol.ts` 的 `seatsAt`）。同一条线上除了打碟的歌，现在还有手机之间的信封（`isWire`）。
- 平台 · 全站设计：圆台站 8 个人时，后排的名字不再压着队名（`stand.css`）；360 宽的手机上，主人最后一屏底下的五个按钮排成一行（`online.css`）。
