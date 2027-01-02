/*
 * Her films (src/party/dj/film/, made by scripts/dj-dancer/film). Run with `npx tsx tests/dancer-film.test.ts`
 *  1. Every film the page may ask for is there, reads, and is what it says: its dance one of hers at that dance's own tempo,
 *     whole bars, its frames as many as its length at some twenty-odd a second, each a WebP as big as the page expects; not
 *     too heavy to send to a TV; and nothing in the folder the page doesn't use. The parts of a longer dance join on: where
 *     one ends on the stage, with the picture it ends in, the next begins.
 *  2. Which film when: every look has two dances or more at every tempo, a longer one all of it, part after part, one that goes
 *     round twice at the most, the same on every screen, near how they were danced but for very slow songs; a song's outfit stays on all song;
 *     each begins on its first beat; another song may start with another. On every beat of the song she's on one of her own
 *     (beats.ts), and between two never much quicker or slower than she was.
 *  3. The reel: the frame for a beat, round and round the loop; the next few kept ready and no more; a frame that isn't
 *     ready yet stands in the last one that is; every other one when it's told to; and between two, how far she is, and how
 *     far to the side (the camera went with her hips: put back, her feet stand still, Dec 31). One that's no loop: to its
 *     last frame and on into the next film's first, or standing there; never back to its start.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DANCE_BEATS, DANCES, lookOf, LOOKS, OUTFITS } from "../src/party/dj/dancer/dances";
import { beatAt, ownBeats, placeAt } from "../src/party/dj/film/beats";
import { ACT_BPM, actIn, actRate, ACTS, filmAt, filmBpm, filmFile, type FilmId, filmOn, filmRate, FILMS, FILMS_MADE, goesOn, idleFilm, KISS, RETIRED, standOf, STANDS, tapeFile, TAPES_MADE, WARDROBE, wearFor } from "../src/party/dj/film/films";
import { loopFile } from "../src/party/dj/DancerLoop";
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
/** the films that are WebP pictures (and a video as well), and the ones only made as video (since Jan 1) */
const PICTURES = FILMS.filter((f) => !f.video);
for (const f of PICTURES) {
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
  const d = f.bpm ? !DANCES.some((x) => x.id === f.dance) : DANCES.some((x) => x.id === f.dance);
  const secs = (h.beats / h.bpm) * 60;
  const fps = h.frames / secs;
  const sizes = h.sizes.map((s, i) => webp(film.bytes.subarray(film.at[i], film.at[i] + s)));
  const right = sizes.every((s) => s && s[0] === h.w && s[1] === (h.h / 4) * 7);
  ok(h.id === f.id && h.dance === f.dance && h.outfit === f.wears && d && Math.abs((f.bpm ?? filmBpm(f)) - h.bpm) < 0.5 && h.beats % 4 === 0 && (!f.part || h.beats === (f.beats ?? DANCE_BEATS)) && (h.over !== undefined) === !!f.part && (f.part ? !f.loop : f.loop === h.beats) && fps > 19 && fps < 31 && h.foot > 0.8 && h.foot < 0.95 && h.far > 40 && right, `${f.id}: ${h.dance} in ${h.outfit}, ${h.beats} beats at ${h.bpm}, ${h.frames} frames (${fps.toFixed(1)} a second) of ${h.w} by ${h.h}, ${(u.length / 1e6).toFixed(1)} MB`);
  // (how far to the side she is, frame by frame: about the middle, inside her part of the stage, and no leap from one to the next)
  const t = h.travel ?? [];
  const far = Math.max(...t.map(Math.abs));
  const leap = Math.max(...t.map((x, i) => (f.part && i === t.length - 1 ? 0 : Math.abs(t[(i + 1) % t.length] - x)))) * fps;
  ok(t.length === h.frames + (h.over ?? 0) && far > 0.02 && far < 0.4 && (f.part || Math.abs(Math.max(...t) + Math.min(...t)) < 0.002) && leap < 2.4, `${f.id}: where she is on the stage, frame by frame: ${(far * 100).toFixed(0)} cm to either side at most, ${leap.toFixed(1)} m a second at the fastest`);
}
for (const f of PICTURES.filter((x) => x.part)) {
  const on = FILMS.find((x) => goesOn(f, x));
  const a = films.get(f.id);
  if (!a) continue;
  const b = on && films.get(on.id);
  const first = b && b.bytes.subarray(b.at[0], b.at[0] + b.head.sizes[0]);
  const last = a.bytes.subarray(a.at[a.head.frames] ?? 0, (a.at[a.head.frames] ?? 0) + (a.head.sizes[a.head.frames] ?? 0));
  const joins = b && a.head.over === 1 && Math.abs(a.head.travel![a.head.frames] - b.head.travel![0]) < 1e-3 && first!.length === last.length && first!.every((x, i) => x === last[i]);
  // (a dance whose next part is still being drawn has that one's first picture at its end too)
  ok(on ? joins : a.head.over! <= 1, `${f.id}: ${on ? `goes on into ${on.id}, the same picture in the same place` : "the last there is of its dance"}`);
}
ok(heaviest < 9.5e6, `none heavier than a TV should fetch for one dance (the heaviest ${(heaviest / 1e6).toFixed(1)} MB)`);
const there = existsSync(dir) ? readdirSync(dir) : [];
// (`loop`: the small pictures for a screen that can't play the films, DancerLoop.tsx; the print of her kiss, Coach.tsx)
const used = [...PICTURES.map((f) => f.id), ...RETIRED].map((id) => `${id}.film`).concat("loop", "tape", KISS.file.split("?")[0].split("/").pop()!);
ok(RETIRED.every((id) => !FILMS.some((f) => f.id === id)), `what's been retired is in no song (${RETIRED.join(", ") || "none"})`);
for (const look of LOOKS) {
  const path = join(here, "public", loopFile(look).split("?")[0]);
  const u = existsSync(path) ? readFileSync(path) : null;
  // (VP8X with its animation bit, and see-through)
  ok(u && u.toString("latin1", 8, 16) === "WEBPVP8X" && (u[20] & 0x02) > 0 && (u[20] & 0x10) > 0 && u.length < 2.5e6, `${look}: a small animated picture of her for a screen that can't (${u ? (u.length / 1e6).toFixed(1) : "no"} MB)`);
}
ok(there.every((f) => used.includes(f)), `nothing in the folder the page doesn't use (${there.filter((f) => !used.includes(f)).join(", ") || "none"})`);
// (beside the video: a step nearer it at the most, where a dance of hers needs the room for her arms; its films all from the same place, goesOn says so)
const stood = STANDS.map((k) => ({ k, by: FILMS.filter((f) => `${f.dance} ${f.wears}` === k).map(standOf) }));
ok(stood.length > 0 && stood.every(({ by }) => by.length > 0 && by.every((x) => x === by[0] && x > 0 && x <= 0.2)), `where she stands for the dances with her arms wide: ${stood.map(({ k, by }) => `${k} ${by[0] ?? "?"} m`).join(", ")}`);
const made = createHash("sha256");
for (const f of PICTURES.map((x) => `${x.id}.film`).sort()) if (existsSync(join(dir, f))) made.update(f).update(readFileSync(join(dir, f)));
const now = made.digest("hex").slice(0, 8);
ok(FILMS_MADE === now, `their addresses are this making of them (films.ts: FILMS_MADE = "${now}")`);

/* The same films as video (film/tape.ts): what each says of itself is what its film says, every picture's there, and those that should stand on their own do */
const tapes = createHash("sha256");
const wrong: string[] = [];
let weigh = 0;
const same = (x: object) => JSON.stringify(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)));
/** every video there is, by what it is: its header, and the picture a longer dance goes on into */
const heads = new Map<string, FilmFile["head"]>();
for (const f of [...FILMS, ...ACTS].sort((a, b) => (a.id < b.id ? -1 : 1))) {
  const { id } = f;
  const path = join(here, "public", tapeFile(id).split("?")[0]);
  const film = films.get(id);
  if (!existsSync(path) || (!film && !f.video)) {
    wrong.push(`${id} (none)`);
    continue;
  }
  const u = readFileSync(path);
  weigh += u.length;
  tapes.update(id).update(u);
  const { head: h, bytes, at } = readFilm(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer);
  heads.set(id, h);
  const { video: v, sizes: _sizes, far: _far, ...says } = h;
  // (one that's only a video says of itself what the page's list does; drawn again in the new light, Jan 2, the videos only, how far her movements are written down isn't what it was)
  const { sizes: _was, video: _none, far: _old, ...said } = film?.head ?? h;
  const so = film || (h.id === id && h.dance === f.dance && h.outfit === f.wears && Math.abs(h.bpm - f.bpm!) < 0.5 && h.beats === f.beats && h.over !== undefined && Math.abs(h.frames / ((h.beats / h.bpm) * 60) - 24) < 0.5 && u.length < 24e6);
  // (H.264 as a stream: a picture begins with its mark, 9; one that stands on its own has the stream's own settings, 7 and 8, before it)
  const begins = (i: number) => bytes[at[i]] === 0 && bytes[at[i] + 2] === 0 && bytes[at[i] + 3] === 1 && (bytes[at[i] + 4] & 31) === 9;
  const own = (i: number) => [...Array(40).keys()].some((k) => bytes[at[i] + k] === 0 && bytes[at[i] + k + 1] === 0 && bytes[at[i] + k + 2] === 1 && (bytes[at[i] + k + 3] & 31) === 7);
  const fine = so && v && /^avc1\.6400(1|2)[0-9A-F]$/.test(v.codec) && v.high >= (h.h * 7) / 4 && v.high % 2 === 0 && v.high - (h.h * 7) / 4 < 2 && v.key >= 8 && v.key <= 48 && same(says) === same(said) && h.sizes.length === (film ? film.head.sizes.length : h.frames + h.over!) && h.sizes.every((_, i) => begins(i) && own(i) === (i % v.key === 0)) && u.length < (f.dance === "closer" ? 10.5e6 : 6e6);
  if (!fine) wrong.push(id);
}
ok(!wrong.length, `each film as a video too, the same dance picture for picture, every one a second standing on its own (${(weigh / 1e6).toFixed(0)} MB in all)${wrong.length ? `: not ${wrong.join(", ")}` : ""}`);
const taped = existsSync(join(dir, "tape")) ? readdirSync(join(dir, "tape")) : [];
ok(taped.every((f) => [...FILMS, ...ACTS].some((x) => `${x.id}.tape` === f)), "and none the page doesn't use");
{
  // (the parts of a longer dance that's only on video join on as well: as long, and where one ends on the stage the next begins)
  const apart = FILMS.filter((f) => f.video).filter((f) => {
    const on = FILMS.find((x) => goesOn(f, x));
    const [a, b] = [heads.get(f.id), on && heads.get(on.id)];
    if (!a || !on) return !a || a.over !== 0;
    return !b || a.over !== 1 || Math.abs(a.travel![a.frames] - b.travel![0]) > 1e-3 || (a.box ? [0, 1, 2].some((k) => Math.abs(a.box![a.frames][k] - b.box![0][k]) > 2e-3) : false);
  });
  ok(!apart.length, `the parts of a dance that's only on video go on one into the next (${apart.map((f) => f.id).join(", ") || "all"})`);
}
{
  /* Her walk up to the glass (Jan 1): in everything she wears, or something else put on for it; as a still camera saw it, she comes more than two metres nearer
     and is back in her place at the end; no picture of it past the half of the stage that's hers then (the video stands in the other half: nothing may lie over it) */
  const worn = [...new Set(FILMS.map((f) => f.wears))];
  ok(worn.every((w) => actIn(w)) && ACTS.every((a) => actIn(a.wears) === a && a.video && a.beats === 32 && a.bpm === ACT_BPM), `one in each thing she wears, or what she changes into for it (${worn.filter((w) => actIn(w).wears !== w).map((w) => `${w}: ${actIn(w).wears}`).join(", ") || "each its own"})`);
  const off: string[] = [];
  for (const a of ACTS) {
    const h = heads.get(a.id);
    if (!h?.box || !h.ground || !h.eye || h.box.length !== h.frames || h.ground.length !== h.frames) {
      off.push(`${a.id}: not what a still camera saw`);
      continue;
    }
    const z = h.ground.map((g) => g[1]);
    const near = h.eye[2] / (h.eye[2] - Math.max(...z));
    if (near < 2 || near > 4 || Math.abs(z[0]) > 0.25 || Math.abs(z[z.length - 1]) > 0.35) off.push(`${a.id}: ${near.toFixed(1)} times as big, from ${z[0]} back to ${z[z.length - 1]}`);
    // (on the stage: her place is 194 along it, 309.8 pixels to a metre; the video begins at 832 then: styles/dj-tv.css)
    const right = Math.max(...h.box.map((b) => 194 + (b[0] + (b[2] * h.w) / h.h / 2) * 309.8));
    if (right > 1010) off.push(`${a.id}: as far as ${right.toFixed(0)} along the stage`);
  }
  ok(!off.length, `she comes up to the glass and goes back (${off.join("; ") || `all ${ACTS.length}`})`);
  const speeds = Array.from({ length: 121 }, (_, i) => 60 + i).map((bpm) => (bpm * actRate(bpm)) / ACT_BPM);
  ok(Math.min(...speeds) > 0.8 && Math.max(...speeds) < 1.2, `to any song, near as fast as she walked (${Math.min(...speeds).toFixed(2)} to ${Math.max(...speeds).toFixed(2)})`);
}
const tapesNow = tapes.digest("hex").slice(0, 8);
ok(TAPES_MADE === tapesNow, `their addresses too (films.ts: TAPES_MADE = "${tapesNow}")`);

/* ---- 2 ---- */
for (const video of [false, true]) {
  const bad = new Set<string>();
  const seen = new Set<string>();
  // (a song's look is its tempo's; the DJ plays at 125, whichever stretch of the night it is)
  const played = new Set(Array.from({ length: 61 }, (_, i) => 60 + i * 2).map((bpm) => `${lookOf(bpm, "warm")} ${bpm}`));
  for (const look of LOOKS) played.add(`${look} 125`);
  for (const look of LOOKS)
    for (const outfit of video ? WARDROBE[look] : OUTFITS[look])
      for (const bpm of [...played].filter((x) => x.startsWith(`${look} `)).map((x) => Number(x.split(" ")[1]))) {
        // (a song's first twenty-odd turns: where each begins, till all of them have been on twice)
        const song: { film: FilmId; from: number }[] = [];
        /** the beat this dance began on */
        let since = 0;
        for (let b = 0; song.length < 24; ) {
          const on = filmOn(b, look, bpm, outfit, 0, video);
          if (!on) break;
          // (a dance begins on one of the song's eights: she's at its first beat, or within half a beat of it; its next film where the one before stopped)
          const begins = (on.film.part ?? 1) === 1;
          const into = on.film.loop ? ((on.beat + 0.5) % on.film.loop) - 0.5 : on.beat;
          if (begins) since = b;
          if (begins ? Math.abs(into) > 0.5 || Math.abs(b - Math.round(b / 8) * 8) > 1e-6 : into > 1e-5) bad.add(`${look} ${bpm}: ${on.film.id} doesn't begin on its first beat (${on.beat}, at the song's ${b})`);
          if (on.left < 7) bad.add(`${look} ${bpm}: ${on.film.id} is on for ${on.left} beats`);
          song.push({ film: on.film, from: b });
          // (just before its end it's still on, near its end, and says what comes)
          const end = filmOn(b + on.left - 0.01, look, bpm, outfit, 0, video)!;
          if (end.film !== on.film || Math.abs(end.left - 0.01) > 1e-6 || end.next !== on.next) bad.add(`${look} ${bpm}: ${on.film.id} changes inside its turn`);
          const { rate } = filmRate(on.film, bpm);
          const rounds = (on.left * rate) / (on.film.loop ?? 1);
          if (!on.film.part && ((rounds !== 1 && rounds !== 2) || on.left > DANCE_BEATS || on.left % 8)) bad.add(`${look} ${bpm}: ${on.film.id} is on for ${on.left} beats, ${rounds} rounds`);
          // (a longer dance: all of it)
          const long = FILMS.filter((f) => f.dance === on.film.dance && f.wears === on.film.wears).reduce((s, f) => s + (f.beats ?? DANCE_BEATS), 0);
          if (on.film.part && !goesOn(on.film, on.next) && Math.abs((b + on.left - since) * rate - ownBeats(on.film.dance, long)) > 1e-6) bad.add(`${look} ${bpm}: ${on.film.dance} is on for ${b + on.left - since} beats, not ${ownBeats(on.film.dance, long)} of hers`);
          b = Math.round((b + on.left) * 1e6) / 1e6;
        }
        if (song.length < 24) {
          bad.add(`${look} ${bpm}: none`);
          continue;
        }
        const on = song.map((x) => x.film);
        for (const f of on) {
          seen.add(f.id);
          const speed = (bpm * filmRate(f, bpm).rate) / filmBpm(f);
          if (speed > 1.18 || speed < 0.55 || !f.looks.includes(look)) bad.add(`${f.id} at ${bpm}: ${speed.toFixed(2)} of how it was danced`);
        }
        if (new Set(on.map((f) => f.dance)).size < 2) bad.add(`${look} ${bpm}: one dance all song`);
        if (on.some((f, k) => k && f.dance === on[k - 1].dance && !goesOn(on[k - 1], f))) bad.add(`${look} ${bpm}: ${on[0].dance} twice running`);
        if (on.some((f, k) => k && (f.part ?? 1) > 1 && !goesOn(on[k - 1], f)) || (on[0].part ?? 1) > 1) bad.add(`${look} ${bpm}: a longer dance begun in its middle`);
        // (what she wears stays, but for a dance that's only been filmed in something else)
        const wears = [...new Set(on.map((f) => f.wears))];
        if (wears.length > 1 && wears.some((w) => on.every((f) => FILMS.some((x) => x.dance === f.dance && x.wears === w)))) bad.add(`${look} ${bpm} ${outfit}: changes into ${wears.join(", ")}`);
        // (another song: the same dances, begun with another of them)
        const starts = new Set(Array.from({ length: 12 }, (_, k) => filmOn(0, look, bpm, outfit, k * 7 + 3, video)!.film));
        if (starts.size !== new Set(on.map((f) => f.dance)).size || [...starts].some((f) => (f.part ?? 1) > 1)) bad.add(`${look} ${bpm}: songs start with ${[...starts].map((f) => f.id).join(", ")}`);
        for (const b of [1, 31, 33, 100, 640.5]) if (filmAt(b, look, bpm, outfit, 0, video)?.id !== [...song].reverse().find((x) => x.from <= b)?.film.id && b < song[23].from) bad.add(`${look} ${bpm}: not the film whose turn it is at ${b}`);
      }
  ok(!bad.size, `every song from 60 to 180, and the DJ in every stretch, has films: two dances or more of the look's own, near how they were danced, one outfit all song (${[...bad].slice(0, 6).join("; ") || "all"})`);
  // (the one she goes slowly to when no song's on may be in none)
  ok(FILMS.every((f) => seen.has(f.id) || f.idle || (f.video && !video)), `every film is on some time (${FILMS.filter((f) => !seen.has(f.id) && !(f.video && !video)).map((f) => f.id).join(", ") || "all"})`);
  ok(idleFilm(), "one for when no song plays");
}
{
  const bad: string[] = [];
  let slow = 9;
  let quick = 0;
  for (const dance of new Set(FILMS.filter((f) => f.part).map((f) => f.dance))) {
    const one = FILMS.find((f) => f.dance === dance)!;
    const films = FILMS.filter((f) => f.dance === dance && f.wears === one.wears);
    const bpm = one.bpm!;
    const long = films.reduce((s, f) => s + (f.beats ?? DANCE_BEATS), 0);
    const n = ownBeats(dance, long);
    if (n % 8) bad.push(`${dance}: ${n} beats aren't whole eights`);
    // (there and back; the last of her beats is in her films, or a moment after: she stands in the last picture, the next dance's flash over her)
    for (let b = 0; b <= n; b += 0.25) if (Math.abs(beatAt(dance, placeAt(dance, b, bpm), bpm) - b) > 1e-9) bad.push(`${dance}: beat ${b} isn't where it's looked for`);
    if (((placeAt(dance, n, bpm) - long) / bpm) * 60 > 0.15) bad.push(`${dance}: goes on after its last picture`);
    for (let b = 0; b < n; b++) {
      const speed = ((placeAt(dance, b + 1, bpm) - placeAt(dance, b, bpm)) * filmBpm(one)) / bpm;
      slow = Math.min(slow, speed);
      quick = Math.max(quick, speed);
    }
    // (from a song's side: on each of its beats, one of hers)
    for (const look of one.looks)
      for (let b = 0; b < 320; b++) {
        const on = filmOn(b, look, Math.round(filmBpm(one)), "", 0)!;
        if (!on.film.part) continue;
        const before = FILMS.filter((f) => f.dance === on.film.dance && f.wears === on.film.wears && f.part! < on.film.part!).reduce((s, f) => s + (f.beats ?? DANCE_BEATS), 0);
        const hers = beatAt(on.film.dance, before + on.beat, on.film.bpm!) / filmRate(on.film, Math.round(filmBpm(one))).rate;
        // (the first picture held till a dance that runs ahead of its music has caught up)
        if (Math.abs(hers - Math.round(hers)) > 1e-4 && before + on.beat > 0) bad.push(`${on.film.id} at the song's beat ${b}: ${hers.toFixed(2)} of hers`);
      }
  }
  ok(!bad.length, `on every beat of the song she's on one of her own (${bad.slice(0, 4).join("; ") || "all"})`);
  ok(slow > 0.8 && quick < 1.25, `and between two of them ${slow.toFixed(2)} to ${quick.toFixed(2)} as fast as she danced it`);
}

/* ---- 3 ---- */
{
  const n = 48;
  const film: FilmFile = { head: { id: "t", dance: "rumba", outfit: "x", beats: 8, bpm: 100, w: 4, h: 4, frames: n, foot: 0.9, far: 64, sizes: Array(n).fill(2) }, bytes: new Uint8Array(n * 2).map((_, i) => i >> 1), at: Array.from({ length: n }, (_, i) => i * 2) };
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
  const p = r.place(1.25);
  const last = r.place(7.95);
  ok(p.frame === 7 && Math.abs(p.on - 0.5) < 1e-9 && p.then === 8 && last.frame === 47 && last.then === 0 && r.get(8) && !r.get(40), "between two frames: how far, and which comes next, over the join too");
  ok(r.aside(1.25) === 0, "a film that doesn't say where she was: she stays in the middle");
  film.head.travel = Array.from({ length: 48 }, (_, i) => i / 100);
  ok(Math.abs(r.aside(1.25) - 0.075) < 1e-9 && Math.abs(r.aside(7.9) - 0.282) < 1e-9 && Math.abs(r.aside(-1) - 0.42) < 1e-9, "how far to the side she is, between two frames, over the join and before the start");
  r.step = 2;
  const q = r.place(1.25);
  ok(r.frameAt(1.2) === 6 && r.frameAt(1.4) === 8 && q.frame === 6 && Math.abs(q.on - 0.75) < 1e-9 && q.then === 8, "every other one, when the TV can't read them all");
  r.dispose();
  await flush();
  ok(open.size === 0, "all of it let go at the end");

  // (one that's no loop, with the picture it goes on into)
  const long: FilmFile = { head: { ...film.head, over: 1, sizes: Array(n + 1).fill(2), travel: Array.from({ length: n + 1 }, (_, i) => i / 100) }, bytes: new Uint8Array(n * 2 + 2).map((_, i) => i >> 1), at: Array.from({ length: n + 1 }, (_, i) => i * 2) };
  const l = new Reel(long, read);
  for (let k = 0; k < 6; k++) {
    l.at(46);
    await flush();
  }
  const e = l.place(7.95);
  ok(l.at(46)?.frame === 46 && [...open].sort((a, b) => a - b).join(" ") === "46 47 48" && e.frame === 47 && e.then === 48 && Math.abs(e.on - 0.7) < 1e-9 && Math.abs(l.aside(7.95) - 0.477) < 1e-9, `one that's no loop goes on into the next film's first picture (${[...open].join(" ")})`);
  l.step = 2;
  const m = l.place(7.95);
  ok(m.frame === 46 && m.then === 48 && m.apart === 2 && l.place(99).frame === 46 && l.place(-3).frame === 0 && l.has(47), "every other one: into it all the same; and past its end she's in its last frame, not back at its start");
  l.dispose();
  await flush();
  const stop: FilmFile = { ...film, head: { ...film.head, over: 0 } };
  const z = new Reel(stop, read);
  const q0 = z.place(7.95);
  ok(q0.frame === 47 && q0.then === 47 && q0.on === 0, "the last of a dance: she stands in its last frame till the next one");
  ok(z.over(8) && !z.over(7.9) && !r.over(80), "and it says it's over (a loop never is)");
  z.dispose();
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");
