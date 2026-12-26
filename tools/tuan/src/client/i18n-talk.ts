// The words of writing to each other (src/client/ui/Chat.tsx): on something made to order (定制, ui/CustomTalk.tsx) and on an
// order (订单留言, T144, ui/OrderTalk.tsx), in Chinese and in English. They come with those, in a script of their own; the
// few the order's page and the shop's lists say of it are in i18n.ts and i18n-my.ts.
import { addStrings } from "./i18n";

export const TALK_STRINGS = {
  // ---------- both ----------
  talkTitle: { zh: "留言", en: "Messages" },
  talkHint: { zh: "写一句", en: "Write a message" },
  talkSend: { zh: "发送", en: "Send" },
  talkPhoto: { zh: "加一张图", en: "Add a picture" },
  talkReading: { zh: "图片准备中…", en: "Getting the picture ready…" },
  talkPhotoBad: { zh: "有张图发不出去，换一张试试。", en: "One of those won't go: try another." },
  talkPhotoMost: { zh: "一次最多 {n} 张，多的没加。", en: "{n} pictures at a time: the rest were left out." },
  talkDrop: { zh: "去掉这张图（第 {n} 张）", en: "Remove this picture ({n})" },
  talkMine: { zh: "我", en: "Me" },
  talkPics: { zh: "留言里的图", en: "Pictures in the messages" },
  talkMany: { zh: "今天写得够多了，明天再说，或者直接联系对方。", en: "That's a lot for one day: write again tomorrow, or reach them directly." },

  // ---------- on an order ----------
  otBuyer: { zh: "给{shop}留言", en: "Message {shop}" },
  otShop: { zh: "和{name}的留言", en: "Messages with {name}" },
  otNone: { zh: "有事写在这里，也可以发图片，{shop}回了会显示在这里。", en: "Write here, or send a picture. {shop}'s answer will show up here too." },
  otNoneShop: { zh: "写给顾客，对方打开订单就看得到。", en: "Write to your customer: they read it on their order." },
  otReady: { zh: "常用的话，点一下就发", en: "Ready to send, a tap each" },
  otSeen: { zh: "对方看过了", en: "Seen" },
  otGoing: { zh: "正在发…", en: "Sending…" },
  otOver: { zh: "这一单结束两周了，不能再留言。", en: "This order ended two weeks ago, so messages are closed." },
  otHid: { zh: "访客自己写的话，这里不显示", en: "What a visitor wrote isn't shown here" },
  otLost: { zh: "没读到留言，点一下重试", en: "The messages didn't come: tap to try again" },
} as const;

addStrings(TALK_STRINGS);
