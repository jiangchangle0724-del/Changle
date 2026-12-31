/** On its own: the home page's first download needs this much of the wardrobe and no more. */
import type { Hat } from "../../shared/looks";

/** What the host in the middle of the home page wears: a Santa hat and then a party hat as long as the site wears its Christmas and New Year skins (shared/season.ts), the goat's horns for its own year. */
export function hostHat(now: Date): Hat | null {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  return day >= 1230 || day <= 120 ? "party" : day >= 1217 ? "santa" : inSeason("ram", now) ? "ram" : null;
}

/** Hats with a season: they lead the wardrobe while it lasts, and nobody is dealt one outside it. */
export function inSeason(h: Hat, now = new Date()) {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  if (h === "santa") return day >= 1201 && day <= 1229;
  // 羊年 (New Year is 6 February 2027): from the day the site puts its Lunar New Year skin on until well after the lanterns
  if (h === "ram") return now.getFullYear() === 2027 && day >= 121 && day <= 307;
  return null;
}
