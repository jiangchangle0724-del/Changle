# 游戏 · 命运转盘（wheel）

对话名「游戏 · 命运转盘」。网址 changle.ca/g/wheel-of-fate。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

一个 3D 的命运转盘：轮到谁谁甩，指针停在哪一格就照那一格做，做完自动轮到下一个。五套现成的转盘，也能自己做、发给朋友；大家一起往里塞格子（大家来写），或者说一句让 AI 做（会员）。

1 到 15 人。单机传一部手机，联机每人一部，大屏一起转。

## 文件

转盘本体都在 `site/src/games/wheel/`，单机、联机、大屏用同一套：

- `site/src/shared/wheelSpin.ts`：转盘怎么转（物理）。甩出去的力气和起点定了，停在哪就定了：每部手机、大屏和房间服务器各算各的，结果一模一样（只用加减乘除和开方）。`ringOf`（格子的宽窄）、`turn`（转一把：每一下「咔」的时间、每一刻的角度、簧片弯多少）、`MIN_TRAVEL`、`SHOW`（落格后先看 1.25 秒）
- `engine.ts`：转盘自己的时钟（`Wheel`）：手指、转、镜头远近、灯泡、骰子团子在干嘛。不碰 React 也不碰页面，每帧交出一个 `Look`
- `world.ts`：three.js 画的 3D 转盘；`flat.ts`：同样大小、同样位置的平面版。进来先是平面版，three.js 到了、画好第一帧再换成 3D；没有显卡、太卡、断了上下文就换回平面版。`face.ts` 画盘面（字和小玩具），两边用同一张
- `Stage.tsx` + `stage.css`：页面上的舞台：摆在哪、两种画法的交接、手指
- `parts.tsx` + `parts.css`：大按钮（点一下转，按住蓄力）、按钮上面那一行（`WheelName`，跟别的游戏的 `setup` 一个样，点开是架子）、题卡、选人、提示条；`sound.ts`：转盘自己的声音（每一下咔提前排在音频时钟上）
- `Shop.tsx` + `shop.css`：换转盘的架子、改转盘；`SmallWheel.tsx`：画得小小的转盘；`presets.ts`：五套现成的、「要做的事」、存在手机上的；`looks.ts`：颜色和每种格子的玩具
- `Send.tsx` + `send.css`：发给朋友。打开就是「今晚的转盘」那张图（`poster.ts` 在手机上画，1080×1440，不经过服务器），下面是发给朋友、当面扫（卡片翻过来是一个大码）、复制链接；联机时客人的手机点「存图」是同一页（`SendSheet`）。`SendWheel` 要的 `tonight`：谁在、是不是大家写的、今晚转了几把、哪格中得最多
- `code.ts`：把一整个转盘写成一个很长的数，放进网址的 `?c=`：二维码里用数字（最省地方），复制的链接用字母（前面有一个 `-`）；12-23 以前的写法（base64 的 JSON）照样能打开。**里面的几张单子（`KNOWN`、`OURS`、`TOYS`、`READY`）只能往后加，不能改顺序**：发出去的图永远在别人的相册里。加了新的「要做的事」，测试会叫你把它加到 `KNOWN` 最后
- `Write.tsx` + `write.css`：大家来写。`PutIn`（写一件，或点一个现成的；塞进去的能拿回来改）、`WhoseSlice`（落格时「小夏 塞的」）、`PutInAsk`（自己的中过了换个新的，后到的人补一格）。格子怎么拼在 `data/wheel.ts` 的 `wheelOf`（打乱、加一格免罪、不够六格补上），每人几格在 `eachOf`
- `wheelAi.ts`：说一句，AI 来做（手机这边）；服务器在 `site/worker/aiWheel.ts`（`/ai/wheel`：说明书、检查、哪些话不能上转盘）。页面在 `Shop.tsx` 的 `AskAi`；不是会员看到的是 `member/MembersAi.tsx`
- 单机画面：`site/src/games/WheelOfFate.tsx`；小结和全桌喝的呼吸：`site/src/games/wheelUi.tsx`、`wheel.css`
- 联机画面：`site/src/online/games/NetWheel.tsx`，跟着桌子转：`site/src/online/useNetWheel.ts`；大屏：`site/src/online/games/TvWheel.tsx`、`site/src/styles/tv-wheel.css`
- 联机规则（房间服务器上跑）：`site/src/shared/engine/games/wheel.ts`
- 内容：`site/src/data/wheel.ts`（默认格子、三种宽窄、今晚的运气 `withLuck`）
- 图：`site/public/art/v1/wheel/`，Blender 画的，脚本 `site/scripts/art/wheel.py`（怎么跑见 `docs/ART.md`）
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `wheel` 的那一项；`App.tsx` 里转盘那一行把 `?c=` 交给它（共用文件，只改自己的行）
- 卡片上「看图就会」的三张（`public/art/v1/how/wheel-{full,write,land}`，中英各一）和分享链接时的大图（`public/og/wheel-of-fate.png`）：用游戏自己的 3D 转盘和人摆好拍的，`python3 scripts/art/wheel_how.py`（开着 `npm run dev`，没有显卡也行，半分钟）
- 给 Codex 的卡：`docs/codex-tasks/wheel/`；现状一页：`docs/status/wheel.md`

## 测试

- `site/tests/wheel.test.ts`：物理（公平、同一把一定停在同一格）、服务器和手机算的一样、自动轮到下一个、名字那一面、运气、转盘网址（乱写的网址伤不了人）
- `site/tests/engine.test.ts` 里带 wheel 的几个
- `site/tests/ai-wheel.test.ts`：AI 做转盘的服务器：谁能用、送出去什么、什么留什么扔、不喝酒和全家的桌
- `site/scripts/wheel_picture_check.py`：图和码：16 格 15 个人、最长的字、没有显卡，每张图里的码用扫码的库读回来（整张的、像微信那样压小的），再走一遍「发出去 → 一部新手机扫开 → 同一个转盘」。加 `--webkit` 是 Safari 的引擎
- `site/scripts/watch_test.py … wheel`（大屏和只看的手机：每块屏的转盘停在同一格、大家来写时屏幕上和发给屏幕的数据里都没有别人写的字、落格才说是谁塞的）、`net_test.py … wheel`（四部手机转三把）、`dare_timer_check.py`（带倒计时的大冒险）：2026-12-22 跟着新转盘改好，都跑过
- 截图 `game-wheel-of-fate`（CI 没有显卡，拍的是平面版，减弱动效）；真 iPhone 的样子：PR 加 `ios-look` 标签
- 本地看 3D：开发环境的页面里先设 `window.__wheelGl = true`（软件画，很慢）；`"timed"` 会计时，太慢就换回平面版

## 定过的事

- 12-25（第七轮，Steve 在平安夜那局之后说的：「转盘上面能实时显示这个玩家被抽中了几次」）**被抽中几次**：
  - 一个人一个数，全站这一局只有这一种数法（`src/data/wheelNight.ts`，单机、联机、大屏、小结都用它）：转到他要喝、要罚、要说、要做，各算一次；左右两人、全桌喝，中的人每人一次；免罪和再转一次不算。
  - 联机：转盘上面站着这桌所有人（`wheel/Crew.tsx` 的 `Crew`，代替原来的「轮到谁」），每人脚下「3次」，轮到的人大一点。盖章收走以后人跳一下，数字才变，大家看得见是谁加了。单机：玩家条上的数字就是它。
  - 指针停下、镜头还在跟前时，最上面说「小夏 第 3 次」（`HitCall`），第三次起全场最多的加一句「今晚最多」。命运点名那一面，每个名字下面也写着次数。大屏：右边一排人，落格时大大的「第 3 次」。
- 12-23（第六轮，Steve：「继续」）**今晚的转盘，做成一张能发微信的图**：
  - 图上是游戏自己的 3D 转盘（没有显卡或太卡的手机画平面版），每一格都看得清；骰子团子举着中得最多的那一格（没有就举自己写的第一格）；大家写的，塞那一格的人站在转盘边上喊「我塞的！中了 3 次」；左下角是今晚这桌人的团子，右下角是二维码。图上没有任何人的名字。
  - 朋友扫了，问要不要玩这一个，点一下就是同一个转盘。链接带 `?from=poster`（当面扫的大码 `qr`，复制的链接 `friend`），后台「数据」分得出来。
  - 三个地方能拿到：换转盘的架子最下面「把这个转盘发给朋友」；一局的小结里「把今晚的转盘存成图」；联机时每个客人自己的手机上「存图」（以前只有房主能发）。
  - 二维码小了很多：大家写的 16 格，53 个点见方（以前的写法只装得下 12 格，要八九十个点）。先等图画好再出现，等的时候是关了灯的小转盘。微信里长按发，别的手机弹出分享，电脑上保存。
  - 谁塞的还是秘密：没在这个转盘上中过的，图上不说（服务器也不往手机发）。
- 12-22（第五轮，Steve：「继续，所有AI 做的都是VIP才有的功能」）：
  - **大家来写**，免费、不用 AI。换转盘的架子最上面点开。联机：每人自己的手机上写（或点一个现成的），盘子那一面是大家的名字，写好的人举手欢呼；全到齐自己翻面，多一格「免罪」。转到了才说「小夏 塞的」，转到自己的是「自己塞的」。中过的人下一轮能换个新的，后来的人能补一格。房主可以不等人，也可以「不写了」。大屏也有。单机：手机传一圈，盘子转到写的人。
  - 1、2 个人每人三格，3 到 5 个人两格，6 个人起一格（最多 16 格）。一格最多 16 个字（英文 30 个字母），脏话打星。名字只在这一桌里，不进网址，也不存账号。
  - **说一句，AI 来做**，会员专用。说「生日局，寿星多喝」，盘子转着等，停下来就是做好的那一盘（中英文都有），可以就用、再做一个、改一改；用了就按它的名字留在架子上。喝的、免罪、真心话这些用我们自己的格子，规则照旧；AI 写的都是「要做的事」。不喝酒、全家的桌一滴酒都没有；一格最多一杯，不脱、不碰、不危险。只送那句话和桌上的两个设置，不送名字。
  - 卡片上三张「看图就会」和分享链接的大图换成游戏自己的 3D 转盘（以前是一个图标）。
  - 首页圆桌、游戏列表和联机大厅里的小转盘重画了，就是游戏里转的那个：漆面金边、灯泡、每格一个小玩具、骰子团子坐在中间（`public/art/v2/`）。点「开局」它长成真的，前后是同一个东西。
  - 单机小结多两项：「最会整人」（谁塞的格子中得最多，转到自己的不算）和「节目最多」（谁中「要做的事」最多）。转到过「要做的事」，小结和战报就说「罚得最多」，不说「喝得最多」：唱歌不是喝酒（`GameShell` 的 `acts`）。
  - 同一天全站的 AI 改成会员专用（#1989，规矩见 `docs/membership.md`）。
- 12-21（第四轮，Steve：「这个程序进行迭代大升级……我希望这是你见过世面的最惊艳的产品」）整个重做：
  - 样子：立着的 3D 转盘，漆面外圈一圈灯泡，每两格之间一颗金钉，簧片在正上方被一颗颗钉子拨过去；字横着写在边上，下面一个小玩具；骰子团子坐在中间。转起来镜头推到簧片跟前，快停时它不敢看，停了把那一格的玩具举起来。
  - 真的物理：最后几格会慢慢爬，可能差一点没过又弹回来。以前永远正正停在格子中间、按固定曲线慢下来，没有悬念。
  - 一轮只点两下：转，然后「继续」。落格后自己接上盖章、题卡或选人（点屏幕能跳过那 1.25 秒）。以前要点三下。
  - 盘子有两面：「让命运来挑」就翻过来，是大家的名字，自己再转一把。「谁来做」可以改成「再转一次，点名」：先转做什么，再转谁做（默认还是转的人做）。
  - 五套现成的：经典、清醒局、破冰、才艺秀、猛局；全家模式没有猛局，也只出温和的题。另外三套按日子摆出来，排在最前面：圣诞（12-15 到 12-26）、跨年（跟首页的跨年一起，12-20 到 1-1）、过年（跟首页的过年一起，2027-01-20 到 02-20）；日子在 `presets.ts` 的 `seasonWheels`。换转盘在大按钮上面那一行（跟每个游戏一样），不再藏在「⋯」里。改转盘是点盘子上的那一格，再点要换成什么；每格可以小、中、大（越大越容易中）。改过的自动存在这部手机上（最多 12 套）。
  - 发给朋友：二维码或链接，打开就问要不要玩这一个。整个转盘写在网址里，服务器不存；进来的字当普通文字清洗过。
  - 联机：手机只报「多大力气、从哪开始」，服务器自己算停在哪（手机不能自己说中了哪格）。还开着旧页面的手机照样能玩。罚完 4.5 秒自动轮到下一个；轮到的人中途离开，轮到他下一位。
  - 桌子自己定了惩罚（或全家模式）时，格子上没有酒杯。
  - 跟新的游戏外壳合在一起（设计对话的第二批，#1850）：转盘占满玩家条和按钮之间的地方；从首页圆桌点「开局」，那个小转盘飞过来、边转边长成真的（小转盘在图里的位置和大小是 `Stage.tsx` 的 `TOY`，重画了要量一遍）；翻到名字那一面、选人、题卡上，每个人都是他整晚的那个颜色。
  - 只有两三格的转盘，每格的字沿着边写两三遍；落在大格子的边上时镜头往字那边偏一点，字不会跑出屏幕。题目越长字越小，小手机和横着拿都放得下。英文格子改短：Both sides、All drink（有自己惩罚时 All of us）。
  - 运气连击写在盖章下面：第三次免罪、连着第三把喝、今晚第一次全桌喝。
- 一直有效的老规矩：改字不改效果（「喝一杯」改成「喝一杯啤酒」还是罚一杯）；自己写的格子是要做的事，盖章写它的字；只有真的转才算（270 度起），轻轻一碰提示「再用力一点」；转着的时候手指按不停；一个人的桌，「指定一人喝」「左右两人喝」就是自己喝；两个人的桌，指定的就是对方；盖章是全站最响的一刻，转盘的声音都比它轻；减弱动效时不推镜头、不转几秒，直接落格。

## 还剩什么

- 真的 iPhone 和安卓微信里：长按图片能不能发、能不能存（安卓新微信可能存不了，页面上写着可以截屏）；从微信里扫开。
- 真的手机上看一晚：3D 的流畅度、声音大小（这里只有软件画图，声音只看过波形）。太卡会自己换平面版。
- iPhone 没有震动（网页给不了）。

## 交给别的对话

- 平台 · 房间与联机（room）：联机时「要做的事」也算进喝了几回（`src/shared/engine/room.ts` 的 `penalty()` 不看 `say`），所以大厅里会说「喝了 3 回」、今晚最惨也是「喝了 N 回」，其实是唱了三首歌。戏精大赏用 `say` 的惩罚一样。建议：带 `say` 的另外数，或者有过一次就改说「被罚 N 次」。
- 设计（design）：转盘的舞台是全屏的画布，垫在页面最下面（`.wheel-sky`，z-index -1）；转的时候玩家条、按钮和转盘的名字淡出（`parts.css` 里的 `.is-close`）。改游戏外壳时留意这几条。`WheelName` 用的是外壳的 `.game-setup` 样式；联机的外壳（`NetFrame`）以后有了 `setup`，把它换过去就行。`prop/` 里的 `wheel` `hub` `flap` 三张图转盘不用了，别处也没人用。
- 旋转的 `useNetSpin`、`useTurntable`、`tv/spin.ts` 现在只有真心话的瓶子在用，转盘不用了。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-21 Wheel of Fate, round four: a 3D wheel with real physics, two taps a turn, a side with everyone's names, a shelf of wheels and a maker, wheels as links, and a room whose server works out the spin
- 2026-12-03 Wheel of Fate, round three: the chase light under the flapper, the camera and the lamp on a spin, the landing in the slice's colour, a first-time arrow, tonight's luck in the tally, my wheels, and the big screen on the same disc
- 2026-12-02 Wheel of Fate, the deep pass: a dish with pegs and a flapper, the landed slice lit, written slices as their own stamp, three ready-made wheels, mild or spicy cards, let fate pick, reduced motion lands at once
- 2026-12-02 Wheel of Fate: only a real spin counts on one phone, a reworded slice keeps its effect, the editor keeps the keyboard, a table of one, reset mid-result, labels fitted by their own script, the card lifted above the buttons
- 2026-11-05 ui(C10): resume Wheel of Fate after a reload (#191)
- 2026-11-04 ui-C2：命运转盘接入底部动作区与玩家条 (#138)
- 2026-11-02 Watching, batch 2: Truth or Dare, Wheel of Fate, Seven Eight Nine and Rogue Thirteen on the big screen
- 2026-11-02 feat(games): one game shell for every game: the shared top bar, tonight's people, buttons by the thumb (UI plan A5) (#131)
- 2026-11-01 feat(games): a countdown under dares and king's commands that name a time (#108)
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-11-01 Small fixes from the play-test: unit price, the wheel's editor, sign-in and profile forms

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-04 单机、联机各在本地玩了一遍，列出 6 个没修的问题和「改字不改效果」的建议，Steve 让按建议做。
- 2026-12-02 6 个问题一个 PR 修完（上面「定过的事」），加了规则测试 `wheel: a table of one, a reworded slice, and reset mid-result`；默认画面前后逐像素比过，没变。开了 `docs/status/wheel.md`。
- 2026-12-02 第二个 PR 深度优化（上面 12-02 那一组）。初始画面变了（钉子、外圈、簧片），PR 加 `update-screenshots` 换 `game-wheel-of-fate.png` 的基准图。规则测试补了尺度和自写格子的章。
- 2026-12-03 第三个 PR（上面 12-03 那一组）。初始画面又变了（第一次的箭头和提示行），再换一次基准图。这个对话连不上 Steve 的电脑，Codex 等调不动，所以活自己做了，给 Codex 留了一张卡。
- 2026-12-21 第四轮（上面 12-21 那一组）。先把线上的从头到尾玩了一遍列出问题，再整个重做。Codex 的额度到 12-26 才回来、WorkBuddy 的钥匙不通，所以自己做完；原来留给 Codex 的「运气连击」也顺手做了（卡上写了）。
- 2026-12-22 上线前跟 main 上新的游戏外壳合并，重新走了一遍手机、小手机、横屏、平板、电脑、联机和大屏。顺手修了：只有两三格的转盘一打开会自己转掉第一把；转到一半换语言或主人换转盘，有手机会停在半路。
