/**
 * 导入歌单 from other apps (Steve on Dec 2: "上两个可以先做"): a 网易云音乐, QQ 音乐 or Spotify playlist's
 * link (a share link too, followed to the app's own page, and only to the three apps' own hosts),
 * and the first 50 of its songs' names and singers:
 *
 *   GET /api/yt/other?url=LINK   { from, name, songs: [{ t, a }] }; { error: "link" } for a link that
 *                                isn't one of theirs, "none" for a playlist with nothing readable
 *                                (private, or gone), "read" when the app didn't answer as expected
 *
 * Through the apps' own web pages' unpublished interfaces (网易云, QQ 音乐) and Spotify's embed page:
 * no key, no cost, and any of them can stop working. Cached at the edge for an hour. The songs' videos
 * are found later, one search each, only for the ones that come up (the big screen: party/dj/find.ts).
 */
import { fromOf, listIdOf, neList, neSongs, qqSongs, spSongs, type ListFrom, type NamedSong } from "../src/shared/dj/playlists";

/** songs read at most */
const MOST = 50;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

/** Where a link lands, after a share link's redirects (three at most, each to one of the apps' hosts). */
async function landing(link: string): Promise<{ from: ListFrom; url: string } | null> {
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
    if (listIdOf(from, u.href)) return { from, url: u.href };
    if (i === 3) return null;
    const r = await fetch(u.href, { redirect: "manual", headers: { "User-Agent": UA } });
    const next = r.headers.get("Location");
    if (!next || r.status < 300 || r.status >= 400) return null;
    url = new URL(next, u).href;
  }
  return null;
}

async function read(from: ListFrom, id: string): Promise<{ name: string; songs: NamedSong[] }> {
  if (from === "ne") {
    const h = { "User-Agent": UA, Referer: "https://music.163.com/" };
    const head = neList(await (await fetch(`https://music.163.com/api/v6/playlist/detail?id=${id}`, { headers: h })).json(), MOST);
    if (!head.ids.length) return { name: head.name, songs: [] };
    const c = JSON.stringify(head.ids.map((x) => ({ id: x })));
    return { name: head.name, songs: neSongs(await (await fetch(`https://music.163.com/api/v3/song/detail?c=${encodeURIComponent(c)}`, { headers: h })).json(), head.ids) };
  }
  if (from === "qq") {
    const r = await fetch(`https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlymusic=0&format=json&disstid=${id}`, { headers: { "User-Agent": UA, Referer: "https://y.qq.com/" } });
    return qqSongs(await r.json());
  }
  return spSongs(await (await fetch(`https://open.spotify.com/embed/playlist/${id}`, { headers: { "User-Agent": UA } })).text());
}

export async function otherList(url: URL, ctx: ExecutionContext): Promise<Response> {
  const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": status === 200 ? "public, max-age=3600" : "no-store" } });
  const at = await landing((url.searchParams.get("url") ?? "").trim().slice(0, 500)).catch(() => null);
  if (!at) return send({ error: "link" }, 400);
  const id = listIdOf(at.from, at.url)!;
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`https://rooms.changle.ca/__list/${at.from}/${id}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  let got: { name: string; songs: NamedSong[] };
  try {
    got = await read(at.from, id);
  } catch {
    return send({ error: "read" }, 502);
  }
  if (!got.songs.length) return send({ error: "none" }, 404);
  const res = send({ from: at.from, name: got.name, songs: got.songs.slice(0, MOST) });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
