/**
 * 打碟 · DJ Booth: the stand-in DJ, until Lyria plays. It records its sections on this device
 * (render.ts), then streams them into the speaker in quarter-second chunks, the way a live stream
 * arrives, keeping about five seconds waiting; at the end of each section it picks the next by the
 * phase of the night (arrange.ts), and lays the last section's ring-out over the new one.
 *
 * Two decks (the beginner deck): deck A plays one style, deck B another (or nothing), the same
 * section of the night in each, frame for frame on the same bars, so the speaker's crossfader can
 * blend them at any moment. A deck that changes style changes on the next section (8 bars), once
 * that style's section is recorded; until then it plays on in the style it had.
 *
 * Tracks (tracks.ts): every TRACK_SECTIONS sections (about two minutes) the night moves on to a new
 * song, its own chords and its own turn on the melody, both decks together; a song asked for by
 * name (`playTrack`) comes in at the next section. The first track is the night as written.
 *
 * A song asked for by name also brings its clip (clip/clip.ts: Apple's 30 seconds of it): the deck
 * it was asked onto plays it from the drop's bar, over that deck's drums alone (each section's
 * drums are recorded apart for it, `BED`), and its own sound comes back as the clip ends.
 *
 * Lyria replaces this class (A2): the speaker, the clock and the screen stay the same.
 */
import { playing } from "../../../shared/dj/curve";
import { SET_PHASES, type DeckSide, type DjPhase, type SetPhase, type StyleId } from "../../../shared/dj/types";
import { clipScale, ClipDeck, type Clip } from "../clip/clip";
import type { Speaker } from "../speaker/speaker";
import { BY_PHASE, nextSection } from "./arrange";
import { renderSection, type Rendered } from "./render";
import { BPM, beatFrames, type Section } from "./sections";
import { BED, sectionById, sectionOf } from "./styles";
import { newTrack } from "./tracks";

const RATE = 48000;
const CHUNK = RATE / 4;
const AHEAD_S = 5;
/** a section that takes longer than this to record is given up on for now */
const RENDER_TIMEOUT_MS = 90_000;
/** recordings kept (about 3.5 MB each in 16 bits): what both decks play this stretch and the next song's start, and a few more */
const KEEP_MADE = 16;
/** a song lasts this many sections (8 bars each: about two minutes) */
export const TRACK_SECTIONS = 8;

/**
 * A recording as it's kept: in 16 bits, half the memory of the renderer's 32 (Steve plays the booth
 * from his iPhone, and a phone's page has the least to spare). Each sample is `k` times its value
 * over 32767: the loudest one is exact, the rest within a 32767th of it, as a CD's are.
 */
export type Kept = { id: string; frames: number; tail: number; l: Int16Array; r: Int16Array; k: number };

/** A recording in 16 bits (into `into`, a recording that went, when it's the same length). */
export function pack(rec: Rendered, into?: { l: Int16Array; r: Int16Array }): Kept {
  const n = rec.l.length;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(rec.l[i]);
    const b = Math.abs(rec.r[i]);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const k = peak > 0 ? peak : 1;
  const l = into && into.l.length === n ? into.l : new Int16Array(n);
  const r = into && into.r.length === n ? into.r : new Int16Array(n);
  const s = 32767 / k;
  for (let i = 0; i < n; i++) {
    l[i] = Math.round(rec.l[i] * s);
    r[i] = Math.round(rec.r[i] * s);
  }
  return { id: rec.id, frames: rec.frames, tail: rec.tail, l, r, k };
}

/** `n` frames of a kept recording from `from`, back to the player's 32 bits (silence past its end). */
function unpack(rec: Kept, from: number, n: number): [Float32Array, Float32Array] {
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  const m = Math.max(0, Math.min(n, rec.l.length - from));
  const k = rec.k;
  for (let i = 0; i < m; i++) {
    l[i] = (rec.l[from + i] * k) / 32767;
    r[i] = (rec.r[from + i] * k) / 32767;
  }
  return [l, r];
}

/** A section's ring-out, laid over the start of the next. */
type Carry = { l: Int16Array; r: Int16Array; k: number; at: number };
const carryOf = (rec: Kept): Carry => ({ l: rec.l.subarray(rec.frames), r: rec.r.subarray(rec.frames), k: rec.k, at: 0 });
/** a stretch of both decks; each deck's drums alone (`bedA`, `bedB`) once a clip first plays over it (null: not recorded in time) */
type Slot = { base: string; a: Kept; b: Kept | null; bedA?: Kept | null; bedB?: Kept | null };

export class FakeDj {
  readonly bpm = BPM;
  /** it plays two decks in step (Lyria plays one) */
  readonly decks = true;
  private made = new Map<string, Kept>();
  private making: Promise<void> | null = null;
  private wanted: string[] = [];
  /** every recording the plan wants, made or not (what to keep) */
  private need = new Set<string>();
  /** the song playing (tracks.ts; 0 is the night as written), the one after it, and how many of its sections have started */
  private track = 0;
  private nextN = newTrack();
  private parts = 0;
  private phase: DjPhase = "wait";
  private styleA: StyleId = "house";
  private styleB: StyleId | null = null;
  /** the styles each deck played last section (a new one waits until it's recorded) */
  private playedA: StyleId = "house";
  private playedB: StyleId | null = null;
  private speaker: Speaker | null = null;
  private cur: Slot | null = null;
  private off = 0;
  private prev: string | null = null;
  private carryA: Carry | null = null;
  private carryB: Carry | null = null;
  /** the frame (in the speaker's count) where this stream's first downbeat is */
  private origin = 0;
  /** counts the streams: a new one starts its bars over */
  epoch = 0;
  private streaming = false;
  private stopTick: (() => void) | null = null;
  private timer = 0;
  private dead = false;
  private sets = 0;
  private heldUntil = 0;
  /** where each of the last few sections starts in the stream (the speaker's frame count), and the styles its decks play */
  private marks: { frame: number; id: string; phase: DjPhase; a: StyleId; b: StyleId | null; track: number }[] = [];
  /** called once the first section is ready to play */
  onReady: (() => void) | null = null;

  /** sections recorded so far (the checks read it) */
  renders = 0;

  /** the sound of recordings that have gone, to keep the next ones in (WebKit is slow to give back
   *  what a recording took, and a night records one every half minute or so: reusing it keeps the
   *  page's memory flat) */
  private spare: { l: Int16Array; r: Int16Array }[] = [];
  /** the slot that just went out (its ring-out may still be playing over the next) */
  private last: Slot | null = null;
  /** each deck's clip of a song asked for by name, over its own sound when it plays */
  readonly clips: Record<DeckSide, ClipDeck> = { a: new ClipDeck(), b: new ClipDeck() };
  /** a drop on its way into each deck: the stream frame of its bar (a clip that arrives after the count started begins there) */
  private cues: Record<DeckSide, number | null> = { a: null, b: null };
  /** the ring-out of each deck's drums alone, from the slot before */
  private bedCarryA: Carry | null = null;
  private bedCarryB: Carry | null = null;

  /** `render` records a section (the tests hand in their own) */
  constructor(private render: (sec: Section, rate: number) => Promise<Rendered> = renderSection) {
    // local runs: the checks look inside
    if (typeof window !== "undefined" && import.meta.env?.DEV) (window as unknown as { __fakeDj: FakeDj }).__fakeDj = this;
  }

  /** Start recording the sections (no tap needed): the warm-up's first, so it can start soon. */
  prepare(phase: DjPhase = "warm") {
    this.dead = false;
    this.wish(playing(phase) ? phase : "warm");
  }

  get ready() {
    return this.made.size > 0;
  }

  /** The decks' styles (B: none). A deck takes a new one at its next section, once recorded. */
  setDecks(a: StyleId, b: StyleId | null) {
    if (a === this.styleA && b === this.styleB) return;
    this.styleA = a;
    this.styleB = b;
    this.wish(playing(this.phase) ? this.phase : "warm");
  }

  /** A song asked for by name: its track (tracks.ts `trackFor`) comes in at the next section, once recorded. */
  playTrack(n: number) {
    if (n === this.track || (n === this.nextN && this.parts >= TRACK_SECTIONS)) return;
    this.nextN = n;
    this.parts = TRACK_SECTIONS;
    this.wish(playing(this.phase) ? this.phase : "warm");
  }

  /**
   * The clip deck `side` has (a song asked for, up next on it or on the air there; null: none). A
   * drop already on its way into that deck: it starts on the drop's bar.
   */
  setClip(side: DeckSide, clip: Clip | null) {
    const c = this.clips[side];
    if (c.clip === clip) return;
    const sent = this.speaker?.sentFrames ?? 0;
    c.set(clip, sent);
    const at = this.cues[side];
    if (clip && this.streaming && at !== null && at > sent) c.start(at, this.bpm, sent);
    this.wish(playing(this.phase) ? this.phase : "warm");
  }

  /** A drop on its way into deck `side`, landing on the stream's beat `beat`: its clip starts there. */
  cueClip(side: DeckSide, beat: number) {
    const sp = this.speaker;
    if (!sp || !this.streaming) return;
    const at = this.origin + beat * beatFrames(RATE);
    this.cues[side] = at;
    this.clips[side].start(at, this.bpm, sp.sentFrames);
  }

  /** Deck `side` is on the air with a clip that hasn't started (the fader took it there, or it came late): on the next bar line. */
  startClip(side: DeckSide) {
    const sp = this.speaker;
    const c = this.clips[side];
    if (!sp || !this.streaming || !c.waiting) return;
    const bar = 4 * beatFrames(RATE);
    const n = Math.ceil((sp.sentFrames + 0.05 * RATE - this.origin) / bar);
    c.start(this.origin + n * bar, this.bpm, sp.sentFrames);
  }

  /** Plays into this speaker from now on (a new speaker starts a new stream). */
  attach(speaker: Speaker) {
    if (speaker !== this.speaker) this.restart();
    this.speaker = speaker;
    this.stopTick?.();
    // the player reports about 23 times a second: top the stream up then, and on a timer too
    this.stopTick = speaker.onTick(() => this.feed());
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.feed(), 200);
    this.feed();
  }

  setPhase(phase: DjPhase) {
    if (phase === this.phase) return;
    const was = this.phase;
    this.phase = phase;
    if (playing(phase)) this.wish(phase);
    const sp = this.speaker;
    if (!sp) return;
    if (!playing(phase) && playing(was)) {
      // the end of a set: a fade, then quiet; the next set starts from its first section
      sp.fadeOut(3);
      this.restart();
      const set = ++this.sets;
      window.setTimeout(() => {
        if (set === this.sets && !this.streaming && !this.dead) sp.flush();
      }, 3500);
    }
    this.feed();
  }

  /** Beats since this stream's first downbeat, at what the speakers are sounding now. */
  beat(): number {
    const sp = this.speaker;
    if (!sp || !this.streaming) return 0;
    return (sp.heardFrame() - this.origin) / beatFrames(RATE);
  }

  /** The frame (the speaker's count) where beat `b` of this stream falls, or null between streams. */
  beatFrame(b: number): number | null {
    if (!this.speaker || !this.streaming) return null;
    return this.origin + b * beatFrames(RATE);
  }

  /**
   * The section the speakers are sounding right now (null between sets): the screen times its
   * moments to the music, not to the tap that asked for them.
   */
  heardSection(): { id: string; phase: DjPhase; track: number } | null {
    const sp = this.speaker;
    if (!sp || !this.streaming) return null;
    const at = sp.heardFrame();
    for (let i = this.marks.length - 1; i >= 0; i--) if (this.marks[i].frame <= at) return this.marks[i];
    return null;
  }

  /** The styles the two decks are sounding now (what the speakers play, not what's waiting), or null between sets. */
  heardDecks(): { a: StyleId; b: StyleId | null } | null {
    const m = this.heardSection() as { a: StyleId; b: StyleId | null } | null;
    return m ? { a: m.a, b: m.b } : null;
  }

  /**
   * Stop feeding the speaker (Lyria plays instead); what has been recorded stays. Attaching again
   * starts a fresh stream.
   */
  detach() {
    this.stopTick?.();
    this.stopTick = null;
    window.clearInterval(this.timer);
    this.speaker = null;
    this.restart();
  }

  /** Stop sending for a while, as a dropped connection would (the speaker test page's button). */
  holdFor(ms: number) {
    this.heldUntil = performance.now() + ms;
  }

  /** Stop feeding and recording (the screen went away; `prepare` picks it up again). */
  stop() {
    this.dead = true;
    this.stopTick?.();
    this.stopTick = null;
    window.clearInterval(this.timer);
  }

  private restart() {
    this.streaming = false;
    this.cur = null;
    this.last = null;
    this.carryA = null;
    this.carryB = null;
    this.bedCarryA = null;
    this.bedCarryB = null;
    this.cues = { a: null, b: null };
    this.clips.a.reset();
    this.clips.b.reset();
    this.prev = null;
    this.marks = [];
    // a new stream starts its song from the top
    this.parts = 0;
  }

  /**
   * What to record, in order, deck A's style before deck B's: the section that plays next (a new
   * style or song is heard as soon as it can be), this stretch's sections in this song, the next
   * song's when this one is nearly over, and every other stretch's first in this song (so the host
   * can go anywhere; deck A's only, B catches up).
   */
  private wish(phase: DjPhase) {
    const ids: string[] = [];
    const add = (base: string | null | undefined, track: number, both = true) => {
      if (!base) return;
      ids.push(sectionOf(this.styleA, base, track));
      if (both && this.styleB) ids.push(sectionOf(this.styleB, base, track));
    };
    const here = (BY_PHASE[phase as SetPhase] ?? BY_PHASE.warm) as string[];
    // (the one after the section going out now: that one's decks were settled when it began)
    const next = this.streaming && playing(this.phase) ? nextSection(this.phase, this.cur?.base ?? this.prev) : null;
    const turning = this.parts >= TRACK_SECTIONS;
    // a clip on the beat waiting or playing on a deck: that deck's drums alone, this section's and the next's
    for (const side of ["a", "b"] as const) {
      const style = side === "a" ? this.styleA : this.styleB;
      if (!style || !this.clips[side].wantsBed(this.bpm)) continue;
      const now = side === "a" ? this.cur?.a : this.cur?.b;
      if (now) ids.push(now.id + BED);
      if (next) ids.push(sectionOf(style, next, turning ? this.nextN : this.track) + BED);
    }
    add(next, turning ? this.nextN : this.track);
    for (const base of here) add(base, this.track);
    if (this.parts >= TRACK_SECTIONS - 2) for (const base of here) add(base, this.nextN);
    for (const p of SET_PHASES) add(BY_PHASE[p][0], this.track, false);
    this.need = new Set(ids);
    this.wanted = [...this.need].filter((id) => !this.made.has(id));
    this.makeNext();
  }

  /**
   * At most KEEP_MADE recordings (about 7 MB each): the ones playing now stay, then what the plan
   * wants (`wish`); the rest go, oldest first.
   */
  private trim() {
    if (this.made.size <= KEEP_MADE) return;
    // (the slot playing and the one whose ring-out may still be over it stay)
    const inUse = new Set([this.cur?.a.id, this.cur?.b?.id, this.last?.a.id, this.last?.b?.id].filter((x): x is string => !!x).flatMap((x) => [x, x + BED]));
    const rank = (id: string) => (inUse.has(id) ? 0 : this.need.has(id) ? 1 : 4);
    // the least wanted first; Map keys are oldest first, and the sort keeps that within a rank
    const victims = [...this.made.keys()].sort((x, y) => rank(y) - rank(x));
    for (const id of victims) {
      if (this.made.size <= KEEP_MADE || rank(id) === 0) break;
      const gone = this.made.get(id);
      this.made.delete(id);
      if (gone && this.spare.length < 4) this.spare.push({ l: gone.l, r: gone.r });
    }
  }

  private makeNext(): void {
    // (a whole song plays over it: it goes on recording once it's wanted again, `feed`; what it comes back with is there)
    if (this.making || this.dead || (this.speaker?.atRest && this.made.size > 0)) return;
    const id = this.wanted.shift();
    if (!id) return;
    const sec = sectionById(id);
    if (this.made.has(id) || !sec) return this.makeNext();
    // a recording that never finishes must not hold up the rest (it is asked for again later)
    let timer = 0;
    const tooLong = new Promise<never>((_, no) => {
      timer = window.setTimeout(() => no(new Error("too long")), RENDER_TIMEOUT_MS);
    });
    this.making = Promise.race([this.render(sec, RATE), tooLong])
      .then((raw) => {
        this.renders += 1;
        this.made.set(id, pack(raw, this.spare.pop()));
        this.trim();
        if (this.made.size === 1) this.onReady?.();
      })
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(timer);
        this.making = null;
        // give the page a breath between sections
        window.setTimeout(() => this.makeNext(), 30);
        this.feed();
      });
  }

  /** A deck's section for this slot in song `track`: its style's if recorded, else the style it played last, else nothing. */
  private pick(base: string, want: StyleId | null, played: StyleId | null, track: number): { r: Kept; style: StyleId } | null {
    for (const st of [want, played]) {
      const r = st ? this.made.get(sectionOf(st, base, track)) : undefined;
      if (r && st) return { r, style: st };
    }
    return null;
  }

  private feed() {
    const sp = this.speaker;
    if (!sp || this.dead || !playing(this.phase) || sp.atRest || performance.now() < this.heldUntil) return;
    if (this.wanted.length && !this.making) this.makeNext();
    for (let guard = 0; guard < 40 && sp.buffered() < AHEAD_S; guard++) {
      if (!this.cur) {
        const base = nextSection(this.phase, this.prev);
        if (!base) return;
        // the next song once this one has had its sections (or one was asked for), if it's recorded;
        // until then this one plays on. Deck A must have something: its style, the one it had, or
        // the last section again
        let track = this.parts >= TRACK_SECTIONS ? this.nextN : this.track;
        let at = base;
        let a = this.pick(base, this.styleA, this.playedA, track);
        if (!a && track !== this.track) {
          track = this.track;
          a = this.pick(base, this.styleA, this.playedA, track);
        }
        if (!a && this.prev) {
          at = this.prev;
          a = this.pick(this.prev, this.styleA, this.playedA, track);
        }
        if (!a) return;
        // deck B plays the same section of the same song (the same chords) in its own style, or the
        // one it had; with neither recorded it has nothing this section, and the player plays deck
        // A alone, wherever the fader is (never silence)
        const b = this.styleB ? this.pick(at, this.styleB, this.playedB, track) : null;
        if (track !== this.track) {
          this.track = track;
          this.parts = 0;
          this.nextN = newTrack(track);
        }
        this.parts += 1;
        if (!this.streaming) {
          // a new stream: whatever is left of the last one goes, and this one's first downbeat is here
          this.streaming = true;
          this.epoch += 1;
          sp.flush();
          this.origin = sp.sentFrames;
          sp.restore();
        }
        this.playedA = a.style;
        if (b) this.playedB = b.style;
        this.cur = { base: at, a: a.r, b: b?.r ?? null };
        this.off = 0;
        this.marks = [...this.marks.slice(-5), { frame: sp.sentFrames, id: a.r.id, phase: sectionById(a.r.id)?.phase ?? this.phase, a: a.style, b: b?.style ?? null, track }];
        // plan the recordings again: the next section, and the next song's when it's near
        this.wish(this.phase);
      }
      this.push(sp, this.cur);
    }
  }

  /** The next chunk of the current section on both decks, each with its last section's ring-out laid over its start. */
  private push(sp: Speaker, cur: Slot) {
    const f0 = sp.sentFrames;
    const from = this.off;
    const n = Math.min(CHUNK, cur.a.frames - this.off);
    const [l, r] = this.slice(cur.a, n, this.carryA);
    let l2: Float32Array | undefined;
    let r2: Float32Array | undefined;
    // (B with nothing this section but its last one's ring-out: the player lets the tail fade
    // under deck A rather than cutting it)
    if (cur.b || this.carryB) [l2, r2] = this.slice(cur.b, n, this.carryB);
    let ownB = !!cur.b;
    // a song asked for: its clip over its deck, the deck's drums alone under it (once recorded;
    // their ring-out only matters while a clip plays over the slot after)
    // (as loud as the stretch it plays in, a touch over)
    const scale = clipScale(sectionById(cur.a.id)?.level ?? -15);
    if (this.clips.a.live(f0, n)) this.clips.a.mix(l, r, f0, this.bed("a", cur, from, n), scale);
    else this.bedCarryA = null;
    if (this.clips.b.live(f0, n)) {
      if (!l2 || !r2) {
        l2 = new Float32Array(n);
        r2 = new Float32Array(n);
      }
      this.clips.b.mix(l2, r2, f0, this.bed("b", cur, from, n), scale);
      ownB = true;
    } else this.bedCarryB = null;
    this.off += n;
    if (this.off >= cur.a.frames) {
      this.carryA = carryOf(cur.a);
      this.carryB = cur.b ? carryOf(cur.b) : null;
      this.bedCarryA = cur.bedA ? carryOf(cur.bedA) : null;
      this.bedCarryB = cur.bedB ? carryOf(cur.bedB) : null;
      this.prev = cur.base;
      this.last = cur;
      this.cur = null;
    }
    sp.push(l, r, l2, r2, ownB);
  }

  /**
   * Deck `side`'s drums alone for the `n` frames from `from` in this slot, with the last slot's
   * ring-out; settled the first time a clip plays over the slot (recorded by then, or not this slot:
   * the clip plays alone until the next).
   */
  private bed(side: DeckSide, cur: Slot, from: number, n: number): [Float32Array, Float32Array] | null {
    const key = side === "a" ? "bedA" : "bedB";
    if (cur[key] === undefined) {
      const whole = side === "a" ? cur.a : cur.b;
      cur[key] = whole ? (this.made.get(whole.id + BED) ?? null) : null;
    }
    const rec = cur[key] ?? null;
    const c = side === "a" ? this.bedCarryA : this.bedCarryB;
    if (!rec && !c) return null;
    const [l, r] = rec ? unpack(rec, from, n) : [new Float32Array(n), new Float32Array(n)];
    if (c) {
      const m = Math.min(n, c.l.length - c.at);
      for (let i = 0; i < m; i++) {
        l[i] += (c.l[c.at + i] * c.k) / 32767;
        r[i] += (c.r[c.at + i] * c.k) / 32767;
      }
      c.at += m;
      if (c.at >= c.l.length) {
        if (side === "a") this.bedCarryA = null;
        else this.bedCarryB = null;
      }
    }
    return [l, r];
  }

  private slice(rec: Kept | null, n: number, c: Carry | null): [Float32Array, Float32Array] {
    const [l, r] = rec ? unpack(rec, this.off, n) : [new Float32Array(n), new Float32Array(n)];
    if (c) {
      const m = Math.min(n, c.l.length - c.at);
      for (let i = 0; i < m; i++) {
        l[i] += (c.l[c.at + i] * c.k) / 32767;
        r[i] += (c.r[c.at + i] * c.k) / 32767;
      }
      c.at += m;
      if (c.at >= c.l.length) {
        if (c === this.carryA) this.carryA = null;
        else if (c === this.carryB) this.carryB = null;
      }
    }
    return [l, r];
  }
}
