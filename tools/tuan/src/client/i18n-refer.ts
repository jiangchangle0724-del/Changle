// 发给开店的朋友 (T180): the words of the picture that brings merchants here, what opening a shop costs and does as a price
// list, and of its buttons (ui/SellShare.tsx, on the 开店 page and the halls'). In a file of its own: the halls' page has them
// without the rest of 开店's. Every fact is one the tool keeps (i18n-sell.ts).
import { addStrings } from "./i18n";

export const REFER_STRINGS = {
  sellShare: { zh: "认识想开店的朋友？", en: "Know somebody with something to sell?" },
  sellShareLine: { zh: "发张图给 TA，扫码就能先试试，不用注册。", en: "Send them a picture. Its code opens this page, and they can try it without signing up." },
  sellShareGo: { zh: "拿图", en: "Get the picture" },

  // the picture
  flySellName: { zh: "在温村，开一家自己的小店", en: "Open a shop of your own" },
  flySellFor: { zh: "私厨、烘焙、手作、农场、团购，手机上三步开好", en: "Home kitchens, bakes, handmade, farms, group buys" },
  flySellTry: { zh: "先试试：贴一段接龙，不用注册", en: "Try it first: paste a list, no sign-up" },
  flyHallName: { zh: "预约排队开台，一部手机就行", en: "Bookings, lines and tables, from your phone" },
  flyHallFor: { zh: "台球厅、KTV、桌游、餐厅、美甲都能用", en: "Pool halls, karaoke, board games, restaurants, nails" },
  flyHallTry: { zh: "先看看示例台球厅，随便点", en: "Try the example hall first" },
  flyAbout: { zh: "大温小店的平台", en: "Small shops of Greater Vancouver" },
  flyScan: { zh: "长按识别，或者扫一扫", en: "Press and hold, or scan" },
  flyFree: { zh: "免费", en: "Free" },
  flyFreeFor: { zh: "开店接单", en: "to open" },
  flyNothing: { zh: "$0", en: "$0" },
  flyOpen: { zh: "开店", en: "Opening a shop" },
  flyCut: { zh: "每单抽成", en: "Our cut of an order" },
  flyPaid: { zh: "顾客付的钱", en: "What buyers pay" },
  flyPaidTo: { zh: "直接到你手里", en: "Straight to you" },
  flyBuy: { zh: "顾客下单", en: "Buyers order" },
  flyBuyHow: { zh: "微信里点开就行", en: "From a link" },
  flyList: { zh: "群里的接龙", en: "Your chat list" },
  flyListHow: { zh: "贴一次就上架", en: "Paste it once" },
  flyLangs: { zh: "中文英文", en: "Chinese, English" },
  flyLangsHow: { zh: "自动翻译", en: "Both, by itself" },
  flyBook: { zh: "预约", en: "Bookings" },
  flyBookHow: { zh: "客人自己挑时间", en: "They pick a time" },
  flyLine: { zh: "排队", en: "A line" },
  flyLineHow: { zh: "手机叫号", en: "Called by phone" },
  flyTable: { zh: "开台", en: "Tables" },
  flyTableHow: { zh: "点一下就计时", en: "One tap, timed" },
  flyDrinks: { zh: "点喝的", en: "Drinks" },
  flyDrinksHow: { zh: "扫桌上的码", en: "From a table code" },
  flyBill: { zh: "结账", en: "The bill" },
  flyBillHow: { zh: "自己算好了", en: "Works itself out" },
} as const;
addStrings(REFER_STRINGS);
