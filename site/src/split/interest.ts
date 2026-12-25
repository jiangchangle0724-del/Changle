/**
 * 过几天没转加利息, in words (Steve, 2026-12-24; core/late.ts works it out). A rate by the day is never said without what it
 * comes to in a year: Canada's Interest Act (s. 4) asks for that, and it is the number anyone can compare.
 */
import type { Lang } from "../i18n";
import { bcDay, daysLate, graceDay, lateOn, type Ledger } from "./core";
import { dayName, money } from "./format";
import { say } from "./words";

/** A day's rate, given in ten-thousandths: 0.05%; and what it comes to in a year: 18.25%. */
export const rateDay = (rate: number) => `${(rate / 100).toFixed(2)}%`;
export const rateYear = (rate: number) => `${((rate * 365) / 100).toFixed(2)}%`;

/** A day counted from 1970 (bcDay), as the page says it: 12月27日, Dec 27; with its weekday when asked. */
export function dayCounted(day: number, now: number, lang: Lang, weekday = false): string {
  const on = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
  return dayName(on(day), lang, Number(on(bcDay(now)).slice(0, 4)), weekday);
}

/** "晚了 7 天". */
export const lateDays = (n: number, lang: Lang) => (n === 1 ? say(lang, "lateOne") : say(lang, "lateMany", { n }));

/** What is to be paid of a transfer now, interest and all; or what was paid, once it has been. */
export const dueNow = (l: Ledger, s: { amount: number; paid?: string; late?: number }, now: number) => s.amount + lateOn(l, s, now);

/** The rule as everyone in the group should read it, on a picture or in text that is read later too: the last day with nothing added, or how late it is and the day that was counted to; and how much a day, which is how much a year. "" while it isn't on. */
export function lateTerms(l: Ledger, now: number, lang: Lang): string {
  const last = graceDay(l);
  if (!l.late || last === null) return "";
  const rates = { rate: rateDay(l.late.rate), year: rateYear(l.late.rate) };
  const n = daysLate(l, now);
  return n ? say(lang, "lateTermsNow", { days: lateDays(n, lang), today: dayCounted(bcDay(now), now, lang), ...rates }) : say(lang, "lateTermsUntil", { day: dayCounted(last, now, lang), ...rates });
}

/** What a reminder to whoever owes this (or these) adds: by when there is no interest, or how much of the sum is. "" when there is nothing to say. */
export function lateAsk(l: Ledger, s: { amount: number } | { amount: number }[], now: number, lang: Lang): string {
  const last = graceDay(l);
  if (last === null) return "";
  const n = daysLate(l, now);
  if (!n) return say(lang, "remindTextUntil", { day: dayCounted(last, now, lang) });
  const late = [s].flat().reduce((sum, x) => sum + lateOn(l, x, now), 0);
  return late ? say(lang, "remindTextLate", { late: money(late, l.currency, lang), days: lateDays(n, lang) }) : "";
}
