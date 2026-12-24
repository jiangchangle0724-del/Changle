/**
 * How 两清 writes money for a person to read: the currency's own sign, digits in threes, and as many
 * decimals as that currency writes ("$1,234.50", "JP¥3,000"). Which currencies there are:
 * currencies.ts, the ones the site's exchange rates cover.
 */
import type { Lang } from "../i18n";
import { CURRENCY_BY_CODE } from "../tools/money";
import { fromMinor, type Decimals } from "./core";
import { written } from "./currencies";
import { CURRENCY_NAMES } from "./words";

/** How many decimals this currency writes; a code the site doesn't know is treated as cents. */
export const decimalsOf = (currency: string): Decimals => (written(currency)?.decimals === 0 ? 0 : 2);

/** The currency's sign ("$", "JP¥"); a code the site doesn't know stands for itself. */
export const signOf = (currency: string) => written(currency)?.symbol ?? `${currency} `;

/** The currency's name in the reader's language. */
export const currencyName = (currency: string, lang: Lang) => (CURRENCY_BY_CODE[currency] ?? CURRENCY_NAMES[currency])?.[lang] ?? currency;

/** The same where there is little room: a few characters in Chinese (比索, 马币), the code in English. */
export const currencyShort = (currency: string, lang: Lang) => (lang === "zh" ? (CURRENCY_NAMES[currency]?.short ?? currencyName(currency, lang)) : currency);

/** The day a moment falls on, on this phone's calendar: "2026-11-15". */
export function localDay(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The day before a day ("2026-11-15" → "2026-11-14"). */
export function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/**
 * A day ("2026-11-12") as the page says it: 11月12日, Nov 12; with its year when that isn't
 * `thisYear` (2025年11月12日, Nov 12, 2025); with its weekday when asked (11月12日周三, Wed, Nov 12).
 * A day is a day on the calendar, the same wherever it is read, so it is read and said in UTC.
 */
export function dayName(day: string, lang: Lang, thisYear: number, weekday = false): string {
  const [y, m, d] = day.split("-").map(Number);
  const options: Intl.DateTimeFormatOptions = { timeZone: "UTC", month: lang === "zh" ? "long" : "short", day: "numeric", ...(y === thisYear ? {} : { year: "numeric" }), ...(weekday ? { weekday: "short" } : {}) };
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", options).format(new Date(Date.UTC(y, m - 1, d)));
}

const groupers = new Map<string, Intl.NumberFormat>();
/** A whole number with its digits in threes, the way the reader's language groups them. */
function grouped(whole: string, lang: Lang): string {
  const locale = lang === "zh" ? "zh-CN" : "en-CA";
  let nf = groupers.get(locale);
  if (!nf) groupers.set(locale, (nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })));
  // (BigInt, so the digits of even the largest sum come through whole)
  return nf.format(BigInt(whole));
}

const percents = new Map<string, Intl.NumberFormat>();
/** A part of a whole as a whole percent, the way the reader's language writes one ("42%"). */
export function percent(part: number, whole: number, lang: Lang): string {
  const locale = lang === "zh" ? "zh-CN" : "en-CA";
  let nf = percents.get(locale);
  if (!nf) percents.set(locale, (nf = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 })));
  return nf.format(whole > 0 ? part / whole : 0);
}

/** An amount that may be below nothing (what was spent, less more refunds than that): a minus in front ("−$90.00"). */
export const signedMoney = (minor: number, currency: string, lang: Lang) => (minor < 0 ? `\u2212${money(-minor, currency, lang)}` : money(minor, currency, lang));

/** An amount in smallest units, written out: 4250 Canadian cents is "$42.50". Never negative: the words around it say who owes whom. */
export function money(minor: number, currency: string, lang: Lang): string {
  const [whole, frac] = fromMinor(Math.abs(minor), decimalsOf(currency)).split(".");
  return `${signOf(currency)}${grouped(whole, lang)}${frac ? `.${frac}` : ""}`;
}

/**
 * An amount where there is only room for a short one (under a face): written out while it fits, and past
 * that rounded, the way the reader's language says it ("JP¥33.3亿", "JP¥3.3B"). The whole of it is read out.
 */
export function brief(minor: number, currency: string, lang: Lang): string {
  const whole = money(minor, currency, lang);
  if (whole.length <= 10) return whole;
  const amount = Math.abs(minor) / 10 ** decimalsOf(currency);
  return `${signOf(currency)}${new Intl.NumberFormat(lang === "zh" ? "zh-CN" : "en-CA", { notation: "compact", maximumFractionDigits: 1 }).format(amount)}`;
}

/**
 * An amount while it is being typed on the keypad: the sign, the whole part in threes, and the
 * decimals exactly as far as they have been typed ("$1,234." after the point, "$0" before anything).
 */
export function typed(text: string, currency: string, lang: Lang): string {
  const [whole, frac] = text.split(".");
  return `${signOf(currency)}${grouped(whole || "0", lang)}${text.includes(".") ? `.${frac ?? ""}` : ""}`;
}
