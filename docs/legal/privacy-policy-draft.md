「草稿，未经律师审阅 / Draft, not reviewed by counsel」

# Privacy Policy — changle.ca (Draft)

**Effective Date:** `[PLACEHOLDER: Effective Date]`  
**Authoritative Language:** English is the authoritative version of this Policy. A Simplified Chinese translation follows below for convenience.

---

## 1. Accountability & Contact
changle.ca (including its party games, online rooms, and tools) is operated by **`[PLACEHOLDER: Legal Operator Name and Legal Form, e.g., Individual or BC Corporation — Decision D3]`** in British Columbia, Canada.

We have designated a Privacy Officer to oversee compliance with British Columbia's *Personal Information Protection Act* (PIPA) and Canada's *Personal Information Protection and Electronic Documents Act* (PIPEDA) where applicable:
- **Privacy Officer:** `[PLACEHOLDER: Privacy Officer Name]`
- **Privacy Contact:** `[PLACEHOLDER: privacy@changle.ca — planned address, not yet set up]`

## 2. What Personal Information We Collect & Why
We only collect personal information needed to run the features you choose to use.

### 2.1 Accounts, Profiles, and Sign-In (`changle.ca`)
- **What we collect:** Your email address, display name, unique handle, and optional profile fields you provide (phone number, city, gender, short bio), plus your avatar photo, AI-generated anime figure, and 3D figure settings.
- **Technical & session data:** Sign-in one-time codes (hashed, expire in 10 minutes), email-change history (old/new email, IP address, and device ID), device IDs used to enforce bans, and session tokens (stored in your browser's `localStorage` and an `HttpOnly` cookie `cs` valid for 400 days; server sessions remain active for up to 5 years from last use).
- **Why:** To authenticate you without passwords, display your profile and avatar at game tables and to friends, prevent abuse/bans, and notify you of security events such as email changes.

### 2.2 Friends, Direct Chat, Wishes, and Game Submissions
- **Friends & Chat:** Your friend list, block list, and direct chat messages with friends.
- **Game History & Community Submissions:** Your online game history, wishlist game/feature suggestions and votes, user-submitted *Drama* (`戏精大赏`) scenes (linked to your account and email for moderation), and *In All Seriousness* (`一本正经`) card flags.

### 2.3 Party Games & Online Rooms
- **Online tables:** Room codes, player nicknames, seat/device IDs, and in-game actions.
- **Been There (`/trip`):** Saved game state (6-letter save code) and anonymized browser crash/error reports.
- **Hide in the Crowd (`/hide`) & Dance Along (`/party`):** Temporary room state and player nicknames.
- **Hang On (`/hang-on`):** Temporary room state, anonymized crash/WebGL reports (no names or IPs), and public daily challenge team names/scores.

### 2.4 Tools
- **Whatever's Fine (`/eat`):** Currently uses Google Sign-In (`openid profile`: Google account ID and first name up to 16 characters, stored in a 60-day cookie scoped to `/eat`), your saved diet card (allergies, dislikes, halal, vegetarian, budget), last visited restaurant, and table location/GPS coordinates when searching for restaurants.
- **When Works (`/when`):** Gathering title, dates, participant names, availability, and a hashed phone key for editing your own response.
- **What's On (`/go`):** If you submit an event at `/go/submit`, we store the submitted link, text, optional poster image, optional contact info, and a hashed IP address (`network`) for daily rate-limiting.
- **Count Me In (`/tuan`):** For merchants: your changle.ca email, shop details, and shop application notes. For buyers (no sign-in required): your name, phone number, optional WeChat ID, delivery address, and order notes, which are shared directly with the merchant of that group buy.
- **All Square (`/split`):** Shared expense ledgers, participant names, expense details, and optional receipt photos/PDFs.
- **MoneyLens (`money.changle.ca`):** Currently restricted to the site owner during private development. When opened to eligible users, it will be governed by a separate MoneyLens Privacy Supplement.
- **In-Site Tools (Currency, World Clock, Unit Price, Pack Compare):** Preferences and inputs are stored locally in your browser's `localStorage` only.

### 2.5 Memberships & Payments
- If you purchase a membership, we store your account ID, membership tier, and Stripe customer/subscription identifiers. Payment card and bank details are collected and processed directly by **Stripe**, never by changle.ca servers.

## 3. Consent
By creating an account or using a feature, you consent to the collection, use, and disclosure described in this Policy.
- **Optional features:** Features that send data to external AI or third-party APIs (such as AI anime avatar generation, `/split` receipt reading, or location-based restaurant search in `/eat`) only run when you choose to use them.
- **Withdrawing consent:** You may stop using optional features at any time, delete your `/eat` data in `/eat`, or delete your changle.ca account in account settings. Note that withdrawing consent or deleting your account does not retroactively undo data already shared with merchants in `/tuan` or public wishlist entries (which are anonymized).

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
- **Other public/metadata APIs:** Deezer (song tempo lookup), Apple iTunes Lookup (called directly from your browser in `/trip`), Open-Meteo and Environment and Climate Change Canada (weather), Ticketmaster and Eventbrite (public event feeds), and Coinbase / open.er-api.com / Frankfurter (currency exchange rates).

We do **not** sell your personal information, serve third-party ads, or use third-party behavioral analytics or tracking pixels.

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
- **Platform logs & backups:** Cloudflare Free-plan network log retention: `[PLACEHOLDER: confirm exact retention with Cloudflare]`. Durable Object SQLite point-in-time recovery may retain deleted rows for up to 30 days.

## 6. Safeguards & Accuracy
We protect data using HTTPS in transit, hashed sign-in codes and session tokens, `HttpOnly` cookies where used, and Cloudflare's platform encryption at rest. You can update your profile information at any time in account settings.

## 7. Your Rights (Access, Correction, Deletion, and Complaints)
Under BC PIPA, you have the right to request access to your personal information, request corrections, or ask about how your data is handled.
- **Self-serve:** You can edit your profile or delete your changle.ca account directly in the app, and delete your `/eat` data in `/eat`.
- **Requests:** Send privacy or deletion requests (including for `/tuan` orders or `/go` submissions) to `[PLACEHOLDER: privacy@changle.ca]`. We will verify your identity and respond within 30 business days as required by BC PIPA.
- **Complaints:** If you are not satisfied with our response, you may contact the **Office of the Information and Privacy Commissioner for British Columbia (OIPC BC)**: `[PLACEHOLDER: OIPC BC contact details to confirm with counsel]`.

## 8. Changes to This Policy
If we make material changes to this Policy, we will update the Effective Date above and notify users through the site.

---

# 隐私政策 — changle.ca（草稿）

**生效日期：** `[PLACEHOLDER: 生效日期]`  
**权威文本说明：** 本隐私政策以英文版本为权威文本，以下简体中文翻译仅供参考。

## 1. 责任与联系方式
changle.ca（包括网站上的派对游戏、联机房间及各类工具）由 **`[PLACEHOLDER: 运营主体法定名称及形式，如个人或 BC 省公司 — 待定事项 D3]`** 在加拿大不列颠哥伦比亚省（BC 省）运营。

我们已指定一名隐私负责人，负责监督遵守 BC 省《个人信息保护法》（PIPA）及适用的加拿大联邦《个人信息保护与电子文件法》（PIPEDA）：
- **隐私负责人：** `[PLACEHOLDER: 隐私负责人姓名]`
- **隐私联系邮箱：** `[PLACEHOLDER: privacy@changle.ca — 计划设立，尚未启用]`

## 2. 我们收集哪些个人信息及用途
我们仅收集运行您选择使用的功能所必需的个人信息。

### 2.1 账号、个人资料与登录（`changle.ca`）
- **收集的信息：** 您的邮箱地址、昵称、唯一账号代号（handle），以及您自愿填写的电话、城市、性别、个人简介，还有头像图片、AI 生成的动漫形象及 3D 形象参数。
- **技术与会话数据：** 一次性登录验证码（哈希存储，10 分钟过期）、更换邮箱记录（旧邮箱、新邮箱、IP 地址及设备编号）、用于封禁处理的设备编号，以及登录会话凭证（保存在浏览器 `localStorage` 中，另有有效期 400 天的 `HttpOnly` Cookie `cs`；服务器会话在最后一次使用后最长保留 5 年）。
- **用途：** 免密码验证身份、在游戏房间和好友列表中展示您的资料与头像、防止滥用与封禁，以及在更换邮箱等安全事件时向您发送通知。

### 2.2 好友、私信聊天、心愿单与游戏投稿
- **好友与聊天：** 您的好友列表、拉黑列表以及与好友之间的私信内容。
- **游戏记录与社区投稿：** 联机游戏历史记录、心愿单建议与投票、玩家投稿的《戏精大赏》剧本（关联您的账号和邮箱供站长审核），以及《一本正经》卡牌反馈。

### 2.3 派对游戏与联机房间
- **联机房间：** 房间号、玩家昵称、座位/设备编号及游戏内操作。
- **到此一游 (`/trip`)：** 存档数据（6 位存档码）及去除了个人标识的浏览器崩溃/错误报告。
- **藏在人群里 (`/hide`) 与 一起跳 (`/party`)：** 临时房间状态与玩家昵称。
- **抓紧了 (`/hang-on`)：** 临时房间状态、匿名崩溃/WebGL 报告（不含姓名或 IP），以及公开的每日一关队伍名称与成绩。

### 2.4 网站工具
- **随便 (`/eat`)：** 目前使用 Google 登录（`openid profile`：Google 账号 ID 与最多 16 字的名字，保存在仅限 `/eat` 路径的 60 天 Cookie 中）、您的饮食卡（过敏、忌口、清真、素食、预算）、最近去过的餐厅记录，以及搜店时的区域或手机定位坐标。
- **约时间 (`/when`)：** 聚会名称、日期、参与者姓名、空闲时间，以及用于修改本人回复的手机密钥哈希值。
- **玩什么 (`/go`)：** 如您在 `/go/submit` 投稿活动，我们会保存您提交的链接、文字、可选海报图片、可选联系方式，以及用于每日防刷限流的 IP 哈希值（`network`）。
- **跟一单 (`/tuan`)：** 商家：您的 changle.ca 邮箱、店铺信息及开店申请备注。买家（无需登录）：您的姓名、手机号、可选微信号、配送地址及订单备注，这些信息会直接提供给该团购的商家。
- **两清 (`/split`)：** 共享账本、成员名字、消费记录及可选上传的小票照片/PDF。
- **心里有数 / MoneyLens (`money.changle.ca`)：** 目前在内测阶段仅对站长本人开放。正式向符合条件的用户开放时，将适用单独的《MoneyLens 隐私补充说明》。
- **站内小工具（汇率、世界时间、单价换算、装数对比）：** 您的偏好与输入仅保存在本地浏览器的 `localStorage` 中。

### 2.5 会员与付款
- 如您购买会员，我们会保存您的账号 ID、会员等级以及 Stripe 客户/订阅编号。银行卡或付款账户信息由 **Stripe** 直接收集和处理，changle.ca 服务器不接触卡号。

## 3. 同意与撤回
注册账号或使用相关功能，即表示您同意本政策所述的收集、使用与披露方式。
- **可选功能：** 涉及向外部 AI 或第三方 API 发送数据的功能（如 AI 动漫头像生成、`/split` 小票识别、`/eat` 定位搜店）仅在您主动触发时才会执行。
- **撤回同意：** 您可以随时停止使用可选功能、在 `/eat` 中点击删除您的数据，或在账号设置中删除您的 changle.ca 账号。请注意，删除账号无法撤回此前已提供给 `/tuan` 商家的订单信息或已匿名化保留的心愿单文字。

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
- **其他公开/元数据 API：** Deezer（查询歌曲节奏 BPM）、Apple iTunes Lookup（在 `/trip` 中由玩家浏览器直接请求试听片段）、Open-Meteo 与加拿大环境部（天气预报）、Ticketmaster 与 Eventbrite（公开活动列表），以及 Coinbase / open.er-api.com / Frankfurter（汇率）。

我们**不**出售您的个人信息，不投放第三方广告，也不使用第三方行为统计或追踪代码。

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
- **平台日志与备份：** Cloudflare 免费计划的网络日志保留期限：`[PLACEHOLDER: 需向 Cloudflare 确认]`。SQLite Durable Objects 的时间点恢复功能可能在删除后保留最多 30 天。

## 6. 安全措施与准确性
我们通过 HTTPS 加密传输、哈希存储验证码与会话令牌、使用 `HttpOnly` Cookie 及 Cloudflare 平台静态加密来保护数据。您可以随时在账号设置中更新您的个人资料。

## 7. 您的权利（查阅、更正、删除与投诉）
根据 BC 省 PIPA，您有权请求查阅或更正您的个人信息，或询问我们如何处理您的数据。
- **自助操作：** 您可以在网站内直接修改资料、删除 changle.ca 账号，或在 `/eat` 中删除您的饮食数据。
- **人工请求：** 如需提出隐私或删除请求（包括 `/tuan` 订单或 `/go` 投稿），请发送邮件至 `[PLACEHOLDER: privacy@changle.ca]`。我们将在核实身份后，按 BC PIPA 要求在 30 个工作日内回复。
- **投诉途径：** 如您对我们的答复不满意，可联系**不列颠哥伦比亚省信息与隐私专员办公室（OIPC BC）**：`[PLACEHOLDER: OIPC BC 联系方式待律师确认]`。

## 8. 本政策的变更
如本政策有重大变更，我们将更新上方的生效日期并在网站上通知用户。
