# 玩什么 · What's On

Greater Vancouver's events for the next 14 days, gathered every morning at 06:00 for
changle.ca/go: what's on, where, when, how much, with a line in Chinese saying what it is. Its own
Cloudflare Worker, like 随便 (`tools/suibian`). The plan is `docs/whats-on-v2.md`; how the code
works is [CONTRACTS.md](CONTRACTS.md).

Where it is: the foundation (gate A's tasks A1, A2, A5). Each morning's run reads Luma's
Vancouver calendar, the Vancouver and Richmond public libraries' own RSS feeds of their events (handed over by a GitHub job, see Live), Burnaby's library's own feed, UBC's calendar (only what
anyone can walk into: open to all or the community, in person on the Vancouver campus), SFU's
calendar (LiveWhale's JSON, `src/parsers/livewhale.ts`; the same rule: SFU's audience "Public", in
person, not a defence, info session or student service, except an art student's thesis show),
Showpass (its public API, `src/parsers/showpass.ts`: every date as "showpass", what runs longer than
a day, like the Christmas Market's season, as "showpass-season"; no student club's, nothing on a
campus, no membership or pass), Eventbrite (some 80 organizers followed, each one's own list, with Steve's token), Meetup
(since 28 November: the groups followed, each one's own public calendar, `src/parsers/meetup.ts`), three
venues' own calendars and the City of Coquitlam's (since 29 November: `src/parsers/tribe.ts`, The
Events Calendar's REST API, for Roundhouse, The Dance Centre and Evergreen; `src/parsers/civicplus.ts`),
three newcomers' organizations' calendars on the same plugin (since 3 December: MOSAIC, ISSofBC and
S.U.C.C.E.S.S., only what's in person; their job workshops are 求职就业, `src/career.ts`), Harbour Event
& Convention Centre's calendar page and the PNE's iCal export (since 3 December, for 演唱会 and 电音夜店,
`src/music.ts`), Fortune Sound Club's and Celebrities' own event lists, the Vancouver Civic Theatres'
list (the Orpheum, the Queen Elizabeth, the Playhouse, the ANNEX) and VIFF Centre's What's On (since
3 December, `src/parsers/venues.ts`),
Vancouver's North Shore Tourism (since 1 December: its WordPress posts, whose dates are only in their
words, read by the AI and listed unchecked, Steve's call; `src/aiRead.ts`), and the same way since 3
December Tourism New Westminster, Tourism Langley, Tourism Richmond, Capilano Suspension Bridge Park
and Vancouver Opera, five
colleges' and their teams' public events (since 26 November, `src/parsers/schools.ts` and
`src/parsers/sidearm.ts`: UBC's and SFU's games played in Greater Vancouver; Capilano's Centre for
Performing Arts; Langara's Studio 58 plays and community talks; Douglas College's stages, gallery
and community events; VCC's community events), and Ticketmaster; stores them in D1 and publishes the next 14 days to KV (473 events on 1 November);
since 23 December also three dozen sites' own event pages, each read by a recipe of a few lines
(`src/lists.ts`, `src/parsers/list.ts`: four more libraries, city halls and shopping centres, cinemas,
the smaller stages, music, museums, UBC's schools of music and theatre, Grouse Mountain), after their
robots.txt and terms of use were read;
`/go/api/events` and `/go/api/status` answer, and `/go/preview` shows what's published day by day
(in Chinese, or English with `?lang=en`; not linked from anywhere and not indexed) to check the run by eye.
The page itself is at `/go` (src/hub.ts and src/view on the Worker, src/client on the phone;
CONTRACTS.md, "The page"), on the Tools tab of changle.ca since 14 November (Steve's call, ahead of gate
A). Since 21 December it's a little Vancouver on a turntable whose edge is a clock: turn it to go
through the day, swipe the tickets under it, pick a kind by its toy, in Chinese or English. The city,
the toys and 骰子团子 are drawn in `art/` (its README says how) and packed into `assets/v1`. The calendar
feed is `/go/api/events.ics`. Since 19 November the Chinese page has each event's name in Chinese and a
sentence on what kind of event it is, written by Workers AI every hour (`src/ai.ts`; task A3), and the
sources' pictures. Since 29 November one event listed by two sources is published once, with the
other's link (`src/merge.ts`, A4's first step: 7 of 801 that day, Olivia Rodrigo on Ticketmaster and
Showpass, UBC's games on its own calendar and Showpass). Still to come: the rest of A4 (the review
queue for the doubtful ones, Chinese names compared by character), more sources.

The library pieces C4, C5, C9 and C12 are in (Codex, reviewed 1 November). What their reviews
left for A4, the dedupe step:

- `fingerprint()` gives every title that normalises to nothing ("Tickets", "2026", "温哥华") the
  same fingerprint at a date and venue, and a null venue does the same for every same-title event
  that day: never merge on those.
- A Chinese phrase is one word to `similarity()`, so "中文读书会（第三期）" and "中文读书会" score
  0.769, below the review queue's 0.85, where the English twin scores 1. Look at CJK titles by
  characters before relying on it.
- `similarity()` costs 13 to 16 µs a pair, most of it normalising: normalise each title once.
- `resolveArea()` can say `outside` (Vancouver, WA); `areaOf()` drops that, so such a venue is
  stored with no area and still published. Leave those out of what's published.
- Postal codes cross city lines: V3J is Coquitlam's but Lougheed Town Centre, in Burnaby, has it.
  Coordinates win (Burnaby's branches have them); for other sources, a venue whose postal area and
  city disagree is worth a "待确认".

## Run it

```
npm ci
npm run typecheck && npm test
npx playwright install chromium && npm run test:e2e   # the page in a phone's browser (tests/e2e, a hand-made list)
npm run build      # what the phone downloads, into dist/client (dev, test and deploy run it too)
npm run dev        # then, in another terminal:
curl "http://127.0.0.1:8787/__scheduled?cron=*/5+13,14+*+*+*"   # a morning trigger, now
curl http://127.0.0.1:8787/go/api/status                             # how far it got, its fetch log
curl "http://127.0.0.1:8787/go/api/events?tag=free&cat=family"
open http://127.0.0.1:8787/go/preview                               # the same, as a page
```

A trigger takes up to 30 steps; call it again and it goes on. A day's run is done once: to run the
same day again, delete `.wrangler/state`.

## Live

Connected to Cloudflare on 1 November 2026: merging into `main` deploys it. The Worker
`changle-events` (Workers Builds): root directory `/tools/events`, no build command (`wrangler.jsonc`'s
own `build.command` makes the phone's files first), deploy command `npx wrangler deploy`, build watch paths `tools/events/*`, API token "suibian build token". Builds
for preview branches are off: `wrangler preview` (beta) would need a `previews` block in
`wrangler.jsonc`, so every PR touching this folder got a failed check. A build that fails for no
reason in the code (4 December 2026: #1303's ran 31 minutes, then failed, with no log on GitHub; the
same code bundles in 6 seconds with `npx wrangler deploy --dry-run`, and the other Workers built
fine) is built again by the next merge that touches `tools/events/*`, or by Retry build on the
Worker's Deployments page.

- The first deploy made the D1 database `changle-events` and the KV namespace
  `changle-events-cache` by itself (they're in `wrangler.jsonc` without ids); the Worker sets up
  its tables on its first run.
- Until the first morning run, `/go/api/events` answers 503 "not ready" and `/go/api/status` has
  no run.
- Ticketmaster (Steve, once): on the Worker, Settings > Variables and Secrets > add a Secret named
  `TICKETMASTER_KEY` (from developer.ticketmaster.com). Without it that source is skipped.
- Eventbrite (Steve, once; his call on 25 November): its public search is gone, so What's On follows
  organizers, each through one of their events (`src/follows.ts`: the seeds there, and later the
  events Steve lets in from submissions), and reads each organizer's own list of public events with
  Steve's token (`/v3/organizers/{id}/events/`, since 23 December; before, the events at the places it
  used, most of which listed nothing; an organization's list Eventbrite gives only to its members).
  On the Worker, Settings > Variables and Secrets > add a Secret named `EVENTBRITE_TOKEN`: the
  "Private token" of an API key made at eventbrite.com/platform/api-keys. Without it that source is
  skipped, and the daily check doesn't count that as a problem.
- The Vancouver and Richmond libraries come by a hand-over (`src/handoff.ts`): their site,
  BiblioCommons, answers the Worker 403 since 2 November, and 200 to the same request from anywhere
  else. At 05:50 the GitHub job `.github/workflows/events-libraries.yml` runs `npm run libraries`,
  which reads each library's events feed (RSS: what BiblioCommons' terms let a program read) as far as
  the two weeks go, cuts it into parts of 50 events and posts each to `POST /go/api/handoff` on the
  Worker's own address, `changle-events.jiangchangle0724.workers.dev` (changle.ca's bot protection
  answers GitHub's machines with a challenge page; that address serves only this and the status), signed
  in with GitHub's own sign-in token (OIDC, `src/oidc.ts`): the Worker checks it against GitHub's
  public keys and takes only this repository's `events-libraries` job on `main`. No secret to set on
  either side (below). The 06:00 run reads those parts, and asks a library itself only when none came.
  GitHub starts the job hours late most days (10:52 to 15:44 from 6 to 11 November), after the run
  went past the libraries: such parts are read as they come, and once a library's last part is in,
  the list is published again (`src/arrival.ts`). The job's log says which it was.
  `/go/api/status` shows each step's `via` (`handoff` or `fetch`) and a `note`. To see what the job
  would send, without sending it: `npm run libraries -- --dry-run`. A key (`EVENTS_HANDOFF_KEY`, on
  the Worker and where the script runs) is only for handing parts over from outside GitHub.
- The daily health check (`src/health.ts`): at 02:23 the GitHub job `.github/workflows/events-health.yml`
  runs `npm run health`, which reads `/go/api/status` on the Worker's own address and judges
  yesterday: every source in the list read to the end that day or since, the run published, and at
  least half as many events as the median of the runs before it. If not, it opens an issue in this
  repository that mentions Steve (so GitHub emails him); a later day with other problems adds a
  comment, the same problems again add nothing; a good day closes the issue. A source that usually finds under 40
  events gets a week when its site itself is down (403, 429, 5xx, no answer: nothing to mend here), one that finds
  under 8 three days whatever the trouble; a site that said when it's back is in `BACK_ON`. The job signs in with
  its own GitHub token (`issues: write` only): nothing to set. `npm run health -- --dry-run` judges and
  prints without touching any issue.

It runs on the free plan: nothing here costs money.

### 每天的检查（什么都不用设）

每天夜里两点多，GitHub 检查一次前一天那一轮：每个来源都读完了没有，清单发布了没有，活动数有没有比前几天少一半以上。有问题，就在仓库里开一个问题（issue），里面 @ 你，GitHub 会发邮件给你，写着哪个来源、上次读完是哪天、最后的错误。之后问题变了才再说一次，同样的问题不会天天发邮件；哪天检查又过了，它自己把问题关掉。收到邮件，把链接发给管玩什么的对话就行，不用回复也不用关。

### 学校的活动（什么都不用设）

Steve 11 月 25 日说学校里大众能去的活动也收。每天早上读这些，只收大温哥华、在现场、谁都能去的：

- UBC、SFU 的日历（以前就有）：UBC 标了 All 或 Community 的，SFU 标了 Public 的。
- UBC Thunderbirds、SFU Red Leafs 的比赛：在大温哥华打的都收（UBC 去 Trinity Western 打也在 Langley），外地的不收。
- Capilano University 表演中心（北温）：音乐会、戏、讲座。
- Langara：Studio 58 的戏，和给社区办的讲座（没写地点的不收）。
- Douglas College：剧场的戏、画廊的展、标了 Community 的；毕业典礼、说明会、学生活动不收。
- VCC：它的 Community Event（圣诞集市、学生作品义卖、晚宴）。

没收的：BCIT（它的日历几乎都是招生说明会，往后四个月只有 3 个别的活动，也是校友和学生的）；KPU（学生服务为主，公开活动很少，也没有标给谁看）；Emily Carr（网站不让程序读）。这些学校有公开活动的话，可以投稿。

### 投稿（什么都不用设）

谁都可以在 changle.ca/go/submit 投一个活动：贴链接、贴文字（小红书、微信的帖子可以整段贴）或者传海报截图。网站先自己读一遍：Eventbrite 的链接用钥匙直接读，别的网页读它自带的活动信息，读不到就让 AI 从文字里找名字、时间、地点和价格。小红书、Instagram 这些不让程序读的网页不去读，只读投稿人贴的文字。海报截图现在只是存着给你看，还不会自动读。

你在手机上用站长账号登录 changle.ca，再打开 changle.ca/go/admin：每个投稿列着原文、图和读出来的内容，你改一改，点「同意，上清单」，几分钟内就出现在页面上（来源写「投稿」，有海报的用海报当图）；点「不要」就不上。是 Eventbrite 活动的，同意时它的主办方也会被关注，以后它的活动自动进来。一个网络一天最多投 10 个，全站一天最多 100 个。

有新投稿时发邮件给你：要等网站那边（房间服务器的 `site/worker/notice.ts`）给「玩什么」一个每天的邮件额度，代码已经写好；在那之前，有空就打开 changle.ca/go/admin 看一眼。

### Eventbrite 的钥匙（Steve 设一次）

Eventbrite 2019 年起关掉了公开搜索，它的网页也不让程序读。玩什么用它允许的办法：用 Steve 自己的免费钥匙，读一批「关注」的主办方各自公开的活动单。关注谁：`src/follows.ts` 里列着八十来个（12 月 23 日起；大多写的是它办过的一场活动，网站每小时问 Eventbrite 那场是谁办的，也有直接写主办方编号的）：脱口秀、即兴、话剧、夜店派对、爵士、做饭做陶、桌游、交友、创业和求职，中文的有一批；以后网友投稿、Steve 同意的 Eventbrite 活动，它的主办方也会加进来。（11 月 29 日到 12 月 22 日是按场地读：主办方的下一场常常新建一个场地，16 个场地有 12 个是空的，所以换了读法。）

1. 打开 https://www.eventbrite.com/platform/api-keys ，用自己的邮箱注册或登录（免费）。
2. 点 Create API Key：名字填「changle.ca 玩什么」，网址填 https://changle.ca/go，勾选同意条款，点 Create Key。Eventbrite 可能先发邮件批准。
3. 展开这把钥匙，复制 Private token（不是 API Key，也不是 Client secret）。
4. Cloudflare → Workers & Pages → changle-events → Settings → Variables and Secrets → Add：类型 Secret，名字 `EVENTBRITE_TOKEN`，值粘贴刚才的 token → Deploy。不要发给任何人。

没设钥匙时这个来源跳过，每天的检查不把它算成问题。

### Meetup（什么都不用设）

Meetup 给每个群组一份公开的日历（给手机日历订阅用的），不用钥匙，不花钱。每天早上读一批温哥华的群组，每个群组最近的 10 场。起点是 `src/follows.ts` 里的 11 个：中文俱乐部、中英和日英的语言交换、桌游、同志玩家、Kits Beach 的社交群。网友投稿 Meetup 活动的链接，你同意了，那个群组也会加进来，以后它的活动自动进来。

Meetup 的日历不写地点，所以地点从活动名字里认（「@ Library Square Pub」「Metrotown Food Court」「North Vancouver」），认不出就写温哥华。名字里写了 online、Zoom 的线上活动不收，一对一的私教课不收。Meetup 的官方接口要付费的 Pro 账号，所以只读这份公开日历。

### 场馆和高贵林市的日历（什么都不用设）

11 月 29 日 Steve 要「再找找还有什么渠道」，查了 70 个大温的网站，接了不用钥匙、网站也允许程序读的：Roundhouse 社区艺术中心、The Dance Centre 舞蹈中心、高贵林的 Evergreen 文化中心（这三个用同一种 WordPress 日历插件，自带数据接口），和高贵林市政府自己的活动日历。舞蹈中心的日历是整个舞蹈圈的，很多活动不写在哪，没写地点的不收；Evergreen 没写地点的就在它自己楼里。

### 演唱会、电音夜店，Harbour 和 PNE（什么都不用设）

12 月 3 日晚 Steve 要加 Harbour Event Centre、PNE、明星演唱会、EDM DJ 和夜店的活动，做新的分类。现在分类是 10 个：新加「演唱会」（歌手、乐队、说唱、DJ 专场），原来的「演出音乐」改叫「舞台演出」（戏剧、音乐剧、舞蹈、喜剧、古典和合唱），「夜生活派对」改叫「电音夜店」（夜店、DJ、电音、派对）。Ticketmaster 和 Showpass 标了「音乐」的，发布时按名字、场地和时间分到这三类里（晚上 10 点以后都算电音夜店，9 点以后除了体育馆、剧院和音乐厅也算；12 月 4 日起，跑好几天的不算演唱会）。新来源：Harbour Event & Convention Centre 的活动页（票在 Tixr 上卖，Tixr 没有公开的列表）和 PNE 的日历（太平洋体育馆、PNE Forum、Freedom Mobile Arch）。

### Orpheum、VIFF Centre 和两家夜店（什么都不用设）

同一晚 Steve 又点了 Orpheum、VIFF Centre、Fortune Sound、Rogers Arena、Mansion 和夜店。Rogers Arena 和 Mansion 不用另接：它们的活动本来就从 Ticketmaster、Showpass 进来（它们自己的网站不让程序读）。新接四个：Fortune Sound Club 和 Celebrities 自己网站的活动页（晚上 9 点以后算电音夜店，售罄的会标出来）；温哥华市政剧院的总清单，包括 Orpheum、伊丽莎白女王剧院、Vancouver Playhouse 和 ANNEX（只有日期没有钟点，Ticketmaster 或 Showpass 上有同一场的，合成一张卡、用有钟点的那条）；VIFF Centre 的 What's On，每部电影列出的场次各算一个活动。

### 四十多家网站自己的活动页（什么都不用设）

12 月 23 日起（Steve：「我需要更多的活动」），再读四十多家。三十六家读它自己的活动页：素里、高贵林、北温、菲沙河谷四家图书馆；素里、新西敏、本拿比、Discover Surrey，Aberdeen、Park Royal、Brentwood 三个商场，精酿酒厂；Cinematheque、Rio、Park 三家影院；Fox Cabaret、Frankie's、Rogue Folk、Firehall、Massey、Jericho、Chan Centre、The Cultch、Kay Meek、Arts Club、Hollywood、Michael J. Fox 这些剧场和音乐厅，UBC 的音乐、戏剧和亚洲系，即兴喜剧，基督教堂；温哥华美术馆、PoMo 艺术中心；松鸡山；BC 的 AI 社群。每一家在 `src/lists.ts` 里写几行：活动从哪里开始、名字、日期、链接在哪里。另外 Lonsdale Quay、高贵林旅游局和 West End 商圈走日历接口（和 Roundhouse 一样），会展中心、华裔博物馆、PuSh 艺术节、Gateway 剧院、Music on Main 由 AI 从文字里读日期（和北岸旅游局一样）。网站改版读不出来，当天算没读完，前一天的留着，每天的检查会说是哪一家。

加一家之前先看它的 robots.txt 和使用条款：不许程序读的不接（Destination Vancouver、Humanitix、Cypress Mountain、AdmitOne、Songkick 就是这样没接的）。

### 求职就业，和三个移民服务机构的日历（什么都不用设）

12 月 2 日晚 Steve 要加上本地的求职和职业发展活动（招聘会、简历和面试辅导这些），点名 WorkBC、MOSAIC。12 月 3 日起清单多了第 9 个分类「求职就业」：名字或来源标签说是找工作的（简历诊所、招聘会、模拟面试、WorkBC……）就归这一类，盖过 AI 选的，专为孩子的除外。新接了 MOSAIC、ISSofBC（卑诗移民服务协会）、中侨互助会 SUCCESS 自己的日历，只收线下的，每个都标「新移民」。WorkBC 和别的求职机构在 Eventbrite 上办活动，所以 Eventbrite 多关注了 6 个场地（Career Fair Canada、WorkBC 几个中心、素里的 Options 和 Unify）。LinkedIn 不接：它禁止程序读取，也没有活动接口。

### 北岸旅游局和别的「只在文字里写日期」的网站（什么都不用设，AI 读日期）

12 月 1 日 Steve 发现北温 Shipyards 的圣诞市集不在清单上：它免费、不卖票，我们读的渠道里都没有。北岸旅游局的网站列了它，可那个网站的活动数据里没有日期，日期只写在介绍文字里。Steve 定：让 AI 读文字里的日期，不用他同意，直接上清单。

12 月 3 日起，同样的办法再读五个：新西敏、兰里、列治文三个旅游局，卡皮拉诺吊桥公园（Canyon Lights 灯展，到 1 月 10 日），温哥华歌剧院。像「On now until January 10」这种只写了到哪天为止的，算从读到的那天开始。

怎么防 AI 读错：文字里没有日期的活动不问 AI；AI 给的日子，文字里得写着那个月和那一天，不然不收；时间文字里没写，就只写日期；地址、「免费」、票价，文字里没写的也不收（AI 有时会用它自己知道的地址）。每篇只读一次，改过了才再读（D1 的 `ai_reads`）。同一个活动别的渠道也有（比如 Centennial Theatre 的演出 Showpass 也卖），清单上留别的渠道那条，北岸旅游局的排最后。

### 中文名和介绍（什么都不用设）

中文页面上每个活动显示中文名（原名小字在下面），再加一句中文说明这是什么活动。这是 Cloudflare 自带的 AI（Workers AI）写的：每小时 5 分，把页面上还没有中文的活动交给它，一次 15 个；来源改了说明的，重写一次。用的是每天 1 万个 neuron 的免费额度，第一次把六百多个活动全写一遍大约用四分之一，之后每天只写新的，用得很少。额度用完它只会报错，下个小时再试，不会花钱（免费计划不能超额付费）。没分类的活动它顺便分个类；来源自己给了分类的不动。

同一个活动的每一场（比如每周的婴儿故事时间、连演三晚的舞蹈）只问 AI 一次，所有场次用同一个中文名和同一句介绍；新的一场进到两周里，直接照抄，不再问。不同分馆的同名活动，中文名统一用最常见的那个译名（一样多就按字排）。Ticketmaster 的原名和你自己写的不动。这样大约只需要问一半的活动。

### 两个图书馆的「接力」（什么都不用设）

温哥华和列治文图书馆的活动放在 BiblioCommons 上。11 月 2 日起，它拒绝 Cloudflare 发出的请求（403），同样的请求从别处发是通的。所以现在每天早上 5:50，GitHub 先替网站把这两个图书馆的活动抓好，交给网站；6:00 那一轮直接用交来的。读的是图书馆自己给订阅的那份活动 RSS（12 月 23 日起；BiblioCommons 的条款只许程序读它的 RSS）。哪天没交来，网站照旧自己去抓，并在日志里写明原因。

**不用钥匙，什么都不用设。** 网站靠 GitHub 自己的登录凭证认出交东西来的是我们的任务：每次任务开跑，GitHub 都给它开一张签了名的凭证（OIDC token），写明是哪个仓库、哪个分支、哪个任务、怎么开始跑的，很快就过期。网站用 GitHub 公开的钥匙核对签名，再一项一项核对：

- 是这个仓库，按 GitHub 给仓库和账号的数字编号认，仓库改名也不受影响；
- 是 `main` 分支上的 `events-libraries` 这个任务；
- 是每天定时跑的，或者在 Actions 里手动点开的；
- 这张凭证是专门开给这次交接的，而且还没过期。

别人 fork 的仓库、PR、别的分支、别的任务、过期的旧凭证，一律不收。GitHub 和 Cloudflare 两边都没有要保管、要粘贴的东西。

**合并之后可以检查一次**（不查也行，第二天早上 5:50 会自己跑）：GitHub 仓库 → Actions → 左边点 `events-libraries` → 右边 Run workflow → 再点绿色的 Run workflow。要等合并后 Cloudflare 部署完（几分钟）再点。等两三分钟：
- 绿色对勾：成了。点进去能看到两个图书馆各交了几份、多少活动。
- 红叉：点进去看红字那一行，告诉 Claude。`HTTP 403 from vpl.bibliocommons.com`：GitHub 也被图书馆挡了。`GitHub token: ...`：网站没认这张凭证，后面写着哪一项不对。

GitHub 常常拖到中午才跑这个任务，那时早上那一轮早就过去了：网站收到一份就读一份，一个图书馆最后一份到了就重新发布清单。任务日志里每个图书馆后面有一行，写着是「留给早上那一轮」还是「来了就读」、发布了多少个活动。

打开 changle.ca/go/api/status：`vpl` 和 `rpl` 那几行写着 `"via": "handoff"` 就对了（来了就读的，`note` 结尾是 `read when it came`）；写着 `"via": "fetch"` 的话，看同一行的 `note` 和 `error`。早上那一轮直接去问图书馆，会被挡（403），那是正常的，等 GitHub 交过来就好。

钥匙 `EVENTS_HANDOFF_KEY` 现在可有可无，只在 GitHub 以外跑 `npm run libraries` 时用（比如在电脑上交给本地的 `npm run dev`：同一把钥匙放进 `.dev.vars`，跑脚本时也设上）。GitHub 和 Cloudflare 上都不用加。

不花钱：仓库是公开的，GitHub 跑这个任务不收钱；Cloudflare 每天多二十来次请求和写入，再加一次去 GitHub 取公开钥匙，都在免费版额度里。
