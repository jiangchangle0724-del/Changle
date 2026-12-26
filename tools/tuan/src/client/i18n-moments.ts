// The words of 发朋友圈 (T181): a post for WeChat's Moments, or Instagram, its pictures and what goes with them
// (src/client/ui/Moments.tsx, ui/squares.ts), in Chinese and in English. They come with that sheet; the way to it is in i18n-my.ts.
import { addStrings } from "./i18n";

export const MOMENT_STRINGS = {
  moTitle: { zh: "发朋友圈", en: "A post, ready to go" },
  moGrid: { zh: "朋友圈里就是这样排", en: "How they'll look side by side" },
  moBusy: { zh: "正在画第 {n} 张，共 {of} 张", en: "Drawing picture {n} of {of}" },
  moOf: { zh: "第 {n} 张：{name}", en: "Picture {n}: {name}" },
  moPhoto: { zh: "实拍", en: "a photo" },
  moCode: { zh: "下单的码", en: "the code to order" },
  moSend: { zh: "发送 {n} 张图", en: "Send {n} pictures" },
  moSave: { zh: "保存 {n} 张图", en: "Save {n} pictures" },
  moNone: { zh: "店里还没有东西可以发。先上一样商品，或者开一个团。", en: "There's nothing to post yet. Put up a good or open a group buy first." },
  moNoneGo: { zh: "去上商品", en: "Go to goods" },
  moNext: { zh: "先复制文字，再把图存下来。发朋友圈时按顺序选这几张，文字粘贴上去就好。", en: "Copy the text and save the pictures. On Instagram or in WeChat Moments, pick them in this order and paste the text." },
  moHold: { zh: "微信里要一张一张长按保存。点右上角「…」，用浏览器打开这一页，一下就能全存下来。", en: "In WeChat, press and hold each picture to save it. Or tap … at the top right and open this page in your browser to save them all at once." },
  moPick: { zh: "放哪几样，最多 {n} 样", en: "Which ones, {n} at most" },
  moText: { zh: "文字", en: "Text" },
  moCopy: { zh: "复制文字", en: "Copy the text" },
  moScan: { zh: "长按图里的码就能下单", en: "Scan the code in the pictures to order, or open:" },
  moToBook: { zh: "长按图里的码就能预约", en: "Scan the code in the pictures to book, or open:" },

  // on the pictures
  moPrices: { zh: "价目表", en: "Prices" },
  moScanBook: { zh: "长按识别去预约", en: "Scan or hold to book" },
  moHow: { zh: "怎么买", en: "How to order" },
  moHowBook: { zh: "怎么约", en: "How to book" },
  moHow1: { zh: "点开带码的那张图，长按识别", en: "Scan the code, or press and hold it in WeChat" },
  moHow2: { zh: "选好要的，留个名字和电话", en: "Choose what you want, leave a name and a phone number" },
  moHow2Book: { zh: "挑个时间，留个名字和电话", en: "Pick a time, leave a name and a phone number" },
} as const;

addStrings(MOMENT_STRINGS);
