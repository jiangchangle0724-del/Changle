/**
 * What's on the shelf and what is being typed, and what each thing someone does changes. No browser in
 * here (tests/price.test.ts).
 */
import type { Code } from "../money";
import { MAX_PACKS, sizeOf, type Pack } from "../units";
import { filledIn, tagUnit } from "./compare";
import { press, PRICE_ROOM, settled, SIZE_ROOM, type Key } from "./keys";

export type Field = "price" | "qty";
export type At = { i: number; f: Field };
export type Shelf = {
  packs: Pack[];
  /** the field being typed in; null while the keypad is away */
  at: At | null;
  /** it was only just picked: the next digit starts a new number */
  fresh: boolean;
  /** what's there is the example a first visit starts with */
  sample: boolean;
  /** counts the times something couldn't be done, so the field can shake each time */
  nudge: number;
  /** what was there before it was cleared, until something else is typed */
  undo: Pack[] | null;
  /** the currency a new comparison starts in */
  cur: Code;
  /** everything had been filled in when this field was picked: a number is being put right */
  fix: boolean;
  /** how few things there can be: two to compare, or one, when it is only being written down (the price book) */
  least: 1 | 2;
};

export type Act =
  | { t: "key"; key: Key }
  | { t: "unit"; id: string }
  /** `all`: every price in this currency (there are no rates to turn one into another) */
  | { t: "cur"; code: Code; all?: boolean }
  | { t: "next" }
  | { t: "at"; at: At }
  | { t: "hide" }
  /** type the next thing that's missing */
  | { t: "go-on" }
  | { t: "clear" }
  | { t: "undo" }
  | { t: "add" }
  | { t: "remove"; i: number }
  | { t: "put"; packs: Pack[] }
  /** price tags read off a photo */
  | { t: "read"; packs: Pack[] };

/** A first visit opens on this: two sizes of the same shampoo, and the small one is the better buy. */
const SAMPLE: Pack[] = [
  { price: "5.49", qty: "355", unit: "ml" },
  { price: "12.49", qty: "650", unit: "ml" },
];

export const blank = (cur: string, unit = "g"): Pack => ({ price: "", qty: "", unit, cur });
export const emptyPack = (p: Pack) => !p.price && !p.qty;

/** The first field with nothing in it, looking on from `from` and then from the start; null when all are filled in. */
export function missing(packs: Pack[], from?: At): At | null {
  const all = packs.flatMap((_, i) => [{ i, f: "price" }, { i, f: "qty" }] as At[]);
  const at = from ? all.findIndex((x) => x.i === from.i && x.f === from.f) : -1;
  const later = [...all.slice(at + 1), ...all.slice(0, at + 1)];
  return later.find(({ i, f }) => (f === "price" ? !packs[i].price : sizeOf(packs[i].qty) <= 0)) ?? null;
}

const edit = (packs: Pack[], i: number, patch: Partial<Pack>) => packs.map((p, k) => (k === i ? { ...p, ...patch } : p));
/** Numbers as they are read, not as they were being typed ("12." and "007" are 12 and 7). */
const tidy = (packs: Pack[]) => packs.map((p) => ({ ...p, price: settled(p.price), qty: settled(p.qty) }));
/** Two at least (or one: `least`), each with a currency; anything past that with nothing in it goes. */
const trim = (packs: Pack[], { cur, least }: Pick<Shelf, "cur" | "least">) => {
  const out = packs.filter((p, i) => i < least || !emptyPack(p)).map((p) => (p.cur ? p : { ...p, cur }));
  while (out.length < least) out.push(blank(out[0]?.cur ?? cur, out[0]?.unit));
  return out;
};

export const start = (cur: Code, unit?: string): Shelf => ({ packs: [blank(cur, unit), blank(cur, unit)], at: { i: 0, f: "price" }, fresh: false, sample: false, nudge: 0, undo: null, cur, fix: false, least: 2 });
/** One thing by name, and what it costs today: on its own the first time, next to the lowest price in the book after that. */
export const startWith = (memo: Pack | null, cur: Code, unit?: string): Shelf =>
  memo ? { ...start(cur), packs: [memo, blank(memo.cur ?? cur, memo.unit)], at: { i: 1, f: "price" } } : { ...start(cur), packs: [blank(cur, unit)], least: 1 };
/** What a first visit sees. */
export const example = (cur: Code): Shelf => ({ ...start(cur), packs: SAMPLE.map((p) => ({ ...p, cur })), at: null, sample: true });

/** On to the next empty field, or done. */
function forward(s: Shelf, packs: Pack[]): Shelf {
  const done = tidy(packs);
  const at = missing(done, s.at ?? undefined);
  return { ...s, packs: at ? done : trim(done, s), at, fresh: false, fix: false };
}

export function shelf(s: Shelf, a: Act): Shelf {
  switch (a.t) {
    case "key": {
      if (!s.at) return s;
      const { i, f } = s.at;
      const was = s.packs[i][f];
      const now = press(was, a.key, f === "price" ? PRICE_ROOM : SIZE_ROOM, s.fresh);
      if (now === was && !(s.fresh && was)) return a.key === "back" || a.key === "clear" ? s : { ...s, nudge: s.nudge + 1 };
      return { ...s, packs: edit(s.packs, i, { [f]: now }), fresh: false, undo: null };
    }
    case "unit": {
      if (!s.at) return s;
      const { i } = s.at;
      const p = s.packs[i];
      const typed = sizeOf(p.qty) > 0;
      // the empty ones after it are likely sold the same way
      const packs = s.packs.map((x, k) => (k === i || (k > i && emptyPack(x)) ? { ...x, unit: a.id } : x));
      // "$12.99, a pound": nobody types the 1. A gram on its own is somebody about to type how many
      if (!typed && tagUnit(a.id).tiny) return { ...s, packs, fresh: false };
      return forward(s, typed ? packs : edit(packs, i, { qty: "1" }));
    }
    case "cur": {
      if (!s.at) return s;
      const { i } = s.at;
      // the ones after it with nothing in them yet follow (a price from another day stays as it was)
      return { ...s, cur: a.all || i === 0 ? a.code : s.cur, packs: s.packs.map((p, k) => (!p.memo && (a.all || k === i || (k > i && emptyPack(p))) ? { ...p, cur: a.code } : p)) };
    }
    case "next": {
      if (!s.at) return s;
      const { i, f } = s.at;
      const p = s.packs[i];
      if (f === "price" ? !p.price || p.price === "." : sizeOf(settled(p.qty)) <= 0) return { ...s, nudge: s.nudge + 1 };
      return forward(s, s.packs);
    }
    case "at":
      if (s.packs[a.at.i]?.memo) return s;
      // the example goes the moment someone wants to type: it was never theirs
      if (s.sample) return { ...start(s.cur), at: a.at };
      return { ...s, packs: tidy(s.packs), at: a.at, fresh: !!s.packs[a.at.i]?.[a.at.f], fix: s.fix || !missing(s.packs) };
    case "go-on":
      return s.sample ? start(s.cur) : { ...s, at: missing(s.packs) ?? { i: s.packs.findIndex((p) => !p.memo), f: "price" }, fresh: false };
    case "hide":
      return { ...s, packs: trim(tidy(s.packs), s), at: null, fresh: false, fix: false };
    case "clear": {
      const memo = s.packs.find((p) => p.memo);
      const clean = memo || s.least === 1 ? startWith(memo ?? null, s.cur, s.packs[0].unit) : start(s.cur, s.packs[0].unit);
      return { ...clean, undo: s.sample || s.packs.every((p) => p.memo || emptyPack(p)) ? null : s.packs };
    }
    case "undo":
      return s.undo ? { ...s, packs: s.undo, at: missing(s.undo), fresh: false, undo: null, fix: false } : s;
    case "add": {
      const packs = trim(tidy(s.packs), s);
      if (s.sample || packs.length >= MAX_PACKS) return s;
      const last = packs[packs.length - 1];
      return { ...s, packs: [...packs, blank(last.cur ?? s.cur, last.unit)], at: { i: packs.length, f: "price" }, fresh: false, undo: null, fix: false };
    }
    case "remove": {
      if (s.packs.length <= 2 || s.packs[a.i]?.memo) return s;
      const packs = s.packs.filter((_, k) => k !== a.i);
      return { ...s, packs, at: s.at ? missing(packs) : null, fresh: false, undo: null };
    }
    case "put":
      return { ...s, packs: trim(a.packs, s), at: null, fresh: false, sample: false, undo: null };
    case "read": {
      // (what is remembered of it stays in front)
      const memo = s.packs.filter((p) => p.memo);
      const read = a.packs.slice(0, MAX_PACKS - memo.length);
      if (!read.length) return s;
      const fresh = s.sample || s.packs.every((p) => p.memo || emptyPack(p));
      // two or more on one photo are the shelf; one goes where it's missing, and the camera or the keys do the rest
      const packs = trim(fresh || read.length > 1 ? [...memo, ...read] : place(s, read[0]), s);
      return { ...s, packs, at: missing(packs), fresh: false, sample: false, undo: fresh ? null : s.packs };
    }
  }
}

/** One tag read off a photo: into the thing being filled in, or the first that isn't yet, or next to the others. */
function place(s: Shelf, p: Pack): Pack[] {
  const i = s.at && !filledIn(s.packs[s.at.i]) ? s.at.i : s.packs.findIndex((x) => !filledIn(x));
  if (i >= 0) return s.packs.map((x, k) => (k === i ? p : x));
  return s.packs.length < MAX_PACKS ? [...s.packs, p] : s.packs;
}
