/**
 * A shop's receipt, off a photograph of it (1 January 2027; Steve, 24 December: 「也可以手动加一些账单比如说付的现金之类的」): whose
 * it is, the day, what it came to and how it was paid, which is what a line entered by hand asks for. What was bought is
 * not read: a receipt says it in letters of its own. Everything found is shown to the person before it is kept.
 *
 * What it came to is where a receipt says so, in the words receipts use; where its own sums say the same (what was bought and
 * the tax, or the cash given and the change), it is sure.
 */
import { parseAmount } from "./amounts";
import { addDays, type Day, daysBetween, type DateStyle, makeDay, parseDay } from "./dates";
import { linesOf, type PdfRun } from "./pdftext";
import { cutsOf, leafOf, PAGE } from "./scans";
import type { Shot, Where } from "./shots";
import { tidyName } from "./tidyname";
import { tidy } from "./text";

export type Receipt = {
  who?: string;
  day?: Day;
  /** In the smallest units of `currency`, or of whatever is usual here where it names none. */
  total?: number;
  /** Where it says which; `dollars`: it only says "$", and not whose. */
  currency?: string;
  dollars?: true;
  /** As far as it says: with cash, with a card (the last four digits of it), or with one of the two payment apps. */
  paid?: "cash" | "card" | "alipay" | "wechat";
  last4?: string;
  /** Where on the picture what it came to stands; `unsure`: it was read with doubt, and nothing else on the receipt says the same. */
  where?: Where;
};

/** What stands before what it came to, the surest first. */
const TOTALS: readonly (readonly [RegExp, number])[] = [
  [/\bgrand\s?total\b|\btotal\s?(?:due|paid|payable|amount)\b|实\s?[付收]|应\s?[付收]/i, 5],
  [/\btotal\b|\btotai\b|\bttl\b|合\s?[计計]|[总總]\s?[计計额額]/i, 4],
  [/\b(?:amount|amt|balance|bal)\.?\s?(?:due|payable|paid)\b|\bto\s?pay\b|\bpay\s?this\b/i, 4],
  [/^(?:amount|amt|purchase|sale|charge[sd]?)\b|金\s?[额額]/i, 2],
];
/** Words that have one of those in them and are another sum. */
const NO_TOTAL = /(?:sub|sous)\s?-?\s?tota[li]|小\s?[计計]|\btotal\s?(?:tax(?:es)?|gst|pst|hst|vat|savings?|saved|discounts?|items?|qty|units?|points?|pieces?|number|before|excl)|\b(?:tax(?:es)?|gst|pst|hst|items?|savings?|discounts?)\s?total\b|\bitems?\s?(?:sold|count)\b|\bpoints?\b|\b(?:change|tendered|you\s?saved)\b|找\s?[零续]|[优優]惠|折\s?扣|件\s?数|税\s?[额額]/i;
const SUBTOTAL = /(?:sub|sous)\s?-?\s?tota[li]|小\s?[计計]/i, TAX = /\b(?:gst|pst|hst|qst|tvq|tps|vat|tax(?:es)?|liquor tax)\b|税/i, TIP = /\b(?:tip|gratuity)\b|小\s?[费費]/i;
const CASH = /\b(?:cash|comptant)\b(?!\s?(?:back|ier|out|advance))|[现現]\s?金/i, CHANGE = /\b(?:change|monnaie)\b|找\s?[零续]/i;
/** There are no cents to pay with in Canada since 2013: cash goes to the nearest five. */
const ROUNDED = 2;
const CARD = /\b(?:visa|master\s?card|m\/?c|amex|american express|interac|debit|credit(?:\s?card)?|approved|auth(?:ori[sz]ation)?\s?(?:#|no|code|num)|contactless|tap|chip(?:\s?read)?|pin verified)\b|刷\s?卡|[银銀]行卡|信用卡/i;
const APPS: readonly (readonly [RegExp, "alipay" | "wechat"])[] = [[/\balipay\b|支付[宝寶]/i, "alipay"], [/\bwe\s?chat\s?pay\b|微信/i, "wechat"]];
const LAST4 = /(?:[*xX•#·]\s?){2,}[-\s]*(\d{4})(?!\d)|\b(?:card|acct|account|visa|mastercard|debit|amex)\b[^\d]{0,14}(\d{4})(?!\d)/i;

/** What a row says in money: with its cents; or, where the money has none, whole. */
const CENTS = /(?:\d{1,3}(?:[, ]\d{3})+|\d+)[.,]\d{2}(?!\d)/.source, WHOLE = /(?:\d{1,3}(?:,\d{3})+|\d{1,7})/.source;
/** What a receipt is in, the surest first. (Words end in "us", "nt" and "c": "AMOUNT $5.00" is no money of Taiwan's.) */
const MONEY: readonly (readonly [RegExp, string])[] = [
  // (taxes that are charged in Canada and nowhere else)
  [/\b(?:PST|HST|QST|TPS|TVQ|TVH)\b/, "CAD"],
  [/\bUS\s?\$|\bUSD\b/, "USD"], [/\bHK\s?\$|\bHKD\b/, "HKD"], [/\bNT\s?\$|\b(?:TWD|NTD)\b/, "TWD"], [/\bCA?\s?\$|\bCAD\b/, "CAD"], [/€|\bEUR\b/, "EUR"], [/£|\bGBP\b/, "GBP"],
  [/₩|\bKRW\b|\d\s?원/, "KRW"], [/\bJPY\b|\d\s?円/, "JPY"], [/\b(?:RMB|CNY)\b|\d\s?元/, "CNY"],
  // (an address here: its province and the postal code after it)
  [/\b(?:BC|B\.C\.|AB|SK|MB|ON|QC|NB|NS|PE|NL|YT|NT|NU)[\s,.]*[A-Z]\d[A-Z]\b/, "CAD"],
];
/** What it is in by its letters or by a sign two countries have, where it has no "$": a menu in Japanese is no yen's with one. */
const SIGNS: readonly (readonly [RegExp, string])[] = [[/[ぁ-んァ-ヶ]|円/, "JPY"], [/[¥￥]/, "CNY"]];
const CENTLESS = new Set(["JPY", "KRW"]);

type Row = { text: string; runs: PdfRun[]; y: number; h: number; amount?: number };

/** The last amount on a row: a name, how many, and what it came to. */
function amountOn(text: string, currency: string): number | undefined {
  const centless = CENTLESS.has(currency), found = [...text.matchAll(new RegExp(centless ? WHOLE : CENTS, "g"))].at(-1);
  if (found) {
    const read = parseAmount(found[0].replace(/,(?=\d\d$)/, "."), currency);
    if (read !== null) return read;
  }
  // (a small shop's in China, or a stall's: "合计：88元")
  const round = currency === "CNY" || /[¥￥元]/.test(text) ? /[¥￥]\s?(\d{1,6})(?![\d.])|(\d{1,6})\s?元/.exec(text) : centless ? null : /\$\s?(\d{1,5})(?![\d.,])/.exec(text);
  return round ? parseAmount(round[1] ?? round[2]!, currency) ?? undefined : undefined;
}

const NUMBERS = /(^|\D)(\d{1,4})\s?([-/.])\s?(\d{1,2})\s?\3\s?(\d{2,4})(?!\d)/g;
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
const NAMED = new RegExp(`\\b(?:${MONTH}\\.?[\\s\\-/.,']*\\d{1,2}(?:st|nd|rd|th)?[\\s\\-/.,']+\\d{2,4}|\\d{1,2}[\\s\\-/.,']*${MONTH}\\.?[\\s\\-/.,']*\\d{2,4})(?!\\d)`, "gi");
const CHINESE = /(20\d\d)\s?年\s?(\d{1,2})\s?月\s?(\d{1,2})\s?[日号]/g;
/** Every day these words can mean, whichever way round it was written. */
function daysIn(text: string): Day[] {
  const days: (Day | null)[] = [];
  for (const [, y, m, d] of text.matchAll(CHINESE)) days.push(makeDay(Number(y), Number(m), Number(d)));
  for (const [said] of text.matchAll(NAMED)) days.push(parseDay(said.replace(/(\d)(?:st|nd|rd|th)\b/i, "$1").replace(/'/g, " "), "MDY"));
  for (const [, , a, , b, c] of text.matchAll(NUMBERS)) {
    if (a!.length === 4) days.push(makeDay(Number(a), Number(b), Number(c)));
    else if (a!.length < 3) {
      for (const style of ["MDY", "DMY"] as DateStyle[]) days.push(parseDay(`${a}/${b}/${c}`, style));
      // (the year first, in two: "26-12-31")
      if (c!.length === 2) days.push(makeDay(2000 + Number(a), Number(b), Number(c)));
    }
  }
  return days.filter((day): day is Day => day !== null);
}
/** A receipt is kept for so long at most: an older day on it is none of the day it was paid. */
const KEPT_DAYS = 800;

const PLACE = /\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b|\b(?:BC|B\.C\.|AB|ON|QC|WA)\b[\s,]*(?:[A-Z]\d|\d{5}|canada|$)|^#?\d+[A-Z]?[\s,-]+.*\b(?:st|street|ave?|avenue|rd|road|blvd|boulevard|dr|drive|way|hwy|highway|lane|ln|place|pl|square|plaza|broadway|kingsway|crescent|cres)\b|^(?:unit|suite|ste|地址|address)\b/i;
const PHONE = /\(?\b\d{3}\)?[-. )]{1,2}\d{3}[-. ]\d{4}\b|\b(?:tel|phone|ph|fax)\b|电话|電話/i;
const NOT_A_NAME = /www\.|https?|@|\.(?:com|ca)\b|\b(?:welcome|thank|receipt|invoice|order|table|server|cashier|clerk|operator|terminal|register|guests?|check\s?(?:#|no)|bill\s?(?:#|no)|store\s?(?:#|no|hours)|hours|open|trans(?:action)?|ticket|customer|copy|duplicate|dine|take\s?out|to\s?go|gst|pst|hst|reg|date|time|merchant|type|sale|purchase)\b|欢迎|歡迎|小票|收据|收據|[单單]号|桌号|谢谢|謝謝/i;
const letters = (text: string): number => (text.match(/\p{L}/gu) ?? []).length, han = (text: string): boolean => /\p{Script=Han}/u.test(text);

/** Whose it is: what stands largest over the rest, above its address and its number. */
function whoOn(rows: readonly Row[], until: number): string | undefined {
  const top = rows.slice(0, Math.min(8, Math.max(1, until))), names: Row[] = [];
  for (const row of top) {
    const ends = PLACE.test(row.text) || PHONE.test(row.text) || row.amount !== undefined || daysIn(row.text).length > 0;
    if (!ends && !NOT_A_NAME.test(row.text) && letters(row.text) >= (han(row.text) ? 2 : 3) && letters(row.text) * 2 > row.text.replace(/\s/g, "").length) names.push(row);
    if (ends && names.length) break;
  }
  const [first] = names, large = [...names].sort((a, b) => b.h - a.h)[0];
  if (!first || !large) return undefined;
  const at = large.h > first.h * 1.25 ? large : first, next = names[names.indexOf(at) + 1];
  // (a name in Chinese with its English one under it is both)
  const both = next && han(at.text) !== han(next.text) && next.h > at.h * 0.5 ? `${at.text} ${next.text}` : at.text;
  const plain = tidy(both.replace(/[*=_~|]+/g, " ").replace(/^[\s\-–—.:]+|[\s\-–—.:]+$/g, ""), 60);
  return han(plain) ? plain : tidyName(plain);
}

/** What a receipt on a picture says; null where nothing on it is one. `usual`: the currency of a receipt that names none. */
export function receiptOf(shot: Shot, usual = "CAD"): Receipt | null {
  const leaf = leafOf(shot), lines = linesOf(leaf.page);
  const all = lines.map((line) => line.runs.map((run) => run.text).join(" ")).join("\n"), dollars = all.includes("$");
  const currency = (MONEY.find(([said]) => said.test(all)) ?? (dollars ? undefined : SIGNS.find(([said]) => said.test(all))))?.[1];
  const money = currency ?? usual, rows = lines.map((line): Row => {
    // (a nought among letters is a letter: "T0TAL")
    const text = line.runs.map((run) => run.text).join(" ").replace(/([A-Z])0(?=[A-Z])/gi, "$1O").replace(/\s+/g, " ").trim(), amount = amountOn(text, money);
    return { text, runs: line.runs, y: line.y, h: Math.max(...line.runs.map((run) => run.h)), ...(amount === undefined ? {} : { amount }) };
  });
  const sumBy = (said: RegExp, not?: RegExp): number | undefined => {
    const found = rows.flatMap((row, i) => (said.test(row.text) && !not?.test(row.text) ? [row.amount ?? besideBelow(rows, i)?.amount] : [])).filter((n): n is number => n !== undefined);
    return found.length ? found.reduce((a, b) => a + b, 0) : undefined;
  };

  // ---- what it came to
  const named = rows.flatMap((row, i) => {
    const rank = NO_TOTAL.test(row.text) ? 0 : TOTALS.find(([said]) => said.test(row.text))?.[1] ?? 0, on = rank ? (row.amount === undefined ? besideBelow(rows, i) : row) : undefined;
    return on?.amount !== undefined && on.amount > 0 ? [{ rank, row: on, from: row, amount: on.amount, at: i }] : [];
  });
  const given = rows.find((row) => CASH.test(row.text) && row.amount !== undefined), back = rows.find((row) => CHANGE.test(row.text) && row.amount !== undefined);
  const cash = given && back ? given.amount! - back.amount! : undefined;
  const sub = sumBy(SUBTOTAL), tax = sumBy(TAX, /tax\s?(?:id|no|#|reg)|\b(?:gst|hst|pst)\s?(?:#|no|reg)/i) ?? 0, tip = sumBy(TIP) ?? 0;
  const says = new Set([cash, ...(sub === undefined ? [] : [sub + tax, sub + tax + tip])].filter((n): n is number => n !== undefined && n > 0));
  // (with a tip on it there are two: what the meal came to, and, after that, what was paid)
  let best = [...named].sort((a, b) => b.rank - a.rank || Number(says.has(b.amount)) - Number(says.has(a.amount)) || b.amount - a.amount || b.at - a.at)[0];
  const tipped = tip > 0 && best ? named.find((one) => one.amount === best!.amount + tip && one.at > best!.at) : undefined;
  if (tipped) best = tipped;
  if (!best) {
    // (none of the words were read: the most there is on it, but for the cash that was handed over and came back)
    const others = rows.flatMap((row, at) => (row.amount !== undefined && row.amount > 0 && !CASH.test(row.text) && !NO_TOTAL.test(row.text) ? [{ rank: 0, row, from: row, amount: row.amount, at }] : []));
    best = others.find((one) => says.has(one.amount)) ?? others.sort((a, b) => b.amount - a.amount)[0];
  }
  const amount = best && cash !== undefined && Math.abs(cash - best.amount) <= ROUNDED ? cash : best?.amount;
  const firstAmount = rows.findIndex((row) => row.amount !== undefined);

  // ---- the day: of all it can mean, the last one there has been by the day of the picture
  const days = rows.flatMap((row) => daysIn(row.text)).filter((day) => day <= addDays(shot.day, 1) && daysBetween(day, shot.day) < KEPT_DAYS).sort(), day = days.at(-1);

  const by = rows.map((row) => row.text), app = APPS.find(([said]) => by.some((text) => said.test(text)))?.[1], last4 = by.map((text) => LAST4.exec(text)).find(Boolean);
  const paid = back || (given && !by.some((text) => CARD.test(text))) ? "cash" : app ?? (by.some((text) => CARD.test(text)) || last4 ? "card" : undefined);
  const who = whoOn(rows, firstAmount < 0 ? rows.length : firstAmount);
  // (one word of a receipt's, at least: any picture can have a number on it)
  const isOne = rows.some((row) => TOTALS.some(([said]) => said.test(row.text)) || SUBTOTAL.test(row.text) || TAX.test(row.text)) || given !== undefined;
  if (!isOne || (!best && !day)) return null;
  const sure = best && (says.has(best.amount) || named.filter((one) => one.amount === best!.amount).length > 1 || (best.rank > 2 && !leaf.low.some((y) => Math.abs(y - best!.row.y) < best!.row.h)));
  // (the words and the amount, which can stand under them; each where it is on the picture, however that leans)
  const place = best && { y: best.from.y, y1: best.row.y, h: Math.max(best.row.h, best.from.h) };
  const where = (): Where => {
    const { y, y1, h } = place!, [top, foot] = [(y - h * 1.45) / PAGE, (y1 + h * 0.6) / PAGE], { fall } = shot;
    return { shot: 0, y: Math.max(0, top), y1: foot, cuts: cutsOf(leaf.page, place!, leaf.parts[0]!), ...(sure ? {} : { unsure: true }), ...(fall ? { lean: fall.by + fall.more * ((top + foot) / 2) } : {}) };
  };
  return {
    ...(who ? { who } : {}), ...(day ? { day } : {}), ...(currency ? { currency } : dollars ? { dollars } : {}), ...(paid ? { paid } : {}), ...(last4 && paid === "card" ? { last4: (last4[1] ?? last4[2])! } : {}),
    ...(best ? { total: amount!, where: where() } : {}),
  };
}

/** The amount that stands by itself under a word that has none beside it, or over it by a hair: a till's large last line. */
function besideBelow(rows: readonly Row[], i: number): Row | undefined {
  const row = rows[i]!, next = rows[i + 1];
  return next && next.amount !== undefined && letters(next.text.replace(/\b(?:CAD|USD|CNY|RMB)\b/g, "")) < 2 && next.y - row.y < 3.2 * Math.max(row.h, next.h) ? next : undefined;
}
