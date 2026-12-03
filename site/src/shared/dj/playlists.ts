/**
 * 导入歌单 from other apps (Steve on Dec 2: "上两个可以先做"): a playlist's link from 网易云音乐, QQ
 * 音乐 or Spotify, and its songs' names, as the rooms server reads them (worker/playlists.ts). None of
 * the three offers a way in for this: their own web pages' unpublished interfaces (网易云, QQ 音乐)
 * and Spotify's embed page, so any of them can stop working. Pure: the phone finds the link, the
 * rooms server reads the songs.
 */

export type ListFrom = "ne" | "qq" | "sp";
export type NamedSong = { t: string; a: string };

/** each app's hosts: its pages, and its share links that lead to them */
const HOSTS: Record<ListFrom, RegExp> = {
  ne: /^(?:[a-z0-9-]+\.)?(?:music\.163\.com|163cn\.tv)$/i,
  qq: /^(?:[a-z0-9-]+\.)?y\.qq\.com$/i,
  sp: /^(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)$/i,
};

/** Which app a host is, or null. */
export function fromOf(host: string): ListFrom | null {
  for (const k of Object.keys(HOSTS) as ListFrom[]) if (HOSTS[k].test(host)) return k;
  return null;
}

/**
 * The first link in what was pasted (an app's share text: "分享歌单… https://163cn.tv/xxxx (来自@网易云
 * 音乐)") that is one of the three apps', or null. A Spotify `spotify:playlist:` name counts too.
 */
export function listLinkOf(text: string): { from: ListFrom; url: string } | null {
  const sp = /spotify:playlist:([A-Za-z0-9]{22})/.exec(text);
  if (sp) return { from: "sp", url: `https://open.spotify.com/playlist/${sp[1]}` };
  for (const m of text.matchAll(/https?:\/\/[^\s"'<>，。、）)】]+/gi)) {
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

/** The playlist's id in one of the apps' page links (after any share link's redirects), or null. */
export function listIdOf(from: ListFrom, link: string): string | null {
  let u: URL;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  if (from === "ne") {
    // music.163.com/playlist?id=…, /#/playlist?id=…, y.music.163.com/m/playlist?id=…
    const q = u.searchParams.get("id") ?? new URLSearchParams(u.hash.split("?")[1] ?? "").get("id");
    return q && /^\d{3,15}$/.test(q) && /playlist/.test(u.pathname + u.hash) ? q : null;
  }
  if (from === "qq") {
    // y.qq.com/n/ryqq/playlist/…, i.y.qq.com/n2/m/share/details/taoge.html?id=…
    const p = /\/playlist\/(\d{3,15})/.exec(u.pathname)?.[1];
    const q = u.searchParams.get("id") ?? u.searchParams.get("disstid");
    return p ?? (q && /^\d{3,15}$/.test(q) && /taoge|playlist|disstid/.test(u.href) ? q : null);
  }
  const m = /\/playlist\/([A-Za-z0-9]{22})(?:$|[/?#])/.exec(u.pathname + "/");
  return m ? m[1] : null;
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

/** QQ 音乐: the playlist's name and songs (its 歌单 answer). */
export function qqSongs(data: unknown): { name: string; songs: NamedSong[] } {
  const cd = (data as { cdlist?: { dissname?: unknown; songlist?: { songname?: unknown; title?: unknown; singer?: unknown }[] }[] })?.cdlist?.[0];
  const songs = (cd?.songlist ?? []).map((s) => ({ t: clean(s.songname ?? s.title, 80), a: names(s.singer) })).filter((s) => s.t);
  return { name: clean(cd?.dissname, 80), songs };
}

/** Spotify: the playlist's name and songs from its embed page (the page's own data, in its order). */
export function spSongs(html: string): { name: string; songs: NamedSong[] } {
  const m = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) return { name: "", songs: [] };
  let d: unknown;
  try {
    d = JSON.parse(m[1]);
  } catch {
    return { name: "", songs: [] };
  }
  const e = (d as { props?: { pageProps?: { state?: { data?: { entity?: { name?: unknown; title?: unknown; trackList?: { title?: unknown; subtitle?: unknown }[] } } } } } })?.props?.pageProps?.state?.data?.entity;
  const songs = (e?.trackList ?? []).map((x) => ({ t: clean(x.title, 80), a: clean(x.subtitle, 80).replace(/\s*,\s*/g, " / ") })).filter((s) => s.t);
  return { name: clean(e?.name ?? e?.title, 80), songs };
}
