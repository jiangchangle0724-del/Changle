/*
 * Her films (src/party/dj/film/, made by scripts/dj-dancer/film). Run with `npx tsx tests/dancer-film.test.ts`
 *  1. Every film the page may ask for is there, reads, and is what it says: its dance one of hers at that dance's own tempo,
 *     whole bars, its frames as many as its length at some twenty-odd a second, each a WebP as big as the page expects; not
 *     too heavy to send to a TV; and nothing in the folder the page doesn't use.
 *  2. Which film when: every look has one at every tempo, eight bars each, the same on every screen, danced no faster and no
 *     slower than looks natural (dances.ts), but for very slow songs.
 *  3. The reel: the frame for a beat, round and round the loop; the next few kept ready and no more; a frame that isn't
 *     ready yet stands in the last one that is; every other one when it's told to.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DANCES, LOOKS } from "../src/party/dj/dancer/dances";
import { filmAt, filmFile, filmRate, FILMS, FILMS_MADE, idleFilm } from "../src/party/dj/film/films";
import { readFilm, Reel, type FilmFile, type Picture } from "../src/party/dj/film/reel";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const here = fileURLToPath(new URL("..", import.meta.url));
const dir = join(here, "public/models/dancer/film");

/* ---- 1 ---- */
const webp = (b: Uint8Array) => {
  const s = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (s(0, 4) !== "RIFF" || s(8, 4) !== "WEBP" || s(12, 4) !== "VP8 ") return null;
  return [(b[26] | (b[27] << 8)) & 0x3fff, (b[28] | (b[29] << 8)) & 0x3fff];
};
const films = new Map<string, FilmFile>();
let heaviest = 0;
for (const f of FILMS) {
  const path = join(here, "public", filmFile(f.id).split("?")[0]);
  if (!existsSync(path)) {
    ok(false, `${f.id}: its film is there`);
    continue;
  }
  const u = readFileSync(path);
  heaviest = Math.max(heaviest, u.length);
  const film = readFilm(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer);
  films.set(f.id, film);
  const h = film.head;
  const d = DANCES.find((x) => x.id === f.dance);
  const secs = (h.beats / h.bpm) * 60;
  const fps = h.frames / secs;
  const sizes = h.sizes.map((s, i) => webp(film.bytes.subarray(film.at[i], film.at[i] + s)));
  const right = sizes.every((s) => s && s[0] === h.w && s[1] === (h.h / 4) * 7);
  ok(h.id === f.id && h.dance === f.dance && !!d && Math.abs(d.bpm - h.bpm) < 0.5 && h.beats % 4 === 0 && fps > 19 && fps < 31 && h.foot > 0.8 && h.foot < 0.95 && right, `${f.id}: ${h.dance} in ${h.outfit}, ${h.beats} beats at ${h.bpm}, ${h.frames} frames (${fps.toFixed(1)} a second) of ${h.w} by ${h.h}, ${(u.length / 1e6).toFixed(1)} MB`);
}
ok(heaviest < 9e6, `none heavier than a TV should fetch for one dance (the heaviest ${(heaviest / 1e6).toFixed(1)} MB)`);
const there = existsSync(dir) ? readdirSync(dir) : [];
const used = FILMS.map((f) => `${f.id}.film`);
ok(there.every((f) => used.includes(f)), `nothing in the folder the page doesn't use (${there.filter((f) => !used.includes(f)).join(", ") || "none"})`);
const made = createHash("sha256");
for (const f of [...used].sort()) if (existsSync(join(dir, f))) made.update(f).update(readFileSync(join(dir, f)));
const now = made.digest("hex").slice(0, 8);
ok(FILMS_MADE === now, `their addresses are this making of them (films.ts: FILMS_MADE = "${now}")`);

/* ---- 2 ---- */
{
  const bad: string[] = [];
  const seen = new Set<string>();
  for (const look of LOOKS)
    for (let bpm = 60; bpm <= 180; bpm += 2)
      for (const b of [0, 31, 32, 64, 100, 640]) {
        const f = filmAt(b, look, bpm);
        if (!f) bad.push(`${look} ${bpm}`);
        else {
          seen.add(f.id);
          // (natural from 72 up; a slower song than that has the nearest there is)
          if (bpm >= 72 && filmRate(f, bpm).off) bad.push(`${f.id} at ${bpm}`);
          if (filmAt(b - (b % 32), look, bpm)?.id !== f.id) bad.push(`${f.id} changes inside its eight bars`);
        }
      }
  ok(!bad.length, `every look has a film at every tempo from 60 to 180, danced as it's natural (${[...new Set(bad)].slice(0, 6).join(", ") || "all"})`);
  ok(FILMS.every((f) => seen.has(f.id)), `every film is on some time (${FILMS.filter((f) => !seen.has(f.id)).map((f) => f.id).join(", ") || "all"})`);
  ok(idleFilm(), "one for when no song plays");
}

/* ---- 3 ---- */
{
  const n = 48;
  const film: FilmFile = { head: { id: "t", dance: "rumba", outfit: "x", beats: 8, bpm: 100, w: 4, h: 4, frames: n, foot: 0.9, sizes: Array(n).fill(2) }, bytes: new Uint8Array(n * 2).map((_, i) => i >> 1), at: Array.from({ length: n }, (_, i) => i * 2) };
  const open = new Set<number>();
  const waiting: (() => void)[] = [];
  const read = async (b: Blob) => {
    const i = new Uint8Array(await b.arrayBuffer())[0];
    await new Promise<void>((go) => waiting.push(go));
    open.add(i);
    return { width: 4, height: 6, i, close: () => open.delete(i) } as unknown as Picture;
  };
  const flush = async (k = 1e9) => {
    for (let r = 0; r < 12; r++) {
      await new Promise((go) => setTimeout(go, 0));
      for (const go of waiting.splice(0, k)) go();
    }
    await new Promise((go) => setTimeout(go, 0));
  };
  const r = new Reel(film, read);
  ok(r.frameAt(0) === 0 && r.frameAt(1) === 6 && r.frameAt(8) === 0 && r.frameAt(9) === 6 && r.frameAt(-1) === 42 && r.frameAt(7.999) === 47, "the frame for a beat, round the loop and before it");
  ok(r.at(46) === null, "none ready at first: nothing to show");
  for (let k = 0; k < 6; k++) {
    await flush();
    r.at(46);
  }
  const got = r.at(46);
  ok(got?.frame === 46 && got.late === 0 && r.has(46), "then the one that's asked for");
  ok([46, 47, 0, 1, 2, 3, 4].every((i) => open.has(i)) && open.size === 7, `and the next ones, over the loop's join, no more (${[...open].join(" ")})`);
  const on = r.at(6);
  ok(on?.frame === 4 && on.late === 2, "one that isn't ready yet: the last one before it stands in");
  for (let k = 0; k < 6; k++) {
    await flush();
    r.at(6);
  }
  ok(r.at(6)?.frame === 6 && !open.has(46) && open.size === 7, "and what's gone by is let go");
  r.step = 2;
  ok(r.frameAt(1.2) === 6 && r.frameAt(1.4) === 8, "every other one, when the TV can't read them all");
  r.dispose();
  await flush();
  ok(open.size === 0, "all of it let go at the end");
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");
