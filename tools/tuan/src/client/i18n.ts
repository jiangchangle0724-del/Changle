// Every word a person reads, in Chinese and in English. The language is the one this phone last
// chose here; else Chinese inside WeChat, whatever language the phone is in (Steve, 2026-11-14:
// group buys are passed around in WeChat groups); else the phone's own. The switch at the top
// right changes it at any time. What a merchant wrote (names, notes, how to pay) shows as they
// wrote it.
//
// These are the words a buyer's pages use (the merchant's pages use some too); the ones only the
// merchant's pages use come with those pages (src/client/i18n-my.ts), so a buyer never downloads
// them.
import { slotText, weekdayOf } from "../engine/slots";
import { roundedCount } from "../engine/hot";
import type { Unit } from "../engine/types";
import type { MY_STRINGS } from "./i18n-my";

export type Lang = "zh" | "en";

const STRINGS = {
  brand: { zh: "温村好物", en: "Van Finds" },
  switchLang: { zh: "English", en: "中文" },
  close: { zh: "关闭", en: "Close" },
  loading: { zh: "正在打开", en: "Opening" },
  retry: { zh: "再试一次", en: "Try again" },
  copyCode: { zh: "复制订单号", en: "Copy the code" },
  copyEmail: { zh: "复制收款邮箱", en: "Copy the email" },
  copyPay: { zh: "复制付款方式", en: "Copy this" },
  copyContact: { zh: "复制联系方式", en: "Copy this" },
  copied: { zh: "复制好了", en: "Copied" },
  copyByHand: { zh: "按住下面这一行，全选再复制", en: "Press and hold the line below, select all, and copy" },
  netDown: { zh: "连不上，看看网络再试一次", en: "Can't connect. Check the network and try again." },
  failed: { zh: "出了点问题，稍后再试", en: "Something went wrong. Try again in a moment." },
  limit: { zh: "这个网络今天试得太多了，明天再来", en: "Too many tries from this network today. Come back tomorrow." },

  // ---------- home ----------
  homeLine: { zh: "私厨、烘焙、手作、手工皂……大温的小店都在这里，点开就能下单，不用注册。", en: "Home kitchens, bakers, makers and more from Greater Vancouver. Open a shop and order, no sign-up." },
  homeTitle: { zh: "大温小店的好东西", en: "Good things from small shops nearby" },
  homeSearch: { zh: "搜店、商品或者团购", en: "Search shops and goods" },
  searchGoods: { zh: "找到的商品", en: "Items found" },
  searchGroup: { zh: "团购", en: "group buy" },
  searchMore: { zh: "先列出最相关的 {n} 样，多打几个字能找得更准。", en: "The {n} closest matches. Add a word to narrow it down." },
  searchRecent: { zh: "最近搜过", en: "Recent searches" },
  searchClear: { zh: "清除", en: "Clear" },
  homeKinds: { zh: "按种类看", en: "By kind" },
  homeAll: { zh: "全部", en: "All" },
  homeOpen: { zh: "正在团购", en: "Group buys open now" },
  homeFailed: { zh: "没打开，下拉刷新或者过一会儿再试。", en: "That didn't load. Refresh, or try again in a moment." },
  homeNone: { zh: "还没有开张的小店。小店开张以后会出现在这里。", en: "No shops are open yet. They'll show up here once they are." },
  homeNothing: { zh: "没有找到。换个词，或者看看全部。", en: "Nothing found. Try another word, or look at them all." },
  homeShops: { zh: "小店", en: "Shops" },
  homeShopOpen: { zh: "{n} 个团在开", en: "{n} open" },
  homeOrders: { zh: "已有 {n} 单", en: "{n} order(s) in" },
  homeGoodsMore: { zh: "{goods} 等 {n} 样", en: "{goods} and more ({n} in all)" },
  homeAnd: { zh: "、", en: ", " },
  homePickups: { zh: "{n} 个自提点", en: "{n} pickup point(s)" },
  homeDelivers: { zh: "送到 {areas}", en: "Delivers to {areas}" },
  homeFree: { zh: "满 {amount} 免运费", en: "Free delivery from {amount}" },
  homeWeighed: { zh: "称重计价", en: "Priced by weight" },
  homeCta: { zh: "在大温做小生意？", en: "Run a small business in Greater Vancouver?" },
  homeCtaLine: { zh: "在温村好物开一家店：装修店铺、展示商品、开团购，都在手机上，不抽成。", en: "Open a shop on Van Finds: dress your page, show your goods, run group buys, all on your phone, and no cut." },
  homeCtaButton: { zh: "申请开店", en: "Apply for a shop" },
  myOrders: { zh: "这部手机下过的单", en: "Orders from this phone" },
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
  joined: { zh: "已有 {n} 单跟团 · 看名单", en: "{n} order(s) in · see the list" },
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
  paused: { zh: "暂停接单", en: "Not taking orders" },
  pausedLine: { zh: "这家店现在不接单。", en: "This shop isn't taking orders right now." },
  days: { zh: "{n} 天", en: "{n}d" },
  hours: { zh: "{n} 小时", en: "{n}h" },
  minutes: { zh: "{n} 分钟", en: "{n}m" },
  howToGet: { zh: "怎么拿", en: "Pickup and delivery" },
  pickupCount: { zh: "自提 {n} 处", en: "{n} pickup point(s)" },
  deliveryCount: { zh: "送货 {n} 个区", en: "{n} delivery area(s)" },
  pickup: { zh: "自提", en: "Pickup" },
  delivery: { zh: "送货", en: "Delivery" },
  post: { zh: "邮寄", en: "By post" },
  postCount: { zh: "可邮寄", en: "post" },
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
  caseSize: { zh: "整箱进货，一箱 {n}", en: "Comes in cases of {n}" },
  caseShort: { zh: "这一箱还差 {n}", en: "{n} more fills this case" },
  caseNext: { zh: "已凑满 {full} 箱，下一箱还差 {n}", en: "{full} full, {n} more fills the next" },
  caseFull: { zh: "刚好凑满 {n} 箱", en: "Exactly {n} full case(s)" },
  caseYou: { zh: "算上你的", en: "With yours" },
  arrivedTitle: { zh: "货到了", en: "The goods are in" },
  pickupCodeTitle: { zh: "取货码", en: "Pickup code" },
  pickupCodeLine: { zh: "取货时给商家看这个码，商家用手机相机扫一下，就能找到你这一单。", en: "Show this when you pick up: the merchant scans it with their phone's camera to find your order." },
  caseAbout: { zh: "商家按整箱进这样东西，一箱 {size}。大家的订单一起凑满一箱；截单时最后一箱没凑满的话，商家会跟你联系。", en: "The merchant gets this by the case, {size} a case. Everyone's orders fill it together; if the last case isn't full when orders close, the merchant will be in touch." },
  leastLine: { zh: "{n} 起", en: "from {n}" },
  allergens: { zh: "含：{a}", en: "Contains: {a}" },
  add: { zh: "加一份 {name}", en: "Add one {name}" },
  less: { zh: "减少 {name}", en: "Less {name}" },
  more: { zh: "增加 {name}", en: "More {name}" },
  choose: { zh: "选重量：{name}", en: "Choose a weight: {name}" },
  optsLabel: { zh: "选规格：{name}", en: "Choose an option: {name}" },
  priceFrom: { zh: "{m} 起 / {unit}", en: "From {m} / {unit}" },
  byWeight: { zh: "按磅称重，下单是预估，称重后多退少补。", en: "Sold by weight. The order is an estimate; you pay what the scale says." },
  estimate: { zh: "预估", en: "about" },
  addToCart: { zh: "加入 · {m}", en: "Add · {m}" },
  update: { zh: "更新 · {m}", en: "Update · {m}" },
  remove: { zh: "不要了", en: "Remove" },
  roster: { zh: "接龙名单", en: "Who's in" },
  rosterCount: { zh: "已有 {n} 单", en: "{n} order(s) so far" },
  rosterEmpty: { zh: "还没有人下单，你来第一单。", en: "Nobody yet. Be the first." },
  rosterRow: { zh: "{n} 件", en: "{n} item(s)" },
  rosterAnon: { zh: "一位买家", en: "A buyer" },
  rosterMore: { zh: "展开全部 {n} 单", en: "Show all {n}" },
  contact: { zh: "联系商家", en: "Contact" },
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
  kindOther: { zh: "其他好物", en: "Other finds" },
  shopGoods: { zh: "店里的商品", en: "Our goods" },
  shopHot: { zh: "热卖", en: "Popular" },
  wasLabel: { zh: "原价", en: "was" },
  pictureOf: { zh: "{name}，第 {n} 张，共 {of} 张", en: "{name}, picture {n} of {of}" },
  dealSpend: { zh: "满 {min} 减 {off}", en: "{off} off {min}+" },
  dealPercent: { zh: "{n} 折", en: "{p}% off" },
  dealCents: { zh: "减 {m}", en: "{m} off" },
  dealSpendLine: { zh: "满减（{deal}）", en: "Spend and save ({deal})" },
  // 多件优惠 (src/engine/multi.ts): every so-many-th one of a good cheaper
  multiFree: { zh: "买{zh}送一", en: "Buy {n}, get 1 free" },
  multiHalf: { zh: "第{zh}件半价", en: "Every {nth} half price" },
  multiOff: { zh: "第{zh}件{zhe}折", en: "Every {nth} {pct}% off" },
  dealMultiLine: { zh: "{deal}（{name}）", en: "{deal} ({name})" },
  multiGot: { zh: "{deal} · 省 {m}", en: "{deal} · save {m}" },
  multiMore: { zh: "再加 {n} 件 · {deal}", en: "{n} more: {deal}" },
  dealCodeLine: { zh: "优惠码 {code}（{terms}）", en: "Code {code} ({terms})" },
  dealGot: { zh: "已减 {m}", en: "{m} off" },
  dealMore: { zh: "再买 {m} 减 {off}", en: "Add {m} more to save {off}" },
  couponMore: { zh: "再买 {m} 就能用减 {off} 的券", en: "Add {m} more to use your {off} coupon" },
  fillTitle: { zh: "凑单推荐", en: "Add a little more" },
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
  dealCodePlaceholder: { zh: "有优惠码就填这里", en: "Got a code? Type it here" },
  dealCodeApply: { zh: "使用", en: "Apply" },
  dealCodeOff: { zh: "不用了", en: "Remove" },
  dealCodeRemove: { zh: "不用优惠码 {code}", en: "Remove the code {code}" },
  dealCodeMin: { zh: "满 {m} 才能用这个码", en: "This code needs {m} of goods" },
  errCode: { zh: "没有这个优惠码，看看是不是打错了", en: "That code doesn't work here. Check the spelling." },
  errCodeUsed: { zh: "这个优惠码已经用完了", en: "That code has been used up." },
  errCodeOnce: { zh: "这个电话号码已经用过这个优惠码了", en: "This phone number has used that code already." },
  goodSold: { zh: "已售 {n} 单", en: "Ordered {n} times" },
  soldTile: { zh: "已售 {n} 单", en: "{n} orders" },
  shopAgain: { zh: "{p}% 的顾客回头买过", en: "{p}% of buyers came back" },
  goodShare: { zh: "分享", en: "Share" },
  goodCopyLink: { zh: "复制链接", en: "Copy the link" },
  goodAbout: { zh: "商品介绍", en: "About it" },
  goodReviews: { zh: "买过的人说", en: "What buyers say" },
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
  saleOn: { zh: "限时特价", en: "Limited-time price" },
  saleEnds: { zh: "距结束 {clock}", en: "Ends in {clock}" },
  saleClockDays: { zh: "{d} 天 {clock}", en: "{d}d {clock}" },
  saleNext: { zh: "最快 {clock} 结束", en: "Next ends in {clock}" },
  saleSoon: { zh: "{when} 开始限时特价 {m}", en: "Sale price {m} from {when}" },
  errPrice: { zh: "有商品的价格变了，看一眼再下单。", en: "A price has changed. Have a look, then order." },
  savedLine: { zh: "比原价省了", en: "Saved on prices before" },
  orderAgain: { zh: "再来一单", en: "Order again" },
  starsLabel: { zh: "{n} 星", en: "{n} star(s)" },
  ratingLabel: { zh: "{stars} 星，{n} 条评价", en: "{stars} stars, {n} review(s)" },
  reviewsCount: { zh: "{n} 条评价", en: "{n} review(s)" },
  reviewsTitle: { zh: "评价", en: "Reviews" },
  reviewsOf: { zh: "{shop} 的评价（{n}）", en: "Reviews of {shop} ({n})" },
  reviewsAll: { zh: "看全部 {n} 条评价", en: "All {n} reviews" },
  reviewsMore: { zh: "再看一些", en: "More" },
  reviewBought: { zh: "买了：{goods}", en: "Bought: {goods}" },
  reviewReply: { zh: "商家回复", en: "The shop replied" },
  reviewMine: { zh: "你的评价", en: "Your review" },
  reviewAsk: { zh: "这一单怎么样？", en: "How was this order?" },
  reviewStars: { zh: "给几颗星", en: "How many stars" },
  reviewWords: { zh: "说说这一单（选填）", en: "A few words (optional)" },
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
  reviewSend: { zh: "发表评价", en: "Post the review" },
  reviewNeedStars: { zh: "先选几颗星", en: "Pick the stars first" },
  reviewDone: { zh: "这一单已经评价过了", en: "This order has its review already" },
  reviewThanks: { zh: "谢谢你的评价！", en: "Thanks for the review!" },
  tabHome: { zh: "首页", en: "Home" },
  tabCart: { zh: "购物车", en: "Cart" },
  tabMe: { zh: "我的", en: "Me" },
  tabsLabel: { zh: "主菜单", en: "Main" },
  cartsN: { zh: "，{n} 个购物车里有东西", en: ", {n} with something in" },
  meHint: { zh: "订单和收藏都存在这台手机上，不用注册。", en: "Your orders and saved shops are kept on this phone: no account needed." },
  meNone: { zh: "这台手机上还没有订单。", en: "No orders from this phone yet." },
  meAll: { zh: "全部 {n}", en: "All {n}" },
  meGoing: { zh: "进行中 {n}", en: "Under way {n}" },
  meToReview: { zh: "待评价 {n}", en: "To review {n}" },
  stateNew: { zh: "待确认", en: "To be confirmed" },
  statePickup: { zh: "待取货", en: "To pick up" },
  stateDelivery: { zh: "待送达", en: "On its way" },
  statePost: { zh: "待寄出", en: "To be sent" },
  stateReview: { zh: "待评价", en: "To review" },
  stateDone: { zh: "已完成", en: "Done" },
  meReviewIt: { zh: "去评价", en: "Review it" },
  meReviews: { zh: "我写的评价", en: "My reviews" },
  meLookFailed: { zh: "订单的最新情况没拿到，点开订单可以看。", en: "Couldn't get where the orders stand: open one to see." },
  cartsNone: { zh: "购物车是空的。", en: "The cart is empty." },
  cartsGone: { zh: "这个团找不到了", en: "This group buy is gone" },
  cartsClosed: { zh: "已经截单，不能下单了", en: "Closed: it takes no more orders" },
  cartsEmpty: { zh: "清空", en: "Empty it" },
  cartsMore: { zh: "等 {n} 样", en: "and {n} more" },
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
  meGoods: { zh: "收藏的商品", en: "Saved items" },
  meGoodsGone: { zh: "有 {n} 样收藏的商品已经下架了。", en: "{n} saved item(s) are gone." },
  meGoodsClear: { zh: "清掉", en: "Clear them" },
  homeKept: { zh: "收藏的店", en: "Saved shops" },
  storeOpen: { zh: "随时下单", en: "Order any day" },
  storePaused: { zh: "暂停接单", en: "Not taking orders just now" },
  storePausedLine: { zh: "这家店暂时不接单，过几天再来看看。", en: "This shop isn't taking orders just now. Come back in a few days." },
  homeGoods: { zh: "好物", en: "Finds" },
  homeSales: { zh: "限时特价", en: "Limited-time deals" },
  homeForYou: { zh: "为你推荐", en: "For you" },
  whyAgain: { zh: "你买过", en: "Had before" },
  whyKept: { zh: "你收藏过", en: "Saved" },
  whySale: { zh: "特价", en: "On sale" },
  whyNew: { zh: "新品", en: "New" },
  whyKeptShop: { zh: "收藏的店", en: "Saved shop" },
  whyBoughtShop: { zh: "买过的店", en: "Ordered here" },
  goodSoldOut: { zh: "卖完了", en: "Sold out" },
  shopBuys: { zh: "正在团购", en: "Group buys open now" },
  shopAbout: { zh: "关于我们", en: "About us" },
  shopGallery: { zh: "相册", en: "Photos" },
  shopHours: { zh: "营业时间", en: "Hours" },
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
  weighNote: { zh: "按磅的商品称重后多退少补。", en: "Anything sold by weight is settled once it's weighed." },

  // ---------- checkout ----------
  checkoutTitle: { zh: "确认订单", en: "Check out" },
  changeTitle: { zh: "改订单 {code}", en: "Change order {code}" },
  leaveAsIs: { zh: "不改了，回到订单", en: "Leave it as it is" },
  back: { zh: "返回", en: "Back" },
  meStamps: { zh: "集点卡", en: "Stamp cards" },
  helpful: { zh: "有用", en: "Helpful" },
  helpfulN: { zh: "有用 {n}", en: "Helpful · {n}" },
  helpfulLabel: { zh: "觉得有用（{n} 人觉得有用）", en: "Helpful ({n} found it helpful)" },
  helpfulCount: { zh: "{n} 人觉得有用", en: "{n} found this helpful" },
  reviewsSort: { zh: "怎么排", en: "Order" },
  reviewsNewest: { zh: "最新", en: "Newest" },
  reviewsHelpful: { zh: "最有用", en: "Most helpful" },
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
  stampHave: { zh: "集了 {have} 个，满 {need} 个送券", en: "{have} of {need} stamps" },
  stampLeft: { zh: "再买 {n} 单就送 {off} 券", en: "{n} more to get {off} off" },
  stampReady: { zh: "有 {n} 张 {off} 券，下单时自动用上", en: "{n} × {off} off, used at checkout" },
  stampUse: { zh: "去使用", en: "Use it" },
  stampCoupon: { zh: "集点卡券", en: "Stamp card coupon" },
  stampAuto: { zh: "已自动用上你的集点卡券", en: "Your stamp card coupon is on." },
  dealStampLine: { zh: "集点卡券（{terms}）", en: "Stamp card ({terms})" },
  stampGone: { zh: "集点卡券用不了了（可能已经用过），先去掉了。", en: "The stamp card coupon can't be used (maybe it was used already), so it's off." },
  slotPickup: { zh: "取货时间", en: "Pickup time" },
  slotDelivery: { zh: "送达时间", en: "Delivery time" },
  slotToday: { zh: "今天", en: "Today" },
  slotTomorrow: { zh: "明天", en: "Tomorrow" },
  slotFull: { zh: "已满", en: "Full" },
  slotNone: { zh: "暂时没有可以预约的时间，换一种方式或者晚点再来。", en: "No times left to book for now. Choose another way, or come back later." },
  slotDays: { zh: "选日子", en: "Pick a day" },
  slotKept: { zh: "原来约的时间：{when}", en: "Your time: {when}" },
  needSlot: { zh: "选一个时间", en: "Pick a time" },
  errSlot: { zh: "这个时间约不了了，换一个吧。", en: "That time can't be booked any more. Pick another." },
  errSlotFull: { zh: "这个时间刚刚约满了，换一个吧。", en: "That time just filled up. Pick another." },
  orderSlot: { zh: "预约 {when}", en: "Booked for {when}" },
  howLabel: { zh: "怎么拿", en: "How you'll get it" },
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
  errMany: { zh: "这个电话在这个团里的订单已经到上限了。可以改之前的单。", en: "This phone number has as many orders here as one may. You can change an earlier one." },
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
  stageWaitConfirm: { zh: "等商家确认", en: "Waiting for the merchant" },
  stageWaitConfirmLine: { zh: "确认以后，这里会自己更新。", en: "This updates by itself once they confirm." },
  stagePay: { zh: "商家确认了，请付款", en: "Confirmed: time to pay" },
  stagePayLine: { zh: "付款时在备注里写订单号 {code}。", en: "Put the order code {code} in the payment note." },
  stageWaitGoods: { zh: "已付款，等到货", en: "Paid: waiting for the goods" },
  stageWaitGoodsLine: { zh: "到货了，这里会告诉你。", en: "This says so when they're in." },
  stageArrivedPickup: { zh: "到货了，可以去取了", en: "In: ready to pick up" },
  stageArrivedDelivery: { zh: "到货了，按约好的时间送", en: "In: coming as arranged" },
  stageArrivedPost: { zh: "到货了，就要寄出", en: "In: about to be posted" },
  stagePicked: { zh: "取到了", en: "Picked up" },
  stageDelivered: { zh: "送到了", en: "Delivered" },
  stageSent: { zh: "寄出了", en: "Posted" },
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
  pushOnMerchant: { zh: "开好了：来了新订单，手机锁着也会通知你。", en: "Done: you'll hear of new orders, even with the phone locked." },
  pushOffSaid: { zh: "不再通知了。", en: "Notifications off." },
  pushDenied: { zh: "通知被关掉了：在手机的设置里给这个网站（或温村好物）打开通知。", en: "Notifications are blocked: allow them for this site (or Van Finds) in your phone's settings." },
  pushInstall: { zh: "先把温村好物放到手机桌面（「我的」里有怎么放），才能收到通知。", en: "Put Van Finds on your home screen first (Me shows how), then you can get notifications." },
  pushFailed: { zh: "没开成，稍后再试。", en: "That didn't work. Try again in a bit." },
  liveKept: { zh: "没有网络：这是上次打开时的样子", en: "No connection: this is how it was when you last opened it" },
  installTitle: { zh: "把温村好物放到手机桌面", en: "Put Van Finds on your home screen" },
  installLine: { zh: "像 App 一样一点就开；没信号时，打开过的订单和取货码也能看。", en: "It opens like an app, and orders you've opened, pickup codes too, still open with no signal." },
  installIphone: { zh: "在 Safari 里点分享按钮，再点「添加到主屏幕」。没信号时，打开过的订单和取货码也能看。", en: "In Safari, tap Share, then “Add to Home Screen”. Orders you've opened, pickup codes too, still open with no signal." },
  installGo: { zh: "安装", en: "Install" },
  installNo: { zh: "不用了", en: "No thanks" },
  stageThanks: { zh: "谢谢光顾。", en: "Thank you!" },
  stageCancelled: { zh: "订单已取消", en: "Order cancelled" },
  liveOn: { zh: "实时更新", en: "Live" },
  liveConfirmed: { zh: "商家确认了你的订单", en: "The merchant confirmed your order" },
  livePaid: { zh: "商家收到了你的付款", en: "The merchant got your payment" },
  liveArrived: { zh: "到货了！", en: "The goods are in!" },
  liveDone: { zh: "订单完成了", en: "Your order is done" },
  liveCancelled: { zh: "订单被取消了", en: "Your order was cancelled" },
  seq: { zh: "第 {n} 位", en: "No. {n}" },
  statusCancelled: { zh: "已取消", en: "Cancelled" },
  tailTitle: { zh: "打开订单 {code}", en: "Open order {code}" },
  tailLabel: { zh: "下单电话的后四位", en: "Last four digits of the phone number you ordered with" },
  tailWrong: { zh: "订单号或电话后四位不对。", en: "The code or the last four digits don't match." },
  tailLocked: { zh: "试错太多次，这一单今天打不开了。明天再试，或者联系商家。", en: "Too many wrong tries: this order stays shut today. Try tomorrow, or ask the merchant." },
  payTitle: { zh: "付款", en: "Paying" },
  payMemo: { zh: "付款时在备注里写订单号", en: "Put the order code in the payment note" },
  payWait: { zh: "有按磅的商品：等商家称重后告诉你实际金额再付。", en: "Something here is sold by weight: wait for the merchant to weigh it and tell you the amount." },
  finalAmount: { zh: "实际金额", en: "Final amount" },
  weighed: { zh: "实称 {w}", en: "weighed {w}" },
  whereTitle: { zh: "取货", en: "Getting it" },
  postTitle: { zh: "邮寄", en: "By post" },
  itemsTitle: { zh: "商品", en: "What's in it" },
  change: { zh: "改订单", en: "Change it" },
  cancel: { zh: "取消订单", en: "Cancel it" },
  cancelAsk: { zh: "取消这一单？", en: "Cancel this order?" },
  cancelBody: { zh: "取消后东西会放回去，别人可以买。", en: "What it holds goes back for others to order." },
  cancelYes: { zh: "取消订单", en: "Cancel the order" },
  cancelNo: { zh: "先不取消", en: "Keep it" },
  cancelled: { zh: "取消了", en: "Cancelled" },
  noChange: { zh: "团已截单，或者这一单已经付款：要改请联系商家。", en: "The group buy has closed, or this order is paid for: ask the merchant to change it." },
  toOffer: { zh: "回到这个团", en: "Back to the group buy" },
  orderedAt: { zh: "下单时间 {when}", en: "Ordered {when}" },

  // ---------- a merchant ----------
  myLink: { zh: "商家入口：我的团", en: "Merchants: my group buys" },
} as const;

export type Key = keyof typeof STRINGS | keyof typeof MY_STRINGS;
type Line = { readonly zh: string; readonly en: string };
const lines: Record<string, Line> = { ...STRINGS };
/** The merchant's pages bring their own words (src/client/i18n-my.ts). */
export function addStrings(more: Record<string, Line>): void {
  Object.assign(lines, more);
}

const stored = (): Lang | null => {
  try {
    const value = localStorage.getItem("tuan.lang");
    return value === "zh" || value === "en" ? value : null;
  } catch {
    return null;
  }
};

/** WeChat's own browser, WeCom's, and a mini program's pages all say so in the user agent. */
export const inWeChat = (): boolean => /MicroMessenger/i.test(navigator.userAgent);

let lang: Lang = stored() ?? (inWeChat() || /^zh\b/i.test(navigator.language || "zh") ? "zh" : "en");
const listeners = new Set<() => void>();

export const getLang = (): Lang => lang;
export function setLang(next: Lang): void {
  lang = next;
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

/** A line in the reader's language, with {placeholders} filled in. In English, "(s)" follows {n}: 1 item, 2 items. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  // (a merchant's word on a buyer's page would show as its key: tests/design.test.mjs makes sure none is asked for there)
  return (lines[key]?.[lang] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? "")).replace(/\(s\)/g, vars.n === 1 ? "" : "s");
}

const UNITS: Record<Unit, { zh: string; en: string }> = {
  each: { zh: "个", en: "each" },
  box: { zh: "盒", en: "box" },
  bag: { zh: "袋", en: "bag" },
  pack: { zh: "包", en: "pack" },
  portion: { zh: "份", en: "portion" },
  lb: { zh: "磅", en: "lb" },
};
/** "袋", "lb" */
export const unitName = (unit: Unit): string => UNITS[unit][lang];
/** 已售: a count as a shop window rounds it (87, 300+, 1万+). */
export const soldWords = (n: number): string => roundedCount(n, lang);
/** 预约时间: a booked time, as the order and the merchant's list say it ("12月5日 周六 11:00–11:30"). */
export const slotWords = (slot: { at: number; end: number }): string => slotText(slot, lang);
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
/** A day as Vancouver's clock shows it (UTC-7 all year, src/engine/time.ts): "11月18日 周三", "Wed, Nov 18". */
export function dayText(ms: number): string {
  const d = new Date(ms - 7 * 3_600_000);
  return lang === "zh" ? `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${WEEKDAYS.zh[d.getUTCDay()]}` : `${WEEKDAYS.en[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
/** A moment, the same way: "11月18日 周三 20:00", "Wed, Nov 18, 20:00". */
export function whenText(ms: number): string {
  const d = new Date(ms - 7 * 3_600_000);
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return lang === "zh" ? `${dayText(ms)} ${time}` : `${dayText(ms)}, ${time}`;
}
/** How long is left: "2 天 3 小时", "45 分钟". */
export function leftText(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes >= 48 * 60) return t("days", { n: Math.floor(minutes / 1440) });
  if (minutes >= 24 * 60) return `${t("days", { n: 1 })} ${t("hours", { n: Math.floor((minutes - 1440) / 60) })}`;
  if (minutes >= 120) return t("hours", { n: Math.floor(minutes / 60) });
  if (minutes >= 60) return `${t("hours", { n: 1 })} ${t("minutes", { n: minutes - 60 })}`;
  return t("minutes", { n: minutes });
}

document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
