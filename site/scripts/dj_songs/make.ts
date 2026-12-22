/**
 * 打碟's party songs (src/data/djSongs.ts), made from wanted.txt: add a line there (title | singer | kinds)
 * and run, in site/:
 *
 *   npx tsx scripts/dj_songs/make.ts             what's new is looked for in playlists.txt's playlists (3 units
 *                                                of YouTube's daily 10,000 each, read once a day)
 *   npx tsx scripts/dj_songs/make.ts --search 20 and up to 20 of the ones still missing by search, 100 units
 *                                                each: after midnight Pacific, when the day's allowance starts
 *
 * It asks through the site's own rooms server (the key stays in Cloudflare). A song that has its video keeps
 * it; every one is checked to be there still, and to play on our pages in Canada, and what's gone or missing
 * is said at the end, and what's no song's length ("!": a ten-hour mix, a film). Look at what it found ("+")
 * before you commit it: the right song, the singer's own, one song only. (lengths.py plays them in YouTube's
 * own player instead, for when the rooms server can't say.)
 * One you know better: its id after the kinds, as `@VIDEOID`. The answers are kept in the system's
 * temporary folder, so running it again costs nothing.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toSimplified } from "../../src/data/t2s";
import { lengthOf, YT_ID, type YtHit } from "../../src/shared/dj/youtube";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "../../src/data/djSongs.ts");
const KEPT = join(tmpdir(), "changle-dj-songs.json");
const API = "https://rooms.changle.ca/api/yt/";
/** (Cloudflare turns a script away that doesn't say its name) */
const get = (what: string) => fetch(API + what, { headers: { "User-Agent": "changle-dj-songs (+https://changle.ca)" } });
const at = process.argv.indexOf("--search");
const SEARCHES = at < 0 ? 0 : Number(process.argv[at + 1] ?? 20);

type Wanted = { t: string; a: string; kinds: string; also: string[]; pin?: string };
const lines = (f: string) => readFileSync(join(HERE, f), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
const wanted: Wanted[] = lines("wanted.txt").map((l) => {
  const [t, a, kinds = "", more = ""] = l.split("|").map((x) => x.trim());
  const also = more.split(",").map((x) => x.trim()).filter(Boolean);
  const pin = also.find((x) => x.startsWith("@"))?.slice(1);
  if (!t || !a || (pin && !YT_ID.test(pin))) throw new Error(`wanted.txt: ${l}`);
  return { t, a, kinds: kinds.split(/\s+/).filter(Boolean).join(" "), also: also.filter((x) => !x.startsWith("@")), ...(pin ? { pin } : {}) };
});

const kept: Record<string, YtHit[]> = existsSync(KEPT) ? (JSON.parse(readFileSync(KEPT, "utf8")) as Record<string, YtHit[]>) : {};
/** "quota" once the day's allowance is used up */
async function ask(what: string): Promise<YtHit[] | "quota"> {
  if (kept[what]) return kept[what];
  const d = (await (await get(what)).json().catch(() => null)) as { hits?: YtHit[]; quota?: boolean } | null;
  if (d?.quota) return "quota";
  if (d?.hits) {
    kept[what] = d.hits;
    writeFileSync(KEPT, JSON.stringify(kept));
  }
  return d?.hits ?? [];
}

const fold = (s: string) => toSimplified(s.toLowerCase().normalize("NFKC")).replace(/[^\p{L}\p{N}]+/gu, "");
/** singers as their channels write them */
const WHO = Object.fromEntries(lines("singers.txt").map((l) => [l.split("|")[0].trim(), l.split("|")[1].split(",").map((x) => x.trim())]));
/** not the song itself, or more than the one song */
const NOT = /串[烧燒]|cover|翻唱|伴奏|instrumental|karaoke|卡拉ok|ktv|reaction|slowed|sped up|nightcore|1 hour|[一1]小[时時]|合[辑輯集]|playlist|歌[单單]|mashup|remix|tutorial|dance practice|teaser|making|behind|live|[现現][场場]|演唱[会會]|concert|500首|经典老歌尽在/i;
const THEIRS = /vevo|official|唱片|music|records|entertainment|labels|滾石|華納|索尼|環球|universal|相信|topic/i;
function best(w: Wanted, hits: readonly YtHit[]): YtHit | null {
  const title = fold(w.t);
  const also = w.also.map(fold).filter(Boolean);
  const who = [w.a, ...(WHO[w.a] ?? [])].map(fold);
  let top: { n: number; h: YtHit } | null = null;
  for (const h of hits) {
    const t = fold(h.t);
    const named = t.includes(title) ? 3 : also.some((x) => t.includes(x)) ? 1.5 : 0;
    if (!named || !who.some((x) => t.includes(x) || fold(h.a).includes(x))) continue;
    const several = (h.t.match(/《/g) ?? []).length > 1 || (h.t.match(/[+、\/]/g) ?? []).length > 2;
    const n = named + (/official|官方|\bmv\b|m\/v|music video/i.test(h.t) ? 2 : 0) + (THEIRS.test(h.a) ? 1.5 : 0) - (NOT.test(h.t) || several ? 4 : 0) - Math.max(0, t.length - title.length - 60) / 60;
    if (!top || n > top.n) top = { n, h };
  }
  return top && top.n >= 2.5 ? top.h : null;
}

// what the list has now: those keep their videos, unless wanted.txt says otherwise
const now = new Map([...readFileSync(OUT, "utf8").matchAll(/^ {2}(\[".*"\]),$/gm)].map((m) => JSON.parse(m[1]) as [string, string, string, string]).map(([yt, t, a]) => [`${t}|${a}`, yt]));
const found = new Map<Wanted, { yt: string; fresh?: YtHit }>();
for (const w of wanted) {
  const yt = w.pin ?? now.get(`${w.t}|${w.a}`);
  if (yt) found.set(w, { yt });
}
const missing = () => wanted.filter((w) => !found.has(w));
if (missing().length) {
  const pool: YtHit[] = [];
  for (const id of lines("playlists.txt")) {
    const hits = await ask(`list?id=${id.split(/\s/)[0]}`);
    if (hits === "quota") break;
    pool.push(...hits);
  }
  for (const w of missing()) {
    const h = best(w, pool);
    if (h) found.set(w, { yt: h.id, fresh: h });
  }
  for (const w of missing().slice(0, SEARCHES)) {
    const hits = await ask(`search?q=${encodeURIComponent(/\p{Script=Han}/u.test(w.t + w.a) ? `${w.a} ${w.t} 官方 MV` : `${w.a} ${w.t} official`)}`);
    if (hits === "quota") {
      console.log("YouTube's searches for today are used up: the rest after midnight Pacific.");
      break;
    }
    const h = best(w, hits);
    if (h) found.set(w, { yt: h.id, fresh: h });
  }
}

// every one there still, playable on our pages in Canada, and as long as a song is (a unit for fifty)
const all = [...new Set([...found.values()].map((x) => x.yt))];
let can: Map<string, number> | null = new Map();
for (let i = 0; can && i < all.length; i += 50) {
  const d = (await (await get(`look?ids=${all.slice(i, i + 50).join(",")}`)).json().catch(() => null)) as { can?: Record<string, number> } | null;
  if (d?.can) for (const [yt, s] of Object.entries(d.can)) can.set(yt, s);
  else can = null;
}
if (!can) console.log("YouTube didn't say which of them still play: none checked. Run it again later.");
const used = new Set<string>();
const rows: string[] = [];
for (const w of wanted) {
  const f = found.get(w);
  if (!f) console.log(`- no video: ${w.t} / ${w.a}`);
  else if (can && !can.has(f.yt)) console.log(`- its video is gone, or can't play here: ${w.t} / ${w.a} (${f.yt})`);
  else if (used.has(f.yt)) console.log(`- the same video as another: ${w.t} / ${w.a} (${f.yt})`);
  else {
    const s = can?.get(f.yt) ?? 0;
    if (f.fresh) console.log(`+ ${w.t} / ${w.a}: ${f.fresh.t} @${f.fresh.a} (${f.yt}, ${lengthOf(s)})`);
    if (s && (s < 80 || s > 420)) console.log(`! ${lengthOf(s)} long: ${w.t} / ${w.a} (${f.yt})`);
    used.add(f.yt);
    rows.push(`  ${JSON.stringify([f.yt, w.t, w.a, w.kinds]).replace(/","/g, '", "')},`);
  }
}
writeFileSync(
  OUT,
  `/**
 * 打碟 · 点歌台 (Dec 21): party songs one tap away, their videos on YouTube already found, so asking for
 * one costs no search and starts at once. Titles, singers and video ids only: the big screen plays them
 * in YouTube's own player. Made by scripts/dj_songs/make.ts from its list (wanted.txt: add a song there
 * and run it again; it checks every video can still be played here).
 *
 * [video id, title, singer, kinds (DJ_MOODS' keys, in shared/dj/moods.ts, and \`slow\`, in plan.ts)]
 */
export type DjSong = [yt: string, t: string, a: string, moods: string];

export const DJ_SONGS: DjSong[] = [
${rows.join("\n")}
];
`,
);
console.log(`${rows.length} songs of ${wanted.length}`);
