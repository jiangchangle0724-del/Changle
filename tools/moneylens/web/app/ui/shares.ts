// Shares as the meters show them (meters.tsx), apart from anything that draws, so that they can be tested on their own.
import type { GoalProgress } from "../../../src/app/goals";

/** How much of a goal is saved, 0 to 100 (none while its account states no balance). */
export const goalShare = (p: GoalProgress): number => (p.state === "none" ? 0 : Math.max(0, Math.min(100, (p.saved / p.target) * 100)));

/** A share as a whole percentage, as the ring shows it: "99%" until it is all there, never "100%" before. */
export const percent = (part: number, whole: number): string => {
  if (whole <= 0) return "0%";
  const share = (part / whole) * 100;
  return `${share >= 100 ? Math.round(share) : Math.min(99, Math.max(0, Math.floor(share)))}%`;
};
