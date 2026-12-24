import { useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { haptic } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import type { LiveCue } from "./cues";
import { ear, hearing, keepWay, readWay, type EarState, type ReadWay } from "./ear";
import { Follower } from "./follow";

/**
 * 朗读 without a tap a line (Steve on Dec 22: 不需要一个一个点下一句): where the reader's page is in the words,
 * and what moves it. Their finger (`hand`: the line at the top is the one they're on), their voice (`listen`), or
 * a pace they choose (`glide`). Moved every frame and painted by Reader.tsx straight onto the page; React hears of
 * it only when something a person can press has changed.
 *
 * By hand it can always be read: until the phone has opened its microphone, and when it never does.
 */
export type Pace = "slow" | "normal" | "fast";
const PACE: Record<Pace, number> = { slow: 0.72, normal: 0.94, fast: 1.25 };
const KEPT = "dm-read-pace";
const keptPace = (): Pace => {
  try {
    const p = localStorage.getItem(KEPT);
    return p === "slow" || p === "fast" ? p : "normal";
  } catch {
    return "normal";
  }
};
/** How characters sound (13 KB): only for a phone that is listening to Chinese. */
let sounds: ((c: string) => string[]) | null = null;
const soundsOf = (c: string) => sounds?.(c) ?? [];
const loadSounds = (zh: boolean) => {
  if (zh && !sounds) void import("../../data/dramaSounds").then((m) => (sounds = m.soundsOf), () => {});
};

/** After the last word, before the stars: long enough to look up. (By hand it waits for the button.) */
const AFTER_MS = { hand: Infinity, listen: 2200, glide: 4000 };
/** The last word or two are easily lost (a voice drops, the phone doesn't catch it): quiet for this long there, and it's over. */
const TAIL_MS = 2400;
/** Never a word in this long since the ear was opened: it won't be heard here, so they go on by hand. */
const MUTE_MS = 9000;

type Hooks = { onLine: (line: number) => void; onDone: () => void };

export class Along {
  readonly f: Follower;
  /** how many pieces are lit (with a fraction, on its way to the next) */
  shown = 0;
  mode: ReadWay;
  pace: Pace = keptPace();
  /** stopped by a tap on the button */
  held = false;
  /** the last word has been said: when that was (performance.now()), 0 before */
  overAt = 0;
  /** why it's by hand, when they had asked for listening */
  note: "refused" | "mute" | null = null;
  /** by hand: the line to bring to the top, for the page to scroll to (null: it's where they put it) */
  goTo: number | null = null;
  /** by hand: at the bottom of the page */
  atEnd = false;
  /** when a finger last moved the words: the page leaves them where they were put for a moment */
  handAt = -1e9;
  private cum: number[] = [0];
  private t = 0;
  private line = -1;
  private movedAt = 0;
  private rate = 0;
  private openedAt = 0;
  private anyWord = false;
  private quietAt = 0;
  private finished = false;
  private off: (() => void) | null = null;
  private subs = new Set<() => void>();

  constructor(
    lines: string[],
    readonly zh: boolean,
    from: number,
    private startsIn: number,
    private h: Hooks,
  ) {
    this.f = new Follower(lines, zh, soundsOf);
    for (const p of this.f.pieces) this.cum.push(this.cum[this.cum.length - 1] + p.ms);
    // (opened in the tap that started the reading: a page that comes back in the middle has no ear yet)
    this.mode = ear.state !== "off" && ear.state !== "refused" ? "listen" : readWay() === "glide" ? "glide" : "hand";
    if (ear.state === "refused") this.note = "refused";
    // (in the language it is read in: the table may have changed its mind)
    if (this.mode === "listen") {
      loadSounds(zh);
      ear.open(zh);
    }
    this.openedAt = performance.now();
    if (from > 0) this.toLine(from, false);
    else this.line = 0;
  }

  /** On the page: from now on the ear moves it. The way off again. */
  attach(): () => void {
    this.off?.();
    this.off = ear.watch({ state: (s) => this.heardOf(s), words: (text, fresh) => this.hear(text, fresh) });
    if (this.mode === "listen" && ear.state === "refused") this.heardOf("refused");
    return () => {
      this.off?.();
      this.off = null;
    };
  }

  subscribe(f: () => void) {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  }
  private tell() {
    this.subs.forEach((f) => f());
  }

  get ear(): EarState {
    return ear.state;
  }
  get speaking() {
    return ear.speaking;
  }
  get level() {
    return ear.level;
  }
  /** The microphone was asked for a while ago, and the phone hasn't said a thing. */
  get slow() {
    return this.mode === "listen" && ear.slow;
  }
  /** How fast the light goes over the words, when it goes by itself (undefined: they set the pace). */
  get speed(): number | undefined {
    return this.mode === "glide" ? PACE[this.pace] : undefined;
  }
  /** The reader's finger has the words: they asked for that, or their phone's ear isn't open yet. */
  get byHand() {
    return this.mode === "hand" || (this.mode === "listen" && ear.state === "asking");
  }

  /* ---------- what a person does ---------- */

  /** 停一下, 接着走; while it listens, the same button stops it listening for a moment. */
  hold() {
    this.held = !this.held;
    haptic(10);
    this.movedAt = performance.now();
    if (this.held) this.overAt = 0;
    this.tell();
  }
  setPace(p: Pace) {
    this.pace = p;
    try {
      localStorage.setItem(KEPT, p);
    } catch {
      /* not kept */
    }
    this.tell();
  }
  /** 自己滑, 听着走, 自动走: from a tap, so the phone may ask for its microphone. */
  choose(way: ReadWay) {
    keepWay(way);
    haptic(8);
    this.held = false;
    this.note = null;
    this.overAt = 0;
    this.goTo = null;
    if (way === "listen" && hearing()) {
      loadSounds(this.zh);
      this.mode = "listen";
      this.openedAt = performance.now();
      this.anyWord = false;
      ear.open(this.zh);
    } else {
      this.mode = way === "listen" ? "hand" : way;
      ear.close();
    }
    this.fromLine();
    this.tell();
  }
  /** By hand: the line that has come to the top is the one they're on. */
  row(line: number, end: boolean) {
    if (line !== this.line) {
      const k = Math.max(0, this.f.pieces.findIndex((p) => p.line >= line));
      this.f.jump(k);
      this.shown = k;
      this.sync();
      this.report();
    }
    if (end !== this.atEnd) {
      this.atEnd = end;
      this.tell();
    }
  }
  /** (from the start of the line they're on: a finger, a voice and a clock each stop in another part of it) */
  private fromLine() {
    const k = this.f.pieces.findIndex((p) => p.line >= this.line);
    if (this.byHand && k >= 0) {
      this.f.jump(k);
      this.shown = k;
      this.goTo = this.line;
    }
    this.atEnd = false;
    this.sync();
  }
  /** A tap on a word: from there. */
  tap(piece: number) {
    haptic(8);
    if (this.byHand) {
      this.goTo = this.f.pieces[piece]?.line ?? 0;
      return;
    }
    this.f.jump(piece);
    this.shown = piece;
    this.overAt = 0;
    this.handAt = -1e9;
    this.movedAt = performance.now();
    this.sync();
    this.report();
    this.tell();
  }
  toLine(line: number, tell = true) {
    const k = this.f.pieces.findIndex((p) => p.line >= line);
    const at = k < 0 ? this.f.pieces.length : k;
    this.f.jump(at);
    this.shown = at;
    this.line = line;
    if (this.byHand) this.goTo = line;
    this.sync();
    if (tell) this.tell();
  }
  finish() {
    if (this.finished) return;
    this.finished = true;
    ear.close();
    this.h.onDone();
  }

  /* ---------- the ear ---------- */

  private heardOf(s: EarState) {
    if (s === "refused" && this.mode === "listen") {
      this.mode = "hand";
      this.note = "refused";
    }
    if (s === "words" || s === "voice") {
      // (open at last: from the line they've got to by themselves)
      this.goTo = null;
      this.atEnd = false;
      this.openedAt = performance.now();
      this.sync();
    }
    this.tell();
  }

  private hear(text: string, fresh: boolean) {
    if (this.mode !== "listen" || this.held) return;
    this.anyWord = true;
    const was = this.f.at;
    if (!this.f.hear(text, fresh)) return;
    const now = performance.now();
    const by = this.f.at - was;
    // how fast they read, for the moment between one guess of the phone's and the next
    if (by > 0 && this.movedAt) {
      const r = by / Math.max(0.15, (now - this.movedAt) / 1000);
      this.rate = this.rate ? this.rate * 0.7 + Math.min(12, r) * 0.3 : Math.min(8, r);
    }
    this.movedAt = now;
  }

  /* ---------- every frame ---------- */

  /** The clock of the pace, set to where the light is. */
  private sync() {
    const k = Math.min(this.f.pieces.length, Math.floor(this.shown));
    this.t = this.cum[k];
  }
  private go(ms: number) {
    this.t = Math.min(this.cum[this.cum.length - 1], this.t + ms * PACE[this.pace]);
    let k = Math.floor(this.shown);
    while (k < this.f.pieces.length && this.cum[k + 1] <= this.t) k++;
    const ms1 = this.cum[k + 1] - this.cum[k];
    this.shown = k + (ms1 > 0 && k < this.f.pieces.length ? Math.max(0, Math.min(0.999, (this.t - this.cum[k]) / ms1)) : 0);
    this.f.glide(k);
  }
  /** A pause in the voice is a pause in the words: to the nearest mark, if there is one just here. */
  private settle() {
    const p = this.f.pieces;
    const at = Math.round(this.shown);
    for (const d of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const k = at + d;
      if (k > 0 && k <= p.length && /[，。！？；：…,.!?;:]\s*$/.test(p[k - 1]?.s ?? "")) {
        this.shown = k;
        this.f.glide(k);
        this.sync();
        return;
      }
    }
  }

  frame(dt: number) {
    if (this.finished) return;
    const now = performance.now();
    this.startsIn -= dt;
    // (Reader.tsx says which line has come to the top)
    if (this.byHand) return;
    const n = this.f.pieces.length;
    if (this.mode === "listen") {
      if (ear.state === "words") {
        if (!this.anyWord && !this.held && now - this.openedAt > MUTE_MS) {
          this.mode = "hand";
          this.note = "mute";
          ear.close();
          this.fromLine();
          this.tell();
          return;
        } else {
          // a touch ahead of what's been heard, which is always a moment late; never past the end of the line
          const p = this.f.pieces;
          const ahead = now - this.movedAt < 800 && ear.speaking ? Math.min(2.5, this.rate * 0.4) : 0;
          let end = this.f.at;
          while (end < n && p[end].line === p[Math.max(0, this.f.at - 1)].line) end++;
          const target = Math.min(n, Math.max(this.f.at, Math.min(end, this.f.at + ahead)));
          if (!this.held && !this.f.done && this.f.left <= (this.zh ? 4 : 2) && this.anyWord && now - this.movedAt > TAIL_MS && !ear.speaking) this.f.glide(n);
          const gap = target - this.shown;
          if (gap > 0) this.shown = Math.min(target, this.shown + (Math.max(this.zh ? 8 : 4, gap * 5) * dt) / 1000);
          else if (this.f.at < this.shown - 3) this.shown = this.f.at;
        }
      } else if (ear.state === "voice" && !this.held) {
        if (ear.speaking) {
          this.quietAt = 0;
          this.go(dt);
        } else if (!this.quietAt) this.quietAt = now;
        else if (this.quietAt > 0 && now - this.quietAt > 260) {
          this.quietAt = -1;
          this.settle();
        }
      }
    } else if (!this.held && this.startsIn <= 0) this.go(dt);

    const done = this.mode === "listen" && ear.state === "words" ? this.f.done && this.shown >= n - 0.5 : this.shown >= n;
    if (done && !this.overAt) {
      this.overAt = now;
      this.tell();
    } else if (!done && this.overAt) {
      this.overAt = 0;
      this.tell();
    }
    if (this.overAt && now - this.overAt > AFTER_MS[this.mode]) return this.finish();
    this.report();
  }

  /** The line they're on, for the other screens. */
  private report() {
    const n = this.f.pieces.length;
    const line = this.f.pieces[Math.min(n - 1, Math.floor(this.shown))]?.line ?? 0;
    if (line === this.line) return;
    this.line = line;
    this.h.onLine(line);
  }
}

/** How much of the wait after the last word has gone, 0 to 1. */
export const overBy = (a: Along) => (a.overAt ? Math.min(1, (performance.now() - a.overAt) / AFTER_MS[a.mode]) : 0);

/** The table hasn't answered in this long: say it again. */
const RESEND_MS = 1500;

/**
 * The reading on this phone, or nothing when this phone isn't the reader's. `onLine`: tell the table which line
 * they're on (`at`: the one it has); `onDone`: the reading is over.
 */
export function useAlong(v: DramaView, c: LiveCue | null, mine: boolean, zh: boolean, now: () => number, onLine: (line: number) => void, onDone: () => void): Along | null {
  const on = mine && v.phase === "act" && v.mode === "read" && !!c && !c.free && !!v.read?.lines.length;
  const key = on ? `${v.round}|${v.read!.id}|${zh}` : "";
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const kept = useRef<{ key: string; a: Along | null }>({ key: "", a: null });
  // what the reader is on, what the table has, and what it has been told and not yet answered
  const line = useRef({ want: 0, told: -1, when: 0 });
  const hooks = useRef<Hooks>({ onLine, onDone });
  hooks.current = { onLine, onDone };
  const at = c?.i ?? 0;
  if (kept.current.key !== key) {
    line.current = { want: at, told: -1, when: 0 };
    kept.current = { key, a: on ? new Along(v.read!.lines.map((l) => (zh ? l.zh : l.en)), zh, at, c!.starts - now(), { onLine: (n) => void (line.current.want = n), onDone: () => hooks.current.onDone() }) : null };
  }
  const a = kept.current.a;
  const has = useRef(at);
  if (a && has.current !== at) {
    // somebody else moved it (the host, for a reader who can't): the reader's page goes there too
    if (at !== line.current.told && at !== line.current.want) {
      a.toLine(at, false);
      line.current.want = at;
    }
    line.current.told = -1;
  }
  has.current = at;
  useEffect(() => {
    if (!a) return;
    const off = [a.attach(), a.subscribe(redraw)];
    let id = 0;
    let last = performance.now();
    const step = (t: number) => {
      const dt = Math.max(0, Math.min(120, t - last));
      last = t;
      a.frame(dt);
      const l = line.current;
      if (l.want !== has.current && (l.told < 0 || t - l.when > RESEND_MS)) {
        l.told = l.want;
        l.when = t;
        hooks.current.onLine(l.want);
      }
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(id);
      off.forEach((f) => f());
    };
  }, [a]);
  // the reading's over, or the page is gone: nothing listens any more
  useEffect(() => {
    if (!on) return;
    return () => ear.close();
  }, [on]);
  return a;
}

/** Whether this phone is listening (or asking to): then it plays nothing itself. */
export const useEarOpen = () => useSyncExternalStore(watchEar, () => ear.state !== "off" && ear.state !== "refused");
const watchEar = (f: () => void) => ear.watch({ state: f });

/** 「准备好了，开始读！」: from inside that tap, the ear is opened if they want it. */
export function openEar(zh: boolean) {
  if (!hearing() || readWay() !== "listen") return;
  loadSounds(zh);
  ear.open(zh);
}
