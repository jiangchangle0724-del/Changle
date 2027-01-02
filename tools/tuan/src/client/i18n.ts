// Every word a person reads, in Chinese and in English. The language is the one this phone last
// chose here; else Chinese inside WeChat, whatever language the phone is in (Steve, 2026-11-14:
// group buys are passed around in WeChat groups); else the phone's own. The switch at the top
// right changes it at any time. What a merchant wrote (names, notes, how to pay) comes with its
// translation where it's in the other language (`said`, below; T82), a tap from how they wrote it.
//
// These are the words a buyer's pages use (the merchant's pages use some too); the ones only the
// merchant's pages use come with those pages (src/client/i18n-my.ts), so a buyer never downloads
// them.
import { clockOf, slotText, spanOf, timeText, weekdayOf } from "../engine/slots";
import { roundedCount } from "../engine/hot";
import { amountIn, unitNames } from "../engine/label";
import { weighed, type OrderStatus, type Unit } from "../engine/types";
import { plainDollars } from "../engine/money";
import type { BuyerOrder } from "../api";
import type { InviteTerms } from "../engine/invite";
import type { MY_STRINGS } from "./i18n-my";
import type { SELL_STRINGS } from "./i18n-sell";
import type { BOOK_STRINGS } from "./i18n-book";
import type { CUSTOM_STRINGS } from "./i18n-custom";
import type { LINE_STRINGS } from "./i18n-line";
import type { PRESENT_STRINGS } from "./i18n-present";
import type { PARTY_STRINGS } from "./i18n-party";
import type { REFER_STRINGS } from "./i18n-refer";
import type { REPORT_STRINGS } from "./i18n-report";
import type { FILE_STRINGS } from "./i18n-file";
import type { MOMENT_STRINGS } from "./i18n-moments";
import type { SHORT_STRINGS } from "./i18n-short";
import type { MAKE_STRINGS } from "./i18n-make";
import type { RUN_STRINGS } from "./i18n-run";
import type { SCREEN_STRINGS } from "./i18n-screen";
import type { TABLE_STRINGS } from "./i18n-table";
import type { HALL_STRINGS } from "./i18n-hall";
import type { INSTALL_STRINGS } from "./i18n-install";
import type { PASTE_STRINGS } from "./i18n-paste";
import type { GIVE_STRINGS } from "./i18n-give";
import type { LABEL_STRINGS } from "./i18n-labels";
import type { WRITE_STRINGS } from "./i18n-write";
import type { CHAIN_STRINGS } from "./i18n-chain";
import type { OWE_STRINGS } from "./i18n-owe";
import type { BILL_STRINGS } from "./i18n-bill";
import type { COST_STRINGS } from "./i18n-cost";
import type { PREP_STRINGS } from "./i18n-prep";
import type { WEEK_STRINGS } from "./i18n-week";
import type { TALK_STRINGS } from "./i18n-talk";
import { lookingAt } from "./look";
import { inLang, langOf, LISTED } from "../engine/words";
import { nowish } from "./now";

export type Lang = "zh" | "en";

const STRINGS = {
  findDay: { zh: "日期", en: "Day" },
  findArea: { zh: "区域", en: "Area" },
  findMethod: { zh: "取货方式", en: "Method" },
  anyDay: { zh: "任何一天", en: "Any day" },
  anyArea: { zh: "任何区域", en: "Any area" },
  eitherWay: { zh: "自提或送货", en: "Pickup or delivery" },
  clearFind: { zh: "清除", en: "Clear" },
  askTimes: { zh: "取货时间问店家", en: "Ask the shop for pickup times" },
  noPickupMatch: { zh: "没有符合条件的商品，换个条件试试。", en: "No goods match. Try changing your filters." },
  pickupAt: { zh: "{when} 可取", en: "{when} pickup" },
  spotsLeft: { zh: "还可约 {n} 单", en: "{n} slot(s) left" },
  orderBefore: { zh: "下单截止 {when}", en: "Order by {when}" },
  privacyLink: { zh: "隐私说明", en: "Privacy" },
  privacyTitle: { zh: "隐私说明", en: "Privacy" },
  privacyCount: { zh: "我们统计页面浏览、搜索次数和结果数、加购物车、结算、下单（商品金额向下取整到十元）、收藏店铺、分享、播放开店视频和点击开店，还有首页「为你推荐」最前面的商品、「类似商品」里推广的商品被看到和点开几次，结算前「再加点什么？」那一页出现几次、几次加了东西。我们还记录随机生成的设备和会话编号、城市、语言和访问来源。", en: "We count page views, searches and result counts, cart additions, checkouts, orders (goods rounded down to $10), saved shops, shares, video plays and taps to open a shop, and how often the goods at the front of For you on home, and the promoted ones under a similar good, are seen and opened, and how often the page before checkout comes up and something is added there. We also record random device and session IDs, city, language and how you arrived." },
  privacyOrders: { zh: "搜索词与访问记录分开保存 30 天，不向任何人显示谁搜过什么。疑似电话号码、邮箱、地址或订单码的词一律不保存，不写入地址栏或最近搜索，也不发给 Claude。其他词可能交给 Claude 查找近义词，至少有 5 台设备搜过才会列在增长报告里。过滤可能遗漏，请勿搜索个人信息。订单、预约和排队取号会另行保留你填写的内容，方便店家交货和叫你。登录下单时，订单还会记着是哪个 changle.ca 账号下的，换了手机才找得到；店家看不到这个账号。", en: "We keep search terms separately from visits for 30 days. We never show anyone who searched for what. We never save terms that look like phone numbers, email addresses, street addresses or order codes, put them in the address bar or recent searches, or send them to Claude. We may send other terms to Claude for synonyms. Only terms searched on at least 5 devices appear in growth reports. The filter can miss details, so keep personal information out of searches. Orders, bookings and numbers in a line separately keep what you enter, so the shop can deliver or call you. An order placed while signed in also keeps which changle.ca account it's from, so you can find it on another phone. The shop doesn't see that account." },
  privacySeen: { zh: "你最近看过的商品只记在这台手机上，留一个月，在「我的」里随时可以清除。打开「我的」时，我们查一下它们现在的价钱和有没有货，不记是谁查的。你下过的单，还有每家店最近一单里有什么，也存在这台手机上，下次可以照着再来一份。写到一半没发出去的（留言、评价、下单时填的），也只留在这台手机上，发出去就删，没发的两天后删。", en: "The items you viewed are remembered on this phone alone, for a month, and you can clear them in Me at any time. When you open Me, we look up what they cost now and whether they're in stock, and don't note who asked. Your orders, and what was in the latest one at each shop, are kept on this phone too, so you can have the same again. What you've started writing and haven't sent (a message, a review, what you fill in at checkout) stays on this phone alone, and is deleted once it's sent, or after two days." },
  privacyOwn: { zh: "登录以后下的单，姓名、微信、地址、留言和照片只有下单的账号和那家店看得到。别人有订单号和电话后四位，只看得到单子到哪一步、买了什么。", en: "On an order placed while signed in, the name, WeChat, address, messages and photos are shown to that account and the shop alone. The code and the last four digits show anyone else only where it stands and what's in it." },
  privacyPhotos: { zh: "售后照片只有买家和有处理权限的本店成员看得到。旧照片的原链接仍可访问。", en: "Only the buyer and shop members with handling rights can see problem photos. Old photo links still work." },
  privacyCustom: { zh: "定制时你发的图和留言，只有你和那家店看得到，也不会交给 AI。图片 13 个月后自动删除。", en: "The pictures and messages you send for something made to order are seen by you and that shop alone, and never go to an AI. Pictures are deleted after 13 months." },
  privacyTalk: { zh: "你和店家在订单上的留言和图片，只有你和那家店看得到，不翻译，也不会交给 AI。最后一句写下 180 天后，连图片一起自动删除。", en: "What you and a shop write and send each other on an order, pictures too, is seen by the two of you alone. It isn't translated and never goes to an AI, and all of it is deleted 180 days after the last message." },
  privacyDoor: { zh: "有的店只写大概位置。它的具体门牌只给确认过的客人看，写在他自己的票上，取完货或结束后就不再显示。门牌不翻译，不进搜索，也不会交给 AI。", en: "Some shops show only a rough area. Their exact address appears on the ticket of someone they've said yes to, until it's picked up or over. It's never translated, searched or sent to an AI." },
  privacyRun: { zh: "商家送货时，路线的顺序只按邮编前三位排，地址不会为此交给地图公司；司机自己点「导航」才会打开他手机上的地图。你能看到前面还有几家，看不到是谁家。每趟的记录 60 天后删掉。", en: "When a shop delivers, stops are put in order by the first three characters of each postal code; no address goes to a map company for that. Only when the driver taps Directions does their own phone's map open it. You see how many stops are before yours, never whose. A run's record is deleted after 60 days." },
  privacyPresent: { zh: "送礼物时，拿到链接的人看得到你的称呼、卡片和里面有什么，看不到价钱。收礼的人留的电话、地址和留言只给店家看，你看不到。卡片不翻译，也不会交给 AI。没人收的礼物最多放 14 天，过后 30 天删掉。", en: "When you send a gift, anyone with its link sees your name, the card and what's inside, but not what it cost. The number, address and note left by whoever accepts it are for the shop alone; you don't see them. The card isn't translated and never goes to an AI. A gift nobody accepts is held for 14 days at most and deleted 30 days after that." },
  privacyParty: { zh: "一起点的时候，拿到链接的人看得到每个人写的称呼、点了什么、要付多少；店家看得到称呼和各人点的东西，好分开装。结账的人的电话和地址只给店家看。称呼不翻译，也不会交给 AI。没下单的 30 天后删掉，下了单的 60 天后连称呼一起删掉。", en: "When people order together, anyone with the link sees the name each of them gave, what they picked and what they owe. The shop sees the names and who picked what, to pack it by person. The phone number and address of whoever checks out go to the shop alone. The names aren't translated and never go to an AI. One that's never ordered is deleted after 30 days, and after an order the names are deleted after 60." },
  privacyWait: { zh: "点了「到货告诉我」，我们只记这台手机的通知地址和是哪样商品，不记你是谁。商家只看到有几个人在等。通知过、你取消了，或者满 90 天，就删掉。预约时点「有位告诉我」也一样，只记你等的是哪家店、哪个时间，过后一天之内删掉。", en: "When you ask to hear that an item is back, we keep only where this phone can be told and which item, not who you are. The shop sees how many are waiting. It's deleted once you're told, if you change your mind, or after 90 days. The same goes for asking to hear when a booking time opens up: only which shop and what time, deleted within a day after it." },
  privacyPromo: { zh: "订单通知不含优惠推送。每家店的优惠默认关闭，在「我的」单独开启或关闭「这家店的优惠」。我们记录同意和撤回时间。关闭后仍可看券，也不影响订单通知和提醒。", en: "Order alerts exclude offers. Offers start off for each shop. Switch This shop’s offers on or off in Me. We record when you opt in and withdraw. You can still see coupons and receive order updates and reminders." },
  privacyWords: { zh: "店铺资料、商品，还有公开的评价和问答，会交给 Claude 翻译，让用另一种语言的人也看得懂。交出去的只有这些文字，不含你的姓名、电话、地址和订单。", en: "We send what shops write, and public reviews and questions, to Claude to translate, so people can read them in the other language. Only those words go. Your name, number, address and order never do." },
  privacyKeep: { zh: "其他统计数据只存在我们自己的服务器上，保留 180 天。我们不向其他人提供这些数据，也不出售任何信息。", en: "We keep other analytics on our own server for 180 days. We never share these records with others or sell any information." },
  privacyCookie: { zh: "为了翻页时不闪白，我们在这台手机上存一个小标记（cookie），只写它已经有了哪几页的程序文件、往回翻时能不能把原来那页留着。里面没有你的信息，也不用来统计，7 天后失效。", en: "So that pages don't flash white as they turn, a small cookie on this phone says which pages' program files it already has, and that it can keep a page to go back to. It holds nothing about you, isn't used for counting, and expires after 7 days." },
  privacyFaults: { zh: "页面在你手机上出错时，我们记下是哪种错、出在我们哪段程序、哪一类页面、什么浏览器，和当天一共几次，好去修。不记是谁，也不记页面上的内容，30 天后删掉。", en: "When a page breaks on your phone, we note what kind of error it was, where in our own code, on which kind of page, in which browser and how many times that day, so it can be mended. Never who, nor what was on the page. It's deleted after 30 days." },
  privacyStop: { zh: "要停止统计，请在浏览器的隐私设置里开启 Global Privacy Control（全球隐私控制）或「请勿跟踪」。如有疑问，请联系：", en: "To stop counting, turn on Global Privacy Control or Do Not Track in your browser's privacy settings. Contact us at" },
  brand: { zh: "温村好物", en: "Van Finds" },
  brandShop: { zh: "温村好物商家", en: "Van Finds Shop" },
  /** changle.ca's front page */
  hall: { zh: "大厅", en: "Home" },
  toHall: { zh: "回大厅", en: "Back to changle.ca's home page" },
  switchLang: { zh: "English", en: "中文" },
  close: { zh: "关闭", en: "Close" },
  loading: { zh: "正在打开", en: "Opening" },
  retry: { zh: "再试一次", en: "Try again" },
  copyShort: { zh: "复制", en: "Copy" },
  copyCode: { zh: "复制订单号", en: "Copy order number" },
  copyEmail: { zh: "复制收款邮箱", en: "Copy the email" },
  copyPay: { zh: "复制付款方式", en: "Copy this" },
  payCash: { zh: "现金", en: "Cash" },
  payEtransfer: { zh: "e-Transfer", en: "e-Transfer" },
  payWechat: { zh: "微信支付", en: "WeChat Pay" },
  payAlipay: { zh: "支付宝", en: "Alipay" },
  payCard: { zh: "刷卡", en: "Card" },
  payCardFee: { zh: "刷卡另收 {fee}%", en: "Card adds {fee}%" },
  copyEtransfer: { zh: "复制收款邮箱", en: "Copy the e-Transfer email" },
  writeEmail: { zh: "发邮件", en: "Email" },
  permitsNote: { zh: "店家自己填写，温村好物没有核实。", en: "As the shop states them; Van Finds hasn't checked them." },
  permitHealth: { zh: "卫生局营业许可", en: "Health operating permit" },
  permitMarket: { zh: "市集或活动食品许可", en: "Market or event food permit" },
  permitFoodsafe: { zh: "FOODSAFE 食品安全证书", en: "FOODSAFE certificate" },
  permitSfc: { zh: "联邦 SFC 食品许可（CFIA）", en: "Safe Food for Canadians licence (CFIA)" },
  permitFarmgate: { zh: "农场屠宰许可（Farmgate / Farmgate Plus）", en: "Farmgate or Farmgate Plus licence" },
  permitSmalllot: { zh: "鸡蛋或鸡肉小批量许可（BC Egg / BC Chicken）", en: "BC Egg or BC Chicken small lot permit" },
  permitBees: { zh: "养蜂登记（BC）", en: "BC beekeeper registration" },
  permitOrganic: { zh: "有机认证", en: "Certified organic" },
  permitBusiness: { zh: "市政府营业执照", en: "City business licence" },
  permitLiquor: { zh: "酒牌（BC 省）", en: "BC liquor licence" },
  permitPersonal: { zh: "美容美发卫生批准（卫生局）", en: "Health approval for personal services" },
  permitCosmetic: { zh: "化妆品通报（加拿大卫生部）", en: "Health Canada cosmetic notification" },
  permitOther: { zh: "其他", en: "Other" },
  copyContact: { zh: "复制联系方式", en: "Copy this" },
  copied: { zh: "复制好了", en: "Copied" },
  copyByHand: { zh: "按住下面这一行，全选再复制", en: "Press and hold the line below, select all, and copy" },
  orderPending: { zh: "刚才那一单可能已经下好了", en: "Your last order may have gone through" },
  brokenTitle: { zh: "这一页没打开好", en: "This page didn't open right" },
  brokenBody: { zh: "是我们的问题，已经记下来了。先再试一次。", en: "That's on us, and it's been noted. Try once more." },
  brokenFront: { zh: "回首页", en: "Go to the front" },
  netDown: { zh: "连不上，看看网络再试一次", en: "Can't connect. Check the network and try again." },
  failed: { zh: "出了点问题，稍后再试", en: "Something went wrong. Try again in a moment." },
  limit: { zh: "这个网络今天试得太多了，明天再来", en: "Too many tries from this network today. Come back tomorrow." },

  // ---------- home ----------
  homeWish: { zh: "希望这个免费的小平台，能帮你筑梦。", en: "Free, and here to help you build your dream." },
  homeLine: { zh: "下单后直接付给店家。", en: "Order, then pay the shop." },
  // what stands at the front of 为你推荐, and its last tile (ui/Top.tsx)
  topPlace: { zh: "卖得第 {n} 好", en: "No. {n} best seller" },
  topBought: { zh: "{n} 人买过", en: "{n} bought" },
  topAd: { zh: "推广", en: "Promoted" },
  // under a good on its own page (ui/Near.tsx)
  nearTitle: { zh: "类似商品 · 为你推荐", en: "Similar goods, picked for you" },
  nearForYou: { zh: "为你推荐", en: "Picked for you" },
  nearExample: { zh: "示例：前 4 个当作商家推广的，都标着「推广」；后 2 个没推广，挑最像的。", en: "An example: the first 4 stand in for goods their shops promote, each marked Promoted. The last 2 aren't promoted, just the most alike." },
  nearExampleFew: { zh: "示例店不多，没有真的像的，先摆个样子：前 4 个当作商家推广的，都标着「推广」；后 2 个没推广。", en: "Too few example shops for a real match, so this shows how it looks: the first 4 stand in for goods their shops promote, each marked Promoted. The last 2 aren't promoted." },
  topExample: { zh: "示例", en: "Example" },
  topYours: { zh: "放你的商品", en: "Put yours here" },
  topYoursLine: { zh: "开店就能放，免费", en: "Open a shop, free" },
  homeWhen: { zh: "哪天取？", en: "Which day?" },
  dayAny: { zh: "都行", en: "Any" },
  // a group buy's ticket on home: a word over each fact on its stub
  stubCloses: { zh: "截单", en: "Closes" },
  stubOpens: { zh: "开团", en: "Opens" },
  stubPickup: { zh: "取货", en: "Pickup" },
  stubDelivery: { zh: "送货", en: "Delivery" },
  stubJoined: { zh: "已跟团", en: "Joined" },
  stubGoods: { zh: "商品", en: "Goods" },
  stubPlaces: { zh: "{n} 处可选", en: "{n} place(s)" },
  stubAreas: { zh: "{n} 个区", en: "{n} area(s)" },
  stubOrders: { zh: "{n} 单", en: "{n} order(s)" },
  stubKinds: { zh: "{n} 样", en: "{n}" },
  homeTitle: { zh: "大温小店的好东西", en: "Good things from small shops nearby" },
  homeSearch: { zh: "搜店、商品或者团购", en: "Search shops and goods" },
  searching: { zh: "搜索中…", en: "Searching…" },
  searchFailed: { zh: "没搜成，检查一下网络", en: "The search didn't go through. Check your connection." },
  searchGoods: { zh: "找到的商品", en: "Items found" },
  searchAlso: { zh: "也帮你找了：{terms}", en: "Also searched: {terms}" },
  searchGroup: { zh: "团购", en: "group buy" },
  searchMore: { zh: "先列出最相关的 {n} 样，多打几个字能找得更准。", en: "The {n} closest matches. Add a word to narrow it down." },
  searchRecent: { zh: "最近搜过", en: "Recent searches" },
  toTop: { zh: "回到顶部", en: "Back to top" },
  partsAll: { zh: "全部分类", en: "All sections" },
  searchClear: { zh: "清除", en: "Clear" },
  homeKinds: { zh: "按种类看", en: "By kind" },
  homeAll: { zh: "全部", en: "All" },
  homeOpen: { zh: "正在团购", en: "Group buys open now" },
  homeDeck: { zh: "团购", en: "Group buys" },
  homeNone: { zh: "还没有开张的小店。小店开张以后会出现在这里。", en: "No shops are open yet. They'll show up here once they are." },
  homeNothing: { zh: "没有找到。换个词试试。", en: "Nothing found. Try another word." },
  homeSeeAll: { zh: "看全部商品", en: "See all goods" },
  // 全部商品, home's list that goes on (ui/AllGoods.tsx, T129)
  homeAllGoods: { zh: "全部商品", en: "All goods" },
  homeNoGoods: { zh: "还没有商品。到「商家」看看有哪些店。", en: "Nothing here yet. See who's in Shops." },
  allSeen: { zh: "都在这儿了。", en: "That's all of it." },
  allToShops: { zh: "去看看这些店", en: "See the shops" },
  // 商家 (ui/Shops.tsx, T129)
  shopsMine: { zh: "我的店", en: "My shop" },
  shopsSearch: { zh: "搜店名，或者想买的东西", en: "A shop, or what you're after" },
  shopsHas: { zh: "只看这样的店", en: "Only shops with" },
  shopsFree: { zh: "现在有位", en: "Free now" },
  shopsNothing: { zh: "没有这样的店。", en: "No shops like that." },
  shopsAll: { zh: "看全部的店", en: "See all the shops" },
  homeShops: { zh: "小店", en: "Shops" },
  homeAnd: { zh: "、", en: ", " },
  homeFree: { zh: "满 {amount} 免运费", en: "Free delivery from {amount}" },
  homeCta: { zh: "在大温做小生意？", en: "Run a small business in Greater Vancouver?" },
  homeCtaLine: { zh: "在温村好物开一家店：装修店铺、展示商品、开团购，都在手机上，不抽成。", en: "Open a shop on Van Finds: dress your page, show your goods, run group buys, all on your phone, and no cut." },
  homeCtaButton: { zh: "看看怎么开店", en: "See how it works" },
  myOrders: { zh: "订单", en: "Orders" },
  findOrder: { zh: "用订单号查单", en: "Look up an order" },
  findHint: { zh: "订单号是 6 位，在你下单后的那一页上。", en: "The code has 6 characters. It's on the page you saw after ordering." },
  codeLabel: { zh: "订单号", en: "Order code" },
  open: { zh: "打开", en: "Open" },
  footMoney: { zh: "钱直接付给商家，本站不经手，也不抽成。", en: "You pay the merchant directly. This site never touches the money and takes no cut." },
  look: { zh: "看大图：{name}", en: "See the photo: {name}" },
  pickWeight: { zh: "选重量", en: "Choose the weight" },
  changeWeight: { zh: "已选 {qty} · 改重量", en: "{qty} · change the weight" },
  details: { zh: "详情：{name}", en: "Details: {name}" },
  noteMore: { zh: "展开全部", en: "Show all" },
  noteLess: { zh: "收起", en: "Show less" },
  joinedSee: { zh: "，看名单", en: ", see the list" },
  joinedCount: { zh: "{n} 单跟团", en: "{n} joined" },
  rpShop: { zh: "这家店有问题？告诉温村好物", en: "Report this shop" },
  rpGood: { zh: "这样东西有问题？告诉温村好物", en: "Report this item" },
  rpSilent: { zh: "店家两天没回？告诉温村好物", en: "No answer in two days? Tell Van Finds" },
  privacyTold: { zh: "你告诉温村好物哪家店有问题，写的话和留的联系方式只有温村好物的人看得到，店家看不到，半年后删掉。", en: "If you tell Van Finds that something's wrong with a shop, only Van Finds reads what you write and how to reach you. The shop doesn't. It's deleted after six months." },
  footOpen: { zh: "想开一家自己的小店？温村好物不抽成", en: "Want a shop of your own? Van Finds takes no cut" },
  notFoundTitle: { zh: "没有这一页", en: "No such page" },
  notFoundBody: { zh: "链接可能不全。回到商家发的那条消息，再点一次。", en: "The link may be incomplete. Go back to the merchant's message and tap it again." },

  // ---------- a group buy ----------
  goneTitle: { zh: "找不到这个团", en: "Can't find this group buy" },
  goneBody: { zh: "链接可能不全，或者商家还没开团。", en: "The link may be incomplete, or the merchant hasn't opened it yet." },
  closesAt: { zh: "截单 {when}", en: "Closes {when}" },
  closesIn: { zh: "还剩 {left}", en: "{left} left" },
  closed: { zh: "已截单", en: "Closed" },
  closedLine: { zh: "这个团已经截单，不再接新订单。", en: "This group buy has closed and takes no more orders." },
  weeklyTag: { zh: "每周都开", en: "Every week" },
  nextOn: { zh: "下一团开着", en: "The next one is open" },
  nextSoon: { zh: "下一团 {when} 开", en: "The next one opens {when}" },
  nextShop: { zh: "去店里看看现在卖什么", en: "See what the shop sells now" },
  nextAny: { zh: "每周都开，下一团马上就来", en: "There's one every week. The next is on its way" },
  paused: { zh: "暂停接单", en: "Not taking orders" },
  opensSoon: { zh: "即将开团", en: "Opening soon" },
  opensAt: { zh: "{when} 开团", en: "Opens {when}" },
  opensIn: { zh: "还有 {left}", en: "In {left}" },
  opensAny: { zh: "马上开团", en: "Opening any moment" },
  opensLine: { zh: "还没开始接单，可以先看看商品和价格。到点这一页会自己打开。", en: "Not taking orders yet. Have a look at the goods and prices. This page opens by itself at that time." },
  opensWechat: { zh: "还没开始接单。想要开团提醒：点右上角的「…」，选「在浏览器打开」。", en: "Not taking orders yet. For a reminder, tap ··· at the top right and choose Open in Browser." },
  opensRemind: { zh: "开团提醒我", en: "Remind me" },
  directions: { zh: "怎么去", en: "Directions" },
  opensCalendar: { zh: "加到日历", en: "Add to calendar" },
  doorLabel: { zh: "具体地址，只有你看得到", en: "Exact address, shown only to you" },
  doorCopy: { zh: "复制地址", en: "Copy the address" },
  doorSoon: { zh: "具体地址：店家确认后，会写在这里", en: "Exact address: it shows here once the shop confirms" },
  doorAtOnce: { zh: "具体地址会写在你的票上", en: "The exact address comes on your ticket" },
  doorLater: { zh: "具体地址会写在你的票上，店家确认后就能看到", en: "The exact address comes on your ticket, once the shop confirms" },
  opensNowSaid: { zh: "开团了，可以下单了。", en: "It's open. You can order now." },
  homeSoon: { zh: "即将开团", en: "Opening soon" },
  pausedLine: { zh: "这家店现在不接单。", en: "This shop isn't taking orders right now." },
  days: { zh: "{n} 天", en: "{n}d" },
  hours: { zh: "{n} 小时", en: "{n}h" },
  minutes: { zh: "{n} 分钟", en: "{n}m" },
  howToGet: { zh: "怎么拿", en: "Pickup and delivery" },
  pickup: { zh: "自提", en: "Pickup" },
  delivery: { zh: "送货", en: "Delivery" },
  post: { zh: "邮寄", en: "By post" },
  postCount: { zh: "可邮寄", en: "post" },
  // 取货票 (Slip.tsx): when and where, on a shop's page and its goods'
  slipFrom: { zh: "最早 {time} 可取", en: "Pickup from {time}" },
  slipSpan: { zh: "{from}–{to} 可取", en: "Pickup {from}–{to}" },
  slipDoorSpan: { zh: "{from}–{to} 送到", en: "Delivery {from}–{to}" },
  slipDoorFrom: { zh: "最早 {time} 送到", en: "Delivery from {time}" },
  slipMore: { zh: "另有 {n} 处", en: "+{n} more" },
  slipDoorToo: { zh: "也送货", en: "delivery too" },
  // (a shop's card on home, where it says neither a day nor an area)
  storePlaces: { zh: "{n} 处自提", en: "{n} pickup point(s)" },
  storeDoor: { zh: "送货上门", en: "Delivery" },
  postLabel: { zh: "怎么寄", en: "How it's sent" },
  postAddressLabel: { zh: "邮寄地址", en: "Mailing address" },
  postAddressPlaceholder: { zh: "门牌号、街道、城市、省、邮编", en: "Number, street, city, province, postal code" },
  needPost: { zh: "请选怎么寄", en: "Choose how it's sent" },
  needPostcode: { zh: "请把邮编写上，比如 V5K 0A1", en: "Add the postal code, e.g. V5K 0A1" },
  postFee: { zh: "邮费", en: "Postage" },
  trackSent: { zh: "寄出", en: "Sent" },
  trackLabel: { zh: "快递单号", en: "Tracking" },
  trackCopy: { zh: "复制单号", en: "Copy the number" },
  minLine: { zh: "满 {m} 起送", en: "from {m} of goods" },
  feeLine: { zh: "运费 {m}", en: "{m} delivery" },
  freeFromLine: { zh: "满 {m} 免运费", en: "free from {m}" },
  freeLine: { zh: "免运费", en: "free delivery" },
  postFeeLine: { zh: "邮费 {m}", en: "{m} postage" },
  postFreeFromLine: { zh: "满 {m} 包邮", en: "free postage from {m}" },
  postFreeLine: { zh: "包邮", en: "free postage" },
  all: { zh: "全部", en: "All" },
  left: { zh: "还剩 {n}", en: "{n} left" },
  soldOut: { zh: "卖完了", en: "Sold out" },
  perBuyer: { zh: "每人限 {n}", en: "{n} each at most" },
  perBuyerDay: { zh: "每人每天最多 {n}", en: "{n} per person a day" },
  caseSize: { zh: "整箱进货，一箱 {n}", en: "Comes in cases of {n}" },
  caseShort: { zh: "这一箱还差 {n}", en: "{n} more fills this case" },
  caseNext: { zh: "已凑满 {full} 箱，下一箱还差 {n}", en: "{full} full, {n} more fills the next" },
  caseFull: { zh: "刚好凑满 {n} 箱", en: "Exactly {n} full case(s)" },
  caseYou: { zh: "算上你的", en: "With yours" },
  arrivedTitle: { zh: "货到了", en: "The goods are in" },
  showPickup: { zh: "看取货码", en: "Show pickup code" },
  showAtPickup: { zh: "取货时出示", en: "Show at pickup" },
  // 取货票 (Ticket.tsx): an order as a ticket, and what's stamped on it in the end
  ticketLabel: { zh: "取货票 {code}", en: "Ticket {code}" },
  stampPicked: { zh: "已取货", en: "Picked up" },
  stampGot: { zh: "已收到", en: "Received" },
  stageConfirmed: { zh: "已确认，等到货", en: "Confirmed. Waiting for items" },
  stagePaid: { zh: "已付款", en: "Paid" },
  inviteShop: { zh: "邀请朋友逛这家店", en: "Invite a friend to this shop" },
  inviteShopNone: { zh: "把这家店发给朋友，从你的链接下的单会显示在这里", en: "Share this shop with friends. Orders from your link show here." },
  inviteValid: { zh: "领券后 {n} 天内有效", en: "Valid for {n} day(s) after issue" },
  savedHere: { zh: "只存在这台手机上", en: "Saved on this device" },
  removeGood: { zh: "取消收藏：{name}", en: "Remove from saved items: {name}" },
  pickupCodeTitle: { zh: "取货码", en: "Pickup code" },
  hereTitle: { zh: "到了取货点？", en: "At the pickup point?" },
  hereLine: { zh: "点一下，店家马上知道；看过后这里会显示。", en: "Tap and the shop knows at once. You’ll see here when they’ve seen it." },
  hereNoteLabel: { zh: "怎么找到你", en: "How to find you" },
  hereNoteHint: { zh: "怎么找到你，比如：白色车（选填）", en: "How to find you, e.g. white car (optional)" },
  hereButton: { zh: "我到了", en: "I'm here" },
  hereSent: { zh: "已告诉店家", en: "Shop told" },
  hereSeen: { zh: "店家看到了", en: "Shop has seen it" },
  hereDone: { zh: "已交付", en: "Handed over" },
  gotParcel: { zh: "收到了", en: "Got it" },
  parcelDelivered: { zh: "已签收", en: "Delivered" },
  hereSaid: { zh: "已告诉店家", en: "Shop told" },
  hereJust: { zh: "刚刚", en: "Just now" },
  hereAgo: { zh: "{n} 分钟前", en: "{n} min ago" },
  hereAgain: { zh: "再提醒一次", en: "Remind again" },
  hereHanded: { zh: "这一单已经交到你手上了", en: "This order is already in your hands" },
  pickupCodeLine: { zh: "商家用手机相机扫一下，就找到你这一单。", en: "The merchant scans it with their phone's camera to find your order." },
  caseAbout: { zh: "商家按整箱进这样东西，一箱 {size}。大家的订单一起凑满一箱；截单时最后一箱没凑满的话，商家会跟你联系。", en: "The merchant gets this by the case, {size} a case. Everyone's orders fill it together; if the last case isn't full when orders close, the merchant will be in touch." },
  leastLine: { zh: "{n} 起", en: "from {n}" },
  allergens: { zh: "含：{a}", en: "Contains: {a}" },
  // 商家的话 (T82): what a merchant wrote, shown in the reader's language
  saySaid: { zh: "已从英文翻译", en: "Translated from Chinese" },
  sayOriginal: { zh: "看原文", en: "See original" },
  sayWritten: { zh: "店家写的原文", en: "As the shop wrote it" },
  sayAgain: { zh: "看翻译", en: "Translate" },
  sayOwn: { zh: "店家原文：", en: "In the shop's words:" },
  addUnit: { zh: "加一{unit}", en: "Add one {unit}" },
  add: { zh: "加一份 {name}", en: "Add one {name}" },
  less: { zh: "减少 {name}", en: "Less {name}" },
  more: { zh: "增加 {name}", en: "More {name}" },
  picQty: { zh: "改数量 {name}", en: "Change how many: {name}" },
  choose: { zh: "选重量：{name}", en: "Choose a weight: {name}" },
  chooseMore: { zh: "看详情", en: "See more about it" },
  optsLabel: { zh: "选规格：{name}", en: "Choose an option: {name}" },
  packUnit: { zh: " / {unit} · {pack}", en: " per {unit} · {pack}" },
  packEach: { zh: " / 个 · {pack}", en: " each · {pack}" },
  packFrom: { zh: "{m} 起 / {unit} · {pack}", en: "From {m} per {unit} · {pack}" },
  packFromEach: { zh: "{m} 起 / 个 · {pack}", en: "From {m} each · {pack}" },
  priceFrom: { zh: "{m} 起 / {unit}", en: "From {m} / {unit}" },
  byWeight: { zh: "按重量称重，下单是预估，称重后多退少补。", en: "Sold by weight. The order is an estimate; you pay what the scale says." },
  estimate: { zh: "预估", en: "about" },
  buyNow: { zh: "立即购买", en: "Buy now" },
  changePoint: { zh: "换一个", en: "Change" },
  addToCart: { zh: "加入 · {m}", en: "Add · {m}" },
  update: { zh: "更新 · {m}", en: "Update · {m}" },
  remove: { zh: "不要了", en: "Remove" },
  roster: { zh: "接龙名单", en: "Who's in" },
  rosterCount: { zh: "已有 {n} 单", en: "{n} order(s) so far" },
  rosterEmpty: { zh: "还没有人下单，你来第一单。", en: "Nobody yet. Be the first." },
  rosterRow: { zh: "{n} 件", en: "{n} item(s)" },
  rosterAnon: { zh: "一位买家", en: "A buyer" },
  rosterMore: { zh: "展开全部 {n} 单", en: "Show all {n}" },
  rosterLast: { zh: "看最近 {n} 单", en: "Show the last {n}" },
  contact: { zh: "联系商家", en: "Contact" },
  payUnsaid: { zh: "店家还没写怎么收款，付之前先问一声。", en: "The shop hasn't said how to pay yet: ask before you send anything." },
  howToPay: { zh: "怎么付款", en: "How to pay" },
  permit: { zh: "许可", en: "Permit" },
  shopPast: { zh: "开过的团", en: "Earlier group buys" },
  shopGoneTitle: { zh: "没有这家店", en: "No such shop" },
  shopGoneBody: { zh: "地址可能抄错了，或者这家店还没开张。", en: "The address may be mistyped, or the shop isn't open yet." },
  shopMore: { zh: "这家店的其他团", en: "This shop's other group buys" },
  kindLeader: { zh: "团长", en: "Group buys" },
  kindKitchen: { zh: "私厨", en: "Home kitchen" },
  kindFarm: { zh: "农场", en: "Farm" },
  kindBakery: { zh: "烘焙甜点", en: "Bakes & sweets" },
  kindHandmade: { zh: "手作饰品", en: "Handmade" },
  kindCare: { zh: "手工皂·护肤", en: "Soap & care" },
  kindPlay: { zh: "玩乐场地", en: "Places to play" },
  kindSalon: { zh: "美容美发", en: "Beauty & hair" },
  kindOther: { zh: "其他好物", en: "Other finds" },
  shopGoods: { zh: "店里的商品", en: "Our goods" },
  shopHot: { zh: "热卖", en: "Popular" },
  wasLabel: { zh: "原价", en: "was" },
  pictureOf: { zh: "{name}，第 {n} 张，共 {of} 张", en: "{name}, picture {n} of {of}" },
  dealSpend: { zh: "满 {min} 减 {off}", en: "{off} off {min}+" },
  dealPercent: { zh: "{n} 折", en: "{p}% off" },
  perkAuto: { zh: "结算时自动减", en: "Taken off at checkout" },
  dealCents: { zh: "减 {m}", en: "{m} off" },
  dealSpendLine: { zh: "满减（{deal}）", en: "Spend and save ({deal})" },
  // 多件优惠 (src/engine/multi.ts): every so-many-th one of a good cheaper
  multiFree: { zh: "买{zh}送一", en: "Buy {n}, get 1 free" },
  multiHalf: { zh: "第{zh}件半价", en: "Every {nth} half price" },
  multiOff: { zh: "第{zh}件 {zhe} 折", en: "Every {nth} {pct}% off" },
  dealMultiLine: { zh: "{deal}（{name}）", en: "{deal} ({name})" },
  dealShopLine: { zh: "店家少收", en: "Taken off by the shop" },
  multiGot: { zh: "{deal} · 省 {m}", en: "{deal} · save {m}" },
  multiMore: { zh: "再加 {n} 件 · {deal}", en: "{n} more: {deal}" },
  dealCodeLine: { zh: "优惠码 {code}（{terms}）", en: "Code {code} ({terms})" },
  dealGot: { zh: "已减 {m}", en: "{m} off" },
  dealMore: { zh: "再买 {m} 减 {off}", en: "Add {m} more to save {off}" },
  couponMore: { zh: "再买 {m} 就能用减 {off} 的券", en: "Add {m} more to use your {off} coupon" },
  fillTitle: { zh: "凑单推荐", en: "Add a little more" },
  alsoTitle: { zh: "再加点什么？", en: "Anything else?" },
  extraTrip: { zh: "同一家店，一起拿，不多收运费。", en: "Same shop, same trip, no extra delivery fee." },
  extraPickup: { zh: "同一家店，一趟就拿齐。", en: "Same shop, all in one pickup." },
  extraNo: { zh: "不用了，去结算", en: "No thanks, check out" },
  fillAdd: { zh: "加一份 {name}", en: "Add {name}" },
  couponMin: { zh: "满 {m} 可用", en: "On {m} or more" },
  couponAny: { zh: "无门槛", en: "No minimum" },
  couponTake: { zh: "领取", en: "Claim" },
  couponTaken: { zh: "已领", en: "Claimed" },
  couponGone: { zh: "已抢光", en: "All gone" },
  couponTakeLabel: { zh: "领取优惠券：{what}", en: "Claim the coupon: {what}" },
  couponHave: { zh: "已领的优惠券：{what}", en: "Claimed coupon: {what}" },
  couponUse: { zh: "去使用", en: "Use" },
  couponUseLabel: { zh: "去使用优惠券：{what}，{where}", en: "Use the coupon: {what}, {where}" },
  couponOver: { zh: "已结束", en: "Ended" },
  couponLeft: { zh: "还剩 {left}", en: "{left} left" },
  meCoupons: { zh: "我的券", en: "My coupons" },
  meCouponsGone: { zh: "有 {n} 张券已经用不了了。", en: "{n} coupon(s) can't be used any more." },
  couponGoneLabel: { zh: "优惠券已抢光：{what}", en: "Coupon all gone: {what}" },
  dealCodeAuto: { zh: "已自动用上你领的券", en: "Your claimed coupon is on." },
  dealCodeLabel: { zh: "优惠码", en: "Promo code" },
  dealCodePlaceholder: { zh: "有优惠码就填这里", en: "Type it here" },
  dealCodeApply: { zh: "使用", en: "Apply" },
  dealCodeOff: { zh: "不用了", en: "Remove" },
  dealCodeRemove: { zh: "不用优惠码 {code}", en: "Remove the code {code}" },
  dealCodeMin: { zh: "满 {m} 才能用这个码", en: "This code needs {m} of goods" },
  errCode: { zh: "没有这个优惠码，看看是不是打错了", en: "That code doesn't work here. Check the spelling." },
  errCodeUsed: { zh: "这个优惠码已经用完了", en: "That code has been used up." },
  errCodeOnce: { zh: "这个电话号码已经用过这个优惠码了", en: "This phone number has used that code already." },
  soldTile: { zh: "已售 {n} 单", en: "{n} orders" },
  hotRank: { zh: "热卖第 {n}", en: "No. {n} seller" },
  shopAgain: { zh: "回头客 {p}%", en: "{p}% come back" },
  goodShare: { zh: "分享", en: "Share" },
  goodCopyLink: { zh: "复制链接", en: "Copy link" },
  // ---------- a good, a group buy or a shop as a picture to send on (T166, T167, ui/ShareSheet.tsx, ui/flyers.ts) ----------
  shareTitle: { zh: "分享给朋友", en: "Share with a friend" },
  // (friends on changle.ca, by their faces: ui/ToFriends.tsx)
  toFriends: { zh: "点一下，发给好友", en: "Tap a friend to send it" },
  toFriendsSent: { zh: "发了", en: "Sent" },
  toFriendsAgain: { zh: "再点一次", en: "Try again" },
  picHold: { zh: "长按图片，发给朋友或存到手机", en: "Press and hold the picture to send or save it" },
  picBusy: { zh: "正在画图", en: "Drawing the picture" },
  picOf: { zh: "{name}的分享图", en: "A picture of {name} to share" },
  picFailed: { zh: "图没画出来，发链接也行。", en: "The picture didn't come out. The link works too." },
  picSend: { zh: "发图片", en: "Send picture" },
  picKeep: { zh: "保存图片", en: "Save picture" },
  picLink: { zh: "发链接", en: "Send link" },
  picScan: { zh: "长按识别去下单", en: "Scan or hold to order" },
  picDay: { zh: "{day}的价", en: "prices on {day}" },
  picFrom: { zh: "起 {per}", en: "{per} and up" },
  picSale: { zh: "特价到 {when}", en: "On sale until {when}" },
  picPlaces: { zh: "{places} 自取", en: "Pickup: {places}" },
  picDoor: { zh: "送货上门", en: "Delivered" },
  picSaleEnd: { zh: "特价到 {end}", en: "till {end}" },
  flyCount: { zh: "一共 {n} 样", en: "{n} item(s) in all" },
  flyMore: { zh: "还有 {n} 样，扫码看全部", en: "{n} more inside" },
  flyCloses: { zh: "截单", en: "Order by" },
  flyOpens: { zh: "开团", en: "Opens" },
  flyBuying: { zh: "开团中", en: "Taking group orders" },
  flyVisit: { zh: "长按识别，进店看看", en: "Scan or hold to visit" },
  goodReviews: { zh: "买家评价", en: "Buyer reviews" },
  goodReviewFirst: { zh: "买过以后，来写第一条。", en: "Order it, and write the first one." },
  goodReviewOthers: { zh: "这一样还没有人评，先看看别的。", en: "None about this one yet. Here's what they say of the rest." },
  goodVisitShop: { zh: "去店里看评价", en: "See shop reviews" },
  goodShopReviews: { zh: "看这家店的全部 {n} 条评价", en: "All {n} of the shop's reviews" },
  goodMoreShop: { zh: "店里还有", en: "More from the shop" },
  goodMoreGroup: { zh: "这个团还有", en: "More in this group buy" },
  goodGroup: { zh: "团购：{title}", en: "Group buy: {title}" },
  goodInCart: { zh: "已在购物车", en: "In your cart" },
  goodGoneTitle: { zh: "这样商品没有了", en: "This item is gone" },
  goodGoneBody: { zh: "店家可能把它下架了，去看看别的吧。", en: "The shop may have taken it off. Have a look at the rest." },
  goodGoneShop: { zh: "去店里看看", en: "See the shop" },
  goodGoneGroup: { zh: "看这个团", en: "See the group buy" },
  saveLine: { zh: "省 {m}", en: "Save {m}" },
  saleTag: { zh: "限时 · 还剩 {left}", en: "Sale · {left} left" },
  saleShort: { zh: "剩 {left}", en: "{left} left" },
  saleOn: { zh: "限时特价", en: "Limited-time price" },
  saleEnds: { zh: "距结束 {clock}", en: "Ends in {clock}" },
  saleClockDays: { zh: "{d} 天 {clock}", en: "{d}d {clock}" },
  saleNext: { zh: "最快 {clock} 结束", en: "Next ends in {clock}" },
  saleSoon: { zh: "{when} 开始限时特价 {m}", en: "Sale price {m} from {when}" },
  quoteChanged: { zh: "价钱或取货有变，请再看一眼", en: "Something changed. Please look again" },
  quoteBefore: { zh: "刚才", en: "Before" },
  quoteAfter: { zh: "现在", en: "Now" },
  quoteEdit: { zh: "返回修改", en: "Back to edit" },
  quotePlace: { zh: "确认下单 · {m}", en: "Confirm order · {m}" },
  quoteSave: { zh: "确认修改 · {m}", en: "Confirm changes · {m}" },
  errPrice: { zh: "有商品的价格变了，看一眼再下单。", en: "A price has changed. Have a look, then order." },
  savedLine: { zh: "比原价省了", en: "Saved on prices before" },
  sumsOff: { zh: "省了 {m}", en: "Saved {m}" },
  wayFrom: { zh: "+{m} 起", en: "from +{m}" },
  wayArea: { zh: "看地区", en: "by area" },
  againCan: { zh: "可以加", en: "Can add" },
  againPrice: { zh: "变价了", en: "Price changed" },
  againGone: { zh: "没货了", en: "Not available" },
  againAdd: { zh: "加入购物车", en: "Add to cart" },
  againCheckout: { zh: "加入并去结算 · {m}", en: "Add & check out · {m}" },
  againCombine: { zh: "合并", en: "Combine" },
  againCart: { zh: "原购物车小计", en: "Current cart subtotal" },
  againSubtotal: { zh: "本次复购小计", en: "Repeat order subtotal" },
  againPriceReview: { zh: "价格变了，请再看一眼", en: "Prices changed. Review again" },
  againReplace: { zh: "替换购物车", en: "Replace cart" },
  againAdded: { zh: "已加入购物车", en: "Added to cart" },
  // (T187: over a shop's goods, for whoever has ordered there before)
  lastTime: { zh: "照上次的来一份", en: "Same as last time" },
  lastGone: { zh: "{names}没有了", en: "{names}: not available" },
  againReplaced: { zh: "已替换购物车", en: "Cart replaced" },
  againRoom: { zh: "还能加 {add}，替换后共 {replace}", en: "Add up to {add}, or replace with {replace}" },
  againReview: { zh: "库存或价格有变，请再看一眼。", en: "Stock or prices changed. Please review the updates." },
  orderAgain: { zh: "再来一单", en: "Order again" },
  orderReceipt: { zh: "收据", en: "Receipt" },
  payHowMuch: { zh: "怎么付 {m}", en: "How to pay {m}" },
  iPaid: { zh: "我付好了，告诉店家", en: "I've paid, tell the shop" },
  iPaidSaid: { zh: "{when} 告诉店家你付了", en: "You told the shop you paid, {when}" },
  iPaidLine: { zh: "店家收到钱会在这里标上，手机开了通知也会响。", en: "They'll mark it here once it's in, and your phone hears if you turned that on." },
  iPaidShot: { zh: "发转账截图给店家", en: "Send them a screenshot" },
  stageClaimed: { zh: "等店家收到钱", en: "Waiting for the shop to get your payment" },
  starsLabel: { zh: "{n} 星", en: "{n} star(s)" },
  ratingLabel: { zh: "{stars} 星，{n} 条评价", en: "{stars} stars, {n} review(s)" },
  reviewsCount: { zh: "{n} 条评价", en: "{n} review(s)" },
  reviewsTitle: { zh: "评价", en: "Reviews" },
  reviewsDemo: { zh: "示例店的评价是编的，给你看看样子。", en: "An example shop's reviews are made up, to show how they look." },
  askDemo: { zh: "示例店的问答是编的，给你看看样子。", en: "An example shop's questions are made up, to show how they look." },
  reviewsOf: { zh: "{shop} 的评价（{n}）", en: "Reviews of {shop} ({n})" },
  reviewsAll: { zh: "看全部 {n} 条评价", en: "All {n} reviews" },
  reviewsMore: { zh: "再看一些", en: "More" },
  reviewBought: { zh: "买了：{goods}", en: "Bought: {goods}" },
  reviewCame: { zh: "来过：{goods}", en: "Came for: {goods}" },
  reviewMade: { zh: "定做的：{goods}", en: "Made to order: {goods}" },
  reviewGuest: { zh: "现场的客人", en: "A guest" },
  reviewReply: { zh: "商家回复", en: "The shop replied" },
  reviewAsk: { zh: "这一单怎么样？", en: "How was your order?" },
  reviewAskVisit: { zh: "这次体验怎么样？", en: "How was your visit?" },
  reviewAskMade: { zh: "做得合心意吗？", en: "How did it turn out?" },
  reviewStars: { zh: "给几颗星", en: "How many stars" },
  reviewStar1: { zh: "不满意", en: "Bad" },
  reviewStar2: { zh: "一般", en: "Not great" },
  reviewStar3: { zh: "还行", en: "Okay" },
  reviewStar4: { zh: "挺好", en: "Good" },
  reviewStar5: { zh: "太棒了", en: "Loved it" },
  reviewWords: { zh: "想说几句吗（选填）", en: "A few words (optional)" },
  reviewPhotos: { zh: "照片（最多 3 张，可不加）", en: "Photos (up to 3, if you like)" },
  reviewPhotoAdd: { zh: "加照片", en: "Add a photo" },
  reviewPhotoSending: { zh: "上传中…", en: "Uploading…" },
  reviewPhotoDrop: { zh: "去掉第 {n} 张照片", en: "Remove photo {n}" },
  reviewPhotoFailed: { zh: "照片没传上去，再试一次。", en: "The photo didn't go up. Try again." },
  reviewPhotoLimit: { zh: "今天传的照片太多了，明天再试。", en: "Too many photos today. Try again tomorrow." },
  reviewPhotoOf: { zh: "{name} 的第 {n} 张照片", en: "Photo {n} from {name}" },
  goodShots: { zh: "大家晒的图", en: "Photos from buyers" },
  goodShotsCount: { zh: "{n} 条带图评价", en: "{n} with photos" },
  reviewsEvery: { zh: "全部 {n}", en: "All {n}" },
  reviewsShots: { zh: "有图 {n}", en: "With photos {n}" },
  reviewPhotosOf: { zh: "{name} 的照片", en: "Photos from {name}" },
  reviewSend: { zh: "发表评价", en: "Post review" },
  reviewDone: { zh: "已经评价过了", en: "It has its review already" },
  reviewThanks: { zh: "谢谢你的评价", en: "Thanks for your review" },
  rowBack: { zh: "往回看", en: "Back" },
  rowOn: { zh: "看后面的", en: "More" },
  tabHome: { zh: "首页", en: "Browse" },
  tabShops: { zh: "商家", en: "Shops" },
  tabCart: { zh: "购物车", en: "Cart" },
  tabMe: { zh: "我的", en: "Me" },
  tabsLabel: { zh: "主菜单", en: "Main" },
  cartHolds: { zh: "，里面有 {n} 样", en: ", {n} good(s) in it" },
  meHint: { zh: "订单和收藏存在这台手机上。", en: "Your orders and saved shops are kept on this phone." },
  meIn: { zh: "登录着：换了手机，登录就看得到订单。收藏存在这台手机上。", en: "Signed in: your orders follow you to another phone. Saved shops stay on this one." },
  meSignIn: { zh: "登录，换了手机也看得到订单", en: "Sign in to see your orders on any phone" },
  meNone: { zh: "还没有订单。", en: "No orders yet." },
  meGoing: { zh: "进行中的订单", en: "Orders under way" },
  mineAll: { zh: "全部 {n} 单", en: "All {n}" },
  goingN: { zh: "，{n} 个进行中", en: ", {n} under way" },
  mePast: { zh: "以前的订单", en: "Earlier orders" },
  mePastAll: { zh: "看全部 {n} 单", en: "See all {n} orders" },
  stateNew: { zh: "待确认", en: "To be confirmed" },
  stateDelivery: { zh: "待送达", en: "On its way" },
  statePost: { zh: "待寄出", en: "To be sent" },
  stateReview: { zh: "待评价", en: "To review" },
  stateDone: { zh: "已完成", en: "Done" },
  meReviewIt: { zh: "去评价", en: "Review it" },
  meVisits: { zh: "去过的", en: "Where you've been" },
  meMade: { zh: "定做过的", en: "Made for you" },
  meVisitsMade: { zh: "去过的、定做过的", en: "Where you've been, and made for you" },
  meReviews: { zh: "我写的评价", en: "My reviews" },
  meAccountFailed: { zh: "账号里的订单没读到。", en: "Couldn't read the orders in your account." },
  meLookFailed: { zh: "订单的最新情况没拿到，点开订单可以看。", en: "Couldn't get where the orders stand: open one to see." },
  cartsIn: { zh: "还没下单的", en: "Not ordered yet" },
  cartsNone: { zh: "购物车是空的。", en: "The cart is empty." },
  eachPaid: { zh: "分开下单，分别付给各家。", en: "Ordered separately, each paid to its shop." },
  nextLeft: { zh: "还有 {n} 单没下", en: "{n} more order(s) to place" },
  nextGo: { zh: "接着下单", en: "Next order" },
  nextAll: { zh: "这次一共 {n} 单", en: "{n} orders this time" },
  cartsRetry: { zh: "重试", en: "Retry" },
  cartsGone: { zh: "这个团找不到了", en: "This group buy is gone" },
  cartsClosed: { zh: "已经截单，不能下单了", en: "Closed: it takes no more orders" },
  cartsEmpty: { zh: "清空", en: "Empty it" },
  toLook: { zh: "去逛逛", en: "Look around" },
  shopOther: { zh: "其他", en: "More" },
  shopFind: { zh: "在店里搜商品", en: "Search this shop" },
  shopFound: { zh: "搜到 {n} 样", en: "{n} found" },
  shopNoneFound: { zh: "没找到，换个词试试", en: "Nothing found: try another word" },
  keepShop: { zh: "收藏 {name}", en: "Save {name}" },
  keepGood: { zh: "收藏这样商品：{name}", en: "Save this item: {name}" },
  goodCheaper: { zh: "比收藏时便宜 {m}", en: "{m} less than when you saved it" },
  meNews: { zh: "收藏的店上新了", en: "New at shops you keep" },
  meNewGoods: { zh: "上新 {n} 样", en: "{n} new" },
  meNewOffers: { zh: "新开团 {n} 个", en: "{n} new group buy(s)" },
  meNewOffer: { zh: "新开团", en: "New" },
  meBack: { zh: "到货了", en: "Back in stock" },
  seenTitle: { zh: "最近看过", en: "Recently viewed" },
  seenCheaper: { zh: "比上次看便宜 {m}", en: "{m} less than last time" },
  meGoods: { zh: "收藏的商品 · {n}", en: "Saved items · {n}" },
  meGoodsGone: { zh: "有 {n} 样收藏的商品已经下架了。", en: "{n} saved item(s) are gone." },
  meGoodsClear: { zh: "清掉", en: "Clear them" },
  homeKept: { zh: "收藏的店", en: "Saved shops" },
  restLabel: { zh: "店家休息的日子", en: "The shop's days off" },
  restNow: { zh: "休息中，{day}恢复", en: "Away. Back {day}" },
  restRange: { zh: "{from}到{until}休息", en: "Away {from} to {until}" },
  restOne: { zh: "{day}休息", en: "Closed {day}" },
  restBack: { zh: "{day}恢复", en: "Back {day}" },
  restChip: { zh: "休息到{day}", en: "Away to {day}" },
  restShelf: { zh: "店家回来就恢复接单。先逛逛，喜欢的收藏起来。", en: "It takes orders again once it's back. Look around meanwhile, and keep what you like." },
  storeOpen: { zh: "随时下单", en: "Order any day" },
  storePaused: { zh: "暂停接单", en: "Not taking orders just now" },
  storePausedLine: { zh: "这家店暂时不接单，过几天再来看看。", en: "This shop isn't taking orders just now. Come back in a few days." },
  homeSales: { zh: "限时特价", en: "Limited-time deals" },
  demoChip: { zh: "示例店", en: "Example" },
  demoBanner: { zh: "示例店 · 下单只是演示", en: "Example · demo orders only" },
  demoBannerBook: { zh: "示例店 · 预约只是演示", en: "Example · demo bookings only" },
  gstLine: { zh: "GST {r}", en: "GST {r}" },
  pstLine: { zh: "PST {r}", en: "PST {r}" },
  tipLine: { zh: "小费", en: "Tip" },
  tipTitle: { zh: "小费（可选）", en: "Tip (optional)" },
  tipNone: { zh: "不给", en: "None" },
  tipOwn: { zh: "其他", en: "Other" },
  tipAmount: { zh: "小费金额（加元）", en: "Tip ($)" },
  tipHint: { zh: "小费全部给商家。", en: "All of it goes to the shop." },
  demoLook: { zh: "看商家后台", en: "Back office" },
  demoCheckout: { zh: "只是演示，不收款也不发货。名字和电话别填真的，604-555-0100 到 0199 都行。", en: "Only a demo: nobody is charged, nothing is sent. Don't use your real name or phone: 604-555-0100 to 0199 will do." },
  demoName: { zh: "小林", en: "Sam Lin" },
  demoFill: { zh: "帮我填一个", en: "Fill it in for me" },
  demoOrder: { zh: "示例订单 · 只是演示，7 天后自动删除", en: "Example order · a demo, deleted after 7 days" },
  demoOrderLook: { zh: "看商家那边", en: "The shop's side" },
  lookOnly: { zh: "示例后台只能看，不能改。开一家自己的店，就能用这些功能。", en: "The example back office is only to look at. Open a shop of your own to use this." },
  demoOpenYours: { zh: "我也开店", en: "Open a shop" },
  homeNew: { zh: "新开的店", en: "New shops" },
  homeNewTag: { zh: "新店", en: "New" },
  homeForYou: { zh: "为你推荐", en: "For you" },
  whyAgain: { zh: "你买过", en: "Had before" },
  whyKept: { zh: "你收藏过", en: "Saved" },
  whySale: { zh: "特价", en: "On sale" },
  whyNew: { zh: "新品", en: "New" },
  whyKeptShop: { zh: "收藏的店", en: "Saved shop" },
  whyBoughtShop: { zh: "买过的店", en: "Ordered here" },
  goodSoldOut: { zh: "卖完了", en: "Sold out" },
  // 到货告诉我, and a good there's as much of again every morning (T126)
  soldOutToday: { zh: "今天的卖完了", en: "Sold out today" },
  dailyAgain: { zh: "明天早上又有 {n}。", en: "There's {n} more tomorrow morning." },
  dailyEach: { zh: "每天 {n}", en: "{n} a day" },
  daysOnly: { zh: "{days}有", en: "{days} only" },
  daysMenu: { zh: "哪天要", en: "Which day" },
  daysNone: { zh: "这天没有，换一天看看", en: "Nothing that day. Try another one" },
  daysSome: { zh: "不是每天都有：{goods}", en: "Not every day: {goods}" },
  daysGood: { zh: "{name}（{days}）", en: "{name} ({days})" },
  daysNotYet: { zh: "这几天现在还约不到，过几天再来看看。", en: "Those days can't be booked yet. Check back in a few days." },
  daysApart: { zh: "没有哪天能同时有这几样。先订哪天的？其余的留在购物车里，接着再订。", en: "No single day has all of these. Which day first? The rest stays in your cart for the next order." },
  daysApartChange: { zh: "这几样没有同一天都有的日子，回去拿掉一样。", en: "No single day has all of these. Go back and take one out." },
  dayLeft: { zh: "{day}只剩 {n}", en: "{n} left for {day}" },
  dayFull: { zh: "{day}订满了", en: "{day} is full" },
  daysShort: { zh: "{name}：{list}", en: "{name}: {list}" },
  daysTooMany: { zh: "能约的日子都不够这么多，回去少要一点，或者过几天再来看看。", en: "No day open now has that many left. Go back and take fewer, or check again in a few days." },
  daysFull: { zh: "订满了", en: "Fully booked" },
  daysFullHint: { zh: "能约的日子都订满了，过一两天再来看看。", en: "Every day open now is full. Check back in a day or two." },
  errDayFull: { zh: "有的东西这天刚被订完，换一天，或者少要一点。", en: "Something just ran out for that day. Pick another day, or take fewer." },
  daysLeft: { zh: "{goods} 留在购物车里，下一单再订。", en: "{goods}: still in your cart, for the next order." },
  daysBack: { zh: "放回这单", en: "Put back" },
  waitAsk: { zh: "到货告诉我", en: "Tell me when it's back" },
  waitOf: { zh: "{name} 到货告诉我", en: "Tell me when {name} is back" },
  waitOn: { zh: "记下了，到货告诉你", en: "Noted: we'll tell you" },
  waitSaidPhone: { zh: "记下了，到货了手机会响一声。", en: "Noted. Your phone will tell you when it's back." },
  waitSaidHere: { zh: "记下了，也收藏好了。到货时「我的」里会写着。", en: "Noted, and saved. The Me page says when it's back." },
  waitRing: { zh: "想让手机响一声？看看怎么弄", en: "Want your phone to tell you? See how" },
  waitOffSaid: { zh: "好，不等了。", en: "OK, you're not waiting any more." },
  waitHere: { zh: "刚好又有了，现在就能买。", en: "It's just come back: you can order it now." },
  waitDemo: { zh: "示例店只是演示，不会真的到货。", en: "This is an example shop, so it won't really come back." },
  shopBuys: { zh: "正在团购", en: "Group buys open now" },
  shopAbout: { zh: "关于我们", en: "About us" },
  shopGallery: { zh: "相册", en: "Photos" },
  shopHours: { zh: "营业时间", en: "Hours" },
  shopIntro: { zh: "店铺介绍", en: "About this shop" },
  mealTag: { zh: "套餐", en: "Set" },
  mealTitle: { zh: "套餐内容", en: "What's in it" },
  shopReach: { zh: "联系和付款", en: "Contact and paying" },
  shopWechat: { zh: "微信", en: "WeChat" },
  shopInstagram: { zh: "Instagram", en: "Instagram" },
  shopCall: { zh: "打电话", en: "Call" },
  shopPhotoOf: { zh: "{shop} 的照片 {n}", en: "Photo {n} from {shop}" },
  shopNoParts: { zh: "这家店还在装修。", en: "This shop is still setting up." },

  // ---------- the cart ----------
  cart: { zh: "购物车", en: "Your order" },
  cartCount: { zh: "{n} 件", en: "{n} item(s)" },
  cartEmpty: { zh: "还没选东西", en: "Nothing picked yet" },
  checkout: { zh: "去结算", en: "Check out" },
  clear: { zh: "清空", en: "Clear" },
  cleared: { zh: "清空了", en: "Cleared" },
  undo: { zh: "撤销", en: "Undo" },
  goods: { zh: "商品", en: "Goods" },
  goodsEstimate: { zh: "商品（预估）", en: "Goods (estimate)" },
  fee: { zh: "运费", en: "Delivery" },
  free: { zh: "免费", en: "Free" },
  total: { zh: "合计", en: "Total" },
  totalEstimate: { zh: "合计（预估）", en: "Total (estimate)" },
  weighNote: { zh: "按重量卖的商品称重后多退少补。", en: "Anything sold by weight is settled once it's weighed." },

  // ---------- checkout ----------
  checkoutEmpty: { zh: "购物车还是空的", en: "Your cart is empty" },
  checkoutBrowse: { zh: "挑商品", en: "Browse goods" },
  checkoutTitle: { zh: "确认订单", en: "Check out" },
  // 下单先登录 (Steve, 2026-12-22)
  signFirst: { zh: "登录一下，就能下单", en: "Sign in to order" },
  signFirstWhy: { zh: "这台手机只用登录一次。购物车里的 {n} 件都留着，以后换了手机也找得到订单。", en: "Just once on this phone. Your {n} item(s) stay in the cart, and your orders follow you to a new phone." },
  signFirstGo: { zh: "登录或注册", en: "Sign in or sign up" },
  changeTitle: { zh: "改订单 {code}", en: "Change order {code}" },
  leaveAsIs: { zh: "不改了，回到订单", en: "Leave it as it is" },
  back: { zh: "返回", en: "Back" },
  meStamps: { zh: "集点卡", en: "Stamp cards" },
  helpful: { zh: "有用", en: "Helpful" },
  helpfulN: { zh: "有用 {n}", en: "Helpful · {n}" },
  helpfulCount: { zh: "{n} 人觉得有用", en: "{n} found this helpful" },
  reviewsSort: { zh: "怎么排", en: "Order" },
  reviewsNewest: { zh: "最新", en: "Newest" },
  reviewsHelpful: { zh: "最有用", en: "Most helpful" },
  // 拼单: an order's own link, sent to friends; and a group buy opened from one
  inviteTitle: { zh: "邀请朋友参团", en: "Invite a friend to this group buy" },
  inviteNone: { zh: "把这个团发给朋友，从你的链接下的单会显示在这里", en: "Send this group buy to friends. Orders from your link show here." },
  invitedSome: { zh: "{names} 跟你一起拼了", en: "{names} joined you" },
  invitedMore: { zh: "{names} 等 {n} 位朋友跟你一起拼了", en: "{n} friends joined you, including {names}" },
  joinedFrom: { zh: "你是跟 {name} 一起拼的", en: "You joined {name}'s invite" },
  invitedSomeShop: { zh: "{names} 从你的链接下单了", en: "{names} ordered from your link" },
  invitedMoreShop: { zh: "{names} 等 {n} 位朋友从你的链接下单了", en: "{n} friends ordered from your link, including {names}" },
  joinedFromShop: { zh: "是 {name} 推荐你来的", en: "{name} sent you here" },
  inviteSend: { zh: "发给朋友", en: "Send to friends" },
  inviteText: { zh: "一起在 {shop} 下单吧", en: "Order from {shop} with me" },
  inviteMe: { zh: "我", en: "Me" },
  inviteFrom: { zh: "{name} 邀你一起拼", en: "{name} invited you" },
  inviteFromShop: { zh: "{name} 推荐你来这家店", en: "{name} sent you to this shop" },
  inviteFriends: { zh: "已有 {n} 位朋友从这条链接下单", en: "{n} friend(s) ordered from this link" },
  inviteFirst: { zh: "你下单后，会显示在 TA 的订单里", en: "Your order will show on theirs" },
  // 邀请有礼: a shop's reward for a new friend, on its pages, an order's and the coupon's
  inviteTag: { zh: "邀请有礼", en: "Invite reward" },
  inviteReward: { zh: "朋友首单拿到货，你得 {off} 券", en: "Get a {off} coupon after a friend receives their first order here." },
  inviteRewardMin: { zh: "朋友首单拿到货，你得 {off} 券 · 满 {min} 可用", en: "Get a {off} coupon after a friend receives their first order here. Use on {min}+" },
  inviteRewarded: { zh: "朋友帮你赢了 {n} 张券，在「我的券」里", en: "Friends earned you {n} coupon(s): see My coupons" },
  giftInviteNote: { zh: "谢谢你邀请朋友来下单", en: "Thanks for bringing a friend" },
  // 商品问答 (问大家): a good's questions and answers; asking; answering from an order
  askTitle: { zh: "问大家", en: "Questions" },
  askTitleN: { zh: "问大家（{n}）", en: "Questions ({n})" },
  askButton: { zh: "我要提问", en: "Ask" },
  askNoneEither: { zh: "还没有评价，也还没有人问过。想知道什么，问问商家。", en: "No reviews or questions yet. Ask the shop anything you'd like to know." },
  askNone: { zh: "还没有人问过。想知道什么，问问商家和买过的人。", en: "No questions yet. Ask the shop and the people who bought it." },
  askAll: { zh: "看全部 {n} 个问题", en: "All {n} questions" },
  askAllTitle: { zh: "{name} · 问大家", en: "{name} · Questions" },
  askMarkQ: { zh: "问", en: "Q" },
  askMarkA: { zh: "答", en: "A" },
  askByShop: { zh: "商家", en: "The shop" },
  askByBuyer: { zh: "买过的 {name}", en: "{name}, who bought it" },
  askWaiting: { zh: "你问的，等商家或买过的人回答。", en: "Your question, waiting for an answer." },
  askMore: { zh: "共 {n} 个回答", en: "{n} answers" },
  askSheetTitle: { zh: "问问大家", en: "Ask a question" },
  askLead: { zh: "关于「{name}」，商家和买过的人会回答。有人回答后，会显示在这里。", en: "About {name}: the shop and people who bought it answer. It shows here once answered." },
  askField: { zh: "你的问题", en: "Your question" },
  askSend: { zh: "提问", en: "Ask" },
  askSent: { zh: "问题发出了。有人回答后，会显示在这里。", en: "Sent. It shows here once someone answers." },
  askEmpty: { zh: "先写下你的问题。", en: "Write your question first." },
  askLimit: { zh: "今天问得太多了，明天再问吧。", en: "That's a lot of questions today. Try again tomorrow." },
  answerTitle: { zh: "买过的人来回答", en: "You bought it: answer a question" },
  answerLead: { zh: "有人想知道这些，说说你的体会吧。", en: "People want to know. Tell them how you found it." },
  answerField: { zh: "回答：{q}", en: "Answer: {q}" },
  answerPlaceholder: { zh: "比如：煮粥很香，米油多", en: "Like: cooks up soft, lots of flavour" },
  answerSend: { zh: "回答", en: "Answer" },
  answerCount: { zh: "已有 {n} 个回答", en: "{n} answer(s) so far" },
  answerThanks: { zh: "谢谢你的回答！", en: "Thanks for answering!" },
  // 订单有问题 (src/engine/issue.ts): on a buyer's order page, and what both sides read of it
  issueAsk: { zh: "这一单有问题？", en: "Problem with this order?" },
  issueTitle: { zh: "这一单哪里不对？", en: "What went wrong?" },
  issueLead: { zh: "告诉商家，商家会在这一页回复你。着急的话直接打电话更快。", en: "Tell the shop here and it answers on this page. If it's urgent, calling is quicker." },
  issueKindLabel: { zh: "是什么问题", en: "What's the problem" },
  issueMissing: { zh: "少了东西", en: "Something's missing" },
  issueDamaged: { zh: "坏了或不新鲜", en: "Damaged or not fresh" },
  issueWrong: { zh: "给错了", en: "Wrong item" },
  issueOther: { zh: "别的问题", en: "Something else" },
  issueItems: { zh: "哪几样（可不选）", en: "Which items (optional)" },
  issueWords: { zh: "说几句（选填）", en: "A few words (optional)" },
  issueWordsNeeded: { zh: "说一下是什么问题", en: "Say what the problem is" },
  issueNeedKind: { zh: "先选一下是什么问题。", en: "Pick what the problem is first." },
  issueNeedWords: { zh: "写一下是什么问题。", en: "Please say what the problem is." },
  issueSend: { zh: "告诉商家", en: "Send to the shop" },
  issueSent: { zh: "收到了，已经告诉商家。", en: "Got it. The shop has been told." },
  issueDone: { zh: "这一单已经反馈过了。", en: "A problem was already reported for this order." },
  issueLate: { zh: "这一单拿到已经超过两周了，请直接联系商家。", en: "It's been more than two weeks since you got this order. Please contact the shop directly." },
  issuePhotoRetry: { zh: "照片加载失败，重试", en: "Photo failed. Retry" },
  issueMine: { zh: "你反馈的问题", en: "The problem you reported" },
  issueWaiting: { zh: "等商家回复", en: "Waiting for the shop" },
  issueAnswered: { zh: "商家已回复", en: "The shop answered" },
  issueClosed: { zh: "已解决", en: "Settled" },
  issueWaitingHint: { zh: "商家回复后会显示在这里。着急的话直接联系商家。", en: "The shop's answer will show here. If it's urgent, contact the shop directly." },
  issueReply: { zh: "商家回复", en: "The shop's answer" },
  issueRefund: { zh: "商家记下：退回 {amount}", en: "The shop noted {amount} back to you" },
  issueYourReply: { zh: "你的回复", en: "Your answer" },
  issueRefundNoted: { zh: "记下退了 {amount}", en: "Noted: {amount} given back" },
  // ---------- 订单留言 (T144): what the order's page and 我的 say of it (the sheet's own words are in i18n-talk.ts) ----------
  talkShop: { zh: "给店家留言", en: "Message the shop" },
  talkYou: { zh: "我", en: "You" },
  talkNew: { zh: "店家给你留言了", en: "The shop wrote to you" },
  talkPic: { zh: "[图片]", en: "[Picture]" },
  talkTell: { zh: "店家回了，手机马上告诉你", en: "Hear the moment the shop answers" },
  talkUnread: { zh: "店家还没看到，急事直接联系", en: "Not read yet. If it can't wait, reach them directly" },
  liveIssue: { zh: "商家回复了你反馈的问题", en: "The shop answered about your order" },
  // 退款入账: what the shop gave back for a problem, in an order's sums
  refundedLine: { zh: "商家已退回", en: "Given back by the shop" },
  // 店铺公告 (src/engine/announce.ts): what a reader of the screen hears before the shop's line
  announceLabel: { zh: "店铺公告", en: "Shop notice" },
  giftFrom: { zh: "{shop} 送你的", en: "From {shop}" },
  giftUntil: { zh: "有效期至 {date}", en: "Good through {date}" },
  giftCoupon: { zh: "店铺券", en: "Shop coupon" },
  giftAuto: { zh: "已自动用上店家送的券", en: "The shop's coupon is on." },
  dealGiftLine: { zh: "店铺券（{terms}）", en: "Shop coupon ({terms})" },
  giftGone: { zh: "店铺券用不了了（可能已经用过或过期了），先去掉了。", en: "The shop's coupon can't be used (used already, or run out), so it's off." },
  giftUseLabel: { zh: "去使用 {shop} 送的券：{what}", en: "Use the coupon from {shop}: {what}" },
  stampTag: { zh: "集点卡", en: "Stamp card" },
  stampEvery: { zh: "每满 {need} 单送 {off} 券", en: "{off} off every {need} orders" },
  stampEveryMin: { zh: "每满 {need} 单送 {off} 券（满 {min} 可用）", en: "{off} off every {need} orders (from {min})" },
  stampEveryEach: { zh: "每满 {need} 单送 {off} 券（每单满 {each} 才算）", en: "{off} off every {need} orders of {each} or more" },
  stampEveryEachMin: { zh: "每满 {need} 单送 {off} 券（每单满 {each} 才算，满 {min} 可用）", en: "{off} off every {need} orders of {each} or more (from {min})" },
  stampHave: { zh: "集了 {have} 个，满 {need} 个送券", en: "{have} of {need} stamps" },
  stampLeft: { zh: "再买 {n} 单就送 {off} 券", en: "{n} more to get {off} off" },
  stampReady: { zh: "有 {n} 张 {off} 券，下单时自动用上", en: "{n} × {off} off, used at checkout" },
  stampUse: { zh: "去使用", en: "Use it" },
  stampCoupon: { zh: "集点卡券", en: "Stamp card coupon" },
  stampAuto: { zh: "已自动用上你的集点卡券", en: "Your stamp card coupon is on." },
  dealStampLine: { zh: "集点卡券（{terms}）", en: "Stamp card ({terms})" },
  stampGone: { zh: "集点卡券用不了了（可能已经用过），先去掉了。", en: "The stamp card coupon can't be used (maybe it was used already), so it's off." },
  slotPickup: { zh: "选取货时间", en: "Choose a pickup time" },
  slotDayFull: { zh: "这天约满了，换一天", en: "Fully booked. Pick another day" },
  slotPickupDay: { zh: "选哪天取", en: "Pick a pickup day" },
  slotDeliveryDay: { zh: "选哪天送", en: "Pick a delivery day" },
  slotAnyTime: { zh: "{from}–{to} 之间来都行", en: "Come any time from {from} to {to}" },
  slotAnyDoor: { zh: "{from}–{to} 之间送到", en: "It comes some time from {from} to {to}" },
  slotDelivery: { zh: "送达时间", en: "Delivery time" },
  slotToday: { zh: "今天", en: "Today" },
  slotTomorrow: { zh: "明天", en: "Tomorrow" },
  slotFull: { zh: "已满", en: "Full" },
  slotNone: { zh: "暂时没有可以预约的时间，换一种方式或者晚点再来。", en: "No times left to book for now. Choose another way, or come back later." },
  slotDays: { zh: "选日子", en: "Pick a day" },
  slotKept: { zh: "原来约的时间：{when}", en: "Your time: {when}" },
  needSlot: { zh: "选一个时间", en: "Pick a time" },
  needDay: { zh: "选一下哪天", en: "Pick a day" },
  errSlot: { zh: "这个时间约不了了，换一个吧。", en: "That time can't be booked any more. Pick another." },
  errSlotFull: { zh: "这个时间刚刚约满了，换一个吧。", en: "That time just filled up. Pick another." },
  orderSlot: { zh: "预约 {when}", en: "Booked for {when}" },
  howLabel: { zh: "怎么拿", en: "How you'll get it" },
  howTheirs: { zh: "TA 怎么拿", en: "How they'll get it" },
  whereLabel: { zh: "在哪里取", en: "Where to pick up" },
  areaLabel: { zh: "送到哪个区", en: "Which area" },
  addressLabel: { zh: "送货地址", en: "Delivery address" },
  addressPlaceholder: { zh: "门牌号、街道、城市、邮编", en: "Number, street, city, postal code" },
  short: { zh: "还差 {m} 起送", en: "{m} more for delivery here" },
  toFree: { zh: "再买 {m} 免运费", en: "{m} more for free delivery" },
  postToFree: { zh: "再买 {m} 包邮", en: "{m} more for free postage" },
  contactLabel: { zh: "联系人", en: "Your details" },
  name: { zh: "称呼", en: "Name" },
  namePlaceholder: { zh: "怎么称呼你", en: "What to call you" },
  nameShown: { zh: "称呼会出现在接龙名单里。", en: "Your name shows on the list of who's in." },
  phone: { zh: "电话", en: "Phone" },
  phonePlaceholder: { zh: "例如 6045550123", en: "e.g. 6045550123" },
  phoneFixed: { zh: "电话是查单用的，不能改。", en: "The phone number opens the order, so it stays." },
  wechat: { zh: "微信号（选填）", en: "WeChat ID (optional)" },
  wechatShort: { zh: "微信", en: "WeChat" },
  whoChange: { zh: "改", en: "Change" },
  whoChangeLabel: { zh: "改称呼和电话", en: "Change your name and phone" },
  addExtras: { zh: "加微信号或给商家留言（选填）", en: "Add a WeChat ID or a note (optional)" },
  addNote: { zh: "给商家留言（选填）", en: "Add a note for the merchant (optional)" },
  wechatPlaceholder: { zh: "方便商家联系你", en: "So the merchant can reach you" },
  note: { zh: "备注（选填）", en: "Note (optional)" },
  notePlaceholder: { zh: "有什么要交代商家的", en: "Anything the merchant should know" },
  payNow: { zh: "现在不用付钱。下单后按商家写的方式付款。", en: "Nothing to pay now. After ordering, pay the way the merchant says." },
  mayStill: { zh: "付款前可以自己改、自己取消。", en: "Until it's paid for, you can change or cancel it yourself." },
  mayStillGroup: { zh: "截单前、付款前，可以自己改、自己取消。", en: "Until it closes or is paid for, you can change or cancel it yourself." },
  payNowPace: { zh: "现在不用付钱。{pace}，然后按商家写的方式付款。", en: "Nothing to pay now. {pace}; then pay the way they say." },
  place: { zh: "提交订单 · {m}", en: "Place order · {m}" },
  saveChange: { zh: "保存修改 · {m}", en: "Save changes · {m}" },
  placing: { zh: "正在提交", en: "Sending" },
  needName: { zh: "请填称呼", en: "Add a name" },
  needPhone: { zh: "请填能联系到你的电话，至少 10 位数字", en: "Add a phone number we can reach, at least 10 digits" },
  needWhere: { zh: "请选一个自提点", en: "Choose a pickup point" },
  needArea: { zh: "请选送到哪个区", en: "Choose an area" },
  needAddress: { zh: "请填送货地址", en: "Add the delivery address" },
  errClosed: { zh: "这个团刚刚截单了。", en: "This group buy has just closed." },
  errSoldout: { zh: "有东西不够了，已经按剩下的改好，请再看一眼。", en: "Some things ran short. Your order was adjusted to what's left: please look again." },
  errPerbuyer: { zh: "有东西超过了每人限购，已经改好，请再看一眼。", en: "Some things passed the limit per buyer. Your order was adjusted: please look again." },
  errPerbuyerDay: { zh: "有东西超过了每人每天的限购，已经改好，请再看一眼。", en: "Some things passed the limit per person a day. Your order was adjusted: please look again." },
  errLines: { zh: "每单最多选 {n} 种商品，其他商品请分开下单。", en: "Choose up to {n} different items per order. Place a separate order for the rest." },
  errMany: { zh: "这个电话在这个团里的订单已经到上限了。可以改之前的单。", en: "This phone number has as many orders here as one may. You can change an earlier one." },
  errManyStore: { zh: "这个电话在这家店已经有 {n} 单还没交付。可以改其中一单，或者等交付了再下。", en: "This phone number already has {n} orders here waiting to be handed over. You can change one of them, or order again after one is handed over." },
  errFull: { zh: "这个团的订单满了。", en: "This group buy is full." },
  errBusy: { zh: "这会儿下单的人多，没排上。请再点一次。", en: "Lots of orders came in at once and yours didn't get through. Please tap again." },
  errGone: { zh: "有东西已经下架了，请重新选。", en: "Something is no longer offered. Please pick again." },
  errPaid: { zh: "这一单已经付款或取货，要改请联系商家。", en: "This order is paid for or handed over. Ask the merchant to change it." },
  errCancelled: { zh: "这一单已经取消了。", en: "This order was cancelled." },

  // ---------- an order ----------
  orderTitle: { zh: "订单 {code}", en: "Order {code}" },
  placed: { zh: "下单成功", en: "Order placed" },
  trackPlaced: { zh: "下单", en: "Placed" },
  trackConfirmed: { zh: "确认", en: "Confirmed" },
  trackPaid: { zh: "付款", en: "Paid" },
  trackArrived: { zh: "到货", en: "Arrived" },
  trackPicked: { zh: "取货", en: "Picked up" },
  trackDelivered: { zh: "送达", en: "Delivered" },
  // where an order is, at the top of its page (Order.tsx stageOf), and what changed while it was open
  stageWaitConfirm: { zh: "等商家确认", en: "Waiting for the shop" },
  stageWaitConfirmLine: { zh: "确认以后，这里会自己更新。", en: "This updates by itself once they confirm." },
  // 一般多久确认 (T188: src/client/ui/pace.ts)
  pace10: { zh: "一般 10 分钟内确认", en: "The shop usually confirms within 10 minutes" },
  pace30: { zh: "一般半小时内确认", en: "The shop usually confirms within half an hour" },
  pace60: { zh: "一般 1 小时内确认", en: "The shop usually confirms within an hour" },
  pace180: { zh: "一般 3 小时内确认", en: "The shop usually confirms within 3 hours" },
  pace720: { zh: "一般一天内确认", en: "The shop usually confirms within a day" },
  paceBy: { zh: "{pace}，大约 {when} 前。确认以后，这里会自己更新。", en: "{pace}, so by about {when}. This updates by itself once they do." },
  paceLate: { zh: "比平时久了一点，可以联系店家问问。确认以后，这里会自己更新。", en: "This is taking longer than usual: you can ask the shop. It updates by itself once they confirm." },
  stageWaitWeight: { zh: "先别转账，等店家称好", en: "Wait for the final weight before paying" },
  stageWeightReady: { zh: "称好了，请核对金额", en: "Weighed, check the amount" },
  checkWeightPayment: { zh: "商家在核对金额", en: "The shop is checking the amount" },
  hadMore: { zh: "称过以后是 {due}。你付过 {had}，多了 {d}，等商家核对。", en: "On the scale it comes to {due}. You paid {had}, {d} too much. The shop is checking it." },
  hadLess: { zh: "称过以后是 {due}。你付过 {had}，还差 {d}，等商家核对。", en: "On the scale it comes to {due}. You paid {had}, so {d} is still to pay. The shop is checking it." },
  trackChecking: { zh: "核对中", en: "Checking" },
  orderAmount: { zh: "订单金额", en: "Order amount" },
  stagePay: { zh: "商家已确认，按店家说明付款", en: "Confirmed. Follow the shop's payment instructions" },
  stageWaitGoods: { zh: "已付款，等到货", en: "Paid: waiting for the goods" },
  stageWaitGoodsLine: { zh: "到货了，这里会告诉你。", en: "This says so when they're in." },
  stageArrivedPickup: { zh: "可以取货了", en: "Ready for pickup" },
  stageArrivedDelivery: { zh: "到货了，按约好的时间送", en: "In: coming as arranged" },
  stageArrivedPost: { zh: "到货了，就要寄出", en: "In: about to be posted" },
  // 送货路线 (T115): it's on its way, and how many doors before theirs
  stageOut: { zh: "正在给你送来", en: "On its way" },
  stageNext: { zh: "下一家就是你", en: "You're next" },
  stageNextLine: { zh: "准备收货吧", en: "Get ready for your delivery" },
  wayAhead: { zh: "前面还有 {n} 家", en: "{n} stop(s) before you" },
  cardOut: { zh: "正在送 · 前面 {n} 家", en: "On its way · {n} before you" },
  liveOut: { zh: "出发送货了", en: "Out for delivery" },
  stagePicked: { zh: "已交付", en: "Picked up" },
  stageDelivered: { zh: "送到了", en: "Delivered" },
  stageSent: { zh: "已寄出", en: "Sent" },
  pushMe: { zh: "通知我", en: "Notify me" },
  pushOnOrder: { zh: "开好了：确认、付款、到货，手机锁着也会通知你。", en: "Done: you'll hear when it's confirmed, paid and in, even with the phone locked." },
  pushOnGoods: { zh: "开好了：收藏的商品降价、特价或补货，手机锁着也会通知你。", en: "Done: you'll hear when a saved item costs less, goes on sale or is back, even with the phone locked." },
  meGoodsNotify: { zh: "收藏提醒", en: "Item alerts" },
  pushOnShops: { zh: "开好了：收藏的店开新团或上新时，手机锁着也会通知你（白天 9 点到晚上 9 点）。", en: "Done: you'll hear when a saved shop starts a group buy or adds something new, even with the phone locked (9am to 9pm)." },
  meShopsNotify: { zh: "上新提醒", en: "New arrivals" },
  meShopsNotifyLine: { zh: "开新团或上新时通知你", en: "Hear when one starts a group buy or adds something" },
  meGoodsNotifyLine: { zh: "降价、特价或补货时通知你", en: "Hear when one costs less, goes on sale or is back" },
  pushOnMine: { zh: "开好了：每一单有变化，手机锁着也会通知你，以后下的单也是。", en: "Done: you'll hear as each order moves, even with the phone locked, and of orders you place later too." },
  meNotify: { zh: "订单通知", en: "Order alerts" },
  meNotifyLine: { zh: "订单有变化时，手机锁着也通知你", en: "Hear when an order moves, phone locked or not" },
  pushOnMerchant: { zh: "开好了：来了新订单，手机锁着也会通知你。每天早上 8 点，再说一声今天要做什么。", en: "Done: you'll hear of new orders, even with the phone locked, and at 8 each morning what's due that day." },
  pushOnOpens: { zh: "好了：一开团就通知你，手机锁着也会。", en: "Done: you'll hear the moment it opens, even with the phone locked." },
  promoTitle: { zh: "店券和邀请奖励通知", en: "Coupon and referral alerts" },
  promoLabel: { zh: "这家店的优惠", en: "This shop's offers" },
  promoRetry: { zh: "（重试查询）", en: " (retry status)" },
  pushOnPromo: { zh: "已开启这家店的优惠通知。", en: "This shop's offer alerts are on." },
  pushOffFailed: { zh: "还没取消成功，再试一次", en: "Not turned off yet. Try again" },
  pushOffSaid: { zh: "不再通知了。", en: "Notifications off." },
  pushDenied: { zh: "通知被关掉了：在手机的设置里给这个网站（或温村好物）打开通知。", en: "Notifications are blocked: allow them for this site (or Van Finds) in your phone's settings." },
  pushFailed: { zh: "没开成，稍后再试。", en: "That didn't work. Try again in a bit." },
  liveKept: { zh: "没有网络：这是上次打开时的样子", en: "No connection: this is how it was when you last opened it" },
  installTitle: { zh: "把温村好物放到手机桌面", en: "Put Van Finds on your home screen" },
  installLine: { zh: "像 App 一样一点就开；没信号时，打开过的订单和取货码也能看。", en: "It opens like an app, and orders you've opened, pickup codes too, still open with no signal." },
  installShow: { zh: "看怎么放", en: "Show me how" },
  installGo: { zh: "安装", en: "Install" },
  installNo: { zh: "不用了", en: "No thanks" },
  stageThanks: { zh: "谢谢光顾。", en: "Thank you!" },
  stageCancelled: { zh: "订单已取消", en: "Order cancelled" },
  liveOn: { zh: "实时更新", en: "Live" },
  liveConfirmed: { zh: "商家确认了你的订单", en: "The merchant confirmed your order" },
  livePaid: { zh: "商家收到了你的付款", en: "The merchant got your payment" },
  liveArrived: { zh: "到货了！", en: "The goods are in!" },
  liveDone: { zh: "订单完成了", en: "Your order is done" },
  liveShort: { zh: "店家改了这一单", en: "The shop changed your order" },
  liveBack: { zh: "店家说钱退给你了", en: "The shop says it's given you your money back" },
  shortTitle: { zh: "有东西没货了，店家改了这一单", en: "Something ran out, so the shop changed your order" },
  shortNone: { zh: "没货了", en: "ran out" },
  shortFewer: { zh: "只有 {q}（你点了 {was}）", en: "only {q} left (you ordered {was})" },
  shortPut: { zh: "换成了 {name} × {q}", en: "Instead: {name} × {q}" },
  shortNow: { zh: "现在一共 {m}，原来 {was}", en: "Now {m}, was {was}" },
  shortGive: { zh: "你多付了 {m}，店家会退给你。", en: "You've paid {m} too much. The shop will give it back." },
  shortGave: { zh: "你多付的 {m}，店家说已经退给你了。", en: "The shop says it's given back the {m} you paid too much." },
  shortChip: { zh: "店家改过", en: "Changed by the shop" },
  goneGive: { zh: "你付过的 {m}，店家会退给你。", en: "You paid {m}. The shop will give it back." },
  goneGave: { zh: "你付过的 {m}，店家说已经退给你了。", en: "The shop says it's given back the {m} you paid." },
  shortNot: { zh: "不想要了，取消这一单", en: "Cancel the order instead" },
  ifOut: { zh: "万一有一样没货", en: "If something runs out" },
  ifOutAsk: { zh: "先问我", en: "Ask me first" },
  ifOutLeave: { zh: "去掉它", en: "Leave it out" },
  ifOutAlike: { zh: "换差不多的", en: "Swap in something similar" },
  ifOutNone: { zh: "整单不要了", en: "Cancel the order" },
  liveCancelled: { zh: "订单被取消了", en: "Your order was cancelled" },
  seq: { zh: "第 {n} 位", en: "No. {n}" },
  statusCancelled: { zh: "已取消", en: "Cancelled" },
  tailTitle: { zh: "打开订单 {code}", en: "Open order {code}" },
  tailLabel: { zh: "下单电话的后四位", en: "Last four digits of the phone number you ordered with" },
  tailWrong: { zh: "订单号或电话后四位不对。", en: "The code or the last four digits don't match." },
  tailLocked: { zh: "试错太多次，这一单今天打不开了。明天再试，或者联系商家。", en: "Too many wrong tries: this order stays shut today. Try tomorrow, or ask the merchant." },
  // 你的单，只认你的账号 (T174)
  hiddenTitle: { zh: "是你的单吗？", en: "Is this your order?" },
  hiddenWhy: { zh: "登录下单时的账号，就看得到姓名、地址和留言，也能改单和评价。", en: "Sign in to the account you ordered with to see its name, address and messages, and to change or review it." },
  hiddenOther: { zh: "它是用另一个账号下的。登录那个账号，才看得到姓名、地址和留言，才能改单和评价。", en: "It was placed from another account. Sign in to that one to see its name, address and messages, and to change or review it." },
  hiddenBusy: { zh: "这会儿查不到你登录的是哪个账号，等一下再打开。", en: "We can't check your sign-in just now. Open this again in a moment." },
  hiddenGo: { zh: "登录", en: "Sign in" },
  payTitle: { zh: "付款", en: "To pay" },
  payMemo: { zh: "如果转账，请备注订单号", en: "For transfers, include your order number" },
  payWait: { zh: "有按重量卖的商品：等商家称重后告诉你实际金额再付。", en: "Something here is sold by weight: wait for the merchant to weigh it and tell you the amount." },
  finalAmount: { zh: "实际金额", en: "Final amount" },
  weighed: { zh: "实称 {w}", en: "weighed {w}" },
  itemsTitle: { zh: "商品", en: "What's in it" },
  change: { zh: "改订单", en: "Change it" },
  cancel: { zh: "取消订单", en: "Cancel it" },
  cancelAsk: { zh: "取消这一单？", en: "Cancel this order?" },
  cancelBody: { zh: "取消后东西会放回去，别人可以买。", en: "What it holds goes back for others to order." },
  cancelYes: { zh: "取消订单", en: "Cancel the order" },
  cancelNo: { zh: "先不取消", en: "Keep it" },
  cancelled: { zh: "取消了", en: "Cancelled" },
  noChange: { zh: "要改请联系商家。", en: "Contact the shop to request a change." },
  toOffer: { zh: "回到这个团", en: "Back to the group buy" },
  toShop: { zh: "回到店里", en: "Back to the shop" },
  orderedAt: { zh: "下单时间 {when}", en: "Ordered {when}" },

  // ---------- 勋章 (T75: src/engine/badges.ts; Badges.tsx) ----------
  permitsChecked: { zh: "卫生许可已由温村好物核实，其余为店家自己填写。", en: "Van Finds checked the health permit; the rest is as the shop states it." },
  healthShort1: { zh: "卫生许可", en: "Health permit" },
  healthShort2: { zh: "卫生已核实", en: "Permit verified" },
  homeBadges: { zh: "{n} 枚勋章", en: "{n} badge(s)" },
  badgesShop: { zh: "店铺勋章", en: "Shop badges" },
  badgesMine: { zh: "我的勋章", en: "My badges" },
  badgesCount: { zh: "{n}/{all}", en: "{n} of {all}" },
  badgeNext: { zh: "下一枚：{label}", en: "Next: {label}" },
  badgeTop: { zh: "已经满级", en: "Top level reached" },
  badgeNotYet: { zh: "还没拿到", en: "Not earned yet" },
  badgeLevels: { zh: "等级", en: "Levels" },
  badgeNewTitle: { zh: "新勋章！", en: "New badge!" },
  badgeNewMore: { zh: "还有 {n} 枚新勋章", en: "And {n} more new" },
  badgeNewOk: { zh: "太棒了", en: "Great" },
  badgeSeeAll: { zh: "看全部勋章", en: "See all badges" },
  badgeAboutShop: { zh: "勋章由温村好物按这家店真实的订单、预约、商品和评价自动颁发，商家买不到。", en: "Van Finds gives badges from the shop's real orders, visits, goods and reviews. They can't be bought." },
  badgeAboutHealth1: { zh: "商家登记了卫生许可号，并保证信息真实；温村好物还没有核实。", en: "The shop listed a health permit number and vouched for it. Van Finds hasn't checked it yet." },
  badgeAboutHealth2: { zh: "温村好物已核实这家店登记的卫生许可。", en: "Van Finds checked the health permit this shop listed." },
  bHealth: { zh: "卫生许可", en: "Health permit" },
  bSales: { zh: "销售额", en: "Sales" },
  bOrders: { zh: "订单", en: "Orders" },
  bVisits: { zh: "接待", en: "Visits" },
  bMade: { zh: "定制", en: "Made to order" },
  bGoods: { zh: "陈列", en: "On the shelf" },
  bPhotos: { zh: "图文俱全", en: "All pictured" },
  bStars: { zh: "好评", en: "Top rated" },
  bQuick: { zh: "回得快", en: "Quick to answer" },
  bRegulars: { zh: "回头客", en: "Regulars" },
  bYears: { zh: "老店", en: "Years open" },
  bShops: { zh: "探店", en: "Shops tried" },
  bReviews: { zh: "评价", en: "Reviews" },
  bPictures: { zh: "晒图", en: "Photo reviews" },
  bInvites: { zh: "邀请", en: "Invites" },
  bEarly: { zh: "尝鲜", en: "Early bird" },
  bHealth1: { zh: "已登记卫生许可", en: "Health permit on file" },
  bHealth2: { zh: "卫生许可 · 已核实", en: "Health permit · verified" },
  bSalesAt: { zh: "卖出 {money}", en: "{money} sold" },
  bFirstOrder: { zh: "第一单", en: "First order" },
  bOrdersAt: { zh: "{n} 单", en: "{n} orders" },
  bFirstVisit: { zh: "第一位客人", en: "First guest" },
  bVisitsAt: { zh: "接待 {n} 次", en: "{n} visits" },
  bFirstMade: { zh: "第一件定制", en: "First one made to order" },
  bMadeAt: { zh: "定制 {n} 件", en: "{n} made to order" },
  bGoodsAt: { zh: "陈列 {n} 个单品", en: "{n} goods on the shelf" },
  bPhotosAt: { zh: "{n} 件都有图", en: "{n} goods, all pictured" },
  bStarsAt: { zh: "{n} 条评价 {stars} 星以上", en: "{stars}★ or more from {n} reviews" },
  bQuickAt: { zh: "{n} 分钟内确认", en: "Answers within {n} minutes" },
  bRegularsAt: { zh: "{n} 位回头客", en: "{n} regulars" },
  bMonthsAt: { zh: "开店 {n} 个月", en: "{n} months open" },
  bYearsAt: { zh: "开店 {n} 年", en: "{n} year(s) open" },
  bShopsAt: { zh: "逛过 {n} 家店", en: "{n} shops tried" },
  bFirstReview: { zh: "第一条评价", en: "First review" },
  bReviewsAt: { zh: "{n} 条评价", en: "{n} reviews" },
  bPicturesAt: { zh: "晒图 {n} 次", en: "{n} photo review(s)" },
  bInvitesAt: { zh: "带来 {n} 位朋友", en: "{n} friend(s) brought" },
  bEarlyAt: { zh: "尝鲜 {n} 家新店", en: "First at {n} new shop(s)" },
  buyHowOrders: { zh: "在真实店铺下单就算（示例店不算）。", en: "Orders at real shops count (examples don't)." },
  buyHowShops: { zh: "在不同的店下过单。", en: "Order from different shops." },
  buyHowReviews: { zh: "收到货后写评价。", en: "Review an order once it's handed over." },
  buyHowPictures: { zh: "写评价时加上照片。", en: "Add photos to a review." },
  buyHowInvites: { zh: "朋友用你分享的下单链接下单。", en: "Friends order through the link you shared." },
  buyHowEarly: { zh: "在开张 30 天内的新店下单。", en: "Order at a shop in its first 30 days." },

  // ---------- 在线预约 (T80): on a shop's page, home and 我的 (its own pages' words: i18n-book.ts) ----------
  bookTitle: { zh: "在线预约", en: "Book ahead" },
  bookChip: { zh: "可预约", en: "Bookable" },
  bookTimes: { zh: "选时间预约", en: "Choose a time" },
  bookFreeNow: { zh: "现在空 {what}", en: "{what} free now" },
  bookFullNow: { zh: "现在满了", en: "Full right now" },
  bookTill: { zh: "营业到 {time}", en: "Open until {time}" },
  bookRound: { zh: "24 小时营业", en: "Open 24 hours" },
  bookOpens: { zh: "{when} 开门", en: "Opens {when}" },
  bookSoonest: { zh: "最近能约", en: "Next free" },
  bookFreeOf: { zh: "{name}：空 {n}，共 {of}", en: "{name}: {n} of {of} free" },
  bookPerHour: { zh: "{m} / 小时", en: "{m} an hour" },
  bookPerTime: { zh: "{m} / 次", en: "{m} each" },
  unitTable: { zh: "{n} 张台", en: "{n} table(s)" },
  unitDesk: { zh: "{n} 张桌", en: "{n} table(s)" },
  unitRoom: { zh: "{n} 间房", en: "{n} room(s)" },
  unitCourt: { zh: "{n} 个场地", en: "{n} court(s)" },
  unitSeat: { zh: "{n} 个位子", en: "{n} place(s)" },
  longHours: { zh: "{n} 小时", en: "{n} hour(s)" },
  longMinutes: { zh: "{n} 分钟", en: "{n} minutes" },
  bkChipWait: { zh: "等确认", en: "To confirm" },
  bkChipOk: { zh: "已约好", en: "Booked" },
  bkChipHere: { zh: "进行中", en: "On now" },
  meBookings: { zh: "预约", en: "Bookings" },
  meSeats: { zh: "在等空位", en: "Waiting for a spot" },
  seatStillFull: { zh: "还满着", en: "Still full" },
  seatFreeNow: { zh: "有位了，去约", en: "Open now: book it" },
  seatAnyTime: { zh: "几点都行", en: "Any time" },
  seatStop: { zh: "不等了", en: "Stop waiting" },
  pushOnBooking: { zh: "开始前一小时提醒你", en: "We'll remind you an hour before" },

  // ---------- 一起点 (T169): in the cart, on the order several people filled and in 我的 (its own words: i18n-party.ts) ----------
  togDoor: { zh: "叫朋友一起点", en: "Order together with friends" },
  togDoorLine: { zh: "一份运费，一个人取，每人多少自动算好", en: "One delivery, one pickup, and each share worked out" },
  togOpen: { zh: "你喊的一起点还开着", en: "Your shared order is still open" },
  togOpenLine: { zh: "看看谁放了什么", en: "See who added what" },
  togShare: { zh: "想合成一单？叫朋友一起点", en: "One order for all of you? Order together" },
  togMine: { zh: "一起点", en: "Ordering together" },
  togYours: { zh: "你喊的", en: "You started it" },
  togTheirs: { zh: "{name}喊的", en: "{name} started it" },
  togFilling: { zh: "还在点", en: "Still open" },
  togOrdered: { zh: "下单了", en: "Ordered" },
  togOrder: { zh: "{n} 个人一起点的", en: "{n} of you ordered this together" },
  togOrderLine: { zh: "每人多少，已经算好了", en: "Each share is worked out" },
  // ---------- 送礼物 (T158): at checkout, on the giver's order and in 我的 (its own words: i18n-present.ts) ----------
  presentToggle: { zh: "送给别人", en: "It's a gift" },
  presentYou: { zh: "你的联系方式", en: "Your details" },
  presentGo: { zh: "包好，拿链接", en: "Wrap it and get the link" },
  presentGoing: { zh: "正在包…", en: "Wrapping…" },
  presentLater: { zh: "TA 收下以后才下单、才付款。选送货的话，运费另加。", en: "Nothing is ordered or paid until they accept. Delivery, if they choose it, is added then." },
  presentFor: { zh: "送给{name}", en: "A gift for {name}" },
  presentTook: { zh: "{name}收下了，时间地点是 TA 自己选的。", en: "{name} accepted it, and chose when and where." },
  presentCard: { zh: "卡片：{words}", en: "Card: {words}" },
  presentHome: { zh: "送到 TA 填的地址", en: "To the address they gave the shop" },
  presentMine: { zh: "送出的礼物", en: "Gifts you're sending" },
  presentWaits: { zh: "等 TA 拆", en: "Not opened yet" },
  presentSeen: { zh: "TA 打开了，还没收下", en: "Opened, not accepted yet" },
  // ---------- 排队等位 (T85): on a shop's page, home and 我的 (its own pages' words: i18n-line.ts) ----------
  lineTake: { zh: "取号排队", en: "Join the line" },
  lineAll: { zh: "现在去要等位", en: "There's a wait right now" },
  lineSome: { zh: "{names}要等位", en: "{names}: there's a wait" },
  lineWalkIn: { zh: "没预约也能来", en: "No booking? Come anyway" },
  lineWaiting: { zh: "{n} 组在等", en: "{n} waiting" },
  lineNobody: { zh: "没人在等", en: "Nobody waiting" },
  lineAbout: { zh: "约 {time}", en: "about {time}" },
  lineYours: { zh: "你的号", en: "Your number" },
  lineNo: { zh: "{n} 号", en: "No. {n}" },
  lineAhead: { zh: "前面 {n} 组", en: "{n} ahead of you" },
  lineNext: { zh: "下一个就是你", en: "You're next" },
  lineTurn: { zh: "到你了", en: "It's your turn" },
  meLine: { zh: "排队中", en: "In line" },
  pushOnLine: { zh: "快到你和到你的时候，都会通知你", en: "We'll tell you when you're next, and when it's your turn" },

  // ---------- 定制 (T83): on a shop's page, home and 我的 (its own pages' words: i18n-custom.ts) ----------
  customTitle: { zh: "定制", en: "Made to order" },
  customLine: { zh: "发几张图，说说想要的样子。店家报价，你点头才算数。", en: "Send pictures and say what you'd like. The shop names a price, and nothing is fixed until you say yes." },
  customDoor: { zh: "发图给店家，做你想要的样子", en: "Send a picture, have it made" },
  customFrom: { zh: "{m} 起", en: "From {m}" },
  customPill: { zh: "定制 {m} 起", en: "Made to order from {m}" },
  customDays: { zh: "提前 {n} 天", en: "{n} day(s) ahead" },
  customGo: { zh: "说说我想要的", en: "Say what you'd like" },
  customChip: { zh: "可定制", en: "Custom orders" },
  meCustoms: { zh: "定制", en: "Custom orders" },
  cuNew: { zh: "等报价", en: "Waiting for a price" },
  cuQuoted: { zh: "报价了，等你点头", en: "Priced, up to you" },
  cuAgreed: { zh: "说定了", en: "Agreed" },
  cuMaking: { zh: "制作中", en: "Being made" },
  cuReady: { zh: "做好了", en: "Ready" },
  cuDone: { zh: "已交付", en: "Done" },
  cuDeclined: { zh: "做不了", en: "Turned down" },
  cuCancelled: { zh: "已取消", en: "Called off" },
  cuFresh: { zh: "有新消息", en: "Something new" },
  pushOnCustom: { zh: "报价了、做好了，都会告诉你", en: "You'll hear when it's priced and when it's ready" },

  // ---------- a merchant ----------
  myLink: { zh: "商家入口", en: "For merchants" },
} as const;

export type Key = keyof typeof STRINGS | keyof typeof REPORT_STRINGS | keyof typeof SHORT_STRINGS | keyof typeof REFER_STRINGS | keyof typeof FILE_STRINGS | keyof typeof MOMENT_STRINGS | keyof typeof MY_STRINGS | keyof typeof SELL_STRINGS | keyof typeof BOOK_STRINGS | keyof typeof LINE_STRINGS | keyof typeof CUSTOM_STRINGS | keyof typeof MAKE_STRINGS | keyof typeof SCREEN_STRINGS | keyof typeof TABLE_STRINGS | keyof typeof HALL_STRINGS | keyof typeof RUN_STRINGS | keyof typeof INSTALL_STRINGS | keyof typeof PASTE_STRINGS | keyof typeof GIVE_STRINGS | keyof typeof PARTY_STRINGS | keyof typeof LABEL_STRINGS | keyof typeof WRITE_STRINGS | keyof typeof CHAIN_STRINGS | keyof typeof OWE_STRINGS | keyof typeof BILL_STRINGS | keyof typeof COST_STRINGS | keyof typeof PREP_STRINGS | keyof typeof WEEK_STRINGS | keyof typeof TALK_STRINGS | keyof typeof PRESENT_STRINGS;
type Line = { readonly zh: string; readonly en: string };
const lines: Record<string, Line> = { ...STRINGS };
/** The merchant's pages bring their own words (src/client/i18n-my.ts), and so do the 开店 page (src/client/i18n-sell.ts) and 在线预约's (src/client/i18n-book.ts), 排队等位's (src/client/i18n-line.ts), 送礼物's (src/client/i18n-present.ts) and 定制's (src/client/i18n-custom.ts, and i18n-make.ts for the shop's side), and 送货路线's (src/client/i18n-run.ts). */
/** Whether a page's words have come (a merchant's are a script of their own). */
export const knows = (key: Key): boolean => key in lines;
export function addStrings(more: Record<string, Line>): void {
  Object.assign(lines, more);
}

/** The language chosen on this phone, as another page may have changed it since. */
export const storedLang = (): Lang | null => {
  try {
    const value = localStorage.getItem("tuan.lang");
    return value === "zh" || value === "en" ? value : null;
  } catch {
    return null;
  }
};

/** WeChat's own browser, WeCom's, and a mini program's pages all say so in the user agent. */
export const inWeChat = (): boolean => /MicroMessenger/i.test(navigator.userAgent);
/**
 * Whether a download is one here. The app on an iPhone's home screen has none (T233): a press leaves the page for another that
 * shows the file's name and little else.
 */
export const downloads = (): boolean => (navigator as Navigator & { standalone?: boolean }).standalone !== true;

let lang: Lang = storedLang() ?? (inWeChat() || /^zh\b/i.test(navigator.language || "zh") ? "zh" : "en");
const listeners = new Set<() => void>();

export const getLang = (): Lang => lang;
export function setLang(next: Lang): void {
  lang = next;
  written = false;
  try {
    localStorage.setItem("tuan.lang", next);
  } catch {
    // private mode: it lasts as long as the page
  }
  document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  for (const listener of listeners) listener();
}
export const onLang = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

// ---------- 商家的话，两种语言 (T82, src/engine/words.ts) ----------

const saying = new Map<string, string>();
/** Names said before are kept on this phone: the shops and goods it remembers read right before any answer comes. */
const SAYING_KEPT = 300;
try {
  const kept: unknown = JSON.parse(localStorage.getItem("tuan.saying") ?? "[]");
  if (Array.isArray(kept)) for (const [src, is] of kept as unknown[][]) if (typeof src === "string" && typeof is === "string") saying.set(src, is);
} catch {
  // (none kept, or not readable: they come with the next answer)
}
/** The merchant's own words are shown (看原文), until the page is left or the language changed. */
let written = false;
export const asWritten = (): boolean => written;
export function showWritten(on: boolean): void {
  written = on;
  for (const listener of listeners) listener();
}

/** 商家后台: what a shop wrote stays as it wrote it (but for someone looking at an example shop's, src/client/my.tsx). */
let own = false;
export function ownWords(): void {
  own = true;
}

/** What an answer brought: the merchant's texts in it, in the other language. */
export function learn(more: Record<string, string> | undefined): void {
  if (!more) return;
  for (const [src, is] of Object.entries(more)) {
    saying.delete(src);
    // (a dot between two parts stays with the first: no line begins with one)
    saying.set(src, is.replaceAll(" · ", "\u00a0· "));
  }
  try {
    const names = [...saying].filter(([src]) => src.length <= 60 && langOf(src) !== lang).slice(-SAYING_KEPT);
    if (names.length) localStorage.setItem("tuan.saying", JSON.stringify(names));
  } catch {
    // (a phone that keeps nothing: this visit's alone)
  }
}
/** What a merchant wrote, in the reader's language: its translation, or as it is where it has none (or needs none). */
export const said = (text: string): string => (!saying.size || written || own ? text : inLang(text, lang, saying));
/** A list the server made of a merchant's names ("水饺、扣肉…"), each as it's read here. */
export const listSaid = (text: string): string => text.replace(/…$/, "").split(LISTED).map(said).join(t("homeAnd")) + (text.endsWith("…") ? "…" : "");
/** Whether any of these texts is one the reader sees translated (or would, but for 看原文). */
export const translated = (...texts: (string | null | undefined)[]): boolean => texts.some((text) => !!text && inLang(text, lang, saying) !== text);

/** A line in the reader's language, with {placeholders} filled in. In English, "(s)" follows {n}: 1 item, 2 items. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  // (示例店的商家后台: there, what didn't go is a change it doesn't make, src/client/look.ts)
  if (key === "failed" && lookingAt()) key = "lookOnly";
  // (a merchant's word on a buyer's page would show as its key: tests/design.test.mjs makes sure none is asked for there)
  // (a name in a line is said in the line's language: 看大图：Pork dumplings)
  const word = (value: string | number | undefined) => (typeof value === "string" ? said(value) : String(value ?? ""));
  return (lines[key]?.[lang] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => word(vars[name])).replace(/\(s\)/g, vars.n === 1 ? "" : "s");
}

/** Pickup progress is separate from payment, including on the orders list. */
export function pickupStage(status: OrderStatus, arrived: boolean): Key {
  return arrived ? "stageArrivedPickup" : status === "confirmed" ? "stageConfirmed" : "stageWaitConfirm";
}

/** (`claimed`: they've told the shop they paid, T150) */
export function paymentHint(order: Pick<BuyerOrder, "status" | "paid" | "final" | "lines">, changed = false, claimed = false): string {
  if (changed) return t("checkWeightPayment");
  if (order.paid) return t("stagePaid");
  if (claimed && order.final !== null) return t("stageClaimed");
  if (order.status !== "confirmed") return t("stageWaitConfirmLine");
  if (order.final === null) return t("stageWaitWeight");
  return t(order.lines.some(line => weighed(line.unit)) ? "stageWeightReady" : "stagePay");
}

export function inviteRewardText({ off, min }: Pick<InviteTerms, "off" | "min">): string {
  return t(min ? "inviteRewardMin" : "inviteReward", { off: plainDollars(off), min: plainDollars(min) });
}

export const inviteValidity = (days?: number) => days && days > 0 ? t("inviteValid", { n: days }) : "";

/** "袋", "lb" */
export const unitName = (unit: Unit): string => unitNames[unit][lang];
/** "2 袋", "2 bags", "1.5 lb" */
export const amountOf = (unit: Unit, qty: number): string => amountIn(unit, qty, lang);
export function packPrice(unit: Unit, written: string, from = false): string {
  // (in the reader's language first, T140: its translation is kept by the words as written; then "1 L" and "12 pack" stay on one line)
  const pack = said(written).replace(/(\d) (?=\p{L}{1,5}(?!\p{L}))/gu, "$1\u00a0");
  const per = unit === "g" ? (lang === "zh" ? "100 克" : "100 g") : unitName(unit);
  return t(unit === "each" ? (from ? "packFromEach" : "packEach") : (from ? "packFrom" : "packUnit"), { m: "\u0000", unit: per, pack });
}
/** 已售: a count as a shop window rounds it (87, 300+, 1万+). */
export const soldWords = (n: number): string => roundedCount(n, lang);
// Times of day, in the reader's language (T186): "20:00", "8 pm", and never cut between the two.
const oneLine = (time: string): string => time.replace(/ (?=[ap]m\b)/g, "\u00a0");
/** A moment's time. `whole`: on a clock's own face, "8:00 pm". */
export const clockText = (ms: number, whole = false): string => oneLine(clockOf(ms, lang, whole));
/** From one to the other: "14:00–16:30", "2–4:30 pm". */
export const clockSpan = (from: number, to: number): string => oneLine(spanOf(from, to, lang));
/** So many minutes into a day; past its end, the next day's. */
export const minuteText = (minutes: number, whole = false): string => oneLine(timeText(Math.floor(minutes / 60) % 24, minutes % 60, lang, whole));
/** 预约时间: a booked time, as the order and the merchant's list say it ("12月5日 周六 11:00–11:30", "Sat Dec 5, 11–11:30 am"). */
export const slotWords = (slot: { at: number; end: number }): string => oneLine(slotText(slot, lang));
/** 预约时间, a day to pick at checkout: 今天 / 明天 / its weekday, and its date ("12月5日", "Dec 5"). */
export function slotDayWords(day: string, today: string): { top: string; date: string } {
  const [, month, date] = day.split("-").map(Number);
  const after = Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  const week = weekdayOf(day);
  const top = after === 0 ? t("slotToday") : after === 1 ? t("slotTomorrow") : lang === "zh" ? `周${"日一二三四五六"[week]}` : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][week];
  return { top, date: lang === "zh" ? `${month}月${date}日` : `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1]} ${date}` };
}

const WEEKDAYS = { zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortWeekday = (day: string) => WEEKDAYS[lang][weekdayOf(day)];

export function pickupDayLabel(day: string, offset: number) {
  if (offset < 2) return t(offset ? "slotTomorrow" : "slotToday");
  const [, month, number] = day.split("-").map(Number);
  const date = lang === "zh" ? `${month}/${number}` : `${MONTHS[month - 1]} ${number}`;
  return `${shortWeekday(day)} ${date}`;
}

/** A day as Vancouver's clock shows it (UTC-7 all year, src/engine/time.ts): "11月18日 周三", "Wed, Nov 18". */
export function dayText(ms: number): string {
  const d = new Date(ms - 7 * 3_600_000);
  return lang === "zh" ? `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${WEEKDAYS.zh[d.getUTCDay()]}` : `${WEEKDAYS.en[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
const hourText = (ms: number): string => minuteText(Math.floor((ms - 7 * 3_600_000) / 60_000) % 1440);
/** A moment, the same way: "11月18日 周三 20:00", "Wed, Nov 18, 8 pm". */
export const whenText = (ms: number): string => (lang === "zh" ? `${dayText(ms)} ${hourText(ms)}` : `${dayText(ms)}, ${hourText(ms)}`);
/** When somebody wrote: the hour alone today ("23:43", "11:43 pm"), else the day with it. */
export const saidAt = (ms: number, now = nowish()): string => (dayText(ms) === dayText(now) ? hourText(ms) : whenText(ms));
/** How long is left: "2 天 3 小时", "45 分钟". */
export function leftText(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes >= 48 * 60) return t("days", { n: Math.floor(minutes / 1440) });
  // (a day or an hour to the dot has nothing after it: 1 天, not 1 天 0 小时)
  const hours = Math.floor((minutes - 1440) / 60);
  if (minutes >= 24 * 60) return hours ? `${t("days", { n: 1 })} ${t("hours", { n: hours })}` : t("days", { n: 1 });
  if (minutes >= 120 || minutes === 60) return t("hours", { n: Math.floor(minutes / 60) });
  if (minutes > 60) return `${t("hours", { n: 1 })} ${t("minutes", { n: minutes - 60 })}`;
  return t("minutes", { n: minutes });
}

document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
