# 平台 · 首页与上线（home）

对话名「平台 · 首页与上线」。网址 changle.ca。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

首页（聚会、工具、心愿、我的四个地方，底下一条栏）、游戏卡片和介绍页 `/g/<slug>`、网址和后退键、设置（惩罚、全家模式、声音、语言）、共用部件（弹层、惩罚印章、计时、选人、下一道）、声音，以及上线流程：CI、Cloudflare、回归测试。

## 文件

- 首页：`site/src/home/`（`Home.tsx`、`PartyTab.tsx`、转桌 `Table.tsx`、桌下的字和按钮 `Hero.tsx`、底下的栏 `Dock.tsx`、游戏卡 `GameSheet.tsx`）；图在 `public/art/`（docs/ART.md）
- 共用部件：`site/src/components/`（惩罚印章、计时、设置、选人等）、`site/src/ui/`（弹层跟手在 `sheetdrag.ts`，算术在 `gesture.ts`、`move.ts`）
- 今晚的人：`site/src/lib/crowd.ts`（几个人、号码位、每人的颜色和帽子，首页第一次下载就带着）、`lib/roster.ts`（名单弹层里改名、换座、加人、先走了）、`lib/regulars.ts`（来过的人，只存在这台手机上）、`lib/people.ts`（`personColor(第几个)`）；画面是 `home/Crew.tsx`（人数栏）、`components/PlayersSheet.tsx`（谁来了）、`components/WhoRing.tsx` 和 `ring.ts`（小圆桌）；团子是联机桌的 `online/table/Guest.tsx`
- 哪桌人适合玩什么：`site/src/games/menu.ts`（首页转桌的顺序和「下一道」都从这里来）；玩过的几个在 `games/played.ts`；「下一道」是 `games/NextUp.tsx`
- 网址：`site/src/router.ts`；页面分发：`site/src/App.tsx`（外壳、首页、联机桌、大屏）和 `site/src/screens.tsx`（别的每一个画面，加游戏加页面都在这里；它自己也是按需下载的，首页不用背着 340 个文件的名单）
- 网站更新和没信号：`site/scripts/keep.ts`（构建最后一步：把前几版的文件一起带上，清单在 changle.ca/kept.json）、`site/src/lib/freshness.ts`（缺了文件怎么办）、`site/src/components/ScreenGuard.tsx`（出问题时显示什么；弹层用里面的 `LateSheet`）
- 图：给人带走的图都走 `site/src/lib/handOut.ts`（能分享的手机弹分享，电脑下载，微信和别的手机弹一张图出来长按，`components/PictureOut.tsx`）；页面自己的图没下载到就空着、过一会儿再要（`lib/pictures.ts`）
- 出错自动报：`site/src/lib/oops.ts`（接住）、`oopsWords.ts`（说什么）、`oopsSend.ts`（发），服务器 `site/worker/oops.ts`，后台 `account/AdminOops.tsx`，对照源码 `scripts/where.mjs`
- 共用文案：`site/src/i18n.ts`；标签页的标题：首页、游戏、桌子在 `router.ts`，别的页面在 `titles.ts`
- 搜索和分享卡片：`site/scripts/postbuild.ts`
- CI：`.github/workflows/`
- 回归测试脚本：`site/scripts/`

## 先读

- `HANDOFF.md`（什么在哪里跑、怎么上线、怎么加游戏）
- `site/PRODUCT.md`（产品原则）
- `site/README.md`（中文说明）

## 测试

- `site/tests/routes.test.ts`（每个页面的网址和旧链接）、`collections.test.ts`（场合页和「下一道」挑什么）、`store.test.ts`（惩罚）、`crowd.test.ts`（人数、名字、换座、颜色帽子、小圆桌的位置）
- `site/tests/visual/phones.spec.ts`（首页在 6 种真手机的可视高度上不遮挡、每个地方记住位置、谁来了、弹层跟手）、`night.spec.ts`（一局接一局）、`signal.spec.ts`（网站刚更新、文件晚到、没信号）、`offline.spec.ts`（离线缓存）、`pictures.spec.ts`（微信里的图、没下载到的图）。CI 每次都跑；`keep.test.ts` 管带哪几版的文件
- CI 的 `check`：慢的十个测试和 tsc 由 `scripts/together.mjs` 同时跑（2026-12-22，约快 1 分钟）。新加的测试超过 5 秒就放进那一步
- 回归一套：`site/scripts/routes_check.py`、`local_check.py`、`net_test.py`、`party_test.py`、`tv_test.py`（要先在本地跑起房间服务器和网站，见 `HANDOFF.md`）

## 定过的事

- 赚钱先不急，等玩的人多了再说（Steve 11-02 定的；10-31 的方案：主持人会员约 $2.99/月、场地版、付费包、线下活动，不放广告）。
- 每页一个网址，弹层也走网址，后退键关弹层（#87）。
- 游戏网址 `changle.ca/g/<slug>` 上线后永远不改。
- 不登录也能玩所有游戏。
- 首页从上到下（2026-12-21，全站设计对话换的）：会转的 3D 圆桌、面前这个游戏的名字和「开局」、几个人、筛选、全部游戏。规矩在 docs/DESIGN.md「首页」那几条。桌上先摆哪些：`games/menu.ts` 的 `STARTERS`，后面跟着全部。
- 设置里可以把喝酒换成别的惩罚，所有游戏跟着换，任何台词和按钮都不说喝酒。惩罚排第一，有现成的选项（`games/penalties.ts`），点一下就换，跟着语言走；试听音效收在「听不到声音？」里（2026-12-22）。
- 手机在 Safari、微信里能看到的高度比机身矮得多（390×844 的手机只剩 390×664，SE 只剩 375×553）。首页从顶栏到「几个人」必须一屏放得下，不碰底栏（`table.css` 640 以下那一段，`phones.spec.ts` 守着）。
- 底栏切换：聚会和工具回到离开时的位置，转桌面前还是那一盘；没去过的从顶上开始；心愿和我的每次从顶上开始（`home/places.ts`）。
- 弹层跟手是全站的（2026-12-22，从两清搬来）：把手或没往下滚的地方往下拖，跟着手指走，甩下去就关，放下弹回，升起时也能接住。里面自己要拖的部件写 `data-no-drag` 或 `touch-action: none`。
- 小结底部是「下一道」：3 个这么多人在这台手机上马上能开的游戏，不重复今晚玩过的，种类岔开；点一下同一桌人接着开（2026-12-22，近 7 天开局 31 次、再来一局 2 次）。
- 没人写名字时号码位显示数字，跟着语言走（只在首页换，玩到一半不换），人数随时能加减。号码就是座位：走了一个人、换了座位，后面的号码跟着重排；玩到一半不重排（游戏按名字记人）。
- 今晚每个人有自己的颜色和帽子，存在名单里（`Person.c`、`Person.h`），换座位、有人先走了都不变；游戏问颜色用 `personColor(第几个)` 或直接看 `c`，问帽子看 `h`。名单的顺序就是大家坐的顺序，从面前那位起顺时针（2026-12-22）。
- 合并进 `main` 就自动上线，每个 Cloudflare 构建会作为检查挂在合并提交上。
- 网站更新不打断正在玩的人（2026-12-22）：每次构建都有近 400 个文件换名字，旧的一上线就没了，开着的页面点什么都要重新载入，一天更新 40 次等于人人每小时一次。现在新版带着前 12 版的旧文件（最多 3 天，Pages 上限 2 万个文件，全带上约 6500 个）；再旧的页面，或者新版还没传到附近的机房，就等文件到齐再自己打开；玩到一半，缺的只是海报、声音这类就不重新载入。
- 今晚战报是领奖台（2026-12-22，原来是一张名次表加一幅扁平的扑克牌）：罚得最多的戴皇冠站最高一级，并列的并排站，其他人站在台前，最多 15 个，都是今晚各自的颜色和帽子；游戏自己的玩具和灯光；没人受罚就是玩具在中间、大家欢呼。`games/recapPoster.ts`，画海报用的零件在 `games/posterKit.ts`（联机桌的战绩图和烟花合影也用）。JPEG，约 200 KB。
- 图先给大家看，再发（2026-12-22）：点「分享战报」先弹出整张图，从那里发给朋友或者保存；真的发了、存了或者长按了才算一次分享。已经在屏幕上的图（流氓十三张的战报和照片、打碟海报）直接弹分享，写 `seen: true`。
- 微信自带的浏览器不能分享文件也不能下载，点「存图」什么都不会发生：8 个按钮（今晚战报、战绩图、跨年和春节海报、结案报告、尤克牌、木头人、流氓十三张的战报和照片、打碟海报）以前在微信里点了没反应。现在弹出图来长按，存不了就截屏（新的安卓微信只认 https 的图，长按也可能存不了）。规矩由 `tests/handout.test.ts` 守着（2026-12-22）。
- 玩过的游戏一直在手机上（2026-12-22）：离线缓存（`scripts/sw.template.js`）以前跟着版本走，一更新就清空，去小木屋之前更新过一次就什么都打不开。现在用过的文件单独放一处（`changle-used`），更新时只把换了名字的重新下载，没信号也能开玩过的游戏；「没连上」那一屏列出玩过的几个。微信自带的浏览器（iPhone）没有这个能力。`tests/visual/offline.spec.ts` 守着。
- 没信号：缺文件的地方睡着一个今晚的团子，写「没连上，有信号以后，这里会自己打开」，别的地方照常用。弹层缺文件就在弹层里说，不把整页换掉（2026-12-22）。
- 第一次打开网站跟手机的第一语言走：第一语言是中文就开中文，否则开英文；之后记住读者自己选的（Steve 11-02 定的，`site/src/store.tsx`）。
- 「即将上线」（`SOON`）2026-12-21 拿掉了，一直是空的。还没好的游戏在 `registry.ts` 里写 `hidden: true`。
- 跑在自己的 Worker 上、没有桌上玩法的游戏（一起跳）在 `GAMES` 里带 `stage`（大屏网址和手机网址）：卡片上「电视或电脑当舞台」整页跳过去，手机上说去哪个网址，另有「用手机加入」；`/g/<slug>/play` 也跳过去。它只在主站的 `GameId` 里，不进 `protocol.ts` 的 `GameId`、`ONLINE_GAMES`、`ONLINE_MIN` 和规则引擎的 `GAMES`：房间服务器不认识它，联机桌的转盘和「现在玩这个」都不会落在它上面（2026-11-05，一起跳上线时定的）。
- 主站路由和离线缓存认得的别的 Worker：`/eat`、`/go`、`/trip`、`/hide`、`/party`、`/hang-on`。新的 Worker 要加进 `router.ts` 的 `elsewhere` 和 `scripts/sw.template.js` 的那行。

## 现在

- 首页改版上线（UI 计划 A4，#120）：今晚的人、现在玩这个、筛选、按 5 类上色。本地脚本 `routes_check`、`local_check`、`pwa_check`、`shots_home` 点的是 `.board .ui-tile`（2026-12-21 首页换了，页签变成 `.dock a`，这几个脚本没跟着改，用之前先对一遍选择器；CI 不跑它们，跑的是 `tests/visual/`）。
- CI 在构建后跑 `site/scripts/budget.ts`：首页第一次下载的 JS 和 CSS（gzip）超过预算就不让合并（全站设计对话的 A6）。新东西放首页时先想能不能按需下载。
- 11 月 2 日回归：五套脚本都过；`routes_check` 的「弹层里的链接」和 `tv_test` 的「写手的手机」在机器忙的时候各失败过一次，单独重跑都过。
- 全站体检（issue #40）11-02 走完一遍，见 PR #141（修了什么、查了什么都在 PR 里；新加了 `scripts/keyboard_check.py`）。你画我猜联机、一整局尤克牌、猜歌名的抢答和旋律模式、林波舞体感都在模拟的手机上玩过了（体感是模拟的）。PR 合并以后，「还剩什么」里「全站体检」和「从来没测过的」两条只剩真的 iPhone Safari 和在微信里打开。

- 11-05 一起跳上线（这个 PR）：从「即将上线」挪进游戏，卡片文字按一起跳档案的；首页 JS 预算 119 → 120（main 已经 118.9，卡片加 0.3）。

## 还剩什么

- 全站体检（GitHub issue #40，Steve 10-31 提的，没做完）：按 issue 里的清单逐个游戏查 AI 做网站常见的 bug（重复播放的效果、离开后还在跑的计时器和声音、上一轮的状态带到下一轮、连点、晚到的结果、iPhone 的布局和声音、锁屏回来、无障碍、控制台报错）。11-01 那轮试玩修了一批，但清单本身没走完。Steve 当时还让找能帮忙的 skill，找到 Vercel 的 React 最佳实践，问过要不要装，他没回。
- 从来没测过的：你画我猜联机、一整局尤克牌、猜歌名的抢答和旋律模式、林波舞体感、真的 iPhone Safari、在微信里打开链接。
- 新游戏，排在到此一游的活之后（Steve 11-02 同意）：一个自己起名的出牌游戏，玩法像 UNO，名字和牌面都是自己的（还没做）。Codex 的人群游戏（PR #5）改名成「藏在人群里 · Hide in the Crowd」，11-03 在 PR #159 接进来：changle.ca/hide，自己的 Worker（hide-crowd），首页卡片、从桌子开局、惩罚、大屏、测试都做了；11-04 Steve 删掉了旧的子域名和旧 Worker，新 Worker 接好了 GitHub。合并后关掉 #5。

## 交给别的对话

- 游戏 · 一起跳：首页上线做完了（卡片、路由、`/g/dance-along/play` 跳到 `/party/screen`、手机的「用手机加入」到 `/party/join`）。合并上线后拿掉你档案「还剩什么」里「首页卡片还在即将上线」那条和「交给别的对话」里给这边的那条。
- 随便、约时间、温村好物（12-22）：从手机桌面的图标打开时没有浏览器边框，iPhone 自己的时间和电量是白字，浅色页面上看不见。给顶上 `env(safe-area-inset-top)` 那么高垫一条深色就好，哪个更划算是现成的例子（`src/tools/price/price.css` 的 `.shop-bar::before`）。在浏览器里这条高度是 0，不影响。
- 有自己结束画面的游戏（12-22）：结束画面放上「下一道」，一行：`<NextUp after="游戏 id" onStart={run.next} onAll={…} />`，`run` 是 `useGameRun()`（`games/NextUp.tsx`，GameShell 的小结和结束页已经有了）。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-11-01 feat(games): a countdown under dares and king's commands that name a time (#108)
- 2026-11-01 feat(site): C7 SEO、离线 PWA 与分享图 (#104)
- 2026-11-01 CI: test 一起跳's move library (games/dance)
- 2026-11-01 打碟 · DJ Booth: the beginner deck (everyone DJs at once), and the booth on the home list
- 2026-11-01 What's On and 一起跳 are connected to Cloudflare
- 2026-11-01 Every page has its own address; the back button closes sheets (UI plan A3) (#87)

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-02 第一次打开改成只看手机的第一语言。
- 2026-11-02 「即将上线」加了一起跳卡片（`SOON`）。
- 2026-11-02 记下 Steve 11-02 的回答。
- 2026-11-05 Steve 说「起跳上线」：按一起跳档案做了。主站 `GameId` 加了 dance，`GAMES` 里带 `stage`，`SOON` 清空；卡片两个按钮；`/g/dance-along/play` 跳到舞台；`/party`、`/hide`、`/hang-on` 加进路由和离线缓存的别的 Worker（`/hide`、`/hang-on` 之前漏了）；路由测试加了它；首页预算 120。
- 2026-11-11 戏精对话转来：共用音效引擎 `burst()` 的噪音开头有一声咔哒（docs/briefs/drama.md 的「交给别的对话」）。在 Chrome 的离线引擎里用真的引擎代码量了：踩镲、拍手、军鼓、沙锤、镲、底鼓，整数和非整数的起点、按当前时刻和晚 10 毫秒排的、44.1 和 48 kHz、连着 12 下，开头都比声音本身轻得多，没量到咔哒，修了也不会让哪个游戏变轻。还是加了那一行（音量节点先设成 0），不靠时机，防 Safari 这种没法在这里测的浏览器。真 iPhone 上听一下还没做。
- 2026-11-11 一起跳对话转来（docs/briefs/dance.md 的「交给别的对话」）：一起跳卡片的字按 Steve 11-11 说的改成「这台手机/电脑投屏电视」。`stage` 现在一起跳和抓紧了两个游戏用，所以加了 `mirror`（只有一起跳有）切换按钮、说明和「开始当舞台」，第二行字用各自的 `note`，抓紧了不变。首页预算 121 → 122（main 已经 121.0，这次加 0.2）。卡片上面那段介绍还写着「电视或电脑打开 changle.ca/party/screen」，没让改，没动。
- 2026-12-22 Steve 要「完整扫描，迭代大升级」。扫描结果和施工单在 Project 文档 claude/home-upgrade-2026-12.md。这一批：小屏不遮挡、每个地方记住位置、弹层跟手搬成全站的、号码位、「下一道」、设置瘦身。CI 装中文字体那步加了时限和重试（以前三次卡到整个检查超时）。
- 2026-12-22 工具对话（世界时间）顺手修了一处：顶上「跨年夜」的天数多算了一天（算到 1 月 1 日），31 号当晚还写「还有 1 天」。改成算到 31 号，当天写「就在今晚」；英文写的是 New Year，算到 1 月 1 日。和世界时间的「跨年还有 9 天」对上了（`router.ts` 的 `daysTo`，`tests/cny-dates.test.ts`）。
- 2026-12-22 跨年页 `/nye` 和 `/nye/tv` 整个重做（原来是全站设计对话交给 Codex 的 C2，离跨年 9 天，这边接过来升级；倒数、二维码、海报、`?from=` 都照旧）。一张会动的温哥华夜景（电视上那张 `tv/city.webp`），团子站在海边，点一下天空放一朵烟花（`online/fire/sky.ts` 和 `sound.ts`，和「放烟花」同一套）；最后十秒一个数字占满，零点一起放。「大人局 / 带小朋友」各六个游戏，后者开的时候打开全家模式。海报换成 3D 金字（`season/nyePoster.ts`），有名字就画上今晚的人。聊天里发链接时带的图是 `public/og/nye.jpg`（`scripts/nye_og.mjs` 画，写着年份，每年 12 月重画一次，`postbuild.ts` 里 `?v=` 换成新的年份）。时间还是 `lib/here.ts` 的 `hereNow`（打碟对话做的那套纠正）。测试 `tests/nye.test.ts` 跟着改了（CI 不跑它：`npm run dev` 开着，`npx tsx tests/nye.test.ts`）。
- 2026-12-22 网站能放到手机桌面了（以前也能，但图标还是最早那版的「席」字盘，没人告诉过大家）：图标换成转桌上笑着的骰子团子（`scripts/art/icon.py`，和首页同一个团子、同一张桌子），浏览器标签也是它；中文手机桌面上叫「开席」，英文的叫 Lazy Susan（两份 `public/manifest*.webmanifest`，`store.tsx` 按语言换）。「我的」里有一行「放到桌面」，打开是 `components/InstallSheet.tsx`：安卓一点就放上去，iPhone 写清点哪三下（iOS 18、26、27 不一样，都照苹果说明写），微信和小红书里先教怎么出去。玩过、又隔天回来的人，首页人数栏下面会问一次（`home/InstallCard.tsx`，点叉就不再问）。从桌面打开没有浏览器的边框，全站都看过一遍，`styles/day.css` 补了一条深色的顶边（iPhone 的时间是白字）。测试：`tests/install.test.ts`、`tests/visual/install.spec.ts`。
- 2026-12-22 首页第一次下载又瘦了 1.4 KB（111.7 → 110.3，预算 112）：`i18n.ts` 里 43 句没有人用的话拿掉了；2023 年以前的浏览器用的预加载补丁不带了。样式也瘦了 1.3 KB（21.7 → 20.4，预算 22）：88 条早就没有页面在用的样式拿掉了，137 张画面和测试在 Steve 电脑上全过，没有一处变样。
- 2026-12-22 首页跟着过节：桌子中间的骰子团子 12-20 到 12-26 戴圣诞帽，12-27 到元旦戴派对帽，羊年（2027-01-25 到 03-07）长羊角；圣诞那一周桌子上空下小雪（`season/Snow.tsx`，页面开好以后才去拿，不占首页那一包，手机设了减少动画就不下）。帽子就是联机桌那几顶，哪天戴什么写在 `online/table/season.ts` 的 `hostHat`，加一个节日加一行；日子有测试（`tests/cny-dates.test.ts`）。
- 2026-12-22 手机的返回键（iPhone 从左边往右划）以前会把人送出网站：①从桌上直接「开局」，游戏顶掉了首页那一格历史，返回就回到微信聊天里去了；②在「工具」「心愿」「我的」返回也是。现在游戏放在首页上面，别的地方也放在「聚会」上面（`router.ts` 的 `goPlace`），返回先回到聚会，还停在原来的位置，再返回才离开；底栏来回点多少次都不会多出要退的步数。`tests/visual/phones.spec.ts` 有两条。
- 2026-12-22 iPhone 手感进了首页和共用部件（做法是国王游戏对话的 `lib/tick.tsx`）：开局、随便转、加减人、所有开关和筛选、下一道、掀盖子，点一下手里轻轻一震；转桌拖着转没有（拖的手感会挡住上下滑页面，不值得）。`Tick` 现在自己会让按钮变成 `position: relative`，不用再写；拖动用的 `feelOn` 搬到 `lib/feel.ts`，不占首页那一包。测试 `tests/visual/tick.spec.ts`：每一下只算一下。
- 2026-12-22 最佳称号对话（Steve 点头）改了跨年页大人局的六个：第一张换成最佳称号，标着「年度颁奖」（这几周它默认开着年终盘点，就是一场年度颁奖夜），你画我猜从大人局拿下，还在带小朋友那边。改的是 `season/nyeText.ts` 的 `tonight` 和 `awards`，`tests/nye.test.ts` 跟着改了。
- 2026-12-22 春节页 `/cny` 和 `/cny/tv` 整个重做（原来是全站设计对话交给 Codex 的 C9，剪纸灯笼；首页 1 月 20 日到 2 月 20 日有入口）。唐人街的牌楼、一家人的团子站在前面，两边挂着鞭炮：点一下放一挂，从下往上炸，越炸越密，绳子会甩，红纸落满地；手指划过鞭炮会晃。放完掉红包，接住一个，打开是一句吉利话和一件饭桌上做的事（12 种，`cnyText.ts` 的 `LUCK`，一轮里不重复），能「做成拜年卡」：金字是抽到的那句，下面写着一家人的名字「给你拜年」。零点鞭炮全响、屋顶后面放烟花、锣鼓点，正月十五写「元宵快乐」，之后自己倒数下一年（日子和打碟同一张表 `shared/dj/midnight.ts` 的 `CNY`，香港天文台的）。电视上每一分钟左右自己放一挂，遥控器的确定键也能放，最后一分半攒着等零点。手机设了减少动画：鞭炮挂着不动，点一下直接拆红包。分享图 `og/cny.jpg`（`scripts/cny_og.mjs`，不写年份，不用每年重画）。游戏还是那 6 个，从这里开自动全家模式。倒数、按钮、分享两页共用（`season/NyeClock.tsx` 的 `Clock`、`nye.css`、`shared.tsx`），测试 `tests/cny.test.ts`（CI 的 visual 会跑）。首页入口也倒数（「春节 还有 17 天」），英文短了一个词，以前在 390 宽的手机上把语言键挤到了边上。
- 2026-12-22 页面出错自动报（以前只写进访客自己的控制台，我们一次都看不到）：`src/lib/oops.ts` 从第一刻接住，首屏画完后 `oopsSend.ts` 发给房间服务器（`worker/oops.ts`，`POST /api/oops`），后台「数据 · 出错」按毛病归成一条一条，第一页的「等你处理」会提醒。报的是：我们自己代码里的错、打不开的一屏、卡住 6 秒以上、3D 画面没了、页面被手机关掉。不记是谁：桌号、名字、地址、打的字都在存之前拿掉，只在 changle.ca 上报，脚本开的浏览器不报；隐私说明加了一句。网站文件没下载到（更新、信号）单独数，用来看「更新不打断」管不管用。一条的「复制」就是发给那个游戏对话的话，里面有 `node scripts/where.mjs "…"`，能把压缩过的位置变回源码第几行。测试 `tests/oops.test.ts`、`tests/visual/oops.spec.ts`。

