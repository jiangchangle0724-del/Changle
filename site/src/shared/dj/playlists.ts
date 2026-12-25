/**
 * 导入歌单 from other apps (Steve on Dec 2: "上两个可以先做"): a playlist's link from 网易云音乐, QQ
 * 音乐, Spotify or Apple Music, and its songs' names, as the rooms server reads them (worker/playlists.ts);
 * since Dec 22 an album's too, and one song's ("网易云的歌单可以粘贴，但是单曲不能播放"). None of them
 * offers a way in for this but Apple (its public lookup): the others' own web pages' unpublished interfaces
 * (网易云, QQ 音乐) and Spotify's embed page, so any of them can stop working. Pure: the phone finds the
 * link, or the song in the words around it; the rooms server reads the songs.
 */

export type ListFrom = "ne" | "qq" | "sp" | "am";
export const LIST_FROM: readonly ListFrom[] = ["ne", "qq", "sp", "am"];
export type NamedSong = { t: string; a: string };
/** what a link opens: a playlist, an album, or one song */
export type LinkKind = "list" | "album" | "song";

/** each app's hosts: its pages, and its share links that lead to them */
const HOSTS: Record<ListFrom, RegExp> = {
  ne: /^(?:[a-z0-9-]+\.)?(?:music\.163\.com|163cn\.tv)$/i,
  qq: /^(?:[a-z0-9-]+\.)?y\.qq\.com$/i,
  sp: /^(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)$/i,
  am: /^(?:geo\.|embed\.)?music\.apple\.com$/i,
};

const LINK = /https?:\/\/[^\s"'<>，。、）)】]+/gi;

/** Which app a host is, or null. */
export function fromOf(host: string): ListFrom | null {
  for (const k of Object.keys(HOSTS) as ListFrom[]) if (HOSTS[k].test(host)) return k;
  return null;
}

/**
 * The first link in what was pasted (an app's share text: "分享歌单… https://163cn.tv/xxxx (来自@网易云
 * 音乐)") that is one of the apps', or null. A Spotify `spotify:playlist:` name counts too.
 */
export function listLinkOf(text: string): { from: ListFrom; url: string } | null {
  const sp = /spotify:(playlist|album|track):([A-Za-z0-9]{22})/.exec(text);
  if (sp) return { from: "sp", url: `https://open.spotify.com/${sp[1]}/${sp[2]}` };
  for (const m of text.matchAll(LINK)) {
    let u: URL;
    try {
      u = new URL(m[0]);
    } catch {
      continue;
    }
    const from = fromOf(u.hostname);
    if (from) return { from, url: u.href };
  }
  return null;
}

/** the apps that sign their share texts, for the words left when the link and they are gone */
const SIGNED = /[(（\s]*(?:来自\s*)?@?\s*(?:网易云音乐|QQ\s*音乐|酷狗音乐(?:概念版)?|酷我音乐|汽水音乐|咪咕音乐|千千音乐|哔哩哔哩|NetEase Cloud Music|QQ Music|Spotify|Apple Music|YouTube)[)）\s]*$/iu;

/**
 * One song, as an app's share text names it (Steve on Dec 22: "单曲不能播放"), or null: 网易云's 分享周杰伦的
 * 单曲《晴天》: https://… (来自@网易云音乐), QQ 音乐's 周杰伦《晴天》 https://… @QQ音乐 (or the name first), 酷狗's,
 * 汽水's 《晴天》@汽水音乐 https://…. Never a playlist's or an album's (分享…的歌单《…》), and only with a link beside
 * it: words without one are a search.
 */
export function sharedSong(text: string): NamedSong | null {
  if (!/https?:\/\//i.test(text)) return null;
  const words = text.replace(LINK, " ").replace(/\s+/g, " ").trim().replace(SIGNED, "").replace(/[:：,，]\s*$/, "").trim();
  if (/歌单|歌單|专辑|專輯|榜单|playlist|album/i.test(words.replace(/《.*》|".*"/, ""))) return null;
  // (a name with marks of its own in it, 《她说《晴天》》: to the last one)
  const m = /^(.*?)《(.+)》(.*)$/u.exec(words) ?? /^(.*?)[“"](.+)[”"](.*)$/u.exec(words);
  if (!m) return null;
  const said = (x: string) =>
    x
      .replace(/^\s*(?:我?(?:正在|在)听|分享|推荐|快来听|来听听?|Share|I'm listening to|Listen to)\s*/iu, "")
      .replace(/\s*的\s*(?:单曲|單曲|歌曲|歌|音乐|音樂|MV)?\s*[:：]?\s*$/u, "")
      .replace(/(?:'s|’s)\s*(?:single|song|track)?\s*$/iu, "")
      .replace(/^\s*(?:by|-|—|–|·|,|，|:|：)\s*/iu, "")
      .replace(SIGNED, "")
      .replace(/\s*(?:-|—|–|·|,|，|:|：)\s*$/u, "")
      .trim();
  const t = clean(m[2], 80);
  const a = clean(said(m[1]) || said(m[3]), 80);
  // (a long one is several of them, or a sentence)
  return t ? { t, a: a.length <= 40 ? a : firstOf(a).length <= 40 ? firstOf(a) : "" } : null;
}

/** Who sings it, the first of them ("Richard Cheese / Richard Cheese & Lounge Against The Machine"). */
export const firstOf = (a: string) => a.split(/\s*[/,，、;；]\s*|\s+(?:&|feat\.?|ft\.?|with|x)\s+/i)[0].trim();
/** 网易云 stars out rude words ("**** The World"). */
const STARS = /[^\s*]*\*{2,}[^\s*]*/;
export const starred = (t: string) => STARS.test(t);
/** What to look a named song up by on YouTube: its name and who sings it first (less a starred word: it's nobody's name for it). */
export function wordsOf(s: NamedSong): string {
  const a = firstOf(s.a);
  return `${starred(s.t) ? s.t.replace(new RegExp(STARS, "g"), " ") : s.t} ${a}`.replace(/\s+/g, " ").trim();
}
/** What stands round a song's name in a video's title: quotes, brackets, dashes. */
const ROUND = "[\"“”'‘’《》「」【】()（）\\[\\]|:：,，–—-]";
/**
 * Whether a video's title has this song's name in it, however it's written round it (Steve on Dec 24: a search for
 * "**** The World" offered the news): what a name carries ((Live), feat. …, - Remastered) doesn't matter. A starred
 * word is any word, so there the name has to stand by itself, after who sings it or between quotes or dashes: "We Are
 * The World" isn't it. `fold`: traditional characters as simplified ones, where a page can.
 */
export function namesSong(title: string, song: NamedSong | string, fold: (x: string) => string = (x) => x): boolean {
  const { t, a } = typeof song === "string" ? { t: song, a: "" } : song;
  const flat = (x: string) => fold(x.normalize("NFKC").toLowerCase());
  const loose = (x: string) => flat(x).replace(/[^\p{L}\p{N}]+/gu, "[^\\p{L}\\p{N}]*");
  const core = t.replace(/\s*[(（[【].*$/, "").replace(/\s+[-–—]\s+.*$/, "").trim() || t;
  const name = core.split(/\s+/).map((w) => (starred(w) ? "\\S+" : loose(w))).join("[^\\p{L}\\p{N}]*");
  const who = loose(firstOf(a));
  const [before, after] = starred(core)
    ? [`(?:^\\s*|${ROUND}\\s*${who ? `|${who}\\s+` : ""})`, `\\s*(?:$|${ROUND})`]
    : ["(?:^|[^\\p{L}\\p{N}]|\\p{Script=Han})", "(?:$|[^\\p{L}\\p{N}]|\\p{Script=Han})"];
  return new RegExp(`${before}${name}${after}`, "u").test(flat(title).trim());
}

/** What one of the apps' page links opens (after any share link's redirects), and its id there; or null. */
export function thingOf(from: ListFrom, link: string): { kind: LinkKind; id: string } | null {
  let u: URL;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  const at = u.pathname + u.hash;
  const thing = (kind: LinkKind, id: string | null | undefined, is: RegExp) => (id && is.test(id) ? { kind, id } : null);
  if (from === "ne") {
    // music.163.com/playlist?id=…, /#/playlist?id=…, y.music.163.com/m/playlist?id=…; /song, /album the same way
    const id = u.searchParams.get("id") ?? new URLSearchParams(u.hash.split("?")[1] ?? "").get("id") ?? /\/(?:song|album|playlist)\/(\d+)/.exec(at)?.[1];
    const kind = /playlist/.test(at) ? "list" : /\/album/.test(at) ? "album" : /\/song/.test(at) ? "song" : null;
    return kind && thing(kind, id, /^\d{3,15}$/);
  }
  if (from === "qq") {
    // y.qq.com/n/ryqq/playlist/…, i.y.qq.com/n2/m/share/details/taoge.html?id=…
    const p = (name: string) => u.searchParams.get(name);
    const mid = /^[A-Za-z0-9]{8,20}$/;
    const song = /\/songDetail\/([A-Za-z0-9]+)/i.exec(at)?.[1] ?? (/playsong/i.test(at) ? (p("songmid") || p("songid")) : null);
    if (song) return thing("song", song, /^(?:\d{2,15}|[A-Za-z0-9]{8,20})$/);
    const album = /\/albumDetail\/([A-Za-z0-9]+)/i.exec(at)?.[1] ?? (/album/i.test(at) ? (p("albummid") ?? p("albumMid") ?? p("albumId")) : null);
    if (album) return thing("album", album, mid);
    const list = /\/playlist\/(\d{3,15})/.exec(u.pathname)?.[1] ?? (/taoge|playlist|disstid/.test(u.href) ? (p("id") ?? p("disstid")) : null);
    return thing("list", list, /^\d{3,15}$/);
  }
  if (from === "am") {
    // music.apple.com/ca/album/NAME/ID?i=SONG, /ca/song/NAME/ID, /ca/album/NAME/ID (a playlist's songs aren't in its lookup)
    const id = /\/(\d{4,15})\/?$/.exec(u.pathname)?.[1];
    const one = u.searchParams.get("i");
    return thing("song", one, /^\d{4,15}$/) ?? (/\/song\//.test(u.pathname) ? thing("song", id, /./) : /\/album\//.test(u.pathname) ? thing("album", id, /./) : null);
  }
  const m = /\/(playlist|album|track)\/([A-Za-z0-9]{22})(?:$|[/?#])/.exec(u.pathname + "/");
  return m ? { kind: m[1] === "playlist" ? "list" : m[1] === "album" ? "album" : "song", id: m[2] } : null;
}
/** The playlist's id in one of the apps' page links (after any share link's redirects), or null. */
export function listIdOf(from: ListFrom, link: string): string | null {
  const x = thingOf(from, link);
  return x?.kind === "list" ? x.id : null;
}

const clean = (s: unknown, n: number) => (typeof s === "string" ? s.replace(/[\u0000-\u001f​-‏‪-‮⁠-⁩﻿]/g, "").replace(/\s+/g, " ").trim().slice(0, n) : "");
const names = (list: unknown): string =>
  Array.isArray(list)
    ? list
        .map((x) => clean((x as { name?: unknown })?.name, 40))
        .filter(Boolean)
        .join(" / ")
    : "";

/** 网易云: the playlist's name and the ids of its songs, in order (its detail answer), the first `most`. */
export function neList(data: unknown, most: number): { name: string; ids: number[] } {
  const p = (data as { playlist?: { name?: unknown; trackIds?: { id?: unknown }[] } })?.playlist;
  const ids = (p?.trackIds ?? []).map((x) => x?.id).filter((x): x is number => typeof x === "number" && Number.isSafeInteger(x));
  return { name: clean(p?.name, 80), ids: ids.slice(0, most) };
}

/** 网易云: those songs' names and singers (its song detail answer), in the playlist's order. */
export function neSongs(data: unknown, ids: number[]): NamedSong[] {
  const songs = (data as { songs?: { id?: unknown; name?: unknown; ar?: unknown }[] })?.songs ?? [];
  const by = new Map(songs.map((s) => [s.id, s]));
  return ids.map((id) => by.get(id)).filter((s) => !!s).map((s) => ({ t: clean(s!.name, 80), a: names(s!.ar) })).filter((s) => s.t);
}

/** 网易云: an album's name and songs. */
export function neAlbum(data: unknown): { name: string; songs: NamedSong[] } {
  const d = data as { album?: { name?: unknown }; songs?: { name?: unknown; ar?: unknown }[] } | null;
  return { name: clean(d?.album?.name, 80), songs: (d?.songs ?? []).map((s) => ({ t: clean(s.name, 80), a: names(s.ar) })).filter((s) => s.t) };
}

/** QQ 音乐: one song (its song answer), and an album's name and songs. */
export function qqSong(data: unknown): NamedSong | null {
  const x = (data as { data?: { title?: unknown; name?: unknown; singer?: unknown }[] } | null)?.data?.[0];
  const t = clean(x?.title ?? x?.name, 80);
  return t ? { t, a: names(x?.singer) } : null;
}
export function qqAlbum(data: unknown): { name: string; songs: NamedSong[] } {
  const d = (data as { data?: { name?: unknown; list?: { songname?: unknown; singer?: unknown }[] } } | null)?.data;
  return { name: clean(d?.name, 80), songs: (d?.list ?? []).map((s) => ({ t: clean(s.songname, 80), a: names(s.singer) })).filter((s) => s.t) };
}

/** Apple Music: what its public lookup found: an album's name and songs, or the one song. */
export function amSongs(data: unknown): { name: string; songs: NamedSong[] } {
  const all = (data as { results?: { wrapperType?: unknown; kind?: unknown; collectionName?: unknown; trackName?: unknown; artistName?: unknown }[] } | null)?.results ?? [];
  const songs = all.filter((x) => x.wrapperType === "track" && x.kind === "song").map((x) => ({ t: clean(x.trackName, 80), a: clean(x.artistName, 80).replace(/\s*(?:,|&)\s*/g, " / ") })).filter((s) => s.t);
  return { name: clean(all.find((x) => x.wrapperType === "collection")?.collectionName ?? all[0]?.collectionName, 80), songs };
}

/** QQ 音乐: the playlist's name and songs (its 歌单 answer). */
export function qqSongs(data: unknown): { name: string; songs: NamedSong[] } {
  const cd = (data as { cdlist?: { dissname?: unknown; songlist?: { songname?: unknown; title?: unknown; singer?: unknown }[] }[] })?.cdlist?.[0];
  const songs = (cd?.songlist ?? []).map((s) => ({ t: clean(s.songname ?? s.title, 80), a: names(s.singer) })).filter((s) => s.t);
  return { name: clean(cd?.dissname, 80), songs };
}

/** Spotify: the playlist's (or the album's) name and songs from its embed page (the page's own data, in its order); one song's page has its name and singers. */
export function spSongs(html: string): { name: string; songs: NamedSong[] } {
  const m = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) return { name: "", songs: [] };
  let d: unknown;
  try {
    d = JSON.parse(m[1]);
  } catch {
    return { name: "", songs: [] };
  }
  const e = (d as { props?: { pageProps?: { state?: { data?: { entity?: { type?: unknown; name?: unknown; title?: unknown; artists?: unknown; trackList?: { title?: unknown; subtitle?: unknown }[] } } } } } })?.props?.pageProps?.state?.data?.entity;
  if (e?.type === "track") return { name: "", songs: [{ t: clean(e.name ?? e.title, 80), a: names(e.artists) }].filter((x) => x.t) };
  const songs = (e?.trackList ?? []).map((x) => ({ t: clean(x.title, 80), a: clean(x.subtitle, 80).replace(/\s*,\s*/g, " / ") })).filter((s) => s.t);
  return { name: clean(e?.name ?? e?.title, 80), songs };
}
