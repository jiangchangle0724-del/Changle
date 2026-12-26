// The words of the 开店 page (/tuan/sell, src/client/ui/Sell.tsx), in Chinese and in English. They come
// with that page, in a script of its own, so a buyer's phone on any other page never downloads them;
// t() in src/client/i18n.ts reads them once this has run. Every fact here is one the tool keeps:
// no cut, the money straight to the merchant, free to open and take orders (Steve, 2026-12-13).
import { addStrings } from "./i18n";

export const SELL_STRINGS = {
  sellTitle: { zh: "开一家自己的小店", en: "Open a shop of your own" },
  sellHead1: { zh: "在温村，开一家", en: "Open a shop" },
  sellHead2: { zh: "自己的小店", en: "of your own" },
  sellLead: { zh: "私厨、烘焙、手作、团购……手机上三步开好店，顾客在微信里点开链接就能下单。", en: "Home kitchens, bakes, handmade, group buys: set up in three steps on your phone, and buyers order straight from a link in WeChat." },
  sellApply: { zh: "免费开店", en: "Open a shop, free" },
  sellFactCut: { zh: "不抽成", en: "No cut" },
  sellFactMoney: { zh: "钱直接到你手里", en: "Paid straight to you" },
  sellFactFree: { zh: "开店接单免费", en: "Free to open and take orders" },

  // 先试试 (T121): a list pasted here is a shop to look at (ui/TryList.tsx)
  sellTry: { zh: "先试试：贴一段接龙", en: "Try it: paste your list" },
  sellTryLine: { zh: "群里的接龙或菜单整段贴进来，或者选一个 Excel、PDF 文件，马上看到你的店长什么样。不用注册。", en: "Paste a whole group-chat list or a menu, or choose an Excel or PDF file, and see your shop at once. No sign-up." },
  sellTryBox: { zh: "你的接龙或菜单", en: "Your list or menu" },
  sellTryHint: { zh: "1. 手工水饺 50个/袋 $22\n2. 梅菜扣肉 $18/份\n3. 芝士蛋糕 6寸$36 8寸$48", en: "1. Pork dumplings (50 pcs) $22\n2. Braised pork $18\n3. Cheesecake 6\" $36 / 8\" $48" },
  sellTryPaste: { zh: "粘贴", en: "Paste" },
  sellTryFile: { zh: "选文件", en: "Choose a file" },
  sellTryReading: { zh: "正在读…", en: "Reading…" },
  sellTryShow: { zh: "用例子看看", en: "Show me an example" },
  sellTryExample: { zh: "【周末小厨房】\n1. 手工猪肉水饺（50个/袋）$22\n2. 梅菜扣肉 $18/份\n3. 红烧狮子头 原价$20 特价$16\n4. 巴斯克蛋糕 6寸$36 8寸$48\n周五晚8点截单，周六列治文自取\n运费$5，满$60免运", en: "Weekend kitchen\n1. Pork dumplings (50 pcs) $22\n2. Braised pork belly $18\n3. Meatballs (4 pcs) was $20 now $16\n4. Basque cheesecake 6\" $36 / 8\" $48\nOrder by Friday 8pm. Pickup Saturday in Richmond\nDelivery $5, free over $60" },
  sellTryNone: { zh: "每样后面写上价钱，就认得出来", en: "Put a price after each one, and it's read" },
  sellTryPicture: { zh: "菜单是张图片？在微信里点开它，长按，选「提取文字」，复制了贴过来。", en: "Is your menu a picture? Open it in WeChat, press and hold it, tap Extract Text, then copy and paste it here." },
  sellTryName: { zh: "你的小店", en: "Your shop" },
  sellTryAlt: { zh: "{name}的样子，{n} 样商品", en: "How {name} would look, with {n} good(s)" },
  sellTryCloses: { zh: "{when} 截单", en: "Closes {when}" },
  sellTryPick: { zh: "{where}自取", en: "Pickup in {where}" },
  sellTryFree: { zh: "满 {m} 免运费", en: "Free delivery from {m}" },
  sellTryMore: { zh: "还有 {n} 样", en: "{n} more" },
  sellTryOpen: { zh: "就用这 {n} 样开店", en: "Open with these {n} good(s)" },
  sellTryKeptPics: { zh: "价目表和里面的照片只记在这台手机上，店开了一点就放好。", en: "Your list and its photos stay on this phone, ready to put in once your shop is open." },
  sellTryKept: { zh: "接龙只记在这台手机上，店开了一点就放好。照片到时候再加。", en: "Your list stays on this phone, ready to put in once your shop is open. Photos can come later." },

  sellSee: { zh: "看看是怎么用的", en: "See it at work" },
  sellFilmOpen: { zh: "一分钟开团", en: "Opening" },
  sellFilmOpenLine: { zh: "贴一段接龙，照片一次选好，截单和取货也读出来了。开了团，朋友圈的图跟着画好。", en: "Paste your list and pick the photos once; closing time and pickup are read too. It's open, and your post is drawn." },
  sellFilmFirst: { zh: "卖出第一单", en: "First sale" },
  sellFilmFirstLine: { zh: "邻居点开链接下单，你的手机马上就响，还帮你把好消息发到群里。", en: "A neighbour opens the link and orders; your phone rings at once, ready to tell your groups." },
  sellFilmMatch: { zh: "收款对账", en: "Getting paid" },
  sellFilmMatchLine: { zh: "把银行的到账邮件贴进来，对上的订单自动打勾，一起标记已收款。", en: "Paste your bank's deposit emails: the orders they match tick themselves, then mark them all paid." },
  sellSecs: { zh: "{n} 秒", en: "{n} s" },
  sellPlay: { zh: "播放「{name}」{secs}", en: "Play {name}, {secs}" },

  // 发朋友圈 (T181) as it comes out, for the example kitchen
  sellPost: { zh: "发朋友圈的图，也画好了", en: "Your post, made for you" },
  sellPostLine: { zh: "九张图和文字都照着你的商品排好，存下来就能发。海报、小红书和袋子标签也是。", en: "Nine pictures and the words to go with them, made from your goods: save them and post. The poster and bag labels too." },
  sellPostShop: { zh: "阿婆私房菜", en: "Granny's Home Kitchen" },
  sellPostWords: { zh: "手工水饺、梅菜扣肉、狮子头，随时都能订。扫中间的码就能下单。", en: "Handmade dumplings, braised pork and meatballs, any day. Scan the code in the middle to order." },
  sellPostAlt: { zh: "示例店发的九张图：每样商品一张，写着名字和价钱，中间一张是二维码", en: "The example shop's nine pictures: one for each good with its name and price, and a code to scan in the middle" },

  sellDemos: { zh: "看看示例店", en: "See example shops" },
  sellStepsTitle: { zh: "三步开张", en: "Open in three steps" },
  sellStep1: { zh: "申请开店", en: "Apply" },
  sellStep1Line: { zh: "填店名、卖什么、在哪里交货，几分钟就填完。", en: "Your shop's name, what you sell and where buyers get it: a few minutes." },
  sellStep2: { zh: "站长看过就开", en: "We read it, and you're open" },
  sellStep2Line: { zh: "站长看过你的申请，通过了会发邮件告诉你。", en: "The site's owner reads your application, and an email tells you when you're in." },
  sellStep3: { zh: "开团，发到群里", en: "Open, and send it round" },
  sellStep3Line: { zh: "放上商品和照片，朋友圈的图、海报和接龙文案都给你准备好，发出去就行。", en: "Add your goods and photos; the pictures for a post, the poster and the group-chat text are made for you to send." },

  sellGetTitle: { zh: "开了店，你就有", en: "With a shop, you get" },
  sellGetRest: { zh: "还有 {n} 样", en: "{n} more" },
  sellGetPage: { zh: "一个好看的店铺页：封面、颜色、Logo 都能自己换", en: "A shop page that looks good, in your own cover, colour and logo" },
  sellGetAnyDay: { zh: "商品一直摆着随时下单，想凑单时再开团购", en: "Goods buyers can order any day, and group buys when you want them" },
  sellGetBook: { zh: "台球厅、KTV、美甲也能用：客人看好空位自己约，满了扫码取号，店里的大屏会叫号", en: "Pool halls, karaoke and salons too: people see what's free and book it, or take a number when you're full, and a screen on your wall calls it" },
  sellGetMade: { zh: "接定制：客人发图说想要什么样的，你报价、收定金，按日子交货", en: "Custom orders: people send a picture of what they'd like, and you name the price, the deposit and the day" },
  sellGetNoApp: { zh: "顾客不用下载 App，微信、小红书里点开就能下单", en: "No app for buyers: they order from WeChat or RedNote" },
  sellGetRing: { zh: "新订单响一声；打开通知，手机锁着也收得到", en: "New orders ring; turn alerts on and they reach your locked phone" },
  sellGetNumbers: { zh: "收款对账、销售报表、订单从哪来，一眼看清", en: "Payments matched, sales reports, and where your orders come from" },
  sellGetBack: { zh: "优惠券、集章、邀请有礼，让老客常来", en: "Coupons, stamp cards and thank-you gifts that bring people back" },
  sellGetAds: { zh: "想多卖一点：把商品推上首页第一排，或者放在别家类似商品下面，现在免费", en: "Want to sell more? Put a good at the top of home, or under other shops' similar goods. Free for now" },
  sellGetMore: { zh: "店员账号、取货码、送货和邮寄", en: "Helper accounts, pickup codes, delivery and mail" },
  sellGetLangs: { zh: "中文、英文都有，顾客自己切换", en: "Chinese and English, buyers pick" },

  sellHall: { zh: "开台球厅、KTV、美甲店？", en: "Running a hall, karaoke or a salon?" },
  sellHallLine: { zh: "看看一晚上怎么过：预约、排号、开台、结账", en: "See an evening of it: bookings, the line, tables and bills" },
  sellMoneyTitle: { zh: "不抽成", en: "No cut" },
  sellMoneyLine: { zh: "开店和接单免费，不抽成。顾客用 e-Transfer 或现金直接付给你。将来若推出收费的省时工具，会先征得你同意，不会自动扣款。", en: "Opening a shop and taking orders are free. We take no cut. Buyers pay you directly by e-Transfer or cash. If we offer paid time-saving tools later, we’ll ask first and never charge you automatically." },

  sellFaqTitle: { zh: "常见问题", en: "Questions" },
  sellQCost: { zh: "开店要交钱吗？", en: "Does it cost anything?" },
  sellACost: { zh: "现在开店免费，订单也不抽成。以后也一样。", en: "Opening a shop and taking orders are free. We take no cut and won’t charge you for any extras without your consent." },
  sellQHome: { zh: "我在家做，家里地址要公开吗？", en: "I work from home. Will my address be public?" },
  sellAHome: { zh: "不用。店里写个大概位置就好。具体门牌只有你确认过的客人，才会在自己的票上看到。", en: "No. Your page can say just the area. Only someone you've said yes to sees the exact address, on their own ticket." },
  sellQApp: { zh: "顾客要下载 App 吗？", en: "Do buyers need an app?" },
  sellAApp: { zh: "不用。把链接或海报发出去，顾客在微信、小红书或手机浏览器里点开就能下单。", en: "No. Send the link or the poster; buyers open it in WeChat, RedNote or their phone's browser, and order." },
  sellQPaid: { zh: "钱怎么收？", en: "How do I get paid?" },
  sellAPaid: { zh: "顾客照你在店里写的方式付给你，比如 e-Transfer 或现金，钱不经过温村好物。收款对账帮你把银行的到账邮件和订单对上。", en: "Buyers pay you the way your shop says, such as e-Transfer or cash; the money never passes through Van Finds. Matching payments pairs your bank's deposit emails with your orders." },
  sellQWeb: { zh: "我不会做网站，也能开吗？", en: "I can't build websites. Can I still do this?" },
  sellAWeb: { zh: "能。店铺页、海报和接龙文案都是现成的，你只要填店名、写商品、放照片，全在手机上。", en: "Yes. The shop page, the poster and the group-chat text are ready-made: you fill in your name, your goods and your photos, all on your phone." },
  sellQBuys: { zh: "一定要开团购吗？", en: "Do I have to run group buys?" },
  sellABuys: { zh: "不用。商品可以一直摆在店里，顾客哪天都能下单；想凑单的时候再开团购。", en: "No. Your goods can stay in your shop for buyers to order any day; open a group buy when you want to gather orders." },

  sellEndTitle: { zh: "今天就开张", en: "Open today" },
  sellEndLine: { zh: "申请只要几分钟，手机上就能填。", en: "Applying takes a few minutes, on your phone." },
  sellHave: { zh: "已经有店了？去商家后台", en: "Have a shop already? Go to My shop" },
} as const;

addStrings(SELL_STRINGS);
