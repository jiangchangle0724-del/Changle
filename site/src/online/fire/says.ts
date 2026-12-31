import type { T } from "../../i18n";
import { ART } from "../../lib/art";
import type { FireSay, Throw } from "../../shared/protocol";
import type { Mood } from "../table/mood";
import type { Air } from "./things";

/** What it says there, and the toy that stands with whoever it is for (docs/ART.md). */
export const SAYS: Record<FireSay, { art: string; say: T }> = {
  birthday: { art: "cake", say: { zh: "生日快乐", en: "Happy birthday" } },
  congrats: { art: "popper", say: { zh: "恭喜恭喜", en: "Congratulations" } },
  thanks: { art: "heart", say: { zh: "谢谢你", en: "Thank you" } },
  welcome: { art: "clap", say: { zh: "欢迎你", en: "Welcome" } },
  toast: { art: "cheers", say: { zh: "干杯", en: "Cheers" } },
  xmas: { art: "xmas", say: { zh: "圣诞快乐", en: "Merry Christmas" } },
  newyear: { art: "nye", say: { zh: "新年快乐", en: "Happy New Year" } },
};

/**
 * Where it happens: every one of them a place of its own (Steve, 2026-12-25: 「应该里面背景，特效，背景音乐等等都不一样」), with its own
 * music (music.ts), something in the air, and what is thrown there first in the row; the rest can be thrown anywhere. The new
 * year has no picture: it is the city, over its water, and the fireworks, as they all were.
 */
export const PLACES: Record<FireSay, { drawn: boolean; air: Air | null; first: readonly Throw[] }> = {
  birthday: { drawn: true, air: "paper", first: ["streamer", "cake", "balloon", "gift"] },
  toast: { drawn: true, air: "bubbles", first: ["beer", "champagne", "streamer", "coin"] },
  congrats: { drawn: true, air: "gold", first: ["streamer", "champagne", "coin", "rose"] },
  welcome: { drawn: true, air: "petals", first: ["rose", "streamer", "balloon", "champagne"] },
  thanks: { drawn: true, air: "hearts", first: ["rose", "balloon", "gift", "streamer"] },
  xmas: { drawn: true, air: "snow", first: ["snow", "gift", "streamer", "rocket"] },
  newyear: { drawn: false, air: null, first: ["rocket", "champagne", "streamer", "coin"] },
};
/** Its picture (scripts/art/parties.py): `tall` for a phone held upright. */
export const placePic = (say: FireSay, tall: boolean) => `${ART}/party/${say}-${tall ? "tall" : "wide"}.webp`;

/** The same, small, for the button of it; the new year's is the city. */
export const placeCard = (say: FireSay) => `${ART}/party/${say}-card.webp`;

export const THINGS: Record<Throw, T> = {
  rocket: { zh: "烟花", en: "Firework" },
  streamer: { zh: "彩带", en: "Streamers" },
  beer: { zh: "啤酒", en: "Beer" },
  champagne: { zh: "香槟", en: "Bubbly" },
  cake: { zh: "蛋糕", en: "Cake" },
  balloon: { zh: "气球", en: "Balloon" },
  rose: { zh: "玫瑰", en: "Rose" },
  snow: { zh: "雪球", en: "Snowball" },
  coin: { zh: "金币", en: "Gold" },
  gift: { zh: "礼物", en: "Gift" },
};

/** What everyone does there. */
export const crowdDoes = (say: FireSay): Mood => (say === "toast" || say === "newyear" ? "toast" : "cheer");

/** What there is to say tonight: to somebody, or to everyone (a birthday is there too: FireSheet.tsx asks whose); the season's own words only in their season. */
export function tonight(forOne: boolean, day = new Date()): FireSay[] {
  const d = (day.getMonth() + 1) * 100 + day.getDate();
  // (圣诞快乐 as long as the site wears its Christmas skin: shared/season.ts)
  const season: FireSay[] = [...(d >= 1217 && d <= 1229 ? (["xmas"] as const) : []), ...(d >= 1227 || d <= 103 || (d >= 201 && d <= 222) ? (["newyear"] as const) : [])];
  return forOne ? ["birthday", "congrats", "thanks", "welcome", ...season] : ["birthday", "toast", "congrats", "welcome", ...season];
}
