/**
 * Words that only a sum of other lines has, and no line of its own, whatever stands beside them: a bank ends its table with
 * "Closing totals", on a day. Plain "Total", or "Total" and a name, can be a shop's and is not told by its words alone.
 */
const SUMS = [
  /^(?:(?:closing|opening|ending|beginning|final|grand|running|page|column|statement|period|monthly|account|your) )+(?:sub ?)?totals?$/,
  /^(?:sub ?)?totals$|^sub ?total$|^totaux(?: |$)|^sous tota(?:l|ux)$/,
  /^(?:sub ?)?totals? (?:(?:for|of|on|in) )?(?:this|the|your|all|each) /,
  /^(?:sub ?)?totals? (?:(?:debits|credits|deposits|withdrawals|payments|purchases|charges|fees|cheques|checks|transactions)(?: and )?)+$/,
  /^(?:本期|本页|本頁|本月|期末|期初)?(?:合计|合計|总计|總計|小计|小計)$/,
];
export const isTotals = (words: string): boolean => {
  if (!/tota|[计計]/i.test(words)) return false;
  const said = words.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return SUMS.some((sum) => sum.test(said));
};
