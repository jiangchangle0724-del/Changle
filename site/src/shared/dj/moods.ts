/**
 * 打碟 · 点歌台 (Dec 21): the moods its songs come in (data/djSongs.ts), one tap each, and which of them
 * a phone shows first: the season's own while it's on (圣诞, 跨年, 过年), then the page's language.
 * Pure: the phones and the tests.
 */
export type MoodKey = "hot" | "xmas" | "nye" | "cny" | "bday" | "ktv" | "party" | "en" | "yue" | "kpop" | "duet" | "old" | "kids";
export type DjMood = {
  key: MoodKey;
  zh: string;
  en: string;
  /** when it's on, month * 100 + day (both ends in it); left out: all year */
  from?: number;
  to?: number;
};

export const DJ_MOODS: DjMood[] = [
  { key: "hot", zh: "热门", en: "Hot now" },
  { key: "xmas", zh: "圣诞", en: "Christmas", from: 1201, to: 1226 },
  { key: "nye", zh: "跨年", en: "New Year", from: 1220, to: 102 },
  { key: "cny", zh: "过年", en: "Lunar New Year", from: 110, to: 220 },
  { key: "bday", zh: "生日", en: "Birthday" },
  { key: "ktv", zh: "必唱", en: "Sing along" },
  { key: "party", zh: "嗨歌", en: "Party" },
  { key: "en", zh: "英文", en: "English" },
  { key: "yue", zh: "粤语", en: "Cantonese" },
  { key: "kpop", zh: "K-pop", en: "K-pop" },
  { key: "duet", zh: "对唱", en: "Duets" },
  { key: "old", zh: "怀旧", en: "Oldies" },
  { key: "kids", zh: "全家", en: "Family" },
];

/** Whether a mood is in season on `month` (1 to 12) and `day`; one that runs over New Year too. */
export function inSeason(m: Pick<DjMood, "from" | "to">, month: number, day: number): boolean {
  if (m.from === undefined || m.to === undefined) return true;
  const d = month * 100 + day;
  return m.from <= m.to ? d >= m.from && d <= m.to : d >= m.from || d <= m.to;
}

/** The moods to show on a day, in order: in English, English before 粤语 and the rest as they are. */
export function moodsOn(month: number, day: number, zh: boolean): DjMood[] {
  const on = DJ_MOODS.filter((m) => inSeason(m, month, day));
  if (zh) return on;
  const first = on.filter((m) => m.key !== "en" && ["hot", "xmas", "nye", "cny", "bday"].includes(m.key));
  return [...first, ...on.filter((m) => m.key === "en"), ...on.filter((m) => !first.includes(m) && m.key !== "en")];
}

/** a mood with fewer songs than this isn't shown yet */
const FEW = 4;
/** Whether there are songs enough in a mood to show it. */
export const hasSongs = (all: readonly (readonly [string, string, string, string])[], mood: MoodKey) => all.filter((s) => s[3].split(" ").includes(mood)).length >= FEW;

const HAN = /\p{Script=Han}/u;
/** A song in Chinese, by its name and singer's (S.H.E's Super Star has no Chinese in either). */
export const inChinese = (t: string, a: string) => HAN.test(t + a) || a === "S.H.E";

/**
 * A mood's songs as a phone lists them, `turn` counting its 换一批: the page's own language first in 热门
 * and the like (an English page: English titles before Chinese ones), a different start each turn,
 * none twice.
 */
export function songsOf<S extends readonly [string, string, string, string]>(all: readonly S[], mood: MoodKey, zh: boolean, turn = 0, n = 12): S[] {
  const mine = all.filter((s) => s[3].split(" ").includes(mood));
  const same = (s: S) => inChinese(s[1], s[2]) === zh;
  const split = mood === "hot" || mood === "party" || mood === "bday" || mood === "kids" || mood === "duet" || mood === "ktv";
  const line = split ? [...mine.filter(same), ...mine.filter((s) => !same(s))] : mine;
  if (line.length <= n) return line;
  const at = (turn * n) % line.length;
  return [...line.slice(at), ...line.slice(0, at)].slice(0, n);
}
