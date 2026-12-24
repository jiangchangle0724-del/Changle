// 商家的话，两种语言 (T82; Steve, 2026-12-21: 选了英文，商家填的还是中文). What a merchant writes, a dish's name,
// where to pick it up, is written once, in Chinese or in English. Someone reading the other language is shown it
// in theirs: each text is translated once, kept (migrations/0071_words.sql, src/server/words.ts), and shown in its
// place on the page (src/client/words.ts), with the merchant's own words a tap away. The shop can put any of them right.
//
// Pure rules: which texts are translated and into what, what's still to do, and what a translation must keep (a
// number, an email, a WeChat ID) to be shown at all.

/** What a text is, for whoever translates it, and for the shop's own list of them. */
export const WORD_KINDS = [
  "shop", "line", "about", "notice", "open", "contact", "pay", "permit", // the shop
  "title", "note", "arrived", // a group buy
  "section", "good", "option", "pack", "set", "detail", "allergens", // its goods
  "place", "address", "when", "area", // how they get to the buyer
  "booking", "bookingnote", // 在线预约
  "custom", "customask", "customnote", // 定制
  "coupon", "reply", "answer", "review", "question", // between a shop and its buyers
] as const;
export type WordKind = (typeof WORD_KINDS)[number];

export interface ShopText {
  kind: WordKind;
  text: string;
}

/** Longer than this isn't translated (nothing a merchant can type is). */
export const WORD_MAX = 2000;
/** A shop's page asks for the start of a good's words only (src/server/store.ts): that start is looked up as a text of its own. */
export const DETAIL_START = 160;
/** What stands between two names said together: a good and its option, a shop and its group buy. */
export const BETWEEN = " · ";
/** …and between the names of a list the server made. */
export const LISTED = "、";

const HAN = /\p{Script=Han}/u;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const LINK = /(?:https?:\/\/|www\.)[^\s，。；、）)]+|\b[\w-]+\.(?:com|ca|org|net|cn)\b(?:\/[^\s，。；、）)]*)?/gi;
/** A WeChat ID, a permit's number: letters with a digit or an underscore among them (not how much of something: 10kg, 500ml). */
const HANDLE = /\b(?!\d+(?:[.x]\d+)*[A-Za-z]{1,5}\b)(?=[A-Za-z0-9_-]*[A-Za-z])(?=[A-Za-z0-9_-]*[\d_])[A-Za-z0-9][A-Za-z0-9_-]{3,}\b/g;

/** The language a text is in: Chinese once it has a Chinese character in it (「北海道牛奶吐司 Milk Toast」 is), English with a word in it; null: nothing to say in another language ("45cm", an email). */
export function langOf(text: string): "zh" | "en" | null {
  if (HAN.test(text)) return "zh";
  const plain = text.replace(EMAIL, " ").replace(LINK, " ").replace(HANDLE, " ");
  return /[A-Za-z]{3,}/.test(plain) ? "en" : null;
}
/** The language a text is wanted in as well as its own, or null: it needs none. An address in English letters is one in Chinese too. */
export function wantedIn({ kind, text }: ShopText): "zh" | "en" | null {
  if (!text.trim() || text.length > WORD_MAX) return null;
  const lang = langOf(text);
  if (lang === null || (lang === "en" && kind === "address")) return null;
  return lang === "zh" ? "en" : "zh";
}

/** Each text once (as the first kind it came as), only the ones wanted in the other language too. */
export function toSay(texts: readonly ShopText[]): ShopText[] {
  const seen = new Map<string, ShopText>();
  for (const one of texts) if (!seen.has(one.text) && wantedIn(one)) seen.set(one.text, one);
  return [...seen.values()];
}

/** The start of a long text, as a page that shows only its start asks for it. */
export const startOf = (text: string, max = DETAIL_START): string => Array.from(text).slice(0, max).join("");

// ---------- what a translation must keep ----------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const COUNTS: Record<string, RegExp> = {
  "1": /\b(?:one|an?|single|first|each)\b|一/i, "2": /\b(?:two|twice|second|half|pair|double)\b|二|两|半/i, "3": /\b(?:three|third|triple)\b|三/i, "4": /\b(?:four|fourth)\b|四/i,
  "5": /\b(?:five|fifth)\b|五/i, "6": /\b(?:six|sixth)\b|六/i, "7": /\b(?:seven|seventh)\b|七/i, "8": /\b(?:eight|eighth)\b|八/i, "9": /\b(?:nine|ninth)\b|九/i,
  "10": /\b(?:ten|tenth)\b|十/i, "12": /\b(?:twelve|dozen)\b|十二/i,
};
const digits = (text: string): string[] => text.normalize("NFKC").match(/\d+(?:[.,:]\d+)*/g) ?? [];

/**
 * Whether a translation says the same facts: every number, email, link and ID in the text is in it too. One that lost
 * a price, a time or an address isn't shown; the merchant's own words are.
 */
export function keepsFacts(text: string, said: string): boolean {
  const from = text.normalize("NFKC");
  const to = said.normalize("NFKC");
  const low = to.toLowerCase();
  for (const each of [EMAIL, LINK, HANDLE]) for (const [one] of from.matchAll(each)) if (!low.includes(one.toLowerCase())) return false;
  const numbers = new Set(digits(to));
  // (12月24日 is December 24, May 5 is 5月5日)
  const months = new Set<string>();
  for (const [, n] of from.matchAll(/(\d{1,2})\s*月/g)) months.add(n);
  for (const one of digits(from)) {
    if (numbers.has(one) || low.includes(one)) continue;
    const month = Number(one);
    if (months.has(one) && month >= 1 && month <= 12 && low.includes(MONTHS[month - 1])) continue;
    if (COUNTS[one]?.test(to)) continue;
    // 14:00 as 2:00 or 2 pm, 02:00 as 2 am
    const [, hour, minute] = /^(\d{1,2}):(\d{2})$/.exec(one) ?? [];
    const said = hour === undefined ? [] : [Number(hour), Number(hour) % 12 || 12].flatMap((h) => [`${h}:${minute}`, ...(minute === "00" ? [String(h)] : [])]);
    if (said.some((form) => numbers.has(form))) continue;
    return false;
  }
  return true;
}

/** A translation as it's kept: tidied, or null when it can't be shown in the text's place (empty, the wrong language, far too long, a fact lost). */
export function tidySaid(text: string, said: unknown): string | null {
  if (typeof said !== "string") return null;
  const one = text.includes("\n") ? said.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : said.replace(/\s+/g, " ").trim();
  if (!one || one.length > Math.max(120, text.length * 9)) return null;
  const chinese = (one.match(/\p{Script=Han}/gu) ?? []).length;
  const letters = (one.match(/[A-Za-z]/g) ?? []).length;
  if (langOf(text) === "zh" ? chinese * 2 > letters : chinese === 0) return null;
  return keepsFacts(text, one) ? one : null;
}

// ---------- asked for a few at a time ----------

/** The most texts, and the most characters, one question asks about: more, and its answer takes too long to come. */
export const ASK_TEXTS = 40;
export const ASK_CHARS = 1200;

/** What's still to be said, in questions of a size that can be answered in time, each in one language; the shortest texts (names) first, so a page reads right soonest. */
export function questionsOf(texts: readonly ShopText[]): { to: "zh" | "en"; texts: ShopText[] }[] {
  const out: { to: "zh" | "en"; texts: ShopText[] }[] = [];
  for (const to of ["en", "zh"] as const) {
    let at: ShopText[] = [];
    let chars = 0;
    const theirs = texts.filter((one) => wantedIn(one) === to).sort((a, b) => Math.ceil(a.text.length / 30) - Math.ceil(b.text.length / 30));
    // (an English text's characters are quicker to answer for: about three to a Chinese one)
    const sizeOf = (text: string) => (to === "en" ? text.length : Math.ceil(text.length / 3));
    for (const one of theirs) {
      const size = sizeOf(one.text);
      if (at.length && (at.length >= ASK_TEXTS || chars + size > ASK_CHARS)) {
        out.push({ to, texts: at });
        at = [];
        chars = 0;
      }
      at.push(one);
      chars += size;
    }
    if (at.length) out.push({ to, texts: at });
  }
  return out;
}

// ---------- on a page ----------

/**
 * What a merchant wrote, in a reader's language, from the translations at hand (by text): as it is where it's in
 * their language already, or none has come. Names said together ("奶油蛋糕 · 六寸") are each said, or as many of
 * them at once as are one text (hours written "周六 · 两点以后").
 */
export function inLang(text: string, lang: "zh" | "en", saying: ReadonlyMap<string, string>): string {
  const other = (one: string): string | undefined => {
    const is = saying.get(one);
    return is !== undefined && langOf(one) !== lang ? is : undefined;
  };
  const whole = other(text);
  if (whole !== undefined || !text.includes(BETWEEN)) return whole ?? text;
  const parts = text.split(BETWEEN);
  const out: string[] = [];
  for (let at = 0; at < parts.length; ) {
    let end = parts.length;
    let is: string | undefined;
    while (end > at && (is = other(parts.slice(at, end).join(BETWEEN))) === undefined) end--;
    out.push(is ?? parts[at]);
    at = is === undefined ? at + 1 : end;
  }
  return out.join(BETWEEN);
}

/** What stands around a name in a line of the site's own: 开团了：…, "Opens at 18:00: …", … and 2 more, …（原价 $12）. */
const SEAMS = /(：|: |（|）| \(|\)|，|, | and \d+ more| 等 \d+ )/;

/**
 * A line the site made for somebody, with a merchant's names in it (a notification, T103), said in their language: the
 * names are looked for, as nothing marks them there; the longest that's known counts, and one that isn't stays as it's
 * written. `get`: the translation of a text at hand. With one that only notes what it's asked for, what to look up.
 */
export function lineIn(line: string, lang: "zh" | "en", get: (text: string) => string | undefined): string {
  const other = (text: string): string | undefined => {
    const its = langOf(text);
    return its === null || its === lang ? undefined : get(text);
  };
  /** A name by itself, some in a list, or a good and its option with a space between. */
  const named = (text: string): string => {
    const whole = other(text);
    if (whole !== undefined) return whole;
    if (text.includes(LISTED)) return text.split(LISTED).map(named).join(LISTED);
    for (let at = text.indexOf(" "); at > 0; at = text.indexOf(" ", at + 1)) {
      const [first, rest] = [other(text.slice(0, at)), other(text.slice(at + 1))];
      if (first !== undefined || rest !== undefined) return `${first ?? text.slice(0, at)} ${rest ?? text.slice(at + 1)}`;
    }
    return text;
  };
  const whole = other(line);
  if (whole !== undefined) return whole;
  // (what's said before a colon is the site's: the rest may be a title with a dot of its own in it)
  const [, before, rest] = /^((?:(?! · ).){1,40}?(?:：|: ))(.+)$/s.exec(line) ?? [];
  if (rest !== undefined) return before + lineIn(rest, lang, get);
  const parts = line.split(BETWEEN);
  const out: string[] = [];
  for (let at = 0; at < parts.length; ) {
    let end = parts.length;
    let is: string | undefined;
    while (end > at && (is = other(parts.slice(at, end).join(BETWEEN))) === undefined) end--;
    out.push(is ?? parts[at].split(SEAMS).map((one, n) => (n % 2 ? one : named(one))).join(""));
    at = is === undefined ? at + 1 : end;
  }
  return out.join(BETWEEN);
}

/** The language a page is asked for in, as its browser says it, or the app making a card of its link (T103); null: neither says. */
export function askedLang(header: string | null): "zh" | "en" | null {
  const said = (header ?? "")
    .split(",")
    .map((one) => /^\s*([a-z]{1,8})(?:-[a-z0-9-]+)?\s*(?:;\s*q=([\d.]+))?\s*$/i.exec(one))
    .flatMap((one) => (one && Number(one[2] ?? 1) > 0 ? [{ tag: one[1].toLowerCase(), q: Number(one[2] ?? 1) }] : []))
    .sort((a, b) => b.q - a.q);
  if (!said.length) return null;
  return said.find(({ tag }) => tag === "zh" || tag === "en")?.tag === "zh" ? "zh" : "en";
}

/** The texts on an answer that may have a translation: every string in it but the ones that can't be words (an id, a color, a picture), and the parts of names said together. */
export function textsIn(answer: unknown, most = 2000): string[] {
  const found = new Set<string>();
  const add = (text: string) => {
    if (text.length > WORD_MAX || found.size >= most || !/\p{L}/u.test(text)) return;
    // (ids, codes and unit names: no space, no Chinese, and short or with digits in them)
    if (!HAN.test(text) && (/^[a-z]{1,8}$/.test(text) || /^(?=.*\d)[A-Za-z0-9_-]+$/.test(text))) return;
    found.add(text);
    if (text.includes(BETWEEN)) for (const part of text.split(BETWEEN)) if (part) add(part);
    // (what an order held, on its review: src/engine/review.ts reviewGoods)
    if (text.length <= 200 && text.includes(LISTED)) for (const part of text.replace(/…$/, "").split(LISTED)) if (part) add(part);
  };
  const walk = (value: unknown): void => {
    if (typeof value === "string") add(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") for (const one of Object.values(value)) walk(one);
  };
  walk(answer);
  return [...found];
}
