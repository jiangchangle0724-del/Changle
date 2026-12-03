# 工具 · 玩什么（events）

对话名「工具 · 玩什么」。网址 changle.ca/go（11 月 14 日上线，入口在工具页），预览 changle.ca/go/preview。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

大温哥华未来两周的活动，每天早上 6 点（温哥华时间）自动抓一轮，存进数据库，发布成一份清单；接口 `/go/api/events`、`/go/api/status`，预览页按天列出。

## 文件

- 全部代码（自己的服务器，Worker `changle-events`，D1、KV、每天的定时任务）：`tools/events/`
- 中文名和介绍（A3）：`tools/events/src/ai.ts`，每小时 5 分的定时任务（`wrangler.jsonc` 第二个 cron），Workers AI（绑定 `AI`）
- 每天的检查：GitHub 每天 02:23 的任务 `.github/workflows/events-health.yml`，脚本 `tools/events/scripts/health.ts`，判断和开关 issue 的代码 `tools/events/src/health.ts`
- 两个图书馆的接力：GitHub 每天 5:50 的任务 `.github/workflows/events-libraries.yml`，脚本 `tools/events/scripts/libraries.ts`，两头的代码 `tools/events/src/handoff.ts`，核对 GitHub 登录凭证的代码 `tools/events/src/oidc.ts`，晚到的页来了就读 `tools/events/src/arrival.ts`
- Codex 的任务卡：`docs/codex-tasks/C*.md`（目录在 `docs/codex-tasks/README.md`）
- 钥匙（只写名字）：Cloudflare 里 `TICKETMASTER_KEY`（11 月 5 日 Steve 自己加的）。图书馆接力不用钥匙：GitHub 用自己的登录凭证（OIDC），GitHub 和 Cloudflare 都不用加 secret；`EVENTS_HANDOFF_KEY` 只在 GitHub 以外跑脚本时可选

## 先读

- `tools/events/README.md`
- `tools/events/CONTRACTS.md`
- `docs/whats-on-v2.md`（方案）

## 测试

- 在 `tools/events` 里：`npm run typecheck`、`npm test`、`npm run eval`；CI `.github/workflows/events.yml`
- 看 GitHub 那一步会交什么（不发送）：`npm run libraries -- --dry-run`
- 看每天的检查会说什么（不开 issue）：`npm run health -- --dry-run`

## 定过的事

- 首页先不放玩什么的入口，等图书馆和 Ticketmaster 都接好再放（Steve 11-02 定的）。11 月 14 日两样都接好了，Steve 说「可以上线 tools 里面」：玩什么的卡片放进工具页（约时间之后、随便之前），页面在 changle.ca/go。
- 先用 Cloudflare 免费版，不升 Workers Paid（10 月 31 日）。
- 黄金集就是 Claude 标的 40 条，够验收门 A 用（11 月 1 日）。
- 正式页 `/go` 原定等验收门 A 过了再开；11 月 14 日 Steve 定先上线，黄金集和验收门 A 照样做。页面先 `noindex`，等 Steve 说要宣传了再让搜索引擎收录。预览页不公开、不进搜索。
- 页面是 Worker 直接出的 HTML（`src/page.ts`），不是方案里写的 Vite / React：一天一天看，按分类、地区、价格（免费、$20 以内）筛，每个筛选都是链接，不用脚本也能用，手机上打开快（今天的数据渲染约 1 毫秒）。颜色、字号、间距抄的是 `site/src/styles/tokens.css`，测试逐项核对两边一样。前一天就开始的（展览、系列活动）收在当天列表下面，点开才看；夜场到 5 点前结束的不算第二天的。
- UBC 只收所有人都能进的活动。SFU 照同一条（11 月 18 日起）：SFU 自己标了 Public 的、在实地（不是线上或线上线下都有的）、在大温的；论文答辩、说明会、截止日期、学生服务不收，艺术系学生的毕业展和放映除外。
- 本拿比图书馆用它自己的 feed，四个分馆带坐标（#105）。
- 温哥华和列治文图书馆：每天 5:50 由 GitHub 先抓好，交给网站；6:00 那一轮用交来的，没交来就照旧自己抓并记下原因（11 月 2 日 Steve 同意；#130）。
- 接力不用钥匙，用 GitHub 自己的登录凭证（OIDC）证明是我们的任务，谁都不用设（11 月 5 日；#211）。原因：钥匙要 Steve 自己做、自己粘贴到两边，助手不能替他处理钥匙，一直没加上。钥匙那条路留着，只给 GitHub 以外跑脚本用。
- 接力交到 Worker 自己的地址 `changle-events.jiangchangle0724.workers.dev`，不走 changle.ca（11 月 5 日 Steve 同意合并 #246）。
- 交来晚的页来了就读，一个图书馆最后一页到了就重新发布清单；一个来源抓到一半失败，保留它之前列着的活动（11 月 11 日 Steve 说开工；#299、#300）。
- 中文页面（11 月 19 日 Steve 要的）：活动名显示中文译名，原名小字在下面，再一句中文说明是什么活动；有图的配来源网站的图（3:1，懒加载，不带 referrer），没图就不放。中文由 Workers AI 写（免费额度内，不用钥匙；原来用 `@cf/qwen/qwen3-30b-a3b-fp8`，Cloudflare 11 月 20 日把它下架了，11 月 26 日起先问 `@cf/google/gemma-4-26b-a4b-it`，价钱差不多，问不到才问 `@cf/qwen/qwen3.8-27b`，那个贵十倍），每小时补一次；只给没分类的活动分类，不动来源给的分类。名字规则：艺人、乐队、巡演、场馆等保留英文，本地球队用通行中文名（试过不加这条，Canucks 被写成「维多利亚喷气机队」）。Ticketmaster 的活动（演唱会、球赛）不让 AI 起名，一律显示来源的原名，只用它那句介绍；AI 写了「知名」「新生代」这类夸词，或者提到来源里没有的国家、民族，这条不收，下个小时重写，三次不行就只显示英文（v3，11 月 19 日：只靠提示词，正式跑时还是会把乐队 Pooh 写成小熊维尼、给 DJ 编国籍）。v4（11 月 26 日）：只用简体字（漏进来的常见繁体字照表改成简体），Hockey 是冰球、Field Hockey 才是曲棍球，大学、青少年的比赛不叫「职业」（来源里没有职业联赛的字样就不收）；全部活动用 Gemma 4 重写一遍，名字出自同一个模型、同一套规矩。同一来源里文字一样的活动（每周的场次、连演几晚）只问一次、全用同一个答案；不同文字的同名活动（不同分馆的 Babytime），中文名统一用最常见的译名（11 月 19 日，「twins」和 `settle`）。
- 来源出错时的通知：GitHub 每天检查一次前一天那一轮，有问题就在仓库里开一个 issue 并 @ Steve，GitHub 发邮件给他；同样的问题不再说，问题变了才评论，好了自己关。不用钥匙，用任务自己的 GitHub 凭证（只能写 issue）。仓库是公开的，issue 也公开，所以错误里的 key、token 一律抹掉（11 月 18 日 Steve 说「继续」，按这个方案做）。
- 加来源（11 月 25 日 Steve 要，他用 Google 一搜就有一堆清单上没有的）：只接有公开接口或日历订阅的。Showpass 先接（公开 API，robots 允许 /api/，内容标记 search=yes）。Eventbrite 2019 年底关了公开搜索：Steve 选了 A（11 月 25 日 21:52）：用他自己的免费钥匙（`EVENTBRITE_TOKEN`，他自己加到 Cloudflare），只读「关注」的主办方（organization），不读它的网页（条款不允许程序读；自动抓它的列表页也被权限挡了）。关注谁：`src/follows.ts` 的几场起点活动，以后加上投稿里 Steve 同意的 Eventbrite 活动的主办方。同时 Steve 要「投稿」。不接：小红书、人在温哥华（VanPeople，挡程序）、Vansky（都是帖子和分类广告，不是日历；替代办法是以后做「投稿」）；Daily Hive、Do604、Georgia Straight、Kids Out and About（它们自己编的清单，不整份搬）；Destination Vancouver（robots 禁 /api/ 和 /plugins/）。

- 学校的活动（11 月 25 日 22:24 Steve：「SFU, UBC, KPU, BCIT, VCC, Douglas 等等这些温哥华的学校如果有适合大众参加的活动也可以加进去」）：只收大众能去的，以学校自己的标签为准，学生社团、说明会、典礼、学生服务不收（Showpass 上的学生社团照旧不收）。接了：UBC Thunderbirds、SFU Red Leafs 的比赛（SIDEARM 的 iCal，在大温哥华打的都收，主客场都算）；Capilano 表演中心（北温，它的活动列表页）；Langara 的 Studio 58 和给社区的讲座（没写地点的不收）；Douglas College 的剧场、画廊和标了 Community 的（它的戏有时标 Current Students）；VCC 的 Community Event（列表有日期，每个活动页有时间地点）。没接：BCIT（266 个说明会，往后四个月别的只有 3 个，也是校友和学生的）、KPU（学生服务为主，没标给谁看）、Emily Carr（403 挡程序）、TWU（连不上）。Capilano 的 robots.txt 不让机器人带 `search=`，请求里不带。
- Meetup（11 月 28 日 22:56 Steve 问「meetup能不能加」）：读每个群组自己的公开日历（`meetup.com/<群组>/events/ical/`，Meetup 给手机日历订阅的那份，robots.txt 允许），不用钥匙、不花钱；不用它的 API（只给付费的 Pro 主办方），不读它的网页（网页里有地点，但那是抓网页）。关注谁：`src/follows.ts` 的 `MEETUP_GROUPS` 11 个做起点（中文俱乐部、中英和日英语言交换、桌游、同志玩家、Kits Beach 社交群），以后投稿里 Steve 同意的 Meetup 活动，它的群组也关注（D1 的 `meetup_groups`）。一步读一个群组。日历里没有地点：从标题、描述的第一行（短的）、邮编认，认不出写群组的城市；标题写着线上的不收，一对一的私教课不收。一个群组读不到（改名、关了）只记下来，后面的照读。
- Eventbrite 按场地读（11 月 29 日）：主办方（organization）自己的活动单 Eventbrite 只给它的成员看，别人一律 403。它的开发者论坛上 Eventbrite 自己人给的办法（2019、2021 年）：别人的活动只能一场一场读，或者先问一场活动在哪个场地，再读那个场地的公开活动（`/v3/venues/{id}/events/`）。所以「关注一个主办方」现在是关注它办活动的场地，那个场地上别人办的公开活动也会读到。
- 只有文字里写日期的来源，让 AI 读（12 月 1 日 00:10 Steve：「2，不用我同意，你直接放进去就行」）：北岸旅游局第一个（`src/aiRead.ts`）。AI 读的不经人看就上清单，所以只收文字里写着的：第一天的月和日要在文字里，时间文字里没写就只写日期，结束日没写就不要，地址、免费、票价没写都不收。同一活动别的渠道也有，留别的渠道那条。

## 现在

- 11 月 11 日：早上 06:01 那一轮发布 142 个活动（这一轮各来源读到的，两周内：Ticketmaster 82、本拿比图书馆 33、UBC 26（几页之间有重复）、Luma 14）。晚上 #299、#300 合并上线后手动跑了一次接力：温哥华 13 页、两周内 322 个，列治文 7 页、160 个，都是来了就读，清单重新发布两次，到 **618** 个。两个图书馆第一次上了清单。
- Ticketmaster 的钥匙 11 月 5 日晚加上，从 11 月 6 日那一轮起在抓。
- GitHub 的定时任务天天拖到 10:52 到 15:44 才跑（排程是 5:50），现在不要紧了：交来就读，读完就发布。
- 11 月 12 日 04:45 合并上线（Steve 04:41 说「完了直接合并就好不用问」）：#353 测试修正；#302 C3 Ticketmaster 的新读法，06:00 那一轮起用；#301 C6 日历订阅，changle.ca/go/api/events.ics 能打开，618 个活动，ical.js 读回全对、只用 CRLF、每行不超过 75 字节，哪里都还没放链接；#334 档案。
- 11 月 12 日 05:25 合并上线 #305（C1 iCal：重复活动、改期、时区）和 #303（C2 JSON-LD 解析器，还没有来源用它），都审了四轮，部署成功。发给 Codex 的四张卡 C1、C2、C3、C6 全部上线；06:00 那一轮起 UBC、Luma 用新的 iCal 读法，图书馆的描述也走新的 `plainText`。
- 11 月 12 日 06:01 那一轮，新解析器第一次一起跑，没有出错：发布 628 个（前一天 618）。Ticketmaster 一页 84 个，两周内全收（新加 5、更新 66，价格和分类按新规矩重写了）；UBC 7 页 37 个，本拿比图书馆 37，Luma 17。温哥华、列治文图书馆照例 403，等 GitHub 交来再读，这期间保留前一天的。Ticketmaster 的活动里没有「From $0」，1 个标了售罄。日历订阅 628 个，ical.js 读回全对。
- 11 月 14 日：玩什么上线，工具页有它的卡片，changle.ca/go 是正式页面（之前只是「正在准备中」）。当天早上那一轮发布 638 个，图书馆中午交来后重新发布 664 个。
- 11 月 18 日：早上那一轮正常，图书馆 13:56 交来后发布 644 个。
- 11 月 19 日：中文名、介绍和图片上线。11:05 UTC 那轮之后，清单上 644 个里 601 个有中文，没中文的 43 个里 41 个是 18 日已经结束的（不写），2 个 Ticketmaster 的答案没过检查、每小时再试；556 个有图。手机截图发给了 Steve。
- 11 月 19 日：SFU 第一次在早上那一轮读（4 页、200，35 个在两周里），清单 648 个（18 日 644），其中 SFU 28 个，都有中文和图，展览在「进行中」里。温哥华、列治文图书馆照常等 GitHub 交来。

## 还剩什么

- 深度优化（Steve 12 月 2 日：「我要这是你见过最惊艳的，超过市面上所有的类似的软件」）。做了：搜索（中英互通）、每天的天气、想去（存手机、复制清单发微信）、同一来源重复的和 AI 读的日期合并、同名活动合成一张卡、本周末、分享一个活动（单独一页、加到手机日历）。12 月 3 日又做了：地图、每周精选图、英文页的一句话介绍、想去清单发成一页链接、记住上次的筛选（见记录）。接下来（Steve 12 月 2 日晚：「大胆一点」）：①装到手机桌面、离线也能看（PWA）12 月 3 日做好（见记录）；②下面「开源项目」里的②③：每个来源的数量异常、发布前的质量关；③读好的清单在每个 Worker 里留约一分钟（省 CPU，见下面「页面的耗时」；现在 KV 读带 cacheTtl 60，省的是取，不是解析）。
- 开源项目里能借鉴的（11 月 29 日 Steve 要「借鉴他们的思路深度优化」，查过的见记录）：①跨来源去重（A4）：第一步 11 月 29 日做了，见记录；还剩：拿不准的放进 `review_queue` 给站长在后台点「是同一个」「不是」，中文名按字比，场馆名统一（同一场馆多种写法）。②每个来源自己的数量异常：现在每天的检查只看总数不少于一半，一个来源突然从 150 掉到 0（接口改了）总数还够，看不出来；应该按来源比它自己前几天的中位数。③发布前的质量关：缺名字、时间颠倒、跨几个月的「活动」挡在发布前，日志里记原因的数目。④同一系列的场次（每周一的桌游、每天的讲故事）在页面上可以合成「每周一」，等页面改版时做。不做：联邦式的（Mobilizon、Gancio 那种 ActivityPub、Bluesky 的日历），那是另一个产品方向。
- 求职就业（Steve 12 月 2 日晚：「融合进 LinkedIn 的一些本地 career development、career fair…你也可以通过别的渠道去找像什么 WorkBC、MOSAIC」）：第一版 12 月 3 日做好（见记录）。LinkedIn 不接：用户协议禁止程序读取，也没有活动接口；同样的活动主办方多半也发在 Eventbrite、Luma、Meetup。还能加的：高贵林图书馆（Communico，`coquitlam.libnet.info`，有求职类的「Job Search」活动，也补上三联市的讲故事这些；它网页日历用的 JSON 接口要先看能不能用、robots 只挡搜索页）；Meetup 上的求职和行业交流群组（要线下的）；WorkBC 别的中心在 Eventbrite 上的场地（Midtown West、New Westminster、VCC，找到一场活动编号就加进 `EVENTBRITE_SEEDS`）；PICS 的 Mega Job Fair（它的日历现在是空的）。不接：DIVERSEcity（robots.txt 挡所有程序）；WorkBC.ca 自己的日历（只有 WorkBC 摆摊的活动，一年十几个）；「Elevating Your Potential」那类各城市一模一样的收费 networking、Regus 里的收费「一天简历课」（批量的，质量差）。12 月 3 日早上看：新的 6 个 Eventbrite 起点学到了场地没有、三个机构各读到几个、`/go/?cat=career` 有多少。
- C2 只是解析器，接哪些网站要另外加来源（接之前先看下面 JSON-LD 那条）。
- 日历订阅验收门 A 之前先试：Google 日历和 iCloud 是从它们自己的服务器来取 `.ics` 的，changle.ca 的机器人防护已经挡过 GitHub 的机器，可能也会挡它们，订阅就成了空的；另外 robots.txt 不让抓 `/go`（预览页不进搜索），取日历的服务器要是守 robots.txt 也会被挡。真被挡，`.ics` 也像接力那样走 Worker 自己的地址，或者 Steve 关掉防护、robots.txt 放开 `/go/api/events.ics`。11 月 12 日从 Anthropic 的云上用 curl 取是 200，没被挡。
- iCal 的耗时和预算（#305 第三轮实测，workerd）：每个系列每周约 0.2 毫秒、每日约 0.55 毫秒、每月第几个星期几 0.4 到 0.7 毫秒、每月带 BYSETPOS 约 3 毫秒，单个活动约 0.025 毫秒。20 个「每月第二个周二」已经 10 毫秒，30 个每日系列 17 毫秒。加新的 iCal 来源前，先在 workerd 里量它存下来的文件，超过约 5 毫秒就分页，或者给 ical.js 的 `nthWeekDay` 打一个不复制日期的补丁（审查时试过，20 个月度系列从 21 降到 4 毫秒，输出一样）。预算的代价（都是静默的）：要走 200 步以上才到窗口的 COUNT 系列、一天超过约 13 次的规则会少掉窗口后面的日期，一个文件里大约第 23 个每日系列之后的拿不到日期。永远命中不了的规则（周一开始的 DAILY;INTERVAL=7;BYDAY=TU 这类）会让 ical.js 卡死，那个来源当天失败。
- 接 JSON-LD 来源之前，先数它脚本里没转义的 `<`：HTMLRewriter 每碰到一个 `<` 就调一次文字处理，约 7.6 微秒一次，一页大约 1300 个就用完 10 毫秒。网站把 HTML 放在 JSON-LD 里的，要换一种读脚本文字的办法，那是改卡片的事。
- Ticketmaster 一页要 200 个（`sources.ts`）：现在两周内 80 来个没事；超过 150 个左右，一步的解析时间会接近 10 毫秒。到时改成一页 100 个、多翻几页。
- 黄金集 40 条大多已经过期，验收门 A 之前要按现在的来源重新标一批。
- 页面以后可以加：「这个周末」一键、搜索；先看大家怎么用。（活动图片 11 月 19 日已经放上，懒加载。）
- 页面的耗时会跟着活动数涨：现在 664 个，读 JSON 0.8 毫秒、出页面约 1 毫秒；活动多到四倍约 6 毫秒，八倍光读 JSON 就超过一次请求的 10 毫秒。来源再多之前，改成每个 Worker 把读好的清单留在内存里，或者每天单独发布一份。
- 页面上的日历订阅（苹果、Google）还没人真订过：Google 和 iCloud 从它们自己的服务器来取，可能被机器人防护挡。上线后请 Steve 用手机点一次 Google 日历的链接，日历里有活动就是通了；空的就先把那个链接拿掉，要放行得改 Cloudflare 的设置，先问 Steve。
- A3 中文名和介绍已上线；英文页的一句话介绍 12 月 3 日上线（AI 第 5 版，见记录）；还没做：日历订阅里的中文名、预览页显示中文名。AI 写错的名字现在只能等来源改文字或改提示词，没有手动改的地方（summary_by 'steve' 留着给以后）。
- A4 去重（README 里有 C4、C5 审查留下的注意事项）；验收门 A。
- 投稿（Steve 11 月 25 日要的）：第一版 11 月 25 日做好（见记录）。还没做的：海报自动读（要能读中文的看图模型，先在 Cloudflare 的 AI Playground 试，读不好再考虑 Gemini，要 Steve 加钥匙）；新投稿的邮件提醒要网站那边在 `site/worker/notice.ts` 的 `NOTICES_A_DAY` 给 events 一个额度（跟一单现在占 60，留给登录验证码 40，要那边的对话决定怎么分）。原来的计划：`/go/submit` 让人贴链接、文字或海报截图；AI 读出名字、时间、地点、价格（文字用 Workers AI；海报要能读中文的看图模型，先在 Cloudflare 的 AI Playground 试，读不好再考虑 Gemini，要 Steve 加钥匙）；`/go/admin` 只有站长能进：照跟一单（`tools/tuan/src/server/who.ts`）的办法，页面带上 changle.ca 的登录，Worker 经 `ROOMS` 绑定问房间服务器是谁、`master` 才放行；Steve 改、同意或不要；同意的进 events（来源「投稿」），马上重新发布；是 Eventbrite 链接的，用钥匙直接读那场活动，同意时顺便关注它的主办方（`followEvent`）。通知 Steve：房间服务器的 `Mail` 入口（要在 `site/worker/notice.ts` 的 `NOTICES_A_DAY` 加 events，是网站那边的代码），或者每天的检查顺带开 issue。
- Meetup（11 月 28 日接上）：地点是从标题认的，有认错的（Vangaymers 的一场写着 New Westminster 但场馆没认出来；Shindigs 的群组在温哥华，活动有的在素里，只有描述里写了才认得出）；29 日早上第一次读：11 步、53 个、新的 38 个、没出错，抽查 6 个（素里、Metrotown、Anvil Centre、Langley 的）时间和地点都和 Meetup 自己的页面一样。群组改名或没了：那一步 HTTP 404，后面的群组照读，但 meetup 当天算没读完（发布保留它之前列出的），每天的检查会开 issue。处理：从 `MEETUP_GROUPS` 删掉或改成新名字；可是起点群组已经写进 D1 的 `meetup_groups`，只删代码它还会被读，所以那一行也要删（删数据，先问 Steve），或者先改代码，让起点群组只读代码里还有的。还能加群组：在 `MEETUP_GROUPS` 里加，或者等投稿。
- Eventbrite：11 月 30 日第一次按场地读，10 个场地都没被拒（不是 403），可每个都是 HTTP 400：场地的活动单不认 `page_size`，已经去掉。12 月 1 日早上再看 `/go/api/status` 的 eventbrite 每步读到多少、有没有错误。要是那时场地被拒（403），就只剩一场一场读（`/v3/events/{id}/`），那得先知道每场的编号，只能靠投稿。
- GitHub 的定时任务这几天都晚 8 到 10 个小时：5:50 的图书馆接力实际下午一点半到三点才跑，2:23 的每日检查上午十点半到十二点半才跑（11 月 25 到 29 日）。所以早上 6 点那一轮，温哥华和列治文图书馆每天都是自己抓、被 403，清单先用前一天的，下午接力到了再重新发布（29 日 839 变 853）。12 月 3 日起接力晚上（UTC 01:00）也跑一次，交第二天的页（`handoffDates`），晚 8 到 10 小时也赶得上第二天早上 6 点那一轮；要看几天，早上的图书馆是不是都走 handoff。
- Fever（feverup.com，11 月 29 日查的）：Astra Lumina 的主办方之一，大温很多「体验」类活动在它上面卖（烛光音乐会、沉浸展、导览）。它有官方的数据接口（developer.feverup.com，一个 MCP 服务器，`search_cities` 找城市代码，`search_events` 按城市和日期查，一次最多 100 个，有名字、链接、价格、场馆、每场的开始时间），目前免费，但有频率限制。程序每天自动用要「公司」那条路：`client_credentials`，不是自助的，要发邮件到 data-ai@feverup.com 申请 client_id 和 client_secret；token 大约一天有效，每天最多换两次。拿到以后 Steve 在 Cloudflare 加两个 Secret（`FEVER_CLIENT_ID`、`FEVER_CLIENT_SECRET`），这边接成一个来源（MCP 的 `initialize` 再 `tools/call`，在一步里做）。链接要原样用（带 Fever 的来源参数）。另外 Fever 有免费的联盟计划（Affiliate Program，按成交给佣金，有活动数据 feed），要不要做是 Steve 的生意决定。
- 加新来源（11 月 25 日查过，29 日又查了 70 个网站）：Roundhouse、The Dance Centre、Evergreen 和高贵林市 11 月 29 日接上了（见记录）。还能接的：Luma 上具体社群的日历（科技、创业、AI）；Massey 剧院（The Events Calendar 的 iCal，但里面混着招聘启事，要先挑）。先不接：Richmond Oval（robots.txt 不让读 /wp-json/）、ISSofBC、MOSAIC、SUCCESS（多是给客户的讲座、线上课、求职说明会）、604 Now（编辑的清单）。别的市政府、美术馆、科学馆、太空馆、海事博物馆没有日历接口；白石市、本拿比旅游局挡程序。北岸旅游局 12 月 1 日接上（AI 读文字里的日期）；新西敏、兰里、列治文旅游局、卡皮拉诺吊桥公园、温哥华歌剧院 12 月 3 日接上（同样的办法）。12 月 2 日又问了约 110 个网站，还能考虑的：Lonsdale Quay（The Events Calendar，有结构化日期，可它的 SiteGround 主机连问几次就回 502，先不接，过几天再试）；Gulf of Georgia Cannery（英法两版帖子，正文是页面搭建器的长文字，要先挑）；Gastown 和 Mount Pleasant 的商圈（The Events Calendar，现在是空的）；Coastal Jazz（The Events Calendar，两个）。不行的：Early Music Vancouver、Vancouver Recital Society、太空馆（文字里没有日期），dtvan.ca、Granville Island（robots.txt 不让读），Gateway Theatre（问几次就 403），VanDusen 灯会（Showpass 已经有）。列治文旅游局（WordPress，页上有 JSON-LD）。Eventbrite 等 Steve 选 A 还是 B。「投稿」：网友或 Steve 贴链接、海报截图，AI 读出时间地点，Steve 点同意才上清单（小红书、微信群的活动只能这样来）。
- （11 月 18 日查过的）SFU 已接上（见记录）。还能接的：新西敏图书馆（nwpl.ca 的活动日历页有 JSON-LD，C2 能读）；高贵林图书馆用 Communico（coquitlam.libnet.info）；素里图书馆、北温市图书馆是 Drupal 的活动页，没找到 feed；BiblioCommons 上 surrey、fvrl、coqlibrary、nvcl、portmoody 都有站点但活动是 0（11 月 28 日又查了一次，newwestminster 也是 0，westvanlibrary 404：这几个图书馆的活动不在 BiblioCommons，要一个一个接各自的系统；北温市、素里、新西敏、北温区图书馆的页面上提到 iCal，还没试）。这几个大多是讲故事、英语角、新移民服务，和温哥华、列治文图书馆一类，好处是补上三联市、素里、北岸。SUCCESS 中侨（successbc.ca）有 The Events Calendar 的 iCal（`/events/?ical=1`）和 JSON（`/wp-json/tribe/events/v1/events`），但两周只有 7 个、4 个是线上的，而且都是医护求职说明会，先不接；中华文化园（vancouverchinesegarden.com）有 Cloudflare 的人机验证，读不了；中华文化中心（cccvan.com）是 Wix，没有 feed；华裔博物馆 `/events/` 是 404；陈氏演艺中心、市立剧院、科学馆、温哥华美术馆没找到 feed；vancouver.ca 挡（403）。和 Ticketmaster 重的场馆（比如 Commodore）等 A4 去重做了再接。

## 交给别的对话

- 网站（site）那边：玩什么的 9 个分类（社交、演出、吃喝、户外、艺术、节庆、亲子、夜生活，12 月 3 日加了求职就业）想各有一个颜色，在卡片上加小圆点（Steve 11 月 29 日同意的第 4 条建议里的一项）。`docs/DESIGN.md` 不让直接用色板名，现在的类型色只给游戏的四类和工具，所以要在 `site/src/styles/tokens.css` 加 9 个 `--type-…`（或者说定从现有的哪几个借），加好了玩什么这边照抄进 `TOKENS` 就能用。

- 网站（site）那边：`site/worker/notice.ts` 的 `NOTICES_A_DAY` 和 `APP_NAMES` 加上 `events`（一天 10 封够用），玩什么的新投稿才会发邮件给站长。玩什么这边已经写好（`tools/events/src/owner.ts` 的 `noticeOwner`，走房间服务器的 `Mail` 入口）；在那之前邮件被拒，别的不受影响。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-11-30 What's On: Eventbrite's venue lists take no page_size (HTTP 400 for each of the ten on 30 November)
- 2026-11-29 What's On: Eventbrite reads the venues of the organizers followed (an organization's own list is for its members only), and a refused page logs what the site said
- 2026-11-29 What's On: three venues' own calendars and the City of Coquitlam's (Roundhouse, The Dance Centre, Evergreen)
- 2026-11-29 What's On: what has been on for weeks gets a row of its own (Astra Lumina, the Christmas Market, the lights)
- 2026-11-29 What's On: free as a tag of its own, the start time first; on a wide screen the filters in a side column and the cards two by two
- 2026-11-29 What's On: the page: filters in one row, the days stay on top, the day by morning, afternoon and evening, highlights, no repeated banners
- 2026-11-29 What's On: one event listed by two sources is published once, with the other's link (A4, first step)
- 2026-11-29 What's On: Eventbrite follows ten organizers from the start: Chinatown's, the Chinese garden, comedy most nights
- 2026-11-28 What's On: Meetup, the groups followed, each one's own calendar; one list that fails doesn't stop the ones after it
- 2026-11-26 What's On: a name kept in English may be long; the log says why answers were turned down
- 2026-11-26 What's On: the answers turned down get their tries again; a team's season package isn't an event
- 2026-11-26 What's On: a school's game called professional, or hockey called field hockey, put right rather than asked again
- 2026-11-26 What's On: the Chinese in simplified characters, hockey on ice, no school's game called professional (v4)
- 2026-11-26 What's On: tests get 30 s each, not 5
- 2026-11-26 What's On: an empty answer from the AI is no answer, and the models are told not to think first
- 2026-11-26 What's On: Chinese again: Gemma 4 for the retired Qwen 3, and the daily check watches the AI
- 2026-11-26 What's On: the colleges' public events, and UBC's and SFU's games
- 2026-11-25 What's On: the status says whether each key is set; deploys keep dashboard keys
- 2026-11-25 What's On: 投稿, people send events in and the owner lets them in
- 2026-11-25 What's On: Eventbrite, the organizations followed, with Steve's own token
- 2026-11-25 What's On: Showpass, every date and every season (the Christmas Market, VanDusen's lights)
- 2026-11-19 What's On: Ticketmaster's long names no longer turn down the sentence that goes with them
- 2026-11-19 What's On: every date of an event gets the same Chinese, asked once; a name written two ways goes the commonest way
- 2026-11-19 What's On: a picture cut to 3:1 keeps more of its top, where the faces are
- 2026-11-19 What's On: each AI step gets its own events, and a new prompt tries again what the old gave up on
- 2026-11-19 What's On: an answer turned down takes the old Chinese with it
- 2026-11-19 What's On: Ticketmaster keeps its own names, and the AI's praise or guessed origins aren't kept (v3)
- 2026-11-19 What's On: the AI writes only what it's told (prompt v2), and writes every event again
- 2026-11-19 site check: 玩什么 no longer drags sideways on a phone; names and contrast in 抓紧了 and 到此一游（全站检查的对话改的）
- 2026-11-19 What's On: the Chinese page shows each event's name in Chinese, a sentence on what it is, and the source's picture
- 2026-11-18 What's On: SFU's calendar joins the morning run, what anyone can walk into
- 2026-11-18 What's On: a daily health check opens an issue when a source wasn't read
- 2026-11-14 What's On: link to /go/ with the slash, so the page opens from the Tools tab and its filters
- 2026-11-14 What's On page: the fixes from its review
- 2026-11-14 What's On goes live: the page at changle.ca/go and its card on the Tools tab
- 2026-11-12 feat(events): C2 JSON-LD 活动解析器
- 2026-11-12 fix(events): C1 iCal recurrences, overrides and time zones
- 2026-11-12 What's On: filtered calendars named in Chinese and English; an all-day start or end given as a time counts by its date
- 2026-11-12 feat(events): add RFC 5545 calendar subscription feed (C6)
- 2026-11-12 fix(events): correct Ticketmaster categories, statuses and prices (C3)
- 2026-11-12 What's On: the token test checks its time cases at one clock reading (it failed at random)
- 2026-11-11 What's On: read the libraries' pages when they come, and publish again after a library's last page
- 2026-11-11 What's On: a source that fails part-way keeps what it listed on the pages it couldn't read
- 2026-11-05 events: the libraries' job hands over at the Worker's own address
- 2026-11-05 What's On: the libraries' job signs in with GitHub's own token, no key to set
- 2026-11-02 What's On: the Vancouver and Richmond libraries come back, handed over by GitHub each morning
- 2026-11-01 What's On README: what the C4 and C5 reviews left for A4
- 2026-11-01 What's On: Burnaby Public Library joins the morning run
- 2026-11-01 fix(events): handle incomplete Burnaby programs and normalize IDs
- 2026-11-01 fix(events): address area resolution review feedback
- 2026-11-01 Golden set: the 40 rows are the whole set
- 2026-11-01 What's On: a preview page at /go/preview to check the run by eye

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-02 两个图书馆的接力（#130）：GitHub 每天 5:50 用和网站一模一样的请求抓好两个图书馆的每一页，一页一次交给 `POST /go/api/handoff`（钥匙 `EVENTS_HANDOFF_KEY`，存 KV 两天）；6:00 那一轮先用交来的，没有才自己抓；日志和 /go/api/status 每一步多了 `via`（handoff 或 fetch）和 `note`（迁移 0003）。在这台机器上查过：挡人的是 BiblioCommons 自己的 AWS 负载均衡（`awselb/2.0`）；同一个地址、同样的请求，用 Workers 的运行环境发是 403，用 Node 发是 200，所以挡的是 Workers 发出的请求本身，不是云服务器的地址。用 Node 抓：温哥华 12 页、列治文 7 页。本地跑一轮，19 页都走接力，发布 484 个活动（今天线上只有 51 个）。图书馆偶尔答 500，所以每页失败会隔 5 秒、10 秒再试两次；403 不重试。
- 2026-11-02 记下 Steve 11-02 的回答。
- 2026-11-05 接力改用 GitHub 自己的登录凭证（OIDC，#211），不再要钥匙。任务加了 `id-token: write`，不再传 secret；脚本每个图书馆交之前向 GitHub 要一张写明给 `changle-events-handoff` 的凭证（设了 `EVENTS_HANDOFF_KEY` 就还用钥匙）。网站只用 Web Crypto：只收 RS256（none、HS256 等一律拒），按 `kid` 用 GitHub 公开的钥匙核对签名（内存和 KV 各存一小时，不认识的 `kid` 最多一分钟再去取一次，凭证通过了才写 KV），再核对 iss、aud、exp/iat/nbf（容一分钟误差）、仓库编号 1431750616 和账号编号 332761129、`refs/heads/main`、`workflow_ref` 是 events-libraries.yml@main、事件是 schedule 或 workflow_dispatch。fork、PR、别的分支、别的任务、给别人的凭证、过期的旧凭证都拒（401，说明哪一项不对，不提凭证本身）；取不到 GitHub 的钥匙时 503。Worker 有钥匙时钥匙照样能用。新测试 19 个（本地生成 RSA 钥匙、假的 GitHub 钥匙列表，不联网），也逐项把检查拿掉试过，每一项都有测试会红。
- 2026-11-05 合并 #211 后手动跑了一次：GitHub 抓图书馆没被挡（温哥华 12 页、300 个活动），但交给 changle.ca/go/api/handoff 时被 changle.ca 的机器人防护拦下，回的是「Just a moment...」挑战页（403），根本没到 Worker。改成交到 Worker 自己的地址 `changle-events.jiangchangle0724.workers.dev`（wrangler.jsonc 打开 `workers_dev`），那个地址上只答 `POST /go/api/handoff`，别的路径一律 404；大家用的还是 changle.ca/go。
- 2026-11-05 合并 #246 后在 Steve 电脑上手动跑了一次 `events-libraries`：绿的，温哥华 12 页、列治文 6 页都交上了，用的是 GitHub 自己的登录。同一天晚上 Steve 在 Cloudflare 的 `changle-events` 上加了 `TICKETMASTER_KEY`。11-05 有另一个对话也在改玩什么（做了 #211、#246）；建议以后玩什么只在这个对话里做，免得两边撞车。
- 2026-11-11 查了这一周：GitHub 的定时任务天天是绿的，但每天 10:52 到 15:44 才跑（排程是 5:50），早上那一轮早就过去了，交来的页从没被读过，所以两个图书馆一直没上清单。两处改动：
  - #299：一个来源抓到一半失败（比如温哥华 12 页里第 3 页出错），以前当天只发布读到的前两页，后面几页的活动全从清单上掉了。现在只有读完最后一页、而且前面每一页今天都读成功了，才算这个来源今天读完（`sources.last_ok_run`）；没读完就保留它之前列着的活动。测试在旧代码上会红（0 个，应为 40 个）。
  - #300：交来的页，早上那一轮已经走过这个图书馆的，来了就读（就是那一轮会走的那一步，经同一个回环绑定，各自一个请求、各自 10 毫秒）；这个图书馆最后一页读完就重新发布清单。那一轮还没走完时只读不发布，它自己会发布；7 点以后不管怎样都发布。那一轮还没开始或还没走到这个图书馆的，照旧留给它读。回给 GitHub 的答复里有 `read`，任务日志每个图书馆一行说明。`/go/api/status` 里来了就读的那几步，`note` 结尾是 `read when it came`，后来那次发布的 `note` 是 `again, with ... pages as they came`。测试 219 个都过。
- 2026-11-11 在 Steve 电脑上的 Codex 里把 C1、C2、C3、C6 四张卡各开一个对话发出去，每个用自己的文件夹和分支，不碰 #299、#300 改的文件。
- 2026-11-11 晚上 Steve 同意后合并了 #299、#300，21:05 部署完，在 Steve 电脑上手动跑了一次 `events-libraries`：两个图书馆的页都是来了就读，清单 142 → 460 → 618。任务日志每个图书馆后面那一行写得清楚（read as they came … the list published again: 618 events）。
- 2026-11-11 Codex 的四个 PR 由四个子任务分别审（各自一份工作副本，PR 原样跑一遍、和最新 main 合起来再跑一遍，卡上的「Done when」逐条自己核对）。都过了卡，但都要改了再合：
  - #305 C1 iCal：重复活动展开没有上限（每天一次、从 2020 年开始的系列一次解析约 110 毫秒）；没有 DTSTART 的 override 让整份日历解析失败；主活动不在文件里的 override 被丢（旧版会留）；没有 SUMMARY 的 override 让那天整个消失；窗口开始时已在进行的重复活动被丢。`tests/run.test.ts` 里 UBC 5 变 6、102 变 103 是对的：UBC Farm 夏季系列有了真的结束日期，跨进了窗口。卡上「6 个全天活动」写错了，是 3 个，已改卡。
  - #303 C2 JSON-LD：不同场次拿到同一个 id（同一网址的两场，存库时互相覆盖）；开始、结束一个只有日期一个有时间时活动被丢；先解码整段描述再截断，白费 CPU；一档 0 元就算免费；任何一个 offer 售罄就算售罄；线上线下都有的丢了场地；文字形式的地址被丢；场地名没解实体；状态的简写读成 scheduled。Codex 问同一天两场怎么办，答：只在同一天有不同开场时间时才在 id 后面加时分秒。
  - #302 C3 Ticketmaster：开始没具体时间、结束有时间的跨天活动被悄悄丢掉；一个怪活动（时间读不出、数组里有 null、没有名字）会毁掉整页；含手续费的价格混进来，0 元当成了价格；分类没用 primary 那个；不是活动页的 200 答复被当成空页（会清掉当天的 Ticketmaster）。它也顺手修好了线上两个错：0 到 0 的价格算成免费、儿童剧分到 shows。
  - #301 C6 日历：500 个活动生成要 9 到 15 毫秒，一次请求只有 10 毫秒；URL 原样写进去，带回车换行能凭空多出一个活动；延期、改期、售罄在日历里看不出来（改成：延期写 STATUS:TENTATIVE、标题前加「已延期 Postponed · 」，改期和售罄在描述第一行写明）；结束早于开始、时间读不出时整份日历会出错；控制字符没去掉。
- 2026-11-11 晚上 Codex 改完，第二轮审查（还是那四个子任务，PR 原样跑、和 main 合起来跑）：
  - #301 C6：五条都修好，可以合并。状态没变的活动和旧版生成的逐字节一样；500 个活动 3.6 毫秒。留一句小改（见「还剩什么」），不挡合并。
  - #305 C1：大部分修好，随机 7100 条重复规则和旧的展开比只差 2 条。还剩：每月的系列没有真的快进（2012 年起的「每月第二个周二」30 毫秒，带 BYSETPOS 的 196 毫秒）；迭代预算整份日历共用，一个很长的 COUNT 系列排在前面，后面的正常系列一个日期都不出，预算用满要 7.2 毫秒；每小时、每分钟的规则重新起步后时间错（BYHOUR=10 显示成 00:00）；DTSTART 不该单独算一次；改期那天换了地点却配着原来的坐标；RDATE 写成时间段时整个系列消失。
  - #303 C2：十条都修好，新出几处：把完全相同的重复项去掉了，列表页只剩 29 个（卡上是 32，是我上一轮没说清）；纯线上的活动带着旧场地；没有网址的两个活动同一时间撞 id；「Online」「TBA」这类文字被当成场地。另外定了 id 规则：一律「网址@温哥华日期」，同一天有几个场次才加时分秒，用的是页面网址的再加标题的短哈希。原来只剩一个日期时 id 会变成光网址，id 一变，那行就当新活动重来，分类、简介、合并都没了。C2 卡已按这个改。
  - #302 C3：六条都修好；新出一处：一页里每个活动都同样坏掉时，现在静默给 0 个，当天 Ticketmaster 会从清单上消失。改成读不了的过半就报错，保留昨天的。
  - 23:25 在 Steve 电脑上把 C1、C2、C3 的第二轮意见发回各自的 Codex 对话。#302 的 CI 那次红是 oidc 的一个测试偶尔失败（检查时间的循环跨了一秒），和它无关，#353 修好。
- 2026-11-12 Steve 改了规矩：CI 绿了自己合并，合完告诉他上线了什么；花钱、删数据、改 Cloudflare 或 GitHub 的设置和钥匙、仓库公开或私有才先问。00:23 和 04:36 试着合并 #353、#301，都被这个会话的权限检查挡下，没合成。
- 2026-11-12 凌晨 Codex 改完，第三轮审查：
  - #302 C3：三条都修好，可以合并。过半读不了就报错：全坏的一页让这一步失败、昨天的活动留着；真的空窗口、大多是待定日期的页照常；恰好一半不报错，过半才报。场馆字段不是字符串不再让入库失败。多页的日子第二页坏了，靠 main 上 #299 的规则整源保留昨天的。CPU 没变。
  - #305 C1：前六条都修好，随机 7152 条规则和旧的展开一条不差，UBC、Luma 输出不变，单个月度系列 0.4 到 3 毫秒。新出一处：排序时读 COUNT 不在每个系列自己的 try 里，UNTIL 写坏一条就整份日历丢掉。顺手让它改 `plainText` 的两处平方级回溯（一长串不换行空格或全角空格、一长串没有 `>` 的 `<`，最慢 28 毫秒；图书馆、UBC、Luma 都用它），并把 PR 说明更新成留给后续的风险。
  - #303 C2：A 到 F 都对，列表页回到 32 个，id 都带日期。新出一处：没有网址的活动，同一天别的没有网址的活动一出现，它就多出时分秒，id 跟着变。改成按「网址加标题哈希」数场次；顺手两处：片段里的 `?` 别当查询串去掉，标题哈希前先收空白。Codex 那页 24 毫秒不是这次改出来的，是描述里一长串不换行空格碰上 `plainText` 的回溯（上面 #305 那条一起修）。
  - 04:35 在 Steve 电脑上把 C1、C2 的第三轮意见发回 Codex。
- 2026-11-12 04:45 合并 #353、#302、#301、#334，Cloudflare 部署成功；取了一次线上的日历订阅：618 个活动，ical.js 读回全对。同一天把日历合并后的几处小尾巴自己改掉：按筛选订阅的日历用中英文起名（`玩什么 · What's On · 亲子家庭 Family & Kids`，原来是英文代号 `family`）；删掉用不到的 501 分支；全天活动的开始或结束是温哥华时间（带时分）时按它的日期算，日历里不再跳过它，入库时也不再算出 NaN 被窗口悄悄丢掉；结束读不出就当没有结束。新测试在旧代码上都会红。
- 2026-11-12 Codex 第四轮改完，这一轮我自己审（改动很小）：
  - #305 C1：四条都对。写坏的 UNTIL 只丢它自己那个系列，健康的活动照常出；`plainText` 碰上 4800 个不换行空格、全角空格、没闭合的 `<`，从 14 到 29 毫秒降到 0.02 到 0.04 毫秒；UBC、Luma 和边角夹具的输出和上一轮一样，只是 UBC 描述里的不换行空格变成普通空格。只有 GEO 的改期配母系列的地点和自己的坐标。卡片测试 57 个、全部 270 个；和最新 main 合起来 485 个都过。
  - #303 C2：三条都对。用真解析器试过：同一天加一个不相干的活动，Jazz 的 id 不变；同一天两场 Storytime 带时分秒；片段里的 `?id=1`、`?id=2` 给两个 id，`utm` 去掉但 `#t` 留着；标题多个空格、tab 还是同一个 id；胡桃夹子只剩最后一天 id 不变；同一网址全天和 19:00 两个 id 不撞。卡片测试 113 个、全部 326 个；和最新 main 合起来 541 个都过。
  - 05:25 合并 #305、#303，Cloudflare 部署成功。
- 2026-11-14 Steve 问进展、说「可以上线 tools 里面」。这两天的早上那一轮都正常（14 日早上 638 个，图书馆中午交来后 664 个）。做了正式页面 `/go`（`src/page.ts`，测试 12 个）和工具页的卡片（`site/src/tools/WhatsOn.tsx`）；标签和日期的写法从预览页挪到 `src/labels.ts`，两页共用。
- 2026-11-14 合并 #547 后在线上点了一遍：`changle.ca/go` 是新页面，但 `changle.ca/go?lang=zh` 打开的是网站首页。Cloudflare 的路由 `changle.ca/go` 只认不带查询串的地址，带 `?` 的落到网站上；`changle.ca/go/?lang=zh`（带斜杠）对上 `changle.ca/go/*`。工具页的卡片和页面里的每个筛选链接都带了 `?lang=`，所以全都打不开页面。改成所有链接都用 `/go/?…`（卡片、筛选、语言切换，脚本跳转时也改到 `/go/`），测试检查每个链接都带斜杠。没改 Cloudflare 的路由设置。
- 2026-11-18 每天的检查（来源出错时通知）：GitHub 每天 02:23（温哥华）跑 `events-health`，到 Worker 自己的地址读 `/go/api/status`（那个地址现在也答这个，别的照样 404），判断前一天：清单里的每个来源那天或之后读完了没有、那一轮发布了没有、发布数有没有不到之前几轮中位数的一半；状态页三次都打不开也算问题。有问题就开 issue（标题「玩什么：11月18日的检查没过」），正文 @ Steve、一条一条写哪个来源、上次读完是哪天、最后的错误，末尾一行隐藏标记记着是哪几样问题；第二天还是这几样就不说话，变了才评论，好了评论一句并关掉。`/go/api/status` 多了 `sources`（只列代码里还有的来源）和 `history`（最近 8 轮各发布多少）。新测试 16 个；全部 629 个都过。
- 2026-11-18 合并 #603 后在 GitHub 上手动跑了一次 `events-health`：从 GitHub 的机器读 Worker 自己地址上的状态没被挡，6 个来源都读完、发布 644 个，没开 issue（「nothing to do」）。
- 2026-11-18 接 SFU（events.sfu.ca，LiveWhale 的 JSON v2，`src/parsers/livewhale.ts`）：两周约 180 个，每页 50 个、4 页，一页读起来约 1 毫秒（第一次 5 毫秒）。按 SFU 自己的「Public」受众筛，加上 UBC 那条规矩（见定过的事），第一页 50 个留 8 个（展览、讲座、电影、毕业展、Western Front 的声音演出），最后一页 28 个留 6 个。LiveWhale 把系列活动的每一场单独给一个号，id 用条目号加日期；但多天的全天活动（展览、捐食物）每天重复同一个号，这种合成一个活动，从第一天到最后一天（`repeats_start`、`repeats_end`），页面上就收进「进行中」，不会每天占一行。地方没写城市的按校区算（本拿比、温哥华、素里）。价钱：Free 是免费，写了金额的取最低最高，「from $10」只有最低，捐款、随意付是不知道。顺手改了 `placeFromText`：「Vancouver BC V6B 1L6」写在一段里时城市读对，街道不再当城市（UBC、Luma、JSON-LD 共用，测试都过）。`sfu` 那一步排在 UBC 后面、Ticketmaster 前面。噪音：「Holiday Food Drive」（捐食物，11 月 17 日到 12 月 9 日）也标了 Public，先留着（收在进行中里），等 A3 的 AI 再判断。
- 2026-11-19 中文名、介绍和图片（Steve 11 月 18 日夜里看了页面，说选中文活动名还是英文、要中文说明是什么活动、要配图）。Workers AI 选 `@cf/qwen/qwen3-30b-a3b-fp8`：中文好，最便宜的一档（输入 0.051、输出 0.335 美元每百万 token）；GLM、Kimi、DeepSeek v4 要付费计划。先在 Cloudflare 的 AI Playground（不用登录）用 15 个真实活动试了两版提示词：第一版把 Canucks 编成「维多利亚喷气机队」，加了「名字保留英文、本地球队用通行中文名」后对了；介绍 20 到 40 字，像样。Playground 的显示把每个字重复了一遍，是它界面的问题（Worker 不走流式）。做法：迁移 0004 加 title_zh、text_hash、ai_hash、ai_tries；`store.ts` 每次存都算 text_hash（标题、说明、场地），文字变了 ai_tries 归零、重写一次；每小时 5 分 `catchUp` 三个一组调 `Steps.translate`（每步一次 AI 请求、15 个活动），最多 10 轮（Cloudflare 一个请求最多 32 次调用）或 12 分钟，写了就重新发布（早上那一轮在跑时不发布，留给它）。答案逐个对象解析，截断只丢最后一个；没中文、太长的不收，一个活动三次不行就先放英文。测试里 `remoteBindings: false`（AI 绑定在本地要登录）。图片：图书馆用 BiblioCommons 的 full 横幅（760×230 左右），Ticketmaster 改成至少 600 宽里最小的 16:9（原来是 2048 宽的大图），UBC 从 iCal 的 ATTACH 读，SFU 要了 thumbnail 字段。页面图片 3:1、最宽 22rem，放在每行最上面。
- 2026-11-19 第一轮 AI（08:05 UTC，#648 上线后第一个整点）：30 步、问了 450 个、写好 433 个，没有报错，然后重新发布（「Chinese for 433 events」），一分钟内做完。看了一遍，图书馆的都好；Ticketmaster 只有名字没有说明的，AI 会编：「Pooh」写成小熊维尼巡演（其实是乐队），夜店 Playhouse 的 DJ 写成「儿童剧场表演，适合家庭」，还有「中国新生代歌手」「世界知名阿拉伯 DJ」这种来历。改了提示词 v2：把来源的分类标签（Ticketmaster 的 Music、Rock）一起给它，没说明的只按名字和标签说类型，不介绍艺人来历，不用「知名」「世界级」；名字看起来像普通词也保留（举了 Pooh 的例子）；作品名可以用《》。在 Playground 用这 10 个难的试过，全对了，只是介绍变短（「职业冰球比赛」），所以句子最短改成 4 个字。ai_hash 记上提示词版本（`AI_VERSION`），v2 上线后下一个整点把所有活动重写一遍（今天总共用免费额度的一半左右）。
- 2026-11-19 v2 在 09:05 UTC 重写了 447 个（问了 450 个，3 个没过），可在生产里 Qwen 还是会犯：「阿曼达·马歇尔：肮脏三十巡演」（音译加直译），「叶耳」「中国新生代歌手」（Ele Yan），「知名阿拉伯 DJ」（Saliah），还把 Tucson Roadrunners 译成「图森野兔队」。Playground 里同样的活动没错，正式跑时一批 15 个混在一起就不稳。所以 v3 不再靠提示词：Ticketmaster 的活动名一律保留来源的原名（艺人、巡演、球队），只用 AI 的那句介绍；AI 写的东西里有「知名」「新生代」这类夸词，或者提到来源里没有的国家、民族（中国、阿拉伯、韩国……），这条不收，下个小时重写，三次不行就只显示英文。v3 上线后再把所有活动重写一遍。
- 2026-11-19 v3 在 10:05 UTC 重写了 446 个：Ticketmaster 45 个里 44 个保留原名，只剩 Saliah 还挂着 v2 的「知名阿拉伯 DJ」，因为 v3 的新答案被拦下后，旧的中文没清掉。改成：答案不能用时，旧的（版本旧或文字变了的）中文一起清掉，页面先显示原文，等好的答案。
- 2026-11-19 11:05 UTC 那轮写完了剩下的 154 个（601 个有中文，其余是已经结束的）。Saliah 的旧中文还在：查出来是三个并排的步骤按「第 0、15、30 个起」取活动，一个步骤写完了，下一个的「第 15 个」就往后挪，两个步骤会拿到同一批，被拒的活动一轮里被算了好几次失败，直接到了三次上限，再也不问。改成每轮先取 45 个的编号，分给三个步骤各 15 个；失败次数只算在同一个文字和版本上（ai_hash 前面加 `!` 记着），版本一换就重新来。
- 2026-11-19 全站检查的对话（凌晨 1 点）顺手修了 `/go`：日期、分类那两排里给读屏用的隐藏文字跑出了横向滚动的行，手机上整页能往旁边拖 480px；两排加了 `position: relative`。
- 2026-11-19 手机上看图：3:1 裁图按正中裁，演出照片常把人的头切掉。#677 改成偏上（`object-position: 50% 30%`），11:18 UTC 部署后重新截图，人脸都在。
- 2026-11-19 12:05 UTC（#676 上线后第一轮）：一步、问了 3 个，Saliah 重写成「Saliah in Vancouver」（原名）加「电子音乐现场演出，阿拉伯DJ Saliah带来高能量表演」，「知名」没了；「阿拉伯」过了检查，说明来源的标签或说明里有 Arab。另外 2 个 Ticketmaster 的（2Dead Boyz、Natalie MacMaster 的圣诞演出）答案还是没过，13:05、14:05 再试，三次不行就只显示英文。
- 2026-11-19 早上查 SFU 时看到：同一个每周活动每天的中文名不一样，因为每一场单独问 AI（648 个活动只有 309 种文字）。Baby Stay and Play 两周里 9 种译名，Family Stay and Play 有「家庭留宿与玩耍」，Peeling Oranges 三晚两个名字。改成：同一来源、同一文字（text_hash）只问最早那一场，答案和失败次数给所有场次；每小时先 `settle`：场次之间说法不一的取最多的那个，新进来的场次直接照抄；再把同一个英文名的不同译名统一成最常见的（翻译优先于原样保留英文，一样多按字排）。按 13:05 的清单算，第二步会改 144 个名字。Ticketmaster、Steve 写的、来源给的分类不动。
- 2026-11-19 14:05 UTC（#679 上线后第一轮）：没问 AI 就改了 164 个（场次照抄、名字统一），清单 648 个里 647 个有中文，同一个英文名只剩一个中文名（Babytime 72 场都是「婴儿时间」）。介绍还有 122 组不一样，全是温哥华、列治文图书馆的：它们的行要等今天 GitHub 交来才有 text_hash，之后那一轮会统一。同一轮发现 2Dead Boyz 一直不过的原因：AI 照规矩把 50 多个字的英文原名整个留下，超过 40 字的名字上限，连那句介绍一起被拒；Ticketmaster 的名字反正用来源的，改成不算它的长度（#680）。这一场已经试满三次，明天就结束，不为它重写全部。
- 2026-11-25 Steve 发来 Google「what to do this weekend vancouver」的截图：VanDusen 灯节、圣诞市集、Hycroft、原住民手工市集都不在清单上，要多接来源（Eventbrite、Daily Hive、人在温哥华、Vansky、小红书等）。查的结果见「定过的事」。Showpass 公开 API：`/api/public/events/`（每一场一条，带票价、说明；圣诞市集和灯节是每半小时一个时段，两周 613 条里 330 多条是时段）和 `/api/public/discovery/`（在卖的产品一条，市集是整季一条，系列是第一场到最后一场一条）。所以分两个来源：`showpass` 读前者、只要一天以内的、不要时段和溜冰场的场次；`showpass-season` 读后者、只要一天以上的、不要系列。UBC 的学生社团大量用 Showpass（会员卡、瑜伽课），按主办方名字和 UBC、SFU 校园的邮编去掉；VanDusen 和 Bloedel 的「某月门票」按名字去掉。Ticketmaster 的圈子（素里和兰里之间 60 公里）。两周大约多 250 个活动。`show_on_calendar` 不能当「不公开」用：Sockeyes 的球赛和舞会也是关的。
- 2026-11-25 Eventbrite（A）：现在的接口是 `GET /v3/organizations/{id}/events/`（旧的 organizers 那条已经不在文档里了），活动对象里有 `organization_id`。所以按「关注的主办方」读：一场活动问一次它属于谁（`/v3/events/{id}/`），记在 D1 的 `eventbrite_follows`；早上那一轮第 0 步先学最多 10 个新的，然后一步读一个主办方。没钥匙时跳过；每天的检查不把「等钥匙」算成问题。起点活动只有两场 Rickshaw 的（从搜索结果里找到的活动编号），等投稿做好了再加。Eventbrite 的回答是照文档手写的测试数据，钥匙加上后的第一个早上要看状态页核对。
- 2026-11-25 投稿第一版：`/go/submit`（表单，中英文，图在手机上先缩到 1600 像素以内）、`POST /go/api/submit`（存进 D1 的 `submissions`，海报放 KV 60 天，读草稿：Eventbrite 走 API、网页读 JSON-LD、再不行让 AI 读文字；小红书、抖音、Instagram、Facebook、Eventbrite 的网页不去读）、`/go/admin`（站长页：页面带上手机里 changle.ca 的登录 `changle.session`，Worker 经 `ROOMS` 问房间服务器，`master` 才放行；第一次来时记下站长邮箱，给邮件提醒用）。同意的进 events（来源 submitted，海报 `/go/poster/{id}` 当图），关注 Eventbrite 主办方，马上重新发布（早上那一轮进行中就不发，它自己会发）。`/go` 页底加了「知道一个活动清单上没有？投稿给我们」。测试里的房间服务器是替身（`tests/rooms/worker.ts`，照跟一单的做法）。邮件提醒的额度是网站那边的事，先没改。
- 2026-11-25 晚：投稿上线（#788），changle.ca/go/submit、/go/admin 都是 200，空投稿答 `empty`，没登录的后台接口答 `signin`。用一个 Eventbrite 链接（Rickshaw 的起点活动）试投了一条（联系方式写着「Claude 测试」），草稿没读出来；Eventbrite 的钥匙那时是不是在 Worker 里看不出来，所以 #790 让 `/go/api/status` 说每把钥匙有没有设（只说有没有），并加了 `keep_vars`：钥匙要是在后台按「文本」加的，下次合并部署会把它冲掉。
- 2026-11-25 学校（Steve 22:24 要的）：查了 UBC Thunderbirds（gothunderbirds.ca，SIDEARM）和 SFU Red Leafs（athletics.sfu.ca），iCal 一份是整个赛季 218、298 场，ical.js 读完要 16 到 18 毫秒，超过一步的 10 毫秒，所以先只留窗口里的场次再读（约 2.5 毫秒）。两周里 UBC 16 场在大温哥华（War Memorial、Thunderbird 体育中心、Langley Events Centre），SFU 3 场（West Gym）。Capilano 表演中心是 TERMINALFOUR 的日历，列表从今天起一页 10 个，没有年份，按列表起点推。Langara（Drupal）的 Studio 58 一出戏一张卡（首演到末场）；讲座一张卡三个日期，算三场，但卡上没地点（在温哥华图书馆），不收。Douglas（Drupal）一页 8 个，两周里只有画廊的展（到 1 月 6 日）。VCC（WordPress）的 Community Event 列表 8 个，近两周 3 个（首饰快闪店 12 月 8 到 10 日、圣诞集市 12 月 10 日），还有一页是去年的（结束日比开始日早），不收。BCIT 的 The Events Calendar 接口能用，但 266 个说明会，Special Event、Open BCIT 这些往后四个月只有 3 个；KPU 的列表几乎全是学生服务。
- 2026-11-26 早上那一轮（#795 后第一次）：63 步、3 次触发，13:41 UTC 发布 796 个（25 日 639）。Showpass 32 页 142 个、季节 6 页 19 个，都是 200、没有 403；学校：UBC 雷鸟队 16、SFU 3、Capilano 4、Langara 1、Douglas 1、VCC 1（3 页），都没出错。温哥华、列治文图书馆照例 403，等 GitHub 交来。Eventbrite 跳过：钥匙不在（`keys.EVENTBRITE_TOKEN` 是 false，Steve 25 日晚上加的多半是「文本」类型，被 #788 的部署冲掉了；#790 之后不会了），已请他按 Secret 再加。**发现 AI 从 11 月 20 日起一个中文也没写**：Cloudflare 那天下架了 `qwen3-30b-a3b-fp8`（410，错误 5028），每小时的补写全失败，没人知道；清单 796 个里 308 个没有中文（Showpass 的 161 个全没有）。换成 Gemma 4 26B A4B（Cloudflare 推荐的小模型之一，每百万 token 输入 0.10、输出 0.30 美元，和原来差不多；另一个 Qwen 3.8 27B 输入 0.45、输出 3.20，免费额度只够几百个活动），问不到才问 Qwen 3.8。每天的检查加了一条：AI 一整天试了却一个也没写成，就开 issue。
- 2026-11-26 15:05 UTC（#823 后第一次补写）：Gemma 4 答了，但三次都是空的（`no usable answer: `），45 个活动各记了一次失败。多半是它先「想」、把 3000 个 token 用完了还没开始答。#824：每个模型都传 `chat_template_kwargs: { enable_thinking: false }`（Qwen 再加 /no_think）；空答案当作没答到，换下一个模型，不记在活动头上；都空的话，错误里带上最后一个答了什么（前 400 字），好查原因；`answerText` 也认 OpenAI 的分段内容和 `choices[0].text`。
- 2026-11-26 16:05 UTC：Gemma 4 这回答了，19 步写了 258 个里的 248 个，没轮到 Qwen 3.8；清单 796 个里 785 个有中文。抽查：大多像样（《胡桃夹子》《第十二夜》、「珠宝节日快闪店」），但有繁体字（「對陣」）、把 UBC 女子冰球写成「曲棍球」、把大学和青少年冰球写成「职业冰球比赛」（提示词里的例子就是「职业冰球比赛」）。v4 修这三样，全部重写一遍（约 54 次请求，免费额度内）。
- 2026-11-26 v4 重写完了：17:05 写了 450 个里的 426 个，18:05 130 个里的 111 个，没有报错（额度够），全是 Gemma 答的。清单 796 个里 780 个有中文，繁体字 0、冰球写成曲棍球 0。剩 16 个没中文：新答案没通过检查，旧的按规矩先拿掉了，下一小时再问（每个最多三次）。其中一部分是我加的「职业」规则太宽：「职业」也是 career 的意思（VPL 的 Ask a Career Counsellor 写成「职业顾问」被拒了），青少年冰球（Richmond Sockeyes、Spruce Kings）模型照样写「职业」也被拒。改成：「职业」后面跟着球类、比赛、联赛、运动员这类词，来源又没提职业联赛，就把「职业」两个字删掉；Hockey 被写成曲棍球的直接改成冰球（长曲棍球不动）。不再因为这两样拒掉整个答案。另外：Showpass 上 TWU 主场卖票的 UBC 比赛（「TWU vs. UBC (Women's Hockey)」等）和 UBC 雷鸟队来源的同一场重复，等 A4 去重。
- 2026-11-26 19:05 UTC：只问了 5 个（写成 4 个），剩 11 个还是没中文：它们的三次机会在 17:05 那一轮里就用完了（一轮补写里同一个活动失败后会在下一小步再被问），用的还是没改的检查。迁移 0008 把被拒过的活动的次数清零（只动次数），下一小时用新检查再问。顺手：Showpass 上「Richmond Sockeyes Season Packages」这种球队季票、flex pack 不算活动。
- 2026-11-26 20:05 UTC：问了 10 个，写成 3 个（Ask a Career Counsellor 有了：「咨询职业顾问」），796 个里 788 个有中文。剩下 8 个（两场 UBC 女排、Spruce Kings、Richmond Sockeyes v. Ridge Meadows、K-1 踢拳、Father Funk、LIGHTNING TEMPLE WIZARDS、Don't Tell）多半是名字太长：保留英文的队名、艺人名本身就长，「Coquitlam Express 对阵 Prince George Spruce Kings」45 个字符，过了 40 的上限。改成整个名字不超过 70、其中汉字不超过 24（提示词要求 20 个字以内）。拒掉的原因以后写进日志的 note（「3 not usable (long name 2, praise 1)」），不用再猜。迁移 0009 再清零一次次数。
- 2026-11-26 21:05 UTC（#833 后）：问了剩下的 7 个，7 个都写成了（都是名字长的），796 个全有中文。今天 AI 的事到此为止：Gemma 4 每小时补写，被拒的原因写在日志的 note 里；每天的检查管着「一整天一个也没写成」。
- 2026-11-28 Steve 22:56 问「eventbrite的怎么弄，meetup能不能加，还有什么平台我可以加的」。Eventbrite：`/go/api/status` 的 `keys.EVENTBRITE_TOKEN` 还是 false，钥匙不在 Worker 里（25 日晚上加的多半是「文本」类型，被部署冲掉了），请他按 README 的四步、类型选 Secret 再加一次。Meetup：每个群组有一份公开 iCal（`/events/ical/`），一份最多 10 场，没有 LOCATION；时间按 2026 年 3 月以前的太平洋时区规则写（它的 VTIMEZONE 11 月起是 PST），12 月晚上 6 点的活动写成 17:00，所以把时区改名，让 ical.js 用文件自带的 VTIMEZONE，读出来是对的时刻（Spanglishers「6pm sharp」读成 18:00-07:00）。用 7 个群组 28 日的日历试：留下 39 场，线上的（Board Game Arena、virtual）去掉，场馆认对的有 Library Square Pub、Metrotown Food Court、Anvil Centre、Numbers Cabaret、Craving for a Game（素里，从描述第一行认的）。顺手修了一个老问题：按「关注」读的来源（Eventbrite、Meetup）一步失败，整个来源当天就停了，后面的主办方、群组都不读；现在只记下这一个，接着读下一个。早上那一轮多 11 步：28 日那轮 64 步用了 3 次触发（每次最多 30 步，一早 6 次），加上是 75 步，还是 3 次；每步约 2 秒，对 Meetup 一秒不到一次。图书馆：我跟 Steve 说过北温、西温、高贵林、菲沙河谷的图书馆「跟温哥华图书馆是同一个系统」，查了不是：它们在 BiblioCommons 上的活动是 0（西温 404），要各接各的，今晚没做。
- 2026-11-29 00:12 Steve 把 Eventbrite 的钥匙加好了（他先发了一张带 token 明文的截图，已请他新建一把、删掉旧的；状态页 `keys.EVENTBRITE_TOKEN` true）。起点只有 Rickshaw、The Invisible Orange 两个主办方，读到的会很少，所以从搜索结果里的活动地址（不读 Eventbrite 的网页）又加了 8 个：华埠团结（Chinatown Together，麻将下午、手作工作坊，中英文）、温哥华华埠基金会（讲故事中心的放映和活动）、中山古典园林、Blind Tiger Comedy、see lai comedy（每月一次的亚裔脱口秀）、Jokes Please!（每周五 Cambrian Hall）、Jokers Canada（大温各地的喜剧夜）、Underground Comedy Club（每周五市中心）。一早学 10 个，正好学完；一步读一个主办方，早上那一轮多 10 步，3 次触发还够。没找到 Comedy After Dark（每周几十场）的活动编号，以后从投稿加。
- 2026-11-29 00:16 Steve：「看看github 或者网上有没有已经类似的开源内容，借鉴一下他们的思路对这个程序进行深度优化」。查了：Calagator（波特兰的社区活动日历，导入 iCal、Meetup）、City Bureau 的 City Scrapers（每天跑爬虫、统一格式、记下取消和改期）、The Events Calendar 的 Event Aggregator（同一来源靠 UID 不重复，不同来源之间的重复它认不出）、Splink 和 event-matcher（记录链接：先「分块」只比可能相同的，再按名字、时间、地点加权）、一个 ICS 合并去重工具（合并后保留每个来源）。用今天发布的 801 个试：名字一样的「Babytime」「Family Storytime」在不同城市的图书馆同一时间都有，只比名字会错并；加上同一地区、同一场馆、90 分钟以内，找出 7 对真重复、0 个错的：Olivia Rodrigo（Ticketmaster 和 Showpass，两天）、UBC 对 TWU 的女子冰球和篮球（雷鸟队和 Showpass）、UBC 男子冰球（雷鸟队和 Ticketmaster）、Mac Barnett 的线上讲座（温哥华和列治文图书馆合办）、Incite（图书馆和 Showpass）。做法见 CONTRACTS（`src/merge.ts`）：保留主办方自己的那条，缺的图、中文、价格从另一条补，另一条的链接写成「也在 Showpass」。CPU：先比场馆再比名字，801 个 1.7 毫秒；发布时不再读回昨天的整份清单（那一下就 1.7 毫秒），所以发布这一步总的 CPU 没变多。`/go/api/status` 的 `merged` 列出每次合并和原因，第一个早上要看一遍有没有错并。
- 2026-11-29 00:38 Steve 问页面在图像和视觉上有没有改的建议。看了手机和电脑上的 /go：第一屏几乎全是日期和三排筛选，第一个活动只露一半；801 个活动里 313 个用同一批图书馆横幅（一张 114 次）；一天 98 个排一长串；标题都有下划线；「322 Water St」这类地点写两遍；电脑上只用中间一窄条。提了五条，建议先做前三条，Steve 00:41 说「按你的想法做」。做了：①三个筛选并成一排菜单（`<details name="filter">`，选中的亮成琥珀色并写出选了什么，点别处收起；不用脚本也能用）；手机上日期条滑动时停在顶上。②三个以上不同活动共用的图不显示（剧目每场用同一张海报的照样显示），那些卡片变短。③当天的活动按上午、下午、晚上、全天、时间待定分段，带数量；12 个以上的日子最上面横排最多 5 个「看点」（有自己的图；站长标的精选，再是非图书馆的，再是演出、节庆、夜生活、吃喝、艺术）。顺手：标题去掉下划线（整张卡本来就能点），地点就是街道时只写一次并当地图链接。没做：第 4 条的「免费」标签和分类色点（分类没有自己的颜色 token），第 5 条电脑上两列。截图先发给 Steve 看再合并。
- 2026-11-29 00:51 Steve 看了截图说「可以，接着做4，5」：#932 合并。接着做了第 4 条：「免费」做成单独的小标签（`--color-success` 薄荷绿，字用夜色，照 DESIGN.md），放在一行事实的最前面；左栏开始时间加大加粗，结束时间小一号。分类色点没做：分类没有自己的颜色 token，要网站那边先加（见「交给别的对话」）。「开很久的写全天」也没做：09:00 至 19:00 比「全天」有用。第 5 条：720 宽以上照 DESIGN.md 分两栏，左边一栏是日期和全部筛选（不用点开，一直显示，滑动时停在视野里），右边是列表；1200 以上活动卡两个一排（带底色和圆角，同一排一样高）。手机上照旧（`.side` 在手机上 `display: contents`，日期条还是吸顶）。
- 2026-11-29 01:01 Steve 发来温哥华市政府的新闻截图（Astra Lumina Night Walk，10 月 22 日起在 Stanley Park 小火车旧址），问加了没有，没有就学一下这个接口。查了：清单上有，是 Showpass 的季节条目「Astra Lumina at Stanley Park」（showpass-season:1579718，到 12 月 31 日），但它从前一天就开始了，按规矩收在每天列表最下面「这几天一直在办」的折叠里，所以看不见。改了：「看点」下面加一排「这几周一直在办」，放已经办了一周以上、还在办的（节庆在前，再是演出、艺术；快结束的在前；图书馆的、季票、课程不放；最多 8 个），各写「至 12/31」。主办方是 Fever 和 Moment Factory，票在 Fever 卖；Fever 的数据接口见「还剩什么」，要 Steve 发邮件申请。温哥华市政府的网站照旧挡程序（403），它的新闻也不是活动日历，不接。
- 2026-11-29 01:13 Steve：「再找找看看还有没有什么渠道是可以用的」。用一个小脚本问了 70 个大温网站（场馆、剧院、博物馆、各市政府、旅游局、社区机构）的 robots.txt、The Events Calendar 的 REST 接口、`?ical=1`、CivicPlus 的日历 RSS 和活动页上的 JSON-LD。接了：Roundhouse（两周 12 个）、The Dance Centre（API 29 个，但 26 个没写地点，是整个舞蹈圈的日历：Dance Victoria、Ballet BC 在别处演，不能当成在舞蹈中心，只收写了地点的 3 个）、Evergreen 文化中心（22 个，没写地点的就在它楼里，「Studio D」这种是它的房间）、高贵林市政府日历（CivicPlus 的 iCal，「City Calendar」分类，两周 5 个：圣诞灯台、Cram the Cruiser、长者剧社演出）。两个时间上的坑：The Events Calendar 的 `utc_start_date` 用的是 2026 年 3 月以前的规则（10:00 写成 18:00 UTC），所以用它的本地时间 `start_date`；CivicPlus 把时间写在「America/Los_Angeles」里，那是市政府填的本地时间（加州冬天还是 -8，照它算会晚一小时），改成按温哥华时间读。早上那一轮多 4 步（35 步，3 次触发还够）。
- 2026-11-29 13:55 早上那一轮的自查（我定的提醒）：3 次触发 86 步，13:42 发布 839 个（28 日 804）。Meetup 第一次读：11 步、53 个、新的 38 个、没出错；抽查 6 个，时间、地点和 Meetup 自己页面上的一样（Meetup 的日历按旧规则写时间，照它自己的 VTIMEZONE 读才对，见 `src/parsers/meetup.ts`）；Shindigs 周一那场也叫「Thursday Night Board Games」，是他们自己起的名字。新接的 4 个：Roundhouse 12、Dance Centre 3、Evergreen 21、高贵林 5。去重并了 6 对，都对（Olivia Rodrigo 两天、Mac Barnett、Dance Centre 和 Showpass 的同一场、UBC 篮球、Incite）。Eventbrite：钥匙能用（10 场起点活动学到 9 个主办方），但 9 个主办方的活动单全是 HTTP 403。查了 Eventbrite 开发者论坛：`/v3/organizations/{id}/events/` 只给主办方自己的成员，别人的活动要按场地读。改成按场地读：0011 给 `eventbrite_follows` 加 `venue_id`，学过的 10 场明早再问一次在哪；一步读一个场地的公开活动。顺手：一步被拒时，错误里除了 HTTP 状态再记下网站回的话的开头（160 个字，钥匙、token 去掉），今天要是有这个，一眼就看得出是 NOT_AUTHORIZED。想打开 Eventbrite 的 API 参考页核对参数，那一下要 Steve 批准，没人回，就只用了搜索（参数照 Eventbrite 的文档摘录：`status=live`、`only_public=true`、`order_by=start_asc`）。
- 2026-11-30 14:51 早上那一轮的自查（我定的提醒）：3 次触发 86 步，13:42 发布 847 个（29 日早上 839，下午图书馆接力到了以后 853）。Eventbrite 第一次按场地读：第 0 步问到了 10 场起点活动的场地，10 个场地都没有 403，可每个都是 HTTP 400：`page_size - Unknown parameter`（错误里带着 Eventbrite 原话，一眼就看出来，#953 的这一手有用）。去掉 `page_size`（明早起），别的参数它都认。Eventbrite 今天还是 0 个，没法抽查。Meetup 53 个、新的 8 个；Showpass 146、Ticketmaster 72、新的场馆都照常。温哥华和列治文图书馆早上是 403：GitHub 的接力这几天都晚 8 到 9 个小时（见「还剩什么」），下午到了会再发布，不是新坏的。
- 2026-12-01 00:01 Steve 问 Shipyards Christmas Market（北温 The Shipyards，11 月 27 日到 12 月 24 日，每天 11 点开，免费）为什么不在清单上。清单上只有 Meetup 一个群组 12 月 12 日约去逛的活动。原因：它免费、不卖票，不在 Showpass、Ticketmaster、Eventbrite 上；列它的是主办方自己的网站（一页介绍，没有活动数据）、北岸旅游局（见上，没有日期）、Destination Vancouver（Next.js 网页现场加载，robots.txt 不让读 `/api/`，一页 1.6 MB，Worker 读不动）和 Global News 的社区日历。给 Steve 两个办法：这一个走投稿；或者北岸旅游局的活动每天让 AI 读成草稿等他同意。
- 2026-12-01 00:10 Steve：「2，不用我同意，你直接放进去就行，再看看还有什么类似的 channel 可以这样操作的」。做了 AI 读文字的来源，北岸旅游局第一个：WordPress 接口给 240 天内改过的帖子（69 篇），文字里有日期的 32 篇问 AI（一次 6 篇、一步 18 篇，第二步读剩下的），37 篇文字里没日期的不问（EventON 把日期存在接口不给的地方；它的日历自己用的数据请求要网页上的会话码，不用）。每篇读一次，改过才再读（0012 `ai_reads`）。防错：见「定过的事」。文字没写年份时 AI 可能把 11 月 27 日读成明年的，往回挪一年（开始在 60 天内）。早上那一轮多 2 步。
- 2026-12-02 19:40 查早上那一轮：Eventbrite 按场地读通了（12 月 1 日起，3 个：中山公园的华埠圣诞市集两天、华埠讲故事中心的读剧会），北岸旅游局 13 个（Shipyards Christmas Market 在了）。可 12 月 2 日早上 Eventbrite 和 Ticketmaster 一步都没读：早上只有 06:00、06:20、06:40 三次触发（一次最多 30 步，Cloudflare 一次请求最多 32 次调用），06:40 那次不管读没读完都发布；这天要的步数过了 90（Showpass 35、温哥华图书馆 12、Meetup 11），排在最后的两个就没轮到（页面上留着它们前一天的）。改成 07:00、07:20、07:40 也接着读，07:40 那次才不管读没读完都发布（180 步）；读完就发布，平常还是 06:40 左右。图书馆下午交来的页，08:00 以后才自己重新发布。
- 2026-12-02 19:31 Steve 又发来「2，不用我同意，你直接放进去就行，再看看还有什么类似的 channel 可以这样操作的」（12 月 1 日那句的重发），接着「继续深度优化，我要这是你见过最惊艳的，超过市面上所有的类似的软件」。北岸旅游局 12 月 1 日已经上了（#1054，今天 13 个，Shipyards 圣诞市集在）。12 月 1 日那次还查到新西敏、兰里、列治文三个旅游局和 Lonsdale Quay，改到一半没提交（在工作区里）。今天接着做：又问了约 110 个大温网站（旅游局、商圈、博物馆、景点、剧院、音乐、社区、商场、各市）的 WordPress 接口和 robots.txt（结果见「还剩什么」的加新来源），加了卡皮拉诺吊桥公园（Canyon Lights 灯展，哪个票务平台都没有）和温哥华歌剧院。AI 读文字顺手改了三处：正文开头的 CSS 不算文字（歌剧院的帖子以样式开头）；「On now until January 10」这种只写结束日的，算从读到那天开始（READ_VERSION r2，已读过的帖子都重读一次）；景点自己的帖子没写地点的，就在景点（`home`）。旅游局的「地方不在本区就改回本区」只给旅游局用（`ownArea`）。合并时 AI 读的来源都排最后（`READ_BY_AI_IDS`）。Lonsdale Quay 先不接：它的主机连问几次就回 502。
- 2026-12-02 20:10 深度优化第一项：搜索。页面顶上一个搜索框（普通表单，`?q=`，没有脚本也能用，链接能分享），搜两周里所有天：名字（英文和中文）、介绍、场地、地址、分类、地区、来源、「免费」，每个词都要有；中英常用词互通（圣诞↔christmas、爵士↔jazz、亲子↔family…，`src/search.ts` 的 SAME），中文整词拆开找（圣诞市集＝圣诞＋市集）。结果按天分组，已经结束的不列，最多 150 个；没搜到给 8 个常搜的词。筛选在搜索里照样用。拿 12 月 2 日的真清单试：「圣诞市集」19 个。
- 2026-12-02 20:40 深度优化第二项：天气。日期条每一天下面一个天气图标（lucide 线稿，晴、多云、阴、雾、小雨、雨、雪、雷雨八种）和最高温度，当天的标题旁边用字写（「有雨 4–8°」，可能下雨的写降雨几成）；读屏的人听到的是字。数据来自 Open-Meteo（免费、不要钥匙，CC BY 4.0，页脚写了出处），每小时 :05 那次问一遍，存在 KV 两天，问不到就用上次的，什么都没有就不显示。温哥华冬天多雨，看两周的天气挑哪天出门，这是别的活动网站没有的。
- 2026-12-02 21:20 深度优化第三项：想去。每个活动时间下面一颗心，点一下存到手机上（localStorage，不要账号）；顶栏出现「想去 N」，点开是一张从下面升起的单子（日期、时间、名字、场地，点名字去主办方的页面，× 拿掉）；按手机的返回键、Esc、点外面都能关；过了最后一天的自动去掉；「复制清单，发给朋友」把整张单子变成文字，直接贴进微信群。没有脚本时心和按钮都不显示。用真浏览器试过：存两个、打开、返回键关、刷新还在、拿掉一个、Esc 关，没有报错。
- 2026-12-02 21:50 深度优化第四项：重复的活动再少一些。扫了 12 月 2 日的清单：同一个来源把一个活动列了两遍（UBC 的歌剧两天各两条，因为两个系都登了；Wesbrook 圣诞市集、UBC 交响乐、Meetup 西英语言交换各两条），还有 AI 读出来只有日期的和 Showpass 带时间的同一场（BCMFF World Tour）。合并规则加了两条：同一来源、时间一模一样、同一个地方、一个名字的词全在另一个里，多出来的只是 presents 这种词，就算一个（「(Ages 8-15)」「第二场」不算）；AI 读的只有日期的，和别的来源同一天、同一个地方、名字差不多的有时间的那条，算一个，留有时间的。双打（女篮、男篮同一时间）不会因为 Showpass 的一条把两场并成一个。在 12 月 2 日的真清单上多并了 8 对，都对；合并的时间 2.1 → 2.3 毫秒。
- 2026-12-02 22:20 深度优化第五项：同名的合成一张卡。图书馆的「Family Storytime」12 月 5 日在十个分馆各一条，占了当天清单的五分之一。现在一天里名字一样的（不管大小写、标点）合成一张：写第一场的时间和「共 N 场」，名字、介绍，下面每场一行：时间、分馆（点了去那一场的页面）、心（存「想去」时用卡片的名字）。上午、下午这些段落的数字还是按场数算。搜索结果也一样合。12 月 5 日：8 张合并卡，29 场。
- 2026-12-02 22:50 深度优化第六项：本周末。日期条第一个是「本周末 12/4–6」（琥珀色边），点开把这个周末一起看：周五只算晚上（17 点以后或全天），周六、周日全天；看点、「这几周一直在办」照样有，每天一段，段名旁边是那天的天气；筛选照样用、数字照样对；点某一天就回到那一天。周六打开是周六周日，周日打开只有周日。12 月 2 日的真清单：本周末 184 个（周五晚上 43、周六 88、周日 53）。
- 2026-12-02 23:00 这一轮收尾：7 个合并都已上线（#1059 早上多三次触发、#1064 五个新来源、#1068 搜索、#1073 天气、#1077 想去、#1081 重复合并、#1083 同名合卡、#1085 本周末），加上状态页写出天气是几点拿到的。12 月 3 日早上第一次跑新来源和 07:xx 的触发，我定了 07:55 的自查。
- 2026-12-03 00:30 深度优化第七项：分享一个活动。每张卡的心旁边多一个分享键：手机有分享面板就用它（发给微信、短信、WhatsApp 都行）；微信里打开的页面没有分享面板，就把「名字、哪天几点、在哪、链接」复制下来，底下提示「已复制，去微信粘贴」。链接是这个活动自己的一页 changle.ca/go/e/<短码>（短码由活动的 id 算出来，每天都一样）：那页有这张卡（同名的几场还是一张卡）、那天的天气、一个大按钮去主办方的页面、「加到手机日历」（.ics，iPhone 点了直接加）、「分享给朋友」、以后几天也有的场次、那天的全部活动；分享出去在 iMessage、WhatsApp 里有标题、一句话和图（Open Graph），还是 noindex（等 Steve 说宣传再让搜索引擎收）。活动过期或者主办方改了：页面说清楚，给一个回清单的按钮。「想去」面板多了「全部加到手机日历」，存的活动一次加进日历；中文页给的日历是中文名，英文原名写在说明里。语言脚本以前一换语言就回 /go/，现在留在活动页。没做配图：没有图的卡本来就是纯文字，硬配一张分类图只多占一屏，不多说什么。
- 2026-12-03 00:50 深度优化第八项：破图和翻页。活动的图来自各个网站，有的过期了、有的不让别的网站用，以前会显示一个破图标；现在页面一开始就在听，哪张图读不出来就拿掉（卡片只剩字；「看点」那排里没图的那张拿掉，一张都不剩就整排拿掉）。在浏览器里试过：一半的图故意读不出来，页面上一个破图都没有。换日期、筛选、搜索时，新页面淡入（浏览器自己的 view transition，200 毫秒，iPhone 的 Safari 18.2 以上和 Chrome 有），手机设了减少动态就不淡入。
- 2026-12-03 04:15 12 月 1 日那次自查（定时提醒晚到了）：Eventbrite 12 月 1 日按场地读成功（状态页 lastOkRun 12-01，没有错误，#1022 去掉 page_size 之后就好了），清单上有 3 个：唐人街节日市集 12/12、12/13（中山公园，10:00–16:00）和《罗密欧与朱丽叶》公开朗读 12/11（唐人街故事馆，19:00–21:00），对过 Eventbrite 自己的页面，日期、时间、地点都对（它页面里的结构化时间还按 -08:00 写，比实际早一小时，我们按 B.C. 现在的 -07:00 读，是对的）。12 月 2 日那轮 90 步就停了，没轮到 Eventbrite 和 Ticketmaster，清单上还是 12 月 1 日读到的；#1059 加了 07:xx 的触发，12 月 3 日早上起够用。发布数：11/30 847、12/1 849、12/2 858。
- 2026-12-03 05:40 Steve 12 月 2 日 21:22 回「都要」：地图和每周精选图都做。地图第一步：知道每个地方在哪。有的来源自己给经纬度（Ticketmaster、Showpass、Eventbrite、图书馆等），照用；别的每小时 :05 那次查一点（最多 2 步、每步 8 个地方，最常用的先查）：有门牌号的问 BC 省政府的地址查询（BC Address Geocoder，免费公开数据，只认到门牌或街区、可信度 80 以上），没有门牌的按名字问 OpenStreetMap 的 Nominatim（每秒最多一次，带我们的名字），查到的点要在大温和菲沙河谷里、而且在这个地方原来所属的地区里（防止「Room 1700」被认到 Abbotsford）。查到的记在 D1 的 venues 上（geo_by、geo_at），查不到的 30 天后再查。发布的每个活动带上 lat/lon；状态页多了 places（用到几个地方、查到几个、查不到几个）。拿 12 月 3 日的清单在本地真查了一遍：174 个地方查到 160 个（门牌 131、名字 29），查不到的多是「Vancouver」「Richmond」这种只写了城市的、「SCC 9000」这种教室，和 Numbers Cabaret 这种 OSM 上没有的。上线后每小时补 16 个，大概 10 小时补完（来源自己给坐标的不用补）。
- 2026-12-03 07:10 地图（深度优化第九项）。清单页底部正中一个琥珀色的「看地图」按钮，点了就是同一天（或本周末、搜索结果、筛选）的地图；地图页同一个位置是「看清单」。地图用 Leaflet（开源，直接放在我们自己的 Worker 里发，不靠别的网站）和 OpenStreetMap 的底图，每块底图调成夜色（深靛蓝，和网站一个颜色）。每个地方一个琥珀色圆点写着几个活动，挤在一起的合成一个圈写总数，点圈放大；点圆点从地图底部弹出一张卡：地方名、地址、每个活动（时间、名字、免费）链到活动自己的页，「在地图应用里打开」去导航；手机返回键、点地图、× 都能关。右上角「我在哪」：浏览器先问能不能用位置，同意后画一个绿点，卡片上写「离你 1.0 公里」；人不在大温就不挪地图。一开始只框住大部分活动所在的那一片（不会因为 Chilliwack 一场球赛把地图缩到美国）。拿 12 月 3 日的真实数据在浏览器里试过：本周末 197 个活动在 92 个地方，17 个没写地点（地图下面写出来）。没开 JavaScript 时地图下面按地点列出来。坐标要等每小时那次慢慢补（合并 #1123 之后大概 10 小时补完），补齐之前地图上会少一些点。
- 2026-12-03 08:40 每周精选图（深度优化第十项）：changle.ca/go/weekly（本周末清单的页脚也有入口「把本周末的精选做成图，发微信群、小红书」）。自动从本周末（周五晚上、周六、周日，加上整个周末都在办的灯光节、市集）挑 8 个：Steve 标的推荐排最前，然后看有没有自己的图、类别（节日庆典最高、社交聚会最低）、灯光市集这类季节大活动、Showpass 卖整季票的（VanDusen 灯光节、温哥华圣诞市集、Noel Surrey）、中文活动、免费、周六周日优先；讲座、图书馆的课、时间待定的往后；同一类最多 2 个（节日庆典 3 个）、温哥华最多 3 个其他地区 2 个、同一个场馆 1 个、整个周末都在办的最多 3 个；季票、套票、「到二月」的系列演出不算。页面在手机上直接画图（1080×1440，3:4，小红书的比例，网站的夜色和琥珀色）：封面（大标题、日期、周六周日天气、排名最高的 4 个带图的）、每页 4 个的清单页、最后一张二维码（扫了到 changle.ca/go/?day=weekend；发微信用，小红书可能限流二维码，这张可以不发）。长按图片存到相册，或者点「全部存到相册」。下面列着候选，勾掉、勾上，图和配文跟着变；配文带话题标签，有复制按钮。活动的图经我们的 Worker 转一下（/go/img/<短码>，只转清单上活动自己的图，不转 SVG），不然浏览器不让把画好的图存下来。拿 12 月 3 日的数据在浏览器里画过：本周末 215 个活动，封面是 Noel Surrey 灯光节、VanDusen 灯光节、温哥华圣诞市集、Steamworks 圣诞早午餐。
- 2026-12-03 09:20 Steve 22:29：「继续完成未完成的，另外对整个游戏继续进行深度的优化……大胆一点」。先补两件没做完的：①英文页的一句话介绍：一直是空的（849 个活动 0 个有），AI 写中文名和中文介绍时顺便写一句英文的（同样的规矩：只用来源给的信息、不夸、不加国籍），提示词升到 v5，接下来几个小时每小时重写一批（老的中文先留着，新的写好再换）。②图书馆接力：GitHub 的定时任务天天晚 8 到 10 小时，早上 6 点那一轮的温哥华、列治文图书馆一直是前一天的；现在接力多一个 18:00 的定时（实际多半半夜到凌晨才跑），不管几点跑都交下一轮要用的页面（凌晨交当天的，晚上交明天的），Worker 收明天的页面先存着给明天早上用。
- 2026-12-03 10:10 ③记住上次的筛选（还剩什么里最后一项）：用过分类、地区、价格就记在手机上；下次打开没筛选的页面，菜单下面出现一个「上次的筛选：亲子家庭 · 列治文」，点一下就用上，× 就忘掉；从有筛选的页面点「清除筛选」过来就自动忘掉，不会马上又冒出来。④想去清单可以发链接了：想去面板多了「发清单链接给朋友」（手机分享面板，微信里复制链接），复制的文字最后也带这个链接；链接打开是 changle.ca/go/s/…：按天列出清单里的活动，每个都能点心加到自己的想去，「全部加到手机日历」，还能再转发；在 iMessage、WhatsApp 里有标题、图和前几个活动名。
- 2026-12-03 00:10 求职就业（Steve 12 月 2 日晚要的）：①第 9 个分类 `career`「求职就业 / Jobs & Careers」：招聘会、现场招聘、简历和面试辅导、求职讲座、职业规划、就业服务说明会。大多数来源不单独标这类，AI 以前都填「没有分类」，所以按名字（简历诊所、招聘会、模拟面试、找工作、WorkBC、Meet the Employer、学历认证、招聘 求职 简历 面试 就业……；「Interview with the author」这种不算）或来源的标签（温哥华图书馆「Career & Employment」、列治文图书馆「Business & Employment」、ISSofBC「Find Work」）在发布时定，盖过 AI 选的，专为孩子的除外（`src/career.ts`）。AI 的提示也加了这一类，还让它在介绍里写出只限谁参加（比如只限永久居民、只限登记的客户）。每周精选图不选这一类。②新来源：MOSAIC、ISSofBC（卑诗移民服务协会）、中侨互助会 SUCCESS 自己的日历（都是 The Events Calendar）：只收线下的（不要网络研讨会、线上课、没地点的、凌晨的），每个都标「新移民」。两周里 MOSAIC 18 个里 7 个是线下的，ISSofBC 61 个里 5 个，SUCCESS 11 个里 1 个。③Eventbrite 多关注 6 个场地：Career Fair Canada（Pan Pacific 的招聘会、新移民博览会，12 月 9 日就有）、WorkBC 温哥华 Midtown（在 VPL Mount Pleasant 的「Ask a Career Counsellor」）、WorkBC 温哥华 City Centre（现场招聘）、WorkBC 南素里（Semiahmoo 图书馆的简历诊所）、Options（素里的求职、简历、模拟面试工作坊，每周几场）、Unify（素里 Fleetwood 图书馆）；明早学到场地。Eventbrite 上给雇主、参展商、赞助商买的票不收。现在清单上已有 4 个算这一类（图书馆的简历诊所、WorkBC 驻点、就业说明会、学历认证讲座），明早起会多。
- 2026-12-03 01:05 装到手机桌面（PWA，「还剩什么」里深度优化的①）：每页带 manifest（`/go/manifest.webmanifest`，按页面的语言打开）和图标（照网站「席」那颗棋子的样子，琥珀色底上一个「玩」字，`assets/app`，`npm run icons` 重做），注册只管 `/go/` 的 service worker（`/go/sw.js`；网站自己的不管 /go）。打开过的页面（清单、单个活动、想去清单的链接页、每周精选）都存在手机上，最多 40 页；没网时给存下的那一页，没有就给上次的清单，再没有就是「没有网络」页（「想去」还在）。没网打开时提示「这是上次打开时存下的」。页脚多了「装到手机桌面，像 App 一样打开」：安卓和电脑 Chrome 弹它自己的安装框，iPhone 的 Safari 提示点分享再点「添加到主屏幕」，微信里和已经装了的不显示。在无头 Chromium 里试过：装上、存页、断网后看存下的、没存过的给上次清单。
