/**
 * Duplicates (ACC-3): lines of a new file that the account already holds, found before anything is
 * saved and shown to the user. Only ever within one account of one user.
 *
 * Three answers for each incoming line:
 *
 * - `exact`: it is already there. Either the bank's own identifier for the line matches (`ref`,
 *   OFX's FITID) together with the day and the amount, or the day, the amount and the wording all
 *   match. Two coffees at the same price on the same day are two lines, so lines are matched one
 *   for one: if the account holds one and the file has two, one is a duplicate and one is new. An
 *   identifier alone is never enough: some banks number each file's lines from 1 again, and a new
 *   line must not be thrown away because an old one had the same number.
 * - `likely`: same amount, a day within `window` of a line the account holds that nothing else
 *   matched, and a day the account's earlier imports already cover. This is what the same
 *   statement looks like when it arrives a second time in another format (the CSV after the QFX):
 *   the wording and the day differ a little. The user decides; unless nearly all of those days'
 *   lines are there so, by amount and shop: then they are `exact` too (`by`: "kind", of file). Two payments of an app's bill that both say their
 *   minute (`ref` starting with "@", shots.ts) and not the same one are two, unless they can be one all the same
 *   (`mayBeOne`): then the user decides too.
 * - `fresh`: new.
 */
import { dayNumber, type Day } from "./dates";
import { fold } from "./text";

/** A line the account already holds. */
export type Held = { id: string; posted: Day; amount: number; description: string; ref?: string };
/** A line of the file being imported. */
export type Incoming = { posted: Day; amount: number; description: string; ref?: string };

export type Duplicates = {
  /** Indexes into the incoming lines that are new. */
  fresh: number[];
  /** Already held. `held` is the matching line's id. */
  exact: { index: number; held: string; by: "ref" | "content" | "kind" }[];
  /** Probably already held: for the user to look at. `days` is how far apart the two posting days are. */
  likely: { index: number; held: string; days: number }[];
};

/** Both say the very minute they were paid in, and not the same one (shots.ts): two payments, however alike. */
export const twoMinutes = (a: { ref?: string }, b: { ref?: string }): boolean => !!a.ref?.startsWith("@") && !!b.ref?.startsWith("@") && a.ref !== b.ref;
/** "@2026-12-22 16:48 2550" (shots.ts) as minutes. */
const minuteOf = (ref = ""): number => Date.parse(`${ref.slice(1, 17).replace(" ", "T")}Z`) / 6e4;
/**
 * One payment can be put a few minutes apart by an app's own list and by the file it exports (when it was asked for,
 * when it was paid), or a whole number of hours apart, by the clock of where the phone is and by Beijing's (never a
 * whole day: that is the same ride tomorrow).
 */
const mayBeOne = (a: { ref?: string }, b: { ref?: string }): boolean => {
  const apart = Math.abs(minuteOf(a.ref) - minuteOf(b.ref));
  return apart > 0 && (apart <= 10 || (apart % 60 === 0 && apart <= 20 * 60));
};
/** The longest a purchase takes to be taken from the account: some days, a weekend and a holiday. */
export const LONGEST = 9;
/** The words of a line that can name a shop: numbers and short ones left out. */
export const naming = (words: string): string[] => [...new Set(fold(words).split(" ").filter((word) => word.length > 2 && !/\d/.test(word)))];
/** Do two lines name the same shop: every word of the one in the other, or two of them? */
export function sameName(x: readonly string[], y: readonly string[]): boolean {
  const common = x.filter((word) => y.includes(word)).length;
  return common > 1 || (common > 0 && common === Math.min(x.length, y.length));
}
const contentKey = (l: { posted: Day; amount: number; description: string }): string => `${l.posted}|${l.amount}|${fold(l.description)}`;

export function findDuplicates(held: readonly Held[], incoming: readonly Incoming[], options: { window?: number } = {}): Duplicates {
  const window = options.window ?? 3;
  const out: Duplicates = { fresh: [], exact: [], likely: [] };
  const used = new Set<string>(); // held lines already matched
  const byRef = new Map<string, Held[]>();
  for (const h of held) {
    if (!h.ref) continue;
    const list = byRef.get(h.ref);
    if (list) list.push(h);
    else byRef.set(h.ref, [h]);
  }

  // (each day and each wording is worked out once: an account can hold tens of thousands of lines)
  const day = new Map(held.map((h) => [h.id, dayNumber(h.posted)])), days = incoming.map((line) => dayNumber(line.posted)), names = new Map<string, string[]>();
  /** How many days after the held line this one is; before it: less than none. */
  const lag = (index: number, h: { id: string }): number => days[index]! - day.get(h.id)!;
  const namesOf = (words: string): string[] => names.get(words) ?? (names.set(words, naming(words)), names.get(words)!);
  const alike = (index: number, h: Held): boolean => sameName(namesOf(h.description), namesOf(incoming[index]!.description));

  // 1. the bank's own identifier, on the same day for the same amount
  const rest: number[] = [];
  incoming.forEach((line, index) => {
    const h = line.ref ? byRef.get(line.ref)?.find((x) => !used.has(x.id) && x.posted === line.posted && x.amount === line.amount) : undefined;
    if (h) {
      used.add(h.id);
      out.exact.push({ index, held: h.id, by: "ref" });
    } else rest.push(index);
  });

  // 2. the same day, amount and wording, one for one
  const byContent = new Map<string, Held[]>();
  for (const h of held) {
    if (used.has(h.id)) continue;
    const key = contentKey(h);
    const list = byContent.get(key);
    if (list) list.push(h);
    else byContent.set(key, [h]);
  }
  const unmatched: number[] = [];
  for (const index of rest) {
    const line = incoming[index]!, same = byContent.get(contentKey(line)) ?? [], at = same.findIndex((held) => !twoMinutes(held, line));
    if (at >= 0) {
      const [h] = same.splice(at, 1) as [Held];
      used.add(h.id);
      out.exact.push({ index, held: h.id, by: "content" });
    } else unmatched.push(index);
  }

  // 3. the same amount, a day close by, inside what was imported before: nearest days first
  const covered = held.reduce<Day | null>((latest, h) => (latest === null || h.posted > latest ? h.posted : latest), null);
  const byAmount = new Map<number, Held[]>();
  for (const h of held) {
    if (used.has(h.id)) continue;
    const list = byAmount.get(h.amount);
    if (list) list.push(h);
    else byAmount.set(h.amount, [h]);
  }
  const candidates: { index: number; held: Held; days: number }[] = [];
  for (const index of unmatched) {
    const line = incoming[index]!;
    if (covered === null || line.posted > covered) continue;
    for (const h of byAmount.get(line.amount) ?? []) {
      const apart = Math.abs(lag(index, h));
      if (apart <= window && (!twoMinutes(h, line) || mayBeOne(h, line))) candidates.push({ index, held: h, days: apart });
    }
  }
  const matched = (from: typeof candidates, taken = new Map<number, { held: string; days: number }>(), gone = new Set(used)): typeof taken => {
    from.sort((a, b) => a.days - b.days || a.index - b.index);
    for (const c of from) {
      if (taken.has(c.index) || gone.has(c.held.id)) continue;
      taken.set(c.index, { held: c.held.id, days: Math.abs(lag(c.index, c.held)) });
      gone.add(c.held.id);
    }
    return taken;
  };
  let taken = matched(candidates);

  // 4. Two kinds of file can go by two days: the one a thing was bought on, and the one it was taken from the account. The
  // lines found so far say so, being apart the same way. Then each line is looked for as many days off as they mostly are,
  // and one that took longer (a long weekend), or that was taken after the last day the other file has, is found too,
  // where it names the same shop.
  const lines = new Map(held.map((h) => [h.id, h]));
  const apart = [...taken].flatMap(([index, { held: id }]) => (alike(index, lines.get(id)!) ? [lag(index, lines.get(id)!)] : [])).sort((a, b) => a - b);
  const later = apart.filter((n) => n > 0).length, sooner = apart.filter((n) => n < 0).length, way = later > 2 && later >= sooner * 4 ? 1 : sooner > 2 && sooner >= later * 4 ? -1 : 0;
  if (way && covered !== null) {
    const usual = apart[apart.length >> 1]!, slow: typeof candidates = [], end = dayNumber(covered);
    for (const index of unmatched) {
      if (days[index]! - end > (way > 0 ? LONGEST : 0)) continue;
      for (const h of byAmount.get(incoming[index]!.amount) ?? []) {
        const off = lag(index, h);
        if (off * way >= 0 && off * way <= LONGEST && alike(index, h)) slow.push({ index, held: h, days: Math.abs(off - usual) });
      }
    }
    taken = matched(slow);
    taken = matched(candidates, taken, new Set([...used, ...[...taken.values()].map((one) => one.held)]));
  }
  // 5. The same days once more in another kind of file: nearly every line of them is there, by its amount, its shop and a
  // day that fits. Then those lines are there, however the bank words them in the one and in the other.
  const kept = new Set(day.values()), near = (on: number, side: 1 | -1): boolean => [1, 2, 3, 4].some((n) => kept.has(on + n * side));
  const covers = (on: number): boolean => kept.has(on) || (near(on, 1) && near(on, -1));
  const fits = new Set([...taken].flatMap(([index, { held: id }]) => {
    const h = lines.get(id)!, off = lag(index, h);
    return (way ? off * way >= 0 : off === 0) && alike(index, h) && !(h.ref?.startsWith("@") || incoming[index]!.ref?.startsWith("@")) ? [index] : [];
  }));
  const again = fits.size > 2 && (fits.size + out.exact.length) * 10 >= days.filter(covers).length * 9;
  for (const [index, found] of taken) {
    if (again && fits.has(index)) out.exact.push({ index, held: found.held, by: "kind" });
    else out.likely.push({ index, ...found });
  }
  for (const index of unmatched) if (!taken.has(index)) out.fresh.push(index);
  out.exact.sort((a, b) => a.index - b.index);
  out.likely.sort((a, b) => a.index - b.index);
  return out;
}
