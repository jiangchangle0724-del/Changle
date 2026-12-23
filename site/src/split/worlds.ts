/**
 * 小世界 (2026-12-21): every ledger stands on the site's turntable as a little world of its own, the
 * snowy mountain of a Whistler weekend, a hotpot under lanterns, the house you share. Which one is
 * worked out from the ledger's name (worldname.ts), so nobody has to choose; anyone in the ledger can
 * pick another, for everyone (the change `world`, changes.ts).
 *
 * This file is only their names: the server reads it too (tools/split). The pictures are in World.tsx.
 */

/** Every world there is, in the order they are offered. `table` is the one with no theme: the site's dumpling-die, keeping the accounts. */
export const WORLDS = ["table", "dinner", "snow", "home", "road", "sea", "city", "party", "camp", "fly", "christmas", "newyear", "games", "shop", "sport", "music"] as const;
export type World = (typeof WORLDS)[number];

export const isWorld = (x: unknown): x is World => typeof x === "string" && (WORLDS as readonly string[]).includes(x);
