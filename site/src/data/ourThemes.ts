import type { ListId } from "./records";

/**
 * 一人一首's questions: what the song everyone sneaks in has to be. Written to follow a name in both
 * languages, because that's how it is told when it comes out: "小美今年单曲循环最多的一首", "Mei's most-played
 * song of the year". `from`: songs to start from when nothing comes to mind (a record's, or this year's); a
 * phone in English gets that record's English twin ("ktv-en" for "ktv").
 */
export type OurTheme = {
  id: string;
  zh: string;
  /** where the Chinese breaks when it takes two lines (the poster's title): so many characters on the first */
  cut: number;
  en: string;
  from: ListId[] | "new";
  /** asked first in these days: [month, day] to [month, day]; `only`: and at no other time */
  days?: [[number, number], [number, number]];
  only?: boolean;
  /** not with 全家模式 on */
  grown?: boolean;
};

export const OUR_THEMES: OurTheme[] = [
  { id: "year", zh: "今年单曲循环最多的一首", cut: 6, en: "most-played song of the year", from: "new", days: [[12, 1], [1, 15]] },
  { id: "ktv", zh: "去 KTV 一定会点的一首", cut: 6, en: "go-to karaoke song", from: ["ktv"] },
  { id: "teased", zh: "说出来会被笑的一首", cut: 3, en: "guilty pleasure", from: ["viral", "gold", "throwback"] },
  { id: "school", zh: "上学那会儿天天听的一首", cut: 5, en: "school-days song", from: ["y2k", "throwback"] },
  { id: "shower", zh: "洗澡的时候会唱的一首", cut: 5, en: "shower song", from: ["hits"] },
  { id: "midnight", zh: "跨年零点最想听的一首", cut: 4, en: "New Year's midnight song", from: ["nye"], days: [[12, 26], [1, 1]], only: true },
  { id: "person", zh: "一听就想起一个人的一首", cut: 5, en: "song about one special person", from: ["love", "ktv"] },
  { id: "drive", zh: "开车一定要放的一首", cut: 4, en: "driving song", from: ["throwback", "hits"] },
  { id: "home", zh: "一听就想家的一首", cut: 3, en: "song that sounds like home", from: ["gold", "canto", "throwback"] },
  { id: "breakup", zh: "失恋的时候循环的一首", cut: 5, en: "breakup song", from: ["love", "ktv"], grown: true },
  { id: "dance", zh: "一响就想跳舞的一首", cut: 3, en: "dance-floor song", from: ["kpop", "viral", "throwback"] },
  { id: "parents", zh: "爸妈最爱放的一首", cut: 2, en: "parents' favorite", from: ["gold", "canto", "throwback"] },
  { id: "rain", zh: "下雨天最想听的一首", cut: 3, en: "rainy-day song", from: ["love", "canto", "ktv"] },
  { id: "everyone", zh: "觉得在座都会唱的一首", cut: 4, en: "surefire sing-along", from: ["hits"] },
  { id: "fan", zh: "追星的时候最爱的一首", cut: 5, en: "fan-days favorite", from: ["kpop", "y2k"] },
  { id: "wedding", zh: "婚礼上想放的一首", cut: 3, en: "wedding song", from: ["love"] },
  { id: "screen", zh: "看剧看电影爱上的一首", cut: 5, en: "favorite movie or TV song", from: ["screen"] },
  { id: "gym", zh: "运动的时候放的一首", cut: 5, en: "workout song", from: ["viral", "y2k", "kpop"] },
  { id: "wake", zh: "能把自己叫起床的一首", cut: 4, en: "wake-up song", from: ["throwback", "viral"] },
  { id: "tell", zh: "最想让大家听一遍的一首", cut: 5, en: "must-hear song", from: "new" },
  { id: "kid", zh: "小时候会唱的第一首", cut: 3, en: "first song learned by heart", from: ["kids", "gold"] },
  { id: "xmas", zh: "圣诞节一定要放的一首", cut: 3, en: "Christmas song", from: ["xmas"], days: [[12, 20], [12, 25]], only: true },
  { id: "cny", zh: "过年一定要放的一首", cut: 2, en: "Lunar New Year song", from: ["cny"], days: [[1, 20], [2, 20]], only: true },
];

export const themeBy = (id: string) => OUR_THEMES.find((t) => t.id === id) ?? OUR_THEMES[0];

const inDays = (t: OurTheme, d: Date) => {
  if (!t.days) return false;
  const [[m1, d1], [m2, d2]] = t.days;
  const n = (d.getMonth() + 1) * 100 + d.getDate();
  const [from, to] = [m1 * 100 + d1, m2 * 100 + d2];
  return from <= to ? n >= from && n <= to : n >= from || n <= to;
};

/** The questions as they come round today: the season's first, then the rest in their order, the ones asked lately at the end. */
export function themesFor(today: Date, asked: readonly string[] = [], family = false): OurTheme[] {
  const open = OUR_THEMES.filter((t) => (!t.only || inDays(t, today)) && !(family && t.grown));
  const first = open.filter((t) => inDays(t, today));
  const all = [...first, ...open.filter((t) => !first.includes(t))];
  const late = (t: OurTheme) => asked.indexOf(t.id);
  return [...all.filter((t) => late(t) < 0), ...all.filter((t) => late(t) >= 0).sort((a, b) => late(a) - late(b))];
}

/** For showing: "most-played" stays on one line. */
export const unbroken = (s: string) => s.replace(/(\w)-(?=\w)/g, "$1-\u2060");

/** How it's told: to whoever is picking ("你今年…", "Your…"), or of someone ("小美今年…", "Mei's…"). */
export const themeOf = (t: OurTheme, name: string | null, zh: boolean) => {
  if (zh) return name === null ? `你${t.zh}` : /[A-Za-z0-9]$/.test(name) || /^[A-Za-z]/.test(t.zh) ? `${name} ${t.zh}` : `${name}${t.zh}`;
  return name === null ? `Your ${t.en}` : `${name}'s ${t.en}`;
};
