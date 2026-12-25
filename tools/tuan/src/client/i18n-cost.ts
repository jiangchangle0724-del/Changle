// The words of the sheet where a merchant says what each good costs them (T151, src/client/ui/CostSheet.tsx), in Chinese and in
// English. They come with that sheet; what's earned, and the way to it, are in i18n-my.ts.
import { addStrings } from "./i18n";

export const COST_STRINGS = {
  coTitle: { zh: "每样的成本", en: "What each good costs you" },
  coLead: { zh: "写进价，或者食材加包装要多少。只有能看生意数字的人看得到，买家看不到。", en: "What you pay for it, or its ingredients and packing. Only people who see your sales numbers see this. Buyers don't." },
  coSells: { zh: "卖 {price}", en: "Sells for {price}" },
  coField: { zh: "{name}的成本，加元", en: "Cost of {name}, in dollars" },
  coEach: { zh: "赚 {m} · {p}%", en: "Earns {m} · {p}%" },
  coEachLost: { zh: "亏 {m}", en: "Loses {m}" },
  coEven: { zh: "不赚不亏", en: "Breaks even" },
  coNot: { zh: "写金额，比如 12.50", en: "Write an amount, like 12.50" },
  coGroup: { zh: "这一团赚", en: "This group buy earns" },
  coGroupLost: { zh: "这一团亏", en: "This group buy loses" },
  coLess: { zh: "已经减掉优惠和退款 {m}", en: "After {m} in deals and refunds" },
  coLeft: { zh: "还有 {n} 样没写", en: "{n} good(s) to go" },
  coPast: { zh: "以前的单也按新的算", en: "Use it for past orders too" },
  coPastLine: { zh: "不勾，就从今天的单开始按新的成本算。", en: "Otherwise it counts from today's orders." },
  coSave: { zh: "存好", en: "Save" },
  coSame: { zh: "没有改动", en: "Nothing changed" },
  coNone: { zh: "这里还没有商品。", en: "There are no goods here yet." },
  coCopy: { zh: "复制进货单", en: "Copy the buying list" },

  // ---------- the buying list itself ----------
  coBuyHead: { zh: "【{title}】进货单", en: "{title}: buying list" },
  coBuyLine: { zh: "{name} {q} × {cost} = {m}", en: "{name} {q} × {cost} = {m}" },
  coBuySum: { zh: "合计 {m}", en: "Total {m}" },
} as const;

addStrings(COST_STRINGS);
