// The words of the sheet of what there is to get ready (要备的货, T152, src/client/ui/PrepSheet.tsx), in Chinese and in English.
// They come with that sheet; the way to it, on 订单 and 今天, is in i18n-my.ts.
import { addStrings } from "./i18n";

export const PREP_STRINGS = {
  ppTitle: { zh: "要备的货", en: "What to get ready" },
  ppWhich: { zh: "哪一天的", en: "Which day" },
  ppLate: { zh: "过了日子没交的", en: "Past their day" },
  ppUnsure: { zh: "其中 {n} 单还没确认", en: "{n} of them not confirmed yet" },
  ppInSets: { zh: "其中 {m} 装套餐", en: "{m} of it goes in sets" },
  ppOnlySets: { zh: "都装套餐", en: "All of it goes in sets" },
  ppMore: { zh: "勾完又来了 {m}", en: "{m} more since you ticked it" },
  ppCount: { zh: "{n}/{of} 样备好了", en: "{n} of {of} ready" },
  ppAll: { zh: "都备好了", en: "All ready" },
  ppKept: { zh: "勾只记在这台手机上", en: "Ticks stay on this phone" },
  ppSets: { zh: "套餐，照这个装", en: "Sets, packed like this" },
  ppAsked: { zh: "客人的备注", en: "What they asked for" },
  ppRecent: { zh: "只算了最近 {n} 单。", en: "Only the last {n} orders are counted." },
  ppCopy: { zh: "复制这张单子", en: "Copy this list" },

  // ---------- the copied list ----------
  ppHead: { zh: "【{shop}】{when} 要备的货（{n} 单）", en: "{shop}: to get ready for {when} ({n} order(s))" },
  ppNote: { zh: "#{seq} {name}：{note}", en: "#{seq} {name}: {note}" },
} as const;

addStrings(PREP_STRINGS);
