// The words of 桌码 (T91): the page a table's own code opens (src/client/ui/TableTop.tsx), in Chinese and in
// English. They come with that page, in a script of their own; t() in src/client/i18n.ts reads them once this
// has run. The desk's are in i18n-book.ts.
import { addStrings } from "./i18n";

export const TABLE_STRINGS = {
  tbTable: { zh: "{n} 号台", en: "Table {n}" },
  tbDesk: { zh: "{n} 号桌", en: "Table no. {n}" },
  tbRoom: { zh: "{n} 号房", en: "Room {n}" },
  tbCourt: { zh: "{n} 号场", en: "Court {n}" },
  tbSeat: { zh: "{n} 号位", en: "Seat {n}" },

  // ---------- how it stands ----------
  tbIdle: { zh: "还没开始计时", en: "The clock isn't running yet" },
  tbIdleLine: { zh: "跟前台说一声就开始。也可以点下面，请人过来。", en: "Tell the desk to start it, or call someone over below." },
  tbSoFar: { zh: "到现在 {m}", en: "{m} so far" },
  tbSince: { zh: "{time} 开始", en: "since {time}" },
  tbUntil: { zh: "到 {time}", en: "until {time}" },
  tbLeft: { zh: "还剩 {n} 分钟", en: "{n} min left" },
  tbPast: { zh: "过了 {n} 分钟", en: "{n} min over" },
  tbNext: { zh: "{time} 后面有人约了", en: "booked by someone else at {time}" },
  tbOpen: { zh: "想要什么，点一下", en: "Tap for what you need" },
  tbOver: { zh: "结好了", en: "All settled" },
  tbOverLine: { zh: "这次用了 {time}。下次再来！", en: "You were here {time}. See you next time!" },
  tbOverBook: { zh: "下次先约好位置", en: "Book ahead next time" },

  // ---------- asking ----------
  tbHelp: { zh: "叫人过来", en: "Call staff" },
  tbMore: { zh: "想加时", en: "More time" },
  tbBill: { zh: "结账", en: "Get the bill" },
  tbAsked: { zh: "已经说了", en: "They know" },
  tbAskedSay: { zh: "店里收到了，马上过来。", en: "They've got it, and someone's coming." },
  tbMenu: { zh: "点喝的吃的", en: "Something to drink or eat" },
  tbSoldOut: { zh: "没有了", en: "Sold out" },
  tbAdd: { zh: "要一份 {name}", en: "Add {name}" },
  tbLess: { zh: "少一份 {name}", en: "One less {name}" },
  tbPlus: { zh: "多一份 {name}", en: "One more {name}" },
  tbSend: { zh: "送到 {place} · {m}", en: "Bring it to {place} · {m}" },
  tbSending: { zh: "正在告诉店里…", en: "Telling the shop…" },
  tbSent: { zh: "收到了，马上送来。", en: "Got it. It's on its way." },
  tbWanted: { zh: "刚才要的", en: "What you asked for" },
  tbComing: { zh: "马上来", en: "Coming" },
  tbHere: { zh: "送到了", en: "Brought" },
  tbNone: { zh: "没有了", en: "None left" },
  tbHereSay: { zh: "送到了：{list}", en: "Here it is: {list}" },
  tbNoneSay: { zh: "没有了：{list}", en: "None left: {list}" },

  // ---------- the bill so far ----------
  tbTime: { zh: "时间", en: "Time" },
  tbBilled: { zh: "按 {time}算", en: "charged as {time}" },
  tbPay: { zh: "走的时候在店里一起付，这里不收钱。税另算。", en: "Pay it all at the shop when you leave, nothing here. Tax is extra." },

  tbShop: { zh: "看看这家店", en: "See the shop's page" },

  // ---------- when it can't be ----------
  tbGone: { zh: "这个码不能用了，问一下店里的人。", en: "This code doesn't work any more. Ask someone at the shop." },
  tbErrOut: { zh: "有一样刚卖完，已经拿掉了。", en: "Something just sold out, so it's been taken off." },
  tbErrMany: { zh: "前面要的还没送到，等一下再点。", en: "What you asked for is still on its way. Try again in a bit." },
  tbDemo: { zh: "示例店：点一样东西，几秒钟就送到", en: "An example shop: what you ask for comes in seconds" },
  tbDemoLook: { zh: "看店里那边", en: "See the shop's side" },
} as const;

addStrings(TABLE_STRINGS);
