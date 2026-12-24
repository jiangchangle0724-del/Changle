/** Units of weight and volume for the unit-price tool, the linked fields' arithmetic, and which pack is the better buy. */

/** `tiny`: grams and millilitres are picked for a pack's size ($5.99 per 750 mL), never shown as a box of their own. */
export type Unit = { id: string; zh: string; en: string; size: number; tiny?: true };

/** sizes in kilograms */
export const MASS: Unit[] = [
  { id: "g", zh: "克", en: "g", size: 0.001, tiny: true },
  { id: "kg", zh: "公斤", en: "kg", size: 1 },
  { id: "lb", zh: "磅", en: "lb", size: 0.45359237 },
  { id: "jin", zh: "斤", en: "jīn 斤", size: 0.5 },
  { id: "oz", zh: "盎司", en: "oz", size: 0.028349523125 },
  { id: "100g", zh: "100 克", en: "100 g", size: 0.1 },
];
/** sizes in litres */
export const VOLUME: Unit[] = [
  { id: "ml", zh: "毫升", en: "mL", size: 0.001, tiny: true },
  { id: "l", zh: "升", en: "L", size: 1 },
  { id: "gal", zh: "美制加仑", en: "US gal", size: 3.785411784 },
  { id: "impgal", zh: "英制加仑", en: "UK gal", size: 4.54609 },
  { id: "floz", zh: "液量盎司", en: "fl oz", size: 0.0295735295625 },
  { id: "100ml", zh: "100 毫升", en: "100 mL", size: 0.1 },
];

/** sizes in items: eggs, rolls, cans, pods */
export const COUNT: Unit[] = [
  { id: "each", zh: "个", en: "item", size: 1 },
  { id: "dozen", zh: "打", en: "dozen", size: 12 },
  { id: "10", zh: "10 个", en: "10 items", size: 10 },
  { id: "100", zh: "100 个", en: "100 items", size: 100 },
];

/** What a pack's size is printed in: grams and millilitres first, then the units above. */
export const PACK_MASS: Unit[] = MASS.filter((u) => u.id !== "100g");
export const PACK_VOLUME: Unit[] = VOLUME.filter((u) => u.id !== "100ml");
export const PACK_COUNT: Unit[] = [
  { id: "each", zh: "个", en: "items", size: 1 },
  { id: "dozen", zh: "打", en: "dozen", size: 12 },
];

/** Weight, volume, or how many: things sold by the item (eggs, toilet rolls) since 2026-11-26. */
export type Kind = "mass" | "volume" | "count";
export const isKind = (s: unknown): s is Kind => s === "mass" || s === "volume" || s === "count";
export const UNITS: Record<Kind, Unit[]> = { mass: MASS, volume: VOLUME, count: COUNT };
export const PACK_UNITS: Record<Kind, Unit[]> = { mass: PACK_MASS, volume: PACK_VOLUME, count: PACK_COUNT };
/** What packs are compared per: a kilogram, a litre, an item. */
export const BASE: Record<Kind, { zh: string; en: string }> = { mass: { zh: "公斤", en: "kg" }, volume: { zh: "升", en: "L" }, count: { zh: "个", en: "item" } };

/** Price per kilogram, litre or item, from a price typed for `amount` of a unit (0 while nothing is typed). */
export function perBaseOf(text: string, unit: Unit, amount = 1) {
  const n = Number(text || "0");
  return Number.isFinite(n) && n > 0 ? n / (unit.size * (amount > 0 ? amount : 1)) : 0;
}

/** How much of the unit the big field's price buys: what's typed after 每, or 1. */
export const amountOf = (text: string | undefined) => (Number(text) > 0 ? Number(text) : 1);

/**
 * How many decimals a unit price is written with: the currency's own (2, or 0 for yen and won),
 * and more below a tenth of a dollar (ten yen), so 1.75 a gallon reads $0.0137 per fl oz rather
 * than $0.01: three significant digits, at most 6 decimals.
 */
export function figureDigits(v: number, decimals: number) {
  if (!(v > 0) || !Number.isFinite(v) || v >= 10 ** (1 - decimals)) return decimals;
  return Math.min(6, Math.max(decimals, Math.ceil(-Math.log10(v)) + 2));
}

/** A unit price as a field holds it once tapped: no thousands separators, trailing zeros trimmed down to the currency's own decimals. */
export function plainFigure(v: number, decimals: number) {
  if (!Number.isFinite(v)) return "";
  const s = Math.max(0, v).toFixed(figureDigits(v, decimals));
  const i = s.indexOf(".");
  if (i < 0) return s;
  let end = s.length;
  while (end > i + 1 + decimals && s[end - 1] === "0") end--;
  return s.slice(0, end === i + 1 ? i : end);
}

/**
 * A pack on the shelf: its price, its size in one of the units (a multipack as it's printed: "12×355"),
 * and its own currency when that isn't the first one's. `count` is from before 2026-12-22, when how many
 * came in a multipack had a field of its own: still read, never written. `memo`: it isn't in front of anyone, it
 * is a price out of the price book, seen at this time and in this shop, so nobody types over it.
 */
export type Pack = { price: string; qty: string; unit: string; count?: string; cur?: string; memo?: number; where?: string };

/** A size as typed, as one number: "750" is 750, "12×355" is 4260, and 0 while it isn't a size yet ("", "12×", "0"). */
export function sizeOf(text: string) {
  const parts = text.split("×");
  if (parts.length > 2 || parts.some((x) => !x || x === ".")) return 0;
  const n = parts.reduce((a, x) => a * Number(x), 1);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** The most packs the comparison takes: the shelf's sizes, plus a deal or two. */
export const MAX_PACKS = 6;

/** Price per kilogram or litre of a pack, or null while its price or size is missing. */
export function perBase(p: Pack, units: Unit[]) {
  const unit = units.find((u) => u.id === p.unit) ?? units[0];
  const price = Number(p.price);
  const qty = sizeOf(p.qty);
  const count = p.count ? Number(p.count) : 1;
  if (!p.price || p.price === "." || !Number.isFinite(price) || !qty || !Number.isFinite(count) || count <= 0) return null;
  return price / (qty * count * unit.size);
}

export type Ranking = {
  /** each pack's price per kilogram or litre, null while it isn't filled in */
  per: (number | null)[];
  /** null until two packs are filled in */
  verdict: {
    /** the cheapest, more than one when they're within half a percent of each other; every filled pack when all are */
    best: number[];
    /** the cheapest of the rest, what the saving is named against (as PriceGrab does); null when all cost the same */
    next: number | null;
    /** how much less the best costs than `next`, as a share of next's price, rounded down */
    pct: number;
    /** and per kilogram or litre */
    save: number;
  } | null;
};

/** Which packs are the better buy, per kilogram or litre. Packs not filled in are left out. */
export const rankPacks = (packs: Pack[], units: Unit[]): Ranking => rankPer(packs.map((p) => perBase(p, units)));

/** The same from prices per kilogram, litre or item worked out already; within half a percent counts as the same price. */
export function rankPer(per: (number | null)[]): Ranking {
  const filled = per.flatMap((v, i) => (v === null ? [] : [i]));
  if (filled.length < 2) return { per, verdict: null };
  const low = Math.min(...filled.map((i) => per[i]!));
  const same = (v: number) => v <= 0 || (v - low) / v < 0.005;
  const best = filled.filter((i) => same(per[i]!));
  const rest = filled.filter((i) => !best.includes(i));
  if (!rest.length) return { per, verdict: { best, next: null, pct: 0, save: 0 } };
  const next = rest.reduce((a, b) => (per[b]! < per[a]! ? b : a));
  const high = per[next]!;
  // rounded down, so "20% less" is never more than the truth (and 99.9% never reads as 100%)
  return { per, verdict: { best, next, pct: Math.floor(((high - low) / high) * 100 + 1e-9), save: high - low } };
}

/** A comparison kept on the phone after 清空: when, weight, volume or count, the currency, the packs. */
export type Past = { at: number; kind: Kind; cur: string; packs: Pack[] };
/** The most comparisons kept: the last few aisles, as Better Deal keeps five. */
export const MAX_PAST = 5;

/** The packs worth keeping: those with a price or a size. */
export const keptPacks = (packs: Pack[]) => packs.filter((p) => p.price || p.qty);

/** The list with a comparison on top, newest first: the same packs aren't kept twice, five at most. */
export function remember(list: Past[], entry: Past): Past[] {
  const key = (e: Past) => e.kind + JSON.stringify(e.packs.map((p) => [p.price, p.qty, p.unit, p.count || ""]));
  return [entry, ...list.filter((e) => key(e) !== key(entry))].slice(0, MAX_PAST);
}

/** What a phone kept, cleaned: only well-formed entries, newest first, five at most. */
export function readPast(raw: unknown): Past[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e): e is Past => !!e && typeof e === "object" && typeof (e as Past).at === "number" && isKind((e as Past).kind) && typeof (e as Past).cur === "string" && Array.isArray((e as Past).packs))
    .map((e) => ({ ...e, packs: e.packs.filter((p) => p && typeof p.price === "string" && typeof p.qty === "string" && typeof p.unit === "string").slice(0, MAX_PACKS) }))
    .filter((e) => e.packs.length >= 2)
    .sort((a, b) => b.at - a.at)
    .slice(0, MAX_PAST);
}
