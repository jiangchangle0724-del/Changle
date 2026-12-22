import { reduced } from "../../../lib/motion";
import { asLight, JarView, type Star } from "./gl";
import { FULL, Pace } from "./pace";
import { PAPERS } from "./papers";
import { anyTurn, MOST, Pile, sizeFor } from "./pile";
import { AHEAD, DROP, EYE, FAR, MOUTH, offPicture, onPicture, TALL, UNIT, UP, type V3 } from "./shape";
import { about, between, facing, shown, then, type Turn } from "./turn";

/**
 * The jar, alive: the heap (pile.ts) and its picture (gl.ts), the star that is out of it, and a finger,
 * a shake or a tilt of the phone doing things to both. It draws only while something moves. Jar.tsx
 * puts it on the page; what the wishes are is none of its business.
 */
export type JarStar = {
  id: number;
  /** which paper it is folded from (papers.ts) */
  paper: number;
  /** how big it is next to the others, about 1 */
  big: number;
  /** 0 to 1: how brightly it shines */
  lit: number;
  /** how many small ones of its colour lie round it: one for each person who wants it too */
  little: number;
};

export type JarSays = {
  /** a star hovers over the jar, still enough to be read */
  out(id: number): void;
  /** it left there: picked up by a finger, or on its way home */
  off(id: number): void;
  /** it is in the jar (back, or for the first time) */
  in(id: number): void;
  /** something touched something: which paper, and how hard, 0 to 1 */
  touch(paper: number, hard: number): void;
  /** the phone was shaken, and has stopped */
  shaken(): void;
  /** the phone has stopped drawing it, for good: show the picture of a jar instead */
  dark(): void;
};

type Flyer = {
  id: number;
  paper: number;
  lit: number;
  size: number;
  /** how big it is in the heap */
  small: number;
  p: V3;
  v: V3;
  /** how it was turned when it set off, and how it is now */
  from: Turn;
  now: Turn;
  /** ("gone": its wish isn't in the jar any more, so it flies away) */
  phase: "rise" | "hover" | "held" | "home" | "gone";
  /** seconds in this phase */
  t: number;
  /** has it said it's out, since it last set off? */
  said: boolean;
  lean: number;
};

/** where a star hovers: this far down the picture, this near, this big */
const HOVER = { y: 0.27, depth: 5.25, size: 0.285 };
/** the point over the mouth that every star goes through, in and out */
const ABOVE: V3 = [0, 0, 1.74];
/** a star whose foot is this high shows above the lip: it is drawn in front of the glass from here on */
const CLEAR = 1.17;
/** a star that hangs there this long (seconds) has stopped bobbing: nothing is drawn until something happens */
const REST = 16;
/** sooner on a phone that gave up dots: hanging still, it has them all again */
const REST_SLOW = 5;
/** the small ones' numbers start here */
const LITTLE = 1_000_000;
const FEW = 30;

const isOut = (f: Flyer) => f.phase !== "home" && f.phase !== "gone";

const lights = PAPERS.map(asLight);
/** the same star every time for the same number: 0 to 1 */
const chance = (id: number) => {
  const s = Math.sin(id * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** where nothing is seen to fall, the heap lies the same way every time */
const steady = () => {
  let s = 1222;
  return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
};

/** the heap as it lay when the page was left, so it lies like that when you come back (this visit) */
let kept: Map<number, number[]> | null = null;
/** and what this phone turned out to keep up with */
const pace = new Pace();
/** dots to a pixel of the page when it has them all, and how many of those (across) it gets while something moves */
const dotsHere = () => Math.min(window.devicePixelRatio || 1, FULL);
const shareNow = () => Math.min(1, pace.dots / dotsHere());

export class JarStage {
  private view: JarView | null = null;
  private pile = new Pile();
  private flyers: Flyer[] = [];
  private stars = new Map<number, JarStar>();
  /** on their way: what falls in, and when */
  private queue: { who: number; at: number }[] = [];
  /** the one somebody came for: it comes last, and stays out */
  private due: { id: number; at: number } | null = null;
  private flash = new Map<number, number>();
  /** the star a finger is on, and how warm each has got: that one is what a tap brings out */
  private hot: number | null = null;
  private warm = new Map<number, number>();
  private seen = new Float32Array(MOST * 4);
  private raf = 0;
  private busy = false;
  /** seconds the heap is behind */
  private owed = 0;
  private then = 0;
  private clock = 0;
  private lamp = 0;
  /** pixels to a unit, and how far the canvas reaches over the picture */
  private unit = 1;
  private over = 0;
  private wide = 1;
  /** nothing moves by itself: asked for in the phone's settings, or there is nothing to draw it with */
  private still = reduced();
  private readonly rnd = this.still ? steady() : Math.random;
  private odd = false;
  private gaveUp = 0;
  private filled = false;
  private grabbed: { dx: number; dy: number; track: { x: number; y: number; t: number }[] } | null = null;
  private stroke: { x: number; t: number; speed: number } | null = null;
  private stopMotion: (() => void) | null = null;
  private cooled = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private says: JarSays,
  ) {
    this.view = JarView.on(canvas);
    if (!this.view) this.still = true;
    this.pile.onHit = ({ i, speed }) => {
      if (speed > 0.7) this.says.touch(this.paperOf(this.pile.who[i]), Math.min(1, (speed - 0.5) / 4));
    };
    canvas.addEventListener("webglcontextlost", this.lost);
    canvas.addEventListener("webglcontextrestored", this.found);
    document.addEventListener("visibilitychange", this.seenAgain);
  }

  /** false where the phone can't draw it: the page shows a picture of a jar instead */
  get alive() {
    return !!this.view;
  }

  private lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.clearTimeout(this.gaveUp);
    // (it comes back by itself, as a rule; a page in the background gets it back when it's looked at)
    this.gaveUp = window.setTimeout(() => {
      if (document.visibilityState === "hidden" || !this.view) return;
      this.view = null;
      this.still = true;
      this.home();
      this.says.dark();
    }, 4000);
  };
  private found = () => {
    window.clearTimeout(this.gaveUp);
    this.view?.again();
    this.go();
  };
  private seenAgain = () => {
    if (document.visibilityState === "visible") this.go();
  };

  free() {
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.gaveUp);
    this.keep();
    this.listen(false);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.removeEventListener("webglcontextrestored", this.found);
    document.removeEventListener("visibilitychange", this.seenAgain);
    // (the graphics chip gets its memory back once the canvas is gone; one that is still on the page is about to be used again)
    const { view, canvas } = this;
    window.setTimeout(() => !canvas.isConnected && view?.free(), 0);
    this.view = null;
  }

  /** the front of the glass */
  glass(img: TexImageSource) {
    this.view?.front(img);
    this.go();
  }

  /** `unit`: pixels to one of the stage's --u; `wide` and `over`: the canvas across, and over the picture, in pixels */
  measure(unit: number, wide: number, over: number) {
    this.unit = unit * UNIT;
    this.wide = wide / this.unit;
    this.over = over / this.unit;
    this.view?.size(this.wide, this.over, this.unit * dotsHere());
    this.go();
  }

  /* ---------------- what is in it ---------------- */

  private paperOf(who: number) {
    return this.stars.get(who >= LITTLE ? Math.floor((who - LITTLE) / 100) : who)?.paper ?? 0;
  }

  private sizeOf(who: number, base: number) {
    return who >= LITTLE ? 0.052 + 0.014 * chance(who) : base * (this.stars.get(who)?.big ?? 1) * (0.92 + 0.16 * chance(who));
  }

  /** every star the jar should have: the wishes, and the small ones round the wanted */
  private wanted() {
    const all = [...this.stars.keys()];
    let few = Math.min(FEW, MOST - 2 - all.length);
    for (const s of this.stars.values()) for (let k = 0; k < s.little && few > 0; k++, few--) all.push(LITTLE + s.id * 100 + k);
    return all;
  }

  /** The stars that belong in the jar. The first time they rain in (or lie as they lay); after that only what's new does. */
  fill(list: JarStar[]) {
    this.stars = new Map(list.slice(0, MOST - 2 - FEW).map((s) => [s.id, s]));
    const { pile } = this;
    const base = sizeFor(this.stars.size);
    const all = this.wanted();
    // (one that was taken out of the list while it was out flies away)
    for (const f of this.flyers) {
      if (this.stars.has(f.id)) continue;
      if (f.said) this.says.off(f.id);
      f.said = false;
      f.phase = "gone";
      f.t = 0;
    }
    if (this.still) this.flyers = this.flyers.filter((f) => f.phase !== "gone");
    const out = new Set(this.flyers.map((f) => f.id));
    for (let i = pile.n - 1; i >= 0; i--) if (!all.includes(pile.who[i])) pile.remove(i);
    for (let i = 0; i < pile.n; i++) {
      const size = this.sizeOf(pile.who[i], base);
      if (Math.abs(size - pile.size[i]) > 0.012) {
        pile.size[i] = size;
        pile.wake();
      }
    }
    const waiting = new Set([...this.queue.map((q) => q.who), this.due?.id]);
    const fresh = all.filter((who) => pile.at(who) < 0 && !out.has(who) && !waiting.has(who));
    if (!this.filled) {
      if (!all.length) return this.go();
      this.filled = true;
      const old = kept && fresh.every((who) => kept!.has(who)) ? kept : null;
      if (old || this.still || !this.view) {
        fresh.forEach((who, k) => {
          const at = old?.get(who);
          const size = this.sizeOf(who, base);
          pile.add(who, size, at ? [at[0], at[1], at[2]] : Pile.above(k, size, this.rnd), at ? [at[3], at[4], at[5], at[6]] : anyTurn(this.rnd));
        });
        if (!old) pile.settle(this.rnd);
        pile.bury();
        if (this.still) this.lie();
        this.lamp = this.light();
        return this.go();
      }
    }
    if (this.still) {
      // (they're simply there)
      fresh.forEach((who, k) => {
        const size = this.sizeOf(who, base);
        pile.add(who, size, Pile.above(k, size, this.rnd), anyTurn(this.rnd));
      });
      this.lie();
      return this.go();
    }
    // (the big ones first, the small ones over them; however many there are, it's soon over)
    const gap = Math.min(0.075, 1.7 / fresh.length);
    fresh.forEach((who, k) => this.queue.push({ who, at: this.clock + 0.15 + k * gap }));
    this.go();
  }

  /** nothing should move: what changed has come to rest before it's seen */
  private lie() {
    if (!this.pile.asleep) this.pile.settle(this.rnd, 4, 1);
    this.pile.asleep = true;
  }

  private keep() {
    if (!this.filled) return;
    const { pile } = this;
    kept = new Map();
    for (let i = 0; i < pile.n; i++) kept.set(pile.who[i], [...pile.x.subarray(i * 3, i * 3 + 3), ...pile.q.subarray(i * 4, i * 4 + 4)]);
    // (one that was out goes back on top)
    for (const f of this.flyers) kept.set(f.id, [0, 0, 0.9, ...f.now]);
    for (const q of this.queue) kept.set(q.who, [0, 0, 1, 0, 0, 0, 1]);
  }

  /** someone wants it: it lights up, and a small one of its colour falls in */
  cheer(id: number) {
    this.flash.set(id, 1);
    this.go();
  }

  /* ---------------- one star out ---------------- */

  /** the star that is out, or on its way */
  get outside(): number | null {
    const f = this.flyers.find(isOut);
    return f ? f.id : null;
  }

  /** Bring a star out: this one, or any (never the one that was out just now). What is out goes home first. */
  take(id?: number | null, not?: number | null): number | null {
    const { pile } = this;
    const was = this.outside;
    this.due = null;
    if (id == null) {
      const could = (k: number) => k < LITTLE && k !== not && k !== was;
      const lying = Array.from({ length: pile.n }, (_, k) => pile.who[k]).filter(could);
      // (nothing has landed yet: one of those on their way)
      const any = lying.length ? lying : this.queue.map((q) => q.who).filter(could);
      // (whatever is out comes round again only when there's nothing else)
      if (!any.length) return was;
      id = any[Math.floor(Math.random() * any.length)];
    }
    if (id === was) return id;
    const i = pile.at(id);
    if (i < 0) {
      if (!this.stars.has(id)) return null;
      // on its way in: it stops over the jar instead
      this.queue = this.queue.filter((q) => q.who !== id);
      this.home();
      this.launch(id, this.sizeOf(id, sizeFor(this.stars.size)), offPicture(0, -this.over - 0.3, HOVER.depth), anyTurn(Math.random));
      return id;
    }
    const who = id;
    const at: V3 = [pile.x[i * 3], pile.x[i * 3 + 1], pile.x[i * 3 + 2]];
    const turn = [...pile.q.subarray(i * 4, i * 4 + 4)] as Turn;
    const size = pile.size[i];
    this.home();
    pile.remove(pile.at(who));
    // the others jump as it goes
    if (this.still) this.lie();
    else pile.knock(0.9);
    this.launch(who, size, at, turn);
    return who;
  }

  /** Someone followed a link to this one: once the others have come down, it comes last and stays out. */
  arrive(id: number) {
    if (this.still || !this.queue.length) return void this.take(id);
    this.queue = this.queue.filter((q) => q.who !== id);
    this.due = { id, at: (this.queue.at(-1)?.at ?? this.clock) + 0.5 };
    this.go();
  }

  private launch(id: number, small: number, p: V3, from: Turn) {
    const s = this.stars.get(id);
    const f: Flyer = { id, paper: s?.paper ?? 0, lit: s?.lit ?? 0, size: small, small, p, v: [0, 0, 1.6], from, now: from, phase: "rise", t: 0, said: false, lean: (chance(id + 0.5) - 0.5) * 0.5 };
    this.flyers.push(f);
    if (this.still) {
      this.place(f);
      this.say(f);
    }
    this.go();
  }

  /** Put whatever is out back in. */
  home() {
    for (const f of this.flyers) {
      if (!isOut(f)) continue;
      if (f.said) this.says.off(f.id);
      f.said = false;
      f.phase = "home";
      f.t = 0;
      if (this.still) this.land(f);
    }
    if (this.still) this.flyers = this.flyers.filter((f) => f.phase !== "home");
    this.go();
  }

  /** A new star, from a place on the screen (a folded wish leaving the sheet), into the jar. */
  drop(star: JarStar, at?: { x: number; y: number; size: number }) {
    this.stars.set(star.id, star);
    this.filled = true;
    const small = sizeFor(this.stars.size) * star.big;
    const c = at ? this.point(at.x, at.y) : { x: 0, y: -this.over };
    const p = offPicture(c.x, c.y, HOVER.depth);
    if (this.still) {
      this.pile.add(star.id, small, [0, 0, 1.1], anyTurn(this.rnd));
      this.lie();
      this.says.in(star.id);
      return this.go();
    }
    this.flyers.push({ id: star.id, paper: star.paper, lit: star.lit, size: at ? at.size / this.unit : HOVER.size, small, p, v: [0, 0, 0], from: facing(p[1], p[2]), now: facing(p[1], p[2]), phase: "home", t: 0, said: false, lean: 0 });
    this.go();
  }

  private place(f: Flyer) {
    f.p = offPicture(0, HOVER.y, HOVER.depth);
    f.v = [0, 0, 0];
    f.size = HOVER.size;
    f.now = facing(f.p[1], f.p[2], f.lean * 0.6);
    f.phase = "hover";
  }

  private say(f: Flyer) {
    if (f.said) return;
    f.said = true;
    this.says.out(f.id);
  }

  /** over the mouth: from here on it's one of the heap, falling */
  private land(f: Flyer) {
    const i = this.pile.add(f.id, f.small, this.still ? [0, 0, 1.05] : [f.p[0] * 0.5, f.p[1] * 0.5, f.p[2]], f.now, [0, 0, -2.6]);
    if (i >= 0 && !this.still) this.pile.spin.set([5 - 10 * Math.random(), 4 - 8 * Math.random(), 6 - 12 * Math.random()], i * 3);
    if (this.still) this.lie();
    this.says.in(f.id);
  }

  private fly(f: Flyer, dt: number) {
    f.t += dt;
    const up = f.phase !== "home";
    // (how much it still bobs and sways)
    const lively = f.phase === "hover" ? Math.max(0, Math.min(1, (this.bobs - f.t) / 3)) : 1;
    let to: V3 = ABOVE;
    let w = 15;
    let damp = 1;
    if (f.phase === "rise" && f.p[2] - f.size * 0.9 < CLEAR) w = 13;
    else if (f.phase === "gone") {
      to = offPicture(0.3, -this.over - 0.7, HOVER.depth);
      w = 4;
    } else if (up) {
      // (it bobs as it hangs there)
      const bob = f.phase === "hover" ? Math.sin(f.t * 1.9) * 0.022 * lively : 0;
      to = offPicture(0, HOVER.y + bob, HOVER.depth);
      w = 9.5;
      damp = 0.74;
    }
    if (f.phase !== "held")
      for (let k = 0; k < 3; k++) {
        f.v[k] += (w * w * (to[k] - f.p[k]) - 2 * damp * w * f.v[k]) * dt;
        f.p[k] += f.v[k] * dt;
      }
    const big = up ? (f.phase === "rise" && f.p[2] < 1.2 ? f.small : HOVER.size) : f.small;
    f.size += (big - f.size) * (1 - Math.exp(-dt * (up ? 9 : 14)));
    // it comes round to face us, once over on the way; going home it tumbles
    if (up) {
      const k = Math.min(1, f.t / 0.95);
      const e = f.phase === "rise" || f.phase === "hover" ? 1 - (1 - k) ** 3 : 1;
      const sway = Math.max(-0.5, Math.min(0.5, -f.v[0] * 0.16)) + Math.sin(f.t * 1.3 + 1) * 0.07 * lively;
      const want = then(facing(f.p[1], f.p[2], f.lean * 0.6 + sway), about(2, (1 - e) * Math.PI * 2));
      f.now = f.phase === "rise" ? between(f.from, want, Math.min(1, f.t / 0.5)) : want;
    } else f.now = then(about(0, -dt * 7), f.now);
    // (its paper opens as it gets there: up from the jar, or back from wherever a finger let it go)
    if (!f.said && (f.phase === "hover" || (f.phase === "rise" && f.t > 0.34))) {
      const o = onPicture(...f.p);
      if (Math.hypot(o.x, o.y - HOVER.y) < 0.12) this.say(f);
    }
    if (f.phase === "rise" && f.t > 1.1) {
      f.phase = "hover";
      f.t = 1.1;
    }
    if (f.phase === "gone" && f.t > 1.2) return false;
    if (f.phase === "home" && ((Math.hypot(f.p[0], f.p[1]) < 0.14 && f.p[2] - f.small > CLEAR - 0.1) || f.t > 0.7)) {
      this.land(f);
      return false;
    }
    return true;
  }

  /* ---------------- a finger ---------------- */

  /** a place on the screen, on the picture */
  private point(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left - r.width / 2) / this.unit, y: (clientY - r.top) / this.unit - this.over };
  }

  /** the star under a finger, or null: the nearest to us of those it is on */
  star(clientX: number, clientY: number): number | null {
    const at = this.point(clientX, clientY);
    const { pile } = this;
    let best: number | null = null;
    let near = 1e9;
    for (let i = 0; i < pile.n; i++) {
      const o = onPicture(pile.x[i * 3], pile.x[i * 3 + 1], pile.x[i * 3 + 2]);
      if (Math.hypot(o.x - at.x, o.y - at.y) < Math.max(0.09, pile.size[i] * o.k * 0.85) && o.depth < near) {
        near = o.depth;
        best = pile.who[i];
      }
    }
    return best !== null && best >= LITTLE ? Math.floor((best - LITTLE) / 100) : best;
  }

  // (`t`: when the finger was there, by the event itself: a busy phone hands them over late)

  /** a finger on the glass: the stars behind it move over */
  press(clientX: number, clientY: number, t: number) {
    this.hot = this.star(clientX, clientY);
    this.touchAt(clientX, clientY);
    this.stroke = { x: clientX, t, speed: 0 };
  }

  /** a mouse goes over the glass, nothing pressed: the star it is on warms up (and stays put: it's being chosen) */
  brush(clientX: number, clientY: number) {
    if (this.stroke) return;
    const on = this.star(clientX, clientY);
    if (on === this.hot) return;
    this.hot = on;
    this.go();
  }

  /** the mouse has gone */
  leave() {
    if (this.stroke || this.hot === null) return;
    this.hot = null;
    this.go();
  }

  private touchAt(clientX: number, clientY: number) {
    // (when nothing should move, only the one under the finger lights up)
    if (this.still) return this.go();
    const at = this.point(clientX, clientY);
    // through the front of the glass, a little way in
    const y = -0.34;
    const slope = AHEAD[1] + (UP[1] * (TALL / 2 - DROP - at.y)) / FAR;
    const p = offPicture(at.x, at.y, (y - EYE[1]) / slope);
    const { finger } = this.pile;
    finger.x = p[0];
    finger.y = p[1];
    finger.z = p[2];
    finger.r = 0.17;
    finger.on = true;
    this.pile.wake();
    this.go();
  }

  /** it moves across: they go round with it */
  draw(clientX: number, clientY: number, t: number) {
    if (!this.stroke || this.still) return;
    // (it's stirring now, not choosing)
    this.hot = null;
    this.touchAt(clientX, clientY);
    const dt = Math.max(8, t - this.stroke.t);
    const speed = (clientX - this.stroke.x) / this.unit / (dt / 1000);
    this.stroke = { x: clientX, t, speed: this.stroke.speed * 0.6 + speed * 0.4 };
    this.pile.stir(Math.max(-1.4, Math.min(1.4, speed * 0.16)));
  }

  /** it lets go: a flick throws them */
  lift(thrown: boolean, t = 0) {
    this.pile.finger.on = false;
    this.hot = null;
    const s = this.stroke;
    this.stroke = null;
    if (thrown && s && Math.abs(s.speed) > 1.6 && t - s.t < 90) this.knock(Math.min(3.4, Math.abs(s.speed) * 0.55), Math.sign(s.speed));
    if (!this.still) this.pile.wake();
    this.go();
  }

  knock(power: number, side = 0) {
    if (this.still) return;
    this.pile.knock(power, side);
    this.go();
  }

  /** the star that is out, under a finger: it goes where the finger goes */
  grab(clientX: number, clientY: number, t: number) {
    const f = this.flyers.find(isOut);
    if (!f || this.still) return false;
    const at = this.point(clientX, clientY);
    const o = onPicture(...f.p);
    this.grabbed = { dx: o.x - at.x, dy: o.y - at.y, track: [{ ...at, t }] };
    f.phase = "held";
    f.t = 1.1;
    f.v = [0, 0, 0];
    this.go();
    return true;
  }

  carry(clientX: number, clientY: number, t: number) {
    const f = this.flyers.find((x) => x.phase === "held");
    if (!f || !this.grabbed) return;
    const at = this.point(clientX, clientY);
    const g = this.grabbed;
    g.track.push({ ...at, t });
    while (g.track.length > 2 && t - g.track[0].t > 90) g.track.shift();
    f.p = offPicture(at.x + g.dx, at.y + g.dy, HOVER.depth);
    const a = g.track[0];
    const s = Math.max(0.012, (t - a.t) / 1000);
    f.v = [(at.x - a.x) / s, 0, -(at.y - a.y) / s];
    const far = Math.hypot(at.x + g.dx, at.y + g.dy - HOVER.y);
    if (f.said && far > 0.16) {
      f.said = false;
      this.says.off(f.id);
    }
    this.go();
  }

  /** Let go: over the jar, or thrown down at it, it goes in; anywhere else it comes back to where it hung. True: it went in. */
  letGo(t: number): boolean {
    const f = this.flyers.find((x) => x.phase === "held");
    const moved = this.grabbed?.track.at(-1)?.t ?? 0;
    this.grabbed = null;
    if (!f) return false;
    // (a finger that had stopped before it let go throws nothing)
    if (t - moved > 80) f.v = [0, 0, 0];
    const o = onPicture(...f.p);
    // where it would get to by itself
    const x = o.x + f.v[0] * 0.16;
    const y = o.y - f.v[2] * 0.16;
    const inside = y > 0.52 && Math.abs(x) < 1.1;
    f.v = [f.v[0] * 0.9, 0, f.v[2] * 0.9];
    f.t = inside ? 0 : 1.1;
    f.phase = inside ? "home" : "hover";
    if (inside && f.said) this.says.off(f.id);
    if (inside) f.said = false;
    this.go();
    return inside;
  }

  /* ---------------- the phone itself ---------------- */

  /** a phone that says how it is held: tilted, the stars lean; shaken, they fly */
  listen(on: boolean) {
    this.stopMotion?.();
    this.stopMotion = null;
    if (!on || this.still || typeof DeviceMotionEvent === "undefined") return;
    // iPhones and iPads count gravity the other way round (nothing but their name tells)
    const flip = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 1 : -1;
    const rest = { x: 0, y: -9.8 };
    let felt = false;
    let shook = 0;
    let last = 0;
    const move = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x === null || a.y === null) return;
      const turn = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
      const [ax, ay] = [a.x * flip, a.y * flip];
      const x = ax * Math.cos(turn) - ay * Math.sin(turn);
      const y = ax * Math.sin(turn) + ay * Math.cos(turn);
      if (!felt) [rest.x, rest.y, felt] = [x, y, true];
      const jx = x - rest.x;
      const jy = y - rest.y;
      rest.x += jx * 0.12;
      rest.y += jy * 0.12;
      const now = performance.now();
      const jerk = Math.hypot(jx, jy, a.z === null ? 0 : 0);
      if (jerk > 11 && now - last > 110) {
        last = now;
        shook++;
        this.knock(Math.min(5, 1 + jerk * 0.16), Math.sign(jx));
      }
      if (shook && now - last > 420) {
        if (shook > 1) this.says.shaken();
        shook = 0;
      }
      const lean = Math.max(-0.5, Math.min(0.5, rest.x / 9.8));
      const { down } = this.pile;
      if (Math.abs(lean - down[0]) > 0.07) {
        down[0] = lean;
        down[2] = -Math.sqrt(1 - lean * lean);
        this.pile.wake();
        this.go();
      }
    };
    window.addEventListener("devicemotion", move);
    this.stopMotion = () => {
      window.removeEventListener("devicemotion", move);
      this.pile.down[0] = 0;
      this.pile.down[2] = -1;
    };
  }

  /* ---------------- drawing ---------------- */

  private light() {
    return Math.min(1, 0.4 + this.stars.size / 34);
  }

  private go() {
    // (what a frame sets off itself is seen to at its end)
    if (this.raf || this.busy || !this.view) return;
    this.then = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private get bobs() {
    return shareNow() < 1 ? REST_SLOW : REST;
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.view || document.visibilityState === "hidden") return;
    // nothing but a star bobbing over the jar: every other frame will do
    const calm = this.pile.asleep && !this.queue.length && !this.flash.size && this.flyers.length > 0 && this.flyers.every((f) => f.phase === "hover" && f.t > 2);
    this.odd = calm && !this.odd;
    if (this.odd && this.then) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const past = this.then ? (now - this.then) / 1000 : 1 / 60;
    this.then = now;
    let more = false;
    this.busy = true;
    try {
      more = this.tick(past, calm);
    } finally {
      this.busy = false;
    }
    if (more) this.raf = requestAnimationFrame(this.frame);
    else {
      this.then = 0;
      // (nothing moves any more: on a phone that gave up dots, one last picture with all of them)
      if (!this.still && shareNow() < 1) this.paint(1);
    }
  };

  /** One frame, `past` seconds after the last. True while there is more to come. */
  private tick(past: number, calm: boolean): boolean {
    const dt = Math.max(0, Math.min(1 / 24, past));
    // (on a phone that is slow to draw, only the heap goes slower: working it out is what takes the time)
    const real = Math.max(0, Math.min(0.12, past));
    this.clock += real;
    // a phone that can't keep up draws fewer dots
    if (!calm && !this.still) pace.frame(past);
    while (this.queue.length && this.queue[0].at <= this.clock) {
      const { who } = this.queue.shift()!;
      const size = this.sizeOf(who, sizeFor(this.stars.size));
      const top = offPicture((Math.random() - 0.5) * 0.36, -this.over - size * 1.3, 5.6);
      this.pile.add(who, size, top, anyTurn(Math.random), [0, 0, -2.4]);
      const i = this.pile.n - 1;
      this.pile.spin.set([6 - 12 * Math.random(), 6 - 12 * Math.random(), 6 - 12 * Math.random()], i * 3);
    }
    if (this.due && this.due.at <= this.clock) this.take(this.due.id);
    // the heap goes on by sixtieths of a second, whatever the screen does: one a frame, or two on a slow
    // phone, or one now and then on a screen that draws more often than that
    let steps = Math.round(dt * 60);
    if (dt < 0.0125) {
      this.owed += dt;
      steps = this.owed > 0.0146 ? 1 : 0;
      this.owed -= steps / 60;
    }
    while (steps-- > 0) this.pile.step();
    // (when nothing should move, a star is out where place() put it, or it's in)
    const bits = Math.max(1, Math.ceil(real * 120));
    if (!this.still)
      this.flyers = this.flyers.filter((f) => {
        for (let k = 0; k < bits; k++) if (!this.fly(f, real / bits)) return false;
        return true;
      });
    this.unhang();
    if (this.hot !== null && !this.warm.has(this.hot)) this.warm.set(this.hot, 0);
    let warming = false;
    for (const [id, k] of this.warm) {
      const to = id === this.hot ? 1 : 0;
      const now = this.still ? to : k + (to - k) * (1 - Math.exp(-dt * (to ? 20 : 9)));
      if (to === 0 && now < 0.02) this.warm.delete(id);
      else this.warm.set(id, Math.abs(to - now) < 0.01 ? to : now);
      warming ||= this.warm.get(id) !== undefined && this.warm.get(id) !== to;
    }
    for (const [id, k] of this.flash) {
      if (k <= 0.01) this.flash.delete(id);
      else this.flash.set(id, k * Math.exp(-dt * 2.6));
    }
    const lamp = this.light() + 0.5 * Math.max(0, ...this.flash.values());
    this.lamp += (lamp - this.lamp) * (this.still ? 1 : 1 - Math.exp(-dt * 6));
    this.paint(this.still ? 1 : shareNow());
    return !this.pile.asleep || this.flyers.some((f) => !(f.phase === "hover" && (this.still || f.t > this.bobs))) || !!this.queue.length || !!this.due || !!this.flash.size || warming || Math.abs(lamp - this.lamp) > 0.01;
  }

  /** (now and then two of them catch each other in the neck: a little tap on the jar, as you would) */
  private unhang() {
    const { pile } = this;
    if (!pile.asleep || this.clock - this.cooled < 0.4) return;
    this.cooled = this.clock;
    for (let i = 0; i < pile.n; i++)
      if (pile.x[i * 3 + 2] > 0.98 && pile.n < 60) {
        pile.knock(0.9);
        return;
      }
  }

  /** `share`: how many of the dots across it gets */
  private paint(share: number) {
    const { pile, seen } = this;
    const list: Star[] = [];
    for (let i = 0; i < pile.n; i++) {
      const [x, y, z] = [pile.x[i * 3], pile.x[i * 3 + 1], pile.x[i * 3 + 2]];
      const who = pile.who[i];
      const id = who >= LITTLE ? Math.floor((who - LITTLE) / 100) : who;
      shown(pile.q, i * 4, x, y, z, seen, i * 4, 1.2);
      const s = this.stars.get(id);
      list.push({ x, y, z, size: pile.size[i], turns: seen, turn: i * 4, color: lights[s?.paper ?? 0], glow: 0.1 + (s?.lit ?? 0) * 0.5 + (this.flash.get(id) ?? 0) * 1.1 + (who < LITTLE ? (this.warm.get(id) ?? 0) * 0.6 : 0), shade: pile.shade[i], out: z - pile.size[i] * 0.9 > CLEAR && z > MOUTH.z });
    }
    for (const f of this.flyers) {
      list.push({ x: f.p[0], y: f.p[1], z: f.p[2], size: f.size, turns: Float32Array.from(f.now), turn: 0, color: lights[f.paper], glow: 0.24 + f.lit * 0.3 + (this.flash.get(f.id) ?? 0), shade: 0, out: f.p[2] - f.size * 0.9 > CLEAR || f.phase === "held" || f.phase === "hover" });
    }
    this.view!.draw(list, this.lamp, share);
  }
}
