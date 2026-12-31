// The words of 告诉温村好物 (T201): a buyer's sheet (src/client/ui/ReportSheet.tsx), and what's wrong as the site's owner reads it
// (src/client/ui/Reports.tsx), in Chinese and in English. The ways to the sheet are in i18n.ts, for the pages they stand on.
import { addStrings } from "./i18n";

export const REPORT_STRINGS = {
  rpTitle: { zh: "告诉温村好物", en: "Tell Van Finds" },
  rpLead: { zh: "只有温村好物的人看得到。店家不会知道有人说过，更不会知道是谁。", en: "Only Van Finds reads this. The shop isn't told that anyone said anything, let alone who." },
  rpWhat: { zh: "哪里不对", en: "What's wrong" },
  rpFake: { zh: "不像真的店，或者冒充别人", en: "Not a real shop, or posing as someone else" },
  rpScam: { zh: "付了钱，拿不到东西", en: "Took money and sent nothing" },
  rpPhotos: { zh: "照片或文字是别人的", en: "The photos or words are someone else's" },
  rpUnsafe: { zh: "东西不安全，或者不许卖", en: "Unsafe, or not allowed to be sold" },
  rpRude: { zh: "骚扰人，或者说话难听", en: "Harassment or abuse" },
  rpNoWord: { zh: "订单有问题，店家一直不回", en: "An order went wrong and the shop doesn't answer" },
  rpOther: { zh: "别的", en: "Something else" },
  rpWords: { zh: "说说是怎么回事（选填）", en: "What happened (optional)" },
  rpWordsMust: { zh: "说说是怎么回事", en: "What happened" },
  rpReach: { zh: "怎么联系你（选填）", en: "How to reach you (optional)" },
  rpReachHint: { zh: "想让我们回你，就留微信、电话或者邮箱。", en: "If you'd like an answer, leave a WeChat ID, a phone number or an email." },
  rpSend: { zh: "发给温村好物", en: "Send to Van Finds" },
  rpNeedWhy: { zh: "先选哪里不对。", en: "Pick what's wrong first." },
  rpNeedWords: { zh: "写一句是怎么回事。", en: "Say what happened, in a line." },
  rpLimit: { zh: "今天说得够多了，明天再来。", en: "That's a lot for one day. Try again tomorrow." },
  rpThanks: { zh: "收到了，谢谢你", en: "Got it, thank you" },
  rpThanksLine: { zh: "我们会去看。留了联系方式的，有结果会回你。", en: "We'll look into it. If you left a way to reach you, we'll get back to you." },
} as const;

addStrings(REPORT_STRINGS);
