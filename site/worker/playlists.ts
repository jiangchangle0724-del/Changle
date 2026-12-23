/**
 * 导入歌单 from other apps (Steve on Dec 2: "上两个可以先做"): a 网易云音乐, QQ 音乐, Spotify or Apple Music
 * link (a share link too, followed to the app's own page, and only to the apps' own hosts): a
 * playlist's or an album's first 50 songs, their names and singers; or one song's (Dec 22):
 *
 *   GET /api/yt/other?url=LINK   { from, name, songs: [{ t, a }] }, or { from, one: { t, a } } for a
 *                                song's own link; { error: "link" } for a link that isn't one of
 *                                theirs, "none" for one with nothing readable (private, or gone),
 *                                "read" when the app didn't answer as expected
 *
 * Through the apps' own web pages' unpublished interfaces (网易云, QQ 音乐), Spotify's embed page and
 * Apple's public lookup: no key, no cost, and any of them can stop working. Cached at the edge for an hour. The songs' videos
 * are found later, one search each, only for the ones that come up (the big screen: party/dj/find.ts).
 */
import { amSongs, fromOf, neAlbum, neList, neSongs, qqAlbum, qqSong, qqSongs, spSongs, thingOf, type LinkKind, type ListFrom, type NamedSong } from "../src/shared/dj/playlists";

/** songs read at most */
const MOST = 50;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

/** Where a link lands, after a share link's redirects (three at most, each to one of the apps' hosts). */
async function landing(link: string): Promise<{ from: ListFrom; kind: LinkKind; id: string } | null> {
  let url = link;
  for (let i = 0; i < 4; i++) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return null;
    }
    const from = fromOf(u.hostname);
    if (!from || (u.protocol !== "https:" && u.protocol !== "http:")) return null;
    const thing = thingOf(from, u.href);
    if (thing) return { from, ...thing };
    if (i === 3) return null;
    const r = await fetch(u.href, { redirect: "manual", headers: { "User-Agent": UA } });
    const next = r.headers.get("Location");
    if (!next || r.status < 300 || r.status >= 400) return null;
    url = new URL(next, u).href;
  }
  return null;
}

async function read(from: ListFrom, kind: LinkKind, id: string): Promise<{ name: string; songs: NamedSong[] }> {
  const json = async (url: string, referer: string): Promise<unknown> => (await fetch(url, { headers: { "User-Agent": UA, Referer: referer } })).json();
  if (from === "ne") {
    const ne = (path: string) => json(`https://music.163.com/api/${path}`, "https://music.163.com/");
    if (kind === "album") return neAlbum(await ne(`v1/album/${id}`));
    const head = kind === "song" ? { name: "", ids: [Number(id)] } : neList(await ne(`v6/playlist/detail?id=${id}`), MOST);
    if (!head.ids.length) return { name: head.name, songs: [] };
    return { name: head.name, songs: neSongs(await ne(`v3/song/detail?c=${encodeURIComponent(JSON.stringify(head.ids.map((x) => ({ id: x }))))}`), head.ids) };
  }
  if (from === "qq") {
    const qq = (path: string) => json(`https://c.y.qq.com/${path}`, "https://y.qq.com/");
    if (kind === "song") {
      const one = qqSong(await qq(`v8/fcg-bin/fcg_play_single_song.fcg?${/^\d+$/.test(id) ? "songid" : "songmid"}=${id}&tpl=yqq_song_detail&format=json`));
      return { name: "", songs: one ? [one] : [] };
    }
    if (kind === "album") return qqAlbum(await qq(`v8/fcg-bin/fcg_v8_album_info_cp.fcg?albummid=${id}&format=json`));
    return qqSongs(await qq(`qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlymusic=0&format=json&disstid=${id}`));
  }
  if (from === "am") {
    // (a song sold in one country only isn't in another's shop)
    for (const shop of ["CA", "CN", "TW"]) {
      const got = amSongs(await json(`https://itunes.apple.com/lookup?id=${id}&entity=song&limit=${MOST}&country=${shop}`, "https://music.apple.com/"));
      if (got.songs.length) return got;
    }
    return { name: "", songs: [] };
  }
  return spSongs(await (await fetch(`https://open.spotify.com/embed/${kind === "song" ? "track" : kind === "album" ? "album" : "playlist"}/${id}`, { headers: { "User-Agent": UA } })).text());
}

export async function otherList(url: URL, ctx: ExecutionContext): Promise<Response> {
  const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": status === 200 ? "public, max-age=3600" : "no-store" } });
  const at = await landing((url.searchParams.get("url") ?? "").trim().slice(0, 500)).catch(() => null);
  if (!at) return send({ error: "link" }, 400);
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`https://rooms.changle.ca/__list/${at.from}/${at.kind}/${at.id}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  let got: { name: string; songs: NamedSong[] };
  try {
    got = await read(at.from, at.kind, at.id);
  } catch {
    return send({ error: "read" }, 502);
  }
  if (!got.songs.length) return send({ error: "none" }, 404);
  const res = send(at.kind === "song" ? { from: at.from, one: got.songs[0] } : { from: at.from, name: got.name, songs: got.songs.slice(0, MOST) });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
