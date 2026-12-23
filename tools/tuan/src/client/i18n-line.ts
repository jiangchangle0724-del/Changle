// The words of 排队等位 (T85) for whoever waits: the page a number is taken on, and the number itself
// (src/client/ui/Line.tsx), in Chinese and in English. They come with those pages, in a script of their
// own; t() in src/client/i18n.ts reads them once this has run. The few a shop's page, home and 我的 use
// are there, and the desk's are in i18n-book.ts.
import { addStrings } from "./i18n";

export const LINE_STRINGS = {
  // ---------- taking one ----------
  lnWhat: { zh: "等哪种", en: "Waiting for" },
  lnFree: { zh: "有空的", en: "One's free" },
  lnFreeLead: { zh: "{name}现在有空的，不用取号，直接去店里就行。", en: "{name}: one is free right now. No number needed, just go in." },
  lnPeople: { zh: "几个人", en: "How many people" },
  lnFewer: { zh: "少一个人", en: "One fewer" },
  lnMore: { zh: "多一个人", en: "One more" },
  lnSeats: { zh: "最多 {n} 人", en: "{n} people at most" },
  lnWho: { zh: "怎么叫你", en: "What to call you" },
  lnGo: { zh: "取号", en: "Get a number" },
  lnHow: { zh: "取了号不用站在门口等，到你的时候手机会响。", en: "No need to stand at the door: your phone rings when it's your turn." },
  lnOff: { zh: "这家店现在不用取号。", en: "This shop has no line to join now." },
  lnShut: { zh: "快打烊了，今天不再接新的号。", en: "Closing soon: no more numbers today." },
  lnClosed: { zh: "还没开门，{when} 再来取号。", en: "Not open yet. Numbers start {when}." },
  lnErrFree: { zh: "刚空出来一个，不用取号，直接进去吧。", en: "One just came free. No number needed, go on in." },
  lnErrMany: { zh: "这个号码已经在排队了。找不到那张号，问一下前台。", en: "This number is in the line already. If you can't find it, ask the desk." },
  lnErrPeople: { zh: "坐不下这么多人。", en: "That's more people than one takes." },

  // ---------- the number itself ----------
  lnTicket: { zh: "排队的号：{n} 号", en: "Your number in line: {n}" },
  lnAhead: { zh: "前面还有 {n} 组", en: "{n} ahead of you" },
  lnAbout: { zh: "大约还要等 {time}", en: "About {time} more" },
  lnNoGuess: { zh: "说不准要多久，到你的时候会响", en: "Hard to say how long. It rings when it's you" },
  lnNextLine: { zh: "别走远，马上就到你", en: "Stay close, it won't be long" },
  lnCalledLine: { zh: "去前台报 {n} 号，位置留到 {time}", en: "Say no. {n} at the desk. It's yours until {time}" },
  lnLateLine: { zh: "留位的时间过了，快去前台说一声", en: "Past the time they keep it. Hurry to the desk" },
  lnSeated: { zh: "入座了，玩得开心", en: "You're in. Have fun" },
  // (stamped across the ticket, so short)
  lnSat: { zh: "已入座", en: "Seated" },
  lnMissed: { zh: "过号", en: "Missed" },
  lnGaveUp: { zh: "不等了", en: "Left" },
  lnEnded: { zh: "作废", en: "Expired" },
  lnLeft: { zh: "你不等了", en: "You left the line" },
  lnGone: { zh: "过号了", en: "You missed your turn" },
  lnGoneLine: { zh: "叫了你没等到。还想玩，去前台说一声，能帮你排回来。", en: "They called and you weren't there. Tell the desk, and they can put you back." },
  lnOver: { zh: "今天的号作废了", en: "This number has run out" },
  lnOverLine: { zh: "店里打烊了，下次来再取一张。", en: "The shop closed for the day. Get a new one next time." },
  lnTaken: { zh: "{time} 取的号", en: "Taken at {time}" },
  lnPeopleN: { zh: "{n} 人", en: "{n} people" },
  lnPeopleOne: { zh: "1 人", en: "1 person" },
  lnKeep: { zh: "开着温村好物的任意一页，到你了就会响。手机锁屏了不会响，隔一会儿看一眼。", en: "Keep any page of Van Finds open, and it rings when it's your turn. It can't while your phone is locked, so look in now and then." },
  lnPush: { zh: "到我了通知我", en: "Tell me when it's my turn" },
  lnBrowse: { zh: "先去逛逛", en: "Look around" },
  lnWay: { zh: "怎么去", en: "Directions" },
  lnLeave: { zh: "不等了", en: "Leave the line" },
  lnLeaveAsk: { zh: "真的不等了？", en: "Leave the line?" },
  lnLeaveBody: { zh: "你的位置会让给后面的人。想再等，要重新取号。", en: "Your place goes to whoever is next. To wait again, you'd need a new number." },
  lnStay: { zh: "继续等", en: "Keep waiting" },
  lnAgain: { zh: "重新取号", en: "Get a new number" },
  lnTailTitle: { zh: "打开你的号", en: "Open your number" },
  lnTailLabel: { zh: "取号时留的电话，后四位", en: "Last four digits of the phone number you gave" },
  lnTailWrong: { zh: "电话后四位不对。", en: "Those four digits aren't right." },
  lnDemo: { zh: "示例店：几秒钟就会叫到你", en: "An example shop: it calls you in seconds" },
  lnDemoLook: { zh: "看店里怎么叫号", en: "See the shop's side" },
} as const;

addStrings(LINE_STRINGS);
