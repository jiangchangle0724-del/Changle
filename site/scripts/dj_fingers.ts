/**
 * 打碟 · DJ Booth: hundreds of big screens at once, their YouTube video pressed quickly and at random, against a player whose
 * commands and words travel late and a room that answers late (Dec 31: the night's worst faults on an iPad were two of these
 * meeting). Whatever comes after what, the video ends up where the last finger put it, and the room with it.
 *
 *   npx tsx scripts/dj_fingers.ts [screens=400] [seed=1] [more…]
 *     phones   phones press 播放 and 暂停 in between
 *     desk     a computer's browser instead of an iPad
 *     own      the iPad stops and plays the video by itself in between: what people chose holds
 *     next     songs end in the middle of it, and the next ones come on
 *
 * Takes 20 s (own: a minute). Not in CI: it goes by the clock, and a busy machine's isn't to be trusted.
 */
import { Tube } from "../src/party/dj/tube";

const N = Number(process.argv[2] ?? 400);
const SEED = Number(process.argv[3] ?? 1);
const has = (x: string) => process.argv.slice(4).includes(x);
const PHONES = has("phones");
const OWN = has("own");
const NEXT = has("next");
const IOS = !has("desk");

let r = SEED * 7919 + 13;
const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const between = (a: number, b: number) => a + rnd() * (b - a);
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const clock = () => Math.round(performance.now());

/** YouTube's player, standing in: `far` ms to it, and as long back. */
class Yt {
  static made: Yt | null = null;
  state = -1;
  far = between(5, 140);
  log: string[] = [];
  private t = 0;
  private told = -1;
  private muted = false;
  private touched = false;
  private pend: ReturnType<typeof setTimeout> | undefined;
  private since = 0;
  constructor(
    _el: unknown,
    private o: { events: { onReady(e: { target: Yt }): void; onStateChange(e: { data: number }): void } },
  ) {
    Yt.made = this;
    setTimeout(() => o.events.onReady({ target: this }), 10);
  }
  private note = (x: string) => this.log.push(`${clock()} video: ${x}`);
  private later = (f: () => void, more = 0) => void setTimeout(f, this.far + more);
  private set(st: number) {
    if (this.state === st) return;
    this.t = this.getCurrentTime();
    this.state = st;
    this.since = performance.now();
    this.note(`state ${st}`);
    this.later(() => {
      this.told = st;
      this.o.events.onStateChange({ data: st });
    });
  }
  play(finger: boolean) {
    if (finger) this.touched = true;
    if ((!this.muted && !this.touched && IOS) || this.state === 1 || this.state === 3) return;
    this.set(3);
    clearTimeout(this.pend);
    this.pend = setTimeout(() => this.set(1), between(20, 160));
  }
  stop() {
    clearTimeout(this.pend);
    if (this.state === 1 || this.state === 3 || this.state === 5) this.set(2);
  }
  /** the song's over (if it's on) */
  end() {
    if (this.state !== 1) return;
    clearTimeout(this.pend);
    this.set(0);
  }
  playVideo() {
    this.note("playVideo");
    this.later(() => this.play(false));
  }
  pauseVideo() {
    this.note("pauseVideo");
    this.later(() => this.stop());
  }
  seekTo(s: number) {
    this.later(() => {
      this.t = s;
      this.since = performance.now();
      if (this.state === 5) this.play(false);
    });
  }
  mute() {
    this.muted = true;
  }
  unMute() {
    if (!this.muted) return;
    this.muted = false;
    // (Safari: its sound on with no finger on it yet, and it's stopped)
    if (IOS && !this.touched) this.later(() => this.stop());
  }
  isMuted() {
    return this.muted;
  }
  setVolume() {}
  cueVideoById(_id: string, start = 0) {
    this.note("cue");
    clearTimeout(this.pend);
    this.later(() => {
      this.t = start;
      this.set(5);
    });
  }
  loadVideoById(id: string) {
    this.note("load");
    this.cueVideoById(id);
    this.later(() => this.play(false), 30);
  }
  getPlayerState() {
    return this.told;
  }
  getCurrentTime() {
    return this.t + (this.state === 1 ? (performance.now() - this.since) / 1000 : 0);
  }
  destroy() {
    clearTimeout(this.pend);
  }
}

const w = globalThis as unknown as Record<string, unknown>;
w.window = globalThis;
w.addEventListener = w.removeEventListener = () => {};
w.document = { createElement: () => ({ remove() {} }), head: { appendChild() {} }, visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
w.YT = { Player: Yt };
w.__tubeTapFirst = w.__tubeIos = IOS;

/** One big screen and its room, `net` ms apart. */
async function screen(k: number) {
  const net = between(15, 350);
  const video = (n: number) => `v${String(k).padStart(6, "0")}-${String(n).padStart(3, "0")}`;
  const log: string[] = [];
  const say = (x: string) => log.push(`${clock()} ${x}`);
  /** the room's 暂停 and its song; the same as the screen has heard of them */
  const s = { room: false, held: false, song: 0, on: 0, status: "" };
  /** 播放 or 暂停 gets to the room, and what the room makes of it to the screen */
  const tell = (on: boolean, who: string) =>
    void setTimeout(() => {
      if (s.room === !on) return;
      s.room = !on;
      say(`room: ${s.room ? "暂停" : "播放"} (${who})`);
      hear();
    }, net);
  /** the room as it is now gets to the screen, and to its player as TubePlayer.tsx passes it on */
  const hear = () => {
    const { room, song } = s;
    setTimeout(() => {
      if (s.held === room && s.on === song) return;
      s.held = room;
      s.on = song;
      say(`the screen hears ${room ? "暂停" : "播放"}, song ${song}`);
      if (room) tube.pause();
      else tube.play(video(song), Date.now(), performance.now());
    }, net);
  };
  const tube: Tube = new Tube({
    now: () => Date.now(),
    status: (x) => void (s.status = x),
    timed() {},
    playing() {},
    blocked() {},
    ended: (was) => {
      say(`ended: ${was}`);
      if (was !== video(s.on)) return;
      const song = s.on;
      setTimeout(() => {
        if (s.song !== song) return;
        s.song++;
        say(`room: song ${s.song}`);
        hear();
      }, net);
    },
    next: (was) => (was === video(s.on) && !s.held ? video(s.on + 1) : null),
    bad: () => void say("BAD"),
    hand: (on, of) => {
      say(`hand ${on}`);
      if (s.held === on && of === video(s.on)) tell(on, "screen");
    },
  });
  tube.attach({ appendChild() {} } as unknown as HTMLElement);
  tube.play(video(0), Date.now(), performance.now());
  await sleep(1);
  const yt = Yt.made!;
  /** a finger on the video, which the page sees a moment later; whether it plays now */
  const press = () => {
    const goes = yt.state === 1 || yt.state === 3;
    say(`FINGER ${goes ? "off" : "on"}`);
    if (goes) yt.stop();
    else yt.play(true);
    setTimeout(() => tube.touched(), between(2, 120));
    return !goes;
  };
  const story = () =>
    [...log, ...yt.log, ...tube.log.map((l) => l.join(" "))]
      .map((l) => ({ at: parseInt(l), l }))
      .sort((a, b) => a.at - b.at)
      .slice(-34)
      .map((x) => `   ${x.l}`)
      .join("\n");
  return { s, yt, tube, net, tell, press, say, story };
}

async function main() {
  let wrong = 0;
  const all: Awaited<ReturnType<typeof screen>>[] = [];
  for (let k = 0; k < N; k++) all.push(await screen(k));
  await sleep(3500);
  await Promise.all(
    all.map(async (x, k) => {
      const off = (on: boolean) => x.s.room === on || x.s.held !== x.s.room || (x.yt.state === 1) !== on;
      const bad = (what: string) => {
        if (++wrong <= 5) console.log(`#${k} (${Math.round(x.net)} ms from its room, ${Math.round(x.yt.far)} from its video): ${what}; the room's on ${x.s.room ? "暂停" : "播放"}, the video's ${x.yt.state}\n${x.story()}`);
      };
      await sleep(between(0, 400));
      if (x.yt.state !== 1) x.press();
      await sleep(2500);
      if (off(true)) return bad("one finger, and it doesn't play");
      let on = true;
      if (OWN) {
        for (let i = 0; i < 4; i++) {
          if (rnd() < 0.6) {
            if (rnd() < 0.5) {
              on = !on;
              x.say(`PHONE ${on ? "播放" : "暂停"}`);
              x.tell(on, "phone");
            } else on = x.press();
          }
          await sleep(1000 + 2 * x.net + 2 * x.yt.far + (rnd() < 0.5 ? between(100, 1500) : between(2000, 5000)));
          if (off(on)) return bad(`put ${on ? "on" : "off"}, and it isn't`);
          x.say(`THE IPAD ${on ? "stops" : "plays"} it by itself`);
          if (on) x.yt.stop();
          else x.yt.play(true);
          await sleep(between(6500, 8000));
          if (off(on)) return bad(`it was ${on ? "on" : "off"}, and didn't stay so`);
        }
      } else {
        const n = 1 + Math.floor(between(1, 6));
        for (let i = 0; i < n; i++) {
          if (PHONES && rnd() < 0.35) {
            const play = rnd() < 0.5;
            x.say(`PHONE ${play ? "播放" : "暂停"}`);
            x.tell(play, "phone");
          } else on = x.press();
          if (NEXT && rnd() < 0.4) {
            const over = x.yt.state === 1;
            await sleep(between(0, 300));
            if (over) x.say("THE SONG ENDS");
            x.yt.end();
          }
          await sleep(rnd() < 0.6 ? between(60, 500) : between(500, 1600));
        }
        await sleep(NEXT ? 9000 : 6000);
        if (NEXT) {
          // (stopped as it was coming on, a song may stand under its cover instead of on 暂停. A finger that puts a song on in
          // its last tenths of a second may still find the next one on 暂停: together, so 播放 does it)
          const plays = x.yt.state === 1;
          if (x.s.on !== x.s.song || x.s.held !== x.s.room || (plays ? x.s.room : !x.s.room && x.s.status !== "tap")) return bad("the room and the video part");
          return x.tube.dispose();
        }
        // (phones and fingers at once: whoever's last there, the room and the video agree)
        if (off(PHONES ? !x.s.room : on)) return bad(PHONES ? "the room and the video part" : `the last finger put it ${on ? "on" : "off"}`);
      }
      if (x.yt.log.filter((l) => l.endsWith(" load")).length > 1) bad("loaded again");
      x.tube.dispose();
    }),
  );
  console.log(`${N} screens${PHONES ? ", phones too" : ""}${OWN ? ", stopped and played by themselves too" : ""}${IOS ? "" : ", in a computer's browser"}${NEXT ? ", songs ending in between" : ""}: ${wrong || "none"} wrong`);
  process.exit(wrong ? 1 : 0);
}
void main();
