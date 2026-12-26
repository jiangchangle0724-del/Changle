// The words of 袋子标签 (T142): a label for each bag, to print (src/client/ui/LabelSheet.tsx), in Chinese and in English.
// They come with that sheet; the way to it is in i18n-my.ts.
import { addStrings } from "./i18n";

export const LABEL_STRINGS = {
  lbTitle: { zh: "打印袋子标签", en: "Print bag labels" },
  lbLead: { zh: "一单一张（一起点的一人一张），贴在袋子上：几号、是谁的、去哪里、装了什么、付了没有。", en: "One for each order (one a person where people ordered together), to stick on the bag: its number, whose it is, where it goes, what's in it, and whether it's paid." },
  lbWhich: { zh: "打印哪些", en: "Which orders" },
  lbHere: { zh: "这一处 · {n} 张", en: "This one · {n}" },
  lbAll: { zh: "全部 · {n} 张", en: "All · {n}" },
  lbPaper: { zh: "用什么纸", en: "On what paper" },
  lbSheet: { zh: "标签纸，一页 10 张", en: "Label sheets, 10 to a page" },
  lbSheetHint: { zh: "2×4 寸的，盒子上写着 Avery 5163 或 8163 的都行", en: "2 by 4 inches: Avery 5163, 8163 and the like" },
  lbPlain: { zh: "普通纸，剪开用", en: "Plain paper, cut apart" },
  lbPlainHint: { zh: "一页 10 张，沿虚线剪，拿胶带贴", en: "10 to a page. Cut along the dashes and tape them on." },
  lbRoll: { zh: "标签机，一单一张", en: "A label printer, one each" },
  lbRollHint: { zh: "4×6 寸的热敏标签", en: "4 by 6 inch thermal labels" },
  lbUsed: { zh: "这页已经用掉几张", en: "Labels already used on the sheet" },
  lbUsedHint: { zh: "上次剩下的半页可以接着用。", en: "To finish a sheet you've started." },
  lbUsedLess: { zh: "少一张", en: "One less" },
  lbUsedMore: { zh: "多一张", en: "One more" },
  lbScale: { zh: "打印时缩放选 100%（实际大小），格子才对得上。", en: "Print at 100% (actual size), so the labels line up." },
  lbFile: { zh: "袋子标签", en: "bag labels" },
  lbPaid: { zh: "已付", en: "Paid" },
  lbDue: { zh: "未付 {m}", en: "Owes {m}" },
  lbWeigh: { zh: "待称重", en: "To weigh" },
  lbWith: { zh: "{name}这一单 {all} 个人分开装，这是第 {n} 袋", en: "{name}'s order is for {all} people. This is bag {n}" },
  lbMore: { zh: "还有 {n} 样", en: "{n} more" },
} as const;

addStrings(LABEL_STRINGS);
