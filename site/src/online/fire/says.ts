import type { T } from "../../i18n";
import type { FireSay } from "../../shared/protocol";
import type { Mood } from "../table/mood";

/** What it says in the sky, and the toy that stands with whoever it is for (docs/ART.md). */
export const SAYS: Record<FireSay, { art: string; say: T }> = {
  birthday: { art: "cake", say: { zh: "生日快乐", en: "Happy birthday" } },
  congrats: { art: "popper", say: { zh: "恭喜恭喜", en: "Congratulations" } },
  thanks: { art: "heart", say: { zh: "谢谢你", en: "Thank you" } },
  welcome: { art: "clap", say: { zh: "欢迎你", en: "Welcome" } },
  toast: { art: "cheers", say: { zh: "干杯", en: "Cheers" } },
  xmas: { art: "xmas", say: { zh: "圣诞快乐", en: "Merry Christmas" } },
  newyear: { art: "nye", say: { zh: "新年快乐", en: "Happy New Year" } },
};

/** What everyone on the shore does under it. */
export const crowdDoes = (say: FireSay): Mood => (say === "toast" || say === "newyear" ? "toast" : "cheer");

/** What there is to say tonight: to somebody, or to everyone (a birthday is there too: FireSheet.tsx asks whose); the season's own words only in their season. */
export function tonight(forOne: boolean, day = new Date()): FireSay[] {
  const d = (day.getMonth() + 1) * 100 + day.getDate();
  const season: FireSay[] = d >= 1217 && d <= 1226 ? ["xmas"] : d >= 1227 || d <= 103 || (d >= 201 && d <= 222) ? ["newyear"] : [];
  return forOne ? ["birthday", "congrats", "thanks", "welcome", ...season] : ["birthday", "toast", "congrats", ...season];
}
