# 会员（Membership）

Steve 2026-11-26 通过了会员方案，十条都照建议。方案原文是 Claude 文档「changle.ca 会员方案」：
https://claude.ai/artifact/6a6eF3biYmpGMqTQbh1TyZ 。这份是仓库里的准绳：定了什么、做到哪一步、各个对话要做什么。

## 定了的事

- **2026-12-22 Steve：「所有AI 做的都是VIP才有的功能」**（命运转盘的对话）：游戏和工具照旧全部免费、不限次；AI 做的事只给会员和站长，不限次（正常使用）。不是会员的人看得见这个功能、知道它做什么、有一个去会员页的入口，旁边照旧有免费的玩法。原来的「每个账号每天送 3 次」作废。正式收款还没开（下面第 3 步），所以现在能用 AI 的只有站长和站长送的会员。
  - **例外，2026-12-23 Steve：「翻译放开」**：神回复的「回答配翻译」（`/ai/gloss`）所有人都能用，不用登录、不是会员也行。它有自己的上限（`site/worker/aiGloss.ts` 的 `FREE_GLOSS`）：一部手机一天 300 次、一个网络一天 1500 次，不是会员的人一个月合起来最多花 5 美元，到了就没有翻译，游戏照玩；会员和站长不受这几条限制。钱照样算在每月总上限里，另外单独记一行（`ai_spend` 的 `gloss@年-月`）。2027-01-01 起真心话大冒险里大家自己写的题、主持人自己写的惩罚也走这个接口，同样不用登录，上限没有加，和神回复合在一起算。
  - **例外，2026-12-24 Steve 点头的**：见山（jian.changle.ca）的「让 Claude 写」所有人都能用，不用登录、不是会员也行。上限在 `site/worker/aiFree.ts` 的 `FREE_TOOLS`：不是会员的人一个月合起来最多花 5 美元（Steve 定的）。另外三道是做的时候加的，改一个数就行：一天合起来最多 0.5 美元，大约三百段，一个月的钱不会一天就没；同时在写的最多十个，不挤会员；一个网络一天 60 次，免得一家全拿走（只在内存里数，服务器睡一觉就重新数，真正管住的是钱）。用完了，会员和站长接着写，不限次。钱照样算在每月总上限里，另外单独记两行（`ai_spend` 的 `jian@年-月` 和 `jian@年-月-日`）。
- 2026-12-12 到 12-22 的规则（作废）：每个账号每天送 3 次 AI（所有 AI 功能合起来，温哥华的半夜换一天）。计次的代码留着（`FREE_AI_A_DAY`，现在是 0），哪天想送几次，改这一个数字。
- 2026-12-20 Steve 把 Claude API 钥匙放进了 Cloudflare `changle-rooms` 的 `ANTHROPIC_API_KEY`（加密的 Secret，他自己粘的），第一个 AI 功能真心话大冒险的「AI 出题」上线。网站自己每月最多花 `AI_MONTHLY_CAP_USD`（默认 20 美元），到了就停。
- ~~随便、两清、MoneyLens：每个账号每样送 3 次，用完不再送（不是每月送）；会员不限次。~~（12-12 作废）
- ~~算一次的是：随便开一桌，两清开一个账本，MoneyLens 导入一份账单。~~（12-12 作废）被拉进桌子、账本的人永远不算，也不用登录。
- 玩什么不收费、不计次。
- 跟一单开店要会员，开店还是要 Steve 审核。现在已经开着的店给 30 天免费过渡。会员到期，店先暂停接单，续了就恢复，订单和资料都留着。 **2026-12-13 Steve 改了**：跟一单开店和接单免费，不抽成，不要会员（开店还是要 Steve 审核）；以后只有新的省时工具才可能收费，先问商家愿不愿意，不自动扣款（跟一单的 brief「定过的事」，任务卡 T43）。
- ~~MoneyLens 内测（邀请制 25 人）期间不计次，正式开放再按 3 次算。~~（12-12 作废：MoneyLens 也不计次，只有它以后的 AI 功能按每天的次数算）
- 三档：月付 C$5.20，年付 C$52（等于 10 个月），终身 C$520，全站只卖 5 个，公开卖，会员页写还剩几个。
- 用加元收，现在不另外加税（GST 和 BC PST 都在门槛以下；快到门槛再算，找会计确认）。
- 用 Stripe 收：卡、Apple Pay、Google Pay。第一版不接微信支付（它不能自动续费；以后要开，在 Stripe 后台开就行）。
- 退款：月付不退；年付和终身付款 7 天内全额退（Steve 在 Stripe 后台点）。**2026-11-29 Steve 改了**，按 BC 2026-08-01 起的订阅新规（BPCPA：60 天以内续费的要能随时取消、续费后取消要退；60 天以上的续费前 30 到 60 天要书面通知）：月付随时可以取消，续费前后都不收费，续费以后才取消的退这一期；年付每次续费前 30 到 60 天发中英文通知（续费日期、价格、怎么取消），随时可以取消，续费以后才取消的退；终身付款 7 天内全额退。退全额还是按没用的部分退，请律师确认。条款草稿已经这样写（`docs/legal/terms-draft.md` 第 5 条）。
- 会员头像旁边有一个小皇冠。
- 2026-12-21 Steve 定的：填了生日的人，生日那个月自己领一个月免费会员。生日填一次就不能改；填了满 30 天才能领，一年一次（`site/src/shared/profile.ts` 的 `GIFT_AFTER`、hub 的 `giftOf()` 和 `birthday_gifts` 表）；已经是会员的，在原来的日期后面加一个月。会员有什么只写在一处（`site/src/member/perks.ts`），会员页和注册那一步都从它来：好处变了改这里，还没有的写「快来了」。
- 站长账号不计次；站长在后台能手动送会员（一个月、一年、终身）、结束会员。
- 随便改成认主站账号，Google 登录留一个月过渡。（12-21 做了：两种都能登，第一次用主站账号时，把 Google 那边的忌口和上次那桌带过来；Google 登录什么时候拿掉等 Steve 说。）

## 分四步

1. 计次和会员页，还不收钱。平台这边做完了（全站设计这个对话，2026-11-26），见下面「已经有的」。各个工具接上计次，是各自对话的事，见「各个对话要做的」。
2. 接 Stripe 测试模式。做完了：代码 2026-11-26 上线（#863，见下面「已经有的（第 2 步）」）；11-28 沙盒钥匙进了 Cloudflare `changle-rooms` 的 `STRIPE_SECRET_KEY`（加密的 Secret，Steve 自己粘的），后台「设置付款」建好了价格、账单页和 webhook；11-29 Steve 用测试卡买了一次月付，全程通过：付款页、回到 changle.ca 马上开通、Stripe 的通知全部送到（200）、「管理付款」能打开、后台结束会员时 Stripe 里的订阅也取消了。测试会员已经清掉。
3. 正式收钱：Steve 在 Stripe 激活账户（营业资料、银行账户、身份验证，只有他能填），把公开的商家名称改成 changle.ca（现在账单页上写着 Changle sandbox）；条款和退款说明上线（中英文）；正式的受限钥匙（rk_live_，权限见下面）放进 `STRIPE_SECRET_KEY`，后台再点一次「设置付款」；Steve 用自己的卡买一次月付再退，确认钱到账。
4. 跟一单开店接上会员（见下面跟一单那条）。

## 已经有的（第 1 步，平台）

- 规矩和类型：`site/src/shared/member.ts`（`COUNTED` = ["ai"]、`FREE_AI_A_DAY` = 0、`AI_LIVE`、`LIFE_SLOTS` = 5、`PRICES`、`Standing`、`UseResult`）。页面上给不是会员的人看的，用 `site/src/member/MembersAi.tsx`：`MembersAi` 代替那个 AI 功能的表单，`MembersAiLine` 是一行字的入口；服务器照旧回 `{ off: "limit" }`，`/ai/status` 的 `left` 是 0（会员是 null）。新的 AI 功能照样先问 `MEMBER.use(uid, "ai")`。会员专用的 AI 功能：真心话大冒险的 AI 出题（`/ai/cards`）、命运转盘的说一句 AI 来做（`/ai/wheel`，只送那句话、喝不喝酒、是不是全家；没做成不算）、战报的 AI 点评一句（`/ai/line`，名字不出手机，只送游戏名、次数和桌上的设置）、戏精大赏的现编一出（`/ai/scene`，只送桌上丢的点子、几个人演和尺度；写坏了不算）、打碟的 DJ 配歌（`/ai/songs`，只送那句话和今晚放过的歌在我们曲库里的号码；没配成不算）、哪个更划算的拍价签（`/ai/tag`，只送手机里缩小过的那张照片，读完就丢；没读出价签不算）、我从来没有的 AI 出题（`/ai/prompts`，只送玩法、辣不辣、今晚都是什么人和几个人；没出成不算）、额头便利贴的 AI 写一本（`/ai/words`，只送主题、是不是全家和它刚写过的词，大家自己写的词不送；没写成不算）、最佳称号的 AI 写你们的奖（`/ai/awards`，只送大家写的那几句，名字换成字母、一句里提到的名字也换，加上辣不辣、是不是全家和它写过的称号；没写成不算）。所有人都能用的 AI 功能：神回复的回答配翻译（`/ai/gloss`，只送题目和大家写的回答，不送是谁写的，题目里的名字换成「某人」；不算谁的次数，有自己的上限）；见山的「让 Claude 写」（走下面 `Tool` 那道门，也不算谁的次数，有自己的上限）。
- 存在房间服务器的 hub 里：`site/worker/membership.ts`。表 `members`（谁是会员、到哪天、哪来的）和 `uses`（每个账号每天用了几次 AI：`tool` 写成 `ai@2026-12-19`，按温哥华的日子；12-12 以前按工具记的行还在，没人再读）。一次使用是一步查完再记，不会多放一次。`FREE_AI_A_DAY` 是 0 时只有会员和站长能过，`uses` 里不再多记。测试想看计次，把 `membership.ts` 的 `allowance.free` 设成 3。
- 给别的 Worker 的门：`site/worker/member.ts`，具名入口 `Member`，只能用 service binding 进来：
  `"services": [{ "binding": "MEMBER", "service": "changle-rooms", "entrypoint": "Member" }]`
  - `await env.MEMBER.use(uid, "ai")`：AI 每跑一次之前问。回 `{ ok, member, left }`：会员和站长 `ok` 为真，才跑；别人为假，就不跑，换成免费的玩法，旁边放一个去 changle.ca/member 的入口。别的名字（比如原来的 `split`、`suibian`）一律回 `{ ok: false }`。
  - `await env.MEMBER.status(uid)`：先看是不是会员，好决定显示功能还是入口。回 `{ member, master, left }`，账号不在就是 null。
  - 连不上 hub 时 `use` 会抛错：请用户过一会儿再试，不要放行，也不要算他用完。
- 给有自己网址的工具问 Claude 的门：`site/worker/tool.ts`，具名入口 `Tool`，也只能用 service binding 进来：
  `"services": [{ "binding": "SITE", "service": "changle-rooms", "entrypoint": "Tool" }]`
  - 先 `aiOpen(手机的随机号, 主站的登录或通行条)`，再 `aiAsk({ system, content, schema, maxTokens })`（要 Claude 先想再写就多带 `think: true`，慢十来秒，贵两倍左右；`ms` 是最多等多久），最后一定 `aiClose(turn, [usage], 能不能用)`。AI 只给会员：什么都没带，或者带来的不是会员，`aiOpen` 回 `{ off: "limit" }`，工具就给免费的玩法和一个去 changle.ca/member 的入口。钥匙、每月上限和谁能用都在这边；问什么、答得能不能用，由工具自己定。写坏了只算钱。问的和答的都不存、不进日志。
  - Steve 点过头、所有人都能用的工具（`site/worker/aiFree.ts` 的 `FREE_TOOLS`），`aiOpen` 多带一样：`{ tool: "工具名", ip: 来的人的网络 }`。会员照旧算会员的；别人不再是 `limit` 或 `signin`，先用免费的，今天的用完了（这个网络的，或者大家合起来的）回 `{ off: "day" }`，这个月的钱花完了回 `{ off: "month" }`，这时候再给会员一个接着用的入口。同时在写的满了回 `error`，再点一次就行。网络的次数只在内存里数，换一天就清掉重数，哪儿都不存。
  - 工具在别的域名上、拿不到主站的登录，就用**通行条**：工具给自己的浏览器种一个 nonce，把人送到 changle.ca/tools/工具名?handoff=nonce；登录着的会员马上带着交接码回去，工具的服务器用 `aiPass(code, nonce, 工具名)` 换一张条，一天有效，只在 `aiOpen` 管用，放在网页读不到的 cookie 里。工具不知道是谁的。条过期了、会员退出登录或者被停了，`aiOpen` 回 `{ off: "signin" }`，再换一张。加一个工具：`site/worker/handoffCodes.ts` 的 `PASSED` 里加名字，再给它一页（照 `site/src/tools/Jian.tsx`）。第一个用的是见山（jian.changle.ca）。
  - `count(ip, { e, i, m, s })`：和全站一起计数。工具另外能记 `step`（走到哪一步，写成「工具-步子」），后台「数据」里单独一张表，有近 7 天和一共（留 400 天）。
- 网页：changle.ca/member（会员页，`site/src/member/`）；我的主页上有一行会员，或者一句「游戏和工具都免费；AI 功能会员专用」；别人的主页和首页右上角的头像旁边有小皇冠；后台（/admin）的「用户」里点开一个人就能送 VIP（一个月、一年、终身）、结束 VIP（2027-01-02 起；以前是单独一节，按邮箱送）；付款设好了没有在「设置」里。
- 接口：`GET /api/member`（谁都能看：终身还剩几个）、`GET /api/me/member`（登录后：自己的会员）、`GET`、`POST /api/admin/members`（站长）。`/api/me` 的 `user.member` 是自己的会员；公开资料里会员有 `member: true`。
- 测试：`site/tests/hub.test.ts` 的「会员」几条。

## 已经有的（第 2 步，付款）

- 代码：`site/worker/stripe.ts`（`Pay`），接在 hub 上（`site/worker/hub.ts` 的 `stripeRoute`、`stripeWebhook`），Stripe 官方 SDK（`stripe`，API 版本跟着 SDK：2026-11-18.endive）。会员页 `site/src/member/MemberPage.tsx`，后台 `site/src/account/AdminStripe.tsx`。
- 买：会员页每一档下面有按钮，点了去 Stripe 自己的付款页（Checkout，卡号不经过我们）。月付、年付是订阅（flexible billing），终身是一次付清。不写死付款方式：Stripe 后台「付款方式」里开了什么就显示什么（微信支付、支付宝以后在那里开，不用改代码；它们不能自动续费，只会出现在终身那一档）。
- 管理：会员页「管理付款」去 Stripe 的账单页（Customer Portal）：换卡、月付年付互换（差价马上算）、取消（用到这一期结束）、看收据。
- 付完回到 changle.ca/member?paid=…，页面马上问 hub，hub 去 Stripe 核实就开通，不等 webhook。
- Stripe 的通知进 `https://rooms.changle.ca/api/stripe/webhook`，验签名，每个事件只办一次，办的时候再去 Stripe 拿一遍最新的订阅，所以先后乱了也不出错。听这 12 个：Checkout 完成、慢付款到账或失败、页面过期；订阅建、改、结束；发票付了、没付上；全额退款；争议；疑似盗刷提醒。
- 续费没付上（past_due）：会员不延长，用到已经付了的那天；补上了再接着。订阅结束（取消、没付）：会员到结束那天为止。
- 终身 5 个：有人在付款页上（最多 31 分钟），那个名额先占着，别人看到少一个；页面关了或过期就放回来。银行转账这种慢付款，占着等到账（最多 14 天）。
- 自动处理的：全额退款，终身的名额放回去，订阅马上取消、会员当时结束；部分退款不动。争议：会员结束，给站长发邮件。疑似盗刷提醒：只给站长发邮件（退不退款站长定）。后台结束一个付费会员，或者账号删了：订阅在 Stripe 里马上取消（不退钱，退款在 Stripe 后台点；取消失败会给站长发邮件）。后台送终身给正在订阅的人：订阅改成到期不续。同一个人开新付款页，旧的那个会关掉，不会付两次；万一一个账号有两个订阅，给站长发邮件。
- 测试模式（钥匙是 sk_test_ 或 rk_test_）：只有站长和管理员（`ADMIN_EMAILS`）看得见按钮、能付；会员页写着用测试卡 4242 4242 4242 4242。换成正式钥匙（sk_live_ 或 rk_live_）就所有人都能买；正式模式再点一次「设置付款」，正式的价格和 webhook 会另建一套。
- 税：现在不加。价格设成含税（`tax_behavior: inclusive`），产品税码 `txcd_10103000`（SaaS，个人用）。以后登记了 GST/PST，Cloudflare 加变量 `STRIPE_TAX=on`，付款页就自动算税，会员付的钱不变（税从价钱里出）。注意：商家设在加拿大的话，Stripe 不替我们盯联邦 GST/HST 的 C$30,000 门槛，只盯别的省的省税（docs.stripe.com/tax/supported-countries/canada）。GST 和 BC PST（C$10,000）离门槛多远，要看 Stripe 后台的收入数字自己算，快到了找会计。
- 存在 hub 里的表：`stripe_kv`（建好的价格、账单页、webhook 的编号和签名密钥，按测试/正式分开，不显示给任何人）、`stripe_customers`（账号对应的 Stripe 客户）、`stripe_subs`（订阅现在的样子）、`stripe_events`（办过的事件，留 60 天）、`life_sales`（每一笔终身）。会员本身还是 `members` 表，`source = 'stripe'`。
- 接口：`GET /api/member` 多了 `pay`（"live"、"test" 或 null：这个人现在能不能买）；`GET /api/me/member` 多了 `pay`、`sub`、`billing`；`POST /api/stripe/checkout {plan, lang, site}`、`POST /api/stripe/portal {lang, site}`、`GET /api/stripe/done?id=`；后台 `GET /api/admin/stripe`、`POST /api/admin/stripe/setup`。
- 正式上线时建议用受限钥匙（rk_live_），只给这些权限：Checkout Sessions 写、Customers 写、Products 写、Prices 写、Subscriptions 写、Customer portal 写、Webhook Endpoints 写、Invoices 读、Invoice payments 读、Charges 读。
- 本地跑：`stripe listen --forward-to 127.0.0.1:8787/api/stripe/webhook`，把它给的签名密钥写进 `site/worker/.dev.vars` 的 `STRIPE_WEBHOOK_SECRET`（有了它，「设置付款」就不建 webhook）。
- 测试：`site/tests/hub.test.ts` 的「付款」17 条（用一个假的 Stripe，事件真签名）。
- 换成正式钥匙以后，沙盒的 webhook 还会打过来：hub 认得出是另一个模式的，回个收到就不管了。

## 各个对话要做的

- **平台 · 会员（正式收钱之前必须做完，2026-11-29 加）**：按上面改过的退款，照 BC 订阅新规做三件事。① 年付续费前 30 到 60 天发中英文通知（续费日期、价格、怎么取消、门户链接）：Stripe 自带的续费提醒只有英文、不能改，所以用 `invoice.upcoming`（后台「Upcoming renewal events」设到 30 天以上）加 Resend 自己发，月付不发；② 门户里取消要随时可以做、不收费（现在的门户设置核对一遍）；③ 续费以后才取消的要退款：在取消的 webhook 里按律师定的金额自动退，或者先列进后台让 Steve 点。做完在这里写一行，再做第 3 步。
- **12-12 以后，所有工具都不用接计次。** 只有做 AI 功能的对话在 AI 每跑一次之前 `use(uid, "ai")`；12-22 起只有会员和站长过得去，没登录的人看到入口。
- **还没收进会员的 AI（12-22 查过整个仓库）**：① ~~两清读小票~~（12-22 接好了：`tools/split/src/server/member.ts`，不是会员的照样存照片、自己打金额）；② ~~AI 画头像~~（12-22 收进来了：会员一个月最多 20 张，`hub.ts` 的 `mayDraw`；许的愿上线了的人也能画，答应过他们限量服饰）；③ 温村好物的 AI 写商品（`tools/tuan/src/server/claude.ts`）。玩什么用 AI 整理活动是网站自己的活，不算。
- ~~工具 · 两清：开新账本之前 `use(uid, "split")`……~~（12-12 作废，两清不计次）
- 工具 · 随便：先改成认主站账号（两清和跟一单已经这样），Google 登录留一个月过渡。~~开一桌之前 `use(uid, "suibian")`~~（12-12 作废，开桌不计次）
- 工具 · 跟一单：申请开店和店铺营业都要会员（`status(uid).member` 不为 null，或者 `master`）。现在开着的店从上线那天起免费 30 天。会员到期，店暂停接单，不删东西；续了就恢复。原来手记月费的 `fee_log` 和 A3 的「月费到期自动暂停」改成跟着会员走。
- 工具 · MoneyLens：不用接计次（12-12 作废了导入计次）。以后有 AI 功能，跑之前 `use(uid, "ai")`；计次只记次数，账单内容照旧只在用户自己的库里。
- 平台 · 账号与头像：知会。会员在 hub 里，后台能送会员（现在在「用户」里点人送），`/api/me` 多了 `member`，公开资料多了 `member: true`。房间里座位上的头像还没有小皇冠（要动协议，以后再说）。
- 玩什么：不用做。
