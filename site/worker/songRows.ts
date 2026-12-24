import { SONG_ROWS } from "../src/data/songs";

/** songs asked for at a time: more than one record of 一人一首 holds */
const MOST = 40;

/**
 * GET /api/songs?ids=1,2,3: those songs of our list, whole (their previews and covers), for one phone playing
 * 一人一首. It finds them by a small index of its own (src/party/tune/find.ts) and needs these few, not all
 * eleven thousand. The same list the tables here deal from; nothing about who asked.
 */
export function songRows(url: URL): Response {
  const want = new Set(
    (url.searchParams.get("ids") ?? "")
      .split(",")
      .slice(0, MOST)
      .map(Number)
      .filter((n) => Number.isSafeInteger(n) && n > 0),
  );
  const rows = want.size ? SONG_ROWS.filter((r) => want.has(r[0])) : [];
  return new Response(JSON.stringify({ rows }), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
}
