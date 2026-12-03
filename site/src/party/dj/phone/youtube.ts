/**
 * 打碟 · DJ Booth on a phone: finding a song on YouTube, through the rooms server (worker/youtube.ts):
 * a pasted link's title (no key needed), or a search (only once the owner has set YouTube's key, and
 * within the key's daily allowance).
 */
import { ROOMS_URL } from "../../../online/config";
import type { ListFrom, NamedSong } from "../../../shared/dj/playlists";
import type { YtHit } from "../../../shared/dj/youtube";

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

/** 唱歌模式 stays on for this phone's next songs (until it's switched off) */
const SING_KEY = "dj.sing";
export function singKept(): boolean {
  try {
    return localStorage.getItem(SING_KEY) === "1";
  } catch {
    return false;
  }
}
export function keepSing(on: boolean) {
  try {
    if (on) localStorage.setItem(SING_KEY, "1");
    else localStorage.removeItem(SING_KEY);
  } catch {
    /* a browser that keeps nothing: on for this page only */
  }
}

/** A video's title and channel, or null for a real missing video. Network failures reject. */
export async function ytInfo(id: string): Promise<YtHit | null> {
  const r = await fetch(`${base()}/api/yt/info?id=${encodeURIComponent(id)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("YouTube info unavailable");
  const d = (await r.json()) as YtHit;
  return d && d.id === id && d.t ? d : null;
}

/**
 * Up to six videos for some words; "nokey" until the owner sets YouTube's key; "quota" once the
 * key's searches for the day are used up; [] only for a successful, empty search.
 */
export async function ytSearch(q: string): Promise<YtHit[] | "nokey" | "quota"> {
  const r = await fetch(`${base()}/api/yt/search?q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error("YouTube search unavailable");
  const d = (await r.json()) as { hits?: YtHit[]; nokey?: boolean; quota?: boolean };
  if (d.nokey) return "nokey";
  if (d.quota) return "quota";
  return Array.isArray(d.hits) ? d.hits : [];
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
 * 导入歌单 from another app (网易云, QQ 音乐, Spotify; Dec 2): its name and the first 50 songs' names and
 * singers (worker/playlists.ts); "link" for a link the rooms server can't read as one of theirs,
 * "none" for a private or empty one, "read" when the app didn't answer as expected. Network
 * failures reject.
 */
export async function otherList(link: string): Promise<{ from: ListFrom; name: string; songs: NamedSong[] } | "link" | "none" | "read"> {
  const r = await fetch(`${base()}/api/yt/other?url=${encodeURIComponent(link)}`);
  if (r.status === 400) return "link";
  if (r.status === 404) return "none";
  if (!r.ok) return "read";
  const d = (await r.json()) as { from?: ListFrom; name?: string; songs?: NamedSong[] };
  return d.from && Array.isArray(d.songs) ? { from: d.from, name: typeof d.name === "string" ? d.name : "", songs: d.songs } : "read";
}

const tempos = new Map<string, Promise<number | null>>();

/**
 * The tempo of a video's song, for the big screen's dancers (worker/youtube.ts looks it up by its
 * title), or null; asked once a page. Never rejects.
 */
export function ytBpm(id: string): Promise<number | null> {
  let p = tempos.get(id);
  if (!p) {
    p = fetch(`${base()}/api/yt/bpm?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ bpm?: unknown }>) : null))
      .then((d) => (d && typeof d.bpm === "number" && d.bpm > 0 ? d.bpm : null))
      .catch(() => {
        tempos.delete(id);
        return null;
      });
    tempos.set(id, p);
  }
  return p;
}
