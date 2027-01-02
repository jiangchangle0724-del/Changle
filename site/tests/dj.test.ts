/* 打碟 · DJ Booth: the speaker's player and the stand-in DJ, without a sound card.
   Run with `npx tsx tests/dj.test.ts`. The booth's room rules are in engine.test.ts. */
import { DANCE_MOVES, moodOf, moveAt, ROUTINES, slowSong, type Mood } from "../src/shared/dj/dance";
import { BY_PHASE, nextSection, renderOrder } from "../src/party/dj/fake/arrange";
import { FakeDj, pack } from "../src/party/dj/fake/FakeDj";
import type { Rendered } from "../src/party/dj/fake/render";
import { beatFrames, SECTIONS, sectionFrames, type Section } from "../src/party/dj/fake/sections";
import { ALL_SECTIONS, ANY_SECTION, BED, KITS, sectionById, sectionOf } from "../src/party/dj/fake/styles";
import { CLIP_DB, ClipDeck, clipOf, loadClip, type Clip } from "../src/party/dj/clip/clip";
import { danceBpm, hitsOf, lengthOf, lessOf, listHitsOf, playableOf, secondsOf, songOf, songQueries, songQuery, timed, trackOf, tracksOf, unescape, whyNot, ytIdOf, ytListOf } from "../src/shared/dj/youtube";
import { readdirSync, statSync } from "node:fs";
import { SFX, SFX_CATS, sfxOf, sfxUrl } from "../src/shared/dj/sfx";
import { previewOk, type SongRow } from "../src/shared/songs";
import { pickNext } from "../src/shared/dj/autonext";
import { firstOf, listIdOf, listLinkOf, namesSong, neList, neSongs, qqSongs, sharedSong, spSongs, thingOf, wordsOf } from "../src/shared/dj/playlists";
import { otherList } from "../worker/playlists";
import { posterOf } from "../src/party/dj/poster";
import { SHARED_BY } from "../src/shared/dj/types";
import type { DjView } from "../src/shared/protocol";
import { outgrown, SHELF } from "../src/party/dj/local/shelf";
import { decodeGot, decodePiece, encodeGot, encodePiece, fileNumber, PIECE_BYTES, SONG_BYTES } from "../src/shared/dj/songwire";
import { eqDb, filterOf, GATE_STEPS } from "../src/party/dj/speaker/mixer";
import { line } from "../src/lib/music";
import { pcm16ToFloat } from "../src/party/dj/speaker/pcm";
import type { Speaker } from "../src/party/dj/speaker/speaker";
import { KickClock } from "../src/party/dj/lyria/beat";
import { LyriaDj, pcmChunk } from "../src/party/dj/lyria/LyriaDj";
import { FALLBACK_PROMPTS, lyriaFor } from "../src/party/dj/lyria/prompts";
import { FAKE_MIX, mixFor } from "../src/shared/dj/curve";
import { toGoogle } from "../worker/lyria";
import { youtube } from "../worker/youtube";
import { Tube } from "../src/party/dj/tube";
import WORDS from "./fixtures/dj/lyria-prompt-words.json";

let failures = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) {
    failures++;
    console.log("  FAIL:", msg);
  }
}
async function test(name: string, fn: () => void | Promise<void>) {
  const before = failures;
  try {
    await fn();
  } catch (e) {
    failures++;
    console.log("  THREW:", (e as Error).stack);
  }
  console.log(`${failures === before ? "ok  " : "FAIL"} ${name}`);
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ the player, on a pretend audio thread */

type Msg = { t: string; pos: number; written: number; time: number; state: string; stalls: number; drops: number };
type Proc = { port: { onmessage: ((e: { data: unknown }) => void) | null; posted: Msg[] }; process: (i: unknown[], o: Float32Array[][], p?: Record<string, Float32Array>) => boolean };
const g = globalThis as unknown as Record<string, unknown>;
const procs: Record<string, new (o: unknown) => Proc> = {};
g.sampleRate = 48000;
g.currentTime = 0;
g.AudioWorkletProcessor = class {
  port = {
    onmessage: null as ((e: { data: unknown }) => void) | null,
    posted: [] as Msg[],
    postMessage(m: Msg) {
      this.posted.push(m);
    },
  };
};
g.registerProcessor = (name: string, cls: new (o: unknown) => Proc) => {
  procs[name] = cls;
};
await import("../src/party/dj/speaker/player.worklet.js");

function player(opts: Record<string, number>, sr = 48000) {
  g.sampleRate = sr;
  g.currentTime = 0;
  const p = new procs["dj-player"]({ processorOptions: opts });
  const send = (m: unknown) => p.port.onmessage?.({ data: m });
  const push = (l: Float32Array, r?: Float32Array) => send({ t: "pcm", l, r: r ?? l });
  /** the crossfader, as the page would set it (0 all deck A, 1 all deck B) */
  let xfade = 0;
  const setX = (x: number) => {
    xfade = x;
  };
  /** run `frames` (a multiple of 128) through the player */
  const run = (frames: number) => {
    const l = new Float32Array(frames);
    const r = new Float32Array(frames);
    for (let k = 0; k < frames; k += 128) {
      const ol = new Float32Array(128);
      const or = new Float32Array(128);
      p.process([], [[ol, or]], { xfade: new Float32Array([xfade]) });
      l.set(ol, k);
      r.set(or, k);
      g.currentTime = (g.currentTime as number) + 128 / sr;
    }
    return { l, r };
  };
  const last = () => p.port.posted[p.port.posted.length - 1];
  return { p, push, run, send, last, setX };
}

const sine = (n: number, hz: number, rate: number, from = 0, amp = 0.5) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * (from + i)) / rate));
const maxJump = (a: Float32Array) => {
  let m = 0;
  for (let i = 1; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - a[i - 1]));
  return m;
};

await test("player: nothing until the prebuffer, then the stream exactly as sent", () => {
  const P = player({ rate: 48000, prebuffer: 0.5, resume: 0.25, seconds: 4 });
  const src = sine(36000, 440, 48000);
  P.push(src.slice(0, 12000));
  const quiet = P.run(1280);
  ok(quiet.l.every((x) => x === 0), "a quarter second waiting: silence");
  P.push(src.slice(12000));
  const out = P.run(12800);
  // a 40 ms fade in, then sample for sample
  let diff = 0;
  for (let i = 1920; i < 12800; i++) diff = Math.max(diff, Math.abs(out.l[i] - src[i]));
  ok(diff < 1e-6, `after the fade in, every sample is the one sent (off by ${diff})`);
  ok(out.l[0] < 0.001 && Math.abs(out.l[960]) <= Math.abs(src[960]) * 0.51 + 1e-6, "the first 40 ms rise from nothing");
  ok(out.r.every((x, i) => i < 1920 || Math.abs(x - src[i]) < 1e-6), "both channels play");
});

await test("player: running dry fades out instead of clicking, then waits, then fades back in", () => {
  const P = player({ rate: 48000, prebuffer: 0.25, resume: 0.25, seconds: 4 });
  P.push(sine(24000, 440, 48000));
  const out = P.run(28160);
  ok(P.last().stalls === 1 && P.last().state === "buffering", "it ran dry once and says so");
  ok(maxJump(out.l) < 0.04, `no jump bigger than the wave's own (biggest ${maxJump(out.l).toFixed(4)})`);
  ok(out.l.slice(24000).every((x) => x === 0), "then silence");
  P.push(sine(6000, 440, 48000, 24000));
  ok(P.run(2560).l.every((x) => x === 0), "an eighth of a second back isn't enough to start again");
  P.push(sine(12000, 440, 48000, 30000));
  const back = P.run(6400);
  ok(back.l.some((x) => Math.abs(x) > 0.3) && Math.abs(back.l[0]) < 0.001 && maxJump(back.l) < 0.04, "a quarter second back: it fades in again");
  ok(P.last().stalls === 1, "still one stall");
});

await test("player: a stream at another rate is resampled cleanly", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 4 }, 44100);
  P.push(sine(48000, 1000, 48000));
  const out = P.run(22016);
  let err = 0;
  for (let k = 2000; k < 22016; k++) err = Math.max(err, Math.abs(out.l[k] - 0.5 * Math.sin((2 * Math.PI * 1000 * k) / 44100)));
  ok(err < 2e-3, `48 kHz played at 44.1 kHz is the same 1 kHz tone (worst ${err.toExponential(2)})`);
});

await test("player: flush drops what is waiting; too much at once drops the oldest", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 1 });
  P.push(new Float32Array(9600).fill(0.25));
  P.run(1280);
  P.send({ t: "flush" });
  ok(P.run(1280).l.every((x) => x === 0), "after a flush: silence");
  P.push(new Float32Array(2400).fill(0.5));
  ok(P.run(1280).l.every((x) => x === 0), "a new stream waits for its own prebuffer");
  P.push(new Float32Array(2400).fill(0.5));
  ok(P.run(3840).l.some((x) => x > 0.49), "then plays");
  const Q = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 1 });
  Q.push(new Float32Array(48000).fill(0.1));
  Q.push(new Float32Array(24000).fill(0.7));
  const out = Q.run(26880);
  const old = out.l.filter((x) => Math.abs(x - 0.1) < 1e-6).length;
  ok(Q.last().drops >= 24000 && old < 24000 && Math.abs(out.l[26879] - 0.7) < 1e-6, `a second and a half into a one-second ring: the oldest half second goes (${old} old frames played), the newest plays`);
});

await test("player: every report says which frame plays when", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 2 });
  P.push(new Float32Array(48000).fill(0.2));
  P.run(128 * 32);
  const a = P.p.port.posted[0];
  const b = P.p.port.posted[1];
  ok(P.p.port.posted.length === 2, "one report every 16 blocks");
  ok(Math.abs(b.pos - a.pos - 16 * 128) < 1e-9 && Math.abs(b.time - a.time - (16 * 128) / 48000) < 1e-9, "position and time move together");
  ok(b.written === 48000 && b.state === "playing", "and it says how much has arrived");
});

await test("player: two decks in step; the crossfader blends them at equal power, at once", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 4 });
  const a = new Float32Array(48000).fill(0.4);
  const b = new Float32Array(48000).fill(-0.3);
  P.send({ t: "pcm", l: a, r: a, l2: b, r2: b });
  const allA = P.run(12800);
  ok(Math.abs(allA.l[12000] - 0.4) < 1e-6, "the fader on A: deck A alone");
  P.setX(1);
  const toB = P.run(2560);
  ok(Math.abs(toB.l[2000] + 0.3) < 1e-3, "on B: deck B alone, within a few milliseconds");
  ok(maxJump(toB.l) < 0.02, `the move is smoothed: no click (biggest step ${maxJump(toB.l).toFixed(4)})`);
  P.setX(0.5);
  const mid = P.run(2560);
  ok(Math.abs(mid.l[2400] - (0.4 + -0.3) * Math.SQRT1_2) < 1e-3, "in the middle: both at equal power");
  P.send({ t: "pcm", l: new Float32Array(9600).fill(0.4) });
  P.setX(1);
  const none = P.run(128 * 260);
  ok(Math.abs(none.l[128 * 260 - 1] - 0.4) < 1e-3 && Math.abs(none.l[128 * 200] + 0.3) < 1e-3, "a chunk without deck B plays deck A alone, even with the fader on B");
});

await test("player: deck B with nothing of its own is never silence; its start and its ring-out are smoothed", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 4 });
  const n = 9600;
  const a = (k: number) => sine(n, 220, 48000, k * n, 0.4);
  const b = () => new Float32Array(n).fill(-0.3);
  // the fader on B all along: A alone, then B's own music, then only B's ring-out, then A alone
  P.send({ t: "pcm", l: a(0), r: a(0) });
  P.send({ t: "pcm", l: a(1), r: a(1), l2: b(), r2: b() });
  P.send({ t: "pcm", l: a(2), r: a(2), l2: b(), r2: b(), own: false });
  P.send({ t: "pcm", l: a(3), r: a(3) });
  P.setX(1);
  const out = P.run(128 * 300).l;
  const peak = (from: number, to: number) => Math.max(...Array.from(out.subarray(from, to), Math.abs));
  ok(peak(4000, 9000) > 0.38, `no deck B yet: deck A plays, not silence (peak ${peak(4000, 9000).toFixed(3)})`);
  ok(Math.abs(out[n + 4000] + 0.3) < 1e-3, "B's own music starts: the fader's blend from that frame");
  ok(peak(2 * n + 4000, 3 * n - 100) > 0.38 && Math.abs(out[2 * n + 4000] - a(2)[4000]) < 1e-3, "only its ring-out: deck A again, the tail faded under it");
  ok(maxJump(out.subarray(2000)) < 0.02, `no clicks where B comes and goes (biggest step ${maxJump(out.subarray(2000)).toFixed(4)})`);
});

await test("player: the brake slows the music to a stop, waits, and comes back where the stream has got to", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 8 });
  // a ramp: each frame's value is its place in the stream
  const ramp = Float32Array.from({ length: 4 * 48000 }, (_, i) => i / 1e6);
  P.push(ramp);
  P.run(128 * 100);
  const t0 = g.currentTime as number;
  P.send({ t: "brake", at: t0 + 0.1, dur: 0.4, until: t0 + 1 });
  const out = P.run(128 * 400);
  const at = (sec: number) => out.l[Math.round(sec * 48000)];
  const s0 = 128 * 100;
  const before = at(0.05) * 1e6 - s0;
  ok(Math.abs(before - 0.05 * 48000) < 2, "before it: the stream at full speed");
  const slow = (at(0.32) - at(0.3)) * 1e6;
  ok(slow > 0 && slow < 0.02 * 48000 * 0.6, `halfway down it plays slower (${slow.toFixed(0)} frames in 20 ms)`);
  ok(Math.abs(at(0.6)) < 1e-9 && Math.abs(at(0.95)) < 1e-9, "stopped: quiet until it comes back");
  const back = at(1.05) * 1e6 - s0;
  ok(Math.abs(back - 1.05 * 48000) < 4, `then exactly where the stream would have been (${back.toFixed(0)} vs ${1.05 * 48000})`);
  const tick = P.last();
  ok(Math.abs(tick.pos - (s0 + 400 * 128 - 16 * 128)) <= 16 * 128, "and its clock never stopped");
});

await test("player: a rewind spins the music back, goes quiet, and comes back where the stream has got to", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 8 });
  const ramp = Float32Array.from({ length: 4 * 48000 }, (_, i) => i / 1e6);
  P.push(ramp);
  // (well into the stream: a rewind goes back over a second of it)
  P.run(128 * 700);
  const t0 = g.currentTime as number;
  P.send({ t: "move", kind: "rewind", at: t0 + 0.1, dur: 0.48, until: t0 + 1 });
  const out = P.run(128 * 400);
  const at = (sec: number) => out.l[Math.round(sec * 48000)];
  const s0 = 128 * 700;
  ok(Math.abs(at(0.05) * 1e6 - s0 - 0.05 * 48000) < 2, "before it: the stream at full speed");
  const back = (at(0.4) - at(0.38)) * 1e6;
  ok(back < -0.02 * 48000 * 2, `then backwards, fast (${back.toFixed(0)} frames in 20 ms)`);
  ok(Math.abs(at(0.7)) < 1e-9 && Math.abs(at(0.95)) < 1e-9, "spun out: quiet until it comes back");
  const again = at(1.05) * 1e6 - s0;
  ok(Math.abs(again - 1.05 * 48000) < 4, `then exactly where the stream would have been (${again.toFixed(0)} vs ${1.05 * 48000})`);
  ok(Math.abs(P.last().pos - (s0 + 400 * 128 - 16 * 128)) <= 16 * 128, "and its clock never stopped");
});

await test("player: a scratch goes back and forth over a beat and comes back on the next one", () => {
  const P = player({ rate: 48000, prebuffer: 0.1, resume: 0.1, seconds: 8 });
  const ramp = Float32Array.from({ length: 4 * 48000 }, (_, i) => i / 1e6);
  P.push(ramp);
  P.run(128 * 100);
  const t0 = g.currentTime as number;
  P.send({ t: "move", kind: "scratch", at: t0 + 0.1, dur: 0.48, until: t0 + 0.58 });
  const out = P.run(128 * 300);
  const at = (sec: number) => out.l[Math.round(sec * 48000)] * 1e6;
  const s0 = 128 * 100;
  // the hand: forwards fast, then back, then forwards, then back (two strokes in the beat)
  const fwd = at(0.14) - at(0.12);
  const rev = at(0.26) - at(0.24);
  ok(fwd > 0.02 * 48000 * 1.5 && rev < -0.02 * 48000 * 1.5, `back and forth, faster than the music (${fwd.toFixed(0)}, ${rev.toFixed(0)} frames in 20 ms)`);
  const start = s0 + 0.1 * 48000;
  // (where it turns the sound is cut, so those moments read low: the farthest it gets is the top)
  const top = Math.max(...Array.from({ length: 40 }, (_, k) => at(0.1 + (k * 0.48) / 40)));
  ok(top - start > 0.1 * 48000 && top - start < 0.3 * 48000 && Math.abs(at(0.33) - start) < 1500 && Math.abs(at(0.57) - start) < 1500, `around the place it began: a fifth of a second ahead at most, back to it between strokes (${Math.round(top - start)} frames)`);
  const again = at(0.65) - s0;
  ok(Math.abs(again - 0.65 * 48000) < 4, `then on the next beat exactly where the stream would have been (${again.toFixed(0)} vs ${0.65 * 48000})`);
});

await test("speaker: Lyria's 16-bit chunks become two channels of floats", () => {
  const buf = new Int16Array([32767, -32768, 0, 16384]).buffer;
  const { l, r } = pcm16ToFloat(buf);
  ok(l.length === 2 && Math.abs(l[0] - 32767 / 32768) < 1e-9 && r[0] === -1 && l[1] === 0 && r[1] === 0.5, "interleaved left/right, scaled to ±1");
});

/* ------------------------------------------------------------------ the stand-in DJ */

await test("fake DJ: exact sizes, music for every stretch of the night, the peak opens with the drop", () => {
  ok(beatFrames(48000) === 23040 && sectionFrames(48000) === 737280, "at 48 kHz a beat is 23,040 samples, a section 737,280");
  ok(sectionFrames(44100) === 677376, "and whole at 44.1 kHz too");
  ok(SECTIONS.every((s) => s.style.bass?.length === 4 && s.style.chords?.prog.length === 4 && s.style.bpm === 125), "every section: four bars of bass and chords at 125");
  ok(nextSection("wait", null) === null && nextSection("end", "peak1") === null, "no music before the start or after the end");
  ok(nextSection("warm", null) === "warm1" && nextSection("warm", "warm1") === "warm2" && nextSection("warm", "warm2") === "warm1", "the warm-up takes its sections in turn");
  ok(nextSection("peak", "build1") === "peak1" && nextSection("peak", "peak1") === "peak2", "the peak opens with the drop, then moves on");
  ok(nextSection("cool", "peak2") === "cool1" && nextSection("build", "build1") === "build1", "one section repeats");
  ok(renderOrder("peak")[0] === "peak1" && renderOrder("peak").length === SECTIONS.length && new Set(renderOrder("peak")).size === SECTIONS.length, "the peak's first section is made first when the peak is on, and every section once");
  ok(renderOrder("warm").slice(0, 4).join() === "warm1,build1,peak1,cool1", "then every stretch's first, so the host can go anywhere early");
  ok(Object.values(BY_PHASE).every((list) => list.length > 0), "every stretch has music");
});

await test("fake DJ: its recordings kept in 16 bits (half the memory, for a phone playing the speaker): the loudest sample exact, the rest within a 32767th of it, silence silent", () => {
  const n = 48000;
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    l[i] = 0.8 * Math.sin(i / 7);
    r[i] = -0.5 * Math.sin(i / 11);
  }
  l[1234] = -0.95;
  const k = pack({ id: "x", frames: n - 100, tail: 100, l, r });
  ok(k.l instanceof Int16Array && k.l.byteLength * 2 === l.byteLength && k.frames === n - 100 && k.tail === 100, "16 bits: half the memory, the same frames");
  let worst = 0;
  for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs((k.l[i] * k.k) / 32767 - l[i]), Math.abs((k.r[i] * k.k) / 32767 - r[i]));
  ok((k.l[1234] * k.k) / 32767 === l[1234], "the loudest sample exact");
  ok(worst <= 0.95 / 32767, `the rest within a 32767th of it (${worst.toExponential(2)})`);
  const z = pack({ id: "z", frames: 10, tail: 0, l: new Float32Array(10), r: new Float32Array(10) });
  ok(z.l.every((x) => x === 0) && z.r.every((x) => x === 0), "silence stays silent");
  const into = { l: new Int16Array(n), r: new Int16Array(n) };
  ok(pack({ id: "y", frames: n, tail: 0, l, r }, into).l === into.l, "kept in a recording that went, when it's the same length");
});

/** The stand-in keeps its recordings in 16 bits: a sample is within a 30-thousandth of the loudest. */
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(b));

/** Sections that sound like their number: the body at n, the ring-out at n / 10 (other styles' from 100). */
const NUM: Record<string, number> = Object.fromEntries(ALL_SECTIONS.map((s, i) => [s.id, i < SECTIONS.length ? i + 1 : 100 + i]));
const TAIL = 96000;
async function fakeRender(sec: Section, rate: number): Promise<Rendered> {
  const frames = sectionFrames(rate);
  const l = new Float32Array(frames + TAIL);
  l.fill(NUM[sec.id], 0, frames);
  l.fill(NUM[sec.id] / 10, frames);
  return { id: sec.id, frames, tail: TAIL, l, r: l.slice() };
}

function mockSpeaker() {
  const got: number[][] = [];
  /** deck B's frames beside each chunk (empty: none), and whether they're B's own music (false: only its ring-out) */
  const gotB: number[][] = [];
  const ownB: boolean[] = [];
  let tick: (() => void) | null = null;
  const m = {
    sent: 0,
    played: 0,
    flushes: 0,
    fades: 0,
    chunks: got,
    chunksB: gotB,
    ownB,
    get sentFrames() {
      return m.sent;
    },
    push(l: Float32Array, _r?: Float32Array, l2?: Float32Array, _r2?: Float32Array, own = true) {
      got.push(Array.from(l));
      gotB.push(l2 ? Array.from(l2) : []);
      ownB.push(!!l2 && own);
      m.sent += l.length;
    },
    buffered: () => Math.max(0, m.sent - m.played) / 48000,
    flush() {
      m.flushes++;
      m.played = m.sent;
    },
    restore() {},
    fadeOut() {
      m.fades++;
    },
    onTick(fn: () => void) {
      tick = fn;
      return () => (tick = null);
    },
    heardFrame: () => m.played,
    /** play `frames` more, then let the DJ top up */
    play(frames: number) {
      m.played += frames;
      tick?.();
    },
  };
  return m;
}

await test("fake DJ: sections in turn on the bar, the ring-out over the next, the end fades, a new set starts over", async () => {
  g.window = globalThis;
  const F = sectionFrames(48000);
  const dj = new FakeDj(fakeRender);
  dj.prepare("warm");
  await sleep(400);
  ok(dj.ready, "the sections are made before anyone taps");
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  ok(sp.sent === 0, "nothing plays while the booth waits");
  dj.setPhase("warm");
  ok(sp.sent >= 5 * 48000 && sp.sent <= 5.25 * 48000 && sp.flushes === 1, "the warm-up starts: five seconds go straight into the speaker");
  const all = () => sp.chunks.flat();
  ok(all().every((x) => x === NUM.warm1), "all of it from the first warm-up section");
  for (let k = 0; k < 80; k++) sp.play(12000);
  let s = all();
  ok(s[F - 1] === NUM.warm1 && near(s[F], NUM.warm2 + NUM.warm1 / 10) && s[F + TAIL] === NUM.warm2, "on the bar: the second section, with the first one's ring-out laid over its start");
  dj.setPhase("peak");
  for (let k = 0; k < 80; k++) sp.play(12000);
  s = all();
  ok(s[2 * F - 1] === NUM.warm2 && near(s[2 * F], NUM.peak1 + NUM.warm2 / 10), "the peak waits for the end of the phrase, then drops");
  ok(Math.abs(dj.beat() - (sp.played - 0) / 23040) < 1e-9, "the beat clock counts from the stream's first downbeat");
  const before = sp.sent;
  dj.setPhase("end");
  sp.play(12000 * 30);
  ok(sp.sent === before && sp.fades === 1, "the end: a fade and nothing more sent");
  await sleep(3700);
  ok(sp.flushes === 2, "then what was left goes");
  dj.setPhase("wait");
  dj.setPhase("warm");
  const fresh = sp.chunks.slice(-1)[0];
  ok(sp.flushes === 3 && fresh.every((x) => x === NUM.warm1), "a new set starts from the first section again");
  ok(Math.abs(dj.beat()) < 1e-9, "and its own first downbeat");
  dj.stop();
});

await test("fake DJ: two decks in step: B in its own style on the same bars, a new style from the next section", async () => {
  ok(KITS.length === 11 && ALL_SECTIONS.length === 72, "eleven more styles, six sections each, house's as it was");
  ok(ALL_SECTIONS.every((s) => s.style.bpm === 125 && s.style.bass?.length === 4 && (s.style.chords?.prog.length ?? 0) === 4), "every style at 125, over the same four bars");
  ok(sectionOf("house", "peak1") === "peak1" && sectionOf("latin", "peak1") === "latin:peak1" && !!ANY_SECTION["bhangra:cool1"], "a style's take on a section of the night");
  const F = sectionFrames(48000);
  const dj = new FakeDj(fakeRender);
  dj.setDecks("house", "latin");
  dj.prepare("warm");
  await sleep(600);
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  dj.setPhase("warm");
  const flat = (k: "chunks" | "chunksB") => sp[k].flat();
  ok(flat("chunks").every((x) => x === NUM.warm1) && flat("chunksB").every((x) => x === NUM["latin:warm1"]), "deck A house, deck B latin: the same section, frame for frame");
  ok(sp.chunks.every((c, i) => sp.chunksB[i].length === c.length), "every chunk carries both decks");
  dj.setDecks("house", "techno");
  await sleep(600);
  for (let k = 0; k < 80; k++) sp.play(12000);
  const A = flat("chunks");
  const B = flat("chunksB");
  ok(B[F - 1] === NUM["latin:warm1"] && near(B[F], NUM["techno:warm2"] + NUM["latin:warm1"] / 10), "B's new style waits for the next section, with the old one's ring-out over its start");
  ok(A[F] !== undefined && near(A[F], NUM.warm2 + NUM.warm1 / 10), "A carries on as before");
  dj.setDecks("house", null);
  for (let k = 0; k < 80; k++) sp.play(12000);
  const B2 = flat("chunksB");
  const lastB = sp.chunksB[sp.chunksB.length - 1];
  const tailChunk = sp.chunks.findIndex((_, i) => sp.chunks.slice(0, i + 1).reduce((x, c) => x + c.length, 0) > 2 * F);
  ok(near(B2[2 * F], NUM["techno:warm2"] / 10) && sp.ownB[tailChunk] === false && lastB.length === 0, "B emptied: only its ring-out, under deck A (not B's own music), then no deck B at all");
  ok(dj.beatFrame(8) === 8 * 23040 && dj.decks, "beat 8 is 8 beats into the stream");
  dj.stop();
});

await test("fake DJ: a deck whose first style isn't recorded yet has nothing of its own (the player plays A alone), and says so", async () => {
  const F = sectionFrames(48000);
  const dj = new FakeDj(fakeRender);
  dj.prepare("warm");
  await sleep(500);
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  dj.setPhase("warm");
  ok(dj.heardDecks()?.a === "house" && dj.heardDecks()?.b === null, "house on A, nothing on B");
  // a pick lands moments before the section's end: no time to record it
  for (let k = 0; k < 40; k++) sp.play(12000);
  dj.setDecks("house", "trance");
  for (let k = 0; k < 30; k++) sp.play(12000);
  // deck B frame for frame beside A (0 where a chunk has none)
  const B = sp.chunks.flatMap((c, i) => (sp.chunksB[i].length ? sp.chunksB[i] : c.map(() => 0)));
  const second = sp.chunks.map((_, i) => i).filter((i) => sp.chunks.slice(0, i).reduce((x, c) => x + c.length, 0) >= F);
  ok(B.length > F + TAIL + 1000 && B[F - 1] === 0 && B[F + TAIL + 100] === 0 && second.length > 0 && second.every((i) => !sp.ownB[i]), "B not recorded in time: nothing of its own that section (the player plays deck A alone there)");
  ok(dj.heardDecks()?.b === null, "and doesn't claim trance yet");
  await sleep(500);
  for (let k = 0; k < 70; k++) sp.play(12000);
  ok(dj.heardDecks()?.b === "trance", `the next section: trance, and it says so (${JSON.stringify(dj.heardDecks())})`);
  dj.stop();
});

await test("fake DJ: a new pick is recorded first for the section after the one going out", async () => {
  const order: string[] = [];
  const dj = new FakeDj(async (sec: Section, rate: number) => {
    order.push(sec.id);
    return fakeRender(sec, rate);
  });
  dj.prepare("warm");
  await sleep(500);
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  dj.setPhase("warm");
  for (let k = 0; k < 20; k++) sp.play(12000);
  const from = order.length;
  dj.setDecks("house", "trance");
  await sleep(400);
  ok(order[from] === "trance:warm2", `warm1 is going out: trance's warm2 first (${order.slice(from, from + 3).join(", ")})`);
  dj.stop();
});

await test("tracks: each its own chords in A minor, every part moved onto them, both decks on the same chords", async () => {
  const { PROGS, asTrack, shiftNote, stepTo, trackFor, trackOf, newTrack } = await import("../src/party/dj/fake/tracks");
  const M = (n: string) => line(n)[0]!;
  ok(shiftNote(M("A4"), 3) === M("D5") && shiftNote(M("C5"), 3) === M("F5") && shiftNote(M("G4"), -3) === M("D4") && shiftNote(M("E4"), 0) === M("E4"), "a note moves along A minor: A up three steps is D, C is F, G down three is D");
  ok(stepTo(0, 5) === -2 && stepTo(5, 2) === -3 && stepTo(2, 6) === -3 && stepTo(6, 0) === 1, "the shortest way between two chords: Am to F is two steps down, G to Am one up");
  ok(trackOf(0).prog.join() === "0,5,2,6" && trackOf(123).prog.join() === trackOf(123).prog.join() && new Set(Array.from({ length: 60 }, (_, i) => trackOf(i + 1).prog.join())).size >= 8, "track 0 is the night as written; a track number is always the same track; sixty tracks use most of the progressions");
  ok(trackFor("Despacito") === trackFor("  despacito ") && trackFor("Despacito") !== trackFor("See You Again") && trackFor("x") >= 1, "a song asked for by name: the same words, the same remix");
  ok(newTrack(5, () => 0.5) !== 5 && newTrack(0, () => 0) === 1, "a new track is any but the one playing");
  const minor = (m: number | null) => m === null || [9, 11, 0, 2, 4, 5, 7].includes(m % 12);
  for (const n of [7, 31, 4242, 99999]) {
    const t = trackOf(n);
    for (const base of ALL_SECTIONS) {
      const s = asTrack(base, t, `${base.id}~${n}`);
      const notes = [...(s.style.bass ?? []).flat(), ...(s.style.chords?.prog ?? []).flat(), ...(s.style.lead?.bars ?? []).flat()];
      if (!notes.every(minor)) ok(false, `${s.id}: everything in A minor`);
      if (!(s.style.bass ?? []).flat().every((m) => m === null || (m >= 28 && m <= 52))) ok(false, `${s.id}: the bass between E1 and E3`);
      // each bar's chord is the same kind of chord as written (the same steps above its root, however
      // it's voiced), now on the track's chord for that bar
      const deg = (m: number) => [9, 11, 0, 2, 4, 5, 7].indexOf(m % 12);
      const shape = (c: number[], root: number) => c.map((m) => (deg(m) - root + 7) % 7).sort().join();
      const was = base.style.chords?.prog ?? [];
      const now = s.style.chords?.prog ?? [];
      if (!now.every((c, i) => shape(c, t.prog[i]) === shape(was[i], [0, 5, 2, 6][i]))) ok(false, `${s.id}: its chords are the written ones moved onto the track's`);
    }
  }
  ok(true, "every style's every section, as four different tracks: in A minor, the bass in range, the chords the track's");
  // latin and techno both voice their chords from the root: the same track gives both the same roots
  const two = ["latin:peak1", "techno:peak1"].map((id) => asTrack(ANY_SECTION[id], trackOf(31), `${id}~31`).style.chords!.prog.map((c) => Math.min(...c) % 12).join());
  ok(two[0] === two[1] && two[0] === trackOf(31).prog.map((d) => [9, 11, 0, 2, 4, 5, 7][d]).join(), `two decks in different styles, the same track: the same chords bar for bar (${two[0]})`);
  ok(asTrack(ANY_SECTION.peak1, trackOf(0), "peak1") === ANY_SECTION.peak1, "track 0 is left as it is");
});

await test("fake DJ: a new song every eight sections, both decks in it together; a song asked for comes in next", async () => {
  const F = sectionFrames(48000);
  const dj = new FakeDj(fakeRender);
  dj.setDecks("house", "latin");
  dj.prepare("warm");
  await sleep(500);
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  dj.setPhase("warm");
  const at: { id: string; track: number; b: boolean }[] = [];
  // a section's worth of playing, then a look at what's heard: from the middle of one section to the middle of the next
  const play = async (frames: number) => {
    for (let left = frames, k = 0; left > 0; left -= 12000, k++) {
      sp.play(Math.min(12000, left));
      if (k % 20 === 0) await sleep(2);
    }
    await sleep(10);
  };
  const section = async () => {
    await play(F);
    const h = dj.heardSection();
    at.push({ id: h?.id ?? "", track: h?.track ?? -1, b: sp.ownB[sp.ownB.length - 1] });
  };
  await play(F / 2);
  at.push({ id: dj.heardSection()?.id ?? "", track: dj.heardSection()?.track ?? -1, b: false });
  for (let i = 0; i < 9; i++) await section();
  ok(at.slice(0, 8).every((x) => x.track === 0 && !x.id.includes("~")), `the first song is the night as written, eight sections (${at.slice(0, 8).map((x) => x.id)})`);
  const song = at[8].track;
  ok(song > 0 && at[8].id === `warm1~${song}` && at[9].id === `warm2~${song}`, `then the next song, from its first section (${at[8].id}, ${at[9].id})`);
  ok(at[8].b && at[9].b, "deck B in it too, its own music: the same song, the same chords");
  ok(at.slice(1, 8).every((x) => x.b), "(and in the first song)");
  dj.playTrack(777);
  await section();
  await section();
  ok(at[11].track === 777 && at[11].id.endsWith("~777"), `a song asked for comes in at the next section (${at[10].id}, ${at[11].id})`);
  dj.stop();
});

/* ------------------------------------------------------------------ the host's own songs */

await test("your songs: the beat of a made-up song, to a hundredth of a beat a minute; its bar and its loud part", async () => {
  const { analyzeSong, matchRate } = await import("../src/party/dj/local/beats");
  // a made-up song: a kick (heavier on the bar's first beat), a snare on 2 and 4, hats, a bass in the loud part
  const song = (bpm: number, first: number, downAt: number, bars: number, loudFrom: number, rate = 44100) => {
    const beat = 60 / bpm;
    const len = Math.ceil((first + bars * 4 * beat + 2) * rate);
    const x = new Float32Array(len);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const add = (t: number, dur: number, f: (u: number) => number) => {
      const s0 = Math.floor(t * rate);
      for (let i = 0; i < dur * rate && s0 + i < len; i++) x[s0 + i] += f(i / rate);
    };
    for (let k = 0; k < bars * 4; k++) {
      const t = first + k * beat;
      const inBar = (((k - downAt) % 4) + 4) % 4;
      const bar = Math.floor((k - downAt) / 4);
      const loud = bar >= loudFrom;
      if (bar >= 0) add(t, 0.18, (u) => (inBar === 0 ? 1 : 0.7) * (loud ? 1 : 0.5) * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-u * 30)) * u) * Math.exp(-u * 18));
      if (inBar === 1 || inBar === 3) add(t, 0.12, (u) => (loud ? 0.4 : 0.2) * rnd() * Math.exp(-u * 30));
      for (const h of [0, 0.5]) add(t + h * beat, 0.03, (u) => 0.08 * rnd() * Math.exp(-u * 120));
      if (loud && bar >= 0) add(t, beat * 0.9, (u) => 0.25 * Math.sin(2 * Math.PI * 49 * u) * Math.exp(-u * 3));
    }
    return { x, rate };
  };
  const wrap = (a: number, m: number) => Math.min(((a % m) + m) % m, m - (((a % m) + m) % m));
  for (const [bpm, first, downAt, bars, loudFrom] of [
    [128, 0.37, 2, 96, 32],
    [95, 1.1, 0, 64, 16],
    [140, 0.05, 1, 110, 24],
  ] as const) {
    const s = song(bpm, first, downAt, bars, loudFrom);
    const r = analyzeSong(s.x, s.rate)!;
    const beat = 60 / bpm;
    const down = first + downAt * beat;
    ok(Math.abs(r.bpm - bpm) < 0.02, `${bpm} BPM: found ${r.bpm.toFixed(3)}`);
    ok(wrap(r.first - first, beat) < 0.012 && wrap(r.down - down, 4 * beat) < 0.02, `  its beats within 12 ms (${r.first.toFixed(3)} s) and its bar (${r.down.toFixed(3)} s)`);
    ok(Math.abs(r.cue - (down + loudFrom * 4 * beat)) < 0.05, `  where it gets loud: ${r.cue.toFixed(2)} s`);
    ok(r.sure > 0.3, `  a clear beat (${r.sure.toFixed(2)})`);
  }
  const noise = new Float32Array(22050 * 60);
  let seed = 7;
  for (let i = 0; i < noise.length; i++) noise[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.3;
  ok(analyzeSong(noise, 22050)!.sure < 0.3, "noise has no clear beat");
  ok(analyzeSong(new Float32Array(44100 * 10), 44100) === null, "under 20 seconds: can't tell");
  ok(Math.abs(matchRate(124, 128)! - 128 / 124) < 1e-9 && matchRate(64, 128) === 1 && matchRate(100, 128) === null, "matched a little faster; half-time counts double; too far off isn't matched");
});

await test("your songs: names from tags or the file name", async () => {
  const { nameOfFile, tagsOf, songId } = await import("../src/party/dj/local/crate");
  ok(JSON.stringify(nameOfFile("01 Jay Chou - 晴天.mp3")) === JSON.stringify({ artist: "Jay Chou", title: "晴天" }) && nameOfFile("07. Dynamite.m4a").title === "Dynamite" && nameOfFile("track_one.wav").title === "track one", "from the file name: a track number and the ending go, \"Artist - Title\" splits");
  // an MP3's ID3v2.3 title and artist (latin-1 and UTF-16)
  const frame = (id: string, body: number[]) => [...Array.from(id, (c) => c.charCodeAt(0)), 0, 0, 0, body.length, 0, 0, ...body];
  const utf16 = (s: string) => [1, 0xff, 0xfe, ...Array.from(s).flatMap((c) => [c.charCodeAt(0) & 0xff, c.charCodeAt(0) >> 8])];
  const frames = [...frame("TIT2", [0, ...Array.from("Shape of You", (c) => c.charCodeAt(0))]), ...frame("TPE1", utf16("周杰伦"))];
  const id3 = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, frames.length, ...frames, 0xff, 0xfb]);
  const t = tagsOf(id3, "x.mp3");
  ok(t.title === "Shape of You" && t.artist === "周杰伦", `an MP3's tags (${t.title}, ${t.artist})`);
  // an M4A's: moov › udta › meta › ilst › ©nam / ©ART › data
  const atom = (type: string, body: number[]) => {
    const n = 8 + body.length;
    return [n >> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255, ...Array.from(type, (c) => c.charCodeAt(0)), ...body];
  };
  const text = (s: string) => atom("data", [0, 0, 0, 1, 0, 0, 0, 0, ...new TextEncoder().encode(s)]);
  const ilst = atom("ilst", [...atom("©nam", text("夜曲")), ...atom("©ART", text("Jay"))]);
  const m4a = new Uint8Array([...atom("ftyp", Array.from("M4A ", (c) => c.charCodeAt(0))), ...atom("moov", atom("udta", atom("meta", [0, 0, 0, 0, ...ilst])))]);
  const m = tagsOf(m4a, "01 Track.m4a");
  ok(m.title === "夜曲" && m.artist === "Jay", `an M4A's tags (${m.title}, ${m.artist})`);
  ok(tagsOf(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), "Artist - Song.wav").artist === "Artist", "no tags: the file name");
  ok(songId({ name: "a.mp3", size: 10, lastModified: 1 }) === songId({ name: "a.mp3", size: 10, lastModified: 1 }) && songId({ name: "a.mp3", size: 11, lastModified: 1 }) !== songId({ name: "a.mp3", size: 10, lastModified: 1 }), "the same file is the same song");
});

await test("your songs: the local DJ plays the song on the air from its top, starts the next on a bar line, cues a drop on its loud part, follows a song too far off the beat", async () => {
  const { LocalDj, ENDING_S } = await import("../src/party/dj/local/LocalDj");
  const R = 48000;
  // a song's samples say where in it they are: sample i is i / 1e8
  const pcm = (seconds: number) => {
    const l = new Float32Array(Math.round(seconds * R));
    for (let i = 0; i < l.length; i++) l[i] = i / 1e8;
    return { l, r: l };
  };
  const beat = (bpm: number, down: number, cue: number, end: number) => ({ bpm, first: down % (60 / bpm), down, cue, end, sure: 1 });
  const songs = [
    { id: "s1", title: "One", artist: "", file: { name: "s1" } as File, beat: beat(128, 0.1, 30.1, 200), seconds: 210 },
    { id: "s2", title: "Two", artist: "", file: { name: "s2" } as File, beat: beat(124, 0.2, 60.2, 180), seconds: 190 },
    { id: "s3", title: "Three", artist: "", file: { name: "s3" } as File, beat: beat(100, 0.3, 40.3, 150), seconds: 160 },
  ];
  const decoded: Record<string, ReturnType<typeof pcm>> = { s1: pcm(210), s2: pcm(190), s3: pcm(160) };
  const dj = new LocalDj(async (f) => decoded[f.name]);
  const endings: string[] = [];
  dj.onEnding = (id) => endings.push(id);
  dj.setCrate(songs);
  dj.setPhase("warm");
  dj.setDecks("s1", "s2", "a", 0);
  await sleep(20);
  ok(dj.ready && JSON.stringify(dj.sounding()) === JSON.stringify({ a: "s1", b: "s2" }), "both songs decoded: it says so");
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  const at = (chunks: number[][], f: number) => chunks[Math.floor(f / 12000)][f % 12000] * 1e8;
  // play on, a chunk at a time (the DJ tops up as the speaker plays)
  const run = (frames: number) => {
    for (let left = frames; left > 0; left -= 12000) sp.play(Math.min(12000, left));
  };
  ok(Math.abs(dj.bpm - 128) < 1e-9 && dj.beatFrame(0) === 0.1 * R, "the first song sets the night's bars: its tempo, its first downbeat beat 0");
  ok(Math.abs(at(sp.chunks, 0)) < 1e-3 && Math.abs(at(sp.chunks, 30000) - 30000) < 3, "deck A plays it from the top at its own speed");
  ok(sp.ownB.every((x) => !x), "deck B waits at its start (the player plays A alone)");
  // the fader towards B: it starts on the next bar line, a little faster to fall on the night's beat
  run(48000);
  dj.setDecks("s1", "s2", "a", 0.3);
  const from = sp.sent;
  run(48000 * 2);
  const k = sp.ownB.findIndex((x, i) => x && i * 12000 >= from);
  ok(k >= 0, "the fader leans towards B: B plays");
  const barF = 4 * (60 / 128) * R;
  // where B's first downbeat (0.2 s into it) is heard: on a bar line
  let downAt = -1;
  for (let f = k * 12000; f < sp.chunksB.length * 12000; f++) {
    const v = sp.chunksB[Math.floor(f / 12000)][f % 12000] * 1e8;
    if (v >= 0.2 * R) {
      downAt = f;
      break;
    }
  }
  ok(downAt > 0 && Math.abs(((downAt - 0.1 * R) / barF) % 1) * barF < 2, `its first downbeat on a bar line (frame ${downAt})`);
  const f2 = downAt + 48000;
  while (sp.sent < f2 + 12000) run(12000);
  const step = (at(sp.chunksB, f2) - at(sp.chunksB, downAt)) / 48000;
  ok(Math.abs(step - 128 / 124) < 1e-4, `a little faster: ${step.toFixed(4)} (128/124)`);
  // a drop on its way into B at beat 64: B's loud part lands on it
  dj.cue("b", 64);
  run(48000 * 4);
  const dropF = 0.1 * R + 64 * (60 / 128) * R;
  run(Math.max(0, dropF + 24000 - sp.played));
  const v = at(sp.chunksB, dropF);
  ok(Math.abs(v - 60.2 * R) < 3, `the drop's bar plays B's loud part (${(v / R).toFixed(3)} s in)`);
  // the drop lands: B on the air; A gets the next song, too far off the beat to match (100 BPM)
  dj.setDecks("s3", "s2", "b", 1);
  await sleep(20);
  ok(dj.bpm === 128 && JSON.stringify(dj.sounding()) === JSON.stringify({ a: "s3", b: "s2" }), "B on the air (matched: the bars stay), A has the next");
  const epoch = dj.epoch;
  dj.cue("a", 128);
  dj.setDecks("s3", "s2", "a", 0);
  ok(dj.epoch === epoch + 1 && Math.abs(dj.bpm - 100) < 1e-9, "dropped into a song too far off the beat: the night's bars become its bars");
  ok(endings.length === 0, "nothing ending yet");
  // play on to its drop, then to near its end: the room hears it's ending, once
  run(Math.max(0, 0.1 * R + 128 * (60 / 128) * R - sp.played));
  ok(endings.length === 0, "not before");
  run((150 - 40.3 - ENDING_S + 2) * R);
  ok(endings.join() === "s3", `the song on the air nearly over: the room hears once (${endings})`);
  dj.stop();
});

/* ------------------------------------------------------------------ Lyria (A2), without Google */

await test("songs asked for: the style of a song's remix, from the song list or from its name", async () => {
  const { hintOf, styleForRequest } = await import("../src/shared/dj/requests");
  const { SONG_ROWS } = await import("../src/data/songs");
  const { fromRow } = await import("../src/shared/songs");
  const row = (t: string, a?: string) => fromRow(SONG_ROWS.find((r) => r[1] === t && (!a || r[2] === a))!);
  const of = (t: string, a?: string) => {
    const s = row(t, a);
    return styleForRequest(`${s.t} ${s.a} ${s.ae}`, hintOf(s));
  };
  ok(of("晴天", "周杰伦") === "cpop" && of("HUMBLE.") === "hiphop", "from the song list: Jay Chou is C-pop, Kendrick Lamar hip-hop");
  ok(styleForRequest("Despacito") === "latin" && styleForRequest("some techno please") === "techno" && styleForRequest("drum and bass") === "dnb" && styleForRequest("BLACKPINK") === "kpop", "a genre or an artist in the name says it outright");
  ok(styleForRequest("사랑") === "kpop" && styleForRequest("夜に駆ける") === "kpop" && styleForRequest("月亮代表我的心") === "cpop" && styleForRequest("canción de mi niñez") === "latin", "otherwise the script it's written in: Korean and Japanese K-pop, Chinese C-pop, Spanish latin");
  ok(styleForRequest("some song") === "house" && styleForRequest("x", { lang: "en", cats: 16 }) === "hiphop" && styleForRequest("x", { lang: "ko", cats: 0 }) === "kpop", "nothing to go on: house; the list's language and kinds when it has them");
  ok(hintOf({ l: 3, k: 2 }).lang === "ko" && hintOf({ l: 99, k: 0 }).lang === "other", "a list row's language by its index");
});

await test("lyria relay: only Lyria's own controls get through, inside its ranges", () => {
  const p = toGoogle({ prompts: [{ text: "Deep House", weight: 1 }, { text: "Chill", weight: 0.5 }] }) as { clientContent: { weightedPrompts: { text: string; weight: number }[] } };
  ok(p?.clientContent.weightedPrompts.length === 2 && p.clientContent.weightedPrompts[0].text === "Deep House", "prompts pass as Lyria's clientContent");
  const many = toGoogle({ prompts: Array.from({ length: 12 }, (_, i) => ({ text: `p${i}`, weight: 1 })) }) as typeof p;
  ok(many.clientContent.weightedPrompts.length === 8, "at most 8");
  const odd = toGoogle({ prompts: [{ text: "  a\nb\u0000c  ", weight: 2 }, { text: "x".repeat(300), weight: 99 }, { text: "zero", weight: 0 }, { text: "", weight: 1 }, { text: "nan", weight: "1" }] }) as typeof p;
  const w = odd.clientContent.weightedPrompts;
  ok(w.length === 2 && w[0].text === "a b c" && w[1].text.length === 120 && w[1].weight === 10, "cleaned to one line, cut at 120, weights inside ±10; a 0, an empty or a non-number weight is dropped");
  ok(toGoogle({ prompts: [{ text: "x", weight: 0 }] }) === null, "nothing left: nothing sent");
  const c = toGoogle({ config: { bpm: 300, density: -1, brightness: 0.5, scale: "H_MAJOR", muteDrums: true, guidance: 9, topK: 0.4, seed: -5, temperature: "hot", evil: 1 } }) as { musicGenerationConfig: Record<string, unknown> };
  const m = c.musicGenerationConfig;
  ok(m.bpm === 200 && m.density === 0 && m.brightness === 0.5 && m.guidance === 6 && m.topK === 1 && m.seed === 0, "every setting kept inside Lyria's range");
  ok(!("scale" in m) && !("temperature" in m) && !("evil" in m) && m.muteDrums === true, "an unknown key, a scale that isn't one, a setting that isn't a number: dropped");
  ok((toGoogle({ config: { bpm: 59.6, scale: "C_MAJOR_A_MINOR" } }) as typeof c).musicGenerationConfig.bpm === 60, "the tempo is a whole number");
  ok(toGoogle({ config: { nothing: true } }) === null, "a config with nothing in it isn't sent");
  ok((toGoogle({ play: "PAUSE" }) as { playbackControl: string }).playbackControl === "PAUSE", "the four playback controls pass");
  ok(toGoogle({ play: "EXPLODE" }) === null && toGoogle({ setup: { model: "models/other" } }) === null && toGoogle(null) === null && toGoogle("PLAY") === null, "anything else (another model above all: the relay sets it) is dropped");
});

/** Seconds of a four-on-the-floor at `bpm`, its first kick `offMs` in, as 16-bit stereo. */
function kicks(seconds: number, bpm: number, offMs: number, from = 0, kick = true) {
  const n = Math.round(seconds * 48000);
  const beat = (48000 * 60) / bpm;
  const off = (offMs / 1000) * 48000;
  const out = new Int16Array(n * 2);
  let seed = 3;
  for (let i = 0; i < n; i++) {
    const f = from + i;
    const t = ((((f - off) % beat) + beat) % beat) / 48000;
    const k = kick && f >= off ? Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 9) * 0.8 : 0;
    seed = (seed * 16807) % 2147483647;
    const noise = (seed / 2147483647 - 0.5) * 0.1;
    const pad = Math.sin(2 * Math.PI * 220 * (f / 48000)) * 0.08;
    const v = Math.round((k + noise + pad) * 30000);
    out[i * 2] = v;
    out[i * 2 + 1] = v;
  }
  return out.buffer;
}

await test("lyria beat: the kick gives the beat's place in the stream; no kick, no answer", () => {
  const clock = new KickClock(48000, 125);
  for (let k = 0; k < 10; k++) {
    const { l, r } = pcmChunk(kicks(2, 125, 137, k * 96000), 48000);
    clock.feed(l, r, k * 96000);
  }
  const off = clock.offset();
  ok(off !== null && Math.abs(off - 0.137 * 48000) < 0.02 * 23040, `the first beat 137 ms in (${off === null ? "none" : ((off / 48000) * 1000).toFixed(1)} ms)`);
  ok(clock.sure() > 0.8, `and sure of it (${clock.sure().toFixed(2)})`);
  const quiet = new KickClock(48000, 125);
  const { l, r } = pcmChunk(kicks(10, 125, 137, 0, false), 48000);
  quiet.feed(l, r, 0);
  ok(quiet.offset() === null, "a stretch with no kick gives no answer");
  const half = pcmChunk(kicks(1, 125, 0), 24000);
  ok(half.l.length === 96000, "a chunk at another rate comes out at 48 kHz");
});

await test("lyria prompts: each stretch's mood, the curve's energy, the mix's tempo and key, words from the guide", () => {
  const all = new Set([...Object.values(WORDS.genres).flat(), ...Object.values(WORDS.instruments).flat(), ...WORDS.moods]);
  const warm = lyriaFor("warm", mixFor("warm", FAKE_MIX));
  ok(warm.prompts[0].text === "Deep House" && warm.prompts[0].weight === 1 && warm.prompts.some((p) => p.text === "Chill"), "the warm-up: deep house, chill");
  ok(warm.config.bpm === 125 && warm.config.scale === "C_MAJOR_A_MINOR" && warm.config.density === 0.35, "at the stand-in's tempo and key, the warm-up's density");
  const peak = lyriaFor("peak", mixFor("peak", FAKE_MIX));
  ok(peak.prompts.some((p) => p.text === "Euphoric") && peak.config.density === 0.9 && peak.config.brightness === 0.8, "the peak: euphoric, dense and bright");
  ok(lyriaFor("end", mixFor("end", FAKE_MIX)).prompts.every((p) => p.text !== "Chill" && p.text !== "Euphoric"), "no mood when no music plays");
  const used = [...Object.values(FALLBACK_PROMPTS).flat().map((p) => p!.text), ...["warm", "build", "peak", "cool"].flatMap((ph) => lyriaFor(ph as "warm", mixFor(ph as "warm", FAKE_MIX)).prompts.map((p) => p.text))];
  ok(used.every((t) => all.has(t)), `every prompt word is in Google's guide (${used.filter((t) => !all.has(t)).join(", ") || "all"})`);
});

/** A WebSocket the test drives: what LyriaDj sends, and the relay's messages delivered by hand. */
class MockWS {
  static OPEN = 1;
  static made: MockWS[] = [];
  readyState = 1;
  sent: Record<string, unknown>[] = [];
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) {
    MockWS.made.push(this);
  }
  send(s: string) {
    this.sent.push(JSON.parse(s));
  }
  close() {
    this.readyState = 3;
  }
  say(m: unknown) {
    this.onmessage?.({ data: typeof m === "string" ? m : JSON.stringify(m) });
  }
  audio(seconds: number, from: number) {
    const data = Buffer.from(kicks(seconds, 125, 137, from)).toString("base64");
    this.say({ serverContent: { audioChunks: [{ data, mimeType: "audio/l16;rate=48000;channels=2" }] } });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.();
  }
}

await test("lyria DJ: gathers, hands over, keeps a few seconds ahead, holds Lyria back when it races, follows the night, says why it stops", async () => {
  g.window = globalThis;
  g.WebSocket = MockWS;
  const dj = new LyriaDj("ws://relay/room/ABCD/lyria?sid=tv1");
  let ready = 0;
  const fails: string[] = [];
  dj.onReady = () => ready++;
  dj.onFail = (why) => fails.push(why);
  dj.begin("warm", mixFor("warm", FAKE_MIX));
  const ws = MockWS.made[0];
  ok(ws?.url.endsWith("/lyria?sid=tv1"), "it asks the table's relay, as this screen");
  ok(ws.sent.length === 0, "nothing is sent before the relay says Lyria is ready");
  ws.say({ t: "ready" });
  const kinds = ws.sent.map((m) => Object.keys(m)[0]);
  ok(kinds.join() === "config,prompts,play" && (ws.sent[2] as { play: string }).play === "PLAY", "then the stretch's config, its prompts, and play");
  ws.audio(2, 0);
  ok(ready === 0 && dj.inHand === 2, "two seconds in hand: not enough to start");
  ws.audio(2, 96000);
  ok(ready === 1, "four: enough, it says so (the booth hands over from the stand-in)");
  const sp = mockSpeaker();
  sp.push(new Float32Array(12000)); // the stand-in's last quarter second, still waiting to play
  dj.go(sp as unknown as Speaker);
  ok(sp.sent >= 12000 + 4 * 48000 - 12000 && sp.buffered() <= 4.26, `it keeps four seconds waiting in the speaker, after what's there (${sp.buffered().toFixed(2)} s)`);
  for (let k = 0; k < 4; k++) ws.audio(2, (2 + k) * 96000);
  ok(ws.sent.some((m) => (m as { play?: string }).play === "PAUSE"), `more than 8 seconds in hand: Lyria is paused (${dj.inHand.toFixed(1)} s)`);
  for (let k = 0; k < 40 && !ws.sent.slice(3).some((m) => (m as { play?: string }).play === "PLAY"); k++) sp.play(12000);
  ok(dj.inHand < 3 && ws.sent.slice(3).some((m) => (m as { play?: string }).play === "PLAY"), "under 3: played again");
  const b = dj.beat();
  ok(Math.abs(b - (sp.played - 12000 - 0.137 * 48000) / 23040) < 0.02, `the beat from the kick, counted from where Lyria's music starts (${b.toFixed(3)})`);
  const before = ws.sent.length;
  dj.setPhase("peak", mixFor("peak", FAKE_MIX));
  const asked = ws.sent.slice(before);
  ok(asked.some((m) => JSON.stringify(m).includes("Euphoric")) && asked.some((m) => (m as { config?: { density: number } }).config?.density === 0.9), "the peak: new prompts and config at once");
  ok(dj.heardSection()?.phase === "warm", "the speakers still sound the warm-up");
  await sleep(1600);
  const at = sp.sent + Math.round(dj.inHand * 48000);
  ws.audio(2, 12 * 96000);
  while (sp.played < at + 1000) sp.play(12000);
  ok(dj.heardSection()?.phase === "peak", "once Lyria's music after the change reaches the speakers, they sound the peak");
  ws.drop();
  await sleep(600);
  ok(MockWS.made.length === 2, "the relay's socket drops: it comes straight back");
  MockWS.made[1].say({ t: "ready" });
  ok(MockWS.made[1].sent.some((m) => JSON.stringify(m).includes("Euphoric")), "and sets Lyria up for the stretch it's in");
  MockWS.made[1].say({ t: "end", why: "cap" });
  ok(fails.join() === "cap" && MockWS.made[1].sent.some((m) => (m as { play?: string }).play === "STOP"), "the relay ends it (the month's cap): it stops and says why");
  const n = sp.sent;
  sp.play(48000 * 6);
  ok(sp.sent === n, "and sends nothing more");
});

/* ------------------------------------------------------------------ a song asked for, played for real */

/** Seconds of a song at `bpm` (48 kHz mono): a kick on every beat (heavier on each bar's first), its first `first` seconds in, hats, a held note. */
function song(seconds: number, bpm: number, first: number, loud = 0.6) {
  const n = Math.round(seconds * 48000);
  const x = new Float32Array(n);
  const beat = 60 / bpm;
  let seed = 7;
  for (let k = 0; first + k * beat < seconds; k++) {
    const s0 = Math.round((first + k * beat) * 48000);
    const amp = k % 4 === 0 ? 1 : 0.55;
    for (let i = 0; i < 0.2 * 48000 && s0 + i < n; i++) {
      const t = i / 48000;
      x[s0 + i] += Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 14) * amp * loud;
    }
    const h = Math.round((first + (k + 0.5) * beat) * 48000);
    for (let i = 0; i < 0.03 * 48000 && h + i < n; i++) {
      seed = (seed * 16807) % 2147483647;
      x[h + i] += (seed / 2147483647 - 0.5) * 0.2 * Math.exp((-i / 48000) * 120) * loud;
    }
  }
  for (let i = 0; i < n; i++) x[i] += Math.sin((2 * Math.PI * 220 * i) / 48000) * 0.05 * loud;
  return x;
}
const rmsDb = (x: Float32Array, a: number, b: number, k = 1) => {
  let sum = 0;
  for (let i = a; i < b; i++) sum += (x[i] * k) ** 2;
  return 10 * Math.log10(sum / (b - a));
};

await test("clip: a song's 30 seconds, listened to: its beat, its first downbeat after the fade-in, where it ends, how loud", () => {
  const x = song(30, 128, 0.3);
  const c = clipOf("u", x, x)!;
  ok(!!c && !!c.beat && Math.abs(c.beat.bpm - 128) < 0.05, `its tempo (${c?.beat?.bpm.toFixed(3)})`);
  const beat = 60 / 128;
  const k = (c.start - 0.3) / beat;
  ok(c.start >= 1 && c.start < 1 + 4 * beat && Math.abs(k - Math.round(k)) < 0.02 && Math.round(k) % 4 === 0, `it starts on a downbeat a second or more in, the first there is (${c.start.toFixed(3)} s, beat ${k.toFixed(2)})`);
  ok(c.end <= 29.75 && c.end > 25, `and plays to near its end (${c.end.toFixed(2)} s)`);
  const level = rmsDb(x, Math.round(c.start * 48000), Math.round(c.end * 48000), c.gain);
  ok(Math.abs(level - CLIP_DB) < 0.3, `as loud as the night at its peak (${level.toFixed(2)} dBFS)`);
  ok(clipOf("u", x.subarray(0, 5 * 48000), x.subarray(0, 5 * 48000)) === null, "five seconds of something isn't worth it");
  const hum = new Float32Array(30 * 48000).map((_, i) => Math.sin((2 * Math.PI * 220 * i) / 48000) * 0.1);
  const h = clipOf("u", hum, hum)!;
  ok(!!h && h.beat === null && h.start === 1, "no beat: it starts a second in, at its own speed");
});

await test("clip: fetched once a URL, and nothing (the remix alone) when it can't be had", async () => {
  let asked = 0;
  const x = song(30, 124, 0.5);
  const get = async () => {
    asked++;
    return { l: x, r: x };
  };
  const a = await loadClip("https://audio-ssl.itunes.apple.com/itunes-assets/a.m4a", get);
  const b = await loadClip("https://audio-ssl.itunes.apple.com/itunes-assets/a.m4a", get);
  ok(!!a && a === b && asked === 1, "the same clip, fetched once");
  const bad = await loadClip("https://audio-ssl.itunes.apple.com/itunes-assets/gone.m4a", async () => {
    throw new Error("404");
  });
  ok(bad === null, "one that can't be fetched: none");
});

/** A clip by hand: every sample `v`, on the beat at `bpm`, from 1 s to 29 s. */
const handClip = (v: number, bpm: number | null, gain = 1): Clip => {
  const l = new Float32Array(30 * 48000).fill(v);
  return { url: `hand-${v}-${bpm}`, l, r: l, beat: bpm ? { bpm, first: 1, down: 1, cue: 1, end: 29, sure: 1 } : null, start: 1, end: 29, gain };
};

await test("clip deck: on the drop's bar, moved by a new count until it sounds, over the deck's drums alone, back to the deck's own sound on a bar line", () => {
  const BAR = 4 * 23040;
  const cd = new ClipDeck();
  const clip = handClip(1, 125, 0.5);
  cd.set(clip, 0);
  ok(cd.waiting && cd.matches(125) && !cd.matches(100) && cd.wantsBed(125) && !cd.wantsBed(100), "set: waiting; on the beat at 125 (its drums alone wanted), not at 100");
  cd.start(100000, 125, 0);
  cd.start(200000, 125, 50000);
  ok(cd.playing.length === 1 && cd.playing[0].at === 200000, "a new count before any of it was sent: it moves to the new bar");
  cd.start(300000, 125, 199600);
  ok(cd.playing[0].at === 200000 && !cd.waiting, "once it sounds, it stays");
  const to = 200000 + 14 * BAR;
  ok(cd.playing[0].to === to && cd.playing[0].bed && cd.playing[0].step === 1, `it ends on a bar line (${cd.playing[0].to}), over the drums alone`);
  const chunk = (f0: number) => {
    const l = new Float32Array(1000).fill(2);
    const r = new Float32Array(1000).fill(2);
    if (cd.live(f0, 1000)) cd.mix(l, r, f0, [new Float32Array(1000).fill(10), new Float32Array(1000).fill(10)]);
    return l;
  };
  ok(chunk(150000).every((v) => v === 2), "before its bar: the deck's own sound");
  ok(chunk(250000).every((v) => Math.abs(v - 10.5) < 1e-6), "from its bar: the clip (at its level) over the drums alone, the deck's own sound gone");
  const mid = chunk(to - BAR / 2 - 500)[500];
  ok(Math.abs(mid - (2 * 0.5 + 0.5 * 0.5 + 10 * 0.5)) < 1e-3, `over its last bar the deck's own sound comes back (${mid.toFixed(3)})`);
  ok(chunk(to + 10).every((v) => v === 2) && cd.playing.length === 0, "then only the deck's own sound, and it's done");
  cd.start(to + 50000, 125, to + 20000);
  ok(cd.playing.length === 0, "it plays once");

  const off = new ClipDeck();
  off.set(handClip(1, 100), 0);
  off.start(100000, 125, 0);
  const l = new Float32Array(1000).fill(2);
  off.mix(l, l.slice(), 150000, [new Float32Array(1000).fill(10), new Float32Array(1000).fill(10)]);
  ok(!off.playing[0].bed && off.playing[0].step === 1 && l.every((v) => v === 1), "too far off the beat (100 against 125): alone, at its own speed, no drums under it");

  const cut = new ClipDeck();
  cut.set(handClip(1, 125), 0);
  cut.start(100000, 125, 0);
  cut.set(null, 300000);
  ok(cut.playing[0].to === 300000 + 19200, "taken back while it plays: it fades out over the next 0.4 s");
  const early = new ClipDeck();
  early.set(handClip(1, 125), 0);
  early.start(100000, 125, 0);
  early.set(null, 50000);
  const e2 = new Float32Array(1000).fill(2);
  if (early.live(100000, 1000)) early.mix(e2, e2.slice(), 100000, null);
  ok(e2.every((v) => v === 2), "taken back before any of it was sent: none of it plays");
});

await test("fake DJ: a song asked for: its clip on its deck from the drop's bar, over that deck's drums alone, then the deck's own sound; the other deck untouched", async () => {
  const VAL: Record<string, number> = { house: 1, latin: 2 };
  const render = async (sec: Section, rate: number): Promise<Rendered> => {
    const frames = sectionFrames(rate);
    const bed = sec.id.endsWith(BED);
    const style = sec.id.includes(":") ? sec.id.split(":")[0] : "house";
    const l = new Float32Array(frames + 4800);
    l.fill(VAL[style] * (bed ? 10 : 1), 0, frames);
    return { id: sec.id, frames, tail: 4800, l, r: l.slice() };
  };
  ok(sectionById(`latin:peak1~7${BED}`)?.style.chords === undefined && sectionById(`latin:peak1~7${BED}`)?.style.kick !== undefined && sectionById(`latin:peak1~7${BED}`)!.level === sectionById("latin:peak1~7")!.level - 4, "a section's drums alone: no bass, chords or melody, 4 dB under the whole");
  const dj = new FakeDj(render);
  dj.setDecks("house", "latin");
  dj.prepare("peak");
  await sleep(500);
  const sp = mockSpeaker();
  dj.attach(sp as unknown as Speaker);
  dj.setPhase("peak");
  const clip = handClip(100, 125);
  dj.setClip("b", clip);
  await sleep(400);
  const at = 16 * 23040;
  dj.cueClip("b", 16);
  for (let k = 0; k < 160; k++) sp.play(12000);
  const A = sp.chunks.flat();
  const B = sp.chunksB.flat();
  const to = at + 14 * 4 * 23040;
  ok(B[at - 2000] === 2, "deck B before the drop's bar: its own sound (latin)");
  ok(B[at + 2000] === 120 && B[sectionFrames(48000) + 5000] === 120, `from the bar: the clip over latin's drums alone, into the next section too (${B[at + 2000]}, ${B[sectionFrames(48000) + 5000]})`);
  ok(Math.abs(B[to - 46080] - (2 * 0.5 + 100 * 0.5 + 20 * 0.5)) < 1e-3, `over its last bar the deck's own sound comes back (${B[to - 46080]})`);
  ok(B[to + 2000] === 2, "then deck B's own sound");
  ok(A.slice(0, to + 5000).every((v) => v === 1), "deck A untouched");
  ok(sp.ownB.every(Boolean), "deck B's own all along");

  // late: the clip arrives after the count started; taken back before its bar: none of it
  const late = handClip(50, 125);
  const bar2 = Math.ceil((sp.sent + 2 * 48000) / (4 * 23040)) * 4;
  dj.cueClip("a", bar2);
  dj.setClip("a", late);
  await sleep(400);
  for (let k = 0; k < 20; k++) sp.play(12000);
  const A2 = sp.chunks.flat();
  ok(A2[bar2 * 23040 + 2000] === 60, `a clip that arrives after the count started begins on the drop's bar all the same (${A2[bar2 * 23040 + 2000]})`);
  dj.setClip("a", null);
  dj.setClip("b", handClip(70, 125));
  const bar3 = Math.ceil((sp.sent + 2 * 48000) / (4 * 23040)) * 4;
  dj.cueClip("b", bar3);
  dj.setClip("b", null);
  for (let k = 0; k < 40; k++) sp.play(12000);
  const B3 = sp.chunksB.flat();
  ok(B3[bar3 * 23040 + 2000] === 2, "one taken back before its bar: none of it plays");
  dj.stop();
});

await test("lyria DJ: a song asked for: its clip over the stream from the next bar line, Lyria quiet under it", async () => {
  g.window = globalThis;
  g.WebSocket = MockWS;
  MockWS.made = [];
  const dj = new LyriaDj("ws://relay/room/ABCD/lyria?sid=tv2");
  dj.begin("peak", mixFor("peak", FAKE_MIX));
  const ws = MockWS.made[0];
  ws.say({ t: "ready" });
  for (let k = 0; k < 3; k++) ws.audio(2, k * 96000);
  const sp = mockSpeaker();
  dj.go(sp as unknown as Speaker);
  const sentAt = sp.sent;
  dj.setClip(handClip(100, null));
  for (let k = 0; k < 6; k++) ws.audio(2, (3 + k) * 96000);
  for (let k = 0; k < 40; k++) sp.play(12000);
  const all = sp.chunks.flat();
  const bar = 4 * 23040;
  const b0 = dj.beatFrame(0)!;
  const at = b0 + Math.ceil((sentAt + 0.05 * 48000 - b0) / bar) * bar;
  ok(all.slice(0, at - 600).every((v) => Math.abs(v) < 2), "before the bar line: Lyria's music");
  ok(all.slice(at + 10, at + 48000).every((v) => v === 100), `from it: the clip alone (${all[at + 10]})`);
  dj.setClip(null);
  const cutAt = sp.sent;
  for (let k = 0; k < 4; k++) ws.audio(2, (9 + k) * 96000);
  for (let k = 0; k < 20; k++) sp.play(12000);
  const after = sp.chunks.flat();
  ok(after.slice(cutAt + 19200, cutAt + 40000).every((v) => Math.abs(v) < 2), "taken off the air: Lyria again, after a short fade");
  dj.stop();
});

await test("mixer: the knobs' EQ and filter, the gate's pattern, the lo-fi on the audio thread", () => {
  ok(eqDb(-1) === -36 && eqDb(0) === 0 && eqDb(1) === 6 && eqDb(-0.5) === -18, "the EQ: -1 cuts a band by 36 dB (out), 1 lifts it 6 dB");
  const shut = filterOf(-1);
  const thin = filterOf(1);
  const open = filterOf(0);
  ok(Math.round(shut.lp) === 300 && shut.hp === 20 && shut.q > 3.5, "the filter all the way left: a resonant low-pass at 300 Hz");
  ok(thin.lp === 20000 && Math.round(thin.hp) === 2500 && thin.q > 3.5, "all the way right: a resonant high-pass at 2.5 kHz");
  ok(open.lp === 20000 && open.hp === 20 && open.q === 0.7, "in the middle: open, as the music plays");
  const half = filterOf(-0.5);
  ok(half.lp > 2000 && half.lp < 3000, `halfway: in between, on a curve the ear hears as even (${Math.round(half.lp)} Hz)`);
  ok(GATE_STEPS.length === 16 && GATE_STEPS.filter((x) => x === 1).length >= 8 && GATE_STEPS[0] === 1, "the gate: a bar of sixteenths, open on the downbeat");
  const crush = new procs["dj-crush"]({});
  const inL = new Float32Array(128).map((_, i) => Math.sin(i / 7) * 0.9);
  const out = [new Float32Array(128), new Float32Array(128)];
  crush.process([[inL, inL]], [out], { bits: new Float32Array([6]), hold: new Float32Array([6]) });
  const held = out[0].every((v, i) => v === out[0][i - (i % 6)]);
  const steps = out[0].every((v) => Math.abs(v * 32 - Math.round(v * 32)) < 1e-6);
  ok(held && steps && out[0][0] === Math.round(inL[0] * 32) / 32, "the lo-fi: each sample held for 6 (8 kHz) and cut to 6 bits");
  const quiet = [new Float32Array(128).fill(1), new Float32Array(128).fill(1)];
  crush.process([[]], [quiet], { bits: new Float32Array([6]), hold: new Float32Array([6]) });
  ok(quiet[0].every((v) => v === 0), "nothing coming in: quiet");
});

await test("songwire: a song file in pieces, every piece checked; the rooms server marks whose it is", () => {
  const size = PIECE_BYTES * 2 + 1000;
  const file = new Uint8Array(size).map((_, i) => i % 251);
  const n = Math.ceil(size / PIECE_BYTES);
  const pieces = Array.from({ length: n }, (_, i) => encodePiece({ id: "abc123xyz", i, n, size, name: "Alpha - First\u0007 Song.mp3", type: "audio/mpeg" }, file.subarray(i * PIECE_BYTES, Math.min(size, (i + 1) * PIECE_BYTES))));
  const back = pieces.map((b) => decodePiece(b));
  ok(back.every((p, i) => p && p.h.i === i && p.h.n === 3 && p.h.size === size && p.h.by === undefined), "three pieces, each read back");
  ok(back[0]!.h.name === "Alpha - First Song.mp3", "the name without control characters");
  const whole = new Uint8Array(back.reduce((k, p) => k + p!.bytes.length, 0));
  back.reduce((at, p) => (whole.set(p!.bytes, at), at + p!.bytes.length), 0);
  ok(whole.length === size && whole.every((v, i) => v === i % 251), "and put back together, byte for byte");
  const marked = decodePiece(encodePiece({ ...back[2]!.h, by: "p1" }, back[2]!.bytes));
  ok(marked?.h.by === "p1", "the rooms server says whose it is");
  const bad = (h: Record<string, unknown>, bytes = new Uint8Array(1000)) => decodePiece(encodePiece(h as never, bytes)) === null;
  ok(bad({ id: "abc123xyz", i: 0, n: 1, size: 999, name: "a.mp3", type: "" }), "bytes that don't match the size: no");
  ok(bad({ id: "abc123xyz", i: 0, n: 2, size: 1000, name: "a.mp3", type: "" }), "a count of pieces that doesn't match the size: no");
  ok(bad({ id: "abc123xyz", i: 1, n: 1, size: 1000, name: "a.mp3", type: "" }), "a piece past the last: no");
  ok(bad({ id: "AB", i: 0, n: 1, size: 1000, name: "a.mp3", type: "" }) && bad({ id: "abc123xyz", i: 0, n: 1, size: 1000, name: "", type: "" }), "a bad id, no name: no");
  ok(bad({ id: "abc123xyz", i: 0, n: Math.ceil((SONG_BYTES + 1) / PIECE_BYTES), size: SONG_BYTES + 1, name: "a.mp3", type: "" }), "a file over 200 MB: no");
  const junk = new Uint8Array(pieces[0]);
  junk[0] = 0x58;
  ok(decodePiece(junk.buffer) === null && decodePiece(new ArrayBuffer(4)) === null, "not a piece at all: no");
  ok(fileNumber("abc123xyz") === parseInt("abc123xy", 36) && Number.isSafeInteger(fileNumber("zzzzzzzzzzzz")), "a file's number for the word back");
  // (Dec 22, videos: the big screen says how much of a file it has; the phone never runs far ahead)
  const got = decodeGot(encodeGot({ id: "abc123xyz", got: 12, by: "p1" }));
  ok(got?.id === "abc123xyz" && got.got === 12 && got.by === "p1", "how much of it the big screen has, and whose it is");
  ok(decodePiece(encodeGot({ id: "abc123xyz", got: 1 })) === null && decodeGot(pieces[0]) === null, "neither read as the other");
  ok(decodeGot(encodeGot({ id: "X", got: 1 })) === null && decodeGot(encodeGot({ id: "abc123xyz", got: -1 })) === null && decodeGot(new ArrayBuffer(9)) === null, "junk: no");
});

await test("the TV's shelf (Steve on Dec 22: his MP4 was gone after the page opened again): what's kept, and what goes", () => {
  const day = 86_400_000;
  const now = 100 * day;
  const f = (id: string, daysAgo: number, mb: number) => ({ id, at: now - daysAgo * day, size: mb * 1024 * 1024 });
  ok(outgrown([f("a", 0, 100), f("b", 6, 100)], now).length === 0, "a week of them stays");
  ok(outgrown([f("a", 0, 1), f("b", 8, 1)], now).join() === "b", "older than a week: gone");
  ok(outgrown([f("old", 3, 1500), f("mid", 2, 1500), f("new", 1, 1500)], now).join() === "old", "over 3 GB: the oldest goes");
  ok(outgrown([f("huge", 0, 4000)], now).length === 0, "never the one just put there");
  ok(outgrown(Array.from({ length: SHELF.files + 2 }, (_, i) => f(`n${i}`, i / 100, 1)), now).join() === `n${SHELF.files},n${SHELF.files + 1}`, "over 200 files: the oldest");
});

await test("youtube: a song's tempo for the floor: what to look its video up by, the catalogue's track that's it, a tempo to dance to (Steve on Nov 12: the robots dance to the music)", () => {
  ok(songQuery("YoungBoy Never Broke Again - Untouchable [Official Video]", "YoungBoyNeverBrokeAgain") === "YoungBoy Never Broke Again - Untouchable", `"Artist - Title": the title alone, less [Official Video] (${songQuery("YoungBoy Never Broke Again - Untouchable [Official Video]", "YoungBoyNeverBrokeAgain")})`);
  ok(songQuery("Shape of You (Official Music Video)", "Ed Sheeran") === "Ed Sheeran Shape of You", `the singer from the channel when the title doesn't say (${songQuery("Shape of You (Official Music Video)", "Ed Sheeran")})`);
  ok(songQuery("Levitating", "Dua Lipa - Topic") === "Dua Lipa Levitating" && songQuery("Bad Romance", "LadyGagaVEVO") === "LadyGaga Bad Romance", `a channel's - Topic and VEVO come off (${songQuery("Levitating", "Dua Lipa - Topic")}, ${songQuery("Bad Romance", "LadyGagaVEVO")})`);
  const qt = songQuery("周杰伦 Jay Chou【晴天 Sunny Day】Official MV", "周杰倫 Jay Chou");
  ok(qt.includes("晴天") && qt.includes("周杰伦") && !/official|mv/i.test(qt), `a Chinese title: the song in its 【】 kept, its Official MV gone (${qt})`);
  ok(songQuery("Despacito &amp; more (Lyrics)", "Luis Fonsi") === "Luis Fonsi Despacito & more", `YouTube's escapes, its (Lyrics) (${songQuery("Despacito &amp; more (Lyrics)", "Luis Fonsi")})`);
  const found = { data: [{ id: 1, title: "Untouchable (Remix)", title_short: "Untouchable", artist: { name: "Someone Else" } }, { id: 2, title: "Untouchable", title_short: "Untouchable", artist: { name: "YoungBoy Never Broke Again" } }] };
  ok(trackOf(found, "YoungBoy Never Broke Again - Untouchable [Official Video]") === 2, "the track that's the song itself (not a remix of it), its name in the video's title");
  const two = { data: [{ id: 7, title: "Hello", artist: { name: "Lionel Richie" } }, { id: 8, title: "Hello", artist: { name: "Adele" } }] };
  ok(trackOf(two, "Hello (Official Music Video)", "AdeleVEVO") === 8 && trackOf(two, "Hello", "") === 7, "two songs of that name: the singer the video names, else the first");
  ok(trackOf({ data: [{ id: 3, title: "Something Else", title_short: "Something Else" }] }, "Untouchable") === null, "none whose name is: nothing (no wrong tempo)");
  ok(trackOf({ data: [{ id: 4, title: "晴天", title_short: "晴天" }] }, "周杰伦 Jay Chou【晴天 Sunny Day】Official MV") === 4, "a Chinese name too");
  ok(trackOf(null, "x") === null && trackOf({ data: "x" }, "x") === null && trackOf({ data: [{ id: "5", title: "x y" }] }, "x y") === null, "an answer that isn't one: nothing");
  ok(trackOf({ data: [{ id: 6, title: "I", title_short: "I" }] }, "I Like It") === null, "a one-letter name matches nothing");
  // the live catalogue found none for these (Nov 12): a title in two scripts, M/V, quotes, 《》
  const eq = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  const jc = songQueries("周杰倫 Jay Chou【晴天 Sunny Day】-Official Music Video", "周杰倫 Jay Chou");
  ok(eq(jc, ["周杰倫 Jay Chou 晴天 Sunny Day", "Jay Chou 晴天", "周杰倫 晴天"]), `a Chinese singer's video: the whole title, then the singer's Latin name and the song as it's sung, then the singer's Chinese name (${jc.join(" / ")})`);
  const psy = songQueries("PSY - GANGNAM STYLE(강남스타일) M/V", "officialpsy");
  ok(eq(psy, ["PSY - GANGNAM STYLE 강남스타일", "PSY 강남스타일", "PSY GANGNAM STYLE"]), `M/V goes before its slash, the song by each of its names (${psy.join(" / ")})`);
  const bp = songQueries("BLACKPINK - ‘뚜두뚜두 (DDU-DU DDU-DU)’ M/V", "BLACKPINK");
  ok(eq(bp, ["BLACKPINK - 뚜두뚜두 DDU-DU DDU-DU", "BLACKPINK 뚜두뚜두", "BLACKPINK DDU-DU DDU-DU"]), `quotes go (${bp.join(" / ")})`);
  const jj = songQueries("林俊傑 JJ Lin《不為誰而作的歌 Twilight》Official Music Video", "林俊傑 JJ Lin");
  ok(eq(jj, ["林俊傑 JJ Lin 不為誰而作的歌 Twilight", "JJ Lin 不為誰而作的歌", "林俊傑 不為誰而作的歌"]), `the song in 《》 (${jj.join(" / ")})`);
  const gem = songQueries("G.E.M.【光年之外 LIGHT YEARS AWAY】MV [HD] 鄧紫棋", "G.E.M. 鄧紫棋");
  ok(gem[1] === "G.E.M. 光年之外", `who sings it before the 【】 (${gem.join(" / ")})`);
  const rick = songQueries("Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)", "Rick Astley");
  ok(eq(rick, ["Rick Astley - Never Gonna Give You Up"]), `one name each: one way (the same less its dash isn't another) (${rick.join(" / ")})`);
  ok(eq(songQueries("Levitating", "Dua Lipa - Topic"), ["Dua Lipa Levitating"]) && songQueries("", "").length === 0, "a channel's song: one way; nothing: none");
  ok(eq(songQueries("[MV] IU(아이유) _ Celebrity", "이지금 [IU Official]").slice(1), ["IU Celebrity", "아이유 Celebrity"]), `"Artist _ Title", a K-pop singer's two names (${songQueries("[MV] IU(아이유) _ Celebrity", "이지금 [IU Official]").join(" / ")})`);
  const hello = { data: [{ id: 7, title: "Hello", artist: { name: "Lionel Richie" } }, { id: 9, title: "Hello (Live)", title_short: "Hello", artist: { name: "Adele" } }, { id: 10, title: "Hello", artist: { name: "Adele" } }] };
  const hs = tracksOf(hello, "Adele - Hello (Official Music Video)");
  ok(hs.map((h) => `${h.id}${h.theirs ? "+" : ""}`).join() === "10+,9+,7", `every track that could be it, the singer's own first (its whole name, then its short one), then another singer's of that name (${hs.map((h) => h.id).join()})`);
  ok(tracksOf({ data: [{ id: 11, title: "晴天", artist: { name: "Jay Chou" } }, { id: 12, title: "晴天", artist: { name: "周杰倫" } }] }, "周杰倫 Jay Chou【晴天 Sunny Day】-Official Music Video").every((h) => h.theirs), "a Chinese singer by either name is the one the video names");
  ok(tracksOf(null, "x").length === 0 && trackOf(hello, "Hello") === 7, "nothing: none; the best of them is trackOf");
  ok(danceBpm(128) === 128 && danceBpm(170) === 85 && danceBpm(60) === 120 && danceBpm(300) === 75, `folded into 70 to 140 (${danceBpm(170)}, ${danceBpm(60)}, ${danceBpm(300)})`);
  ok(danceBpm(0) === 120 && danceBpm(NaN) === 120 && danceBpm(-5) === 120, "no tempo: 120");
});

await test("youtube: the rooms server's /yt/bpm, against a stand-in YouTube and Deezer: the next track when one has no tempo, the next way to look it up when one finds nothing, the singer's own before a cover, five tracks at most (one of our own songs: tests/dj-tempo.test.ts)", async () => {
  type Videos = Record<string, { title: string; author_name: string }>;
  const ask = async (id: string, videos: Videos, searches: Record<string, unknown[]>, tempos: Record<number, number>) => {
    const asked: string[] = [];
    const real = globalThis.fetch;
    const g = globalThis as unknown as { caches?: unknown };
    const realCaches = g.caches;
    g.caches = { default: { match: async () => undefined, put: async () => undefined } };
    globalThis.fetch = (async (u: string) => {
      const url = new URL(String(u));
      if (url.hostname === "www.youtube.com") {
        const v = videos[new URL(url.searchParams.get("url") ?? "").searchParams.get("v") ?? ""];
        asked.push("video");
        return v ? Response.json(v) : new Response("", { status: 404 });
      }
      if (url.pathname === "/search") {
        const q = url.searchParams.get("q") ?? "";
        asked.push(`search ${q}`);
        return Response.json({ data: searches[q] ?? [] });
      }
      const t = Number(url.pathname.split("/").pop());
      asked.push(`track ${t}`);
      return Response.json({ id: t, bpm: tempos[t] ?? 0 });
    }) as typeof fetch;
    try {
      const res = await youtube("/yt/bpm", new URL(`https://rooms.changle.ca/api/yt/bpm?id=${id}`), {}, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
      return { status: res?.status ?? 0, body: res ? ((await res.json()) as { bpm: number | null; why?: string }) : null, asked };
    } finally {
      globalThis.fetch = real;
      g.caches = realCaches;
    }
  };
  // (songs that aren't on our list: one that is, in any version, goes as ours does, tests/dj-tempo.test.ts)
  const rick = { never_gonna: { title: "Rick Astley - Together Forever (Official Video) (4K Remaster)", author_name: "Rick Astley" } };
  const versions = [{ id: 19, title: "Together Forever (Cake Mix)", title_short: "Together Forever", artist: { name: "Rick Astley" } }, { id: 20, title: "Together Forever", artist: { name: "Rick Astley" } }, { id: 21, title: "Together Forever", artist: { name: "Rick Astley" } }];
  const r1 = await ask("never_gonna", rick, { "Rick Astley - Together Forever": versions }, { 21: 113.24 });
  ok(r1.body?.bpm === 113.2 && r1.asked.join() === "video,search Rick Astley - Together Forever,track 20,track 21", `the first of his tracks has no tempo: the next one's (${JSON.stringify(r1.body)}: ${r1.asked.join(" / ")})`);
  const jay = { sunny_day_x: { title: "周杰倫 Jay Chou【半島鐵盒 Tin Box】-Official Music Video", author_name: "周杰倫 Jay Chou" } };
  const r2 = await ask("sunny_day_x", jay, { "Jay Chou 半島鐵盒": [{ id: 30, title: "半島鐵盒", artist: { name: "Jay Chou" } }] }, { 30: 69 });
  ok(r2.body?.bpm === 69 && r2.asked.join() === "video,search 周杰倫 Jay Chou 半島鐵盒 Tin Box,search Jay Chou 半島鐵盒,track 30", `the whole title finds nothing: his Latin name and the song's (${JSON.stringify(r2.body)}: ${r2.asked.join(" / ")})`);
  const cover = [{ id: 40, title: "半島鐵盒", artist: { name: "Someone" } }];
  const r3 = await ask("sunny_day_x", jay, { "周杰倫 Jay Chou 半島鐵盒 Tin Box": cover, "Jay Chou 半島鐵盒": [...cover, { id: 41, title: "半島鐵盒", artist: { name: "周杰倫" } }] }, { 40: 70, 41: 68.9 });
  ok(r3.body?.bpm === 68.9 && !r3.asked.includes("track 40"), `his own track, found by the second way, before a cover found by the first (${JSON.stringify(r3.body)}: ${r3.asked.join(" / ")})`);
  const r4 = await ask("sunny_day_x", jay, { "Jay Chou 半島鐵盒": cover, "周杰倫 半島鐵盒": cover }, { 40: 70 });
  ok(r4.body?.bpm === 70 && r4.asked.filter((a) => a === "track 40").length === 1, `only a cover: its tempo, looked up once (${JSON.stringify(r4.body)}: ${r4.asked.join(" / ")})`);
  const r5 = await ask("sunny_day_x", jay, {}, {});
  ok(r5.body?.bpm === null && r5.body?.why === "match" && r5.asked.filter((a) => a.startsWith("search")).length === 3, `nothing anywhere: null, "match", three ways tried (${JSON.stringify(r5.body)})`);
  const many = Array.from({ length: 8 }, (_, i) => ({ id: 50 + i, title: "Together Forever", artist: { name: "Rick Astley" } }));
  const r6 = await ask("never_gonna", rick, { "Rick Astley - Together Forever": many }, {});
  ok(r6.body?.bpm === null && r6.body?.why === "tempo" && r6.asked.filter((a) => a.startsWith("track")).length === 5, `his tracks have no tempo: null, "tempo", five looked at (${JSON.stringify(r6.body)}: ${r6.asked.filter((a) => a.startsWith("track")).length})`);
  const r7 = await ask("abcdefghijk", {}, {}, {});
  ok(r7.body?.bpm === null && r7.body?.why === "video" && r7.asked.join() === "video", "no such video: null, \"video\"");
  const r8 = await ask("nope", {}, {}, {});
  ok(r8.status === 400 && r8.asked.length === 0, "not a video's id: refused, nothing asked");
});

await test("the sound board: every sound has its file on the site and none is left over, a name in both languages, at most 20 s; every category has some (Steve's own sounds, Nov 13)", () => {
  const dir = new URL("../public/media/sfx/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".mp3"));
  const want = SFX.map((x) => sfxUrl(x).split("/").pop()!);
  ok(want.every((f) => files.includes(f)) && files.every((f) => want.includes(f)), `a file for each, none without (${files.length} files, ${want.length} sounds)`);
  ok(SFX.every((x) => x.zh.trim() && x.en.trim() && x.s > 0.1 && x.s <= 20.01 && /^[a-z0-9-]+$/.test(x.id)), "named in both languages, an address-safe id, 20 s at most");
  const bytes = files.reduce((n, f) => n + statSync(new URL(f, dir)).size, 0);
  ok(bytes < 8 * 1024 * 1024, `all of them under 8 MB (${Math.round(bytes / 1024)} KB)`);
  ok(SFX_CATS.length === 9 && SFX_CATS.every((c) => sfxOf(c.id).length > 0 && c.zh && c.en), "nine categories, each with sounds, named in both languages");
  ok(sfxOf("rude").every((e) => SFX[e.i].cat === "rude") && sfxOf("dj")[0].i === 0, "a category's sounds, with their numbers in the room");
});

await test("youtube: a link's video id, the search answer's videos, YouTube's escapes", () => {
  const id = "dQw4w9WgXcQ";
  const links = [`https://www.youtube.com/watch?v=${id}&t=42`, `youtu.be/${id}`, `https://m.youtube.com/watch?v=${id}`, `https://music.youtube.com/watch?v=${id}&list=x`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube-nocookie.com/embed/${id}`];
  ok(links.every((l) => ytIdOf(l) === id), "every kind of link gives its video");
  ok(ytIdOf(id) === null && ytIdOf("晴天 周杰伦") === null && ytIdOf("https://example.com/watch?v=" + id) === null && ytIdOf("https://youtu.be/short") === null, "words, a bare id, another site, a broken id: no video");
  ok(unescape("Rock &amp; Roll &#39;76 &quot;live&quot; &#x4e2d;") === `Rock & Roll '76 "live" 中`, "YouTube's escapes undone");
  const ans = { items: [{ id: { videoId: id }, snippet: { title: "Song &amp; Dance", channelTitle: "Band" } }, { id: { videoId: "bad" }, snippet: { title: "x" } }, { id: { videoId: "abcdefghijk" }, snippet: { title: "" } }, { id: { channelId: "c" }, snippet: { title: "A channel" } }] };
  const hits = hitsOf(ans);
  ok(hits.length === 1 && hits[0].id === id && hits[0].t === "Song & Dance" && hits[0].a === "Band", "only videos with an id and a title, cleaned");
  ok(hitsOf(null).length === 0 && hitsOf({ items: "x" }).length === 0, "an answer that isn't one: nothing");
});

await test("youtube: how long a found video is, and only what plays in Canada (Dec 22), with the rooms server's /yt/search, /yt/info and /yt/look against a stand-in", async () => {
  ok(secondsOf("PT4M58S") === 298 && secondsOf("PT1H2M33S") === 3753 && secondsOf("P1DT2H") === 93600 && secondsOf("PT45S") === 45, "YouTube's lengths, in seconds");
  ok(secondsOf("P0D") === 0 && secondsOf(undefined) === 0 && secondsOf("4:58") === 0, "live, or nothing known: 0");
  ok(lengthOf(298) === "4:58" && lengthOf(65) === "1:05" && lengthOf(9) === "0:09" && lengthOf(3753) === "1:02:33" && lengthOf(37664) === "10:27:44", "said as a clock does");
  const video = (id: string, duration: string, more: object = {}, status: object = { embeddable: true }) => ({ id, status, contentDetails: { duration, ...more } });
  const about = { items: [video("aaaaaaaaaaa", "PT12M4S"), video("bbbbbbbbbbb", "PT4M58S", { regionRestriction: { blocked: ["US", "CA"] } }), video("ccccccccccc", "PT4M58S", { regionRestriction: { allowed: ["CA", "TW"] } }), video("ddddddddddd", "PT3M", { regionRestriction: { allowed: ["TW"] } }), video("eeeeeeeeeee", "PT3M", { contentRating: { ytRating: "ytAgeRestricted" } }), video("fffffffffff", "PT3M", {}, { embeddable: false }), video("ggggggggggg", "P0D")] };
  const can = playableOf(about, "CA");
  ok([...can.keys()].join() === "aaaaaaaaaaa,ccccccccccc,ggggggggggg" && can.get("ccccccccccc") === 298, `not kept from Canada, from other sites, or for adults signed in (${[...can.keys()]})`);
  ok(playableOf(null, "CA").size === 0, "no answer: none");
  ok(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "zzzzzzzzzzz"].map((id) => whyNot(about, id, "CA")).join() === ",country,,gone", "why one can't: kept from Canada, or gone");
  const found = "abcdefgh".split("").map((c) => ({ id: c.repeat(11), t: c, a: "" }));
  ok(JSON.stringify(timed(found, can).map((h) => [h.t, h.s])) === JSON.stringify([["c", 298], ["g", null], ["a", 724]]), `the songs first, what's longer after them, one that's live without a length (${JSON.stringify(timed(found, can))})`);

  const ask = async (path: string, key: string | undefined, answer: (what: string, u: URL) => Response, kept?: unknown, may?: () => Promise<boolean>) => {
    const asked: string[] = [];
    const real = globalThis.fetch;
    const g = globalThis as unknown as { caches?: unknown };
    const realCaches = g.caches;
    g.caches = { default: { match: async () => (kept ? Response.json(kept) : undefined), put: async () => undefined } };
    globalThis.fetch = (async (u: string) => {
      const url = new URL(String(u));
      const what = url.pathname.split("/").pop()!;
      asked.push(what);
      return answer(what, url);
    }) as typeof fetch;
    try {
      const res = await youtube(path.split("?")[0], new URL(`https://rooms.changle.ca/api${path}`), key ? { YOUTUBE_API_KEY: key } : {}, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext, may);
      return { status: res?.status ?? 0, body: res ? ((await res.json()) as { hits?: { id: string; s?: number }[]; id?: string; s?: number; can?: Record<string, number>; nokey?: true; quota?: true; error?: string }) : null, asked };
    } finally {
      globalThis.fetch = real;
      g.caches = realCaches;
    }
  };
  const full = () => Response.json({ error: { errors: [{ reason: "quotaExceeded" }] } }, { status: 403 });

test("a song nobody picks a video for: one of a song's length, its singer's if there's one, never the one that wouldn't play", () => {
  const h = (id: string, t: string, a: string, s?: number) => ({ id, t, a, ...(s ? { s } : {}) });
  const clip = h("KLVzYtTeNS8", "What Makes You Beautiful", "Clips", 49);
  const cover = h("aaaaaaaaaa1", "What Makes You Beautiful (cover)", "Somebody", 200);
  const theirs = h("aaaaaaaaaa2", "What Makes You Beautiful", "OneDirectionVEVO", 199);
  const hour = h("aaaaaaaaaa3", "One Direction - What Makes You Beautiful (1 hour)", "Loops", 3600);
  ok(songOf([clip, cover, hour, theirs], "One Direction")?.id === theirs.id, "its singer's, not a 49-second clip, a cover or an hour of it");
  ok(songOf([clip, cover, theirs], "One Direction", theirs.id)?.id === cover.id, "that one wouldn't play: another whole one");
  ok(songOf([clip, cover], "")?.id === cover.id && songOf([clip], "One Direction")?.id === clip.id, "no singer known; nothing better");
  ok(songOf([h("aaaaaaaaaa4", "晴天", "周杰倫 Jay Chou")], "周杰伦")?.id === "aaaaaaaaaa4" && songOf([], "x") === undefined && songOf([clip], "x", clip.id) === undefined, "its length not known (an older rooms server); none");
});
  const fine = (what: string, u: URL) =>
    what === "search"
      ? Response.json({ items: ["a", "b", "c"].map((c) => ({ id: { videoId: c.repeat(11) }, snippet: { title: c, channelTitle: "" } })) })
      : what === "oembed"
        ? Response.json({ title: "Song", author_name: "Band" })
        : Response.json({ items: about.items.filter((x) => u.searchParams.get("id")!.split(",").includes(x.id)) });
  const s1 = await ask("/yt/search?q=if+only", "k", fine);
  ok(s1.asked.join() === "search,videos" && s1.body?.hits?.map((h) => `${h.id[0]}${h.s}`).join() === "c298,a724", `a search: looked at once more, the song before the film (${JSON.stringify(s1.body)})`);
  const s2 = await ask("/yt/search?q=if+only", "k", (what, u) => (what === "videos" ? full() : fine(what, u)));
  ok(s2.body?.hits?.length === 3 && s2.body.hits[0].s === undefined, "not told how long they are: what was found, as before");
  ok((await ask("/yt/search?q=if+only", "k", full)).body?.quota === true && (await ask("/yt/search?q=if+only", undefined, fine)).body?.nokey === true, "the day used up, or no key: said so");
  // a network that has had its share of the day's: told the same, and YouTube isn't asked; what somebody has looked for lately is still there for it
  let counted = 0;
  const had = async () => (counted++, false);
  const s3 = await ask("/yt/search?q=if+only", "k", fine, undefined, had);
  ok(s3.body?.quota === true && !s3.asked.length && counted === 1, `its share used up: ${JSON.stringify(s3)}`);
  const s4 = await ask("/yt/search?q=if+only", "k", fine, { hits: [{ id: "aaaaaaaaaaa", t: "a", a: "" }] }, had);
  ok(s4.body?.hits?.length === 1 && !s4.asked.length && counted === 1, `found lately, and not counted: ${JSON.stringify(s4)}`);
  // what's asked of YouTube: as ever; to sing to (Dec 26: twice as many, for the same price); with nothing left out for its words; the ones YouTube keeps to itself too
  const how = async (path: string) => {
    let q = new URLSearchParams();
    await ask(path, "k", (what, u) => (what === "search" && (q = u.searchParams), fine(what, u)));
    return ["safeSearch", "videoEmbeddable", "maxResults"].map((k) => q.get(k) ?? "-").join();
  };
  const hows = [await how("/yt/search?q=if+only"), await how("/yt/search?q=if+only+karaoke"), await how("/yt/search?q=if+only&free=1"), await how("/yt/search?q=if+only&any=1")];
  ok(JSON.stringify(hows) === JSON.stringify(["moderate,true,6", "moderate,true,12", "none,true,12", "none,-,6"]), `each search as it's meant (${hows.join(" | ")})`);
  // a name YouTube answers with nothing at all, whatever's asked with it (Steve on Dec 26: 辣台妹): asked with a little less of it, once
  ok(lessOf("辣台妹") === "辣台" && lessOf("頑童 辣台妹") === "頑童 辣台" && lessOf("辣台妹 KTV") === "辣台 KTV" && lessOf("晴天") === null && lessOf("if only") === null, "a little less of a name");
  const names: string[] = [];
  const shy = (hits: boolean) => (what: string, u: URL) => {
    if (what !== "search") return Response.json({ items: ["a", "b"].map((c) => ({ id: c.repeat(11), status: { embeddable: true }, contentDetails: { duration: "PT4M" } })) });
    names.push(u.searchParams.get("q")!);
    return Response.json({ items: hits && u.searchParams.get("q") === "辣台" ? [["a", "辣台灣小吃"], ["b", "頑童MJ116【辣台妹】"]].map(([c, title]) => ({ id: { videoId: c.repeat(11) }, snippet: { title, channelTitle: "" } })) : [] });
  };
  const less1 = await ask(`/yt/search?q=${encodeURIComponent("辣台妹")}`, "k", shy(true));
  ok(names.join() === "辣台妹,辣台" && less1.body?.hits?.map((h) => h.id[0]).join("") === "ba", `nothing by the whole name: by less of it, the ones with all of it first (${names.join()}, ${JSON.stringify(less1.body)})`);
  names.length = 0;
  const less2 = await ask(`/yt/search?q=${encodeURIComponent("没这首歌")}`, "k", shy(false));
  ok(names.join() === "没这首歌,没这首" && less2.body?.hits?.length === 0, "nothing either way: twice asked, no more");
  names.length = 0;
  await ask("/yt/search?q=nosuchsong", "k", shy(false));
  ok(names.join() === "nosuchsong", "nothing to leave off: once");
  names.length = 0;
  const less3 = await ask(`/yt/search?q=${encodeURIComponent("辣台妹")}`, "k", shy(true), { hits: [], out: [] });
  ok(names.join() === "辣台" && less3.body?.hits?.length === 2, "kept from before that it finds nothing: only by less of it");
  names.length = 0;
  await ask(`/yt/search?q=${encodeURIComponent("辣台妹")}`, "k", shy(true), { hits: [], out: [], less: 1 });
  await ask(`/yt/search?q=${encodeURIComponent("辣台妹")}`, "k", shy(true), { hits: [{ id: "x", t: "x", a: "" }], out: [] });
  ok(names.length === 0, "kept that neither does, or what it found: nothing asked");
  const i1 = await ask("/yt/info?id=ccccccccccc", "k", fine);
  ok(i1.body?.s === 298 && i1.asked.join() === "oembed,videos", "a pasted link's length");
  const i0 = (await ask("/yt/info?id=bbbbbbbbbbb", "k", fine)) as unknown as { status: number; body: { why?: string; t?: string; a?: string } };
  ok(i0.status === 404 && i0.body.why === "country" && i0.body.t === "Song" && i0.body.a === "Band", `one kept from Canada: it can't play, why, and what it was (Steve on Dec 24) (${JSON.stringify(i0.body)})`);
  const shut = (what: string) => (what === "oembed" ? new Response("Unauthorized", { status: 401 }) : Response.json({ items: [{ ...video("eeeeeeeeeee", "PT3M", {}, { embeddable: false }), snippet: { title: "Song &amp; Dance", channelTitle: "Band" } }] }));
  const i3 = (await ask("/yt/info?id=eeeeeeeeeee", "k", shut)) as unknown as { status: number; body: { why?: string; t?: string } };
  ok(i3.status === 404 && i3.body.why === "site" && i3.body.t === "Song & Dance", "one its owner keeps to YouTube: its name all the same");
  const i4 = (await ask("/yt/info?id=fffffffffff", "k", (what) => (what === "oembed" ? new Response("", { status: 404 }) : Response.json({ items: [] })))) as unknown as { status: number; body: { why?: string } };
  ok(i4.status === 404 && i4.body.why === "gone", "gone, or somebody's own");
  const i2 = await ask("/yt/info?id=bbbbbbbbbbb", undefined, fine);
  ok(i2.status === 200 && i2.asked.join() === "oembed", "without a key: as before");
  const l1 = await ask("/yt/look?ids=aaaaaaaaaaa,bbbbbbbbbbb,ccccccccccc", "k", fine);
  ok(JSON.stringify(l1.body?.can) === JSON.stringify({ aaaaaaaaaaa: 724, ccccccccccc: 298 }) && l1.asked.length === 1, `which of these play here, and how long (${JSON.stringify(l1.body)})`);
  ok((await ask("/yt/look?ids=aaaaaaaaaaa,nope", "k", fine)).status === 400 && (await ask(`/yt/look?ids=${Array(51).fill("aaaaaaaaaaa").join()}`, "k", fine)).status === 400, "not ids, or more than fifty: nothing asked");
  ok((await ask("/yt/look?ids=aaaaaaaaaaa", "k", full)).body?.quota === true, "the day used up: said so");
});


await test("the dancer on the TV: her routine on the beat count, all standing (Steve on Nov 14: 跟着跳 and sitting down taken out)", () => {
  ok(moveAt(0).move.id === "stepClap" && moveAt(15).left === 1 && moveAt(16).move.id === "point" && moveAt(15).next.id === "point", "a move for 16 beats, then the next");
  const n = ROUTINES.build.length;
  ok(moveAt(-1).move.id === ROUTINES.build[n - 1] && moveAt(16 * n).move.id === "stepClap", "the routine goes round (before the first beat too)");
  // the night's stretches: the peak the bounciest (快摇 first), the wind-down and a slow song the gentle ones
  ok(moveAt(0, "peak").move.id === "bounce" && DANCE_MOVES.bounce.zh === "快摇" && moveAt(0, "cool").move.id === "sway" && DANCE_MOVES.sway.zh === "慢摇", "the peak starts with 快摇, the wind-down with 慢摇");
  ok(moveAt(0, "warm").move.id === "sway" && ROUTINES.slow.join() === ROUTINES.cool.join(), "the warm-up starts easy; a slow song dances the wind-down's");
  const ids = Object.keys(DANCE_MOVES) as (keyof typeof DANCE_MOVES)[];
  ok(ids.every((id) => (Object.keys(ROUTINES) as Mood[]).some((m) => ROUTINES[m].includes(id))), "every move is danced in some stretch");
  ok(ids.every((id) => !("sit" in DANCE_MOVES[id])) && ids.every((id) => !("how" in DANCE_MOVES[id])), "none sitting, and no words for how to do it (nobody's told to follow her now)");
  ok(moodOf("peak") === "peak" && moodOf("warm") === "warm" && moodOf("wait") === "build" && moodOf("end") === "build" && moodOf("peak", true) === "slow", "the routine: the room's stretch, or slow for a slow song");
  ok(slowSong(72) && slowSong(89.9) && !slowSong(90) && !slowSong(128) && !slowSong(null) && !slowSong(0) && !slowSong(undefined), "a slow song: under 90 by its own tempo (unknown: not)");
});

/* ------------------------------------------------------------------ 真歌时间: the TV's YouTube player (tube.ts), against a stand-in */

/** YouTube's IFrame player, standing in (scripts/dj_youtube_check.py has the same in a browser): it
 *  loads, buffers a video's start the first time it plays, plays an ad first, refuses a video its
 *  owner keeps on YouTube, and (sound off) wants a tap before it plays with sound. */
type YtEv = { onReady?: (e: { target: unknown }) => void; onStateChange?: (e: { data: number }) => void; onError?: (e: { data: number }) => void; onAutoplayBlocked?: () => void };
class FakeYt {
  /** `wordMs`: how late its words come (the real one's are messages from another page) */
  static conf = { readyMs: 20, bufferMs: 60, againMs: 25, wordMs: 0, ads: {} as Record<string, number>, bad: {} as Record<string, number>, sound: true };
  static last: FakeYt | null = null;
  video: string;
  state = -1;
  t = 0;
  muted = false;
  activated = false;
  heard: { video: string; at: number }[] = [];
  private loaded: Record<string, boolean> = {};
  private adLeft: Record<string, number>;
  private tick: ReturnType<typeof setInterval> | 0 = 0;
  private pend: ReturnType<typeof setTimeout> | 0 = 0;
  private lastT = 0;
  constructor(
    _el: unknown,
    private o: { videoId: string; events: YtEv },
  ) {
    this.video = o.videoId;
    this.adLeft = { ...FakeYt.conf.ads };
    FakeYt.last = this;
    setTimeout(() => o.events.onReady?.({ target: this }), FakeYt.conf.readyMs);
  }
  private told = -1;
  private set(st: number) {
    if (this.state === st) return;
    this.state = st;
    const tell = () => {
      this.told = st;
      this.o.events.onStateChange?.({ data: st });
    };
    if (FakeYt.conf.wordMs) setTimeout(tell, FakeYt.conf.wordMs);
    else tell();
  }
  private halt() {
    if (this.tick) clearInterval(this.tick);
    if (this.pend) clearTimeout(this.pend);
    this.tick = this.pend = 0;
  }
  private inAd() {
    return (this.adLeft[this.video] ?? 0) > 0;
  }
  private hear() {
    this.heard.push({ video: this.video, at: performance.now() });
  }
  private run() {
    this.lastT = performance.now();
    this.tick = setInterval(() => {
      const now = performance.now();
      const dt = now - this.lastT;
      this.lastT = now;
      if (this.inAd()) {
        this.adLeft[this.video] -= dt;
        if (!this.inAd() && !this.muted) this.hear();
        return;
      }
      this.t += dt / 1000;
    }, 5);
  }
  private go(byUser: boolean) {
    const C = FakeYt.conf;
    if (C.bad[this.video]) {
      setTimeout(() => this.o.events.onError?.({ data: C.bad[this.video] }), 10);
      return;
    }
    if (!this.muted && !C.sound && !this.activated && !byUser) {
      this.o.events.onAutoplayBlocked?.();
      return;
    }
    if (byUser) this.activated = true;
    if (this.state === 1) return;
    this.halt();
    this.set(3);
    this.pend = setTimeout(
      () => {
        this.pend = 0;
        this.loaded[this.video] = true;
        // (its sound came on while it was getting going, with no tap: the browser won't have it)
        if (!this.muted && !C.sound && !this.activated) return this.set(2);
        this.set(1);
        if (!this.muted && !this.inAd()) this.hear();
        this.run();
      },
      this.loaded[this.video] ? C.againMs : C.bufferMs,
    );
  }
  playVideo() {
    this.go(false);
  }
  pauseVideo() {
    this.halt();
    // (YouTube's words: paused after this, whatever it was doing, unless it has ended; a cover too)
    if (this.state === 1 || this.state === 3 || this.state === 5) this.set(2);
  }
  seekTo(s: number) {
    this.t = s;
    // (YouTube's words: it plays from there, unless it was paused; a cover too. Not let, it's a stopped, black picture)
    if (this.state !== 5) return;
    this.go(false);
    if (this.state === 5) this.set(2);
  }
  mute() {
    this.muted = true;
  }
  unMute() {
    if (!this.muted) return;
    this.muted = false;
    // like Safari: playing muted, its sound coming on with no tap pauses it
    if (this.state === 1 && !FakeYt.conf.sound && !this.activated) {
      this.halt();
      this.set(2);
      return;
    }
    if (this.state === 1 && !this.inAd()) this.hear();
  }
  isMuted() {
    return this.muted;
  }
  setVolume() {}
  cueVideoById(id: string, start = 0) {
    this.halt();
    this.video = id;
    this.t = start;
    this.set(-1);
    setTimeout(() => this.set(5), 10);
  }
  loadVideoById(id: string) {
    this.cueVideoById(id);
    setTimeout(() => this.go(false), 15);
  }
  getPlayerState() {
    return this.told;
  }
  getCurrentTime() {
    return this.inAd() ? 0 : this.t;
  }
  destroy() {
    this.halt();
  }
  end() {
    this.halt();
    this.set(0);
  }
  tap() {
    this.go(true);
  }
}
const seenBy = new Set<() => void>();
const gw = globalThis as unknown as Record<string, unknown>;
gw.window ??= globalThis;
// (the line that comes back: tube.ts `online`)
gw.addEventListener ??= () => {};
gw.removeEventListener ??= () => {};
gw.document ??= { createElement: () => ({ remove() {} }), head: { appendChild() {} }, visibilityState: "visible", addEventListener: (k: string, f: () => void) => k === "visibilitychange" && seenBy.add(f), removeEventListener: (_k: string, f: () => void) => seenBy.delete(f) };
gw.YT = { Player: FakeYt };
const until = async (fn: () => boolean, ms = 3000) => {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    if (fn()) return true;
    await sleep(4);
  }
  return fn();
};
/** A TV's player: what it said (in order), and when it set a start and said the song was heard; `at.next`: the song up next. */
function tvTube() {
  const said: string[] = [];
  const at: { timed?: number; playing?: number; next?: string } = {};
  const t = new Tube({
    now: () => Date.now(),
    status: (s) => said.push(`status:${s}`),
    timed: (v, when) => {
      said.push(`timed:${v}`);
      at.timed = when;
    },
    playing: (v) => {
      said.push(`playing:${v}`);
      at.playing = performance.now();
    },
    blocked: (v) => said.push(`blocked:${v}`),
    ended: (v) => said.push(`ended:${v}`),
    next: () => at.next ?? null,
    bad: (v) => said.push(`bad:${v}`),
    hand: (on, v) => said.push(`hand:${on}:${v}`),
  });
  t.attach({ appendChild() {} } as unknown as HTMLElement);
  return { t, said, at };
}
/** Get a video ready on a fresh player; its lead set to the stand-in's start time (what the TV learns). */
async function readied(video: string) {
  const tv = tvTube();
  tv.t.prepare(video);
  const ready = await until(() => tv.t.status === "ready");
  tv.t.lead = FakeYt.conf.againMs;
  return { ...tv, p: FakeYt.last!, ready };
}

await test("tube: the song up next waits ready (loaded, its start buffered, held at 0:00 with its sound on, never heard), then starts on its moment", async () => {
  const { t, said, at, p, ready } = await readied("aaaaaaaaaa1");
  ok(ready, `ready (${said.join(" ")})`);
  ok(p.state === 2 && p.t < 0.5 && !p.muted && p.heard.length === 0, `buffered, held at its start, its sound on, never heard (state ${p.state}, ${p.t.toFixed(2)} s, muted ${p.muted})`);
  const when = performance.now() + 400;
  t.play("aaaaaaaaaa1", Date.now() + 400, when);
  ok(said.includes("timed:aaaaaaaaaa1") && at.timed === when, "its start set for its moment: the DJ lets go then");
  ok(await until(() => p.heard.length > 0, 2000), "heard");
  const off = p.heard[0].at - when;
  ok(Math.abs(off) < 40, `heard on its moment (${off.toFixed(0)} ms)`);
  ok(await until(() => said.includes("playing:aaaaaaaaaa1")), "and says so");
  p.end();
  ok(await until(() => said.includes("ended:aaaaaaaaaa1")), "it ends: says so");
  t.dispose();
});

await test("tube: a drop that may come into it rolls the video muted just before the bar; the word arriving late still starts it on the bar; no word, it goes back to its start", async () => {
  const { t, p } = await readied("bbbbbbbbbb1");
  const when = performance.now() + 300;
  t.expect("bbbbbbbbbb1", Date.now() + 300, when);
  await sleep(290);
  ok((p.state === 1 || p.state === 3) && p.muted && p.heard.length === 0, `rolling, muted, as the bar comes (state ${p.state}, muted ${p.muted})`);
  // the press reaches the TV 10 ms before the bar: too late to start a video then, not to unmute it
  t.play("bbbbbbbbbb1", Date.now() + 10, when);
  ok(await until(() => p.heard.length > 0, 1000), "heard");
  const off = p.heard[0].at - when;
  ok(Math.abs(off) < 40, `on the bar all the same (${off.toFixed(0)} ms)`);
  t.dispose();
  const b = await readied("bbbbbbbbbb2");
  const when2 = performance.now() + 150;
  b.t.expect("bbbbbbbbbb2", Date.now() + 150, when2);
  await sleep(150 + 700 + 400);
  ok(b.t.status === "ready" && b.p.state === 2 && b.p.t < 0.5 && !b.p.muted && b.p.heard.length === 0, `nobody pressed: back at its start, ready, never heard (state ${b.p.state}, ${b.p.t.toFixed(2)} s)`);
  b.t.dispose();
});

await test("tube: one song straight after another (Steve on Dec 24: 我要每首歌结束后就自动放下一首歌，不需要停顿): the next one loaded the moment it ends, its sound on, the room asked for nothing; an ad before it out of earshot; 切歌 the same", async () => {
  const { t, said, at, p } = await readied("sssssssss01");
  t.play("sssssssss01", Date.now(), performance.now());
  ok(await until(() => t.status === "playing"), "a song's on");
  await sleep(60);
  at.next = "sssssssss02";
  p.heard.length = 0;
  let ended = performance.now();
  p.end();
  ok(t.playingNow("sssssssss02") && p.video === "sssssssss02" && !p.muted, "it ends: the next is loading at once, its sound on");
  ok(said.at(-1) === "ended:sssssssss01" && !said.slice(-3).includes("status:idle"), `the room's told the first one's over; never idle in between (${said.slice(-4).join(" ")})`);
  // (the room puts it on a moment later: it's going already)
  t.play("sssssssss02", Date.now(), performance.now());
  ok(await until(() => p.heard.length > 0), "heard");
  ok(p.heard[0].video === "sssssssss02" && p.heard[0].at - ended < FakeYt.conf.bufferMs + 60 && p.t < 0.2, `after its loading and no more (${Math.round(p.heard[0].at - ended)} ms; YouTube's ${FakeYt.conf.bufferMs}), from its start`);
  ok(await until(() => t.status === "playing") && p.heard.length === 1, "once, not started over");
  // the player's words come late: the video before's, playing far in, isn't this one heard
  at.next = undefined;
  p.t = 95;
  const state = p.getPlayerState.bind(p);
  const time = p.getCurrentTime.bind(p);
  p.getPlayerState = () => 1;
  p.getCurrentTime = () => 95;
  const before = said.length;
  p.heard.length = 0;
  t.play("sssssssss03", Date.now(), performance.now());
  await sleep(250);
  ok(t.status === "starting" && !said.slice(before).some((x) => x.startsWith("playing")), "切歌 in the middle of a song: the old one's last words aren't taken for the new one's");
  p.getPlayerState = state;
  p.getCurrentTime = time;
  ok(await until(() => said.includes("playing:sssssssss03")) && !p.muted, "then it's heard, from its start");
  // an ad first
  at.next = "sssssssss04";
  p.adLeft.sssssssss04 = 1400;
  await sleep(60);
  p.heard.length = 0;
  ended = performance.now();
  p.end();
  ok(await until(() => p.video === "sssssssss04" && p.state === 1 && p.muted, 1500), `an ad before the next: its sound off soon (${Math.round(performance.now() - ended)} ms)`);
  at.next = undefined;
  ok(await until(() => p.heard.length > 0, 3000) && p.heard[0].video === "sssssssss04" && p.t < 0.5 && !p.muted, "the song after it, heard from its start");
  ok(await until(() => said.includes("playing:sssssssss04")), "and it says so");
  p.end();
  ok(await until(() => said.at(-1) === "ended:sssssssss04") && t.status === "idle", "nothing after it: over, and quiet");
  t.dispose();
  // a player nobody's heard yet waits for the room, as before
  const b = await readied("sssssssss05");
  b.at.next = "sssssssss06";
  b.p.end();
  await sleep(150);
  ok(!b.t.playingNow("sssssssss06"), "one held ready that never played: nothing follows it");
  b.t.dispose();
});

await test("tube: a browser that won't start the next song with its sound up: muted till its picture moves, as the night's first one, and so from then on; nobody's asked for a tap", async () => {
  const { t, said, at, p } = await readied("ttttttttt01");
  t.play("ttttttttt01", Date.now(), performance.now());
  ok(await until(() => t.status === "playing"), "a song's on");
  FakeYt.conf.sound = false;
  const unMute = p.unMute.bind(p);
  // (its sound may come on once it plays)
  p.unMute = () => {
    p.activated = p.state === 1;
    unMute();
  };
  try {
    p.activated = false;
    at.next = "ttttttttt02";
    p.heard.length = 0;
    p.end();
    ok(await until(() => p.heard.length > 0, 2000) && p.heard[0].video === "ttttttttt02" && p.t < 0.3, "the next one is heard all the same, from its start");
    ok(await until(() => t.status === "playing") && !said.some((x) => x.startsWith("blocked")) && !said.includes("status:tap"), `nobody's asked for a tap (${said.slice(-5).join(" ")})`);
    p.activated = false;
    at.next = "ttttttttt03";
    p.heard.length = 0;
    p.end();
    ok(p.muted, "the one after it: muted first right away");
    ok(await until(() => p.heard.length > 0, 2000) && p.heard[0].video === "ttttttttt03" && (await until(() => t.status === "playing")), "and heard");
  } finally {
    FakeYt.conf.sound = true;
    t.dispose();
  }
});

await test("tube: a song that stops by itself plays on (Steve on Dec 24: 为什么放一会会自动停下来); stopped by a hand, the room's told", async () => {
  const { t, said, p } = await readied("ccccccccc11");
  const playing = () => until(() => p.state === 1 && t.status === "playing");
  const stop = () => (p.halt(), p.set(2));
  t.play("ccccccccc11", Date.now(), performance.now());
  ok(await playing(), "a song's on");
  stop();
  ok(await until(() => p.state === 1, 2500), "stopped, nobody's hand on it: it plays on");
  ok(!said.some((x) => x.startsWith("hand")), "and the room hears nothing of it");
  await sleep(300);
  stop();
  ok(await until(() => said.includes("hand:false:ccccccccc11"), 2500) && p.state === 2, "stopped again at once: it's meant (a remote's key), so the room's paused");
  t.pause();
  t.play("ccccccccc11", Date.now(), performance.now());
  ok(await playing(), "播放: on it goes");
  // (long past the last time it was played on)
  (t as unknown as { carriedAt: number }).carriedAt = -Infinity;
  said.length = 0;
  t.touched();
  stop();
  ok(await until(() => said.includes("hand:false:ccccccccc11"), 1500) && p.state === 2, "a click on the video: the room's paused at once, and it stays stopped");
  t.pause();
  t.play("ccccccccc11", Date.now(), performance.now());
  ok(await playing(), "and on again");
  // a phone locked: nothing plays till it's seen again
  gw.__tubeTapFirst = true;
  const go = p.playVideo;
  p.playVideo = () => {};
  (t as unknown as { carriedAt: number; touchedAt: number }).touchedAt = -Infinity;
  (t as unknown as { carriedAt: number }).carriedAt = -Infinity;
  said.length = 0;
  stop();
  ok(await until(() => said.includes("hand:false:ccccccccc11"), 8000), "it won't play on (a phone locked): the room's paused after a few seconds, so nobody's song goes by unheard");
  t.pause();
  p.playVideo = go;
  for (const f of seenBy) f();
  ok(said.includes("hand:true:ccccccccc11"), "seen again: the room plays on by itself");
  delete gw.__tubeTapFirst;
  t.dispose();
});

await test("tube: an ad first plays out muted, then it's ready; a video YouTube won't play here says so", async () => {
  FakeYt.conf.ads.ccccccccccc = 1900;
  const tv = tvTube();
  tv.t.prepare("ccccccccccc");
  ok(await until(() => tv.t.status === "ad", 4000), `an ad: said (${tv.said.join(" ")})`);
  ok(await until(() => tv.t.status === "ready", 4000), "then ready");
  ok(FakeYt.last!.heard.length === 0, "the ad never heard");
  tv.t.dispose();
  delete FakeYt.conf.ads.ccccccccccc;
  FakeYt.conf.bad.ddddddddddd = 150;
  const bad = tvTube();
  bad.t.prepare("ddddddddddd");
  ok(await until(() => bad.said.includes("bad:ddddddddddd"), 3000) && bad.t.status === "bad", `won't play here: said (${bad.said.join(" ")})`);
  bad.t.play("ddddddddddd", Date.now(), performance.now());
  ok(bad.said.filter((x) => x === "bad:ddddddddddd").length === 2, "asked to play it anyway: said again, nothing starts");
  ok(bad.t.playsThere("ddddddddddd"), "its owner keeps it to YouTube's own site: it plays there (out.ts)");
  FakeYt.conf.bad.eeeeeeeeeee = 100;
  const none = tvTube();
  none.t.prepare("eeeeeeeeeee");
  ok(await until(() => none.said.includes("bad:eeeeeeeeeee"), 3000) && !none.t.playsThere("eeeeeeeeeee"), "one that's gone doesn't, anywhere");
  none.t.dispose();
  delete FakeYt.conf.bad.eeeeeeeeeee;
  bad.t.dispose();
  delete FakeYt.conf.bad.ddddddddddd;
});

await test("tube: an ad before a song holds it back (Dec 22): where the song really is, by its own video, for the room's bar; a phone's jump goes to the place itself", async () => {
  FakeYt.conf.ads.fffffffffff = 900;
  const { t } = tvTube();
  const asked = performance.now();
  t.play("fffffffffff", Date.now(), asked);
  ok(t.startedAt("fffffffffff") === null, "not heard yet: not known");
  ok(await until(() => t.status === "playing", 5000), "the ad over, the song's heard");
  ok(await until(() => t.startedAt("fffffffffff") !== null, 2000), "and where it is, known");
  const p = FakeYt.last!;
  const off = () => (performance.now() - (t.startedAt("fffffffffff") ?? 0)) / 1000 - p.t;
  ok(t.startedAt("fffffffffff")! - asked > 900 && Math.abs(off()) < 0.1, `later than the room had it, by the ad (${Math.round(t.startedAt("fffffffffff")! - asked)} ms), and as the video has it (${off().toFixed(2)} s off)`);
  ok(t.startedAt("aaaaaaaaaaa") === null, "another video: not known");
  const was = p.t;
  t.goTo("fffffffffff", p.t + 0.4, 0.8);
  ok(p.t - was < 0.2, "the room hears it from here: the video's there already, left alone");
  t.goTo("fffffffffff", 60, 0.8);
  ok(Math.abs(p.t - 60) < 0.1, `dragged to 1:00: at 1:00 (${p.t.toFixed(1)} s), not the ad's length before it`);
  ok(await until(() => t.startedAt("fffffffffff") !== null && Math.abs(off()) < 0.1, 1500), "and it knows where it is again");
  t.pause();
  t.goTo("fffffffffff", 30, 0.8);
  ok(p.state === 2 && p.t === 30 && t.startedAt("fffffffffff") === null, "paused and dragged: paused there");
  t.play("fffffffffff", Date.now() - 30_000);
  ok(await until(() => t.status === "playing", 2000) && Math.abs(p.t - 30) < 0.6, `on again from there (${p.t.toFixed(1)} s)`);
  t.dispose();
  FakeYt.conf.ads.fffffffffff = 900;
  const b = tvTube();
  b.t.play("fffffffffff", Date.now());
  await sleep(300);
  b.t.goTo("fffffffffff", 45, 0.8);
  ok(await until(() => b.t.status === "playing", 5000) && Math.abs(FakeYt.last!.t - 45) < 0.6, `dragged while the ad's on: it picks up there once it's over (${FakeYt.last!.t.toFixed(1)} s)`);
  b.t.dispose();
  delete FakeYt.conf.ads.fffffffffff;
});

await test("tube: on an iPad (Steve on Dec 26: 会这样黑屏幕，点了电视那一端也不行; 视频点了暂停过一会却会自动播放): the first song waits under its own cover for the tap; what's paused stays so unless a finger pressed it on", async () => {
  gw.__tubeTapFirst = gw.__tubeIos = true;
  FakeYt.conf.sound = false;
  const { t, said } = tvTube();
  t.play("ffffffffff1", Date.now(), performance.now());
  ok(await until(() => t.status === "tap", 4000), "the browser stops it: a tap's wanted");
  const p = FakeYt.last!;
  ok(await until(() => p.state === 5, 500) && !p.muted, `under YouTube's cover with its play button, its sound on, not a paused black picture (${p.state})`);
  await sleep(500);
  ok(t.status === "tap" && p.state === 5, "and it waits there");
  // another one put on meanwhile: its cover, not a try that would only stop too
  t.play("ffffffffff2", Date.now(), performance.now());
  ok(await until(() => p.video === "ffffffffff2" && p.state === 5, 500) && t.status === "tap" && p.heard.length === 0, "a song asked for meanwhile: its own cover, at once");
  // a tap that only brings up the player's buttons: it has let the player play all the same
  p.activated = true;
  t.touched();
  ok(await until(() => said.includes("playing:ffffffffff2"), 2000), "tapped: it plays, even if the tap only brought up its buttons");
  // the room's 暂停, and the video going on by itself (its sound handed back after a call)
  await sleep(50);
  (t as unknown as { touchedAt: number }).touchedAt = -Infinity;
  t.pause();
  ok(p.state === 2, "暂停");
  await sleep(350);
  said.length = 0;
  p.playVideo();
  ok(await until(() => p.state === 1, 500), "(it plays on by itself)");
  ok(await until(() => p.state === 2, 1000) && !said.some((x) => x.startsWith("hand")), "held again: 暂停 stays 暂停");
  // a finger on it: the room goes on with it
  (t as unknown as { heldAt: number }).heldAt = -Infinity;
  await sleep(350);
  p.tap();
  t.touched();
  ok(await until(() => said.includes("hand:true:ffffffffff2"), 1000) && p.state === 1, "pressed with a finger: the room plays on");
  t.play("ffffffffff2", Date.now(), performance.now());
  ok(await until(() => t.status === "playing", 1000), "on");
  // stopped by a finger and pressed on again before the room's answer comes
  said.length = 0;
  t.touched();
  (p as unknown as { halt(): void }).halt();
  (p as unknown as { set(n: number): void }).set(2);
  ok(await until(() => said.includes("hand:false:ffffffffff2"), 1500), "paused with a finger: the room's told");
  t.touched();
  p.tap();
  ok(await until(() => p.state === 1, 500), "(and pressed on again at once)");
  await sleep(150);
  t.pause();
  ok(p.state === 1 && said.at(-1) === "hand:true:ffffffffff2", "the room's answer doesn't stop it again: the room goes on with it");
  // paused with a finger, the room's answer in time, pressed on: a phone's 暂停 a second later is one of its own
  said.length = 0;
  t.touched();
  (p as unknown as { halt(): void }).halt();
  (p as unknown as { set(n: number): void }).set(2);
  ok(await until(() => said.includes("hand:false:ffffffffff2"), 1500), "paused with a finger again");
  t.pause();
  await sleep(350);
  t.touched();
  p.tap();
  ok(await until(() => said.includes("hand:true:ffffffffff2"), 1000), "and pressed on");
  t.play("ffffffffff2", Date.now(), performance.now());
  ok(await until(() => t.status === "playing", 1000), "on");
  t.pause();
  ok(p.state === 2 && t.status === "paused", "a phone's 暂停 right after: paused");
  t.dispose();
  delete gw.__tubeTapFirst;
  delete gw.__tubeIos;
  FakeYt.conf.sound = true;
});

await test("tube: fast presses on an iPad's video (a simulated one, Dec 31: two quick presses, and the song played on with the room on 暂停): what the last one did is what the room does", async () => {
  gw.__tubeTapFirst = gw.__tubeIos = true;
  FakeYt.conf.sound = false;
  const yt = "ffffffffff3";
  const { t, said, at } = tvTube();
  t.play(yt, Date.now(), performance.now());
  ok(await until(() => t.status === "tap", 4000), "a tap's wanted");
  const p = FakeYt.last!;
  const q = p as unknown as { halt(): void; set(n: number): void };
  const inside = t as unknown as { touchedAt: number; heldAt: number };
  /** a finger on the video: it stops, or plays */
  const press = () => {
    if (p.state === 1) {
      q.halt();
      q.set(2);
    } else p.tap();
    t.touched();
  };
  const says = (x: string, ms = 1500) => until(() => said.includes(`hand:${x}:${yt}`), ms);
  const hands = () => said.filter((x) => x.startsWith("hand")).join(" ");
  const on = async () => {
    t.play(yt, Date.now(), performance.now());
    return until(() => t.status === "playing", 1500);
  };
  // 暂停 on a phone while it waits for its tap: the cover stays one
  ok(await until(() => p.state === 5, 500), "its cover's up");
  t.pause();
  await sleep(300);
  ok(p.state === 5 && t.status === "paused", `a phone's 暂停 on a cover: still the cover, not a paused black picture (${p.state})`);
  press();
  ok(await says("true"), "tapped all the same: it plays, so the room goes on");
  ok((await on()) && p.state === 1 && p.video === yt && t.armed, "and it's heard, with no second tap; the next ones may start by themselves");
  // two presses, the second right after the room's answer to the first
  said.length = 0;
  press();
  ok(await says("false"), "a press stops it: the room's told");
  t.pause();
  await sleep(90);
  press();
  ok(await says("true", 900), `pressed on 90 ms after the room's 暂停: the room goes on with it (${hands()})`);
  ok((await on()) && p.state === 1, "on");
  // the room's answer, and it plays on with nobody's finger on it, right away: held
  said.length = 0;
  press();
  ok(await says("false"), "a press stops it");
  t.pause();
  await sleep(60);
  p.activated = true;
  p.playVideo();
  ok(await until(() => p.state === 1, 300), "(it plays on by itself, at once)");
  ok((await until(() => p.state === 2, 2500)) && hands() === `hand:false:${yt}`, `held again, though a finger had just been on it (${hands()})`);
  await sleep(700);
  ok(p.state === 2, "and it stays so");
  // pressed on, and off again while the room's answer comes
  said.length = 0;
  inside.heldAt = -Infinity;
  press();
  ok(await says("true", 900), "pressed on: the room's told");
  press();
  ok(p.state === 2, "(and off again)");
  said.length = 0;
  t.play(yt, Date.now(), performance.now());
  ok((await says("false")) && p.state === 2, `the room's answer doesn't start it again: the room's told it stands (${hands()})`);
  t.pause();
  ok(await on(), "on");
  // 播放 and 暂停 on the phones, one right after the other: it carries on from where it was, not loaded again
  t.pause();
  p.t = 40;
  t.play(yt, Date.now(), performance.now());
  await sleep(10);
  t.pause();
  ok((await until(() => p.state === 2, 500)) && t.status === "paused", "播放 and 暂停 at once: paused");
  ok((await on()) && p.t > 39.9 && p.t < 42, `播放: on from there, not from its start (${p.t.toFixed(1)} s)`);
  // straight on with the next, and a finger stops that one while it's getting going
  at.next = "ffffffffff4";
  said.length = 0;
  p.end();
  ok(await until(() => p.video === "ffffffffff4" && p.state === 3, 1000), "(the next one, getting going)");
  await sleep(20);
  q.halt();
  q.set(2);
  t.touched();
  ok((await until(() => said.includes("hand:false:ffffffffff4"), 2500)) && p.state === 2, `stopped by a finger before it's heard: the room's told, it isn't started over (${said.slice(-3).join(" ")})`);
  t.dispose();
  delete gw.__tubeTapFirst;
  delete gw.__tubeIos;
  FakeYt.conf.sound = true;
});

await test("tube: a slow iPad, whose player's words come late (Dec 31): stopped as its sound came on, it isn't taken for a song that's heard; a finger that plays it isn't one that stops it, nor is it counted twice", async () => {
  gw.__tubeTapFirst = gw.__tubeIos = true;
  FakeYt.conf.sound = false;
  FakeYt.conf.wordMs = 160;
  const yt = "ffffffffff5";
  const { t, said } = tvTube();
  const hands = () => said.filter((x) => x.startsWith("hand")).join(" ");
  // (the room's song is seven seconds in by the time the TV's page is there)
  t.play(yt, Date.now() - 7000, performance.now() - 7000);
  ok(await until(() => said.includes(`playing:${yt}`), 4000), "(it seems to play: the word that it's stopped isn't here yet)");
  const p = FakeYt.last!;
  const q = p as unknown as { halt(): void; set(n: number): void };
  const stop = () => {
    q.halt();
    q.set(2);
  };
  ok(await until(() => t.status === "tap" && p.state === 5, 1500), `under its cover, asking for the tap, a second later (${t.status}, ${p.state})`);
  p.tap();
  await sleep(100);
  t.touched();
  ok(await until(() => t.status === "playing", 1500), "tapped: it plays");
  // the iPad stops it by itself a moment after: that tap has done its one thing
  await sleep(500);
  stop();
  ok((await until(() => p.state === 1, 2500)) && !hands(), `stopped by itself a moment after the tap: it plays on, the room isn't paused (${hands()})`);
  // stopped by itself, it won't play on, and somebody taps it
  await sleep(300);
  (t as unknown as { carriedAt: number }).carriedAt = -Infinity;
  const go = p.playVideo;
  p.playVideo = () => {};
  stop();
  await sleep(1500);
  p.tap();
  t.touched();
  p.playVideo = go;
  ok(await until(() => p.state === 1, 500), "(a finger plays it)");
  await sleep(1500);
  ok(p.state === 1 && t.status === "playing" && !hands(), `a finger on a video that stood still plays it, and doesn't pause the room (${hands()})`);
  t.dispose();
  FakeYt.conf.wordMs = 0;
  delete gw.__tubeTapFirst;
  delete gw.__tubeIos;
  FakeYt.conf.sound = true;
});

await test("tube: the first song's cover on an iPad, and what else happens while it waits (Dec 31): 暂停, 播放 and a jump on a phone leave it a cover, it starts where it was to, a black picture gets its cover back; tapped early, it goes on", async () => {
  gw.__tubeTapFirst = gw.__tubeIos = true;
  FakeYt.conf.sound = false;
  const yt = "ffffffffff6";
  const { t, said } = tvTube();
  const at = Date.now();
  t.play(yt, at, performance.now());
  ok(await until(() => t.status === "tap", 4000), "a tap's wanted");
  const p = FakeYt.last!;
  ok(await until(() => p.state === 5, 500), "under its cover");
  // a phone's 暂停 and 播放 half a minute on, as TubePlayer passes them: the room's start moves by the time it was paused
  t.pause();
  await sleep(100);
  t.play(yt, at - 30_000, performance.now() - 30_000);
  t.goTo(yt, 30, 2.5, false);
  ok((await until(() => t.status === "tap" && p.state === 5, 800)) && p.t === 0, `播放: its cover still, at its start, not at 0:30 (${p.state}, ${p.t})`);
  await sleep(300);
  ok(p.state === 5, "and it stays one");
  t.goTo(yt, 75, 0.8, true);
  ok((await until(() => p.state === 5, 500)) && p.t === 75, `a phone's jump: the cover, to start there (${p.state}, ${p.t})`);
  // something played it, and the browser stopped that
  (p as unknown as { set(n: number): void }).set(2);
  ok(await until(() => p.state === 5, 4000), "a stopped, black picture: its cover's back by itself");
  ok(p.t === 75, `and starts at the same place (${p.t})`);
  p.tap();
  t.touched();
  ok((await until(() => said.includes(`playing:${yt}`), 1500)) && p.t >= 75 && p.t < 77, `tapped: from there (${p.t.toFixed(1)} s)`);
  t.dispose();
  try {
    localStorage.removeItem("changle.dj.tap");
  } catch {
    /* none here */
  }
  // tapped while it's still getting going, muted: that was the tap
  FakeYt.conf.bufferMs = 400;
  const b = tvTube();
  b.t.play("ffffffffff7", Date.now(), performance.now());
  await until(() => FakeYt.last !== p && FakeYt.last!.state === 3, 1500);
  const q = FakeYt.last!;
  await sleep(100);
  (q as unknown as { halt(): void }).halt();
  q.activated = true;
  (q as unknown as { set(n: number): void }).set(2);
  b.t.touched();
  ok((await until(() => b.said.includes("playing:ffffffffff7"), 3000)) && !b.said.includes("blocked:ffffffffff7"), `tapped too early, which stopped it: it goes on and is heard, no second tap (${b.said.join(" ")})`);
  b.t.dispose();
  FakeYt.conf.bufferMs = 60;
  delete gw.__tubeTapFirst;
  delete gw.__tubeIos;
  FakeYt.conf.sound = true;
});

await test("tube: a browser that wants a tap: one tap on it while it waits ready, and it starts by itself; untapped, it asks for a tap instead of starting (the DJ plays on)", async () => {
  gw.__tubeTapFirst = true;
  FakeYt.conf.sound = false;
  const a = await readied("eeeeeeeeee1");
  ok(a.ready && !a.t.armed, "ready, not yet allowed to start by itself");
  a.p.tap();
  ok(await until(() => a.t.tapped && a.t.armed && a.p.state === 2 && a.p.t < 0.5, 2000), "tapped: held back at its start, and now it may");
  a.t.lead = FakeYt.conf.againMs;
  const when = performance.now() + 300;
  a.t.play("eeeeeeeeee1", Date.now() + 300, when);
  ok(await until(() => a.said.includes("timed:eeeeeeeeee1"), 500), "its start set");
  ok(await until(() => a.p.heard.length > 1, 2000) && Math.abs(a.p.heard[1].at - when) < 40, `heard on its moment (${a.p.heard[1] ? (a.p.heard[1].at - when).toFixed(0) : "?"} ms)`);
  a.t.dispose();
  const b = await readied("eeeeeeeeee2");
  b.t.play("eeeeeeeeee2", Date.now() + 200, performance.now() + 200);
  ok(!b.said.includes("timed:eeeeeeeeee2"), "untapped: no start set for the DJ to let go on");
  ok(await until(() => b.said.includes("blocked:eeeeeeeeee2") && b.t.status === "tap", 4000), `it won't start by itself: it asks for a tap (${b.said.slice(-3).join(" ")})`);
  ok(b.p.heard.length === 0, "nothing heard meanwhile");
  b.p.tap();
  ok(await until(() => b.said.includes("playing:eeeeeeeeee2"), 2000), "tapped: the song is heard");
  b.t.dispose();
  delete gw.__tubeTapFirst;
  FakeYt.conf.sound = true;
});

await test("导入歌单 (Steve on Dec 2): a YouTube playlist's link, its videos, and the rooms server's /yt/list against a stand-in YouTube", async () => {
  const PL = "PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG";
  ok(ytListOf(`https://www.youtube.com/playlist?list=${PL}`) === PL && ytListOf(`music.youtube.com/playlist?list=${PL}&si=abc`) === PL && ytListOf(`https://m.youtube.com/playlist?list=${PL}`) === PL, "a playlist's link, any of YouTube's");
  ok(ytListOf(`https://www.youtube.com/watch?v=kJQP7kiw5Fk&list=${PL}`) === null, "a link to one video in a playlist: that video (as before), not the playlist");
  ok(ytListOf("https://www.youtube.com/playlist?list=RDkJQP7kiw5Fk") === null && ytListOf("https://example.com/playlist?list=" + PL) === null && ytListOf("晴天") === null, "a mix made for one person, another site, words: none");
  const item = (id: string, title: string, ch: string, privacy = "public") => ({ snippet: { title, videoOwnerChannelTitle: ch, resourceId: { videoId: id } }, status: { privacyStatus: privacy } });
  const items = { items: [item("kJQP7kiw5Fk", "Despacito &amp; more", "Luis Fonsi"), item("aaaaaaaaaaa", "Private video", ""), item("bbbbbbbbbbb", "Deleted video", ""), item("ccccccccccc", "Mine", "Me", "private"), item("dddddddddd!", "Bad id", "X"), item("eeeeeeeeeee", "Song 2", "Chan")] };
  const hits = listHitsOf(items);
  ok(hits.length === 2 && hits[0].t === "Despacito & more" && hits[0].a === "Luis Fonsi" && hits[1].id === "eeeeeeeeeee", `only the ones anyone can watch, in order, titles unescaped (${hits.map((h) => h.t).join(", ")})`);
  const ask = async (id: string, key: string | undefined, answer: (what: string, u: URL) => Response) => {
    const asked: string[] = [];
    const real = globalThis.fetch;
    const g = globalThis as unknown as { caches?: unknown };
    const realCaches = g.caches;
    g.caches = { default: { match: async () => undefined, put: async () => undefined } };
    globalThis.fetch = (async (u: string) => {
      const url = new URL(String(u));
      const what = url.pathname.split("/").pop()!;
      asked.push(what);
      return answer(what, url);
    }) as typeof fetch;
    try {
      const res = await youtube("/yt/list", new URL(`https://rooms.changle.ca/api/yt/list?id=${id}`), key ? { YOUTUBE_API_KEY: key } : {}, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
      return { status: res?.status ?? 0, body: res ? ((await res.json()) as { name?: string; hits?: { id: string; s?: number }[]; nokey?: true; quota?: true; error?: string }) : null, asked };
    } finally {
      globalThis.fetch = real;
      g.caches = realCaches;
    }
  };
  const fine = (what: string, u: URL) =>
    what === "playlists"
      ? Response.json({ items: [{ snippet: { title: "Party mix" } }] })
      : what === "playlistItems"
        ? Response.json(u.searchParams.get("maxResults") === "50" ? items : { items: [] })
        : Response.json({ items: [{ id: "kJQP7kiw5Fk", status: { embeddable: true }, contentDetails: { duration: "PT4M42S" } }, { id: "eeeeeeeeeee", status: { embeddable: false } }] });
  const a = await ask(PL, "k", fine);
  ok(a.status === 200 && a.body?.name === "Party mix" && a.body.hits?.length === 1 && a.body.hits[0].id === "kJQP7kiw5Fk" && a.body.hits[0].s === 282, `its name and the videos that can play on the TV, the first 50 (${JSON.stringify(a.body)})`);
  ok(a.asked.sort().join() === "playlistItems,playlists,videos", `three calls, a unit each (${a.asked.join(", ")})`);
  const b = await ask(PL, undefined, fine);
  ok(b.body?.nokey === true && b.asked.length === 0, "no key yet: says so, asks nothing");
  const c = await ask(PL, "k", (what) => (what === "playlists" ? Response.json({ items: [] }) : Response.json({ error: { errors: [{ reason: "playlistNotFound" }] } }, { status: 404 })));
  ok(c.status === 404 && c.body?.error === "none", "a playlist that's private or gone: none");
  const d = await ask(PL, "k", () => Response.json({ error: { errors: [{ reason: "quotaExceeded" }] } }, { status: 403 }));
  ok(d.body?.quota === true, "the key's day used up: says so");
  const e = await ask("not a list!", "k", fine);
  ok(e.status === 400 && e.asked.length === 0, "not a playlist's id: nothing asked");
});

await test("one song shared from another app (Steve on Dec 22: 网易云的歌单可以粘贴，但是单曲不能播放): its name in the share text, its own link, an album's, and the rooms server's word on each", async () => {
  const is = (text: string, t: string, a: string) => {
    const s = sharedSong(text);
    ok(s?.t === t && s.a === a, `${text.slice(0, 40)} → ${JSON.stringify(s)}`);
  };
  // (the first is the very text Steve pasted)
  is("分享 Groove Coverage的单曲《She》: https://163cn.tv/aBcD12e (来自@网易云音乐)", "She", "Groove Coverage");
  is("分享周杰伦的单曲《晴天》https://y.music.163.com/m/song?id=186016&userid=1 (@网易云音乐)", "晴天", "周杰伦");
  is("分享陈奕迅/王菲的单曲《因为爱情》: https://163cn.tv/x1 (来自@网易云音乐)", "因为爱情", "陈奕迅/王菲");
  is("周杰伦《晴天》 https://c6.y.qq.com/base/fcgi-bin/u?__=AbCd @QQ音乐", "晴天", "周杰伦");
  is("《晴天》 周杰伦 https://c6.y.qq.com/base/fcgi-bin/u?__=AbCd @QQ音乐", "晴天", "周杰伦");
  is("分享张学友的歌曲《吻别 (Live)》https://t1.kugou.com/abc (来自@酷狗音乐)", "吻别 (Live)", "张学友");
  is("《海屿你》@汽水音乐 https://qishui.douyin.com/s/iABC/", "海屿你", "");
  is("Share Groove Coverage's single “She”: https://163cn.tv/aBcD12e (@NetEase Cloud Music)", "She", "Groove Coverage");
  // (Dec 24, the text Steve pasted: a long line of singers, the first of them; 网易云 stars out the rude word itself)
  const starred = "分享Richard Cheese/Richard Cheese & Lounge Against The Machine的单曲《**** The World》https://y.music.163.com/m/song?id=1466774084&fx-wxqd= (@网易云音乐)";
  is(starred, "**** The World", "Richard Cheese");
  ok(wordsOf(sharedSong(starred)!) === "The World Richard Cheese" && wordsOf({ t: "Redbone", a: "Childish Gambino / Someone" }) === "Redbone Childish Gambino" && wordsOf({ t: "晴天", a: "" }) === "晴天", "looked for by its name and its first singer, less a starred word");
  ok(firstOf("KAROL G / Judeline / rusowsky") === "KAROL G" && firstOf("Simon & Garfunkel") === "Simon" && firstOf("陈奕迅、王菲") === "陈奕迅" && firstOf("Jay-Z feat. Alicia Keys") === "Jay-Z", "the first of several singers");
  const has = (title: string, t: string, a = "") => namesSong(title, { t, a }, (x) => x.replace(/風/g, "风").replace(/愛/g, "爱"));
  const star = (title: string) => has(title, "**** The World", "Richard Cheese / Richard Cheese & Lounge Against The Machine");
  ok(star('Richard Cheese "Funk The World" from the 2020 album "NUMBERS"') && star("Funk the World") && star("Richard Cheese - Funk The World (Live)") && star("Richard Cheese Funk The World") && star("Funk The World | Richard Cheese"), "a starred word is any word");
  // (the two that came up for it, live)
  ok(!star("We Are the World (2005)") && !star('Richard Cheese "We Are The World" from the album "Aperitif For Destruction" (2005)') && !star(`Richard Cheese "It's The End Of The World As We Know It" from the album`) && !star("Richard Cheese - Another Brick In The Wall"), "but the name stands by itself: We Are The World isn't it");
  ok(has("【Official】因為愛情 陳奕迅 王菲", "因为爱情") === false && has("因为愛情 (Live)", "因为爱情") && has("周杰伦《东風破》MV", "东风破"), "Chinese names, folded as the page folds them, with no spaces round them");
  ok(has("Mr. Brightside (Official Video)", "Mr Brightside") && has("The Killers - Mr Brightside", "Mr. Brightside") && has("Don't Stop Me Now (Remastered)", "Don’t Stop Me Now - 2011 Mix"), "marks don't matter, nor what comes after a dash or in brackets");
  ok(!has("Redboned", "Redbone") && !has("She Will Be Loved", "He Will Be Loved"), "a word is a whole word");
  for (const other of ["分享Steve创建的歌单「派对」: https://163cn.tv/abc12XY (来自@网易云音乐)", "分享Steve的歌单《派对》: https://163cn.tv/abc12XY (来自@网易云音乐)", "分享周杰伦的专辑《叶惠美》: https://163cn.tv/abc12XY (来自@网易云音乐)", "https://163cn.tv/abc12XY", "《晴天》 周杰伦", "晴天"]) ok(sharedSong(other) === null, `not one song: ${other}`);
  const at = (from: "ne" | "qq" | "sp" | "am", link: string) => {
    const x = thingOf(from, link);
    return x ? `${x.kind} ${x.id}` : "";
  };
  ok(at("ne", "https://y.music.163.com/m/song?id=186016&userid=1&dlt=0846") === "song 186016" && at("ne", "https://music.163.com/#/song?id=186016") === "song 186016" && at("ne", "https://music.163.com/album?id=18905") === "album 18905", "网易云's song and album pages");
  ok(at("qq", "https://i.y.qq.com/v8/playsong.html?ADTAG=cbshare&songid=97773&songmid=0039MnYb0qxYhV") === "song 0039MnYb0qxYhV" && at("qq", "https://y.qq.com/n/ryqq/songDetail/0039MnYb0qxYhV") === "song 0039MnYb0qxYhV" && at("qq", "https://y.qq.com/n/ryqq/albumDetail/000MkMni19ClKG") === "album 000MkMni19ClKG", "QQ 音乐's");
  ok(at("sp", "https://open.spotify.com/intl-zh/track/4uLU6hMCjMI75M1A2tKUQC?si=x") === "song 4uLU6hMCjMI75M1A2tKUQC" && listLinkOf("spotify:track:4uLU6hMCjMI75M1A2tKUQC")?.url === "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC", "Spotify's");
  ok(at("am", "https://music.apple.com/ca/album/with-or-without-you/1443155637?i=1443155853") === "song 1443155853" && at("am", "https://music.apple.com/ca/song/with-or-without-you/1443155853") === "song 1443155853" && at("am", "https://music.apple.com/ca/album/the-joshua-tree/1443155637") === "album 1443155637" && at("am", "https://music.apple.com/ca/playlist/x/pl.u-abc") === "", "Apple Music's");
  ok(ytIdOf("看这个 https://youtu.be/dQw4w9WgXcQ?si=x 好听") === "dQw4w9WgXcQ" && ytListOf("https://www.youtube.com/playlist?list=PLabcdefghijkl 我的歌单") === "PLabcdefghijkl", "a YouTube link with words round it");
  const g = globalThis as unknown as { caches?: unknown };
  const realCaches = g.caches;
  const real = globalThis.fetch;
  g.caches = { default: { match: async () => undefined, put: async () => undefined } };
  const ask = async (link: string, answer: (u: URL) => Response) => {
    globalThis.fetch = (async (u: string) => answer(new URL(String(u)))) as typeof fetch;
    const res = await otherList(new URL(`https://rooms.changle.ca/api/yt/other?url=${encodeURIComponent(link)}`), { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
    return JSON.stringify(await res.json());
  };
  try {
    const ne = await ask("https://163cn.tv/aBcD12e", (u) => (u.hostname === "163cn.tv" ? new Response(null, { status: 302, headers: { Location: "https://y.music.163.com/m/song?id=36990266&userid=1" } }) : Response.json({ songs: [{ id: 36990266, name: "She", ar: [{ name: "Groove Coverage" }] }] })));
    ok(ne === '{"from":"ne","one":{"t":"She","a":"Groove Coverage"}}', `网易云's short link to a song: ${ne}`);
    const qq = await ask("https://y.qq.com/n/ryqq/songDetail/0039MnYb0qxYhV", () => Response.json({ code: 0, data: [{ name: "晴天", title: "晴天", singer: [{ name: "周杰伦" }] }] }));
    ok(qq === '{"from":"qq","one":{"t":"晴天","a":"周杰伦"}}', `QQ 音乐's: ${qq}`);
    const am = await ask("https://music.apple.com/ca/album/the-joshua-tree/1443155637", () => Response.json({ results: [{ wrapperType: "collection", collectionName: "The Joshua Tree" }, { wrapperType: "track", kind: "song", trackName: "One Tree Hill", artistName: "U2" }] }));
    ok(am === '{"from":"am","name":"The Joshua Tree","songs":[{"t":"One Tree Hill","a":"U2"}]}', `Apple Music's album: ${am}`);
    const gone = await ask("https://music.163.com/song?id=9999", () => Response.json({ songs: [] }));
    ok(gone === '{"error":"none"}', `a song that's gone: ${gone}`);
  } finally {
    globalThis.fetch = real;
    g.caches = realCaches;
  }
});

await test("导入歌单 from 网易云, QQ 音乐 and Spotify (Steve on Dec 2): the link in a share text, the playlist's id, its songs from each app's answer, and the rooms server's /yt/other against stand-ins", async () => {
  const ne = listLinkOf("分享Steve创建的歌单「派对」: https://163cn.tv/abc12XY (来自@网易云音乐)");
  ok(ne?.from === "ne" && ne.url === "https://163cn.tv/abc12XY", `网易云's share text: its short link (${JSON.stringify(ne)})`);
  ok(listLinkOf("https://y.qq.com/n/ryqq/playlist/7256912512")?.from === "qq" && listLinkOf("看看这个 https://c6.y.qq.com/base/fcgi-bin/u?__=AbCd，")?.url === "https://c6.y.qq.com/base/fcgi-bin/u?__=AbCd", "QQ 音乐's page and share link, the Chinese comma left out");
  ok(listLinkOf("spotify:playlist:37i9dQZF1DXcBWIGoYBM5M")?.url === "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M" && listLinkOf("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x")?.from === "sp", "Spotify's link and its spotify: name");
  ok(listLinkOf("https://example.com/playlist?id=1") === null && listLinkOf("晴天 周杰伦") === null && listLinkOf("https://music.163.com.evil.example/playlist?id=123") === null, "another site, words, a look-alike host: none");
  ok(listIdOf("ne", "https://music.163.com/playlist?id=3778678&userid=1") === "3778678" && listIdOf("ne", "https://music.163.com/#/playlist?id=3778678") === "3778678" && listIdOf("ne", "https://y.music.163.com/m/playlist?id=3778678") === "3778678", "网易云's playlist pages");
  ok(listIdOf("ne", "https://music.163.com/song?id=3778678") === null && listIdOf("ne", "https://163cn.tv/abc12XY") === null, "a song's page, a share link not yet followed: not a playlist");
  ok(listIdOf("qq", "https://y.qq.com/n/ryqq/playlist/7256912512") === "7256912512" && listIdOf("qq", "https://i.y.qq.com/n2/m/share/details/taoge.html?id=7256912512&hosteuin=x") === "7256912512", "QQ 音乐's playlist pages");
  ok(listIdOf("sp", "https://open.spotify.com/intl-zh/playlist/37i9dQZF1DXcBWIGoYBM5M") === "37i9dQZF1DXcBWIGoYBM5M" && listIdOf("sp", "https://open.spotify.com/album/37i9dQZF1DXcBWIGoYBM5M") === null, "Spotify's playlist pages, not an album");
  const head = neList({ code: 200, playlist: { name: "热歌榜", trackIds: [{ id: 3 }, { id: 1 }, { id: "x" }, { id: 2 }] } }, 2);
  ok(head.name === "热歌榜" && head.ids.join() === "3,1", "网易云: the name and the first ids, in order");
  ok(neSongs({ songs: [{ id: 1, name: "我不难过", ar: [{ name: "孙燕姿" }] }, { id: 3, name: "海屿你", ar: [{ name: "马也" }, { name: "Crab" }] }] }, [3, 1, 9]).map((x) => `${x.t}|${x.a}`).join() === "海屿你|马也 / Crab,我不难过|孙燕姿", "网易云: the songs in the playlist's order, singers joined, a missing one left out");
  const qq = qqSongs({ code: 0, cdlist: [{ dissname: "欧美| 流行节奏控", songlist: [{ songname: "Sugar", singer: [{ name: "Maroon 5" }] }, { songname: "" }] }] });
  ok(qq.name === "欧美| 流行节奏控" && qq.songs.length === 1 && qq.songs[0].a === "Maroon 5", "QQ 音乐: its name and songs, an empty one left out");
  const page = (entity: unknown) => `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { state: { data: { entity } } } } })}</script></html>`;
  const sp = spSongs(page({ name: "Today's Top Hits", trackList: [{ title: "BbY WOW", subtitle: "KAROL G,\u00a0Judeline" }] }));
  ok(sp.name === "Today's Top Hits" && sp.songs[0].t === "BbY WOW" && sp.songs[0].a === "KAROL G / Judeline", `Spotify: from its embed page (${JSON.stringify(sp.songs[0])})`);
  ok(spSongs("<html>nothing</html>").songs.length === 0, "a page without its data: nothing");
  // the rooms server, against stand-ins: a share link followed (to the app's own host only)
  const ask = async (link: string, answer: (u: URL) => Response) => {
    const asked: string[] = [];
    const real = globalThis.fetch;
    const g = globalThis as unknown as { caches?: unknown };
    const realCaches = g.caches;
    g.caches = { default: { match: async () => undefined, put: async () => undefined } };
    globalThis.fetch = (async (u: string) => {
      const url = new URL(String(u));
      asked.push(url.hostname + url.pathname);
      return answer(url);
    }) as typeof fetch;
    try {
      const res = await otherList(new URL(`https://rooms.changle.ca/api/yt/other?url=${encodeURIComponent(link)}`), { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
      return { status: res.status, body: (await res.json()) as { from?: string; name?: string; songs?: { t: string; a: string }[]; error?: string }, asked };
    } finally {
      globalThis.fetch = real;
      g.caches = realCaches;
    }
  };
  const a = await ask("https://163cn.tv/abc12XY", (u) =>
    u.hostname === "163cn.tv"
      ? new Response("", { status: 302, headers: { Location: "https://music.163.com/playlist?id=3778678&userid=1" } })
      : u.pathname.includes("playlist")
        ? Response.json({ code: 200, playlist: { name: "派对", trackIds: [{ id: 5 }] } })
        : Response.json({ code: 200, songs: [{ id: 5, name: "晴天", ar: [{ name: "周杰伦" }] }] }),
  );
  ok(a.status === 200 && a.body.from === "ne" && a.body.name === "派对" && a.body.songs?.[0]?.t === "晴天", `网易云 through its share link (${JSON.stringify(a.body)}: ${a.asked.join(", ")})`);
  const b = await ask("https://163cn.tv/abc12XY", () => new Response("", { status: 302, headers: { Location: "https://evil.example/playlist?id=1" } }));
  ok(b.status === 400 && b.body.error === "link" && b.asked.length === 1, "a share link that leads anywhere else: not followed");
  const c = await ask("https://y.qq.com/n/ryqq/playlist/7256912512", () => Response.json({ code: 0, cdlist: [{ dissname: "派对", songlist: [{ songname: "Sugar", singer: [{ name: "Maroon 5" }] }] }] }));
  ok(c.status === 200 && c.body.from === "qq" && c.body.songs?.[0]?.a === "Maroon 5" && c.asked[0] === "c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg", "QQ 音乐");
  const d = await ask("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M", () => new Response(page({ name: "Hits", trackList: [{ title: "Yellow", subtitle: "Coldplay" }] })));
  ok(d.status === 200 && d.body.from === "sp" && d.body.songs?.[0]?.t === "Yellow" && d.asked[0] === "open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M", "Spotify, from its embed page");
  const e = await ask("https://y.qq.com/n/ryqq/playlist/7256912512", () => Response.json({ code: 0, cdlist: [] }));
  ok(e.status === 404 && e.body.error === "none", "a private or empty one: none");
  const f = await ask("https://y.qq.com/n/ryqq/playlist/7256912512", () => new Response("<html>blocked</html>"));
  ok(f.status === 502 && f.body.error === "read", "an answer that isn't what the app gives: read");
});

await test("今晚回顾海报 (Steve on Dec 2): the night's numbers, 麦霸 by the cheers for all they sang, 点歌王 with two or more, the birthdays", () => {
  const req = (id: string, by: string, more: Record<string, unknown> = {}) => ({ id, by, text: "x", style: "house", track: 0, at: 0, ...more });
  const heard = [
    req("a", "p1", { sing: true, cheers: 12 }),
    req("b", "p2", { sing: true, cheers: 20 }),
    req("c", "p1", { sing: true, cheers: 15, bday: true, to: "Ben" }),
    req("d", "p3"),
    req("e", "p3", { bday: true, to: "Ben" }),
    req("f", SHARED_BY, { auto: true }),
    req("g", "p3"),
  ];
  const v = { phase: "end", phaseAt: Date.UTC(2026, 11, 2, 20), liveAt: 0, total: { p1: 3, p2: 4 }, deck: { heard, aired: [], photos: { p1: 2, p2: 1 }, song: null } } as unknown as DjView;
  const p = posterOf(v, Date.UTC(2026, 11, 2, 21), true);
  ok(p.songs === 7 && p.fires === 7 && p.cheers === 47 && p.photos === 3, `the numbers (${p.songs} songs, ${p.fires} 🔥, ${p.cheers} cheers, ${p.photos} photos)`);
  ok(p.star?.pid === "p1" && p.star.n === 27, `麦霸: the cheers for all they sang, 12 + 15 beats 20 (${JSON.stringify(p.star)})`);
  ok(p.asker?.pid === "p3" && p.asker.n === 3, `点歌王: the most songs played, the TV's own picks not counted (${JSON.stringify(p.asker)})`);
  ok(p.bdays.join() === "Ben", "the birthdays, each once");
  ok(/12月\d+日/.test(p.date), `the day (${p.date})`);
  const quiet = posterOf({ ...v, deck: { heard: [req("x", "p1")], aired: [], photos: {}, song: null } } as unknown as DjView, 0, false);
  ok(quiet.star === null && quiet.asker === null && quiet.bdays.length === 0, "a quiet night: no 麦霸, no 点歌王 with one song, no birthdays");
});

await test("歌单空了自动续歌 (Steve on Dec 2): the next song like tonight's, never one heard, not the same singer twice in a row", () => {
  // [id, title, artist, artist in English, language (0 华语, 1 English), year, preview, artwork, storefront, chart, kinds, voice]
  const row = (id: number, t: string, a: string, lang: number, year: number, chart: 0 | 1, cats = 2): SongRow => [id, t, a, "", lang, year, "", "", "cn", chart, cats, 1];
  const rows: SongRow[] = [
    row(1, "晴天", "周杰伦", 0, 2003, 1),
    row(2, "稻香", "周杰伦", 0, 2008, 1),
    row(3, "七里香", "周杰伦", 0, 2004, 1),
    row(4, "小幸运", "田馥甄", 0, 2015, 1),
    row(5, "孤勇者", "陈奕迅", 0, 2021, 1),
    row(6, "十年", "陈奕迅", 0, 2003, 1),
    row(7, "Yellow", "Coldplay", 1, 2000, 1),
    row(8, "Shape of You", "Ed Sheeran", 1, 2017, 1),
  ];
  const seq = (...xs: number[]) => {
    let i = 0;
    return () => xs[i++ % xs.length];
  };
  for (let k = 0; k < 40; k++) {
    const r = pickNext(rows, [{ song: 1, artist: "周杰伦" }, { song: 6, artist: "陈奕迅" }], 1, Math.random);
    ok(!!r && r[4] === 0, `华语, as tonight's songs were (${r?.[1]})`);
    ok(r![0] !== 1 && r![0] !== 6, "never one heard tonight");
    ok(r![2] !== "陈奕迅", "not the singer just heard, back to back");
  }
  const top = pickNext(rows, [{ song: 5, artist: "陈奕迅" }, { song: 4, artist: "田馥甄" }], 0, seq(0));
  ok(top?.[2] === "陈奕迅", `a singer heard lately first (${top?.[1]}), never the one just heard`);
  ok(pickNext(rows, [{ artist: "Some channel" }], 1, Math.random)?.[4] === 1, "nothing tonight from the song list: the screen's language");
  ok(pickNext(rows, [{ song: 7 }, { song: 8 }], 0) === null, "every English song heard: none (the DJ plays on)");
});

console.log(failures ? `\n${failures} failure(s)` : "\nall passed");
process.exit(failures ? 1 : 0);
