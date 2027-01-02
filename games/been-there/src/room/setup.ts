// The rules a host changes before a game, and a room opened from the one-phone game's start page (邀请好友):
// the table as it was set there. It comes from a page, so nothing in it is taken as it is: what doesn't look
// right is left out.
import { POT_TARGET, STYLES, type StyleId } from "../engine";
import { DROP } from "./drop";
import { MAX_TEAMS, type Rules, type Settings, type Setup } from "./protocol";

const SWITCHES = ["party", "news", "trivia", "auctions", "hideCash", "world", "pot", "bags", "drops"] as const;

/** Change the rules `r` names; anything else in it is ignored. */
export function setRules(st: Settings, r: Rules) {
  if (r.mode === "target" || r.mode === 15 || r.mode === 60) st.mode = r.mode;
  if (r.cash === "low" || r.cash === "normal" || r.cash === "high") st.cash = r.cash;
  for (const k of SWITCHES) if (typeof r[k] === "boolean") st[k] = r[k];
}

/** How much further a game to the target goes for the rules that put more money about (the lounge's pot, the drops). */
export const targetMore = (st: Pick<Settings, "pot" | "drops">): number => (st.pot === false ? 0 : POT_TARGET) + (st.drops === false ? 0 : DROP.target);

const whole = (x: unknown, from: number, to: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= from && x <= to;

/** A page's `setup`, or null if it isn't one. There's always a place left for whoever opens the room. */
export function readSetup(raw: unknown): Setup | null {
  if (!raw || typeof raw !== "object") return null;
  const { rules, seats, computers } = raw as Record<keyof Setup, unknown>;
  const looks = new Set<number>();
  const list: Setup["computers"] = [];
  for (const c of Array.isArray(computers) ? computers.slice(0, MAX_TEAMS - 1) : []) {
    const { style, color } = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
    if (typeof style !== "string" || !Object.keys(STYLES).includes(style) || !whole(color, 0, MAX_TEAMS - 1) || looks.has(color)) continue;
    looks.add(color);
    list.push({ style: style as StyleId, color });
  }
  return {
    rules: rules && typeof rules === "object" ? (rules as Rules) : {},
    seats: Math.max(2, list.length + 1, whole(seats, 2, MAX_TEAMS) ? seats : 0),
    computers: list,
  };
}
