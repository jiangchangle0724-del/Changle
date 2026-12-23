/**
 * 进门先登录 (Steve, 2026-12-21): the tools that ask for a changle.ca sign-in before anything else. The
 * owner turns each on and off in the back office (AdminDoors.tsx); `GET /api/doors` says how they stand,
 * and each tool asks as it opens (lib/door.ts). Someone a friend's link or code brought in is let
 * through: whoever sent it has signed in. (心里有数, MoneyLens, has no switch: it always asks.)
 *
 * 先逛，要的时候再登录 (Steve, 2026-12-22): `order`, placing an order at 温村好物; `keep`, keeping an event
 * at 玩什么. Everything there can be looked at by anyone; what's ordered or kept then follows the account.
 */
export const DOORS = ["eat", "go", "tuan", "order", "keep"] as const;
export type Door = (typeof DOORS)[number];
export type Doors = Record<Door, boolean>;
export const isDoor = (d: unknown): d is Door => typeof d === "string" && (DOORS as readonly string[]).includes(d);
/** How they stand until the owner turns one himself (Steve, 2026-12-22: 随便 asks at the door; 玩什么 and 温村好物 are looked at first). */
export const STANDING: Doors = { eat: true, go: false, tuan: false, order: true, keep: true };
export const doorsFrom = (kept: unknown): Doors => {
  const x = (kept && typeof kept === "object" ? kept : {}) as Record<string, unknown>;
  return Object.fromEntries(DOORS.map((d) => [d, x[d] === true])) as Doors;
};
