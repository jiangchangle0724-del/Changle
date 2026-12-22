/**
 * Tonight's people on this phone, as plain lists: how many, who, in what order they sit, what they look
 * like. Nothing here draws or saves (the store keeps the list); what is done to it on the sheet where names
 * and places are is in roster.ts, so the home page's first download doesn't carry it. tests/crowd.test.ts.
 *
 * Someone nobody has named is a numbered seat, and its number is its place: 小明, 2号, 3号. So the numbers
 * are right again after every change. (Not while a game is on: it knows people by their names.)
 */
import { fill, t, UI, type Lang } from "../i18n";
import { freeColor, HATS, isHat, SEAT_COLORS, type Hat } from "../shared/looks";
import { inSeason } from "../online/table/season";
import { seatNumber } from "./people";

/** `c`: the color they have all over the site tonight, by number (shared/looks.ts); `h`: what they wear. */
export type Person = { id: string; name: string; c?: number; h?: Hat };
/** How many can sit round one phone. */
export const MOST = 15;

/** The hats, shuffled once a visit and dealt from the top: whoever is only counted yet looks the same once they are kept. */
let pack: Hat[] | undefined;
const dealt = () => {
  if (!pack) {
    pack = HATS.filter((h) => inSeason(h) !== false);
    for (let i = pack.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pack[i], pack[j]] = [pack[j], pack[i]];
    }
  }
  return pack;
};

/** A hat nobody there has on (`not`: nor this one). */
export function freshHat(people: readonly Person[], not?: Hat | null): Hat {
  const hats = dealt();
  const worn = people.map((p) => p.h);
  const from = Math.max(0, hats.indexOf(not as Hat) + 1);
  const next = [...hats.slice(from), ...hats.slice(0, from)].filter((h) => h !== not);
  return next.find((h) => !worn.includes(h)) ?? next[0];
}

/** Everyone with a color of their own and something on their head: what is missing is filled in. The same list when nothing is. */
export function dressed(people: Person[]): Person[] {
  const taken: number[] = [];
  const out: Person[] = [];
  let changed = false;
  for (const [i, p] of people.entries()) {
    const has = typeof p.c === "number" && p.c >= 0 && p.c < SEAT_COLORS.length && !taken.includes(p.c);
    const c = has ? p.c! : freeColor([...taken, ...people.slice(i + 1).flatMap((x) => (typeof x.c === "number" ? [x.c] : []))], i);
    const h = isHat(p.h) ? p.h : freshHat([...out, ...people.slice(i + 1)]);
    taken.push(c);
    const same = c === p.c && h === p.h;
    changed ||= !same;
    out.push(same ? p : { ...p, c, h });
  }
  return changed ? out : people;
}

/** What a seat with nobody's name on it is called. */
export const seatName = (lang: Lang, n: number) => fill(t(lang, UI.seatN), { n });

/** The numbered seats called by their place, in this language. The same list when they are already. */
export function numbered(people: Person[], lang: Lang): Person[] {
  const said = people.map((p, i) => (seatNumber(p.name) && p.name !== seatName(lang, i + 1) ? { ...p, name: seatName(lang, i + 1) } : p));
  return said.some((p, i) => p !== people[i]) ? said : people;
}

/** 4 人, 4 players, 1 player. */
export const howMany = (lang: Lang, n: number) => (lang === "en" && n === 1 ? "1 player" : fill(t(lang, UI.playersCount), { n }));

export const someone = (lang: Lang, n: number): Person => ({ id: Math.random().toString(36).slice(2, 9), name: seatName(lang, n) });

/** This many people: more numbered seats at the end, or fewer, those without a name leaving first. */
export function toCount(people: Person[], n: number, lang: Lang): Person[] {
  const want = Math.min(MOST, Math.max(1, Math.round(n)));
  const now = [...people];
  while (now.length > want) {
    const last = now.map((p) => !!seatNumber(p.name)).lastIndexOf(true);
    now.splice(last < 0 ? now.length - 1 : last, 1);
  }
  while (now.length < want) now.push(someone(lang, now.length + 1));
  return dressed(numbered(now, lang));
}
