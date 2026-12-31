/**
 * 猜歌名's crate (Dec 21 2026): every way to play is a record on the shelf. Most are hand-picked lists of
 * songs a whole table knows (scripts/records/*.txt; which songs: recordIds.ts), because a song nobody has
 * heard is no game. The rest open what the game always had: one singer's songs, a mix of your own, today's
 * charts, the world classics, the built-in tunes that need no internet, and your own music app.
 *
 * Whose songs they are depends on the phone (Dec 30: somebody who reads no Chinese put on Everybody Knows
 * and got songs only a Chinese table knows). So the ones named after an occasion or a feeling come twice,
 * "hits" and "hits-en", with names that say so in both languages: a phone has its own language's up front,
 * the C-Pop ones wait at the end of an English shelf, and `both` is what the two of them grew up with.
 *
 * Small on purpose: the setup screen, the TV and the rooms server all read it.
 */
export type RecordId =
  | "daily" | "hits" | "xmas" | "nye" | "cny" | "ktv" | "en" | "viral" | "y2k" | "love" | "throwback" | "canto" | "gold" | "kpop" | "jpop" | "screen" | "kids" | "vpop" | "both"
  | "hits-en" | "ktv-en" | "y2k-en" | "viral-en" | "love-en" | "screen-en" | "kids-en" | "xmas-en" | "nye-en" | "world-en" | "classic-en"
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
  /** who knows these songs: one language's record (none: anybody's) */
  of?: "zh" | "en";
};

export const CRATE: Rec[] = [
  { id: "hits", zh: "人人会唱", en: "C-Pop Hits", sub: { zh: "周杰伦、五月天、Taylor Swift，前奏一响就想喊", en: "Jay Chou, Mayday, Taylor Swift: what a Chinese table shouts" }, gel: "#b072ff", deep: "#5a2bd1", of: "zh" },
  { id: "hits-en", zh: "欧美人人会唱", en: "Everybody Knows", sub: { zh: "Queen、ABBA、Taylor Swift，说英文的一桌都会", en: "Queen, ABBA, Taylor Swift: the ones the whole room shouts" }, gel: "#b072ff", deep: "#5a2bd1", art: "hits", of: "en" },
  { id: "ours", zh: "一人一首", en: "Our Mixtape", sub: { zh: "每人偷偷放一首，先猜歌名，再猜是谁放的", en: "Everyone sneaks one in. Name it, then guess whose it is" }, gel: "#ffe3b3", deep: "#a2338f", kind: "ours", newUntil: "2027-01-22" },
  { id: "daily", zh: "今日唱片", en: "Today's Record", sub: { zh: "每天五首，全世界都一样，比比谁分高", en: "Five songs a day, the same for everyone" }, gel: "#ff8a6b", deep: "#c2334d", kind: "daily" },
  { id: "xmas", zh: "圣诞", en: "Christmas in Asia", sub: { zh: "All I Want for Christmas、Last Christmas、圣诞结", en: "Last Christmas, Mariah, and a few Chinese and Japanese ones" }, gel: "#4be38f", deep: "#0b7a55", season: [[12, 1], [12, 27]], of: "zh" },
  { id: "xmas-en", zh: "英文圣诞歌", en: "Christmas", sub: { zh: "Mariah Carey、Wham!、Jingle Bells", en: "All I Want for Christmas, Last Christmas and friends" }, gel: "#4be38f", deep: "#0b7a55", art: "xmas", season: [[12, 1], [12, 27]], of: "en" },
  { id: "nye", zh: "跨年", en: "C-Pop NYE Party", sub: { zh: "派对动物、Dancing Queen、倒数，唱到零点", en: "Mayday, G.E.M. and Dancing Queen: till midnight" }, gel: "#8fb0ff", deep: "#231a78", art: "home/nye", season: [[12, 20], [1, 3]], of: "zh" },
  { id: "nye-en", zh: "英文跨年歌", en: "New Year's Eve", sub: { zh: "Dancing Queen、Firework、友谊地久天长", en: "Dancing Queen, Firework, Auld Lang Syne: till midnight" }, gel: "#8fb0ff", deep: "#231a78", art: "home/nye", season: [[12, 20], [1, 3]], of: "en" },
  { id: "cny", zh: "新年", en: "Lunar New Year", sub: { zh: "恭喜发财、好运来、财神到", en: "The Chinese songs of every New Year's table" }, gel: "#ff5a5f", deep: "#b3122e", art: "home/cny", season: [[1, 10], [2, 25]], of: "zh" },
  { id: "ktv", zh: "KTV 必点", en: "C-Pop Karaoke", sub: { zh: "晴天、十年、泡沫、突然好想你", en: "The Mandarin ones everyone queues up" }, gel: "#ff5fa2", deep: "#b01c74", of: "zh" },
  { id: "ktv-en", zh: "英文 K 歌", en: "Karaoke Night", sub: { zh: "Don't Stop Believin'、Mr. Brightside", en: "Don't Stop Believin', Sweet Caroline, Mr. Brightside" }, gel: "#ff5fa2", deep: "#b01c74", art: "ktv", of: "en" },
  { id: "en", zh: "欧美大热", en: "Pop Hits", sub: { zh: "Ed Sheeran、Adele、Bruno Mars、Taylor Swift", en: "Ed Sheeran, Adele, Bruno Mars, Taylor Swift" }, gel: "#ff8c42", deep: "#c23a1e", of: "en" },
  { id: "both", zh: "中外都会", en: "Common Ground", sub: { zh: "Shape of You、昨日重现、Let It Go，外国朋友也会唱", en: "English songs your Chinese friends grew up with too" }, gel: "#ff7ab8", deep: "#3f3bd6" },
  { id: "viral", zh: "刷屏神曲", en: "Viral in China", sub: { zh: "孤勇者、科目三、APT.，刷视频天天听到", en: "Stuck in every Chinese short video" }, gel: "#2ed3d9", deep: "#0c6f8f", of: "zh" },
  { id: "viral-en", zh: "TikTok 神曲", en: "Viral Hits", sub: { zh: "APT.、Espresso，TikTok 天天听到", en: "APT., Espresso, Never Gonna Give You Up: stuck in your feed" }, gel: "#2ed3d9", deep: "#0c6f8f", art: "viral", of: "en" },
  { id: "y2k", zh: "千禧金曲", en: "Mandopop 2000s", sub: { zh: "双截棍、Super Star、日不落，80 后 90 后的青春", en: "Jay Chou, S.H.E, Jolin Tsai: the 2000s in Chinese" }, gel: "#31b9ff", deep: "#1a56c4", of: "zh" },
  { id: "y2k-en", zh: "欧美千禧", en: "The 2000s", sub: { zh: "Britney、Usher、Avril、Rihanna", en: "Britney, Usher, Avril, Rihanna: burned onto every CD" }, gel: "#31b9ff", deep: "#1a56c4", art: "y2k", of: "en" },
  { id: "love", zh: "情歌", en: "C-Pop Love Songs", sub: { zh: "告白气球、小幸运、Perfect、All of Me", en: "Jay Chou, Hebe Tien, and a few in English" }, gel: "#ff9cc5", deep: "#d13a7d", of: "zh" },
  { id: "love-en", zh: "英文情歌", en: "Love Songs", sub: { zh: "Perfect、All of Me、Hello", en: "Perfect, All of Me, Can't Help Falling in Love" }, gel: "#ff9cc5", deep: "#d13a7d", art: "love", of: "en" },
  { id: "throwback", zh: "欧美老歌", en: "Throwbacks", sub: { zh: "Queen、ABBA、Backstreet Boys，60 到 90 年代", en: "Queen, ABBA, Backstreet Boys: the 60s to the 90s" }, gel: "#f5df3b", deep: "#c2760c", of: "en" },
  { id: "canto", zh: "港乐经典", en: "Cantopop", sub: { zh: "海阔天空、千千阙歌、富士山下", en: "Beyond, Leslie Cheung, Eason Chan" }, gel: "#ff6b5e", deep: "#a11645", of: "zh" },
  { id: "gold", zh: "爸妈金曲", en: "Chinese Oldies", sub: { zh: "月亮代表我的心、冬天里的一把火、小芳", en: "Teresa Teng and friends: Chinese parents win this one" }, gel: "#ffb82e", deep: "#b3541a", of: "zh" },
  { id: "kpop", zh: "K-Pop", en: "K-Pop", sub: { zh: "BLACKPINK、BIGBANG、少女时代、NewJeans", en: "BLACKPINK, BTS, BIGBANG, NewJeans" }, gel: "#e765f0", deep: "#7a2bc2" },
  { id: "jpop", zh: "日语和动漫", en: "J-Pop & Anime", sub: { zh: "残酷天使的行动纲领、红莲华、First Love", en: "Evangelion, Demon Slayer, First Love" }, gel: "#ffa3c7", deep: "#6b4be0" },
  { id: "screen", zh: "影视金曲", en: "Chinese Film & TV", sub: { zh: "上海滩、好汉歌、Let It Go、泰坦尼克", en: "The Bund to Titanic: what Chinese screens played" }, gel: "#ff5a6e", deep: "#7a1440", of: "zh" },
  { id: "screen-en", zh: "欧美影视", en: "Film & TV", sub: { zh: "泰坦尼克、冰雪奇缘、老友记", en: "Titanic, Frozen, Rocky, Friends" }, gel: "#ff5a6e", deep: "#7a1440", art: "screen", of: "en" },
  { id: "kids", zh: "儿歌动画", en: "Chinese Kids' Songs", sub: { zh: "两只老虎、Baby Shark、冰雪奇缘，全家一起玩", en: "Chinese nursery rhymes, Baby Shark and Frozen" }, gel: "#b6e83a", deep: "#2f9b4e", of: "zh" },
  { id: "kids-en", zh: "英文儿歌动画", en: "Kids & Cartoons", sub: { zh: "Baby Shark、冰雪奇缘、海洋奇缘", en: "Baby Shark, Frozen, Moana: for the whole family" }, gel: "#b6e83a", deep: "#2f9b4e", art: "kids", of: "en" },
  { id: "singer", zh: "歌手专场", en: "One Singer", sub: { zh: "周杰伦、Taylor Swift、Beyond，两百位随你挑", en: "Pick from 200 singers: only their songs" }, gel: "#ffcf6b", deep: "#a14be0", kind: "singer" },
  { id: "world", zh: "今日全球榜", en: "World Charts", sub: { zh: "今天各国排行榜上的歌", en: "Today's charts from Taipei to Paris, in every language" }, gel: "#5b9bff", deep: "#2c3bc2", pool: "global:any" },
  { id: "world-en", zh: "今日英美榜", en: "Today's Charts", sub: { zh: "今天美国、加拿大、英国、澳洲榜上的英文歌", en: "On the charts today in Canada, the US, the UK and Australia" }, gel: "#5b9bff", deep: "#2c3bc2", art: "world", pool: "top:any", of: "en" },
  { id: "vpop", zh: "越南语", en: "V-Pop", sub: { zh: "Sơn Tùng M-TP、See Tình", en: "Sơn Tùng M-TP, See Tình" }, gel: "#22d3a6", deep: "#0a6b6b" },
  { id: "classic", zh: "世界名曲", en: "Classics, East & West", sub: { zh: "致爱丽丝、四季、蓝色多瑙河", en: "Für Elise, The Blue Danube, and China's own" }, gel: "#8c86ff", deep: "#33279b", pool: "world:any" },
  { id: "classic-en", zh: "西方名曲", en: "World Classics", sub: { zh: "致爱丽丝、天鹅湖、蓝色多瑙河", en: "Für Elise, Swan Lake, The Blue Danube" }, gel: "#8c86ff", deep: "#33279b", art: "classic", of: "en" },
  { id: "mix", zh: "自己调一张", en: "Mix Your Own", sub: { zh: "语言、类别、年代自己选，一万多首", en: "Any languages, styles and decades, from 10,000 songs" }, gel: "#4be38f", deep: "#127a6a", kind: "mix" },
  { id: "box", zh: "八音盒", en: "Music Box", sub: { zh: "生日快乐、茉莉花、欢乐颂，没网也能玩", en: "Tunes everyone knows. Works with no internet" }, gel: "#8c86ff", deep: "#4b35b5", kind: "melody" },
  { id: "own", zh: "放你自己的歌", en: "Your Own Music", sub: { zh: "用你的音乐 App 放歌，这里管抢答和计分", en: "Play from your own app: this is the buzzers and the score" }, gel: "#b6b4d0", deep: "#3b3570", kind: "own" },
];

export const isNewRec = (r: Rec, d = new Date()) => !!r.newUntil && d.toISOString().slice(0, 10) < r.newUntil;

/** A record's line as it's shown: a name or a title in Latin letters isn't cut in two at the end of a line (Taylor Swift). */
export const subOf = (r: Rec, zh: boolean) => (zh ? r.sub.zh.replace(/([A-Za-z]) (?=[A-Za-z])/g, "$1\u00a0") : r.sub.en);

export const REC = Object.fromEntries(CRATE.map((r) => [r.id, r])) as Record<RecordId, Rec>;

/** Hand-picked lists: the pool "#<id>" is one of them. */
export const LISTS = [
  "hits", "xmas", "nye", "cny", "ktv", "en", "viral", "y2k", "love", "throwback", "canto", "gold", "kpop", "jpop", "screen", "kids", "vpop", "both",
  "hits-en", "ktv-en", "y2k-en", "viral-en", "love-en", "screen-en", "kids-en", "xmas-en", "nye-en", "classic-en",
] as const;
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

/** Who's at a table, by what their phones read: all Chinese, none of them, or some of each. */
export type Reads = "zh" | "en" | "both";
/** The record everybody knows, for a phone in this language or a table of both: what a game opens at. */
export const firstRec = (r: Reads | boolean): RecordId => (r === "both" ? "both" : r === true || r === "zh" ? "hits" : "hits-en");

/** The same record for the other language, where there is one: 人人会唱 is Everybody Knows once the page turns to English. */
export const twinOf = (id: RecordId, zh: boolean): RecordId => {
  const twin = (zh ? id.replace(/-en$/, "") : `${id}-en`) as RecordId;
  return REC[twin] ? twin : id;
};

/** What a phone that reads no Chinese flips through, in this order; what isn't here it only sees when a table puts it on. */
const EN_SHELF: RecordId[] = [
  "hits-en", "ours", "daily", "xmas-en", "nye-en", "en", "throwback", "ktv-en", "kpop", "screen-en", "love-en", "y2k-en", "viral-en", "singer", "world-en", "kids-en", "jpop", "box", "classic-en", "mix", "own", "both",
  "cny", "hits", "ktv", "y2k", "canto", "viral", "gold", "vpop", "world",
];
/** What a phone also reads (its second language, or one we don't have the site in) brings that record up front. */
const HOME: [RegExp, RecordId][] = [
  [/^(yue|zh-(hk|mo|hant-hk|hant-mo))/i, "canto"],
  [/^zh/i, "hits"],
  [/^ko/i, "kpop"],
  [/^ja/i, "jpop"],
  [/^vi/i, "vpop"],
];
export const homeRecs = (reads: readonly string[]): RecordId[] => [...new Set(reads.flatMap((l) => HOME.find(([re]) => re.test(l))?.[1] ?? []))];

export type ShelfOf = {
  /** today's record is there (it's for one) */
  daily?: boolean;
  /** enough of them to guess whose song it was */
  group?: boolean;
  /** at a table: some of its phones may be in the other language, so what both know comes early */
  table?: boolean;
  /** this record has to be there: somebody whose phone is in another language put it on */
  on?: RecordId;
  /** the languages the phone reads (navigator.languages) */
  reads?: readonly string[];
};
/**
 * The shelf as this phone sees it: it opens at the one everybody knows, with a record on either side of
 * it, then the season's; a season gone by is left out. On its left: a song from each of them, where there
 * are enough of them to guess whose (`group`), else today's, which is for one.
 */
export function shelf(zh: boolean, d: Date, { daily = true, group = false, table = false, on, reads = [] }: ShelfOf = {}): Rec[] {
  const first = REC[firstRec(zh)];
  // (whose they are: an English phone's own list says; a Chinese one has all but the English twins of its own)
  const twins = new Set(CRATE.filter((r) => r.id.endsWith("-en")).map((r) => r.id));
  const list = zh ? CRATE.filter((r) => !twins.has(r.id)) : EN_SHELF.map((id) => REC[id]);
  const open = list.filter((r) => r !== first && (!r.season || inSeason(r, d)) && (daily || r.kind !== "daily") && (group || r.kind !== "ours"));
  const left = open.find((r) => r.kind === (group ? "ours" : "daily")) ?? open.find((r) => !r.season)!;
  const near = [
    ...open.filter((r) => r.season && (zh || r.of !== "zh")),
    ...(table ? [REC.both] : []),
    ...homeRecs(reads).map((id) => REC[id]),
  ].filter((r) => r !== first && r !== left);
  const all = [...new Set([left, first, ...near, ...open])];
  if (on && !all.includes(REC[on])) all.splice(2, 0, REC[on]);
  return all;
}

/** A record a mixed table can't all sing along to: one language's own. (`zh`: the phone of whoever is choosing.) */
export const oneSided = (r: Rec, zh: boolean) => r.of === (zh ? "zh" : "en");

/** Where a record's toy lives: on its sleeve, and small on its label. (`home/`: one of the home page's own.) */
const toy = (r: Rec, home: "hero" | "thumb", ours: "record" | "label") => (r.art?.startsWith("home/") ? `/art/v1/${home}/${r.art.slice(5)}.webp` : `/art/v1/${ours}/${r.art ?? r.id}.webp`);
export const sleeveArt = (r: Rec) => toy(r, "hero", "record");
export const labelArt = (r: Rec) => toy(r, "thumb", "label");
