/**
 * 记价本's own sums: the lowest price seen for a thing, what comes of seeing another one, and the names people are
 * offered so that they needn't type. No browser in here (tests/price-book.test.ts); how a book is read and put
 * together with another is in shared/priceBook.ts.
 */
import { convert, type Rates } from "../money";
import { BOTH, clean, MOST_SEEN, nameKey, onShelf, type Item, type Seen } from "../../shared/priceBook";
import { sizeOf, type Kind, type Pack } from "../units";
import { filledIn, tagUnit } from "./compare";
import type { Lang } from "./words";

const kindOf = (s: Seen): Kind => tagUnit(s.unit).kind;
/** A seen price per kilogram, litre or item in its own currency, or in `cur` where there is a rate; null when there is none. */
export function perOf(s: Seen, cur = s.cur, rates: Rates | null = null): number | null {
  const per = Number(s.price) / (sizeOf(s.qty) * tagUnit(s.unit).size);
  return s.cur === cur ? per : rates ? convert(rates, per, s.cur as never, cur as never) : null;
}

/**
 * The lowest price seen for a thing: among those in the kind of unit (weight, volume, how many) it was last seen in,
 * in the currency it was last seen in unless the rates say what another is worth. The latest of two the same.
 */
export function lowest(item: Pick<Item, "seen">, rates: Rates | null = null, but?: number): Seen | null {
  const list = item.seen.filter((s) => s.at !== but);
  const last = list[list.length - 1];
  if (!last) return null;
  let best = last;
  let low = perOf(last)!;
  for (const s of [...list].reverse()) {
    const v = kindOf(s) === kindOf(last) ? perOf(s, last.cur, rates) : null;
    if (v !== null && v < low * (1 - 1e-9)) [best, low] = [s, v];
  }
  return best;
}

/** A remembered price as a thing on the shelf; `memo` says when it was, so nobody types over it. */
export const asMemo = (s: Seen): Pack => ({ price: s.price, qty: s.qty, unit: s.unit, cur: s.cur, memo: s.at, ...(s.where ? { where: s.where } : {}) });
/** What is on a tag, as a price seen. */
export const asSeen = (p: Pack, at: number, cur: string): Seen | null => (filledIn(p) && sizeOf(p.qty) > 0 ? { at, price: p.price, qty: p.qty, unit: p.unit, cur: p.cur ?? cur } : null);

/** No more prices than are kept, the lowest always among them. */
function kept(seen: Seen[], rates: Rates | null): Seen[] {
  const list = [...seen].sort((a, b) => a.at - b.at);
  if (list.length <= MOST_SEEN) return list;
  const low = lowest({ seen: list }, rates)!;
  const rest = list.filter((s) => s !== low).slice(-(MOST_SEEN - 1));
  return [low, ...rest].sort((a, b) => a.at - b.at);
}

const change = (book: Item[], id: string, now: number, how: (i: Item) => Item) => book.map((i) => (i.id === id ? { ...how(i), t: Math.max(now, i.t + 1) } : i));

/** The thing by this name, if it is in the book. */
export const byName = (book: Item[], name: string) => onShelf(book).find((i) => nameKey(i.name) === nameKey(name));

/** An id for a new thing. */
export const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join("");

/** A price written down: at the same `at` it takes the place of the one before (a number put right), and a new name starts a new thing, `id` its own. */
export function see(book: Item[], who: { id: string; name: string }, seen: Seen, now: number, rates: Rates | null = null): { book: Item[]; id: string } {
  const was = onShelf(book).find((i) => i.id === who.id) ?? byName(book, who.name);
  if (!was) {
    // (taken out a moment ago and written down again: the same thing, back)
    const gone = book.find((i) => i.id === who.id);
    const t = gone ? Math.max(now, gone.t + 1) : now;
    return { book: [...book.filter((i) => i !== gone), { id: who.id, name: clean(who.name), made: gone?.made ?? now, t, seen: [seen] }], id: who.id };
  }
  return {
    id: was.id,
    book: change(book, was.id, now, (i) => {
      const before = i.seen.find((s) => s.at === seen.at);
      return { ...i, seen: kept([...i.seen.filter((s) => s.at !== seen.at), { ...seen, ...(before?.where && !seen.where ? { where: before.where } : {}) }], rates) };
    }),
  };
}

/** Taken out of the book: it stays as gone, so another phone takes it out too. */
export const takeOut = (book: Item[], id: string, now: number) => change(book, id, now, (i) => ({ id: i.id, name: "", made: i.made, t: i.t, seen: [], gone: true }));
/** And back again, as it was. */
export const putBack = (book: Item[], item: Item, now: number) => [...book.filter((i) => i.id !== item.id), { ...item, t: Math.max(now, ...book.filter((i) => i.id === item.id).map((i) => i.t + 1)) }].sort((a, b) => a.made - b.made);
/** One price crossed out; the last one takes the thing with it. */
export const unsee = (book: Item[], id: string, at: number, now: number) => {
  const item = book.find((i) => i.id === id);
  if (!item || item.gone) return book;
  return item.seen.some((s) => s.at !== at) ? change(book, id, now, (i) => ({ ...i, seen: i.seen.filter((s) => s.at !== at) })) : takeOut(book, id, now);
};
/** In which shop it was, or in none that was told. */
export const seenIn = (book: Item[], id: string, at: number, where: string, now: number) =>
  change(book, id, now, (i) => ({ ...i, seen: i.seen.map((s) => (s.at === at ? { at: s.at, price: s.price, qty: s.qty, unit: s.unit, cur: s.cur, ...(clean(where) ? { where: clean(where) } : {}) } : s)) }));
/** A thing by another name. One that another thing has already isn't taken. */
export function rename(book: Item[], id: string, name: string, now: number): Item[] {
  const to = clean(name);
  const other = to && byName(book, to);
  return !to || (other && other.id !== id) ? book : change(book, id, now, (i) => ({ ...i, name: to }));
}

/** The jars' colors, in the order they stand on the shelf. */
export const GELS = ["--gel-coral", "--gel-aqua", "--gel-violet", "--gel-lime", "--gel-rose", "--gel-blue"] as const;
export type Gel = (typeof GELS)[number];
/** What goes into a cart most weeks (BOTH), with the unit its tag is usually in, so that neither has to be typed, and a jar's color for it. */
const GOODS: Record<(typeof BOTH)[number][0], { unit: string; gel: Gel }> = {
  鸡蛋: { unit: "each", gel: "--gel-coral" },
  牛奶: { unit: "l", gel: "--gel-blue" },
  大米: { unit: "lb", gel: "--gel-lime" },
  猪肉: { unit: "lb", gel: "--gel-rose" },
  食用油: { unit: "l", gel: "--gel-lime" },
  卫生纸: { unit: "each", gel: "--gel-aqua" },
  牛肉: { unit: "lb", gel: "--gel-coral" },
  鸡肉: { unit: "lb", gel: "--gel-violet" },
  三文鱼: { unit: "lb", gel: "--gel-coral" },
  虾: { unit: "lb", gel: "--gel-rose" },
  苹果: { unit: "lb", gel: "--gel-rose" },
  香蕉: { unit: "lb", gel: "--gel-lime" },
  面包: { unit: "g", gel: "--gel-coral" },
  面粉: { unit: "kg", gel: "--gel-aqua" },
  酱油: { unit: "ml", gel: "--gel-violet" },
  咖啡: { unit: "g", gel: "--gel-coral" },
  酸奶: { unit: "g", gel: "--gel-violet" },
  洗衣液: { unit: "l", gel: "--gel-aqua" },
};
export const COMMON = BOTH.map(([zh, en]) => ({ zh: zh as string, en: en as string, ...GOODS[zh] }));
const common = (name: string) => COMMON.find((c) => c.zh === nameKey(name));
/** A name as the page's language has it. One of somebody's own stays as they wrote it. */
export const called = (name: string, lang: Lang) => common(name)?.[lang] ?? name;
/** The unit to start with for a name: the common thing's own, or grams. */
export const usualUnit = (name: string) => common(name)?.unit;
/** The color of its jar, always the same one for a name. */
export const gelOf = (name: string): Gel => common(name)?.gel ?? GELS[[...nameKey(name)].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7) % GELS.length];
/** The common things that aren't in the book yet. */
export const unmet = (book: Item[]) => COMMON.filter((c) => !byName(book, c.zh));

/** A shop picked this recently is still the one someone is in. */
const TRIP = 2 * 3_600_000;
/** The shop someone is in, when they said so a little while ago. */
export function shopNow(book: Item[], now: number): string | undefined {
  const last = onShelf(book)
    .flatMap((i) => i.seen)
    .reduce<Seen | null>((a, s) => (!a || s.at > a.at ? s : a), null);
  return last && now - last.at < TRIP ? last.where : undefined;
}

/** Shops around Vancouver, as people say them; `en` where that is another name. */
const SHOPS: { zh: string; en?: string }[] = [{ zh: "Costco" }, { zh: "大统华", en: "T&T" }, { zh: "Superstore" }, { zh: "Walmart" }, { zh: "Save-On" }, { zh: "No Frills" }, { zh: "丰泰", en: "Foody Mart" }, { zh: "H Mart" }, { zh: "Safeway" }];
const inLang = (s: (typeof SHOPS)[number], lang: Lang) => (lang === "en" ? (s.en ?? s.zh) : s.zh);
/** A shop by the name it goes by in the page's language. */
export function shopCalled(where: string, lang: Lang): string {
  const s = SHOPS.find((s) => [s.zh, s.en ?? s.zh].some((n) => nameKey(n) === nameKey(where)));
  return s ? inLang(s, lang) : where;
}
/** The shops to pick from: the ones in the book first, the last one seen at the front, then the usual ones. */
export function shops(lang: Lang, book: Item[]): string[] {
  const mine = onShelf(book)
    .flatMap((i) => i.seen)
    .filter((s) => s.where)
    .sort((a, b) => b.at - a.at)
    .map((s) => shopCalled(s.where!, lang));
  return [...new Set([...mine, ...SHOPS.map((s) => inLang(s, lang))])].slice(0, 12);
}

/** The book as it is read on the page: its things and its shops by their names in this language. */
export const inWords = (book: Item[], lang: Lang): Item[] =>
  book.map((i) => ({ ...i, name: called(i.name, lang), seen: i.seen.map((s) => (s.where ? { ...s, where: shopCalled(s.where, lang) } : s)) }));
