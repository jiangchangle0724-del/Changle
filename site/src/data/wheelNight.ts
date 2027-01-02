import type { Slice } from "./wheel";
import type { Pay } from "./wheelPlays";

/**
 * 命运转盘 · what the wheel did to everybody tonight: each player by their id, on one phone and at an online table
 * (shared/engine/games/wheel.ts). Both count the same way, so the number by somebody's name, the end of the night
 * and the tally all say the same.
 */

/** What came down on somebody, by what it was, and what they did to the rest. A field that isn't there is 0. */
export type Had = {
  /** they had to drink (or take the table's own penalty), whoever spun */
  drink?: number;
  truth?: number;
  dare?: number;
  /** a thing to do, in the table's own words */
  did?: number;
  /** 免罪 */
  safe?: number;
  /** their spin had the whole table drink */
  all?: number;
  /** 大家来写: a slice of theirs came up for somebody else */
  put?: number;
  /** how far their best spin went round (turns, to a tenth) */
  far?: number;
};
export type Hads = Readonly<Record<string, Had>>;

/** 被抽中几次: how often it came down on them. */
export const hitsOf = (h: Had | undefined) => (h?.drink ?? 0) + (h?.truth ?? 0) + (h?.dare ?? 0) + (h?.did ?? 0);

const add = (all: Hads, who: string, key: keyof Had): Hads => ({ ...all, [who]: { ...all[who], [key]: (all[who]?.[key] ?? 0) + 1 } });

type Landed = Pick<Slice, "id" | "kind">;
const COUNTS: Partial<Record<Slice["kind"], keyof Had>> = { drink: "drink", truth: "truth", dare: "dare", custom: "did" };

/**
 * Whom a slice comes down on when `doer` has to do what it says, out of the table in its order (`ids`): nobody
 * (免罪; a game, until somebody has lost it), the one before or after them, everyone. Null: somebody still has to say who,
 * they themselves (指定一人喝) or the wheel (命运点名).
 */
export function fallsOn(slice: Landed, doer: string, ids: readonly string[]): string[] | null {
  if (!COUNTS[slice.kind]) return [];
  if (slice.kind !== "drink") return [doer];
  const others = ids.filter((id) => id !== doer);
  if (slice.id === "all") return ids.length ? [...ids] : [doer];
  if ((slice.id === "neighbors" || slice.id === "next" || slice.id === "prev") && others.length) {
    const i = ids.indexOf(doer);
    const n = ids.length;
    const two = [ids[(i - 1 + n) % n], ids[(i + 1) % n]];
    return (slice.id === "prev" ? two.slice(0, 1) : slice.id === "next" ? two.slice(1) : two).filter((id, k, a) => id !== doer && a.indexOf(id) === k);
  }
  if (slice.id === "fate") return others.length ? null : [doer];
  // alone at the table there is nobody to point at, so it's theirs; with one other it can only be them
  if (slice.id === "pick") return others.length > 1 ? null : [others[0] ?? doer];
  return [doer];
}

/** 再转一次，点名: whether a second spin says who does it: only for what one person does. */
export const namesNext = (slice: Landed, people: number) => people > 1 && !!COUNTS[slice.kind] && slice.id !== "all" && slice.id !== "pick" && slice.id !== "fate";

/** What losing a game or breaking a rule is, to whoever it happened to: a drink, or a thing to do. */
export const lostAs = (pay: Pay): Landed => ({ id: "lost", kind: typeof pay === "number" ? "custom" : "drink" });

/** It came down on these people. */
export function cameDown(all: Hads, who: readonly string[], slice: Landed): Hads {
  const key = COUNTS[slice.kind];
  return key ? who.reduce((x, id) => add(x, id, key), all) : all;
}

/** One landing, for everybody it had to do with. `who`: whom it came down on, as far as that is known; `author`: who had put it on the wheel. */
export function landed(all: Hads, o: { slice: Landed; doer: string; who: readonly string[]; author?: string | null }): Hads {
  const { slice, doer, author } = o;
  let next = cameDown(all, o.who, slice);
  if (slice.kind === "safe") next = add(next, doer, "safe");
  if (slice.kind === "drink" && slice.id === "all") next = add(next, doer, "all");
  if (author && author !== doer && slice.kind !== "again") next = add(next, author, "put");
  return next;
}

/** How far round a spin of theirs went, if that is their best. */
export function wentRound(all: Hads, who: string, degrees: number): Hads {
  const far = Math.floor(Math.abs(degrees) / 36) / 10;
  return far > (all[who]?.far ?? 0) ? { ...all, [who]: { ...all[who], far } } : all;
}
