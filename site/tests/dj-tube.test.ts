/**
 * 打碟: the big screen's YouTube player through a whole night's troubles, against a stand-in player on a clock of its own (an hour goes by in a moment).
 * Jan 1, Steve after New Year's Eve, an iPad as the TV: "有个bug，放着放着他会要我再重新点一下屏幕". A slow line was taken for a browser that wants a tap:
 * once a song's been heard from this player, it may start the next by itself, and only the browser's own no asks for a finger again.
 *   npx tsx tests/dj-tube.test.ts
 */
import { Tube, type TubeStatus } from "../src/party/dj/tube";

let failed = 0;
const ok = (good: unknown, what: string) => {
  console.log(`${good ? "ok  " : "FAIL"} ${what}`);
  if (!good) failed++;
};

/* ---- a clock of the test's own ---- */
let time = 1000;
let ids = 0;
const jobs = new Map<number, { at: number; every: number; f: () => void }>();
const w = globalThis as unknown as Record<string, unknown>;
const later = (f: () => void, ms = 0, every = 0) => (jobs.set(++ids, { at: time + Math.max(0, ms), every, f }), ids);
w.setTimeout = (f: () => void, ms?: number) => later(f, ms);
w.setInterval = (f: () => void, ms: number) => later(f, ms, ms);
w.clearTimeout = w.clearInterval = (id: number) => void jobs.delete(id);
performance.now = () => time;
Date.now = () => 1_767_300_000_000 + time;
const heard: Record<string, (() => void)[]> = {};
w.window = globalThis;
w.addEventListener = (k: string, f: () => void) => void (heard[k] ??= []).push(f);
w.removeEventListener = (k: string, f: () => void) => void (heard[k] = (heard[k] ?? []).filter((x) => x !== f));
w.document = { createElement: () => ({ remove() {} }), head: { appendChild() {} }, visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
/** The clock goes on (what's promised gets its turn between two jobs). */
async function pass(ms: number) {
  const end = time + ms;
  for (;;) {
    for (let k = 0; k < 4; k++) await Promise.resolve();
    let first: [number, { at: number; every: number; f: () => void }] | null = null;
    for (const e of jobs) if (e[1].at <= end && (!first || e[1].at < first[1].at)) first = e;
    if (!first) break;
    time = Math.max(time, first[1].at);
    if (first[1].every) first[1].at = time + first[1].every;
    else jobs.delete(first[0]);
    first[1].f();
  }
  time = end;
}

/* ---- YouTube's player in Safari, standing in ---- */
type Net = { /** how long a video takes to begin, ms (nothing said till then) */ slow: number; /** no answer at all till then (the clock's time) */ downTill: number; /** the next loads fail so (an error's number), this many times */ errors: number[]; ad: number };
class Yt {
  static on: Yt | null = null;
  static net: Net = { slow: 900, downTill: 0, errors: [], ad: 0 };
  /** whether a finger has been on it: Safari lets this player play with sound from then on */
  touched = false;
  loads = 0;
  private st = -1;
  private t = 0;
  private since = 0;
  private muted = false;
  private pend = 0;
  private adTill = 0;
  constructor(
    _el: unknown,
    private o: { events: { onReady(e: { target: Yt }): void; onStateChange(e: { data: number }): void; onError(e: { data: number }): void; onAutoplayBlocked(): void } },
  ) {
    Yt.on = this;
    later(() => o.events.onReady({ target: this }), 300);
  }
  private set(st: number) {
    if (st === this.st) return;
    this.t = this.getCurrentTime();
    this.st = st;
    this.since = time;
    later(() => this.o.events.onStateChange({ data: st }), 30);
  }
  private play(finger = false) {
    if (finger) this.touched = true;
    if (!this.muted && !this.touched) return void later(() => this.o.events.onAutoplayBlocked(), 30);
    if (this.st === 1 || this.st === 3) return;
    const wait = Math.max(Yt.net.slow, Yt.net.downTill - time);
    w.clearTimeout && (w.clearTimeout as (id: number) => void)(this.pend);
    const error = Yt.net.errors.shift();
    this.pend = later(() => {
      if (error) return this.o.events.onError({ data: error });
      this.set(3);
      this.pend = later(() => {
        this.adTill = time + Yt.net.ad;
        this.set(1);
      }, 250);
    }, wait);
  }
  finger() {
    this.play(true);
  }
  end() {
    this.set(0);
  }
  playVideo() {
    this.play();
  }
  pauseVideo() {
    (w.clearTimeout as (id: number) => void)(this.pend);
    if (this.st === 1 || this.st === 3 || this.st === 5) this.set(2);
  }
  seekTo(s: number) {
    this.t = s;
    this.since = time;
  }
  mute() {
    this.muted = true;
  }
  unMute() {
    this.muted = false;
    // (Safari: a video playing muted stops as its sound comes on with no finger on it yet)
    if (this.st === 1 && !this.touched) this.set(2);
  }
  isMuted() {
    return this.muted;
  }
  setVolume() {}
  cueVideoById(_id: string, s = 0) {
    (w.clearTimeout as (id: number) => void)(this.pend);
    this.st = -1;
    this.t = s;
    later(() => this.st === -1 && this.set(5), 60);
  }
  loadVideoById() {
    this.loads++;
    (w.clearTimeout as (id: number) => void)(this.pend);
    this.st = -1;
    this.t = 0;
    this.play();
  }
  getPlayerState() {
    return this.st;
  }
  getCurrentTime() {
    return this.st === 1 ? (time < this.adTill ? 0 : this.t + (time - Math.max(this.since, this.adTill)) / 1000) : this.t;
  }
  getDuration() {
    return 200;
  }
  destroy() {}
}
w.YT = { Player: Yt };

/** A night on an iPad (or a computer): its first song tapped and heard. */
async function night(ipad = true) {
  w.__tubeTapFirst = w.__tubeIos = ipad;
  Yt.net = { slow: 900, downTill: 0, errors: [], ad: 0 };
  const was: TubeStatus[] = [];
  let n = 0;
  const song = (k: number) => `song${String(k).padStart(7, "0")}`;
  let dj = true;
  const tube: Tube = new Tube({
    now: () => Date.now(),
    status: (s) => void was.push(s),
    timed() {},
    playing: () => void (dj = false),
    blocked: () => void (dj = true),
    slow: () => void (dj = true),
    ended: () => {
      n++;
      later(() => tube.play(song(n), Date.now(), time), 80);
    },
    next: () => song(n + 1),
    bad: () => void was.push("bad"),
    hand() {},
  });
  tube.attach({ appendChild() {} } as unknown as HTMLElement);
  tube.play(song(0), Date.now(), time);
  await pass(4000);
  const first = was.at(-1);
  const yt = Yt.on!;
  yt.finger();
  tube.touched();
  await pass(3000);
  return { tube, yt, was, first, dj: () => dj, /** the song ends, and what this screen was from then on */ async on(ms: number) { was.length = 0; yt.end(); await pass(ms); return was; } };
}

{
  const a = await night();
  ok(a.first === "tap" && a.was.at(-1) === "playing", "an iPad: the night's first song waits for its tap, and plays once it's tapped");
  for (let k = 0; k < 3; k++) await a.on(5000);
  ok(a.was.at(-1) === "playing" && !a.was.includes("tap"), "and the ones after it start by themselves");
}
for (const s of [6, 12, 25, 50]) {
  const a = await night();
  Yt.net.slow = s * 1000;
  const was = await a.on(6000);
  const dj = a.dj();
  await pass(s * 4000 + 20_000);
  ok(!was.includes("tap") && was.at(-1) === "playing" && dj && !a.dj(), `a slow line, the next song ${s} s on its way: nobody's asked for a tap, the DJ plays till it's heard (${was.join(", ")})`);
  Yt.net.slow = 900;
  await a.on(5000);
  ok(was.join() === "starting,playing", "and the line's back: the one after it starts at once, its sound up");
}
{
  const a = await night();
  Yt.net.downTill = time + 200_000;
  const was = await a.on(190_000);
  ok(was.includes("offline") && !was.includes("tap"), `no line for three minutes: the screen says so (${[...new Set(was)].join(", ")})`);
  Yt.net.downTill = 0;
  await pass(70_000);
  ok(was.at(-1) === "playing", "and it plays on by itself once it's back");
}
{
  const a = await night();
  Yt.net.downTill = time + 60_000;
  const was = await a.on(50_000);
  const then = time;
  Yt.net.downTill = 0;
  for (const f of heard.online ?? []) f();
  await pass(5000);
  ok(was.includes("offline") && was.at(-1) === "playing", `the browser says the line's back: it doesn't wait for its next try (${Math.round((time - then) / 1000)} s)`);
}
{
  const a = await night();
  Yt.net.errors = [5, 5, 5];
  const was = await a.on(40_000);
  ok(!was.includes("tap") && was.at(-1) === "playing", `YouTube's player falls over three times: tried again by itself (${[...new Set(was)].join(", ")})`);
}
{
  const a = await night();
  Yt.net.ad = 9000;
  const was = await a.on(15_000);
  ok(!was.includes("tap") && was.includes("ad") && was.at(-1) === "playing", `an ad before the next song: waited out (${was.join(", ")})`);
}
{
  // (the browser takes it back: a page Safari has opened anew, or an iPad saving power. Its own no, and only that, asks for a finger)
  const a = await night();
  a.yt.touched = false;
  const was = await a.on(12_000);
  ok(was.at(-1) === "tap" && a.dj(), `Safari wants a tap again in the middle of the night: then it's asked for (${was.join(", ")})`);
  a.yt.finger();
  a.tube.touched();
  await pass(4000);
  const then = was.at(-1);
  await a.on(5000);
  ok(then === "playing" && was.join() === "starting,playing", "and once it's had it, the next start by themselves again");
}
{
  // a computer's browser, its first song on a slow line: no tap needed there
  w.__tubeTapFirst = w.__tubeIos = false;
  Yt.net = { slow: 9000, downTill: 0, errors: [], ad: 0 };
  const was: TubeStatus[] = [];
  const tube = new Tube({ now: () => Date.now(), status: (s) => void was.push(s), timed() {}, playing() {}, blocked() {}, ended() {}, next: () => null, bad() {}, hand() {} });
  tube.attach({ appendChild() {} } as unknown as HTMLElement);
  tube.play("songfirst00", Date.now(), time);
  await pass(400);
  Yt.on!.touched = true;
  await pass(25_000);
  ok(!was.includes("tap") && was.at(-1) === "playing", `a computer's first song on a slow line: no tap asked for either (${was.join(", ")})`);
  tube.dispose();
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
