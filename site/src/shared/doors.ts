/**
 * 进门先登录 (Steve, 2026-12-21): the tools that ask for a changle.ca sign-in before anything else. The
 * owner turns each on and off in the back office (AdminDoors.tsx); `GET /api/doors` says how they stand,
 * and each tool asks as it opens (lib/door.ts). Someone a friend's link or code brought in is let
 * through: whoever sent it has signed in. (心里有数, MoneyLens, has no switch: it always asks.)
 */
export const DOORS = ["eat", "go", "tuan"] as const;
export type Door = (typeof DOORS)[number];
export type Doors = Record<Door, boolean>;
export const isDoor = (d: unknown): d is Door => typeof d === "string" && (DOORS as readonly string[]).includes(d);
export const doorsFrom = (kept: unknown): Doors => {
  const x = (kept && typeof kept === "object" ? kept : {}) as Record<string, unknown>;
  return Object.fromEntries(DOORS.map((d) => [d, x[d] === true])) as Doors;
};
