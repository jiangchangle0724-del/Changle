// The words of the halls' page (T94, /tuan/hall, src/client/ui/Hall.tsx): what 在线预约 and what goes with it do for a
// place with tables, rooms or chairs, told as one evening. They come with that page.
import { addStrings } from "./i18n";

export const HALL_STRINGS = {
  hlTitle: { zh: "台球厅、KTV、美甲：在线预约和开台", en: "Bookings and tables for pool halls, karaoke and salons" },
  hlHead1: { zh: "人来了没位置？", en: "Full when they show up?" },
  hlHead2: { zh: "让他先看好再来", en: "Let them check first" },
  hlLead: { zh: "台球厅、KTV、桌游、餐厅、美甲都能用。客人在手机上看空位、约时间、排号、点喝的，你点一下就开台、结账。", en: "For pool halls, karaoke, board games, restaurants and salons. People see what's free, book, wait in line and order from their table. You open a table and close its bill with one tap." },
  hlApply: { zh: "免费开一家", en: "Open yours, free" },
  hlTry: { zh: "先看看示例台球厅", en: "Try the example hall" },
  hlEvening: { zh: "一晚上是这样过的", en: "One evening, start to finish" },

  // ---------- the evening ----------
  hlBookT: { zh: "在家就看得到空几张", en: "They see what's free from home" },
  hlBookL: { zh: "你的店页写着现在空几张台。小林挑了七点，约好了，前台手机响一声。", en: "Your page says how many tables are free right now. Lin picks seven o'clock, and your phone rings." },
  hlFree: { zh: "现在空 2 张台", en: "2 tables free now" },
  hlBooked: { zh: "今天 19:00，约好了", en: "Today 19:00, booked" },
  hlOpenT: { zh: "人到了，点一下开台", en: "They're here. One tap opens the table" },
  hlOpenL: { zh: "台面图上 3 号台变黑，开始计时。没预约的也一样，点一张空台就行。", en: "Table 3 goes dark on your board and its clock starts. Walk-ins are the same: tap a free one." },
  hlTileFree: { zh: "空", en: "Free" },
  hlScreen: { zh: "空 {n}", en: "{n} free" },
  hlLineT: { zh: "满了，扫门口的码取号", en: "Full? They take a number at the door" },
  hlLineL: { zh: "后来的人不用干站着。手机上看前面几组、大约等多久，可以先去买杯奶茶。", en: "Nobody has to stand around. Their phone says how many are ahead and about how long, so they can go for a bubble tea." },
  hlAhead: { zh: "前面 1 组", en: "1 group ahead" },
  hlAbout: { zh: "大约等 20 分钟", en: "About 20 minutes" },
  hlCallT: { zh: "空了一张，大屏叫号", en: "One comes free, and the screen calls" },
  hlCallL: { zh: "你点「叫号」，墙上的大屏响一声，用中英文念出来，他的手机也会响。一台旧平板就能当大屏。", en: "You tap Call. The screen on the wall chimes and reads the number out in both languages, and their phone rings too. An old tablet will do." },
  hlDesk: { zh: "请到前台", en: "Please come to the front desk" },
  hlDrinkT: { zh: "桌上扫码，点喝的不用喊", en: "Drinks, from the table's own code" },
  hlDrinkL: { zh: "每张台贴一个码：玩了多久、到现在多少钱，点两瓶可乐。你送过去点一下，就记在这张台的账上。", en: "Each table has a code: how long they've had it, what it comes to, and two Cokes, please. You bring them, tap once, and they're on that table's bill." },
  hlSoFar: { zh: "到现在 $41.00", en: "$41.00 so far" },
  hlCoke: { zh: "可乐 ×2", en: "Coke ×2" },
  hlBrought: { zh: "送到了", en: "Brought" },
  hlBillT: { zh: "结台，账自己算好了", en: "The bill works itself out" },
  hlBillL: { zh: "按分钟、半小时还是一小时算，平日白天和周末各多少钱，你说了算。时间和喝的在一张账单上。结完账，客人在手机上给几颗星，下一位看得到。", en: "By the minute, the half hour or the hour, one price on weekday afternoons and another at weekends: you decide. Time and drinks are on one bill. Then they leave a few stars on their phone, for the next guests to see." },
  hlTime: { zh: "2 小时 20 分，按 2.5 小时算", en: "2 h 20 min, charged as 2.5 h" },
  hlTotal: { zh: "一共", en: "Total" },
  hlRate: { zh: "这次体验怎么样？", en: "How was your visit?" },
  hlCloseT: { zh: "关门，看看今天", en: "Close up, and see how it went" },
  hlCloseL: { zh: "开了几次台、几点最忙、哪种台最多人要、卖了多少喝的，一页看完，也能存成表格。", en: "How many times a table was opened, the busiest hours, which kind people want most and what you sold: one page, or a spreadsheet." },
  hlTimes: { zh: "31 次开台", en: "31 tables opened" },
  hlTook: { zh: "$1,240", en: "$1,240" },

  // ---------- what it takes ----------
  hlNeedT: { zh: "要准备什么", en: "What you need" },
  hlNeedPhone: { zh: "你现在用的手机", en: "The phone you have" },
  hlNeedPhoneL: { zh: "前台就用它。有电脑或平板，屏幕更大。", en: "That's your front desk. A computer or a tablet shows more." },
  hlNeedPaper: { zh: "几张纸", en: "A few sheets of paper" },
  hlNeedPaperL: { zh: "门口和桌上的码，做好了直接打印。", en: "The codes for the door and the tables come ready to print." },
  hlNeedScreen: { zh: "一台旧平板或电视", en: "An old tablet or a TV" },
  hlNeedScreenL: { zh: "有就挂起来叫号，没有也行。", en: "To call the numbers, if you have one. It works without." },
  hlForT: { zh: "不是台球厅也行", en: "Not a pool hall? It fits too" },
  hlForRoom: { zh: "KTV，按房间", en: "Karaoke, by the room" },
  hlForDesk: { zh: "餐厅、桌游，按桌", en: "Restaurants and board games, by the table" },
  hlForSeat: { zh: "美甲、理发，按位子", en: "Nails and hair, by the chair" },
  hlForCourt: { zh: "羽毛球、乒乓球，按场", en: "Badminton and table tennis, by the court" },
  hlSeeT: { zh: "自己点点看", en: "Try it yourself" },
  hlSeeL: { zh: "示例台球厅里随便点，不会真的通知谁。", en: "Tap anything in the example hall. Nobody is really told." },
  hlSeeGuest: { zh: "客人怎么约", en: "Booking, as a guest" },
  hlSeeDesk: { zh: "前台怎么用", en: "The front desk" },
  hlSeeScreen: { zh: "墙上的大屏", en: "The screen on the wall" },
  hlSeeTable: { zh: "桌上的码", en: "A table's own code" },
  hlEndT: { zh: "给你的店也开一个", en: "Open one for your place" },
  hlEndL: { zh: "现在免费，不抽成，客人还是在店里直接付钱给你。填申请要几分钟，我们看过就开。", en: "It's free now and we take no cut. People still pay you, at your place. The application takes a few minutes, and we look at each one." },
  hlGoods: { zh: "卖东西的店看这里", en: "Selling goods? See this page" },
} as const;

addStrings(HALL_STRINGS);

/** What the screen on the wall says to whoever's number it calls: in both languages, whichever the page is in. */
export const CALLED = HALL_STRINGS["hlDesk"];
