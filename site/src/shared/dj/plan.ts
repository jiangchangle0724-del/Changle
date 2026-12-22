/**
 * 打碟 · DJ 配歌 (Dec 21): someone says a few words about tonight, and the DJ has a list for it, played
 * whenever no song asked for waits. The rooms server's AI picks it (worker/aiSongs.ts); when it can't
 * (today's free uses gone, no answer), these rules do, from the words themselves: a list always comes.
 * Pure: the phones, the rooms server and the tests.
 */
import type { MoodKey } from "./moods";

/** The DJ's list for tonight, as the room keeps it (`n`: how many songs it started with). */
export type Plan = { name: { zh: string; en: string } | null; by: string; at: number; n: number; songs: [yt: string, t: string, a: string][] };

export const PLAN = {
  /** songs in a list, the fewest that are one, and the most the room keeps */
  songs: 8,
  least: 5,
  most: 12,
  /** what someone says, in characters */
  min: 2,
  max: 80,
  /** tonight's songs told to the AI, so it doesn't pick them again */
  played: 60,
  /** its name, in characters */
  name: 24,
} as const;

/** The kinds a song has (data/djSongs.ts): the moods the phones show, and the slow ones, for a dinner. */
export type Kind = MoodKey | "slow";

/** What people say, and the kinds of songs it means. */
const SAYS: [RegExp, Kind][] = [
  [/生日|寿星|birthday|b-?day/i, "bday"],
  [/圣诞|平安夜|christmas|xmas/i, "xmas"],
  [/跨年|元旦|新年前夜|new ?year|nye|countdown/i, "nye"],
  [/过年|春节|年夜饭|除夕|拜年|lunar|spring festival/i, "cny"],
  [/爸|妈|父母|长辈|老人|爷爷|奶奶|外公|外婆|叔叔|阿姨|怀旧|老歌|[678]0\s*后|[六七八]零后|parents?|mom|dad|grand|oldies|retro|classic/i, "old"],
  [/小孩|孩子|小朋友|宝宝|宝贝|全家|亲子|kids?\b|child|family/i, "kids"],
  [/粤语|广东话|香港|港乐|白话|canton|hong ?kong/i, "yue"],
  [/英文|老外|外国|洋人|鬼佬|english|western|canadian|coworkers?|colleagues?/i, "en"],
  [/k-?pop|韩[国流]|女团|男团|korean/i, "kpop"],
  [/对唱|情侣|两口子|约会|男女|duets?|couples?|date night/i, "duet"],
  [/嗨|热场|热闹|蹦|跳|炸|燃|疯|high|part(y|ies)|danc|hype|club|loud/i, "party"],
  [/唱|k\s*歌|ktv|麦霸|sing|karaoke/i, "ktv"],
  [/安静|聊|吃饭|边吃|饭局|放松|微醺|抒情|慢歌|温柔|浪漫|深夜|chill|quiet|dinner|mellow|slow|soft|romantic|sweet/i, "slow"],
];

const HAN = /\p{Script=Han}/u;
type Song = readonly [yt: string, t: string, a: string, moods: string];

/** The kinds of songs in what was said, as they're said; none: popular ones, then sing-alongs. */
export function moodsIn(words: string): Kind[] {
  const at = SAYS.flatMap(([re, m]) => {
    const i = words.search(re);
    return i < 0 ? [] : [[i, m] as const];
  }).sort((a, b) => a[0] - b[0]);
  const said = [...new Set(at.map((x) => x[1]))];
  if (!said.length) return ["hot", "ktv"];
  // (a party of one kind of guest still wants songs everyone knows)
  return said.length === 1 ? [...said, ["party", "ktv", "hot"].includes(said[0]) ? "hot" : "ktv"] : said;
}

/** Most songs a list has of a day's own. */
const FEW: Partial<Record<Kind, number>> = { bday: 1, xmas: 3, nye: 3, cny: 4 };

/** A list from the words alone: each kind that was said has its share, in that order; `zh`: the page's language goes first. */
export function planOf(songs: readonly Song[], words: string, zh: boolean, avoid: ReadonlySet<string> = new Set(), rand: () => number = Math.random): Song[] {
  const moods = moodsIn(words);
  // (a day's own songs only on that day; and one birthday song is a cake, four are a joke)
  const off = Object.keys(FEW).filter((k) => !moods.includes(k as Kind));
  const out: Song[] = [];
  const by = new Map<string, number>();
  const take = (mood: Kind | null, n: number) => {
    const pool = songs
      .filter((s) => !avoid.has(s[0]) && !out.includes(s) && !s[3].split(" ").some((k) => off.includes(k)) && (mood === null ? /\b(hot|ktv)\b/.test(s[3]) : s[3].split(" ").includes(mood)))
      .map((s) => ({ s, k: rand() + (mood === "en" || mood === "kpop" || mood === "yue" || HAN.test(s[1] + s[2]) === zh ? 0 : 1) }))
      .sort((a, b) => a.k - b.k);
    for (const { s } of pool) {
      if (n <= 0) break;
      if ((by.get(s[2]) ?? 0) >= 2) continue;
      by.set(s[2], (by.get(s[2]) ?? 0) + 1);
      out.push(s);
      n--;
    }
  };
  moods.forEach((m, i) => take(m, Math.min(FEW[m] ?? PLAN.songs, Math.ceil((PLAN.songs - out.length) / (moods.length - i)))));
  // (short of some: more of what was said, else what everyone knows)
  for (const m of moods) if (!FEW[m]) take(m, PLAN.songs - out.length);
  take(null, PLAN.songs - out.length);
  return out.slice(0, PLAN.songs);
}

const NAMES: Record<Kind, { zh: string; en: string }> = {
  hot: { zh: "今晚就听这些", en: "Tonight's hits" },
  xmas: { zh: "圣诞快乐局", en: "Christmas night" },
  nye: { zh: "跨年倒数局", en: "Countdown night" },
  cny: { zh: "过年热闹局", en: "New Year, all together" },
  bday: { zh: "寿星最大局", en: "Birthday night" },
  ktv: { zh: "人人都会唱", en: "Everyone sings" },
  party: { zh: "嗨到停不下来", en: "Up all night" },
  en: { zh: "英文金曲局", en: "All in English" },
  yue: { zh: "粤语老友局", en: "Cantopop night" },
  kpop: { zh: "K-pop 之夜", en: "K-pop night" },
  duet: { zh: "两个人唱的", en: "Songs for two" },
  slow: { zh: "慢慢听，慢慢聊", en: "Slow and sweet" },
  old: { zh: "爸妈也会唱", en: "Mom and Dad's hits" },
  kids: { zh: "一家老小局", en: "The whole family" },
};
/** What a list picked by the rules is called: after the first thing that was said. */
export const planName = (words: string) => NAMES[moodsIn(words)[0]];
