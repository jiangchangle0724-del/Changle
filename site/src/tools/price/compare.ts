/**
 * The shelf's arithmetic: which of the things on it is the better buy, by how much, and how much of each
 * the same money buys (what fills the jars). No browser and no words in here (tests/price.test.ts).
 */
import { convert, CURRENCY_BY_CODE, isCode, type Code, type Rates } from "../money";
import { COUNT, MASS, PACK_COUNT, PACK_MASS, PACK_VOLUME, rankPer, sizeOf, VOLUME, type Kind, type Pack, type Unit } from "../units";

/** Every unit a price tag's size can be in, the most printed ones first; its kind comes with it, so nobody is asked for it. */
export const TAG_UNITS: (Unit & { kind: Kind })[] = (["g", "ml", "lb", "kg", "l", "jin", "each", "oz", "floz", "dozen", "gal", "impgal"] as const).map((id) => {
  for (const [kind, list] of [["mass", PACK_MASS], ["volume", PACK_VOLUME], ["count", PACK_COUNT]] as const) {
    const u = list.find((x) => x.id === id);
    if (u) return { ...u, kind };
  }
  throw new Error(id);
});
const BY_ID = new Map(TAG_UNITS.map((u) => [u.id, u]));
export const tagUnit = (id: string) => BY_ID.get(id) ?? TAG_UNITS[0];

/** How a price per unit can be shown: "auto" is what the tags have in common (all in pounds: per pound), or a Canadian shelf's 100 g and 100 mL. */
export const BASES: Record<Kind, Unit[]> = {
  mass: ["100g", "lb", "jin", "kg"].map((id) => MASS.find((u) => u.id === id)!),
  volume: ["100ml", "l", "floz", "gal"].map((id) => VOLUME.find((u) => u.id === id)!),
  count: ["each", "dozen"].map((id) => COUNT.find((u) => u.id === id)!),
};

/** How full the best jar is: room left above it for whoever jumps in. */
export const FULL = 0.77;

export type Verdict =
  /** nothing filled in; one thing filled in */
  | "none"
  | "one"
  /** one by weight and another by volume; two currencies and no rates to turn one into the other */
  | "kinds"
  | "rates"
  /** the same price, within half a percent; one of them is cheaper */
  | "same"
  | "win";

export type Look = {
  verdict: Verdict;
  /** the currency everything is worked out in: the first thing's */
  cur: Code;
  /** each thing's price per kilogram, litre or item in `cur`; null while it isn't filled in */
  per: (number | null)[];
  /** how much there is in each: kilograms, litres or items; 0 while it isn't filled in */
  total: number[];
  kinds: Kind[];
  /** the kind they are compared as (the first one filled in) */
  kind: Kind;
  /** the cheapest (more than one when they cost the same), the next cheapest, and how much less in whole percent, rounded down */
  best: number[];
  next: number | null;
  pct: number;
  /** the money saved by buying the best one rather than as much of the next cheapest */
  save: number;
  /** a bigger, dearer pack that is cheaper by weight has to be used up: how much of it, in percent, before it beats the smaller one */
  useUp: number | null;
  /** the best one is also the smaller one: worth saying, since most people take the big one */
  small: boolean;
};

export const filledIn = (p: Pack) => p.price !== "" && p.price !== "." && Number.isFinite(Number(p.price)) && sizeOf(p.qty) > 0;

export function judge(packs: Pack[], rates: Rates | null): Look {
  const full = packs.map(filledIn);
  const first = packs.find((_, i) => full[i]) ?? packs[0];
  const cur: Code = first && isCode(first.cur) ? first.cur : "CAD";
  const kinds = packs.map((p) => tagUnit(p.unit).kind);
  const total = packs.map((p, i) => (full[i] ? sizeOf(p.qty) * (p.count ? Number(p.count) || 1 : 1) * tagUnit(p.unit).size : 0));
  const price = packs.map((p, i) => {
    if (!full[i]) return null;
    const c = isCode(p.cur) ? p.cur : cur;
    return c === cur ? Number(p.price) : rates ? convert(rates, Number(p.price), c, cur) : NaN;
  });
  const per = price.map((v, i) => (v === null || Number.isNaN(v) ? null : v / total[i]));
  const some = full.flatMap((f, i) => (f ? [i] : []));
  const kind = some.length ? kinds[some[0]] : "mass";
  const none = { cur, per, total, kinds, kind, best: [], next: null, pct: 0, save: 0, useUp: null, small: false };
  if (some.length < 2) return { ...none, verdict: some.length ? "one" : "none" };
  if (some.some((i) => kinds[i] !== kind)) return { ...none, verdict: "kinds" };
  if (some.some((i) => per[i] === null)) return { ...none, verdict: "rates" };
  const { best, next, pct, save } = rankPer(per).verdict!;
  if (next === null) return { ...none, verdict: "same", best };
  const [b] = best;
  const bigger = total[b] > total[next] * 1.02;
  return {
    ...none,
    verdict: "win",
    best,
    next,
    pct,
    save: save * total[b],
    useUp: bigger && price[b]! > price[next]! * 1.02 ? Math.min(99, Math.ceil((per[b]! / per[next]!) * 100 - 1e-9)) : null,
    small: total[b] < total[next] * 0.98,
  };
}

/** How full each jar is: as much as the same money buys, next to the best one. */
export function level(look: Look, i: number): number {
  const v = look.per[i];
  if (v === null || look.verdict === "kinds" || look.verdict === "rates") return v === null ? 0 : FULL * 0.7;
  if (look.verdict === "one") return FULL * 0.85;
  const low = Math.min(...look.per.filter((x): x is number => x !== null));
  // given away: a full jar, and nearly nothing in the others
  const share = v <= 0 ? 1 : low <= 0 ? 0 : low / v;
  return Math.max(0.05, FULL * share);
}

const NICE = [1, 2, 5, 10, 20, 50];
/** A round sum of money no dearer than the cheapest thing there: "$5 buys" reads better than "$5.49 buys". */
export function roundMoney(prices: number[], decimals: number): number {
  const low = Math.min(...prices.filter((x) => x > 0));
  if (!Number.isFinite(low)) return decimals ? 1 : 100;
  let step = decimals ? 1 : 100;
  let best = step;
  for (;;) {
    for (const n of NICE) {
      if (n * step > low) return best;
      best = n * step;
    }
    step *= 100;
  }
}

/** The unit the filled-in things share, when they do and it isn't grams or millilitres (those have better ones to read in). */
export function sharedUnit(packs: Pack[]): Unit | null {
  const ids = new Set(packs.filter(filledIn).map((p) => p.unit));
  const [id] = ids;
  return ids.size === 1 && !tagUnit(id).tiny ? tagUnit(id) : null;
}

/** An amount in kilograms, litres or items, in a unit it reads well in: 0.626 L is 626 mL. */
export function readAmount(v: number, kind: Kind, shared: Unit | null): { n: number; digits: number; unit: Unit } {
  let unit = shared;
  if (!unit) {
    if (kind === "mass") unit = v < 0.9995 ? MASS[0] : MASS[1];
    else if (kind === "volume") unit = v < 0.9995 ? VOLUME[0] : VOLUME[1];
    else unit = PACK_COUNT[0];
  }
  const n = v / unit.size;
  return { n, digits: unit.tiny ? (n < 10 ? 1 : 0) : n < 10 && kind !== "count" ? 2 : n < 100 ? 1 : 0, unit };
}

/** What a price per unit is shown per: what was picked, or what the things have in common, or 100 g and 100 mL. */
export function basisOf(kind: Kind, picked: string | undefined, packs: Pack[]): Unit {
  const chosen = BASES[kind].find((u) => u.id === picked);
  if (chosen) return chosen;
  const shared = sharedUnit(packs);
  return shared && tagUnit(shared.id).kind === kind ? shared : BASES[kind][0];
}

/** A pack from before 2026-12-22 as it is kept now: how many came in it goes in front of its size. */
export function modern(p: Pack): Pack {
  const { count, ...rest } = p;
  return { ...rest, qty: count && count !== "1" && !p.qty.includes("×") && p.qty ? `${count}×${p.qty}` : p.qty };
}

export const decimalsOf = (cur: Code) => CURRENCY_BY_CODE[cur].decimals;
