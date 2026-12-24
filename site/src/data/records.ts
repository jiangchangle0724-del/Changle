/**
 * 猜歌名's crate (Dec 21 2026): every way to play is a record on the shelf. Most are hand-picked lists of
 * songs a whole table knows (scripts/records/*.txt; which songs: recordIds.ts), because a song nobody has
 * heard is no game. The rest open what the game always had: one singer's songs, a mix of your own, today's
 * charts, the world classics, the built-in tunes that need no internet, and your own music app.
 *
 * Small on purpose: the setup screen, the TV and the rooms server all read it.
 */
export type RecordId =
  | "daily" | "hits" | "xmas" | "nye" | "cny" | "ktv" | "en" | "viral" | "y2k" | "love" | "throwback" | "canto" | "gold" | "kpop" | "jpop" | "screen" | "kids" | "vpop"
  | "ours" | "singer" | "world" | "classic" | "mix" | "box" | "own";

export type Rec = {
  id: RecordId;
  zh: string;
  en: string;
  /** one line under the name: who and what is on it */
  sub: { zh: string; en: string };
  /** the sleeve's colour, and a second one it runs into */
  gel: string;
  deep: string;
  /** its toy (public/art/v1/record, label) when it isn't named after the record */
  art?: string;
  /** what it plays: a hand-picked list ("#id"), another pool, the built-in tunes, the players' own music app, or a song from each of them */
  pool?: string;
  kind?: "melody" | "own" | "singer" | "mix" | "daily" | "ours";
  /** in the year's days it goes up front: [month, day] to [month, day] */
  season?: [[number, number], [number, number]];
  /** a new way to play: a sticker on its sleeve till this day */
  newUntil?: string;
};

export const CRATE: Rec[] = [
  { id: "hits", zh: "人人会唱", en: "Everybody Knows", sub: { zh: "周杰伦、五月天、Taylor Swift，前奏一响就想喊", en: "Jay Chou to Taylor Swift: the ones the whole table shouts" }, gel: "#b072ff", deep: "#5a2bd1" },
  { id: "ours", zh: "一人一首", en: "Our Mixtape", sub: { zh: "每人偷偷放一首，先猜歌名，再猜是谁放的", en: "Everyone sneaks one in. Name it, then guess whose it is" }, gel: "#ffe3b3", deep: "#a2338f", kind: "ours", newUntil: "2027-01-22" },
  { id: "daily", zh: "今日唱片", en: "Today's Record", sub: { zh: "每天五首，全世界都一样，比比谁分高", en: "Five songs a day, the same for everyone" }, gel: "#ff8a6b", deep: "#c2334d", kind: "daily" },
  { id: "xmas", zh: "圣诞", en: "Christmas", sub: { zh: "All I Want for Christmas、Last Christmas、圣诞结", en: "All I Want for Christmas, Last Christmas and friends" }, gel: "#4be38f", deep: "#0b7a55", season: [[12, 1], [12, 27]] },
  { id: "nye", zh: "跨年", en: "New Year's Eve", sub: { zh: "派对动物、Dancing Queen、倒数，唱到零点", en: "Dancing Queen, Firework, 派对动物: till midnight" }, gel: "#8fb0ff", deep: "#231a78", season: [[12, 20], [1, 3]] },
  { id: "cny", zh: "新年", en: "Lunar New Year", sub: { zh: "恭喜发财、好运来、财神到", en: "The songs of every New Year's table" }, gel: "#ff5a5f", deep: "#b3122e", season: [[1, 10], [2, 25]] },
  { id: "ktv", zh: "KTV 必点", en: "KTV Night", sub: { zh: "晴天、十年、泡沫、突然好想你", en: "The Mandarin ones everyone queues up" }, gel: "#ff5fa2", deep: "#b01c74" },
  { id: "en", zh: "欧美大热", en: "Pop Hits", sub: { zh: "Ed Sheeran、Adele、Bruno Mars、Taylor Swift", en: "Ed Sheeran, Adele, Bruno Mars, Taylor Swift" }, gel: "#ff8c42", deep: "#c23a1e" },
  { id: "viral", zh: "刷屏神曲", en: "Viral Hits", sub: { zh: "孤勇者、科目三、APT.，刷视频天天听到", en: "Stuck in every short video" }, gel: "#2ed3d9", deep: "#0c6f8f" },
  { id: "y2k", zh: "千禧金曲", en: "Mandopop 2000s", sub: { zh: "双截棍、Super Star、日不落，80 后 90 后的青春", en: "Jay Chou, S.H.E, Jolin: the 2000s" }, gel: "#31b9ff", deep: "#1a56c4" },
  { id: "love", zh: "情歌", en: "Love Songs", sub: { zh: "告白气球、小幸运、Perfect、All of Me", en: "Perfect, All of Me, 小幸运" }, gel: "#ff9cc5", deep: "#d13a7d" },
  { id: "throwback", zh: "欧美老歌", en: "Throwbacks", sub: { zh: "Queen、ABBA、Backstreet Boys，60 到 90 年代", en: "Queen, ABBA, Backstreet Boys: the 60s to the 90s" }, gel: "#f5df3b", deep: "#c2760c" },
  { id: "canto", zh: "港乐经典", en: "Cantopop", sub: { zh: "海阔天空、千千阙歌、富士山下", en: "Beyond, Leslie Cheung, Eason Chan" }, gel: "#ff6b5e", deep: "#a11645" },
  { id: "gold", zh: "爸妈金曲", en: "Mum & Dad's Songs", sub: { zh: "月亮代表我的心、冬天里的一把火、小芳", en: "The ones your parents will win" }, gel: "#ffb82e", deep: "#b3541a" },
  { id: "kpop", zh: "K-Pop", en: "K-Pop", sub: { zh: "BLACKPINK、BIGBANG、少女时代、NewJeans", en: "BLACKPINK, BTS, BIGBANG, NewJeans" }, gel: "#e765f0", deep: "#7a2bc2" },
  { id: "jpop", zh: "日语和动漫", en: "J-Pop & Anime", sub: { zh: "残酷天使的行动纲领、红莲华、First Love", en: "Evangelion, Demon Slayer, First Love" }, gel: "#ffa3c7", deep: "#6b4be0" },
  { id: "screen", zh: "影视金曲", en: "Film & TV", sub: { zh: "上海滩、好汉歌、Let It Go、泰坦尼克", en: "Titanic, Frozen, 上海滩" }, gel: "#ff5a6e", deep: "#7a1440" },
  { id: "kids", zh: "儿歌动画", en: "Kids & Cartoons", sub: { zh: "两只老虎、Baby Shark、冰雪奇缘，全家一起玩", en: "Baby Shark, Frozen, Moana: for the whole family" }, gel: "#b6e83a", deep: "#2f9b4e" },
  { id: "singer", zh: "歌手专场", en: "One Singer", sub: { zh: "周杰伦、Taylor Swift、Beyond，两百位随你挑", en: "Pick from 200 singers: only their songs" }, gel: "#ffcf6b", deep: "#a14be0", kind: "singer" },
  { id: "world", zh: "今日全球榜", en: "Today's Charts", sub: { zh: "今天各国排行榜上的歌", en: "What the world is playing today" }, gel: "#5b9bff", deep: "#2c3bc2", pool: "global:any" },
  { id: "vpop", zh: "越南语", en: "V-Pop", sub: { zh: "Sơn Tùng M-TP、See Tình", en: "Sơn Tùng M-TP, See Tình" }, gel: "#22d3a6", deep: "#0a6b6b" },
  { id: "classic", zh: "世界名曲", en: "World Classics", sub: { zh: "致爱丽丝、四季、蓝色多瑙河", en: "Für Elise, The Four Seasons, The Blue Danube" }, gel: "#8c86ff", deep: "#33279b", pool: "world:any" },
  { id: "mix", zh: "自己调一张", en: "Mix Your Own", sub: { zh: "语言、类别、年代自己选，一万多首", en: "Any languages, styles and decades, from 10,000 songs" }, gel: "#4be38f", deep: "#127a6a", kind: "mix" },
  { id: "box", zh: "八音盒", en: "Music Box", sub: { zh: "生日快乐、茉莉花、欢乐颂，没网也能玩", en: "Tunes everyone knows. Works with no internet" }, gel: "#8c86ff", deep: "#4b35b5", kind: "melody" },
  { id: "own", zh: "放你自己的歌", en: "Your Own Music", sub: { zh: "用你的音乐 App 放歌，这里管抢答和计分", en: "Play from your own app: this is the buzzers and the score" }, gel: "#b6b4d0", deep: "#3b3570", kind: "own" },
];

/** A record's line as it's shown: a name or a title in Latin letters isn't cut in two at the end of a line (Taylor Swift). */
export const isNewRec = (r: Rec, d = new Date()) => !!r.newUntil && d.toISOString().slice(0, 10) < r.newUntil;

export const subOf = (r: Rec, zh: boolean) => (zh ? r.sub.zh.replace(/([A-Za-z]) (?=[A-Za-z])/g, "$1\u00a0") : r.sub.en);

export const REC = Object.fromEntries(CRATE.map((r) => [r.id, r])) as Record<RecordId, Rec>;

/** Hand-picked lists: the pool "#<id>" is one of them. */
export const LISTS = ["hits", "xmas", "nye", "cny", "ktv", "en", "viral", "y2k", "love", "throwback", "canto", "gold", "kpop", "jpop", "screen", "kids", "vpop"] as const;
export type ListId = (typeof LISTS)[number];
export const isList = (id: string): id is ListId => (LISTS as readonly string[]).includes(id);

/** What a record plays, as a pool. */
export const poolOfRec = (r: Rec): string | null => r.pool ?? (isList(r.id) ? `#${r.id}` : null);

/** The record a game is playing, from its mode and pool (any mix is "mix", any singer "singer"). */
export function recOf(mode: "songs" | "melody" | "dj" | "pads", pool: string): Rec {
  if (mode === "melody") return REC.box;
  if (mode === "dj" || mode === "pads") return REC.own;
  if (pool.startsWith("#")) return REC[pool.slice(1) as RecordId] ?? REC.hits;
  if (pool.startsWith("@")) return REC.singer;
  return CRATE.find((r) => r.pool === pool) ?? REC.mix;
}

/** Whether a record is in season on this day. */
export function inSeason(r: Rec, d: Date): boolean {
  if (!r.season) return false;
  const [[m1, d1], [m2, d2]] = r.season;
  const n = (d.getMonth() + 1) * 100 + d.getDate();
  const [from, to] = [m1 * 100 + d1, m2 * 100 + d2];
  return from <= to ? n >= from && n <= to : n >= from || n <= to; // (跨年 runs over into January)
}

/** The record a phone opens at: the one everybody knows. */
export const firstRec = (zh: boolean): RecordId => (zh ? "hits" : "en");
/** English phones flip through these first. */
const EN_FIRST: RecordId[] = ["en", "daily", "throwback", "kpop", "screen", "love", "singer", "jpop", "kids", "world", "hits", "ktv", "viral"];

/**
 * The shelf as this phone sees it: it opens at the one everybody knows, with a record on either side of
 * it, then the season's; a season gone by is left out. On its left: a song from each of them, where there
 * are enough of them to guess whose (`group`), else today's, which is for one.
 */
export function shelf(zh: boolean, d: Date, daily = true, group = false): Rec[] {
  const first = REC[firstRec(zh)];
  const list = zh ? CRATE : [...EN_FIRST.map((id) => REC[id]), ...CRATE.filter((r) => !EN_FIRST.includes(r.id))];
  const open = list.filter((r) => r !== first && (!r.season || inSeason(r, d)) && (daily || r.kind !== "daily") && (group || r.kind !== "ours"));
  const now = open.filter((r) => r.season);
  const rest = open.filter((r) => !r.season);
  const left = rest.find((r) => r.kind === (group ? "ours" : "daily")) ?? rest[0];
  return [left, first, ...now, ...rest.filter((r) => r !== left)];
}

/** Where a record's toy lives: on its sleeve, and small on its label. (The two New Years have the ones of the home page.) */
const ofHome = (r: Rec) => r.id === "cny" || r.id === "nye";
export const sleeveArt = (r: Rec) => `/art/v1/${ofHome(r) ? `hero/${r.id}` : `record/${r.art ?? r.id}`}.webp`;
export const labelArt = (r: Rec) => `/art/v1/${ofHome(r) ? `thumb/${r.id}` : `label/${r.art ?? r.id}`}.webp`;
