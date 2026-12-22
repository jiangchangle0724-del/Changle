// What a new player is told, each thing when it first matters and only then: to throw, how the game is
// won, that a full set can be built on, that a team one city short can ask for it. (The first city to
// buy and the first auction say theirs on their own cards, ui/Decision.tsx.) Pure: which one now, from
// the game and what this phone has said before (prefs.told).
import { GROUPS, nextBuild, oneShort, unmortgageCost, type GameState } from "../../engine";

export type TipId = "throw" | "goal" | "build" | "deal" | "buy" | "auction";
/** How often each is said, in all. */
export const TIP_TIMES: Record<TipId, number> = { throw: 1, goal: 1, build: 3, deal: 2, buy: 1, auction: 1 };

export type Told = Partial<Record<TipId, number>>;
export const parseTold = (text: string): Told => {
  try {
    const x: unknown = JSON.parse(text);
    return x && typeof x === "object" ? (x as Told) : {};
  } catch {
    return {};
  }
};
export const untold = (told: Told, id: TipId) => (told[id] ?? 0) < TIP_TIMES[id];

/** Whether team `seat` has a set it can build on, with the money for it. */
export const canBuildNow = (s: GameState, seat: number) => GROUPS.some((g) => nextBuild(s, seat, g.id) !== null);

/** The one thing to say beside the table just now, for the team on this phone, or null. */
export function tipNow(s: GameState, seat: number | undefined, told: Told): TipId | null {
  if (seat === undefined || s.over || s.ps[seat]?.out) return null;
  const pd = s.pending;
  const mine = !!pd && "who" in pd && pd.who === seat;
  if (mine && pd.k === "roll" && !pd.jail && s.ps[seat].turns <= 1 && untold(told, "throw")) return "throw";
  if (mine && (pd.k === "roll" || pd.k === "end")) {
    if (untold(told, "build") && canBuildNow(s, seat)) return "build";
    if (untold(told, "deal") && s.ps[seat].turns > 2 && oneShort(s, seat).length > 0) return "deal";
  }
  // (a quiet moment: another team is playing, and there's a city of ours on the board by now)
  if (s.turn !== seat && s.cfg.end.kind === "target" && untold(told, "goal") && s.deeds.some((d) => d?.owner === seat)) return "goal";
  return null;
}

/**
 * Whether the end of a turn leaves nothing to do: nowhere to build with the money there is, no mortgage
 * that could be paid off, nobody's offer waiting. The turn then ends by itself after a moment (the big
 * button's ring runs down, ui/Decision.tsx EndTurn).
 */
export function nothingLeft(s: GameState, seat: number, offers: number): boolean {
  if (offers > 0 || canBuildNow(s, seat)) return false;
  return !s.deeds.some((d, at) => d && d.owner === seat && d.mort && s.ps[seat].cash >= unmortgageCost(s, at));
}
