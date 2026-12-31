/**
 * 打碟 · DJ Booth: YouTube's links and search answers, read the same way by the phones and the rooms
 * server (worker/youtube.ts). Whole songs play on the big screen in YouTube's own player, never
 * downloaded (Steve on Nov 2; his plan's 观众点歌).
 */
/** (`s`: how long it is, in seconds, when YouTube said) */
export type YtHit = { id: string; t: string; a: string; s?: number };

/** A YouTube video id: 11 of letters, digits, - and _. */
export const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** The link in what was pasted: all of it, or the first one with words round it (an app's share text). */
const linkIn = (text: string) => /https?:\/\/[^\s"'<>，。、）)】]+/i.exec(text)?.[0] ?? text.trim();

/** The video id in a YouTube link (watch, youtu.be, shorts, embed, music.youtube.com), or null. */
export function ytIdOf(text: string): string | null {
  const s = linkIn(text);
  if (YT_ID.test(s)) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
      if (m) id = m[2];
    }
  }
  return id && YT_ID.test(id) ? id : null;
}

/** A YouTube playlist's id (导入歌单, Steve on Dec 2). */
export const YT_LIST = /^[A-Za-z0-9_-]{12,64}$/;

/**
 * The playlist in a YouTube link: …/playlist?list=, or a link with `list=` and no video in it
 * (music.youtube.com too); null for anything else, and for a mix YouTube makes for one person (RD…:
 * nobody else can read it).
 */
export function ytListOf(text: string): string | null {
  const s = linkIn(text);
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  if (host !== "youtube.com" || u.searchParams.get("v")) return null;
  const id = u.searchParams.get("list");
  return id && YT_LIST.test(id) && !/^RD/.test(id) ? id : null;
}

/**
 * A playlist's videos from YouTube's playlistItems answer, in its order: the ones anyone can still
 * watch (not private, not deleted), each with its title and the channel it's from.
 */
export function listHitsOf(data: unknown): YtHit[] {
  const items = (data as { items?: unknown[] })?.items;
  if (!Array.isArray(items)) return [];
  const out: YtHit[] = [];
  for (const it of items) {
    const x = it as { snippet?: { title?: unknown; videoOwnerChannelTitle?: unknown; resourceId?: { videoId?: unknown } }; status?: { privacyStatus?: unknown } };
    const id = x.snippet?.resourceId?.videoId;
    const t = clip(x.snippet?.title, 120);
    const open = x.status?.privacyStatus === undefined || x.status.privacyStatus === "public" || x.status.privacyStatus === "unlisted";
    if (typeof id !== "string" || !YT_ID.test(id) || !t || !open || /^(private|deleted) video$/i.test(t)) continue;
    out.push({ id, t, a: clip(x.snippet?.videoOwnerChannelTitle, 80) });
  }
  return out;
}

/** How long YouTube says a video is ("PT4M58S"), in seconds; 0 for one that's live, or nothing we know. */
export function secondsOf(iso: unknown): number {
  const m = typeof iso === "string" ? /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso) : null;
  return m ? Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : 0;
}

/**
 * Of the videos asked about (videos.list: status, contentDetails), the ones the big screen can play: let
 * onto another site, not kept from `country`, not for signed-in adults only. Each with its length.
 */
export function playableOf(data: unknown, country: string): Map<string, number> {
  const items = (data as { items?: unknown[] })?.items;
  const out = new Map<string, number>();
  for (const it of Array.isArray(items) ? items : []) {
    const x = it as Told;
    if (typeof x.id !== "string" || noOf(x, country)) continue;
    out.set(x.id, secondsOf(x.contentDetails?.duration));
  }
  return out;
}
type Told = { id?: unknown; status?: { embeddable?: unknown }; contentDetails?: { duration?: unknown; regionRestriction?: { allowed?: unknown; blocked?: unknown }; contentRating?: { ytRating?: unknown } } };

/**
 * Why a video can't play on the big screen (Steve on Dec 24: "这个链接为什么打不开"): YouTube shows it to signed-in
 * adults only (`age`), keeps it from the TV's country (`country`), its owner only lets it play on YouTube
 * (`site`), or it's gone, or somebody's own (`gone`).
 */
export type YtNo = "age" | "country" | "site" | "gone";
function noOf(x: Told, country: string): YtNo | null {
  const { allowed, blocked } = x.contentDetails?.regionRestriction ?? {};
  if (x.contentDetails?.contentRating?.ytRating === "ytAgeRestricted") return "age";
  if (Array.isArray(allowed) ? !allowed.includes(country) : Array.isArray(blocked) && blocked.includes(country)) return "country";
  return x.status?.embeddable === false ? "site" : null;
}
/** The same, of one video, from a videos.list answer (null: it can play). */
export function whyNot(data: unknown, id: string, country: string): YtNo | null {
  const items = (data as { items?: unknown[] })?.items;
  const x = (Array.isArray(items) ? items : []).find((it) => (it as Told)?.id === id) as Told | undefined;
  return x ? noOf(x, country) : "gone";
}

/** Longer than a song: a film, a concert, an hour of one song over. */
export const LONG_S = 600;
/** What was found, with its lengths: only what can play, in its order, what's longer than a song after the songs. */
export function timed(hits: readonly YtHit[], about: ReadonlyMap<string, number>): YtHit[] {
  const can = hits.flatMap((h) => (about.has(h.id) ? [{ ...h, ...(about.get(h.id) ? { s: about.get(h.id)! } : {}) }] : []));
  return [...can.filter((h) => (h.s ?? 0) <= LONG_S), ...can.filter((h) => (h.s ?? 0) > LONG_S)];
}

/** Shorter than one: a teaser, a verse of it. */
export const SHORT_S = 75;
const letters = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "");
/**
 * Of a search's videos, the one that plays for a song nobody picks a video for (find.ts), never `not`:
 * of a song's length, with its singer's name on it or its channel; else of a song's length; else what
 * there is. (The first one was a 49-second clip of a song the first time it was tried for real.)
 */
export function songOf(hits: readonly YtHit[], artist: string, not?: string): YtHit | undefined {
  const can = hits.filter((h) => h.id !== not);
  const whole = can.filter((h) => h.s === undefined || (h.s >= SHORT_S && h.s <= LONG_S));
  const who = letters(artist);
  return (who && whole.find((h) => letters(h.t + h.a).includes(who))) || whole[0] || can[0];
}

// what a cut of a song calls itself that YouTube shows to signed-in adults alone, and who else is on it: its other videos say neither
const CUT =
  /[([【（](?:[^)\]】）]*\b(?:unrated|uncensored|uncut|explicit|dirty|nsfw|director['’]?s|18\+)(?![a-z])[^)\]】）]*|[^)\]】）]*(?:未删减|未刪減|无删减|無刪減|未剪)[^)\]】）]*)[)\]】）]|\b(?:unrated|uncensored|uncut|director['’]?s cut)\b(?:\s+version)?|(?:未删减|未刪減|无删减|無刪減|未剪)版?/gi;
const WITH = /[([（]\s*(?:feat|ft|featuring)\b\.?[^)\]）]*[)\]）]|\b(?:feat|ft|featuring)\b\.?\s(?:(?!\s[-–—]\s)[^([【（《])*/gi;
/** A video's title less those: "Blurred Lines (Unrated Version) ft. T.I., Pharrell" is Blurred Lines. */
export const plainTitle = (t: string): string => t.replace(CUT, " ").replace(WITH, " ").replace(/\s+/g, " ").trim() || t;

/** What a title says when it isn't the song as its singer made it, but someone's take on it, or about it. */
const TAKE =
  /\b(?:cover(?:ed|s)?|react(?:s|ion|ing)?|karaoke|instrumental|parody|remix|mash-?up|slowed|sped[- ]?up|nightcore|8d|tutorial|lesson|teaser|trailer|behind the scenes|making of|live)\b|翻唱|翻跳|伴奏|反应|反應|教学|教學|花絮|预告|預告|加速|降调|降調|现场|現場/i;
/**
 * A song's videos to play in the place of `was`, one YouTube keeps to itself (Steve on Dec 26: "得帮我想个办法饶过youtube
 * 成人类视频的限制"), the best first: by its singer (`by`), of a song's length, as they made it (unless `was` is a take of its own), then in
 * the order they came.
 */
export function standIns(hits: readonly YtHit[], was: string, by: (h: YtHit) => boolean): YtHit[] {
  const off = (h: YtHit) => (by(h) ? 0 : 4) + (h.s !== undefined && (h.s < SHORT_S || h.s > LONG_S) ? 2 : 0) + (TAKE.test(h.t) && !TAKE.test(was) ? 1 : 0);
  return hits.map((h, i) => ({ h, i, n: off(h) })).sort((x, y) => x.n - y.n || x.i - y.i).map((x) => x.h);
}

const HAN = /\p{Script=Han}{3,}/gu;
/**
 * What to ask YouTube when it answers `q` with nothing at all: every Chinese word of three characters or more less its last
 * one (null: none to leave off). It does that to some names whatever is asked with them, a famous song's too: 辣台妹 found
 * nothing, 頑童 辣台妹 neither, and 辣台 six videos of it (Steve on Dec 26: "我搜辣台妹就没有，辣台 就能找到").
 */
export function lessOf(q: string): string | null {
  const less = q.replace(HAN, (w) => [...w].slice(0, -1).join(""));
  return less === q ? null : less;
}
/** What that found, the ones with the whole of what was asked in their names first. */
export function wholeFirst<T extends { t: string }>(hits: readonly T[], q: string): T[] {
  const words = q.match(HAN) ?? [];
  const has = (h: T) => words.every((w) => h.t.includes(w));
  return [...hits.filter(has), ...hits.filter((h) => !has(h))];
}

/** What a title says of a video made to be sung to. */
export const KARAOKE = "ktv|karaoke|kara\\s?oke|卡拉\\s*ok|伴奏|伴唱|导唱|導唱|消音|去人声|去人聲|カラオケ|노래방|instrumental|off vocal";
const SUNG = new RegExp(`${KARAOKE}|sing[- ]?along`, "i");
const SUNG_BY = /ktv|karaoke|karafun|sing king|卡拉\s*ok|カラオケ|노래방/i;
/** A video made to be sung to, by its title or its channel's name (a KTV's, a karaoke one, the music without the singer), and one song, not an hour of them. */
export const isKaraoke = (h: Pick<YtHit, "t" | "a" | "s">): boolean => (SUNG.test(h.t) || SUNG_BY.test(h.a)) && (h.s === undefined || h.s <= LONG_S);

/** A length as a clock says it: 4:58, 1:02:33. */
export const lengthOf = (s: number) => [...(s >= 3600 ? [Math.floor(s / 3600)] : []), Math.floor((s % 3600) / 60), s % 60].map((n, i) => (i ? String(n).padStart(2, "0") : String(n))).join(":");

/** YouTube's titles come with HTML's escapes (&amp;, &#39;, &quot;). */
export function unescape(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

const clip = (s: unknown, n: number) => (typeof s === "string" ? unescape(s).replace(/\s+/g, " ").trim().slice(0, n) : "");

/** A search answer as hits: embeddable videos with a title. */
export function hitsOf(data: unknown): YtHit[] {
  const items = (data as { items?: unknown[] })?.items;
  if (!Array.isArray(items)) return [];
  const out: YtHit[] = [];
  for (const it of items) {
    const x = it as { id?: { videoId?: unknown }; snippet?: { title?: unknown; channelTitle?: unknown } };
    const id = x.id?.videoId;
    const t = clip(x.snippet?.title, 120);
    if (typeof id !== "string" || !YT_ID.test(id) || !t) continue;
    out.push({ id, t, a: clip(x.snippet?.channelTitle, 80) });
  }
  return out;
}

/* ------------------------------------------------------------------ a song's tempo, for the floor */

// what a video's title says that isn't the song (an official video, its lyrics, its quality)
const NOISE =
  /\b(official|music|video|audio|lyrics?|lyric video|visuali[sz]er|m\/?v|hd|hq|4k|8k|remaster(ed)?|explicit|clean|full|version|live)\b|官方|完整版|高音质|高音質|动态歌词|動態歌詞|歌词|歌詞|中字|中英字幕|字幕|伴奏/gi;
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, "");

// a bracket of a title that's only what isn't the song ([Official Video], (Lyrics), 【MV】)
const NOISE_GROUP = /[([【「『〖《[](?:[^)\]】」』〗》]*?)(official|video|audio|lyrics?|visuali[sz]er|m\/?v|hd|4k|官方|歌词|歌詞|字幕)[^)\]】」』〗》]*[)\]】」』〗》]/gi;
// the scripts a Chinese, Japanese or Korean name is written in
const CJK = "\\p{Script=Han}\\p{Script=Hangul}\\p{Script=Hiragana}\\p{Script=Katakana}";

/** A part of a title less what isn't the song: its noise (M/V before its slash goes), its brackets and
 *  quotes opened up, the dashes at its ends. */
function bare(s: string): string {
  return s
    .replace(NOISE_GROUP, " ")
    .replace(NOISE, " ")
    .replace(/[()[\]【】「」『』〖〗《》|｜/／‘’“”"]/g, " ")
    .replace(NOISE, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—~_:：,，]+|[\s\-–—~_:：,，]+$/g, "")
    .trim();
}

/** A channel's name less what YouTube adds to it (- Topic, VEVO, Official). */
function channelName(channel: string): string {
  return unescape(channel)
    .replace(/\s*-\s*topic$/i, "")
    .replace(/vevo$/i, "")
    .replace(/\b(official|music|records?|tv|channel)\b|官方频道|官方頻道|官方/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * What to look a video's song up by (Steve on Nov 12: "机器人没有跟着音乐一起跳": the robots dance to
 * the song's own tempo): its title less what isn't the song, brackets opened up (a Chinese title's
 * song is often in 【】 or 《》), and its channel in front when the title doesn't say who sings it (no
 * "Artist - Title"), less what YouTube adds to a channel's name.
 */
export function songQuery(title: string, channel: string): string {
  const t = bare(unescape(title));
  const who = channelName(channel);
  const named = /\s[-–—~]\s/.test(t) || !who || norm(t).includes(norm(who));
  return (named ? t : `${who} ${t}`).slice(0, 100).trim();
}

/** Who sings a video's song and what it's called: a Chinese, Japanese or Korean title's 【】《》「」 hold
 *  the song (who sings it before them, else the channel), else "Artist - Title", else the channel and
 *  the title. */
function songParts(title: string, channel: string): { who: string; song: string } {
  const t = unescape(title).replace(NOISE_GROUP, " ");
  const who = channelName(channel);
  for (const m of t.matchAll(/[【《「『〖]([^】》」』〗]*)[】》」』〗]/g)) {
    const song = bare(m[1]);
    if (norm(song)) return { who: bare(t.slice(0, m.index ?? 0)) || who, song };
  }
  const d = t.match(/^(.*?\S)\s+[-–—~_]\s+(.+)$/);
  if (d && norm(bare(d[1])) && norm(bare(d[2]))) return { who: bare(d[1]), song: bare(d[2]) };
  return { who, song: bare(t) };
}

/** A name written twice, in two scripts ("周杰倫 Jay Chou", "晴天 Sunny Day"): its Chinese, Japanese or
 *  Korean name, then the other; one name: that one. */
function names(s: string): string[] {
  const own = (s.match(new RegExp(`[${CJK}][${CJK}\\s·・]*`, "u"))?.[0] ?? "").trim();
  const other = s.replace(new RegExp(`[${CJK}·・]+`, "gu"), " ").replace(/\s+/g, " ").trim();
  return [own, other].filter((x) => norm(x).length > 0);
}

/**
 * The ways to look a video's song up, best first, at most three: `songQuery`, then the singer and the
 * song by one name each (the catalogue names a Chinese singer in Latin letters, "Jay Chou", and the
 * song as it's sung, "晴天"; a title giving both doesn't match it), then the singer's other name or
 * the song's.
 */
export function songQueries(title: string, channel: string): string[] {
  const out: string[] = [];
  const add = (q: string) => {
    const k = q.slice(0, 100).trim();
    if (norm(k).length >= 2 && !out.some((o) => norm(o) === norm(k))) out.push(k);
  };
  add(songQuery(title, channel));
  const { who, song } = songParts(title, channel);
  const [w1, w2] = names(who).reverse();
  const [s1, s2] = names(song);
  if (s1) {
    add(w1 ? `${w1} ${s1}` : s1);
    if (w2) add(`${w2} ${s1}`);
    else if (s2) add(w1 ? `${w1} ${s2}` : s2);
  }
  return out.slice(0, 3);
}

/**
 * A catalogue's answer to that (Deezer's search: `{ data: [{ id, title, title_short, artist: { name } }] }`):
 * the tracks that could be the video's song, its name in the video's title, best first: by the singer
 * the video names (its title or channel), its whole name before its short one (a remix of it isn't
 * it), then anyone's of that name (`theirs` false: a cover, or another song called that). None:
 * empty (better no tempo than a wrong one).
 */
export function tracksOf(data: unknown, title: string, channel = ""): { id: number; theirs: boolean }[] {
  const hits = (data as { data?: unknown[] })?.data;
  if (!Array.isArray(hits)) return [];
  const want = norm(unescape(title));
  const by = norm(unescape(`${title} ${channel}`));
  type Hit = { id: number; title?: unknown; title_short?: unknown; artist?: { name?: unknown } };
  const list = hits.slice(0, 8).filter((h): h is Hit => typeof (h as Hit)?.id === "number");
  const named = (n: unknown, short = false) => {
    const k = typeof n === "string" ? norm(short ? n.replace(/\([^)]*\)|\[[^\]]*\]/g, " ") : n) : "";
    return k.length >= 2 && want.includes(k);
  };
  const theirs = (x: Hit) => {
    const a = typeof x.artist?.name === "string" ? norm(x.artist.name) : "";
    return a.length >= 2 && by.includes(a);
  };
  const tries: [(x: Hit) => boolean, boolean][] = [
    [(x) => named(x.title) && theirs(x), true],
    [(x) => named(x.title_short, true) && theirs(x), true],
    [(x) => named(x.title), false],
    [(x) => named(x.title_short, true), false],
  ];
  const out: { id: number; theirs: boolean }[] = [];
  for (const [t, mine] of tries) for (const x of list) if (t(x) && !out.some((o) => o.id === x.id)) out.push({ id: x.id, theirs: mine });
  return out;
}

/** The best of those, or null. */
export function trackOf(data: unknown, title: string, channel = ""): number | null {
  return tracksOf(data, title, channel)[0]?.id ?? null;
}

/** A tempo the floor dances to: a song's, folded into 70 to 140 BPM (a fast one danced at half time). */
export function danceBpm(bpm: number): number {
  if (!(bpm > 0) || !Number.isFinite(bpm)) return 120;
  let b = bpm;
  while (b > 140) b /= 2;
  while (b < 70) b *= 2;
  return Math.round(b * 10) / 10;
}
