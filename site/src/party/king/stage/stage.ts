/**
 * 国王游戏 · the director. The page says which moment it is (`show`) and who's there; this walks
 * everyone to their places, flies the crown, swings the lamps and the camera, and calls the cues the
 * sounds hang on. One continuous room: nothing is ever cut to, except with reduced motion.
 */
import * as THREE from "three";
import type { Wear } from "../who";
import { DAIS, makeBeam, makeConfetti, makeCourt, makeShocks } from "./court";
import { makeDeal, type DealCue, type Mark } from "./deal";
import { HUE, makeKit } from "./kit";
import { makeFolk, makePerson, type Act, type Person } from "./people";
import { makeCloud, makeCrown, makeCup, makeThrone, type Slip } from "./props";
import { between, CUP_Z, everyone, front, lines, photo, photoSize, THRONE } from "./spots";
import { clamp, ease, mix, outCubic, Spring, Spring3 } from "./spring";

export type Guest = { id: string; name: string; color: string; /** on their head */ wear: Wear; /** on their forehead (who.ts) */ letter: string; away?: boolean };
export type Summoned = { id: string; n: number };
export type Show =
  /** the cup and its slips: whose hand it is (null: everyone at once), who has one already */
  | { at: "cup"; turn: string | null; has: string[]; total: number; gone: number[]; key: string }
  /** the crown goes round overhead */
  | { at: "guess" }
  /** it comes down on someone */
  | { at: "crown"; king: string }
  /** the king thinks it over */
  | { at: "order"; king: string }
  /** the lamps look for the ones called, then they stand out front */
  | { at: "call"; king: string; called: Summoned[]; /** everyone's called: no lamps go looking, they all come out */ all?: boolean; /** they've danced it */ danced?: boolean; /** another game has come out: the ones glad of it (the others of them aren't) */ won?: string[]; /** seconds before the seal comes down (an edict that unrolls first) */ lag?: number; /** and more of them before the lamps go looking (a big screen goes first) */ wait?: number }
  /** the crown is tossed between two of them */
  | { at: "toss"; king: string; rebel: string; wins: boolean; /** seconds they stand facing each other before it goes up (a big screen goes first) */ wait?: number }
  /** done as told: a bow and a cheer */
  | { at: "cheer"; king: string };

export type Cue = DealCue | "hop" | "whirl" | "land" | "ride" | "sit" | "neon" | "beam" | "found" | "step" | "toss" | "catch" | "seal";

export type Stage = ReturnType<typeof makeStage>;
/** a photograph of the court, and whose name goes under whom in it */
export type Still = { canvas: HTMLCanvasElement; tags: { name: string; color: string; x: number; y: number }[] };

/** (`least`: how much of the picture's height it takes, even where the page leaves less) */
type Shot = { x: number; y: number; z: number; yaw: number; pitch: number; w: number; h: number; least?: number };
/** a script: it does something, then waits that many seconds */
type Script = Generator<number, void, unknown>;

export function makeStage(o: {
  renderer: THREE.WebGLRenderer;
  /** the names over their heads */
  tags: HTMLElement;
  calm: boolean;
  cue: (c: Cue, k?: number) => void;
  onOut: (slot: number) => void;
  onFace: (up: boolean) => void;
  /** a script got to its end: the page may go on */
  onDone: (at: Show["at"]) => void;
}) {
  const { renderer, calm } = o;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HUE.night);
  const fog = new THREE.Fog(0x1b1142, 13, 31);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 60);
  const kit = makeKit(renderer);
  scene.environment = kit.env.texture;
  scene.environmentIntensity = 0.62;

  /* the light: the moon from behind in violet, a warm lamp from the front, pink and blue at the sides */
  scene.add(new THREE.HemisphereLight(0xe9dcff, 0x2c1450, 0.72));
  // one lamp follows what matters: bright where it falls, night round it
  const key = new THREE.SpotLight(0xfff0dc, 520, 0, 0.3, 0.9, 2);
  key.position.set(2.6, 10, 12);
  scene.add(key, key.target);
  const keyAt = new Spring3(0, 1, CUP_Z, 0.9, 1);
  const rimL = new THREE.DirectionalLight(0xff5fa2, 2.6);
  rimL.position.set(-7, 4.5, -5);
  const rimR = new THREE.DirectionalLight(0x4aa8ff, 2.4);
  rimR.position.set(7, 4.5, -5);
  scene.add(rimL, rimR);

  const court = makeCourt(kit);
  court.group.name = "court";
  scene.add(court.group);
  const throne = makeThrone(kit);
  throne.name = "throne";
  throne.position.set(0, DAIS.y, DAIS.z);
  scene.add(throne);
  const crown = makeCrown(kit);
  crown.name = "crown";
  scene.add(crown);
  const cup = makeCup(kit);
  cup.name = "cup";
  cup.position.set(0, 0, CUP_Z);
  scene.add(cup);
  const cloud = makeCloud(kit);
  cloud.name = "cloud";
  cloud.visible = false;
  scene.add(cloud);
  const confetti = makeConfetti(kit);
  scene.add(confetti.mesh);
  const shocks = makeShocks(kit);
  scene.add(shocks.group);
  const beams = [HUE.honey, 0xffb0d6, 0xa8d8ff].map((c) => {
    const b = makeBeam(kit, c);
    b.group.visible = false;
    scene.add(b.group);
    return { b, k: new Spring(0, 0, 3, 1), at: new Spring3(0, 0, 0, 1.6, 0.9), wide: 1.6, follow: null as Person | null };
  });
  /** the lamp for the first, second or third called: the one that hangs over where they'll stand, so no two shafts cross */
  const lamp = (i: number, n: number) => {
    if (n < 4) return beams[n === 3 ? [0, 2, 1][i] : i];
    // (more than three: each lamp has a third of the row, and hangs over the one in the middle of it)
    const third = [0, 1, 2].find((k) => Math.floor(((k + 0.5) * n) / 3) === i);
    return third === undefined ? undefined : beams[[0, 2, 1][third]];
  };
  const folk = makeFolk(kit);
  const people = new Map<string, Person>();
  let order: Guest[] = [];
  /** who has just sat down: beside the cup for so many seconds yet, to say hello, then into the line */
  const late = new Map<string, number>();

  /* the picture and the part of it nothing covers */
  let W = 390;
  let H = 844;
  let wide = 0;
  let inset = { t: 120, r: 16, b: 150, l: 16 };
  const safe = () => ({ x: inset.l, y: inset.t, w: Math.max(80, W - inset.l - inset.r), h: Math.max(120, H - inset.t - inset.b) });
  const lens = () => mix(41, 27, wide);
  const focal = () => H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  const deal = makeDeal(kit, { camera, size: () => ({ w: W, h: H, focal: focal(), safe: safe() }), cup, cue: o.cue, onOut: o.onOut, onFace: o.onFace, calm });
  scene.add(deal.group);

  /* ——— the camera: what to look at, from where, and how much of it has to fit ——— */
  const eye = { look: new Spring3(0, 1.4, 0, 0.62, 1), yaw: new Spring(0, 0, 0.62, 1), pitch: new Spring(0.2, 0.2, 0.62, 1), dist: new Spring(12, 12, 0.62, 1), sx: new Spring(0, 0, 0.9, 1), sy: new Spring(0, 0, 0.9, 1) };
  const shake = new Spring(0, 0, 9, 0.16);
  let shot: Shot = { x: 0, y: 1.5, z: 0, yaw: 0, pitch: 0.2, w: 4, h: 4 };
  const frame = (s: Shot, quick = 0.62, now = false) => {
    shot = s;
    // (the lamp goes where the camera looks)
    if (now || calm) keyAt.set(s.x, s.y - 0.4, s.z);
    else keyAt.to(s.x, s.y - 0.4, s.z);
    const f = focal();
    const { x, y, w, h: free } = safe();
    // (a sliver between the words and a tall panel: what matters may run on under the panel)
    const h = Math.max(free, H * (s.least ?? 0.34));
    const d = Math.max((s.w * f) / w, (s.h * f) / h);
    const to = [s.x, s.y, s.z, s.yaw, s.pitch, d, x + w / 2 - W / 2, y + h / 2 - H / 2];
    const all = [eye.look.x, eye.look.y, eye.look.z, eye.yaw, eye.pitch, eye.dist, eye.sx, eye.sy];
    all.forEach((q, i) => {
      if (now || calm) q.set(to[i]);
      else {
        q.to = to[i];
        q.freq = i > 5 ? 0.9 : quick;
      }
    });
  };
  const aim = (t: number) => {
    const sway = calm ? 0 : 1;
    const yaw = eye.yaw.x + sway * Math.sin(t * 0.21) * 0.028;
    const pitch = eye.pitch.x + sway * Math.sin(t * 0.17 + 1) * 0.01;
    const d = eye.dist.x;
    // the dark begins behind what's looked at, however far off that is
    fog.near = d + 1;
    fog.far = d + 19;
    const c = Math.cos(pitch);
    camera.position.set(eye.look.x.x + Math.sin(yaw) * c * d, eye.look.y.x + Math.sin(pitch) * d + shake.x * 0.05, eye.look.z.x + Math.cos(yaw) * c * d);
    camera.lookAt(eye.look.x.x, eye.look.y.x + shake.x * 0.03, eye.look.z.x);
    camera.setViewOffset(W, H, -eye.sx.x, -eye.sy.x, W, H);
    camera.updateMatrixWorld();
  };

  /* ——— the crown ——— */
  const cr = {
    at: new Spring3(0, 6.2, -5.4, 3, 1),
    /** on someone's head: it goes where they go */
    on: null as Person | null,
    fly: null as { from: THREE.Vector3; to: Person | null; spot: THREE.Vector3; u: number; long: number; high: number; turns: number; flips: number; done?: () => void } | null,
    spin: 0,
    speed: 0,
    tilt: new Spring(0, 0, 3, 0.2),
    size: new Spring(1, 1, 3, 0.7),
    flip: 0,
  };
  const V = new THREE.Vector3();
  const V2 = new THREE.Vector3();
  const headOf = (p: Person, out: THREE.Vector3) => {
    p.head(out);
    out.y += 0.0;
    return out;
  };
  /** over to someone's head in an arc */
  const flyTo = (p: Person, long: number, high: number, turns = 1, flips = 0, done?: () => void) => {
    const from = crown.position.clone();
    cr.on = null;
    cr.fly = { from, to: p, spot: new THREE.Vector3(), u: 0, long: calm ? 0.001 : long, high, turns, flips, done };
  };
  const wear = (p: Person | null) => {
    for (const x of people.values()) x.crowned(x === p);
    cr.on = p;
    cr.fly = null;
    if (p) p.hat("none");
  };
  /** back over the throne, on its own */
  const hang = (now = false) => {
    cr.on = null;
    cr.fly = null;
    for (const x of people.values()) x.crowned(false);
    if (!now) {
      cr.at.set(crown.position.x, crown.position.y, crown.position.z);
      cr.at.tune(0.9, 0.9);
    }
    cr.at.to(0, DAIS.y + SEAT_CROWN, DAIS.z + 0.15);
    if (now) cr.at.set(cr.at.x.to, cr.at.y.to, cr.at.z.to);
  };
  const SEAT_CROWN = 1.35;

  /* ——— the cloud: whoever's crowned is lifted over the others' heads, and rides it to the throne ——— */
  const ride = { who: null as Person | null, at: new Spring3(0, 0, 0, 1.5, 0.66), size: new Spring(0, 0, 2.4, 0.6) };
  const lift = (p: Person) => {
    const { x, y, z } = p.root.position;
    ride.who = p;
    ride.at.set(x, y, z);
    ride.at.tune(1.5, 0.66);
    ride.at.to(x, y + 0.9, z);
    ride.size.set(0.1);
    ride.size.to = 1;
  };
  const alight = () => {
    ride.who = null;
    ride.size.to = 0;
  };

  /* ——— scripts ——— */
  let script: Script | null = null;
  let wait = 0;
  const run = (s: Script) => {
    script = s;
    wait = 0;
    pump(0);
  };
  const pump = (dt: number) => {
    if (!script) return;
    wait -= dt;
    let guard = 0;
    while (script && wait <= 0 && guard++ < 60) {
      const r: IteratorResult<number, void> = script.next();
      if (r.done) {
        script = null;
        return;
      }
      // with reduced motion a script is only its pictures: a beat each, nothing flies
      wait += calm ? Math.min(r.value, 0.05) : r.value;
    }
  };

  let now: Show | null = null;
  let energy = 0;
  let hopAt = 0;
  let lastHop = "";
  let slots: Slip[] = [];

  const listed = () => order.map((g) => people.get(g.id)!).filter(Boolean);
  const other = (p: Person) => listed().filter((x) => x !== p);

  /** everyone who has no part in it, in line either side of the carpet, looking where it's happening */
  const attend = (who: Person[], act: Act, look: [number, number], o2: { quick?: number; wait?: number; mood?: Parameters<Person["act"]>[1]; settle?: boolean } = {}) => {
    const s = lines(who.length, wide);
    who.forEach((p, i) => {
      const q = s[i];
      const far = p.root.position.distanceTo(V.set(q.x, q.y, q.z));
      if (o2.settle || calm) p.at(q.x, q.y, q.z);
      else if (far > 0.05) p.go(q.x, q.y, q.z, { wait: (o2.wait ?? 0) + i * 0.045, quick: o2.quick ?? 1.25 });
      p.act(act, o2.mood);
      p.turn(Math.atan2(look[0] - q.x, look[1] - q.z), o2.settle);
      p.grow(1);
    });
  };
  const holdings = (has: string[]) => {
    for (const p of listed()) p.holds(has.includes(p.id));
  };

  const cupUp = new Spring(1, 1, 1.5, 0.75);
  const cupTo = (up: boolean, quiet = false) => {
    if (cupUp.to === (up ? 1 : 0)) return;
    cupUp.to = up ? 1 : 0;
    cupUp.freq = up ? 1.7 : 2;
    cupUp.damp = up ? 0.72 : 1;
    if (calm || quiet) cupUp.set(cupUp.to);
  };

  const dark = (to: number, sign: boolean, settle = false) => court.light(to, sign, settle || calm);

  /* ——— each moment ——— */

  const cupShot = (): Shot => (wide > 0.55 ? { x: 0, y: 1.72, z: 2.2, yaw: 0, pitch: 0.17, w: 4.4, h: 3.5 } : { x: 0, y: 1.6, z: CUP_Z, yaw: 0, pitch: 0.19, w: 2.95, h: 3.0 });

  const setCup = (s: Extract<Show, { at: "cup" }>, was: Show | null) => {
    const fresh = was?.at !== "cup" || was.key !== s.key;
    const first = !was;
    dark(0.62, false, first);
    if (fresh) {
      confetti.clear();
      hang(first);
      cr.size.to = 1;
      cr.speed = 0.5;
      for (const b of beams) {
        b.k.to = 0;
        b.follow = null;
      }
      cupTo(true, first);
      deal.clear();
      // (coming up behind the drawn court, whose slips are in already, these are too)
      deal.fill(s.total, s.gone, !first);
      frame(cupShot(), 0.75, first);
      for (const p of listed()) {
        p.hat("own", first);
        p.raise(null);
      }
    } else if (s.total !== was.total) {
      // one more sat down (or got up): the slips are for whoever's here now
      deal.fill(s.total, s.gone, true, was.total);
    }
    // the ones already gone
    for (const g of s.gone) deal.take(g);
    holdings(s.has);
    const who = listed();
    const spots = lines(who.length, wide);
    who.forEach((p, i) => {
      if (late.has(p.id)) return;
      const q = spots[i];
      const mine = p.id === s.turn;
      const x = mine ? (q.x < 0 ? -1 : 1) * mix(1.2, 1.6, wide) : q.x;
      const z = mine ? CUP_Z - mix(0.5, 0.5, wide) : q.z;
      if (first || calm) p.at(x, 0, z);
      else if (Math.hypot(p.root.position.x - x, p.root.position.z - z) > 0.05 || p.going) p.go(x, 0, z, { quick: mine ? 1.5 : 1.3, wait: fresh ? 0.1 + i * 0.05 : mine ? 0.12 : 0 });
      p.act(mine ? "eager" : s.turn === null && !s.has.includes(p.id) ? "eager" : "stand", mine ? "up" : undefined);
      p.turn(Math.atan2(0 - x, mine ? 9 - z : CUP_Z + 1.4 - z), first);
      p.grow(1);
    });
  };

  const setGuess = (first: boolean) => {
    const who = listed();
    cupTo(false);
    dark(0.3, false, first);
    deal.clear();
    holdings([]);
    const spots = photo(who.length, wide);
    who.forEach((p, i) => {
      const q = spots[i];
      if (first || calm) p.at(q.x, q.y, q.z);
      else p.go(q.x, q.y, q.z, { wait: 0.12 + i * 0.05, quick: 1.35 });
      p.act("gaze", "up");
      p.turn(0, first);
      p.hat("own", first);
      p.raise(null);
    });
    const box = photoSize(who.length, wide);
    const deep = box.near - box.far;
    const pitch = mix(0.27, 0.2, wide) + (deep > 3 ? 0.08 : 0);
    frame({ x: 0, y: 1.28 + deep * 0.1, z: (box.near + box.far) / 2, yaw: 0, pitch, w: Math.max(3.1, box.w + 0.3), h: 2.7 + deep * 0.42 }, 0.7, first);
    energy = 0;
    hopAt = 0.75;
    cr.speed = 3;
    cr.size.to = 1.06;
  };

  function* landing(king: Person): Script {
    // a last run round the heads, slower and slower
    const who = listed();
    const rest = who.filter((p) => p !== king);
    const gaps = [0.15, 0.17, 0.2, 0.25, 0.32, 0.42];
    let last = lastHop;
    if (!calm)
      for (let i = 0; i < gaps.length; i++) {
        const pool = who.filter((p) => p.id !== last && (i < gaps.length - 1 || p !== king));
        const p = i === gaps.length - 1 && rest.length ? rest.filter((x) => x.id !== last)[Math.floor(Math.random() * Math.max(1, rest.filter((x) => x.id !== last).length))] ?? rest[0] : pool[Math.floor(Math.random() * pool.length)];
        last = p.id;
        flyTo(p, gaps[i] * 0.9, 0.35 + i * 0.09, 0.5);
        yield gaps[i] * 0.9;
        o.cue("hop", i / gaps.length);
        p.bump(0.7);
        p.feel("wow");
        yield gaps[i] * 0.1;
      }
    // it seems to have chosen
    if (!calm && rest.length) {
      cr.tilt.v = 5;
      yield 0.55;
    }
    flyTo(king, 0.62, 1.7, 2);
    o.cue("whirl");
    for (const p of who) if (p !== king) p.lookAt(king.root.position.x, king.root.position.z + 1.2);
    yield 0.62;
    wear(king);
    king.bump(1.5);
    king.act(calm ? "cheer" : "hail", "wow");
    if (!calm) lift(king);
    shake.v += 26;
    headOf(king, V);
    shocks.hit(V.x, 0, V.z, HUE.honey, 1.5);
    confetti.burst(V, 90, 1, 1);
    beams[0].follow = king;
    beams[0].wide = 1.7;
    beams[0].k.to = 1;
    dark(0.8, false);
    o.cue("land");
    who.forEach((p) => p !== king && p.act("stand", "wow"));
    frame({ ...shot, x: king.root.position.x * 0.6, y: 1.72, z: king.root.position.z, pitch: 0.16, w: wide > 0.55 ? 5.6 : 2.9, h: 3.1 }, 1);
    yield 0.75;
    king.feel("happy");
    who.forEach((p) => p !== king && p.act("clap", "giggle"));
    yield 0.85;
    // up the carpet to the throne
    const line = other(king);
    attend(line, "stand", [0, -4], { quick: 1.5 });
    frame(throneShot(), 0.5);
    beams[0].k.to = 0.55;
    ride.at.tune(0.9, 0.94);
    ride.at.to(0, DAIS.y + 0.72, DAIS.z + 1.35);
    king.turn(0);
    if (!calm) o.cue("ride");
    yield 0.75;
    king.act("stand", "proud");
    yield 0.63;
    // off it, and onto the seat
    alight();
    king.go(THRONE.x, THRONE.y, THRONE.z, { quick: 1.1, high: 0.5, hops: 1 });
    yield 0.3;
    yield* seated(king);
    o.onDone("crown");
  }

  const throneShot = (): Shot => (wide > 0.55 ? { x: 0, y: 2.5, z: DAIS.z, yaw: 0, pitch: 0.045, w: 7, h: 4.5 } : { x: 0, y: 2.62, z: DAIS.z, yaw: 0, pitch: 0.04, w: 3.7, h: 4.3 });

  function* seated(king: Person): Script {
    king.at(THRONE.x, THRONE.y, THRONE.z);
    king.turn(0);
    king.act("sit", "proud");
    king.bump(1.2);
    king.grow(1.12);
    shake.v += 12;
    shocks.hit(0, DAIS.y, DAIS.z + 1, HUE.gold, 1.2, 0.7);
    o.cue("sit");
    yield 0.12;
    dark(1, true);
    o.cue("neon");
    beams[0].k.to = 0.32;
    beams[0].follow = null;
    beams[0].at.to(0, DAIS.y, DAIS.z + 0.3);
    beams[0].wide = 2.3;
    for (const p of other(king)) p.act("bow", "blink");
    confetti.burst(V.set(0, 3.6, DAIS.z + 0.4), 50, 0.8, 1.5);
    yield 1.5;
    for (const p of other(king)) p.act("stand");
  }

  /** the king on the throne, everyone in line, no show of it */
  const enthroned = (king: Person, settle: boolean) => {
    cupTo(false, settle);
    deal.clear();
    dark(1, true, settle);
    wear(king);
    cr.size.to = 1.06;
    if (settle || calm) king.at(THRONE.x, THRONE.y, THRONE.z);
    else king.go(THRONE.x, THRONE.y, THRONE.z, { quick: 1.5 });
    king.turn(0, settle);
    king.act("sit", "proud");
    king.grow(1.12, settle);
    holdings([]);
  };

  const setOrder = (king: Person, settle: boolean) => {
    enthroned(king, settle);
    attend(other(king), "stand", [0, -3], { settle, mood: "worried" });
    beams.forEach((x, i) => {
      x.k.to = i ? 0 : 0.32;
      x.follow = null;
    });
    beams[0].at.to(0, DAIS.y, DAIS.z + 0.3);
    beams[0].wide = 2.3;
    for (const p of listed()) p.raise(null);
    frame(throneShot(), 0.6, settle);
  };

  // (who's called has to show, names and all: this one never runs on under the edict)
  /** (with three out front it's taken from a little to one side: the king shows between two of them, and not behind the middle one's slip) */
  const callShot = (n: number): Shot => {
    const yaw = n > 2 ? mix(0.12, 0.15, wide) : 0;
    if (n > 3) return { x: 0.06, y: wide > 0.55 ? 1.2 : 1.04, z: 2.1, yaw, pitch: 0.12, w: Math.max(wide > 0.55 ? 5.6 : 3.75, (n - 1) * between(n, wide) + 1.4), h: wide > 0.55 ? 3.35 : 3.3, least: 0.2 };
    if (wide > 0.55) return { x: 0, y: 1.2, z: 1.9, yaw, pitch: 0.11, w: 5.6, h: 3.35, least: 0.2 };
    // (a touch to the left: 留影's button hangs at the right, where the last one holds their slip up)
    return { x: n > 2 ? 0.06 : n > 1 ? 0.1 : 0, y: n > 2 ? 1.04 : 1.08, z: 2.3, yaw, pitch: 0.13, w: n > 2 ? 3.75 : n > 1 ? 3.15 : 3.05, h: n > 2 ? 3.3 : 3.2, least: 0.2 };
  };

  /** everyone out on the carpet, as for a photograph */
  const allShot = (n: number): Shot => {
    const at = everyone(n, wide);
    const near = Math.max(...at.map((p) => p.z));
    const far = Math.min(...at.map((p) => p.z));
    return { x: 0, y: 1.2 + (near - far) * 0.12, z: (near + far) / 2, yaw: 0, pitch: mix(0.25, 0.18, wide) + (near - far > 3 ? 0.06 : 0), w: Math.max(wide > 0.55 ? 5.6 : 3.4, photoSize(Math.max(1, n - 1), wide).w + 0.4), h: 2.9 + (near - far) * 0.4, least: 0.2 };
  };
  const shotOf = (s: Extract<Show, { at: "call" }>) => (s.all ? allShot(s.called.length) : callShot(s.called.length));

  function* calling(king: Person, s: Extract<Show, { at: "call" }>, settle: boolean): Script {
    const all = !!s.all;
    const called = [...s.called].sort((a, b) => (all ? Number(b.id === s.king) - Number(a.id === s.king) : 0)).map((c) => ({ ...c, p: people.get(c.id) })).filter((c): c is Summoned & { p: Person } => !!c.p);
    const spots = all ? everyone(Math.max(1, called.length), wide) : front(called.length, wide);
    const rest = other(king).filter((p) => !called.some((c) => c.p === p));
    const over = s.danced || !!s.won;
    const glad = (id: string) => (s.won ? s.won.includes(id) : !!s.danced);
    if (settle || calm) {
      enthroned(king, true);
      frame(shotOf(s), 0.7, true);
      attend(rest, "stand", [0, 2.5], { settle: true });
      called.forEach((c, i) => {
        c.p.at(spots[i].x, 0, spots[i].z);
        c.p.turn(0, true);
        c.p.grow(1, true);
        c.p.act(glad(c.id) ? "cheer" : s.won ? "sulk" : "stand", glad(c.id) ? "happy" : s.won ? "sad" : all ? "happy" : c.p === king ? "wow" : "worried");
        c.p.raise(all || over ? null : slipOf(c.n, i));
      });
      for (const b of beams) {
        b.k.to = 0;
        b.follow = null;
        b.wide = called.length > 4 ? 2.3 : 1.5;
      }
      called.forEach((c, i) => {
        const b = all ? undefined : lamp(i, called.length);
        if (!b) return;
        b.k.to = 1;
        b.follow = c.p;
      });
      if (over)
        for (const p of rest) {
          const theirs = !!s.won && glad(p.id);
          p.act(theirs ? "cheer" : "clap", theirs ? "happy" : "giggle");
        }
      o.onDone("call");
      if (!over) return;
      // (a bow for the ones who danced, and the king makes up his mind)
      yield 3.4;
      for (const c of called) c.p.act("stand", glad(c.id) ? "happy" : "sad");
      for (const p of rest) p.act("stand", "giggle");
      return;
    }
    king.act("command", "shout");
    // (heard as it touches the silk: kg-slam in king.css)
    yield (s.lag ?? 0) + 0.2;
    o.cue("seal");
    shake.v += 14;
    for (const p of other(king)) p.act("scared", "worried");
    frame(wide > 0.55 ? { x: 0, y: 1.75, z: 0.2, yaw: 0, pitch: 0.12, w: 7.4, h: 3.9 } : { x: 0, y: 1.9, z: 0.2, yaw: 0, pitch: 0.13, w: 4.6, h: 4.6 }, 0.75);
    yield 0.5 + (s.wait ?? 0);
    if (all) {
      // nobody to look for: the lights come up and out they all run, the king down from the throne to lead them
      dark(1, true);
      for (const b of beams) b.k.to = 0;
      o.cue("found");
      frame(shotOf(s), 0.8);
      called.forEach((c, i) => {
        const far = c.p === king;
        c.p.grow(1);
        c.p.act("stand", "wow");
        c.p.go(spots[i].x, 0, spots[i].z, { quick: 1.35, high: far ? 0.9 : 0.55, hops: far ? 5 : undefined, wait: far ? 0 : 0.1 + i * 0.05, done: () => i < 4 && o.cue("step", 1) });
        c.p.turn(0);
      });
      yield 1.5;
      for (const c of called) c.p.act("cheer", "happy");
      yield 0.7;
      for (const c of called) c.p.act("stand", "happy");
      o.onDone("call");
      return;
    }
    // the lamps go looking
    const line = other(king);
    const hunters = beams.slice(0, Math.max(1, Math.min(3, called.length)));
    dark(0.16, true);
    hunters.forEach((b, i) => {
      b.k.to = 0.95;
      b.follow = null;
      b.wide = 1.35;
      b.at.tune(1.5, 0.86);
      const p = line[i % Math.max(1, line.length)] ?? king;
      b.at.set(p.root.position.x, 0, p.root.position.z);
    });
    o.cue("beam");
    let seen = "";
    for (let i = 0; i < 5; i++) {
      hunters.forEach((b, j) => {
        const p = line[Math.floor(Math.random() * line.length)] ?? king;
        if (!j && p.id === seen) return;
        if (!j) seen = p.id;
        b.at.to(p.root.position.x, p.root.position.y, p.root.position.z);
        p.feel("wow");
      });
      o.cue("step", i / 5);
      yield 0.24 + i * 0.045;
    }
    // and find them
    called.forEach((c, i) => {
      const b = lamp(i, called.length);
      if (!b) return;
      b.follow = c.p;
      if (called.length > 4) b.wide = 2.3;
      b.at.tune(3, 0.8);
      c.p.act("stand", "wow");
      c.p.bump(1.4);
    });
    o.cue("found");
    yield 0.5;
    frame(shotOf(s), 0.8);
    attend(rest, "clap", [0, 2.6], { quick: 1.4, mood: "giggle" });
    called.forEach((c, i) => {
      c.p.grow(1);
      const far = c.p === king;
      c.p.go(spots[i].x, 0, spots[i].z, { quick: 1.35, high: far ? 0.9 : 0.55, hops: far ? 5 : undefined, wait: i * 0.12, done: () => o.cue("step", 1) });
      c.p.turn(0);
    });
    yield called.some((c) => c.p === king) ? 1.25 : 0.72;
    dark(0.85, true);
    for (let i = 0; i < called.length; i++) {
      const c = called[i];
      c.p.act("stand", c.p === king ? "dizzy" : i ? "sad" : "worried");
      c.p.raise(slipOf(c.n, i));
      tagged.add(c.p.id);
      c.p.bump(0.8);
      o.cue("flip", 1);
      yield 0.2;
    }
    named = true;
    yield 0.35;
    if (!called.some((c) => c.p === king)) king.act("sit", "giggle");
    rest.forEach((p) => p.act("stand", "giggle"));
    o.onDone("call");
  }

  function* tossing(king: Person, rebel: Person, wins: boolean, wait: number): Script {
    const rest = listed().filter((p) => p !== king && p !== rebel);
    cupTo(false);
    dark(0.55, true);
    attend(rest, "gaze", [0, 2.5], { quick: 1.5, mood: "up" });
    for (const p of listed()) p.raise(null);
    const L = wide > 0.55 ? 1.35 : 1.0;
    king.grow(1);
    king.go(-L, 0, 2.5, { quick: 1.5 });
    rebel.go(L, 0, 2.5, { quick: 1.5 });
    king.act("duel", "grit");
    rebel.act("duel", "grit");
    king.turn(0.55);
    rebel.turn(-0.55);
    frame({ x: 0, y: 1.95, z: 2.4, yaw: 0, pitch: 0.06, w: wide > 0.55 ? 5.4 : 3.2, h: 3.9 }, 0.9);
    beams.forEach((b, i) => {
      b.k.to = i < 2 ? 0.8 : 0;
      b.follow = i === 0 ? king : i === 1 ? rebel : null;
      b.wide = 1.4;
    });
    yield calm ? 0 : 0.85 + wait;
    // up it goes
    wear(null);
    cr.on = null;
    const top = new THREE.Vector3(0, 3.5, 2.5);
    cr.fly = { from: crown.position.clone(), to: null, spot: top, u: 0, long: calm ? 0.001 : 0.62, high: 0.5, turns: 1, flips: 3 };
    o.cue("toss");
    king.act("gaze", "up");
    rebel.act("gaze", "up");
    yield 0.62;
    cr.at.set(top.x, top.y, top.z);
    cr.at.to(top.x, top.y - 0.12, top.z);
    cr.at.tune(1.4, 0.6);
    cr.speed = 16;
    yield 0.46;
    const w = wins ? rebel : king;
    const l = wins ? king : rebel;
    flyTo(w, 0.4, 0.25, 1, 2);
    yield 0.4;
    wear(w);
    cr.speed = 0;
    w.bump(1.5);
    w.act("cheer", "happy");
    l.act("sulk", "sad");
    shake.v += 20;
    shocks.hit(w.root.position.x, 0, w.root.position.z, HUE.honey, 1.3);
    headOf(w, V);
    confetti.burst(V, 70, 1, 0.8);
    beams[0].follow = w;
    beams[1].k.to = 0;
    beams[0].k.to = 1;
    o.cue("catch", wins ? 1 : 0);
    rest.forEach((p) => p.act(wins ? "cheer" : "clap", wins ? "happy" : "giggle"));
    yield 1.1;
    rest.forEach((p) => p.act("clap", "giggle"));
    o.onDone("toss");
  }

  function* cheering(king: Person): Script {
    confetti.burst(V.set(-1.2, 1.4, 2.4), 45, 0.95, 0.8);
    confetti.burst(V.set(1.2, 1.4, 2.4), 45, 0.95, 0.8);
    for (const p of listed()) p.act("cheer", "happy");
    if (king.root.position.y > 1) king.act("cheer", "happy");
    o.cue("catch", 0.5);
    yield 1.15;
    o.onDone("cheer");
  }

  /** a slip for someone to hold up: its number to the room */
  const slipOf = (n: number, i: number) => {
    let s = slots[i];
    if (!s) {
      s = deal.slips.one(true);
      slots[i] = s;
    }
    s.show(n);
    return s;
  };

  const show = (s: Show) => {
    const was = now;
    now = s;
    script = null;
    const find = (id: string) => people.get(id) ?? listed()[0];
    if (s.at !== "cup") deal.allow(false);
    if (s.at !== "crown" && s.at !== "toss") cr.fly = null;
    if (s.at !== "crown") alight();
    switch (s.at) {
      case "cup":
        return setCup(s, was);
      case "guess":
        return setGuess(!was);
      case "crown": {
        const k = find(s.king);
        if (!k) return;
        if (!was) setOrder(k, true);
        else if (was.at === "guess" || was.at === "cup") {
          if (was.at === "cup") setGuess(false);
          run(landing(k));
        }
        return;
      }
      case "order": {
        const k = find(s.king);
        if (k) setOrder(k, !was);
        return;
      }
      case "call": {
        const k = find(s.king);
        if (!k) return;
        const again = was?.at === "call" || was?.at === "toss" || was?.at === "cheer";
        named = !was || again || calm;
        if (was?.at === "toss") {
          // back from the toss: they stand where they stood
          wear(k);
          beams.forEach((b) => (b.follow = null));
        }
        run(calling(k, s, !was || again));
        return;
      }
      case "toss": {
        const k = find(s.king);
        const r = find(s.rebel);
        if (k && r && k !== r) run(tossing(k, r, s.wins, s.wait ?? 0));
        return;
      }
      case "cheer": {
        const k = find(s.king);
        if (k) run(cheering(k));
        return;
      }
    }
  };

  /* ——— the names ——— */
  const tagOf = new Map<string, HTMLElement>();
  const tagged = new Set<string>();
  /** who's called goes by name once the lamps have found them, not while they're still looking */
  let named = false;
  let room = 0;
  const putTags = () => {
    // (side by side at the front, a long name gives way to its neighbour's)
    const n = now?.at === "call" && !now.all ? now.called.length : 0;
    const most = n > 1 ? Math.round(between(n, wide) * (focal() / eye.dist.x) * 0.94) : 0;
    if (Math.abs(most - room) > 1) {
      room = most;
      for (const el of tagOf.values()) el.style.maxWidth = room ? `${room}px` : "";
    }
    for (const [id, el] of tagOf) {
      const on = tagged.has(id);
      const p = people.get(id);
      if (!on || !p) {
        if (el.dataset.on) delete el.dataset.on;
        continue;
      }
      V.set(p.root.position.x, p.root.position.y - 0.1, p.root.position.z + 0.45).project(camera);
      const x = ((V.x + 1) / 2) * W;
      const y = ((1 - V.y) / 2) * H;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateX(-50%)`;
      if (!el.dataset.on) el.dataset.on = "1";
    }
  };
  const wantTags = () => {
    tagged.clear();
    if (!now) return;
    if (now.at === "call" && named && !now.all) now.called.forEach((c) => tagged.add(c.id));
    if (now.at === "toss") {
      tagged.add(now.king);
      tagged.add(now.rebel);
    }
    if (now.at === "cup" && now.turn) tagged.add(now.turn);
    if (now.at === "cup") for (const id of late.keys()) tagged.add(id);
  };

  /* ——— every frame ——— */
  let t = 0;
  const from = new THREE.Vector3();
  const step = (dt: number) => {
    t += dt;
    pump(dt);
    for (const s of [eye.look.x, eye.look.y, eye.look.z, eye.yaw, eye.pitch, eye.dist, eye.sx, eye.sy]) s.step(dt);
    shake.step(dt);
    if (calm) shake.set(0);
    // slowly up from the dark while the crown goes round, by how hard they drum
    if (now?.at === "guess" && !calm) {
      energy = Math.max(0, energy - dt * 0.55);
      hopAt -= dt;
      cr.speed = mix(2.5, 11, clamp(energy));
      if (hopAt <= 0 && people.size) {
        const who = listed().filter((p) => p.id !== lastHop);
        const p = who[Math.floor(Math.random() * who.length)];
        if (p) {
          lastHop = p.id;
          const gap = mix(0.52, 0.155, clamp(energy));
          flyTo(p, gap * 0.92, mix(0.75, 0.3, clamp(energy)), 0.5, 0, () => {
            p.bump(0.5 + energy * 0.4);
            o.cue("hop", clamp(energy));
          });
          hopAt = gap;
          for (const q of who) q.feel(p.root.position.x > q.root.position.x + 0.4 ? "right" : p.root.position.x < q.root.position.x - 0.4 ? "left" : "up");
          p.feel("wow");
        }
      }
      court.light(0.3 + energy * 0.25, false);
    }
    const c = cupUp.step(dt);
    cup.visible = c > 0.02;
    cup.position.y = (c - 1) * 2.9;
    for (const [id, left] of late) {
      if (left > dt && now?.at === "cup") {
        late.set(id, left - dt);
        continue;
      }
      // hello said: into the line
      late.delete(id);
      if (now?.at === "cup") setCup(now, now);
      wantTags();
    }
    ride.size.step(dt);
    cloud.visible = ride.size.x > 0.03;
    if (cloud.visible) {
      ride.at.step(dt);
      const { x, y, z } = ride.at;
      const bob = Math.sin(t * 2.7) * 0.025;
      cloud.position.set(x.x, y.x + bob, z.x);
      cloud.scale.setScalar(ride.size.x);
      cloud.rotation.set(clamp(z.v * 0.03, -0.12, 0.12), 0, clamp(x.v * -0.05, -0.14, 0.14));
      ride.who?.at(x.x, y.x + bob, z.x);
    }
    // (whoever sent the order isn't left in the dark while the lamps are on somebody else)
    const boss = now?.at === "call" || now?.at === "cheer" ? now.king : "";
    for (const p of people.values()) {
      p.lit(p.id === boss && p.root.position.z < DAIS.z + 2);
      p.step(dt, t, calm);
    }
    // the crown
    cr.size.step(dt);
    cr.tilt.step(dt);
    if (cr.fly) {
      const f = cr.fly;
      f.u = Math.min(1, f.u + dt / f.long);
      if (f.to) headOf(f.to, f.spot);
      const u = f.to ? f.u : outCubic(f.u);
      crown.position.lerpVectors(f.from, f.spot, u);
      crown.position.y += f.high * 4 * f.u * (1 - f.u);
      cr.spin += (dt / f.long) * f.turns * Math.PI * 2;
      cr.flip = f.flips ? ease(f.u) * f.flips * Math.PI * 2 : 0;
      if (f.u >= 1) {
        cr.fly = null;
        cr.flip = 0;
        if (f.to) cr.on = f.to;
        f.done?.();
      }
    } else if (cr.on) {
      headOf(cr.on, crown.position);
      // it straightens itself out to face the front
      const turn = Math.PI * 2;
      cr.spin = ((cr.spin % turn) + turn) % turn;
      if (cr.spin > Math.PI) cr.spin -= turn;
      if (now?.at !== "guess") cr.spin *= Math.exp(-dt * 7);
    } else {
      cr.at.step(dt);
      crown.position.set(cr.at.x.x, cr.at.y.x + (calm ? 0 : Math.sin(t * 1.4) * 0.05), cr.at.z.x);
      cr.spin += dt * cr.speed;
    }
    crown.scale.setScalar(cr.size.x * (cr.on ? cr.on.root.scale.x : 1));
    crown.rotation.set(cr.flip + (cr.on ? cr.on.trunk.rotation.x : 0), cr.spin + (cr.on ? cr.on.root.rotation.y : 0), cr.tilt.x * 0.3 + (cr.on ? cr.on.trunk.rotation.z : 0));
    keyAt.step(dt);
    key.target.position.set(keyAt.x.x, keyAt.y.x, keyAt.z.x);
    key.position.set(keyAt.x.x + 2.6, keyAt.y.x + 8.6, keyAt.z.x + 8.6);
    aim(t);
    deal.step(dt);
    court.step(dt, t, calm);
    beams.forEach((b, i) => {
      if (b.follow) {
        const { x, y, z } = b.follow.root.position;
        b.at.to(x, y, z);
      }
      b.at.step(dt);
      b.k.step(dt);
      from.set((i % 2 ? 1 : -1) * mix(1.7, 4.2, wide) * (i === 2 ? 0.1 : 1), 8.4, 3.4);
      V2.set(b.at.x.x, b.at.y.x, b.at.z.x);
      // (on somebody at the front it's behind them; on the throne it's in front of it)
      b.b.set(b.k.x, from, V2, b.wide, camera, 1.2 * clamp((b.at.z.x - DAIS.z) / 5));
    });
    confetti.step(dt);
    shocks.step(dt);
    putTags();
  };

  return {
    scene,
    camera,
    step,
    deal,
    render: () => renderer.render(scene, camera),
    size(w: number, h: number) {
      W = Math.max(1, w);
      H = Math.max(1, h);
      wide = clamp((W / H - 0.62) / 0.95);
      camera.aspect = W / H;
      camera.fov = lens();
      camera.updateProjectionMatrix();
      renderer.setSize(W, H, false);
      court.spread(wide);
      if (now) {
        // everyone to the places this shape of picture has
        const s = now;
        if (s.at === "cup") setCup(s, s);
        frame(s.at === "cup" ? cupShot() : s.at === "order" || s.at === "crown" ? throneShot() : s.at === "call" ? shotOf(s) : shot, 1, true);
      }
    },
    inset(i: { t: number; r: number; b: number; l: number }, at = false) {
      if (i.t === inset.t && i.r === inset.r && i.b === inset.b && i.l === inset.l) return;
      inset = i;
      frame(shot, 0.9, at);
    },
    guests(list: Guest[]) {
      const before = order.map((g) => g.id).join();
      order = list;
      const here = new Set(list.map((g) => g.id));
      for (const [id, p] of people)
        if (!here.has(id)) {
          scene.remove(p.root);
          p.dispose();
          people.delete(id);
          late.delete(id);
          if (ride.who === p) alight();
          tagOf.get(id)?.remove();
          tagOf.delete(id);
        }
      list.forEach((g, i) => {
        let p = people.get(g.id);
        if (!p) {
          p = makePerson(folk, g.id, i, g.wear);
          people.set(g.id, p);
          scene.add(p.root);
          const q = lines(list.length, wide)[i];
          p.at(q.x, 0, q.z);
          if (now?.at === "cup" && !calm) {
            // up it pops, across the cup from whoever's turn it is
            const turn = list.findIndex((x) => now!.at === "cup" && x.id === now!.turn);
            const side = turn % 2 === 1 ? -1 : 1;
            p.at(side * mix(1.2, 1.6, wide), 0, CUP_Z - 0.5);
            p.turn(-side * 0.2, true);
            p.grow(0.05, true);
            p.grow(1);
            p.act("cheer", "happy");
            // (whoever was still at it makes room)
            late.clear();
            late.set(g.id, 1.25);
          }
          const el = document.createElement("span");
          el.className = "kg-tag";
          o.tags.append(el);
          tagOf.set(g.id, el);
        }
        p.set(g.letter, g.color, !!g.away);
        const el = tagOf.get(g.id)!;
        el.textContent = g.name;
        el.style.setProperty("--who", g.color);
      });
      // the lines close up, or make room
      if (now?.at === "cup" && before !== list.map((g) => g.id).join()) setCup(now, now);
      wantTags();
    },
    show(s: Show) {
      show(s);
      wantTags();
    },
    /** someone hits the drum: everyone jumps a little, the crown goes faster */
    drum(k = 0.12) {
      energy = clamp(energy + k, 0, 1.25);
      if (calm) return;
      shake.v += 5;
      for (const p of people.values()) p.bump(0.22);
    },
    get energy() {
      return energy;
    },
    /** what's in hand goes to whoever drew it */
    handOver(id: string, done: () => void) {
      const p = people.get(id);
      if (!p) {
        deal.clear();
        done();
        return;
      }
      p.act("cheer", "happy");
      const to = new THREE.Vector3();
      deal.stow(
        () => p.hand.getWorldPosition(to),
        () => {
          p.holds(true);
          p.bump(0.8);
          deal.clear();
          done();
        },
      );
    },
    lost: () => renderer.getContext().isContextLost(),
    /**
     * A photograph of what's on this moment, in a shape of its own (the edict's picture): the camera
     * steps back to where that shape shows it all, one picture's taken, and it's back where it was
     * before the next frame. `tags`: whose name goes where in it.
     */
    picture(w: number, h: number, room: { t: number; r: number; b: number; l: number }): Still {
      const all = [eye.look.x, eye.look.y, eye.look.z, eye.yaw, eye.pitch, eye.dist, eye.sx, eye.sy, keyAt.x, keyAt.y, keyAt.z];
      const was = { W, H, wide, inset, shot, sharp: renderer.getPixelRatio(), all: all.map((q) => [q.x, q.v, q.to, q.freq] as const), jolt: shake.x };
      const film = (across: number, down: number, k: number, sharp: number) => {
        W = across;
        H = down;
        wide = k;
        camera.aspect = W / H;
        camera.fov = lens();
        camera.updateProjectionMatrix();
        renderer.setDrawingBufferSize(W, H, sharp);
      };
      film(w, h, 0, 1);
      inset = room;
      shake.x = 0;
      // (all of the slips they hold up, and a king who's one of them holds theirs over the crown)
      const s = now;
      if (s?.at === "call" && !s.all) {
        const n = s.called.length;
        const c = callShot(n);
        // (on a wide screen they stand further apart)
        const w = c.w + (n > 1 ? (between(n, was.wide) - between(n, 0)) * (n - 1) : 0);
        frame({ ...c, x: 0, w, ...(s.called.some((c) => c.id === s.king) ? { y: 1.36, h: 3.8 } : { y: 1.2, h: 3.4 }) }, 1, true);
      } else frame(shot, 1, true);
      aim(0);
      // (nobody's caught with their eyes shut)
      for (const p of people.values()) p.look();
      renderer.render(scene, camera);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")!.drawImage(renderer.domElement, 0, 0, w, h);
      const tags = [...tagged].flatMap((id) => {
        const p = people.get(id);
        const g = order.find((x) => x.id === id);
        if (!p || !g) return [];
        V.set(p.root.position.x, p.root.position.y - 0.1, p.root.position.z + 0.45).project(camera);
        return [{ name: g.name, color: g.color, x: ((V.x + 1) / 2) * w, y: ((1 - V.y) / 2) * h }];
      });
      film(was.W, was.H, was.wide, was.sharp);
      inset = was.inset;
      shot = was.shot;
      shake.x = was.jolt;
      all.forEach((q, i) => ([q.x, q.v, q.to, q.freq] = was.all[i]));
      aim(t);
      renderer.render(scene, camera);
      return { canvas, tags };
    },
    /** everything it will ever draw, made ready before it's seen */
    async ready() {
      const hid: THREE.Object3D[] = [];
      scene.traverse((x) => {
        if (!x.visible) {
          x.visible = true;
          hid.push(x);
        }
      });
      await renderer.compileAsync(scene, camera);
      for (const x of hid) x.visible = false;
    },
    dispose() {
      for (const p of people.values()) p.dispose();
      for (const el of tagOf.values()) el.remove();
      kit.dispose();
      renderer.dispose();
    },
  };
}
export type { Mark };
