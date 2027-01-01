/**
 * 打碟 · DJ Booth on a phone: finding a song on YouTube, through the rooms server (worker/youtube.ts):
 * a pasted link's title (no key needed), or a search (only once the owner has set YouTube's key, and
 * within the key's daily allowance).
 */
import type { Look } from "../dancer/dances";
import { ROOMS_URL } from "../../../online/config";
import { firstOf, namesSong, wordsOf, type ListFrom, type NamedSong } from "../../../shared/dj/playlists";
import { tidy } from "./songs";
import { isKaraoke, plainTitle, songOf, songQueries, type YtHit, type YtNo } from "../../../shared/dj/youtube";

const base = () => ROOMS_URL.replace(/^ws/, "http");

/**
 * 唱歌模式 (Steve on Dec 2): the words that find a song's karaoke video, its lyrics on it: a Chinese
 * name with KTV (the KTV channels' word), any other with karaoke; words that ask for one already, as
 * they are.
 */
export function karaoke(words: string): string {
  const w = words.trim();
  if (/ktv|karaoke|卡拉\s*ok|伴奏|伴唱|カラオケ|노래방/i.test(w)) return w;
  return `${w} ${/\p{Script=Han}/u.test(w) ? "KTV" : "karaoke"}`;
}

/** A video that can't play on the TV: why, and its name when YouTube says it (the same song may play from another). */
export type YtNot = { no: YtNo; t: string; a: string; id?: string };
/** It still plays on YouTube's own site or in its app (`SongReq.out`). */
export const playsThere = (x: YtNot) => !!x.id && (x.no === "age" || x.no === "site");
export const cant = (x: YtHit | YtNot): x is YtNot => "no" in x;

/** A video's title and channel, or why it can't play on the TV. Network failures reject. */
export async function ytInfo(id: string): Promise<YtHit | YtNot> {
  const r = await fetch(`${base()}/api/yt/info?id=${encodeURIComponent(id)}`);
  if (!r.ok && r.status !== 404) throw new Error("YouTube info unavailable");
  const d = (await r.json().catch(() => null)) as (Partial<YtHit> & { why?: YtNo }) | null;
  if (r.ok && d && d.id === id && d.t) return d as YtHit;
  return { no: d?.why ?? "gone", t: d?.t ?? "", a: d?.a ?? "", id };
}

/** Said to whoever pasted it. */
export const NOT_HERE: Record<YtNo, { zh: string; en: string }> = {
  age: { zh: "YouTube 只给登录的成年人看这个视频", en: "YouTube only shows this video to signed-in adults" },
  country: { zh: "这个视频在加拿大看不了", en: "This video isn't available in Canada" },
  site: { zh: "上传的人只让它在 YouTube 上放", en: "Its owner only lets it play on YouTube" },
  gone: { zh: "这个视频没有了，或者是私人的。换一个链接试试", en: "This video is gone, or private. Try another link" },
};
/** The same, of a video whose song plays from another one in its place (`Pick.kept`), on the card of the one asked for. */
export const IN_PLACE: Record<YtNo, { zh: string; en: string }> = {
  age: { zh: "原视频限成年人看，换了能放的", en: "That video is for signed-in adults. This one plays here" },
  country: { zh: "原视频加拿大看不了，换了能放的", en: "That video isn't available in Canada. This one is" },
  site: { zh: "原视频不让在这里放，换了能放的", en: "That video only plays on YouTube. This one plays here" },
  gone: { zh: "原视频没有了，换了能放的", en: "That video is gone. This one plays" },
};
/** What to look for instead: who sings it and the song, by the video's name (a song's name in quotes is the song). */
export function sameSong(x: YtNot): string {
  const [whole = "", short = whole] = songQueries(plainTitle(x.t), x.a);
  const quoted = /["“](.{2,60}?)["”]/.exec(x.t)?.[1];
  if (quoted) return `${tidy({ id: "", t: "-", a: x.a }).a} ${quoted}`.trim();
  return short.length < whole.length ? short : whole;
}

/** Its name and who sings it, by the video's. */
export function named(x: YtNot): NamedSong {
  const quoted = /["“](.{2,60}?)["”]/.exec(x.t)?.[1];
  const { t, a } = tidy({ id: "", t: quoted ? "-" : plainTitle(x.t), a: x.a });
  return { t: quoted ?? t, a };
}

/**
 * Up to six videos for some words; "nokey" until the owner sets YouTube's key; "quota" once the
 * key's searches for the day are used up; [] only for a successful, empty search.
 */
export async function ytSearch(q: string): Promise<YtHit[] | "nokey" | "quota"> {
  const r = await ytFind(q);
  return typeof r === "string" ? r : r.hits;
}
export type Found = { hits: YtHit[]; out: YtNot[] };

/**
 * A song's KTV version (KTV 模式, Steve on Dec 25: "这样搜索的每首歌都是ktv用的，如果没有搜到的话你要告诉用户没有找到ktv 版本只能原版"):
 * one search, and of what it finds, a video that says it's made to be sung to and has this song's name on it, the singer's
 * first. "none": YouTube always finds something, and none of it is that. One of the day's searches a song (the
 * rooms server keeps the answer for the next who asks). `not`: the ones the big screen was refused already. Network
 * failures reject.
 */
export async function ytKtv(t: string, a: string, not?: ReadonlySet<string>): Promise<YtHit | "none" | "nokey" | "quota"> {
  const [r, { toSimplified }] = await Promise.all([ytFind(karaoke(wordsOf({ t, a }))), import("../../../data/t2s")]);
  if (typeof r === "string") return r;
  const its = r.hits.filter((h) => !not?.has(h.id) && isKaraoke(h) && namesSong(h.t, { t, a }, toSimplified));
  return songOf(its, toSimplified(firstOf(a))) ?? "none";
}
/** The same, and `out`: the ones found that can't play on the TV, and why. `any`: the ones kept to YouTube's own site looked for too; `free`: only ones that play here, none left out for its words. */
export async function ytFind(q: string, how?: "any" | "free"): Promise<Found | "nokey" | "quota"> {
  const r = await fetch(`${base()}/api/yt/search?q=${encodeURIComponent(q)}${how ? `&${how}=1` : ""}`);
  if (!r.ok) throw new Error("YouTube search unavailable");
  const d = (await r.json()) as { hits?: YtHit[]; out?: { id?: string; t: string; a: string; why: YtNo }[]; nokey?: boolean; quota?: boolean };
  if (d.nokey) return "nokey";
  if (d.quota) return "quota";
  return { hits: Array.isArray(d.hits) ? d.hits : [], out: (Array.isArray(d.out) ? d.out : []).map((x) => ({ no: x.why, t: x.t, a: x.a, id: x.id })) };
}

/**
 * One song's videos (`is`: a title that's it): the ones that play here; none of it among them, one more look with
 * nothing left out (Dec 25: every song plays somehow, out.ts). That one costs another of the day's searches.
 */
export async function ytNamed(q: string, is: (title: string) => boolean): Promise<Found | "nokey" | "quota"> {
  const r = await ytFind(q);
  if (typeof r === "string" || r.hits.some((h) => is(h.t)) || r.out.some((x) => playsThere(x) && is(x.t))) return r;
  const more = await ytFind(q, "any").catch(() => null);
  if (!more || typeof more === "string") return r;
  const had = new Set(r.hits.map((h) => h.id));
  return { hits: [...r.hits, ...more.hits.filter((h) => !had.has(h.id))], out: [...more.out, ...r.out] };
}

/**
 * 导入歌单 (Dec 2): a YouTube playlist's name and its videos that can play on the TV, in its order (the
 * first 50); "none" for one that's private or gone; "nokey" and "quota" as for a search. Network
 * failures reject.
 */
export async function ytList(id: string): Promise<{ name: string; hits: YtHit[] } | "none" | "nokey" | "quota"> {
  const r = await fetch(`${base()}/api/yt/list?id=${encodeURIComponent(id)}`);
  if (r.status === 404) return "none";
  if (!r.ok) throw new Error("YouTube playlist unavailable");
  const d = (await r.json()) as { name?: string; hits?: YtHit[]; nokey?: boolean; quota?: boolean };
  if (d.nokey) return "nokey";
  if (d.quota) return "quota";
  return { name: typeof d.name === "string" ? d.name : "", hits: Array.isArray(d.hits) ? d.hits : [] };
}

/**
 * 导入歌单 from another app (网易云, QQ 音乐, Spotify, Apple Music; Dec 2): its name and the first 50 songs'
 * names and singers (worker/playlists.ts), or the one song a song's own link is (`one`, Dec 22); "link"
 * for a link the rooms server can't read as one of theirs, "none" for a private or empty one, "read"
 * when the app didn't answer as expected. Network failures reject.
 */
export async function otherList(link: string): Promise<{ from: ListFrom; name: string; songs: NamedSong[] } | { one: NamedSong } | "link" | "none" | "read"> {
  const r = await fetch(`${base()}/api/yt/other?url=${encodeURIComponent(link)}`);
  if (r.status === 400) return "link";
  if (r.status === 404) return "none";
  if (!r.ok) return "read";
  const d = (await r.json()) as { from?: ListFrom; name?: string; songs?: NamedSong[]; one?: NamedSong };
  if (d.one?.t) return { one: { t: d.one.t, a: d.one.a ?? "" } };
  return d.from && Array.isArray(d.songs) ? { from: d.from, name: typeof d.name === "string" ? d.name : "", songs: d.songs } : "read";
}

/** `look`: what it is to dance to, for ours; `near`: another version of one of ours (a concert, its KTV version), about this fast. */
type Told = { bpm: number; look?: Look; near?: boolean };
const tempos = new Map<string, Promise<Told | null>>();
const isLook = (x: unknown): x is Look => x === "sweet" || x === "party" || x === "club";

/**
 * The tempo of a video's song, for the big screen's dancers and the phones' pulse (one of ours: shared/dj/tempos.ts, with what it is to dance to;
 * another: worker/youtube.ts looks it up by its title), or null; asked once a page. Never rejects.
 */
export function ytTempo(id: string): Promise<Told | null> {
  let p = tempos.get(id);
  if (!p) {
    p = fetch(`${base()}/api/yt/bpm?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ bpm?: unknown; look?: unknown; near?: unknown }>) : null))
      .then((d) => (d && typeof d.bpm === "number" && d.bpm > 0 ? { bpm: d.bpm, look: isLook(d.look) ? d.look : undefined, near: d.near === true } : null))
      .catch(() => {
        tempos.delete(id);
        return null;
      });
    tempos.set(id, p);
  }
  return p;
}
export const ytBpm = (id: string): Promise<number | null> => ytTempo(id).then((t) => t?.bpm ?? null);
