/**
 * 歌单空了自动续歌 (Steve on Dec 2): the next song when the 歌单 runs out, picked from the site's song
 * list (src/data/songs.ts) like tonight's: in the language most of tonight's songs were (else the
 * screen's), the singers heard lately first (never the one just heard twice in a row), then the
 * ones that were on the charts, the same kinds of song, the same years; a little chance among the
 * best dozen, so a night doesn't go the same way twice. Never one already heard tonight.
 */
import type { SongRow } from "../songs";

/** what's known of a song heard tonight: its id in the song list (picked from it), its singer or channel */
type Heard = { song?: number; artist?: string };

const fold = (x: string) => x.toLowerCase().replace(/[\s'"’.,!?·・\-_/()（）]+/g, "");
const catsOf = (r: SongRow) => ((r as unknown[])[10] as number | undefined) ?? 0;

export function pickNext(rows: readonly SongRow[], heard: readonly Heard[], lang: number, rand: () => number = Math.random): SongRow | null {
  const byId = new Map(rows.map((r) => [r[0], r]));
  const played = new Set(heard.map((h) => h.song).filter((x): x is number => typeof x === "number"));
  const lately = heard.slice(-6);
  const known = lately.map((h) => (typeof h.song === "number" ? byId.get(h.song) : undefined)).filter((r): r is SongRow => !!r);
  // the language: most of tonight's known songs'
  const count = new Map<number, number>();
  for (const h of heard) {
    const r = typeof h.song === "number" ? byId.get(h.song) : undefined;
    if (r) count.set(r[4], (count.get(r[4]) ?? 0) + 1);
  }
  const want = count.size ? [...count.entries()].sort((a, b) => b[1] - a[1])[0][0] : lang;
  const singers = new Set<string>();
  for (const r of known) {
    singers.add(fold(r[2]));
    if (r[3]) singers.add(fold(r[3]));
  }
  for (const h of lately) if (h.artist) singers.add(fold(h.artist));
  // (not the singer just heard again, back to back)
  const last = heard.at(-1);
  const lastRow = typeof last?.song === "number" ? byId.get(last.song) : undefined;
  const just = new Set([lastRow ? fold(lastRow[2]) : "", last?.artist ? fold(last.artist) : ""].filter(Boolean));
  const cats = known.reduce((m, r) => m | catsOf(r), 0);
  const years = known.map((r) => r[5]).filter((y) => y > 0).sort((a, b) => a - b);
  const year = years.length ? years[years.length >> 1] : 0;
  const scored: { r: SongRow; s: number }[] = [];
  for (const r of rows) {
    if (r[4] !== want || played.has(r[0])) continue;
    const who = fold(r[2]);
    const alias = r[3] ? fold(r[3]) : "";
    if (just.has(who) || (alias && just.has(alias))) continue;
    let s = rand() * 1.5;
    if (singers.has(who) || (alias && singers.has(alias))) s += 3;
    if (r[9] === 1) s += 2;
    if (cats && catsOf(r) & cats) s += 1;
    if (year && r[5] && Math.abs(r[5] - year) <= 6) s += 1;
    scored.push({ r, s });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.s - a.s);
  const best = scored.slice(0, 12);
  return best[Math.floor(rand() * best.length)].r;
}
