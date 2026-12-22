/**
 * 记价本 · Price book (/tools/price, Dec 22): what the things someone buys cost when they saw them, so that a
 * "sale" can be told from one. It is kept on the phone, and on the account of whoever is signed in
 * (GET and PUT /api/me/prices): Safari clears a phone's own store after a week without a visit. The page and
 * the rooms server share these rules, and the server keeps nothing it can't read here (tests/price-book.test.ts).
 */
import { TAG_CURRENCIES } from "./priceTag";

/** A price seen: what the tag said, when, and in which shop if that was told. A size is written as the tool types it ("12×355"). */
export type Seen = { at: number; price: string; qty: string; unit: string; cur: string; where?: string };
/**
 * A thing by its name and the prices seen for it, the oldest first. `made`: when it went into the book, which is
 * its place on the shelf. `t`: when anything about it last changed. `gone`: taken out, remembered for a while so
 * that the other phone hears of it.
 */
export type Item = { id: string; name: string; made: number; t: number; seen: Seen[]; gone?: true };

/** Every unit a size can be in (tools/price/compare.ts TAG_UNITS). */
export const BOOK_UNITS = ["g", "kg", "lb", "oz", "jin", "ml", "l", "floz", "gal", "impgal", "each", "dozen"] as const;
export const MOST_ITEMS = 60;
export const MOST_SEEN = 10;
export const NAME_LENGTH = 20;
/** The longest a book can be as it is sent and stored. */
export const BOOK_BYTES = 90_000;
const DAY = 86_400_000;
const GONE_FOR = 120 * DAY;

/** Words someone typed, as they are kept: one line, no control characters, no longer than fits a label. */
export const clean = (x: unknown, most = NAME_LENGTH) =>
  typeof x === "string"
    ? [...x.normalize("NFC").replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, most).join("").trim()
    : "";
/** What most people buy has a name in both languages, and is one thing by either: a family can keep one book. */
export const BOTH = [
  ["鸡蛋", "Eggs"],
  ["牛奶", "Milk"],
  ["大米", "Rice"],
  ["猪肉", "Pork"],
  ["食用油", "Cooking oil"],
  ["卫生纸", "Toilet paper"],
  ["牛肉", "Beef"],
  ["鸡肉", "Chicken"],
  ["三文鱼", "Salmon"],
  ["虾", "Shrimp"],
  ["苹果", "Apples"],
  ["香蕉", "Bananas"],
  ["面包", "Bread"],
  ["面粉", "Flour"],
  ["酱油", "Soy sauce"],
  ["咖啡", "Coffee"],
  ["酸奶", "Yogurt"],
  ["洗衣液", "Detergent"],
] as const;
const letters = (name: string) => name.toLowerCase().replace(/\s/g, "");
const chinese = new Map<string, string>(BOTH.map(([zh, en]) => [letters(en), zh]));
/** Two names are the same thing when only their letters' case or their spaces differ, or one is the other in English. */
export const nameKey = (name: string) => chinese.get(letters(name)) ?? letters(name);

const PRICE = /^\d{1,8}(\.\d{1,3})?$/;
const SIZE = /^\d{1,7}(\.\d{1,3})?(×\d{1,7}(\.\d{1,3})?)?$/;
const time = (x: unknown, now: number) => typeof x === "number" && Number.isFinite(x) && x > 0 && x < now + DAY;

function readSeen(x: unknown, now: number): Seen | null {
  const o = (x ?? {}) as Partial<Record<keyof Seen, unknown>>;
  if (!time(o.at, now) || typeof o.price !== "string" || !PRICE.test(o.price)) return null;
  if (typeof o.qty !== "string" || !SIZE.test(o.qty) || o.qty.split("×").some((n) => !Number(n))) return null;
  const unit = BOOK_UNITS.find((u) => u === o.unit);
  const cur = TAG_CURRENCIES.find((c) => c === o.cur);
  if (!unit || !cur) return null;
  const where = clean(o.where);
  return { at: Math.floor(o.at as number), price: o.price, qty: o.qty, unit, cur, ...(where ? { where } : {}) };
}

/** A book that came from somewhere (the phone's store, the network), with everything in it that makes sense. */
export function readBook(x: unknown, now = Date.now()): Item[] {
  if (!Array.isArray(x)) return [];
  const out = new Map<string, Item>();
  for (const raw of x.slice(0, MOST_ITEMS * 3)) {
    const o = (raw ?? {}) as Partial<Record<keyof Item, unknown>>;
    if (typeof o.id !== "string" || !/^[a-z0-9]{4,24}$/.test(o.id) || out.has(o.id) || !time(o.t, now) || !time(o.made, now)) continue;
    const [id, t, made] = [o.id, Math.floor(o.t as number), Math.floor(o.made as number)];
    if (o.gone === true) {
      if (now - t < GONE_FOR) out.set(id, { id, name: "", made, t, seen: [], gone: true });
      continue;
    }
    const name = clean(o.name);
    const at = new Set<number>();
    const seen = (Array.isArray(o.seen) ? o.seen : [])
      .flatMap((s) => readSeen(s, now) ?? [])
      .filter((s) => !at.has(s.at) && at.add(s.at))
      .sort((a, b) => a.at - b.at)
      .slice(-MOST_SEEN);
    if (name && seen.length) out.set(id, { id, name, made, t, seen });
  }
  return shelved([...out.values()]);
}

/** In the order they went in, no more than fit: the ones left alone longest make room, and what is gone goes first. */
function shelved(items: Item[]): Item[] {
  const newest = (list: Item[]) => [...list].sort((a, b) => b.t - a.t).slice(0, MOST_ITEMS);
  return [...newest(items.filter((i) => !i.gone)), ...newest(items.filter((i) => i.gone))].sort((a, b) => a.made - b.made || (a.id < b.id ? -1 : 1));
}

/**
 * Two phones' books, or a phone's and the account's, as one: of the same thing the one changed last, and two things
 * by the same name are one, with the prices of both. Whichever way round they come, and however often, it comes out
 * the same.
 */
export function mergeBooks(a: Item[], b: Item[]): Item[] {
  const all = new Map<string, Item>();
  for (const i of [...a, ...b]) {
    const was = all.get(i.id);
    // (changed at the very same moment: the one with more in it, then the one that reads first)
    if (!was || i.t > was.t || (i.t === was.t && JSON.stringify([i.seen.length, i]) > JSON.stringify([was.seen.length, was]))) all.set(i.id, i);
  }
  const named = new Map<string, Item[]>();
  for (const i of all.values()) if (!i.gone) named.set(nameKey(i.name), [...(named.get(nameKey(i.name)) ?? []), i]);
  for (const same of named.values()) {
    if (same.length < 2) continue;
    const [first, ...rest] = same.sort((x, y) => x.made - y.made || (x.id < y.id ? -1 : 1));
    const t = Math.max(...same.map((i) => i.t));
    const seen = [...new Map(same.flatMap((i) => i.seen).map((s) => [s.at, s])).values()].sort((x, y) => x.at - y.at).slice(-MOST_SEEN);
    all.set(first.id, { ...first, t, seen });
    for (const r of rest) all.set(r.id, { id: r.id, name: "", made: r.made, t, seen: [], gone: true });
  }
  return shelved([...all.values()]);
}

/** The things in it, without what was taken out. */
export const onShelf = (book: Item[]) => book.filter((i) => !i.gone);
