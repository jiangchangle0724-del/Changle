/** On its own: the home page's first download needs this much of the wardrobe and no more. */
import type { Hat } from "../../shared/looks";

/** Hats with a season: they lead the wardrobe while it lasts, and nobody is dealt one outside it. */
export function inSeason(h: Hat, now = new Date()) {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  if (h === "santa") return day >= 1201 && day <= 1226;
  // 羊年 (New Year is 6 February 2027): from late January until the lanterns are down
  if (h === "ram") return now.getFullYear() === 2027 && day >= 125 && day <= 307;
  return null;
}
