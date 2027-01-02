/**
 * 打碟: her films read out of one video track (src/party/dj/film/tape.ts), with a decoder that stands in: it takes pictures in order, from one that stands on
 * its own, gives them back a while later, has only so many to lend, and breaks when told to.
 */
import { type FilmFile } from "../src/party/dj/film/reel";
import { Tape } from "../src/party/dj/film/tape";

let bad = 0;
const ok = (is: boolean, what: string) => {
  console.log(`${is ? "ok  " : "FAIL"} ${what}`);
  if (!is) bad++;
};
const KEY = 24;
/** how many it lends at the most, and how many ticks one takes */
let pool = 7;
let takes = 1;
let open = 0;
let mostOpen = 0;
let made: Fake[] = [];
let given = 0;

class Frame {
  shut = false;
  constructor(
    readonly timestamp: number,
    readonly which: number,
  ) {
    mostOpen = Math.max(mostOpen, ++open);
  }
  close() {
    if (!this.shut) open--;
    this.shut = true;
  }
}
class Fake {
  state = "unconfigured";
  queue: { ts: number; which: number; left: number }[] = [];
  last = -1;
  wrong = 0;
  resets = 0;
  constructor(readonly on: { output: (f: unknown) => void; error: (e: Error) => void }) {
    made.push(this);
  }
  configure() {
    this.state = "configured";
    this.last = -1;
  }
  reset() {
    this.resets++;
    this.queue = [];
    this.state = "unconfigured";
  }
  close() {
    this.queue = [];
    this.state = "closed";
  }
  decode(c: { type: string; timestamp: number; data: Uint8Array }) {
    if (this.state !== "configured") throw new Error("not configured");
    const which = c.data[0] | (c.data[1] << 8);
    given++;
    // (a picture packed from the one before it, given after another one, comes out as rubbish)
    if (c.type === "key" ? which % KEY !== 0 : which !== this.last + 1) this.wrong++;
    this.last = which;
    this.queue.push({ ts: c.timestamp, which, left: takes });
  }
  flush() {
    this.last = -1;
    return Promise.resolve();
  }
  tick() {
    // (it reads one at a time, and waits while all it has to lend is lent)
    const q = this.queue[0];
    if (!q || open >= pool || --q.left > 0) return;
    this.queue.shift();
    this.on.output(new Frame(q.ts, q.which));
  }
  breaks() {
    this.state = "closed";
    this.queue = [];
    this.on.error(new Error("gone"));
  }
}
Object.assign(globalThis, {
  VideoDecoder: Fake,
  VideoFrame: Frame,
  EncodedVideoChunk: class {
    type: string;
    timestamp: number;
    data: Uint8Array;
    constructor(o: { type: string; timestamp: number; data: Uint8Array }) {
      this.type = o.type;
      this.timestamp = o.timestamp;
      this.data = o.data;
    }
  },
});
/** a film of `n` pictures, each two bytes that say which it is */
const film = (n: number, over?: 0 | 1): FilmFile => {
  const all = n + (over ?? 0);
  const bytes = new Uint8Array(all * 2);
  for (let i = 0; i < all; i++) (bytes[i * 2] = i & 255), (bytes[i * 2 + 1] = i >> 8);
  return { head: { id: "x", dance: "x", outfit: "x", beats: n / 12, bpm: 120, w: 720, h: 940, frames: n, foot: 0.9, far: 160, sizes: Array(all).fill(2), ...(over === undefined ? {} : { over }), video: { codec: "avc1.640028", key: KEY, high: 1646 } }, bytes, at: Array.from({ length: all }, (_, i) => i * 2) };
};
const start = () => {
  made = [];
  open = mostOpen = given = 0;
  pool = 7;
  takes = 1;
};
const which = (p: unknown) => (p as Frame).which;
/** her at 24 pictures a second on a page that draws 60: what it said at each of them */
const play = (t: Tape, from: number, pictures: number, n: number, round: boolean, each?: (k: number) => void) => {
  const said: { i: number; frame: number; late: number; then: boolean }[] = [];
  for (let k = 0; k < pictures * 2.5; k++) {
    const i = from + Math.floor(k / 2.5);
    each?.(k);
    const at = round ? i % n : Math.min(i, n - 1);
    const p = t.at(at);
    const then = round ? (at + 1) % n : at + 1;
    if (p && which(p.picture) !== p.frame) said.push({ i: at, frame: -99, late: 99, then: false });
    said.push({ i: at, frame: p?.frame ?? -1, late: p?.late ?? 99, then: !!t.get(then) });
    for (const d of made) d.tick();
  }
  return said;
};

start();
{
  const n = 120;
  const t = new Tape(film(n));
  const said = play(t, 0, n * 2 + 30, n, true).slice(6);
  ok(said.every((s) => s.late === 0), `a loop, twice round and on: every picture there on time (${said.filter((s) => s.late).length} late)`);
  ok(said.filter((s) => s.then).length > said.length * 0.98, "and the one after it, to draw her between the two");
  ok(made.length === 1 && made[0].resets === 0 && made[0].wrong === 0, "one decoder all the way, in order, over the join too");
  ok(given < n * 2 + 40, `each read once a round (${given})`);
  ok(mostOpen <= 6, `never more than six of its pictures held (${mostOpen})`);
  t.dispose();
  ok(open === 0 && made[0].state === "closed", "let go: every picture given back, the decoder too");
}
start();
{
  const t = new Tape(film(100, 1));
  const said = play(t, 0, 110, 100, false).slice(6);
  ok(said.every((s) => s.late === 0), "a stretch of a longer dance: every picture on time, the last one kept");
  ok(!!t.get(100) && which(t.get(100)) === 100, "and the first of the next film, that it goes on into");
  ok(made[0].wrong === 0 && given <= 102, `nothing read twice (${given})`);
  t.dispose();
  ok(open === 0, "every picture given back");
}
start();
{
  const t = new Tape(film(200, 0));
  play(t, 0, 20, 200, false);
  const before = given;
  const said = play(t, 93, 30, 200, false);
  const first = said.findIndex((s) => s.late === 0);
  ok(first >= 0 && first < 45 && said.slice(first).every((s) => s.late === 0), `a jump to picture 93: there after ${first} looks, and on from it`);
  ok(given - before < 21 + 30 + 14, `read from the key picture before it, not from the start (${given - before})`);
  ok(made[0].wrong === 0 && !said.some((s) => s.frame > 72 && s.frame < 93), "what's only read on the way there is never shown");
  const back = play(t, 10, 20, 200, false);
  ok(back.slice(30).every((s) => s.late === 0) && made[0].wrong === 0, "and back again");
  const near = made[0].resets;
  play(t, 34, 20, 200, false);
  ok(made[0].resets === near, "a few pictures on: it reads on, no starting over");
  t.dispose();
}
start();
{
  takes = 4; // (fifteen a second: not enough)
  const t = new Tape(film(240));
  const said = play(t, 0, 200, 240, true).slice(20);
  const worst = Math.max(...said.map((s) => s.late));
  ok(worst <= 24 && made[0].wrong === 0, `a decoder that can't keep up: behind, never further than a second, and never rubbish (${worst})`);
  ok(new Set(said.map((s) => s.frame)).size > 40, "and she goes on moving");
  t.dispose();
  ok(open === 0, "every picture given back");
}
start();
{
  const t = new Tape(film(240));
  play(t, 0, 20, 240, true);
  made[0].breaks();
  const said = play(t, 20, 20, 240, true);
  ok(made.length === 2 && said.slice(40).every((s) => s.late === 0) && !t.broken, "its decoder taken away (a page out of sight): a new one goes on from there");
  made[1].breaks();
  play(t, 40, 10, 240, true);
  made[2].breaks();
  play(t, 50, 10, 240, true);
  ok(t.broken && made.length === 3, "three times in half a minute: no good here, and it stops asking");
  t.dispose();
  ok(open === 0, "every picture given back");
}
start();
{
  const t = new Tape(film(240));
  ok(!t.has(0), "before she's shown: the first ones asked for");
  for (let i = 0; i < 8; i++) for (const d of made) d.tick();
  ok(t.has(0) && which(t.get(2)) === 2, "and there");
  t.rest();
  ok(open === 0 && made[0].state === "closed", "at rest: nothing held, no decoder (a tablet has few)");
  const said = play(t, 100, 20, 240, true);
  ok(said.slice(40).every((s) => s.late === 0), "asked again: on from there");
  t.dispose();
}
console.log(bad ? `\n${bad} FAILED` : "\nall passed");
process.exit(bad ? 1 : 0);
