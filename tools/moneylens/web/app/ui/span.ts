// From one day to another, as it is said in a list: of the statements being brought in, and of those that were.
import { getLang, t } from "../i18n";
import { todayHere } from "./common";
import { dayText } from "./meters";

/** The first and the last day. A month is said once: 「8 月 1 日 – 30 日」. An English day that says its year says both whole. `today`: or a day of the year it is about, which goes without saying. */
export function spanText({ from, to }: { from?: string; to?: string }, today = todayHere()): string {
  if (!from || !to) return t("manyNoDays");
  const first = dayText(from, today);
  if (from === to) return first;
  return from.slice(0, 7) === to.slice(0, 7) && (getLang() === "zh" || !/\d{4}/.test(first)) ? t("manySpanMonth", { from: first, day: Number(to.slice(8)) }) : t("manySpan", { from: first, to: dayText(to, today) });
}
