/**
 * 顶住了 · Top It Off: what the rooms server, one phone and the tests agree on. A phone on a forehead is a glass;
 * whatever is still in it at the far end goes into the team's tub. The fuller tub wins.
 */
export type Side = "pink" | "mint";
export const SIDES: Side[] = ["pink", "mint"];
export const other = (s: Side): Side => (s === "pink" ? "mint" : "pink");

/** How much goes in, and how level it wants to be carried: degrees off that are still dry. */
export type Glass = "small" | "large" | "brim";
export const GLASSES: Record<Glass, { ml: number; dry: number }> = { small: { ml: 300, dry: 21 }, large: { ml: 500, dry: 15 }, brim: { ml: 700, dry: 10 } };
export const GLASS_IDS: Glass[] = ["small", "large", "brim"];

export type Pose = "lie" | "sit";
export const LIMITS = [30, 60, 90] as const;
export const COUNT_MS = 3000;
/** how long a phone that went away has to come back */
export const AWAY_MS = 8000;

/** How a trip ended: poured into the tub, or for nothing. */
export type End = "home" | "drop" | "hand" | "dry" | "late" | "away";
export const ENDS: End[] = ["home", "drop", "hand", "dry", "late", "away"];
export type Trip = { side: Side; pid: string | null; ml: number; ms: number; end: End };

/** Trips a team makes: the bigger team's size, so a smaller one sends somebody twice. */
export const tripsOf = (sizes: number[]) => Math.max(1, ...sizes);
export const runnerAt = (team: string[], i: number): string | null => (team.length ? team[i % team.length] : null);

export const tub = (trips: Trip[], side: Side) => trips.reduce((n, t) => n + (t.side === side ? t.ml : 0), 0);

/** The fuller tub; null when they hold the same. */
export function winner(trips: Trip[]): Side | null {
  const [p, m] = [tub(trips, "pink"), tub(trips, "mint")];
  return p === m ? null : p > m ? "pink" : "mint";
}

export type Awards = { iron: Trip | null; sprinkler: { trip: Trip; lost: number } | null; quick: Trip | null };
/** The most brought home in one go, the most lost on the way, and the quickest of those who got there. */
export function awards(trips: Trip[], full: number): Awards {
  const home = trips.filter((t) => t.end === "home" && t.ml > 0);
  const best = <X>(a: X[], score: (x: X) => number) => a.reduce<X | null>((b, x) => (b === null || score(x) > score(b) ? x : b), null);
  const iron = best(home, (t) => t.ml);
  const leaky = best(trips.filter((t) => t !== iron && t.ml < full), (t) => full - t.ml);
  return { iron, sprinkler: leaky && { trip: leaky, lost: full - leaky.ml }, quick: home.length > 1 ? best(home, (t) => -t.ms) : null };
}
