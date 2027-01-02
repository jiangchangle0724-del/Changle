「草稿，未经律师审阅 / Draft, not reviewed by counsel」

# Privacy Policy — changle.ca (Draft)

**Effective Date:** `[PLACEHOLDER: Effective Date]`  
**Authoritative Language:** English is the authoritative version of this Policy. A Simplified Chinese translation follows below for convenience.

---

## 1. Accountability & Contact
changle.ca (including its party games, online rooms, and tools) is operated by **`[PLACEHOLDER: Legal Operator Name and Legal Form, e.g., Individual or BC Corporation — Decision D3]`** in British Columbia, Canada.

`[PLACEHOLDER: Steve to decide whether a Privacy Officer is designated. No privacy officer exists in the code or the repository yet. If one is designated, name them here as the person responsible for compliance with British Columbia's Personal Information Protection Act (PIPA) and, where applicable, Canada's PIPEDA.]`
- **Privacy Officer:** `[PLACEHOLDER: Privacy Officer Name, if designated]`
- **Privacy Contact:** `[PLACEHOLDER: privacy@changle.ca — planned address, not yet set up]`

## 2. What Personal Information We Collect & Why
We only collect personal information needed to run the features you choose to use.

### 2.1 Accounts, Profiles, and Sign-In (`changle.ca`)
- **What we collect:** Your email address, display name, unique handle, and a phone number, city, gender and short bio. These four profile fields are **required** to create an account (the sign-up form and the server refuse without them). You must also tick a box saying you are 19 or older. We also keep your avatar photo, AI-generated anime figure, and 3D figure settings.
- **Technical & session data:** Sign-in one-time codes (hashed, expire in 10 minutes), email-change history (old/new email, IP address, and device ID), device IDs used to enforce bans, and session tokens (stored in your browser's `localStorage` and an `HttpOnly` cookie `cs` valid for 400 days; server sessions remain active for up to 5 years from last use). Since January 2, 2027, where you use your account from: the kind of phone and browser, the IP address (of an IPv6 address only the network part), the approximate city derived from it, and when and how you signed in there, kept until 90 days after the last use. You can see your own list under Account and security.
- **Who can see your profile:** Your name, city, gender and bio are shown on your public profile, which other signed-in users and game tables can load. Your avatar and figure are **public**: anyone who has your user id can fetch them from the site, with no sign-in. Your email address and phone number are not part of the public profile. `[PLACEHOLDER: Steve to confirm this is the intended visibility.]`
- **Who else can see it:** The site operator can see accounts in full (your profile, email, phone number, age range and birthday, where you use your account from, which games you have played and how often), tables in use, bans, submitted scenes (with the submitter's email and name) and memberships in the back office. Direct chat messages have no viewer in the back office, but the operator has technical access to the database where they are stored. Admin alerts about site activity are also emailed to the operator.
- **Why:** To authenticate you without passwords, display your profile and avatar (see above), prevent abuse/bans (bans are kept by email and by device id), and notify you of security events such as email changes.

### 2.2 Friends, Direct Chat, Wishes, and Game Submissions
- **Friends & Chat:** Your friend list, block list, and direct chat messages with friends.
- **Game History & Community Submissions:** Your online game history, wishlist game/feature suggestions and votes, user-submitted *Drama* (`戏精大赏`) scenes (linked to your account and email for moderation), and *In All Seriousness* (`一本正经`) card flags.

### 2.3 Party Games & Online Rooms
- **Online tables:** Room codes, player nicknames, seat/device IDs, and in-game actions.
- **Been There (`/trip`):** Saved game state (6-letter save code) and anonymized browser crash/error reports.
- **Hide in the Crowd (`/hide`) & Dance Along (`/party`):** Temporary room state and player nicknames.
- **Hang On (`/hang-on`):** Temporary room state, anonymized crash/WebGL reports (no names or IPs), and public daily challenge team names/scores. One font stylesheet is loaded from Google Fonts, so your browser sends its IP address to Google when you open this game.

### 2.4 Tools
- **Whatever's Fine (`/eat`):** Currently uses Google Sign-In (`openid profile`: Google account ID and first name up to 16 characters, stored in a 60-day cookie scoped to `/eat`), your saved diet card (allergies, dislikes, halal, vegetarian, budget), last visited restaurant, and table location/GPS coordinates when searching for restaurants.
- **When Works (`/when`):** Gathering title, dates, participant names, availability, and a hashed phone key for editing your own response. A per-network daily creation limit is kept for 2 days.
- **What's On (`/go`):** If you submit an event at `/go/submit`, we store the submitted link, text, optional poster image, optional contact info, and a hashed IP address (`network`) for daily rate-limiting.
- **Count Me In (`/tuan`):** For merchants: your changle.ca email, shop details, and shop application notes. For buyers (no sign-in required): your name, phone number, optional WeChat ID, delivery address, and order notes, which are shared directly with the merchant of that group buy.
- **All Square (`/split`):** Shared expense ledgers, participant names, expense details, and optional receipt photos/PDFs. It works without an account. A phone nobody is signed in on that holds a ledger gets an `HttpOnly` cookie, `split_phone` (a random ID, sent only to `/split/api`, valid for 400 days from its last use), and we keep that phone's list of ledgers under it, so they can be brought back if the browser clears its storage.
- **MoneyLens (`money.changle.ca`):** Currently restricted to the site owner during private development. When opened to eligible users, it will be governed by a separate MoneyLens Privacy Supplement.
- **In-Site Tools (Currency, World Clock, Unit Price, Pack Compare):** Preferences and inputs are stored locally in your browser's `localStorage` only, except the price book (Better Buy): the things you write down, their prices, dates and shops are also kept on your account while you are signed in, so your other phones have them. Only you can see them, and they are deleted when you take them out or delete your account.

### 2.5 Memberships & Payments
- If you purchase a membership, we store your account ID, membership tier, and Stripe customer/subscription identifiers. Payment card and bank details are collected and processed directly by **Stripe**, never by changle.ca servers.

## 3. Consent
`[PLACEHOLDER: How consent is obtained (for example, by using the site or by an explicit step) is for counsel to confirm. See "To confirm with counsel" below.]` This Policy describes the collection, use, and disclosure of personal information on changle.ca.
- **Optional features:** Features that send data to external AI or third-party APIs (such as AI anime avatar generation, `/split` receipt reading, price-tag photos in `/tools/price`, or location-based restaurant search in `/eat`) only run when you choose to use them.
- **Withdrawing consent:** You may stop using optional features at any time, delete your `/eat` data in `/eat`, or delete your changle.ca account in account settings. Note that withdrawing consent or deleting your account does not retroactively undo data already shared with merchants in `/tuan` or public wishlist entries. When an account is deleted, the user id is removed from a wish, but the wish text and the name typed on it stay.

## 4. Third-Party Services & Cross-Border Processing
Your information may be stored and processed outside Canada (including in the United States and other countries where our service providers operate) and may be subject to access by courts, law enforcement, and national security authorities in those jurisdictions.

We use the following processors and external services (see [`vendors.md`](./vendors.md) for the full list):
- **Cloudflare, Inc.:** Hosting, databases (Durable Objects, D1, KV), file storage (R2), Workers AI (event translation in `/go`), and network routing/logs.
- **Resend:** Sending sign-in codes, email-change alerts, and tool notifications.
- **Stripe, Inc.:** Processing membership payments and managing subscriptions.
- **Google LLC:**
  - *Gemini API:* Generating AI anime avatars, reading `/split` receipts when requested, and experimental Lyria music generation (owner tables only).
  - *Google OAuth & Google Places API:* Sign-in and restaurant search/photos in `/eat`.
  - *YouTube:* Song search/metadata and embedded video playback in DJ Booth and `/party`.
- **Anthropic, PBC (Claude API):** Reading a photo of price tags in `/tools/price` when you take one (the photo is made smaller on your phone, sent without its location or camera details, and not kept by us), and optional AI writing in some games.
- **Other public/metadata APIs:** Deezer (song tempo lookup), Apple iTunes Lookup and Search (called directly from your browser in `/trip` and in Name That Tune, where the words you type to find a song that isn't in our list go to Apple's search), MET Norway and Environment and Climate Change Canada (weather; our server asks for a city's forecast, and nothing about you is sent), Ticketmaster and Eventbrite (public event feeds), Coinbase / open.er-api.com / Frankfurter (currency exchange rates), and the Bank of Canada (past exchange rates, called directly from your browser when a rate's history is shown).

- **Google Fonts:** One game (`/hang-on`) loads a font stylesheet from `fonts.googleapis.com`, so your browser contacts Google (your IP address and standard request data).
- **Cloudflare Web Analytics:** changle.ca uses Cloudflare Web Analytics (kept on by the operator, 29 November 2026). Cloudflare adds a small script from `static.cloudflareinsights.com` to the site's pages. It counts page views and visits, the site a visitor came from, the browser, operating system and kind of device, the country, and how fast pages load. Cloudflare says it uses no cookies or local storage for this, and does not track people by IP address or browser fingerprint. It is not used on MoneyLens (`money.changle.ca`).

We do **not** sell your personal information or serve third-party ads. Apart from the services listed here, including Cloudflare Web Analytics, we found no third-party tracking in the code.

## 5. How Long We Keep Information (Retention)
- **Sign-in codes:** 10 minutes (`CODE_TTL`, `EMAIL_CODE_TTL`).
- **Online game rooms:** 3 hours (`/hide`), 6 hours (`/hang-on`), 8 hours (`changle-rooms`), 12 hours (`/party`), or 3 days (`/eat` tables) after last activity.
- **Saved `/trip` games:** 90 days.
- **When Works (`/when`) gatherings:** 60 days after creation.
- **All Square (`/split`) receipts:** Unattached receipt files in R2 are deleted after 30 days; attached receipts and ledgers remain until the ledger owner deletes the ledger or you delete your account.
- **Crash reports & leaderboards:** 30–60 days for crash reports (`/trip`, `/hang-on`); 14 days for `/hang-on` daily leaderboards.
- **Event submissions (`/go`):** Poster images expire after 60 days in KV; submission database rows (including optional contact info and hashed IP) currently have **no automatic expiry in the code**.
- **Accounts, chat, wishlist, and Count Me In (`/tuan`):**
  - Account profiles, game history, and direct chat messages are kept until you delete your account. (Deleting your account deletes chat threads for both participants, and removes your `user_id` from wishlist items and card flags while leaving the text.)
  - Membership/use counters and Stripe customer/subscription mappings currently remain in the database after account deletion, though active Stripe subscriptions are canceled.
  - **Count Me In (`/tuan`)** orders, merchant applications, and photos currently have **no automatic expiry or self-serve deletion in the code** and are not automatically deleted when you delete your changle.ca account.
- **Platform logs & backups:** Cloudflare Free-plan network log retention: `[PLACEHOLDER: confirm exact retention with Cloudflare]`. Durable Object SQLite point-in-time recovery may retain deleted rows for up to 30 days `[PLACEHOLDER: to confirm with Cloudflare before stating a number (MoneyLens requirement BAK-3)]`.

## 6. Safeguards & Accuracy
We use HTTPS in transit, hashed sign-in codes and session tokens, and `HttpOnly` cookies where used. Cloudflare's platform encryption at rest is a platform feature that we rely on (source: `docs/moneylens.md:40`), not something this site's code adds. You can update your profile information at any time in account settings.

## 7. Your Rights (Access, Correction, Deletion, and Complaints)
You can ask to see or correct your personal information, or ask how it is handled. `[PLACEHOLDER: The exact rights under BC PIPA are for counsel to confirm.]`
- **Self-serve:** You can edit your profile or delete your changle.ca account directly in the app, and delete your `/eat` data in `/eat`.
- **Requests:** `[PLACEHOLDER: Steve to decide the request process. The address privacy@changle.ca is planned but not set up, and no identity-check or reply procedure exists yet. The reply period is for counsel to confirm.]` Requests would cover, for example, `/tuan` orders or `/go` submissions.
- **Complaints:** If you are not satisfied with our response, you may contact the **Office of the Information and Privacy Commissioner for British Columbia (OIPC BC)**: `[PLACEHOLDER: OIPC BC contact details to confirm with counsel]`.

## 8. Changes to This Policy
If we make material changes to this Policy, we will update the Effective Date above and notify users through the site.

## 9. To confirm with counsel
These statements read as legal conclusions or depend on facts not yet settled. Counsel decides them. Do not publish until they are settled.
- The reply period for access and correction requests under BC PIPA.
- Whether and how consent is obtained (by use, or by an explicit step), including for the sensitive items.
- The description of individual rights under BC PIPA and PIPEDA, and the OIPC BC complaint wording.
- The cross-border wording: data may be stored outside Canada and accessed by courts, law enforcement and national security authorities.
- Whether a Privacy Officer is required and who it is.
- The 30-day point-in-time recovery figure (MoneyLens requirement BAK-3 says to confirm with Cloudflare first).
- Whether the site's retention (for example, no expiry for `/tuan` orders and `/go` submissions) is acceptable.

---

# 隐私政策 — changle.ca（草稿）

**生效日期：** `[PLACEHOLDER: 生效日期]`  
**权威文本说明：** 本隐私政策以英文版本为权威文本，以下简体中文翻译仅供参考。

## 1. 责任与联系方式
changle.ca（包括网站上的派对游戏、联机房间及各类工具）由 **`[PLACEHOLDER: 运营主体法定名称及形式，如个人或 BC 省公司 — 待定事项 D3]`** 在加拿大不列颠哥伦比亚省（BC 省）运营。

`[PLACEHOLDER: 由 Steve 决定是否指定隐私负责人。代码和仓库中目前没有隐私负责人。如指定，请在此写明其负责遵守 BC 省《个人信息保护法》（PIPA）及适用的加拿大联邦 PIPEDA。]`
- **隐私负责人：** `[PLACEHOLDER: 隐私负责人姓名（如已指定）]`
- **隐私联系邮箱：** `[PLACEHOLDER: privacy@changle.ca — 计划设立，尚未启用]`

## 2. 我们收集哪些个人信息及用途
我们仅收集运行您选择使用的功能所必需的个人信息。

### 2.1 账号、个人资料与登录（`changle.ca`）
- **收集的信息：** 您的邮箱地址、昵称、唯一账号代号（handle），以及电话、城市、性别和个人简介。这四项资料是创建账号的**必填项**（注册表单和服务器都会拒绝缺项）。您还必须勾选已满 19 岁。我们还会保存头像图片、AI 生成的动漫形象及 3D 形象参数。
- **技术与会话数据：** 一次性登录验证码（哈希存储，10 分钟过期）、更换邮箱记录（旧邮箱、新邮箱、IP 地址及设备编号）、用于封禁处理的设备编号，以及登录会话凭证（保存在浏览器 `localStorage` 中，另有有效期 400 天的 `HttpOnly` Cookie `cs`；服务器会话在最后一次使用后最长保留 5 年）。自 2027 年 1 月 2 日起，还包括您在哪里使用账号：手机和浏览器的种类、IP 地址（IPv6 只保留网络部分）、由此估计的城市，以及在那里登录的时间和方式，保留至最后一次使用后 90 天。您可以在「账号与安全」中查看自己的记录。
- **谁能看到您的资料：** 您的昵称、城市、性别和简介会显示在您的公开资料页上，其他已登录用户和游戏桌可以读取。您的头像和形象是**公开的**：任何知道您用户编号的人都可以从网站获取，无需登录。邮箱和电话不在公开资料中。`[PLACEHOLDER: 请 Steve 确认这是否为预期的可见范围。]`
- **还有谁能看到：** 站长可在后台看到账号的全部资料（个人资料、邮箱、电话、年龄段和生日、在哪里使用账号、玩过哪些游戏和次数）、在用牌桌、封禁记录、投稿剧本（含投稿人的邮箱和名字）以及会员情况。私信聊天在后台没有查看页面，但站长在技术上可以访问存放私信的数据库。网站活动的管理提醒也会发邮件给站长。
- **用途：** 免密码验证身份、展示您的资料与头像（见上）、防止滥用与封禁（封禁按邮箱和设备编号记录），以及在更换邮箱等安全事件时向您发送通知。

### 2.2 好友、私信聊天、心愿单与游戏投稿
- **好友与聊天：** 您的好友列表、拉黑列表以及与好友之间的私信内容。
- **游戏记录与社区投稿：** 联机游戏历史记录、心愿单建议与投票、玩家投稿的《戏精大赏》剧本（关联您的账号和邮箱供站长审核），以及《一本正经》卡牌反馈。

### 2.3 派对游戏与联机房间
- **联机房间：** 房间号、玩家昵称、座位/设备编号及游戏内操作。
- **到此一游 (`/trip`)：** 存档数据（6 位存档码）及去除了个人标识的浏览器崩溃/错误报告。
- **藏在人群里 (`/hide`) 与 一起跳 (`/party`)：** 临时房间状态与玩家昵称。
- **抓紧了 (`/hang-on`)：** 临时房间状态、匿名崩溃/WebGL 报告（不含姓名或 IP），以及公开的每日一关队伍名称与成绩。该游戏会从 Google Fonts 加载一个字体样式表，因此打开该游戏时您的浏览器会把 IP 地址发送给 Google。

### 2.4 网站工具
- **随便 (`/eat`)：** 目前使用 Google 登录（`openid profile`：Google 账号 ID 与最多 16 字的名字，保存在仅限 `/eat` 路径的 60 天 Cookie 中）、您的饮食卡（过敏、忌口、清真、素食、预算）、最近去过的餐厅记录，以及搜店时的区域或手机定位坐标。
- **约时间 (`/when`)：** 聚会名称、日期、参与者姓名、空闲时间，以及用于修改本人回复的手机密钥哈希值。按网络地址计的每日创建次数限制记录保留 2 天。
- **玩什么 (`/go`)：** 如您在 `/go/submit` 投稿活动，我们会保存您提交的链接、文字、可选海报图片、可选联系方式，以及用于每日防刷限流的 IP 哈希值（`network`）。
- **跟一单 (`/tuan`)：** 商家：您的 changle.ca 邮箱、店铺信息及开店申请备注。买家（无需登录）：您的姓名、手机号、可选微信号、配送地址及订单备注，这些信息会直接提供给该团购的商家。
- **两清 (`/split`)：** 共享账本、成员名字、消费记录及可选上传的小票照片/PDF。不登录也能使用：没有登录的手机持有账本时，会得到一个 `HttpOnly` Cookie `split_phone`（随机编号，只发送给 `/split/api`，自最后一次使用起有效期 400 天），我们用它保存这部手机的账本清单，以便浏览器清空存储后找回账本。
- **心里有数 / MoneyLens (`money.changle.ca`)：** 目前在内测阶段仅对站长本人开放。正式向符合条件的用户开放时，将适用单独的《MoneyLens 隐私补充说明》。
- **站内小工具（汇率、世界时间、单价换算、装数对比）：** 您的偏好与输入仅保存在本地浏览器的 `localStorage` 中。唯一的例外是「哪个更划算」的记价本：登录后，您记下的东西、价格、日期和店名也会存进您的账号，方便换手机时继续使用。只有您自己看得到；您拿掉它们或删除账号时即被删除。

### 2.5 会员与付款
- 如您购买会员，我们会保存您的账号 ID、会员等级以及 Stripe 客户/订阅编号。银行卡或付款账户信息由 **Stripe** 直接收集和处理，changle.ca 服务器不接触卡号。

## 3. 同意与撤回
`[PLACEHOLDER: 如何取得同意（例如通过使用网站，或通过明确的一步操作）须由律师确认。见下文「需与律师确认的事项」。]` 本政策说明 changle.ca 上个人信息的收集、使用与披露方式。
- **可选功能：** 涉及向外部 AI 或第三方 API 发送数据的功能（如 AI 动漫头像生成、`/split` 小票识别、`/tools/price` 拍价签、`/eat` 定位搜店）仅在您主动触发时才会执行。
- **撤回同意：** 您可以随时停止使用可选功能、在 `/eat` 中点击删除您的数据，或在账号设置中删除您的 changle.ca 账号。请注意，删除账号无法撤回此前已提供给 `/tuan` 商家的订单信息，也无法撤回公开的心愿单条目：删除账号时，心愿单条目上的用户编号会被移除，但心愿文字和您填写的名字仍会保留。

## 4. 第三方服务与跨境处理
您的信息可能会在加拿大境外（包括美国及我们服务商运营的其他国家/地区）存储和处理，并可能受当地法院、执法或国家安全机构依法调取。

我们使用以下处理商与外部服务（完整清单见 [`vendors.md`](./vendors.md)）：
- **Cloudflare, Inc.：** 网站与 Worker 托管、数据库（Durable Objects、D1、KV）、文件存储（R2）、Workers AI（用于 `/go` 活动翻译）及网络日志。
- **Resend：** 发送登录验证码、更换邮箱提醒及各工具通知邮件。
- **Stripe, Inc.：** 处理会员付款与订阅管理。
- **Google LLC：**
  - *Gemini API：* 生成 AI 动漫头像、在您主动请求时识别 `/split` 小票，以及实验性 Lyria 音乐生成（仅限站长房间）。
  - *Google OAuth 与 Google Places API：* `/eat` 的登录与餐厅搜索/图片加载。
  - *YouTube：* 打碟与 `/party` 的歌曲搜索/信息查询及播放器视频加载。
- **Anthropic, PBC（Claude API）：** 在 `/tools/price` 中，您主动拍照时读取照片里的价签（照片先在您的手机上缩小，发送时不带拍摄地点和相机信息，我们不保存），以及部分游戏中可选的 AI 写作。
- **其他公开/元数据 API：** Deezer（查询歌曲节奏 BPM）、Apple iTunes Lookup 与 Search（在 `/trip` 和猜歌名中由玩家浏览器直接请求试听片段；猜歌名里找一首我们歌单没有的歌时，您输入的字会送到 Apple 的搜索）、挪威气象局 MET Norway 与加拿大环境部（天气预报：由我们的服务器按城市查询，不发送任何关于您的信息）、Ticketmaster 与 Eventbrite（公开活动列表），Coinbase / open.er-api.com / Frankfurter（汇率），以及加拿大央行（显示汇率走势时由你的浏览器直接请求历史汇率）。

- **Google Fonts：** 一个游戏（`/hang-on`）会从 `fonts.googleapis.com` 加载字体样式表，因此您的浏览器会联系 Google（含 IP 地址和常规请求信息）。
- **Cloudflare Web Analytics：** changle.ca 使用 Cloudflare Web Analytics（站长 2026 年 11 月 29 日决定保留）。Cloudflare 会在网站页面上加入一段来自 `static.cloudflareinsights.com` 的小脚本，统计浏览量和访问次数、从哪个网站过来、浏览器、操作系统和设备类型、国家，以及页面加载速度。按 Cloudflare 的说法，它不为此使用 cookie 或本地存储，也不通过 IP 地址或浏览器指纹追踪个人。MoneyLens（`money.changle.ca`）不使用它。

我们**不**出售您的个人信息，也不投放第三方广告。除此处列出的服务（包括 Cloudflare Web Analytics）外，我们在代码中未发现其他第三方追踪。

## 5. 数据保留期限
- **登录验证码：** 10 分钟。
- **联机游戏房间：** 最后活动后 3 小时（`/hide`）、6 小时（`/hang-on`）、8 小时（主站房间）、12 小时（`/party`）或 3 天（`/eat`）。
- **到此一游 (`/trip`) 存档：** 90 天。
- **约时间 (`/when`) 聚会：** 创建后 60 天自动删除。
- **两清 (`/split`) 小票：** 未关联任何消费的 R2 小票文件将在 30 天后自动删除；已关联的账本与小票保留至账本被删除或您的账号被删除。
- **崩溃报告与排行榜：** `/trip` 与 `/hang-on` 的崩溃报告保留 30–60 天；`/hang-on` 每日排行榜保留 14 天。
- **玩什么 (`/go`) 投稿：** 海报图片在 KV 中保留 60 天；但 D1 数据库中的投稿记录（含可选联系方式与 IP 哈希）**目前在代码中没有自动清理期限**。
- **账号、聊天记录、心愿单与跟一单 (`/tuan`)：**
  - 账号资料、游戏记录与私信聊天记录保留至您删除账号。（删除账号会同时删除双方的聊天记录；心愿单与卡牌反馈会解除 `user_id` 关联，但保留文字内容。）
  - 账号删除后，当前代码仍会保留工具使用次数（`uses`）及 Stripe 客户/订阅映射记录（但会立即取消有效订阅）。
  - **跟一单 (`/tuan`)** 的买家订单、商家入驻申请及商品图片**目前在代码中没有自动过期或自助删除机制**，且删除 changle.ca 账号时不会自动通知 `/tuan` 删除。
- **平台日志与备份：** Cloudflare 免费计划的网络日志保留期限：`[PLACEHOLDER: 需向 Cloudflare 确认]`。SQLite Durable Objects 的时间点恢复功能可能在删除后保留最多 30 天 `[PLACEHOLDER: 说出具体天数前须先向 Cloudflare 确认（MoneyLens 要求 BAK-3）]`。

## 6. 安全措施与准确性
我们使用 HTTPS 加密传输、哈希存储验证码与会话令牌，并在适用处使用 `HttpOnly` Cookie。Cloudflare 平台的静态加密是我们依赖的平台功能（来源：`docs/moneylens.md:40`），不是本站代码额外提供的。您可以随时在账号设置中更新您的个人资料。

## 7. 您的权利（查阅、更正、删除与投诉）
您可以请求查看或更正您的个人信息，或询问我们如何处理您的数据。`[PLACEHOLDER: BC 省 PIPA 下的具体权利须由律师确认。]`
- **自助操作：** 您可以在网站内直接修改资料、删除 changle.ca 账号，或在 `/eat` 中删除您的饮食数据。
- **人工请求：** `[PLACEHOLDER: 请 Steve 决定请求处理流程。privacy@changle.ca 计划设立但尚未启用，目前也没有身份核实和答复流程。答复期限须由律师确认。]` 例如涉及 `/tuan` 订单或 `/go` 投稿的请求。
- **投诉途径：** 如您对我们的答复不满意，可联系**不列颠哥伦比亚省信息与隐私专员办公室（OIPC BC）**：`[PLACEHOLDER: OIPC BC 联系方式待律师确认]`。

## 8. 本政策的变更
如本政策有重大变更，我们将更新上方的生效日期并在网站上通知用户。

## 9. 需与律师确认的事项
以下内容读起来像法律结论，或依赖尚未确定的事实，由律师决定。确定前不得发布。
- BC 省 PIPA 下查阅、更正请求的答复期限。
- 是否以及如何取得同意（通过使用，还是通过明确的一步操作），包括对敏感信息。
- BC 省 PIPA 和 PIPEDA 下个人权利的表述，以及 OIPC BC 投诉途径的措辞。
- 跨境表述：数据可能存放在加拿大境外，并可能被法院、执法和国家安全机构调取。
- 是否必须设隐私负责人，以及由谁担任。
- 30 天时间点恢复的数字（MoneyLens 要求 BAK-3 规定须先向 Cloudflare 确认）。
- 网站的保留期限是否可接受（例如 `/tuan` 订单和 `/go` 投稿没有过期）。
