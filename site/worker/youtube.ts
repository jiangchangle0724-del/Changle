/**
 * 打碟 · DJ Booth: songs asked for from YouTube (Steve on Nov 2: whole real songs, played on the big
 * screen through YouTube's own player, never downloaded; his plan's 观众点歌). Two lookups for the
 * phones, from the edge:
 *
 *   GET /api/yt/info?id=VIDEO      a link's video by its id: title and channel (YouTube's oEmbed, no key)
 *                              and, with the key, its length (one unit). One that can't play here: 404,
 *                              { error, why, t, a }, `why` as in shared/dj/youtube.ts `YtNo` (Dec 24)
 *   GET /api/yt/search?q=WORDS     up to 6 videos that can be embedded, 12 to sing to (the YouTube Data API: needs the
 *                              owner's YOUTUBE_API_KEY, a Cloudflare secret; { nokey: true } without it,
 *                              { quota: true } once the key's searches for the day are used up); `out`, the
 *                              ones found that can't play here, by id and name, and why (Dec 24). With
 *                              `&any=1` (Dec 25) the ones kept to YouTube's own site are looked for too
 *                              (the phones ask it when none that plays here came up: src/party/dj/out.ts); with `&free=1`
 *                              (Dec 26) none is left out for its words, 12 of them: the same song in the place of a
 *                              video for signed-in adults
 *   GET /api/yt/list?id=PLAYLIST   导入歌单 (Steve on Dec 2): a playlist's name and its first 50 videos that
 *                              can be embedded, in its order (three calls of the Data API, a unit each:
 *                              a search costs a hundred; { nokey } and { quota } as for a search)
 *   GET /api/yt/look?ids=A,B   of up to 50 videos, the ones that can play here, each with its length in
 *                              seconds: { can: { A: 298 } } (one unit; scripts/dj_songs/make.ts asks it
 *                              about every song on the phones' 点歌 page)
 *   GET /api/yt/bpm?id=VIDEO       the video's song's tempo, for the big screen's dancers (Steve on Nov 12:
 *                              "机器人没有跟着音乐一起跳"): its title (oEmbed) looked up in Deezer's
 *                              catalogue (no key, free), { bpm } or { bpm: null, why }; one of our own songs' (shared/dj/tempos.ts,
 *                              Dec 31) with what it is to dance to, { bpm, look }
 *
 * A link's answer is cached at the edge for a day, a search's for four weeks (a song's videos hardly
 * change, and a search costs a hundredth of the key's daily allowance: the same song asked for again
 * costs nothing; a week till Dec 21, and 30 days is the most YouTube's rules let an answer be kept),
 * a tempo's for a month (an hour when nothing was found).
 *
 * What was found is asked about once more (videos.list, one unit; Dec 22): a video kept from Canada, from
 * other sites or for signed-in adults would only show an error on the big screen, so it isn't offered, and
 * the rest say how long they are (可惜没如果's first hit was a twelve-minute film).
 */
import { otherList } from "./playlists";
import { versionTempo } from "../src/shared/dj/ours";
import { tempoOf } from "../src/shared/dj/tempos";
import { hitsOf, KARAOKE, lessOf, listHitsOf, playableOf, songQueries, timed, tracksOf, unescape, wholeFirst, whyNot, YT_ID, YT_LIST, type YtHit, type YtNo } from "../src/shared/dj/youtube";

const clip = (s: unknown, n: number) => (typeof s === "string" ? unescape(s).replace(/\s+/g, " ").trim().slice(0, n) : "");

type Env = { YOUTUBE_API_KEY?: string };

/** Where the big screens are. */
const HERE = "CA";
/** a search for a video to sing to: many of those are kept to YouTube's own site, so twice as many are looked at (it costs the same) */
const KTV = new RegExp(KARAOKE, "i");

/** One question to the YouTube Data API: its answer, or what went wrong (`quota`: the key's day is used up; `gone`: no such playlist). */
async function dataApi(env: Env, what: string, params: Record<string, string>) {
  const api = new URL(`https://www.googleapis.com/youtube/v3/${what}`);
  for (const [k, v] of Object.entries({ ...params, key: env.YOUTUBE_API_KEY! })) api.searchParams.set(k, v);
  const r = await fetch(api);
  if (r.ok) return { ok: true as const, data: (await r.json()) as unknown };
  const why = JSON.stringify(await r.json().catch(() => null));
  return { ok: false as const, status: r.status, quota: r.status === 429 || /quota|dailyLimit|rateLimit/i.test(why), gone: r.status === 404 || /playlistNotFound|playlistItemsNotAccessible/i.test(why) };
}
/** The videos found, less what can't play here (`out`: those, and why), with their lengths; as they are when YouTube doesn't say. */
async function lookedAt(env: Env, hits: YtHit[]): Promise<{ hits: YtHit[]; out: { id: string; t: string; a: string; why: YtNo }[] }> {
  if (!hits.length) return { hits, out: [] };
  const st = await dataApi(env, "videos", { part: "status,contentDetails", id: hits.map((h) => h.id).join(",") });
  if (!st.ok) return { hits, out: [] };
  return { hits: timed(hits, playableOf(st.data, HERE)), out: hits.flatMap((h) => ((why) => (why ? [{ id: h.id, t: h.t, a: h.a, why }] : []))(whyNot(st.data, h.id, HERE))) };
}

/** /yt/info and /yt/search: an answer, or null when the path is neither. */
export async function youtube(path: string, url: URL, env: Env, ctx: ExecutionContext, /** may this network have one more search that isn't kept? */ may: () => Promise<boolean> = async () => true): Promise<Response | null> {
  if (path === "/yt/bpm") return bpmOf(url, ctx);
  if (path === "/yt/list") return listOf(url, env, ctx);
  if (path === "/yt/look") return lookOf(url, env);
  // (a playlist from 网易云, QQ 音乐 or Spotify: worker/playlists.ts)
  if (path === "/yt/other") return otherList(url, ctx);
  if (path !== "/yt/info" && path !== "/yt/search") return null;
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`https://rooms.changle.ca/__yt${path}?${path === "/yt/info" ? `id=${url.searchParams.get("id") ?? ""}` : `q=${encodeURIComponent((url.searchParams.get("q") ?? "").trim().toLowerCase())}`}`);
  const keep = path === "/yt/search" ? 28 * 86400 : 86400;
  const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": status === 200 ? `public, max-age=${keep}` : "no-store" } });
  if (path === "/yt/info") {
    const id = url.searchParams.get("id") ?? "";
    if (!YT_ID.test(id)) return send({ error: "id" }, 400);
    const hit = await cache.match(key);
    if (hit) return hit;
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
    const d = r.ok ? ((await r.json()) as { title?: unknown; author_name?: unknown }) : null;
    let it: YtHit = { id, t: clip(d?.title, 120), a: clip(d?.author_name, 80) };
    // (a private, removed or unembeddable video has no oEmbed: 401 for one its owner keeps to YouTube)
    let no: YtNo | null = d ? null : r.status === 401 ? "site" : "gone";
    // (it may have one, and still not play here: kept from Canada, or for signed-in adults)
    const st = env.YOUTUBE_API_KEY ? await dataApi(env, "videos", { part: "snippet,status,contentDetails", id }) : null;
    if (st?.ok) {
      no = whyNot(st.data, id, HERE) ?? no;
      const about = (st.data as { items?: { snippet?: { title?: unknown; channelTitle?: unknown } }[] }).items?.[0]?.snippet;
      if (!it.t) it = { id, t: clip(about?.title, 120), a: clip(about?.channelTitle, 80) };
      const s = playableOf(st.data, HERE).get(id);
      if (s) it = { ...it, s };
    }
    // (it can't: why, and its name, so the phone can look for the same song somewhere it can)
    if (no || !it.t) return send({ error: "none", why: no ?? "gone", ...(it.t ? { t: it.t, a: it.a } : {}) }, 404);
    const res = send(it);
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  }
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  // (no key yet: an answer, not an error, so the phones' consoles stay quiet)
  if (!env.YOUTUBE_API_KEY) return new Response(JSON.stringify({ nokey: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (q.length < 2) return send({ error: "q" }, 400);
  const any = url.searchParams.get("any") === "1";
  const free = url.searchParams.get("free") === "1";
  const at = any || free ? new Request(`${key.url}&${any ? "any" : "free"}=1`) : key;
  const hit = await cache.match(at);
  const kept = hit ? ((await hit.clone().json().catch(() => null)) as { hits?: unknown[]; out?: { id?: string }[]; less?: number } | null) : null;
  // nothing at all by these words (lessOf): asked with a little less of them, once (`less`: it was; `bare`: kept before Dec 26, it wasn't)
  const less = lessOf(q);
  const none = (x: { hits?: unknown[]; out?: unknown[] } | null) => !!x && !x.hits?.length && !x.out?.length;
  const bare = !!less && none(kept) && !kept?.less;
  // (kept before Dec 25, one that left some out didn't say their ids: asked again)
  if (hit && !bare && !kept?.out?.some((x) => !x.id)) return hit;
  // (a network that has looked for so many new ones today hears what everybody does once the key's are used up)
  if (!(await may())) return new Response(JSON.stringify({ quota: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const ask = (words: string) => dataApi(env, "search", { part: "snippet", type: "video", ...(any ? { safeSearch: "none" } : { videoEmbeddable: "true", videoSyndicated: "true", safeSearch: free ? "none" : "moderate" }), maxResults: free || KTV.test(q) ? "12" : "6", q: words });
  const r = await ask(bare ? less : q);
  if (!r.ok) {
    // the key's searches for the day are used up ({ quota }), or the key can't search at all (not a
    // key, or the YouTube Data API not switched on for it: as good as no key): answers the phones can
    // say, not errors; links still work
    if (![400, 403, 429].includes(r.status)) return send({ error: "search" }, 502);
    return new Response(JSON.stringify(r.quota ? { quota: true } : { nokey: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  let found = await lookedAt(env, hitsOf(r.data));
  let tried = bare;
  if (less && !tried && none(found)) {
    const r2 = await ask(less);
    // (the day's searches ran out on this one: not kept, so it's asked again tomorrow)
    if (!r2.ok) return new Response(JSON.stringify(found), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    found = await lookedAt(env, hitsOf(r2.data));
    tried = true;
  }
  const res = send(tried ? { ...found, hits: wholeFirst(found.hits, q), less: 1 } : found);
  ctx.waitUntil(cache.put(at, res.clone()));
  return res;
}

/**
 * /yt/list: a playlist's name and its videos that can be played here (embeddable, public or unlisted),
 * the first 50 in its order; cached at the edge for an hour (a playlist changes more than a song's
 * videos do). `{ error: "none" }` for one that's private or gone.
 */
async function listOf(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const id = url.searchParams.get("id") ?? "";
  const plain = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": status === 200 ? "public, max-age=3600" : "no-store" } });
  if (!YT_LIST.test(id)) return send({ error: "id" }, 400);
  if (!env.YOUTUBE_API_KEY) return plain({ nokey: true });
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`https://rooms.changle.ca/__yt/list?id=${id}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const [head, items] = await Promise.all([dataApi(env, "playlists", { part: "snippet", id }), dataApi(env, "playlistItems", { part: "snippet,status", maxResults: "50", playlistId: id })]);
  for (const r of [head, items]) {
    if (r.ok) continue;
    if (r.quota) return plain({ quota: true });
    if (r.gone) return send({ error: "none" }, 404);
    return r.status === 400 || r.status === 403 ? plain({ nokey: true }) : send({ error: "list" }, 502);
  }
  const name = clip(((head as { data: { items?: { snippet?: { title?: unknown } }[] } }).data.items ?? [])[0]?.snippet?.title, 120);
  const hits = listHitsOf((items as { data: unknown }).data);
  if (!name && !hits.length) return send({ error: "none" }, 404);
  // (only the ones YouTube lets play on another site, here, in the playlist's own order: the big screen's player)
  const can = new Map((await lookedAt(env, hits)).hits.map((h) => [h.id, h]));
  const res = send({ name, hits: hits.flatMap((h) => can.get(h.id) ?? []) });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** /yt/look: which of these videos can play here, and how long each is. Never kept: it's asked to find out what changed. */
async function lookOf(url: URL, env: Env): Promise<Response> {
  const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const ids = (url.searchParams.get("ids") ?? "").split(",");
  if (ids.length > 50 || !ids.every((id) => YT_ID.test(id))) return send({ error: "ids" }, 400);
  if (!env.YOUTUBE_API_KEY) return send({ nokey: true });
  const r = await dataApi(env, "videos", { part: "status,contentDetails", id: ids.join(",") });
  return r.ok ? send({ can: Object.fromEntries(playableOf(r.data, HERE)) }) : r.quota ? send({ quota: true }) : send({ error: "look" }, 502);
}

/** Tracks /yt/bpm looks at, at most, for one video (the catalogue has no tempo for many). */
const LOOKS = 5;

/**
 * /yt/bpm: the video's song's tempo (ours: tempos.ts; another version of one of ours, `near`: ours.ts; any other: a catalogue's), or null and why (`video`: no such video; `match`: no track in
 * the catalogue is it; `tempo`: the ones that are have none). Looked up each way `songQueries` gives,
 * the singer's own tracks first (the next one when one has no tempo), then anyone's of that name.
 */
async function bpmOf(url: URL, ctx: ExecutionContext): Promise<Response> {
  const id = url.searchParams.get("id") ?? "";
  const answer = (body: unknown, keep: number, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": keep ? `public, max-age=${keep}` : "no-store" } });
  if (!YT_ID.test(id)) return answer({ error: "id" }, 0, 400);
  // one on our own list: heard, once and for all
  const ours = tempoOf(id);
  if (ours) return answer(ours, 86400);
  const cache = (caches as unknown as { default: Cache }).default;
  // (bpm3: the answers from before another version of one of ours was known for it aren't kept)
  const key = new Request(`https://rooms.changle.ca/__yt/bpm3?id=${id}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const keep = (body: unknown, s: number) => {
    const res = answer(body, s);
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  };
  try {
    const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
    if (!o.ok) return keep({ bpm: null, why: "video" }, 3600);
    const v = (await o.json()) as { title?: unknown; author_name?: unknown };
    const title = typeof v.title === "string" ? v.title : "";
    const author = typeof v.author_name === "string" ? v.author_name : "";
    // (its KTV version, a concert, another upload: as fast as ours, or nearly, and danced to as ours is)
    const version = versionTempo(title, author);
    if (version) return keep({ ...version, near: true }, 30 * 86400);
    const looked = new Set<number>();
    const others: number[] = [];
    let found = false;
    const tempo = async (track: number) => {
      looked.add(track);
      const t = await fetch(`https://api.deezer.com/track/${track}`);
      if (!t.ok) return 0;
      const bpm = Number(((await t.json()) as { bpm?: unknown }).bpm);
      return bpm >= 40 && bpm <= 250 ? Math.round(bpm * 10) / 10 : 0;
    };
    for (const q of songQueries(title, author)) {
      if (looked.size >= LOOKS) break;
      const r = await fetch(`https://api.deezer.com/search?limit=8&q=${encodeURIComponent(q)}`);
      if (!r.ok) continue;
      for (const c of tracksOf(await r.json(), title, author)) {
        found = true;
        if (looked.has(c.id) || others.includes(c.id)) continue;
        if (!c.theirs) {
          others.push(c.id);
          continue;
        }
        if (looked.size >= LOOKS) break;
        const bpm = await tempo(c.id);
        if (bpm) return keep({ bpm }, 30 * 86400);
      }
    }
    for (const c of others) {
      if (looked.size >= LOOKS) break;
      const bpm = await tempo(c);
      if (bpm) return keep({ bpm }, 30 * 86400);
    }
    return keep({ bpm: null, why: found ? "tempo" : "match" }, 3600);
  } catch {
    return answer({ bpm: null }, 0);
  }
}
