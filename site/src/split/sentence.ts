/**
 * 一句话记账 (2026-12-02, Steve's second of eight; as JotSplit and SaySplit): one sentence, typed or
 * said with the phone keyboard's microphone ("晚饭 186 小王付的 大家平分", "Uber $23.50, Steve paid,
 * split with 小王"), read into what 记一笔 fills in: the amount, its currency, who paid, who it is
 * for, the day, and what it was. Plain code on the phone, no AI and no network, quick enough for
 * every key. When in doubt a part is left out: the person sees what was read before it is kept.
 *
 * How: the parts are found in turn (the people named, the day, the amount and its currency, who
 * paid, who it is for), each marking the stretch of the sentence it used, so no word is read twice;
 * what nobody used is the note. The words it goes by are words.ts, SENTENCE_SAYS (every Chinese
 * character a person might see lives there). The rules, case by case: tests/split-sentence.test.ts.
 *
 * Where it differs from the first plan (docs/codex-tasks/split/C2-sentence.md): English weekdays only
 * in full (Sun, Sat, Wed, Mon are words too: Sun Sui Wah is a restaurant); 出 on its own isn't paying
 * (小王出差 is a business trip; 出的, 出了, 出钱 are); "my treat" and "Steve's treat" are.
 */
import { SENTENCE_SAYS as S } from "./words";

/** What one sentence says about an expense: each part only when the sentence says it. */
export type Said = {
  /** The amount as the keypad holds it: digits, at most one point and two decimals, no thousands
   *  commas, no zeros in front ("186", "23.50", "0.99"), or several joined by "+" ("45+23.5"). */
  amount?: string;
  /** A currency the sentence names: a code from CURRENCIES (tools/money.ts). */
  currency?: string;
  /** Who paid: one of the people's ids. */
  payer?: string;
  /** Who it is for, shared evenly: the people's ids, in their order, at least one. */
  among?: string[];
  /** Which day: 0 today, 1 yesterday, 2 the day before, and so on back. */
  daysAgo?: number;
  /** What is left once the parts above are taken out: what it was ("晚饭", "Dinner at Miku"). */
  note?: string;
};

type Span = { from: number; to: number };
/** Someone named: their id; null for 我 on a phone that doesn't know which of them it is. */
type Mention = Span & { id: string | null };
/** A number that may be the amount, with whatever beside it the span takes in (a sign, a currency, a unit). */
type Amount = Span & { text: string; money: boolean; currency?: string; count: boolean };

/** The longest a sentence is read to: past this it is a paste, not a sentence. */
const LONGEST = 400;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** One word as a pattern: a Latin letter at either end only at a word's edge; a space, any spaces. */
const pat = (w: string) => `${/^[A-Za-z]/.test(w) ? "(?<![A-Za-z])" : ""}${esc(w).replace(/ /g, "\\s+")}${/[A-Za-z]$/.test(w) ? "(?![A-Za-z])" : ""}`;
/** Any of these words, the longest first. */
const any = (words: readonly string[]) => [...words].sort((a, b) => b.length - a.length).map(pat).join("|");
/** One of the words starting exactly where it is tried (sticky), in any case. */
const startsWith = (words: readonly string[]) => new RegExp(`(?:${any(words)})`, "iy");
/** One of the words (then any spaces) ending a text: tried on what comes before something. */
const endsWith = (words: readonly string[]) => new RegExp(`(?:${any(words)})\\s*$`, "i");

const SPACES = /\s*/y;
/** What parts of a sentence apart, besides spaces. */
const MARKS = /[,，。、；;！!？?：:]/;
const DIGIT_OF = new Map([...S.digits].map((ch, i) => [ch, S.digitValues[i]]));
const DIGITS = esc(S.digits);
const PLACES = esc(Object.keys(S.places).join(""));
const TEN = esc(Object.keys(S.places).find((k) => S.places[k] === 10) ?? "");
/** A run of Chinese numerals, a digit or ten first (百货, 万达, 千岛湖 aren't numbers); Arabic digits may stand among them (3千, 1万2). */
const CJK_NUMBER = new RegExp(`(?:\\d*(?:[${DIGITS}]|${TEN})|\\d+(?=[${PLACES}]))[${DIGITS}${PLACES}\\d]*`, "g");
const ARABIC = /(?<![\d.])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(?!\d)/g;
const ONE_DIGIT = new RegExp(`\\d(?![\\d.])|[${DIGITS}](?![${DIGITS}${PLACES}])`, "y");

const ME = new RegExp(`(?<!${any(S.notMeBefore)})(?:${any(S.me)})(?!${any(S.notMeAfter)})`, "gi");
const DAYS = S.days.map((d) => ({ back: d.back, re: new RegExp(any(d.says), "gi") }));
const LAST_CJK = S.lastWeek.filter((w) => !/[A-Za-z]/.test(w)).map(esc).join("|");
const LAST_LATIN = S.lastWeek.filter((w) => /[A-Za-z]/.test(w)).map(pat).join("|");
const WEEKDAYS = new RegExp(`(?:(${LAST_CJK})|(${LAST_LATIN})\\s+)?(?:${S.weekdays.map((names) => `(${any(names)})`).join("|")})`, "gi");
const CURRENCY_WORDS = Object.entries(S.currencies)
  .flatMap(([code, words]) => words.map((w) => ({ code, w })))
  .sort((a, b) => b.w.length - a.w.length);
const CURRENCY_ALT = CURRENCY_WORDS.map((c) => `(${pat(c.w)})`).join("|");
const CURRENCY = new RegExp(CURRENCY_ALT, "gi");
const CURRENCY_BEFORE = new RegExp(`(?:${CURRENCY_ALT})\\s*$`, "i");
const CURRENCY_AFTER = new RegExp(`(?:${CURRENCY_ALT})`, "iy");
/** Which currency a match of one of the three above names. */
const codeOf = (m: RegExpExecArray | RegExpMatchArray) => CURRENCY_WORDS[m.slice(1).findIndex((g) => g !== undefined)].code;
const PLAIN_SIGN = endsWith(S.plainSigns);
const NOT_NUMBERS = new RegExp(any(S.notNumbers), "g");
const WHOLE = startsWith(S.wholeUnits);
const TENTHS = startsWith(S.tenthUnits);
const HUNDREDTHS = startsWith(S.hundredthUnits);
const PLAIN_UNIT = startsWith(S.plainUnits);
/** A count after a number: 4个人, 4 个人, 3 ways; and right after it only, 3晚 (186 晚饭 is money, then dinner). */
const COUNT = startsWith(S.counts);
const COUNT_RIGHT_AFTER = startsWith(S.countsRightAfter);
const PLUS = startsWith(S.plus);
const PAID_AFTER = new RegExp(`(?:(?:${any(S.paidBetween)})\\s*)?(?:${any(S.paidAfter)})`, "iy");
const PAID_BEFORE = endsWith(S.paidBefore);
const PAID_ON = endsWith(S.paidOn);
const EVERYONE = new RegExp(`(?:${any(S.everyone)})(?:\\s*(?:${any(S.shareAfter)}))?`, "gi");
const SHARE_ALONE = new RegExp(any(S.shareAlone), "gi");
const SHARE_AFTER = startsWith(S.shareAfter);
const SHARE_WITH = endsWith(S.shareWith);
const SHARE_AMONG = endsWith(S.shareAmong);
const EXCEPT_BEFORE = endsWith(S.exceptBefore);
const EXCEPT_AFTER = startsWith(S.exceptAfter);
const JOINER = new RegExp(`\\s*(?:${any(S.joiners)})\\s*|\\s+`, "iy");
const FILLER_START = new RegExp(`^(?:${any(S.fillers)})`, "i");
const FILLER_END = new RegExp(`(?:${any(S.fillers)})$`, "i");

const overlaps = (a: Span, b: Span) => a.from < b.to && b.from < a.to;

/** Past any spaces from `i`. */
function skip(t: string, i: number): number {
  SPACES.lastIndex = i;
  SPACES.exec(t);
  return SPACES.lastIndex;
}

/** Where `re` (sticky) ends when it matches right after `i` (any spaces between), or -1. */
function next(t: string, i: number, re: RegExp): number {
  re.lastIndex = skip(t, i);
  return re.exec(t) ? re.lastIndex : -1;
}

/**
 * Read one sentence. `people` is the ledger's roster, in its order; `me` the id of whoever is
 * typing (undefined when this phone doesn't know which of them it is); `weekday` today's day of the
 * week, 0 for Sunday to 6 for Saturday (Date.getDay()). Never throws.
 */
export function readSentence(text: string, people: { id: string; name: string }[], me: string | undefined, weekday: number): Said {
  try {
    return read(String(text ?? "").normalize("NFKC").slice(0, LONGEST), people, me, weekday);
  } catch {
    return {};
  }
}

function read(t: string, people: { id: string; name: string }[], me: string | undefined, weekday: number): Said {
  const said: Said = {};
  const used: Span[] = [];
  const free = (s: Span) => !used.some((u) => overlaps(u, s));
  const use = (from: number, to: number) => from < to && used.push({ from, to });

  // the people named: each name where it stands (a Latin one only as a whole word), and 我, I, me
  const found: Mention[] = [];
  for (const p of people) {
    const name = p.name.trim();
    if (name) for (const m of t.matchAll(new RegExp(pat(name), "gi"))) found.push({ from: m.index, to: m.index + m[0].length, id: p.id });
  }
  for (const m of t.matchAll(ME)) found.push({ from: m.index, to: m.index + m[0].length, id: me ?? null });
  // (where two overlap the longer stays; of two alike, someone named 我 before the 我 of whoever types)
  found.sort((a, b) => b.to - b.from - (a.to - a.from) || a.from - b.from);
  const mentions: Mention[] = [];
  for (const f of found) if (!mentions.some((k) => overlaps(k, f))) mentions.push(f);
  mentions.sort((a, b) => a.from - b.from);
  const named = (s: Span) => mentions.some((m) => overlaps(m, s));

  // the day: today, yesterday, the day before; or a day of the week, the latest (上周五, last
  // Friday: the latest before today). The first one said counts.
  let day: (Span & { back: number }) | null = null;
  for (const d of DAYS) for (const m of t.matchAll(d.re)) if (!day || m.index < day.from) day = { from: m.index, to: m.index + m[0].length, back: d.back };
  for (const m of t.matchAll(WEEKDAYS)) {
    if (day && day.from <= m.index) break;
    const target = m.slice(3).findIndex((g) => g !== undefined);
    const back = (weekday - target + 7) % 7;
    day = { from: m.index, to: m.index + m[0].length, back: (m[1] || m[2]) && !back ? 7 : back };
  }
  if (day && !named(day)) {
    said.daysAgo = day.back;
    use(day.from, day.to);
  }

  // the amount: the first number with money beside it (a sign, a currency, 块), or failing that the
  // biggest that isn't a count (3 天 酒店 600: the 600); numbers joined by + or 加 are one sum
  const chains: Amount[][] = [];
  for (const n of amountsIn(t, used, mentions)) {
    if (n.count) continue;
    const last = chains.at(-1)?.at(-1);
    const plus = last ? next(t, last.to, PLUS) : -1;
    if (last && plus >= 0 && skip(t, plus) === n.from) chains.at(-1)!.push(n);
    else chains.push([n]);
  }
  const worth = (c: Amount[]) => c.reduce((a, n) => a + Number(n.text), 0);
  const chain = chains.find((c) => c.some((n) => n.money)) ?? chains.reduce<Amount[] | undefined>((best, c) => (!best || worth(c) > worth(best) ? c : best), undefined);
  const codes = new Set<string>();
  if (chain) {
    const terms = chain.map((n) => n.text).filter((x) => x !== "0");
    if (terms.length) said.amount = terms.join("+");
    for (const n of chain) if (n.currency) codes.add(n.currency);
    use(chain[0].from, chain.at(-1)!.to);
  }

  // the currency: named anywhere, by its name, code or sign; two different ones say none
  for (const m of t.matchAll(CURRENCY)) {
    const s = { from: m.index, to: m.index + m[0].length };
    if (!free(s) || named(s)) continue;
    codes.add(codeOf(m));
    use(s.from, s.to);
  }
  if (codes.size === 1) said.currency = [...codes][0];

  // who paid: someone then a paying word (小王付的, Steve paid), paid by someone, on someone
  for (const m of mentions) {
    if (!free(m)) continue;
    const head = t.slice(0, m.from);
    const paid = next(t, m.to, PAID_AFTER);
    const by = PAID_BEFORE.exec(head);
    const on = PAID_ON.exec(head);
    const end = skip(t, m.to);
    const [from, to] = paid >= 0 ? [m.from, paid] : by ? [by.index, m.to] : on && (end >= t.length || MARKS.test(t[end])) ? [on.index, m.to] : [-1, -1];
    if (from < 0 || !free({ from, to })) continue;
    if (m.id) said.payer = m.id;
    use(from, to);
    break;
  }

  // who it is for: lists of people (joined by 和, 、, and…), read by the words next to them; the
  // first that says, in this order: all but them, them with whoever types, them; else everyone
  const lists: Mention[][] = [];
  for (const m of mentions) {
    if (!free(m)) continue;
    const last = lists.at(-1)?.at(-1);
    JOINER.lastIndex = last?.to ?? 0;
    if (last && JOINER.exec(t) && JOINER.lastIndex === m.from) lists.at(-1)!.push(m);
    else lists.push([m]);
  }
  const ids = (list: Mention[]) => new Set(list.flatMap((m) => (m.id ? [m.id] : [])));
  let but: Set<string> | null = null;
  let some: Set<string> | null = null;
  for (const list of lists) {
    const from = list[0].from;
    const to = list.at(-1)!.to;
    const head = t.slice(0, from);
    const except = EXCEPT_BEFORE.exec(head);
    const exceptAfter = next(t, to, EXCEPT_AFTER);
    const withMe = SHARE_WITH.exec(head);
    const among = SHARE_AMONG.exec(head);
    const shared = next(t, to, SHARE_AFTER);
    if (except && free({ from: except.index, to: from })) {
      but ??= ids(list);
      use(except.index, to);
    } else if (exceptAfter >= 0) {
      but ??= ids(list);
      use(from, exceptAfter);
    } else if (withMe && free({ from: withMe.index, to: from })) {
      some ??= new Set([...(me ? [me] : []), ...ids(list)]);
      use(withMe.index, to);
    } else if (among && free({ from: among.index, to: from })) {
      some ??= ids(list);
      use(among.index, shared >= 0 ? shared : to);
    } else if (shared >= 0 && list.length > 1) {
      some ??= ids(list);
      use(from, shared);
    }
  }
  let all = false;
  for (const re of [EVERYONE, SHARE_ALONE])
    for (const m of t.matchAll(re)) {
      const s = { from: m.index, to: m.index + m[0].length };
      if (!free(s)) continue;
      all = true;
      use(s.from, s.to);
    }
  const everyone = people.map((p) => p.id);
  const among = but ? everyone.filter((id) => !but!.has(id)) : some ? everyone.filter((id) => some!.has(id)) : all ? everyone : [];
  if (among.length) said.among = [...new Set(among)];

  // what it was: what nobody used, with the little words that only joined the parts gone
  const note = noteOf(t, used);
  if (note) said.note = note;
  return said;
}

/** The numbers in the sentence, in order, each with what stands beside it: a sign, a currency, a unit (with tenths: 23块5), or a count (4个人: not money). */
function amountsIn(t: string, used: Span[], mentions: Mention[]): Amount[] {
  const taken = (s: Span) => used.some((u) => overlaps(u, s)) || mentions.some((m) => overlaps(m, s));
  const not = [...t.matchAll(NOT_NUMBERS)].map((m) => ({ from: m.index, to: m.index + m[0].length }));
  const runs: (Span & { whole: number; frac: string; one: boolean })[] = [];
  for (const m of t.matchAll(CJK_NUMBER)) {
    const s = { from: m.index, to: m.index + m[0].length };
    const value = chinese(m[0]);
    if (value === null || not.some((w) => overlaps(w, s))) continue;
    // (a single Chinese character, 一 or 十: a number only with money right after it)
    runs.push({ ...s, whole: value, frac: "", one: [...m[0]].length === 1 });
  }
  for (const m of t.matchAll(ARABIC)) {
    const s = { from: m.index, to: m.index + m[0].length };
    if (runs.some((r) => overlaps(r, s))) continue;
    const [whole, frac = ""] = m[1].replace(/,/g, "").split(".");
    runs.push({ ...s, whole: Number(whole || "0"), frac, one: false });
  }
  runs.sort((a, b) => a.from - b.from);
  const out: Amount[] = [];
  for (const r of runs) {
    if (taken(r) || out.some((n) => overlaps(n, r))) continue;
    // a time (7:30) or a day (12/25) isn't an amount
    if (/^[:/]\d/.test(t.slice(r.to, r.to + 2)) || /\d[:/]$/.test(t.slice(Math.max(0, r.from - 2), r.from))) continue;
    let whole = r.whole;
    let frac = r.frac.slice(0, 2);
    let from = r.from;
    let to = r.to;
    let money = false;
    let currency: string | undefined;
    let count = false;
    // before it: a currency (US$, USD) or a plain sign ($, ¥)
    const head = t.slice(0, r.from);
    const named = CURRENCY_BEFORE.exec(head);
    const sign = PLAIN_SIGN.exec(head);
    if (named && !taken({ from: named.index, to: r.from })) {
      money = true;
      currency = codeOf(named);
      from = named.index;
    } else if (sign && !taken({ from: sign.index, to: r.from })) {
      money = true;
      from = sign.index;
    }
    // after it: a currency, 块 (then tenths and hundredths), 毛, dollars; or a count
    CURRENCY_AFTER.lastIndex = skip(t, r.to);
    const cur = CURRENCY_AFTER.exec(t);
    const whole_ = next(t, r.to, WHOLE);
    const tenths = next(t, r.to, TENTHS);
    if (cur && !taken({ from: r.to, to: CURRENCY_AFTER.lastIndex })) {
      money = true;
      currency ??= codeOf(cur);
      to = CURRENCY_AFTER.lastIndex;
    } else if (whole_ >= 0 || tenths >= 0) {
      money = true;
      // (23块5, 3块2毛5: a digit right after 块 is tenths, one right after 毛 hundredths; 5毛, 5毛5: tenths first)
      let i = whole_;
      let tenth = false;
      if (whole_ < 0) {
        frac = String(whole % 10);
        whole = Math.floor(whole / 10);
        i = tenths;
        tenth = true;
      } else {
        frac = "";
        const d1 = digitAt(t, i);
        if (d1) {
          frac = d1.d;
          i = d1.to;
          const t1 = next(t, i, TENTHS);
          if (t1 >= 0) [i, tenth] = [t1, true];
        }
      }
      const d2 = tenth ? digitAt(t, i) : null;
      if (d2) {
        frac += d2.d;
        i = d2.to;
        const h = next(t, i, HUNDREDTHS);
        if (h >= 0) i = h;
      }
      to = i;
    } else if (next(t, r.to, PLAIN_UNIT) >= 0) {
      money = true;
      to = next(t, r.to, PLAIN_UNIT);
    } else if (!money) {
      COUNT_RIGHT_AFTER.lastIndex = r.to;
      count = COUNT_RIGHT_AFTER.test(t) || next(t, r.to, COUNT) >= 0;
    }
    if (r.one && !money) continue;
    // (glued to letters it is part of a word or a code, AC855, 5k; unless they said what it is, usd20, 3pm)
    if (!money && !count && (/[A-Za-z]/.test(t[r.from - 1] ?? "") || /[A-Za-z]/.test(t[r.to] ?? ""))) continue;
    out.push({ from, to, text: asTyped(whole, frac), money, currency, count });
  }
  return out;
}

/** The digit right after a unit (23块5: the 5), Arabic or Chinese, on its own. */
function digitAt(t: string, i: number): { d: string; to: number } | null {
  ONE_DIGIT.lastIndex = i;
  const m = ONE_DIGIT.exec(t);
  if (!m) return null;
  return { d: /\d/.test(m[0]) ? m[0] : String(DIGIT_OF.get(m[0])), to: ONE_DIGIT.lastIndex };
}

/** An amount as the keypad holds it: no zeros in front, at most two decimals (as typed), "0" for nothing. */
function asTyped(whole: number, frac: string): string {
  const w = String(Math.trunc(whole));
  const f = frac.slice(0, 2);
  if (!/[1-9]/.test(w + f)) return "0";
  return f ? `${w}.${f}` : w;
}

/**
 * A number in Chinese numerals (Arabic digits may stand for the digits): 十二 12, 一百零五 105,
 * 两百五 250 (one digit right after a place, no 零 between, is the place below it), 三万五 35000,
 * 1万2 12000, 二〇二六 2026. Null when it isn't one.
 */
function chinese(s: string): number | null {
  let total = 0;
  let section = 0;
  let num = 0;
  let digits = 0;
  let lastPlace = 0;
  let zero = false;
  for (const ch of s) {
    const place = S.places[ch];
    if (place) {
      if (digits && num === 0) return null;
      if (place === 10000) {
        total += (section + num || 1) * 10000;
        section = 0;
      } else section += (digits ? num : 1) * place;
      num = 0;
      digits = 0;
      lastPlace = place;
      zero = false;
      continue;
    }
    const d = /\d/.test(ch) ? Number(ch) : DIGIT_OF.get(ch);
    if (d === undefined) return null;
    if (d === 0 && lastPlace) zero = true;
    num = num * 10 + d;
    digits += 1;
  }
  if (digits === 1 && lastPlace >= 10 && !zero) num *= lastPlace / 10;
  const value = total + section + num;
  return Number.isSafeInteger(value) ? value : null;
}

/** What nobody used, a stretch at a time (a stretch ends at a part or a mark), each without the little joining words at its ends, one space between. */
function noteOf(t: string, used: Span[]): string {
  const out: string[] = [];
  let piece = "";
  const flush = () => {
    let p = piece.replace(/\s+/g, " ").trim();
    for (let was = ""; p && p !== was; ) {
      was = p;
      p = p.replace(FILLER_START, "").replace(FILLER_END, "").trim();
    }
    if (p) out.push(p);
    piece = "";
  };
  for (let i = 0; i < t.length; i++) {
    // (a mark between two digits, 7:30 or 1,5, belongs to them)
    const digits = /\d/.test(t[i - 1] ?? "") && /\d/.test(t[i + 1] ?? "");
    const end = (MARKS.test(t[i]) && !digits) || (t[i] === "." && (i + 1 >= t.length || /\s/.test(t[i + 1])));
    if (end || used.some((u) => u.from <= i && i < u.to)) flush();
    else piece += t[i];
  }
  flush();
  return out.join(" ");
}
