/**
 * 趁热打铁, the evening as this device shows it: where the eye is, the fires, the sparks, the words in the air, what is heard
 * and felt when something happens, and the hands of the people holding it. The rules are in sim.ts, who runs the table in
 * play.ts (one phone by itself, or one of many: net.ts), the painting in stage.ts. The page around the picture (React) reads
 * `hud` and is told when it changes; it never touches the table.
 */
import type { Lang } from "../../i18n";
import { haptic } from "../../lib/sfx";
import { screenTurn, upOf } from "../sensors";
import { newMind, think, type Mind } from "./bots";
import { caller } from "./call";
import type { Shown } from "./net";
import { Pace } from "./pace";
import type { Play } from "./play";
import { BIG } from "./say";
import {
  BEAST,
  COOP,
  DUEL,
  EATEN,
  FIVE,
  hand,
  ICE,
  L,
  LAMP,
  METAL,
  MILL,
  NIAN,
  pace,
  REST,
  SLAIN,
  SQUARE,
  STEP,
  STONE,
  TICK,
  TIME,
  TURN,
  type Happened,
  type Table,
} from "./sim";
import { forge, type Forge } from "./sound";
import { sparks } from "./sparks";
import { fit, pick, shown, stage, turned, type Beast, type Cam, type Stage, type Word } from "./stage";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};
/** How well the house plays: 学徒, 师傅, 宗师; and against one person alone at the millstone, which is all pushing. */
/**
 * How good the apprentice, the smith and the master are. Somebody new, who only points at what comes and holds, beats the
 * apprentice six times in ten and the smith once; somebody who leads and lets go in time beats the smith and has a match
 * with the master (made-up players, 2026-12-31: the apprentice used to win three in four, and was the easiest there is).
 */
const SKILL = [0.08, 0.3, 0.95];
const SKILL_DUEL = [-0.1, 0.1, 0.85];
const SKILL_LAMP = [0.08, 0.6, 0.95];
const SKILL_MILL = [-0.06, 0.08, 0.5];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

/** attract: the house plays by itself behind the menu; ready: the count; play; over: the last goal and the words after it; done: time for the result. */
export type Phase = "attract" | "ready" | "play" | "over" | "done";
export type Tip = "hold" | "tilt" | "mouse" | "scoop" | "white" | "side" | "mine" | "back";
/** What the page around the picture shows. A new object whenever something in it changes. */
export type Hud = {
  phase: Phase;
  mode: number;
  n: number;
  /** goals, or lanterns; how many win; seconds left (null: no clock) */
  score: [number, number];
  win: number;
  clock: number | null;
  /** the Nian's strength, 0 to 100, and our flames; which of the five stones are home */
  hp: number;
  lives: number;
  five: boolean[];
  /** the beads in my spout, the next one first, a letter each: white, hot, warm, cold */
  load: string;
  /** what the smith is saying, a word of advice, and where my own spout is (in % of the picture) while that needs saying */
  line: string;
  tip: Tip | "";
  mine: { x: number; y: number } | null;
};
/** What this device lets be heard: what its own people do, what the others and the table do, and the smith, the drums and the crowd. */
export type Ears = { own: number; table: number; hall: number };
export type SceneOptions = {
  lang: () => Lang;
  calm: () => boolean;
  ears: () => Ears;
  onHud: () => void;
  /** how far down the page's own bar reaches (px) */ roof: () => number;
  /** the picture is lost and the phone won't give it back, or never could draw it */ onBlind: () => void;
};
export type Match = {
  play: Play;
  /** the people holding this device: their places at the table; none: it only watches */
  here: number[];
  /** two people, one phone, laid flat between them */
  duo?: boolean;
  view?: "side";
  who: number;
  /** the smith explains the way of playing first */
  explain?: boolean;
};

type Party = { q: number; by: number; x: number; end: number; hits: number; last: boolean };
type Said = Omit<Word, "x" | "w" | "fade"> & { wide: number; tall: number; stay: number; key: string };

const HAND_LIMIT = TURN;
/** A menu or a result that has stood there this long (s) gets thirty pictures a second: nobody looks that closely any more, and the phone stays cool. */
const IDLE = 12;
const WAIT_MANY = 2.3;
const WAIT_FEW = 1.7;

export class Scene {
  hud: Hud = { phase: "attract", mode: 0, n: 1, score: [0, 0], win: 3, clock: null, hp: 100, lives: 3, five: [], load: "", line: "", tip: "", mine: null };
  readonly pace = new Pace(() => this.resize());

  private readonly canvas: HTMLCanvasElement;
  private readonly o: SceneOptions;
  private art: Stage | null = null;
  private readonly snd: Forge = forge();
  private readonly fx = sparks(9000);
  private readonly smith;
  private play!: Play;
  private g!: Table;
  private phase: Phase = "attract";
  private here: number[] = [];
  private me = -1;
  private duo = false;
  private side = false;
  private forced = false;
  private who = 0;
  private minds: Mind[] = [];
  private thought: number[] = [];

  /* the hands on this device */
  private want = [0, 0];
  private readonly fingers = new Map<number, number>();
  private readonly keys = new Set<string>();
  private lean = 0;
  private rest: number | null = null;
  private tilting = false;
  /** the table stands still until a hand is back on it: see `hold` */
  private held = false;
  private looked = 0;

  /* the eye */
  private asp = 0.5;
  private roof = 0;
  private cams: { solo: Cam; duo: Cam; side: Cam };
  private cam: Cam;
  private fly = 1;

  /* what is going on, for the eyes and the ears */
  private time = 0;
  private dt = 1 / 60;
  private goal: Party | null = null;
  private goal2: Party | null = null;
  private env = 0;
  private by = 0;
  private lastBy = -1;
  private words: Said[] = [];
  private roar = [1, 1];
  private dim = 1;
  private shake = 0;
  private linger = 0;
  private muzzle: number[] = [];
  private guide: number[] = [];
  private readonly lampFx = new Float32Array(40);
  private beast: Beast = { hurt: 0, jaw: 0, look: 0, gone: 0, rage: 0 };
  private stepIn = 0;
  private over = 0;
  private count = 9;
  private tock = 0;
  private tension = 0;
  private explain = false;
  private readonly seen = new Set<Tip>();
  private tipFor = 0;
  private lineFor = 0;
  private sinceStart = 0;
  /** the tick the score was last looked at */
  private plated = 0;

  /* the loop */
  private running = false;
  private next = 0;
  private last = 0;
  private lost = 0;
  private idle = 0;
  private readonly undo: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, o: SceneOptions) {
    this.canvas = canvas;
    this.o = o;
    this.cams = { solo: fit(0.5, "solo"), duo: fit(0.5, "duo"), side: fit(0.5, "side") };
    this.cam = this.cams.solo;
    this.smith = caller({
      lang: o.lang,
      play: (id) => (this.phase === "attract" || !o.ears().hall ? 0 : this.snd.voice(o.lang(), id)),
      show: (text) => {
        if (this.phase === "attract") return;
        this.lineFor = 1.7;
        this.set({ line: text });
      },
    });
    this.wire();
  }

  /** Whether this phone can draw it. Call once before anything else. */
  open(): boolean {
    try {
      this.art = stage(this.canvas);
    } catch (e) {
      this.o.onBlind();
      throw e;
    }
    if (!this.art) this.o.onBlind();
    return !!this.art;
  }

  /* ---------------- a table ---------------- */

  /** The house plays by itself, for whoever is choosing. */
  attract(play: Play) {
    this.lay({ play, here: [], who: 1 });
    this.phase = "attract";
    this.idle = 0;
    this.words = [];
    this.fx.clear();
    this.smith.stop();
    this.snd.hush();
    this.snd.calm();
    this.set({ phase: "attract", line: "", tip: "", mine: null, load: "" });
  }

  begin(m: Match) {
    this.lay(m);
    this.phase = "ready";
    this.words = [];
    this.fx.clear();
    this.explain = !!m.explain;
    Object.assign(this, { count: 9, over: 0, linger: 0, by: 0, lastBy: -1, tension: 0, sinceStart: 0, tock: 0 });
    this.seen.clear();
    this.smith.fresh();
    this.snd.hush();
    const { mode, n } = this.g;
    this.hit("small", 1, { vol: 0.4, wet: 0.3 });
    const alone = n === 1 && !this.duo && this.me >= 0;
    this.smith.say(
      this.explain
        ? ["inDuel", "inMill", "inLamp", "inNian", "inFive"][mode]
        : n === 8
          ? "big"
          : alone && !COOP[mode]
            ? ["op0", "op1", "op2"][this.who]
            : "ready",
      { prio: 3 },
    );
    this.set({ phase: "ready", line: "", tip: "", mine: null, load: "" });
    this.score();
    // cast the words now, not in the middle of the first goal
    const big = BIG[this.o.lang()];
    const later = [
      big.start,
      big.yes,
      big.ouch,
      big.win,
      big.lose,
      big.gold,
      big.jade,
      ...(mode === NIAN ? [big.slain] : mode === FIVE ? [big.ring, big.five] : []),
    ];
    later.forEach((w, i) => window.setTimeout(() => this.running && this.art?.wordSize(w, this.face(), this.gap()), 300 + i * 160));
  }

  private lay(m: Match) {
    this.play = m.play;
    this.g = m.play.r.g;
    const { g } = this;
    this.here = m.here;
    this.me = m.here[0] ?? -1;
    this.duo = !!m.duo;
    this.forced = m.view === "side";
    this.who = m.who;
    this.minds = g.men.map((_, i) => newMind(((g.a >>> 0) % 9973) + i * 17 + 3));
    this.thought = g.men.map(() => -1);
    this.want = [0, 0];
    this.held = false;
    this.fingers.clear();
    this.muzzle = g.men.map(() => 0);
    this.lampFx.fill(0);
    this.beast = { hurt: 0, jaw: 0, look: 0, gone: 0, rage: 0 };
    this.goal = this.goal2 = null;
    this.env = 0;
    this.dim = 1;
    this.aspect();
  }

  /** The people here changed places without a new table (a phone that takes over the house's spout, or comes back to its own). */
  sit(here: number[]) {
    this.here = here;
    this.me = here[0] ?? -1;
  }

  private mySide() {
    return this.me >= 0 ? this.g.men[this.me].s : 0;
  }
  /** Both ends are ours: two people on this phone, or a screen that only watches. */
  private both() {
    return this.duo || this.me < 0;
  }

  /** What the i-th person at the table is doing just now, if this device plays for them: someone here, or the house. */
  private readonly hand = (i: number): number => {
    const { g } = this;
    const live = this.phase === "play" || this.phase === "ready";
    if (this.phase === "over" || this.phase === "done") return REST;
    const j = this.here.indexOf(i);
    if (j >= 0) {
      if (!live) return REST;
      return hand(this.want[j], this.pressed(j) && this.phase === "play");
    }
    const mind = this.minds[i];
    if (this.thought[i] !== g.k) {
      const dt = this.thought[i] < 0 ? TICK : clamp(g.k - this.thought[i], 1, 12) * TICK;
      this.thought[i] = g.k;
      const skill = this.phase === "attract" ? 0.5 : (g.mode === DUEL ? SKILL_DUEL : g.mode === LAMP ? SKILL_LAMP : g.n === 1 && g.mode === MILL ? SKILL_MILL : SKILL)[this.who];
      think(g, i, mind, skill, dt);
    }
    return hand(mind.want, mind.fire);
  };

  /* ---------------- the hands here ---------------- */

  /**
   * The rules, the menu or another app lie over a match that only this phone plays: it stands still, and goes on when a
   * finger is back on it. (Somebody who looked something up used to find that the house had scored meanwhile.)
   */
  private hold() {
    if (this.held || !this.play?.own || !this.here.length || (this.phase !== "play" && this.phase !== "ready")) return;
    this.held = true;
    this.letGo();
    this.snd.calm();
    this.tipFor = 0;
    this.set({ tip: "back" });
  }
  private goOn() {
    if (!this.held) return;
    this.held = false;
    this.tip("");
  }

  /** The j-th person on this device holds the trigger. */
  private pressed(j: number) {
    return [...this.fingers.values()].includes(j) || (j === 0 && !this.duo && (this.keys.has(" ") || this.keys.has("ArrowUp")));
  }

  private wire() {
    const { canvas } = this;
    const on = <T extends EventTarget>(to: T, name: string, fn: (e: never) => void, passive = true) => {
      to.addEventListener(name, fn as EventListener, { passive });
      this.undo.push(() => to.removeEventListener(name, fn as EventListener));
    };
    const spot = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2];
    };
    const aim = (j: number, [x, y]: [number, number]) => {
      const M = this.g?.men[this.here[j]];
      if (!M) return;
      // (as the table stands when nothing moves the eye: while it looked up after a goal, or shook, the same finger meant another aim)
      const [px, pz] = pick(this.base(), this.asp, x, y);
      const d = Math.max(L + 0.75 - pz * (M.s ? -1 : 1), 2.4);
      this.want[j] = clamp(Math.atan2(px - M.x, d), -HAND_LIMIT, HAND_LIMIT);
    };
    const playing = () => (this.phase === "play" || this.phase === "ready") && this.me >= 0;
    on(
      canvas,
      "pointerdown",
      (e: PointerEvent) => {
        if (!playing()) return;
        e.preventDefault();
        this.goOn();
        if (this.phase === "ready" && this.explain && this.g.lead - this.g.t > 0.5 && this.play.skip?.()) {
          // (heard it: straight to it)
          this.explain = false;
          this.smith.stop();
          this.snd.hush();
        }
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          /* the finger has gone already */
        }
        const at = spot(e);
        const j = this.duo && at[1] > 0 ? 1 : 0;
        this.fingers.set(e.pointerId, j);
        if (!this.tilting || this.duo) aim(j, at);
      },
      false,
    );
    on(canvas, "pointermove", (e: PointerEvent) => {
      if (!playing()) return;
      const j = this.fingers.get(e.pointerId) ?? (e.pointerType === "mouse" && !this.duo ? 0 : -1);
      if (j >= 0 && (!this.tilting || this.duo)) aim(j, spot(e));
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) on(canvas, name, (e: PointerEvent) => this.fingers.delete(e.pointerId));
    on(canvas, "contextmenu", (e: Event) => e.preventDefault(), false);
    on(
      window,
      "keydown",
      (e: KeyboardEvent) => {
        if (!playing() || (e.target as HTMLElement | null)?.closest?.("button, input, [role=dialog]")) return;
        if (![" ", "ArrowLeft", "ArrowRight", "ArrowUp", "a", "d"].includes(e.key)) return;
        e.preventDefault();
        this.goOn();
        this.keys.add(e.key);
      },
      false,
    );
    on(window, "keyup", (e: KeyboardEvent) => this.keys.delete(e.key));
    on(window, "blur", () => this.letGo());
    on(document, "visibilitychange", () => {
      this.letGo();
      if (document.visibilityState === "hidden") this.hold();
      if (document.visibilityState === "visible" && this.running) this.start();
      else cancelAnimationFrame(this.next);
    });
    on(
      canvas,
      "webglcontextlost",
      (e: Event) => {
        e.preventDefault();
        this.art = null;
        // (an iPhone back from another app gives it back within a moment; if not, say so)
        this.lost = window.setTimeout(() => this.o.onBlind(), 6000);
      },
      false,
    );
    on(canvas, "webglcontextrestored", () => {
      window.clearTimeout(this.lost);
      if (this.open()) this.resize();
    });
    const seen = new ResizeObserver(() => this.resize());
    seen.observe(canvas);
    this.undo.push(() => seen.disconnect());
  }
  private letGo() {
    this.keys.clear();
    this.fingers.clear();
  }

  /** Aim by tilting the phone (the phone has said yes: sensors.ts). Straight ahead is how it is held now. */
  tilt(on: boolean) {
    if (on === this.tilting) return;
    this.tilting = on;
    this.rest = null;
    this.lean = 0;
    if (on) window.addEventListener("deviceorientation", this.onTilt);
    else window.removeEventListener("deviceorientation", this.onTilt);
  }
  private readonly onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null && e.gamma === null) return;
    const [ux, uy] = upOf(e.beta ?? 0, e.gamma ?? 0);
    const turn = (screenTurn() * Math.PI) / 180;
    const lean = -(ux * Math.cos(turn) + uy * Math.sin(turn)); // how far the right edge hangs down
    this.rest ??= Math.abs(lean) < 0.35 ? lean : 0;
    this.lean += (clamp((lean - this.rest) * 2.3, -HAND_LIMIT, HAND_LIMIT) - this.lean) * 0.45;
  };

  /* ---------------- what is said ---------------- */

  private set(part: Partial<Hud>) {
    const now = this.hud;
    if ((Object.keys(part) as (keyof Hud)[]).every((k) => now[k] === part[k])) return;
    this.hud = { ...now, ...part };
    this.o.onHud();
  }
  private tip(k: Tip | "") {
    this.tipFor = k ? 3.4 : 0;
    this.set({ tip: k });
  }
  /** Said once a match, when it is wanted. */
  private coach(k: Tip) {
    if (this.seen.has(k) || (this.phase !== "play" && this.phase !== "ready") || this.me < 0) return;
    this.seen.add(k);
    this.tip(k);
  }
  /** What stands at the top: goals, lanterns and the clock, the Nian's strength, the five stones. */
  private score() {
    const { g } = this;
    this.plated = g.k;
    const m = g.mode;
    const s: [number, number] = m === LAMP ? [g.count[0], g.count[1]] : [g.score[0], g.score[1]];
    const five = m === FIVE ? g.pucks.map((p) => !!p.lock) : [];
    this.set({
      mode: m,
      n: g.n,
      score: s[0] === this.hud.score[0] && s[1] === this.hud.score[1] ? this.hud.score : s,
      win: m === MILL ? 2 : g.size.win,
      clock: m === LAMP || m === FIVE ? Math.ceil(Math.max(0, g.left)) : null,
      hp: m === NIAN ? Math.round((g.hp / Math.max(1, g.full)) * 100) : 100,
      lives: g.lives,
      five: five.join() === this.hud.five.join() ? this.hud.five : five,
    });
  }
  /** My beads, the next one first, by how hot they are. */
  private beads() {
    if (this.me < 0 || this.duo) return;
    const M = this.g.men[this.me];
    let s = "";
    for (let i = M.load.length - 1; i >= 0; i--) {
      const { T } = this.g.beads[M.load[i]];
      s += T > 0.75 ? "w" : T > 0.4 ? "h" : T > 0.12 ? "m" : "c";
    }
    this.set({ load: s });
  }

  private readonly face = () => (this.o.lang() === "zh" ? '%px "Strike Brush"' : '800 %px "Unbounded Variable", "Unbounded"');
  private readonly gap = () => (this.o.lang() === "zh" ? 1 : 0.98);
  /** Put words in the air. `wide`: how much of the screen they may take, `y`: where their middle sits (-1 to 1), `stay`: seconds (-1: for good). */
  private write(lines: string[], { wide = 0.7, tall = 0.42, y = 0.3, side = 0, stay = 1.6, span = 0.5, hold = 0.55, key = "", turn = false } = {}) {
    if (key) this.words = this.words.filter((w) => w.key !== key);
    // (two goals on top of one another, or the last one and how it ended: what still hangs there makes room)
    for (const w of this.words) if (w.stay >= 0) w.stay = Math.min(w.stay, w.age);
    this.words.push({ lines, font: this.face(), gap: this.gap(), wide, tall, y, side, stay, span, hold, age: 0, key, turn });
  }
  private placed(): Word[] {
    const { art, asp } = this;
    if (!art) return [];
    return this.words.map((w) => {
      const high = art.wordSize(w.lines, w.font, w.gap);
      const fade = w.stay < 0 ? 1 : w.age < w.stay + 0.35 ? ease((w.stay - w.age) / 0.35 + 1) : 0;
      return { ...w, x: 0, w: Math.min(w.wide, w.tall / (high * asp)), fade };
    });
  }
  /** The game's name over the menu, cast in metal (null: take it away). */
  title(lines: string[] | null, where: { wide: number; tall: number; y: number } = { wide: 0.7, tall: 0.4, y: 0.5 }) {
    this.words = this.words.filter((w) => w.key !== "title");
    if (lines) this.write(lines, { ...where, stay: -1, span: 1.5, hold: 0.62, key: "title" });
  }

  /* ---------------- what happens ---------------- */

  private buzz(p: number | number[]) {
    if (this.phase === "play" && this.me >= 0) haptic(p);
  }
  /** A sound, `whose` ears it is for: 1 the people here, 0 the table. */
  private hit(name: Parameters<Forge["hit"]>[0], whose: 0 | 1, how: Parameters<Forge["hit"]>[1] = {}) {
    if (this.phase === "attract") return;
    const e = this.o.ears();
    const vol = (how.vol ?? 1) * (whose ? e.own : e.table);
    if (vol > 0.004) this.snd.hit(name, { ...how, vol });
  }
  private crowd(id: Parameters<Forge["crowd"]>[1], vol: number, at = 0) {
    if (this.phase !== "attract") this.snd.crowd(this.o.lang(), id, vol * this.o.ears().hall, at);
  }

  /** What is seen and heard at once, whoever did it. */
  private react(e: Happened) {
    const { g, fx } = this;
    const x = e.x ?? 0;
    const z = e.z ?? 0;
    const s = e.s ?? 0;
    const f = e.f ?? 0;
    const T = e.T ?? 0;
    const mine = e.m !== undefined && e.m === this.me;
    const near = mine || this.duo;
    const own = near ? 1 : 0;
    const few = 1 / Math.sqrt(g.n);
    const pan = e.x === undefined ? 0 : this.side ? (-z / 11) * 0.8 : (x / 6) * 0.8 * (this.mySide() ? -1 : 1);
    if (e.k === "shot") {
      const hot = e.hot ?? 0;
      const soft = (e.late ?? 0) > 7 ? 0.5 : 1;
      fx.muzzle(x, z, e.dx ?? 0, e.dz ?? 0, hot, s);
      this.hit("shot", own, { vol: soft * (near ? 0.24 : 0.13 * few) * (0.7 + 0.6 * hot), rate: 0.86 + 0.36 * hot + Math.random() * 0.08, pan, wet: 0.08 });
      if (near) {
        this.shake = Math.max(this.shake, 0.07 + 0.05 * hot);
        this.buzz(5);
      }
    } else if (e.k === "puck") {
      const hard = e.hard ?? 0;
      const nx = e.nx ?? 0;
      const nz = e.nz ?? 0;
      if (e.kind === ICE) {
        this.hit("bead", own, { vol: (0.1 + 0.3 * hard) * few, rate: 0.5, pan, wet: 0.2 });
        fx.ice(x, z, 2);
        return;
      }
      if (e.kind === BEAST) {
        this.hit("thud", own, { vol: (0.1 + 0.35 * hard) * few, rate: 1.5, pan, wet: 0.1 });
        fx.knock(x, 0.5, z, nx, nz, 2 + Math.round(6 * hard), 3 + f * 0.3, s, 0.5 + 0.6 * T);
        return;
      }
      const kind = e.kind ?? 0;
      const big = kind === STONE;
      fx.knock(x, 0.32, z, nx, nz, 2 + Math.round((g.n > 2 ? 7 : 13) * hard), 3 + f * 0.34, s, 0.5 + 0.6 * T);
      this.hit(big ? "clang" : kind === SQUARE || kind >= METAL ? "square" : "round", own, {
        vol: (0.08 + 0.55 * hard) * (mine ? 1 : few) * (big ? 0.7 : 1),
        rate: (big ? 0.62 : kind >= METAL ? [1, 0.84, 1.12, 1.25, 0.75][kind - METAL] : 0.95) + Math.random() * 0.1 - 0.06 * hard,
        pan,
        wet: 0.24,
      });
      if (hard > 0.6 && this.phase === "play" && near) this.shake = Math.max(this.shake, 0.16 * hard);
      if (this.phase !== "attract") this.smith.hear(e, g);
    } else if (e.k === "lamp") {
      // every lantern has its own note: the table is a big set of bells
      const row = Math.round((z + 5.16) / 1.72);
      const col = Math.round((x + 3.5) / 1.75);
      const note = PENTA[clamp(row + (col & 1) * 3, 0, 9)];
      if (e.took) {
        this.lampFx[e.i ?? 0] = 1;
        fx.knock(x, 0.34, z, e.nx ?? 0, e.nz ?? 0, 7, 5, s, 0.95);
      }
      this.hit("chime", own, { vol: (e.took ? 0.34 : 0.1) * (mine ? 1 : few), rate: 2 ** (note / 12) * (s ? 0.75 : 0.5), pan, wet: 0.35 });
    } else if (e.k === "wall") {
      if (f > 5) fx.knock(x, 0.25, z, -(e.nx ?? 0), -(e.nz ?? 0), 1 + (f > 13 ? 3 : 1), 2 + f * 0.25, s, 0.35 + 0.6 * T);
      this.hit("wall", 0, { vol: few * clamp(f / 90, 0.02, 0.2), rate: 0.9 + Math.random() * 0.3, pan, wet: 0.1 });
    } else if (e.k === "bead") {
      if (g.n < 4 || Math.random() < 0.4) fx.knock(x, 0.25, z, Math.random() - 0.5, Math.random() - 0.5, 3, 3 + f * 0.2, s, 0.4 + 0.6 * T);
      this.hit("bead", 0, { vol: few * clamp(f / 80, 0.03, 0.2), rate: 0.9 + Math.random() * 0.3, pan, wet: 0.1 });
    } else if (e.k === "thud") {
      this.hit("thud", 0, { vol: clamp(f / 9, 0.06, 0.5), pan, rate: g.mode === MILL ? 0.8 : 1.2 });
      fx.knock(x, 0.2, z, -(e.nx ?? 0), -(e.nz ?? 0), 3 + Math.min(9, f * 1.5), 2 + f * 0.5, 0, 0.7);
    } else if (e.k === "clang") {
      this.hit("clang", 0, { vol: few * clamp(f / 8, 0.12, 0.6), pan, wet: 0.35 });
      fx.knock(x, 0.35, z, 1, 0, 8, 6, 0, 1);
      fx.knock(x, 0.35, z, -1, 0, 8, 6, 1, 1);
    } else if (e.k === "in") fx.knock(clamp(x, -3.4, 3.4), 0, z, 0, s ? 1 : -1, g.n > 3 ? 2 : 4, 3.4, s, 0.8);
    else if (e.k === "ash") fx.ash(x, z, s, T);
    else if (e.k === "scoop") {
      this.hit("scoop", own, { vol: near ? 0.26 : 0.1 * few, wet: 0.1 });
      if (g.n < 3 || mine) fx.drift((s ? -1 : 1) * (L + 0.8), s, 14);
    } else if (e.k === "dry" && near) {
      this.hit("dry", 1, { vol: 0.2 });
      this.buzz([3, 40, 3]);
      if (!this.duo) this.coach("scoop");
    } else if (e.k === "loaded" && mine && e.n && !this.duo && this.seen.has("scoop") && T < 0.8) this.coach("white");
    else if (e.k === "land") {
      const stone = (e.kind ?? 0) >= METAL;
      this.hit("clang", 0, { vol: stone ? 0.2 : 0.35, rate: 1.2, wet: 0.3 });
      this.hit("thud", 0, { vol: 0.6 });
      for (let i = 0; i < 6; i++) fx.knock(x, 0.1, z, Math.cos(i), Math.sin(i), 4, 5, i % 2, 0.8);
      if (this.phase !== "attract") this.shake = Math.max(this.shake, stone ? 0.14 : 0.3);
    } else if (e.k === "hurt") this.beast.hurt = Math.min(1, this.beast.hurt + 0.1 + 0.3 * (e.hurt ?? 0) * few);
  }

  /** What is told only once nobody's late hand can change it. */
  private sure(e: Happened) {
    const { g, fx } = this;
    const x = e.x ?? 0;
    const z = e.z ?? 0;
    const s = e.s ?? 0;
    const pan = (x / 6) * 0.8 * (this.mySide() ? -1 : 1);
    const loud = this.phase !== "attract";
    if (loud) this.smith.hear(e, g);
    if (e.k === "goal") {
      const ours = this.both() || s === this.mySide();
      this.lastBy = e.m ?? -1;
      this.goal = { q: 0, by: s, x: clamp(x, -3, 3), end: s ? 1 : -1, hits: 0, last: g.over >= 0 };
      if (!loud) return;
      this.by = s;
      this.hit("gong", 0, { vol: 0.95, wet: 0.5 });
      this.hit("burst", 0, { vol: 0.55, pan, wet: 0.3 });
      this.crowd(ours ? "hao" : "aiya", ours ? 0.6 : 0.42, 0.14);
      this.hit("crowd", 0, { vol: ours ? 0.4 : 0.18, at: 0.16, wet: 0.35 });
      this.shake = 0.9;
      this.buzz([40, 50, 90]);
      this.score();
    } else if (e.k === "save") {
      if (g.t % 2 < 1.4) this.crowd("wa", 0.34);
    } else if (e.k === "turn") {
      this.beast.jaw = 1;
      this.hit("growl", 0, { vol: 0.5, rate: 0.9 + Math.random() * 0.2, wet: 0.35 });
    } else if (e.k === "rage") {
      this.beast.jaw = 1;
      this.hit("growl", 0, { vol: 0.8, rate: 0.72, wet: 0.5 });
      this.shake = Math.max(this.shake, 0.6);
    } else if (e.k === "bite") {
      this.hit("chomp", 0, { vol: 0.9, wet: 0.3 });
      this.hit("burst", 0, { vol: 0.4, wet: 0.3 });
      this.crowd("aiya", 0.6, 0.1);
      this.shake = 1;
      this.buzz([90, 40, 90]);
      for (let i = 0; i < 3; i++) fx.knock(x + i - 1, 0.3, z, i - 1, s ? 1 : -1, 14, 9, s, 1);
      this.score();
    } else if (e.k === "slain") {
      this.hit("yelp", 0, { vol: 0.7, rate: 0.8, wet: 0.4 });
      this.hit("gong", 0, { vol: 0.95, wet: 0.5 });
      this.crowd("hao", 0.7, 0.2);
      this.goal = { q: 0, by: 0, x: 0, end: -1, hits: 0, last: true };
      this.goal2 = { q: 0, by: 1, x: 0, end: 1, hits: 0, last: true };
    } else if (e.k === "home") {
      this.hit("lock", 0, { vol: 0.6, rate: [1, 1.125, 1.25, 1.5, 1.667][(e.n ?? 1) - 1], wet: 0.4 });
      for (let i = 0; i < 10; i++) fx.knock(x, 0.2, z, Math.cos(i), Math.sin(i), 2, 5, 0, 0.9);
      this.crowd("hao", 0.22, 0.1);
      this.score();
    } else if (e.k === "lost5") {
      this.hit("burst", 0, { vol: 0.4, pan });
      this.crowd("aiya", 0.4);
    } else if (e.k === "ring") {
      if (loud && this.o.ears().hall) this.snd.flourish();
      this.crowd("hao", 0.6, 0.2);
      this.goal = { q: 0, by: 0, x: 0, end: 1, hits: 0, last: false };
      this.goal2 = { q: 0, by: 1, x: 0, end: -1, hits: 0, last: false };
      if (loud) this.write(BIG[this.o.lang()].ring, { wide: 0.62, tall: 0.26, y: 0.36, stay: 1.5, span: 0.35 });
      this.score();
    } else if (e.k === "chill") {
      this.hit("chill", 0, { vol: 0.6, wet: 0.4 });
      fx.ice(clamp(x, -3.4, 3.4), z, 40);
      if (s === this.mySide()) this.crowd("aiya", 0.3);
    } else if (e.k === "sky") {
      if (e.n === 1) this.hit("chill", 0, { vol: 0.6, wet: 0.4 });
      else if (e.n === 2)
        for (let i = 0; i < 14; i++) this.hit("bead", 0, { vol: 0.2, at: 0.5 + i * 0.09, rate: 0.7 + Math.random() * 0.5, pan: Math.random() - 0.5 });
      else this.hit("out", 0, { vol: 0.7, wet: 0.3 });
    } else if (e.k === "over") this.finish();
  }

  private finish() {
    const { g } = this;
    if (this.phase !== "play" && this.phase !== "ready") return;
    this.phase = "over";
    this.over = 0;
    this.fingers.clear();
    this.smith.end(g);
    this.score();
    this.set({ phase: "over", tip: "", mine: null, load: "" });
    if (g.mode < LAMP) return;
    this.hit("gong", 0, { vol: 0.9, wet: 0.5 });
    if (g.mode === LAMP) this.goal = { q: 0, by: g.over, x: 0, end: g.over ? -1 : 1, hits: 0, last: true };
    else if (g.over === TIME && g.round) this.goal = { q: 0, by: 0, x: 0, end: -1, hits: 0, last: true };
    else if (g.over === EATEN) this.shake = 0.9;
  }

  /** A goal: a held breath, then the forge it fell into goes up as iron flowers. One long glow, never a flicker. */
  private flowers(c: Party, dt: number, words: boolean) {
    c.q += dt;
    const { g } = this;
    const { q } = c;
    const calm = this.o.calm();
    const many = g.n > 2 && !c.last ? 0.55 : 1;
    const big = (this.phase === "attract" ? 0.5 : calm ? 0.55 : 1) * many;
    const z = c.end * (L + 0.95);
    const lean = -c.end * (this.duo ? 8 : 2.6);
    const near = !this.duo && !this.side && c.end === (this.mySide() ? -1 : 1);
    const at = [0.11, 0.26, 0.44, 0.78, 1.15];
    while (c.hits < at.length && q > at[c.hits]) {
      const i = c.hits++;
      this.fx.flower(
        clamp(c.x + [0, -1.6, 1.8, -2.6, 2.4][i], -3.4, 3.4),
        z,
        c.by,
        Math.round([560, 400, 400, 280, 280][i] * big * (near ? 0.5 : 1)),
        [1, 0.92, 0.95, 0.8, 0.82][i],
        lean,
        near ? 0.78 : 0.92,
      );
      if (i === 0 && words && this.phase === "play" && g.mode <= MILL && !c.last && (g.n < 3 || this.lastBy === this.me)) {
        const lang = this.o.lang();
        const ours = this.both() || c.by === this.mySide();
        this.write(ours ? BIG[lang].yes : BIG[lang].ouch, {
          wide: lang === "zh" ? 0.42 : 0.74,
          tall: 0.3,
          y: this.duo ? 0 : this.asp < 0.8 ? 0.36 : 0.4,
          side: c.by,
          stay: g.n > 2 ? 1 : 1.5,
          span: 0.28,
          hold: 0.7,
          turn: this.duo && c.by === 1,
        });
      }
    }
  }
  private celebrate(dt: number) {
    if (this.goal2) {
      this.flowers(this.goal2, dt, false);
      if (this.goal2.q > 3) this.goal2 = null;
    }
    const c = this.goal;
    if (!c) return;
    this.flowers(c, dt, true);
    const many = this.g.n > 2 && !c.last;
    this.env = (c.q < 0.07 ? c.q / 0.07 : Math.exp(-(c.q - 0.07) * (many ? 1.9 : 1.15))) * (many ? 0.62 : 1);
    if (this.phase === "attract" ? c.q > 2.4 : !c.last && c.q > (this.g.n > 2 ? 1.8 : 2.7)) this.goal = null;
  }

  /* ---------------- time ---------------- */

  private tick(dt: number) {
    const { g, play } = this;
    this.time += dt;
    this.dt = dt;
    if (this.phase === "play" || this.phase === "ready") {
      const turned = this.mySide() ? -1 : 1;
      if (this.keys.size && !this.duo) {
        const d = (this.keys.has("ArrowRight") || this.keys.has("d") ? 1 : 0) - (this.keys.has("ArrowLeft") || this.keys.has("a") ? 1 : 0);
        this.want[0] = clamp(this.want[0] + d * dt * 1.9 * turned, -HAND_LIMIT, HAND_LIMIT);
      }
      if (this.tilting && !this.duo) this.want[0] = this.lean * turned;
    }
    if ((this.looked += dt) > 0.12) {
      this.looked = 0;
      // (a sheet that is still on its way out when they press 开炉 is none)
      if (play.own && this.here.length && (this.phase === "play" || this.sinceStart > 0.7) && covered()) this.hold();
    }
    this.told(play.frame(this.held ? 0 : dt, this.hand));
    play.r.ease(dt);
    if (this.phase === "ready") this.counting();
    if (this.phase === "play" && !this.held) this.smith.watch(g, this.mySide(), dt);
    if (this.phase === "attract" && g.over >= 0 && !this.goal && g.q > 3) play.again?.();
    if (play.r.g !== g) {
      // (the house has begun another one)
      this.attract(play);
      return;
    }
    this.smith.tick(dt);
    if (this.phase === "over" || this.phase === "done") this.after(dt);
    this.celebrate(dt);
    this.fires(dt);
    this.things(dt);
    if (!this.held) this.noises(dt);
    this.lift(dt);
  }

  private told({ now, sure }: Shown) {
    for (const e of now) this.react(e);
    for (const e of sure) this.sure(e);
  }

  /** Three, two, one. */
  private counting() {
    const { g } = this;
    const left = g.lead - g.t;
    const c = Math.ceil(left);
    this.sinceStart += this.dt;
    if (this.sinceStart > 0.06 && this.me >= 0)
      this.coach(this.duo ? "side" : this.tilting ? "tilt" : window.matchMedia("(pointer: fine)").matches ? "mouse" : "hold");
    if (!this.explain && c !== this.count) {
      this.count = c;
      if (c > 0 && c <= 3) {
        this.smith.say("n" + c, { prio: 3, rest: 0.3 });
        this.hit("drum", 0, { vol: 0.8, wet: 0.3 });
      }
    }
    if (left > 0) return;
    this.phase = "play";
    // (against one of the house: it gives a beginner a moment)
    if (g.n === 1 && this.here.length === 1) this.minds[1 - this.me].gape = [2.4, 1, 0][this.who];
    this.write(BIG[this.o.lang()].start, { wide: 0.62, tall: 0.2, y: this.duo ? 0 : 0.24, stay: 0.95, span: 0.3 });
    this.hit("gong", 0, { vol: 0.6, rate: 1.25, wet: 0.3 });
    this.smith.say(g.mode === NIAN && !this.explain ? "nian" : "go", { prio: 3, rest: 0 });
    this.set({ phase: "play" });
    this.where();
  }

  /** The words after the last goal, more iron flowers, then it is time for the result. */
  private after(dt: number) {
    const { g } = this;
    const was = this.over;
    const o = g.over;
    const big = BIG[this.o.lang()];
    const wait = g.n > 1 ? WAIT_MANY : WAIT_FEW;
    this.over += dt;
    if (was < 0.5 && this.over >= 0.5) {
      const text =
        o === SLAIN
          ? big.slain
          : o === EATEN
            ? big.lose
            : o === TIME
              ? g.round
                ? big.five
                : big.lose
              : this.both() || g.n > 1
                ? o
                  ? big.jade
                  : big.gold
                : o === this.mySide()
                  ? big.win
                  : big.lose;
      // (between what the smith says and the result, on a short screen too)
      const short = this.canvas.clientHeight < 740;
      this.write(text, { wide: 0.72, tall: short ? 0.22 : 0.26, y: this.duo ? 0.35 : short ? 0.3 : 0.42, side: o === 1 ? 1 : 0, stay: -1, span: 0.7, hold: 0.66, key: "end" });
    }
    if (was <= wait && this.over > wait) {
      this.phase = "done";
      // (on a short screen the result needs their room)
      if (this.side || (this.canvas.clientHeight < 740 && g.n > 1)) for (const w of this.words) if (w.key === "end") w.stay = w.age;
      if (this.o.ears().hall) this.snd.flourish();
      this.set({ phase: "done" });
    }
    if (o !== EATEN && this.over < 9 && this.over > 1.2 && Math.floor(this.over / 0.62) !== Math.floor(was / 0.62)) {
      const e = Math.random() < 0.5 ? -1 : 1;
      this.fx.flower(
        (Math.random() - 0.5) * 6,
        e * (L + 0.95),
        o === 1 ? 1 : o === 0 ? 0 : e < 0 ? 1 : 0,
        this.o.calm() ? 110 : 340,
        0.75 + Math.random() * 0.3,
        -e * (this.duo ? 8 : 2.4),
      );
      this.hit("burst", 0, { vol: 0.2, rate: 0.9 + Math.random() * 0.3, wet: 0.4 });
    }
  }
  /** The smith says who did best (the page has worked it out: awards.ts). */
  praise(id: "tgoal" | "tsave" | "thot" | "tshot") {
    this.smith.say("best", { wait: 3 });
    window.setTimeout(() => (this.phase === "over" || this.phase === "done") && this.smith.say(id, { wait: 3 }), 2100);
  }

  /** The fires roar with the bellows, lean up when something is near, sink when the Nian has bitten or the lights go out. */
  private fires(dt: number) {
    const { g } = this;
    if (!this.goal) this.env *= Math.exp(-dt * 2);
    const dark = g.wx === 3 && this.phase !== "attract" ? 1 : 0;
    this.dim += ((dark ? 0.05 : 1) - this.dim) * Math.min(1, dt * 5);
    for (const s of [0, 1]) {
      const close = g.pucks.some((p) => p.out < 0 && p.kind !== ICE && (s ? -p.z : p.z) > L * 0.55);
      const up = [this.goal, this.goal2].some((c) => c && (c.end > 0 ? 0 : 1) === s) ? 1.5 * this.env : 0;
      const cold = g.cold[s] > 0 ? 0.22 : 1;
      this.roar[s] += (((g.late ? 1.4 : 1) + (close ? 0.16 : 0)) * cold * mix(1, 0.1, dark) + up - this.roar[s]) * Math.min(1, dt * 6);
    }
    // a steady glow while firing, not a flash for every shot
    g.men.forEach((S, i) => {
      const to = S.fire && S.load.length && S.scoop < 0 ? 1 : 0;
      this.muzzle[i] += (to - this.muzzle[i]) * Math.min(1, dt * (to ? 16 : 6));
      const j = this.phase === "play" ? this.here.indexOf(i) : -1;
      const line = j < 0 ? 0 : this.pressed(j) ? 1 : 0.4;
      this.guide[i] = (this.guide[i] ?? 0) + (line - (this.guide[i] ?? 0)) * Math.min(1, dt * 9);
    });
  }

  private things(dt: number) {
    const { g, fx } = this;
    const play = this.phase === "play";
    for (let i = 0; i < g.lamps.length; i++) this.lampFx[i] *= Math.exp(-dt * 5);
    if (g.mode === NIAN) {
      const b = this.beast;
      const p = g.pucks[0];
      b.hurt *= Math.exp(-dt * 6);
      b.jaw *= Math.exp(-dt * 1.6);
      b.rage = g.rage;
      b.gone = g.over === SLAIN ? b.gone + dt : 0;
      b.look = Math.sin(this.time * 0.9) * 0.8;
      this.stepIn -= dt * (0.8 + Math.hypot(p.vx, p.vz));
      if (this.stepIn < 0 && play && !(p.air > 0)) {
        this.stepIn = 0.62;
        this.hit("thud", 0, { vol: 0.16 + 0.1 * g.rage, rate: 0.62, pan: (p.x / 6) * 0.8, wet: 0.2 });
        if (Math.abs(p.z) > 5) this.shake = Math.max(this.shake, 0.1);
      }
    }
    if (g.wx === 1 && this.phase !== "attract") fx.snow(this.o.calm() ? 1 : 4);
    if (Math.random() < dt * 26) {
      const e = Math.random() < 0.5 ? 1 : -1;
      fx.drift(e * (L + 0.8), e > 0 ? 0 : 1);
    }
    // a goal slows the flowers down for a moment
    const q = this.goal ? this.goal.q : 9;
    // (and when play goes on they are out: a lane strewn with sparks hides the beads)
    const tired = this.goal && !this.goal.last && q > 1.35 ? 2.4 : 0;
    fx.step(dt * (q < 0.11 ? 0 : q < 0.75 ? 1 : q < 1.9 && g.n < 3 ? mix(1, 0.34, ease((q - 0.75) / 0.35)) : mix(0.34, 1, ease((q - 1.9) / 0.5)) || 1), dt * tired);
    this.shake *= Math.exp(-dt * 5.2);
    if (this.shake < 0.004) this.shake = 0;
    for (const w of this.words) w.age += dt;
    this.words = this.words.filter((w) => w.stay < 0 || w.age < w.stay + 0.4);
    if (this.tipFor > 0 && (this.tipFor -= dt) <= 0) this.tip("");
    if (this.lineFor > 0 && (this.lineFor -= dt) <= 0) this.set({ line: "" });
    if (this.hud.mine && g.t - g.lead > 5) this.set({ mine: null });
    if (play || this.phase === "ready") this.beads();
    if (play && (g.mode >= LAMP || Math.abs(g.k - this.plated) >= 8)) this.score();
    this.linger = this.goal ? 1 : Math.max(0, this.linger - dt * 1.2);
  }

  /** The drums, the fires, the stone on its bed. */
  private noises(dt: number) {
    const { g, snd } = this;
    if (this.phase === "attract") return;
    const ears = this.o.ears();
    const play = this.phase === "play";
    const push =
      g.mode <= MILL
        ? Math.max(...g.pucks.map((p) => (p.out < 0 ? Math.abs(p.z) / L : 0)))
        : g.mode === NIAN
          ? 0.4 + 0.5 * (Math.abs(g.pucks[0].z) / L) + 0.2 * g.rage
          : g.left > 0 && g.left < 11
            ? 1
            : 0.45;
    const hot = !!g.late || (g.mode === LAMP && g.left < 10) || !!g.rage;
    if (play && ears.hall && !(this.goal && this.goal.q < 1.7)) snd.drums(clamp((push - 0.3) * 1.5, 0, 1), hot);
    if (ears.table) snd.roar(this.env);
    if (g.mode === MILL && ears.table) {
      const p = g.pucks[0];
      snd.grind(play && p.out < 0 ? clamp(Math.hypot(p.vx, p.vz) / 4, 0, 1) : 0);
    }
    this.tension = play && push > 0.75 ? this.tension + dt : 0;
    if (this.tension > 2.5) {
      this.tension = -9;
      this.crowd("jiayou", 0.3);
    }
    if (play && (g.mode === LAMP || g.mode === FIVE) && g.left < 10 && Math.ceil(g.left) !== this.tock) {
      this.tock = Math.ceil(g.left);
      this.hit("wood", 0, { vol: 0.6, wet: 0.2 });
    }
  }

  /* ---------------- the eye ---------------- */

  /** Where my own spout is on the page: said for the first seconds when several stand side by side. */
  private where() {
    const { g } = this;
    if (g.n < 2 || this.duo || this.me < 0) return;
    const M = g.men[this.me];
    const [x, y] = shown(this.base(), this.asp, M.x, g.size.k + 0.5, (M.s ? -1 : 1) * (L + 0.75));
    this.set({ mine: { x: Math.round((x + 1) * 500) / 10, y: Math.round((1 - y) * 500) / 10 } });
    window.setTimeout(() => this.running && this.coach("mine"), 2600);
  }
  /** Where every spout is on the page (in % of the picture), for the names beside them on a big screen. */
  spouts(): { x: number; y: number }[] {
    const { g } = this;
    if (!g) return [];
    return g.men.map((M) => {
      const [x, y] = shown(this.base(), this.asp, M.x, 0.4, (M.s ? -1 : 1) * (L + 2.6));
      return { x: (x + 1) * 50, y: (1 - y) * 50 };
    });
  }
  /** The eye's place for this table on this screen, before anything shakes it. */
  private base(): Cam {
    const c = this.cams[this.duo ? "duo" : this.side ? "side" : "solo"];
    return this.mySide() && !this.duo && !this.side ? turned(c) : c;
  }
  private aspect() {
    // a phone held sideways sees the table from the side too: it fills the screen
    this.side = !this.duo && (this.forced || (this.asp > 1.1 && this.canvas.clientHeight < 560));
    this.cams.side = fit(this.asp, "side", this.forced ? 0.87 : 0.95);
  }

  private lift(dt: number) {
    const { g, asp } = this;
    const base = this.base();
    const tall = asp < 0.8;
    const calm = this.o.calm();
    const flip = this.mySide() && !this.side ? -1 : 1;
    this.fly += ((this.phase === "attract" ? 1 : 0) - this.fly) * (1 - Math.exp(-dt * 3.1));
    if (this.fly < 0.002) this.fly = 0;
    let c = base;
    if (!this.side && this.fly > 0) {
      // behind the menu it circles the fire
      const a = Math.sin(this.time * 0.11) * 0.42;
      const far = tall ? 21.5 : 17;
      const orbit: Cam = {
        eye: [Math.sin(a) * far * flip, tall ? 7.4 : 5.6, Math.cos(a) * far * flip],
        at: [0, tall ? 4.6 : 3, -2.5 * flip],
        up: [0, 1, 0],
        fov: ((tall ? 58 : 42) * Math.PI) / 180,
      };
      c = blend(base, orbit, this.fly);
    }
    const p = this.goal;
    if (p && !this.duo && !this.side && this.phase !== "attract" && !calm && (p.last || g.n < 3) && g.mode !== FIVE) {
      // a goal: the eye looks up after the flowers
      const k = ease(p.q / 0.6) * (p.last ? 1 : 1 - ease((p.q - 1.75) / 0.85));
      const sway = p.last ? Math.sin((p.q - 1) * 0.22) * ease((p.q - 1) / 3) * 0.35 : 0;
      const r = Math.abs(base.eye[2]) + 1.5;
      const sky: Cam = {
        eye: [Math.sin(sway) * r * flip, base.eye[1] * 0.52, Math.cos(sway) * r * flip],
        at: [0, tall ? 5.2 : 3.4, -7 * flip],
        up: [0, 1, 0],
        fov: base.fov * (tall ? 1.12 : 1.1),
      };
      if (k > 0) c = blend(c, sky, k);
    }
    if (this.shake && !calm) {
      const s = this.shake * this.shake;
      const t = this.time * 34;
      const w = (ph: number, f: number) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 1.73 + ph * 2.1) * 0.4;
      c = { ...c, eye: [c.eye[0] + w(1, 1) * s * 0.42, c.eye[1] + w(4, 0.9) * s * 0.3, c.eye[2]], roll: w(7, 0.8) * s * 0.016 };
    }
    this.cam = c;
  }

  private paint() {
    const { g, art } = this;
    if (!art) return;
    const calm = this.o.calm();
    const c = this.goal;
    const by = c ? c.by : this.by;
    const menu = this.phase === "attract";
    const k = this.env * (calm ? 0.25 : 1) * (menu ? 0.5 : 1);
    const col = by ? [0.16, 0.95, 0.8] : [1, 0.52, 0.17];
    const lit = (v: number) => col.map((q) => q * v);
    const clock = this.play.clock();
    art.draw({
      g,
      cam: this.cam,
      view: this.duo && this.fly < 0.5 ? "duo" : this.side ? "side" : "solo",
      seat: this.mySide(),
      me: this.phase === "play" || this.phase === "ready" ? (this.duo ? -1 : this.me) : -1,
      time: this.time,
      dt: this.dt,
      lag: g.acc * STEP + clamp(clock - g.k, 0, 1) * TICK * pace(g),
      err: this.play.r.err,
      perr: this.play.r.perr,
      sparks: this.fx,
      roar: this.roar,
      dim: this.dim,
      muzzle: this.muzzle,
      guide: this.guide,
      lampFx: this.lampFx,
      beast: this.beast,
      flash: lit(k * 1.1),
      lights:
        k > 0.02 && c
          ? [
              { x: c.x, z: c.end * (L - 0.5), r: 15, c: lit(k * (this.duo ? 1.1 : 2.6)) },
              { x: 0, z: 0, r: 17, c: lit(k * (this.duo ? 0.45 : 0.9)) },
            ]
          : [],
      words: this.placed(),
      cheer: calm ? 0 : clamp(k * 1.5, 0, 1),
      wash: calm ? [0, 0, 0] : lit(k * 0.035),
      hurt: calm ? 0 : clamp(this.shake - 0.4, 0, 1) * 0.012,
      tail: 0.034 + 0.075 * (c ? ease(c.q / 0.3) : clamp(this.linger, 0, 1)),
      score: menu || g.mode > MILL ? null : g.score,
      win: g.mode === MILL ? 2 : g.size.win,
      glow: (calm ? 0.1 : 0.17) * (g.n > 3 ? 0.85 : 1),
      clear: !menu && !c,
    });
  }

  /* ---------------- the loop ---------------- */

  resize() {
    const { canvas, art } = this;
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const most = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((w > 900 ? 2.5e6 : 1.4e6) / (w * h)));
    const asp = w / h;
    const roof = clamp(this.o.roof() / h, 0, 0.3);
    if (Math.abs(asp - this.asp) > 0.001 || Math.abs(roof - this.roof) > 0.004) {
      this.asp = asp;
      this.roof = roof;
      this.cams = { solo: fit(asp, "solo"), duo: fit(asp, "duo", 1, roof), side: fit(asp, "side") };
      if (this.g) this.aspect();
      if (this.hud.mine) this.where();
    }
    art?.size(w, h, Math.max(0.5, most * this.pace.quality));
  }
  start() {
    this.running = true;
    cancelAnimationFrame(this.next);
    this.last = performance.now();
    this.next = requestAnimationFrame(this.frame);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.next);
    this.snd.calm();
  }
  private readonly frame = (now: number) => {
    if (!this.running) return;
    this.next = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    const rest = this.idle > IDLE;
    if (!this.pace.due(ms, rest)) return;
    this.last = now;
    this.idle = this.phase === "attract" || this.phase === "done" ? this.idle + ms / 1000 : 0;
    const t = performance.now();
    this.step(clamp(ms / 1000, 0.001, 0.05));
    this.pace.drew(ms, performance.now() - t, rest);
  };
  /** One picture's worth. */
  step(dt: number) {
    if (!this.g) return;
    this.tick(dt);
    this.paint();
  }

  /** The table as it stands, to keep (read in the same breath as it is drawn: the canvas forgets). */
  photo(): HTMLCanvasElement | null {
    if (!this.g || !this.art) return null;
    this.paint();
    const c = document.createElement("canvas");
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    c.getContext("2d")?.drawImage(this.canvas, 0, 0);
    return c;
  }

  /** The page is left. */
  free() {
    this.stop();
    this.tilt(false);
    window.clearTimeout(this.lost);
    for (const f of this.undo) f();
    this.snd.stop();
    this.art?.free();
    this.art = null;
  }
}

const POPOVERS = typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype;
/** Something of the page lies over the picture: a sheet, or the bar's menu. */
const covered = () => !!document.querySelector('dialog[open], [aria-modal="true"]:not(dialog)') || (POPOVERS && !!document.querySelector("[popover]:popover-open"));

function blend(a: Cam, b: Cam, k: number): Cam {
  if (k <= 0) return a;
  if (k >= 1) return { ...b, yaw: a.yaw };
  const v = (p: number[], q: number[]) => p.map((x, i) => mix(x, q[i], k));
  return { eye: v(a.eye, b.eye), at: v(a.at, b.at), up: v(a.up, b.up), fov: mix(a.fov, b.fov, k), yaw: a.yaw };
}
