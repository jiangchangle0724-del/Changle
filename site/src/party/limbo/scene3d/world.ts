import * as THREE from "three";
import type { Hour } from "../hours";
import type { Festive } from "../season";
import { makeBits } from "./bits";
import { CREW, makeCrew } from "./crew";
import { makeDirector, type Shot, type View } from "./director";
import type { Face } from "./faces";
import { makeFireworks } from "./fireworks";
import { makeFloat } from "./float";
import { DUCK, hatOn, press } from "./hats";
import { BAR_R, FACE, FALL_LAND_S, FWD, POLE_X, Z_BEFORE, advance, applyJoints, approach, barHeight, buildFigure, demoBack, fallTurn, jogging, makeParts, placesFor, planPass, roundTheStand, slantFor, standAt, standing, walkedOut, type FigurePose, type FigureState, type Joints, type Parts, type Pass, type Rig } from "./figure";
import { lookFor, type Look } from "./looks";
import { makePainter } from "./painter";
import { ELBOWS, PLINTH_H, STEP_DEEP, TOP, abreastFor, photo, round, steps, watching, type Place, type Step } from "./places";
import { HEAD, HEAD_Y } from "./shapes";
import { MASCOT, SKY, type ShotName } from "./shots";
import { BAR_LEN, makeStands, radial } from "./stands";
import { makeTags } from "./tags";
import { makeWater } from "./water";

/**
 * The limbo stage in 3D: a film of still water as far as the horizon, two stands and a bar of light,
 * and everybody playing. Built here from geometry, nothing downloaded but three.js itself. The React
 * side (Scene3D.tsx) owns the canvas and the frame loop; it tells this world what the game wants (the
 * bar's angle, who is where doing what, which shot, what colour the evening is) and this world gets
 * there: the bar drops with a bounce, people jog to their places, a miss knocks it, a pass goes by in
 * slow motion and lights it up.
 *
 * The canvas is see-through: the sky, the sun and the giant words behind everyone are the page's
 * (Backdrop.tsx), which is how a word can stand behind a person.
 */

/** Someone on the stage. `at`: under the bar, watching, in the group photo, or round (or as) the champion. */
export type FigureSpec = { id: string; name: string; mark?: string; color: string; seat: number; hair: number; at: "bar" | "crowd" | "photo" | "round" | "top"; sit?: boolean };

/** A poster's picture: its size, where the horizon and their feet are (pixels from its top), and whether everybody stays under the horizon, hands and crown too. */
export type Framing = { w: number; h: number; sky: number; foot: number; under: boolean };

export type Stats = {
  calls: number;
  tris: number;
  figures: number;
  crowd: number;
  bar: number;
  fps: number;
  shot: string;
  mirror: boolean;
  /** which way the camera looks (degrees) */
  yaw: number;
  /** the mascot: how it feels, and where it is on the canvas (null until its picture is here) */
  mascot: { mood: string; x: number; y: number } | null;
  /** how many of the fireworks' stars are in the sky */
  stars: number;
  /** (`px`, `py`: where their face is on the canvas; `way`: how long their way under the bar takes, in the stage's own seconds, 0 for whoever isn't on it) */
  people: { id: string; pose: string; since: number; lean: number; z: number; hipY: number; at: string; face: string; px: number; py: number; way: number }[];
};

export type World = {
  resize(w: number, h: number, dpr: number, view: View): void;
  /** The game's colour and the hour of the evening: it comes gradually, or it is that hour already (`now`). */
  light(gel: string, hour: Hour, now?: boolean): void;
  /** The whole picture turned to one colour (at the bar: the game's; too far: red), `k` of the way. */
  flood(color: string, k: number): void;
  /** The bar for this angle; it drops (or rises) into place unless `snap`. */
  setBar(angle: number, side: number, snap?: boolean): void;
  /** A moving bar: this frame's angle, straight to it. */
  swayBar(angle: number): void;
  /** Who is here, and where. */
  sync(figs: FigureSpec[]): void;
  /** What one of them is doing. A new "fail" knocks the bar (`full`: off its pegs), a new "pass" lights it. */
  pose(id: string, st: FigureState, full?: boolean): void;
  shot(name: ShotName, cut?: boolean): void;
  /** The picture has just jumped somewhere else (behind a wipe): everybody and everything is in place already, nobody jogs there. */
  cut(): void;
  /** Names over heads (the group photo, a table of phones). */
  names(on: boolean): void;
  /** A finger turning the picture (degrees), letting it go (degrees a second), and tapping someone (canvas pixels: whose id, or null). */
  drag(deg: number): void;
  release(speed: number): void;
  pick(x: number, y: number): string | null;
  /** The phone tipped to one side in somebody's hand (degrees): the picture leans round with it. */
  tip(deg: number): void;
  /** Someone jumps for joy where they are (their look was just changed, or a finger poked them); not in the middle of a lean. */
  hop(id: string): void;
  /** Paper and lanterns, for the champion; and fireworks, for a record and round New Year. */
  celebrate(on: boolean, fire?: boolean): void;
  /** Less to draw, for a phone that can't keep up: 0 everything, 1 no mirror image in the water. */
  plain(level: number): void;
  /** Where the horizon is now (canvas pixels from the top), and how far round the camera is (degrees). */
  horizon(): number;
  yaw(): number;
  /** One picture of everybody as they are at this moment, for a poster: handed to `take` on the stage's own canvas, which is back as it was by the time this returns. */
  still(frame: Framing, take: (picture: HTMLCanvasElement) => void): void;
  /** One frame at `t` seconds. */
  frame(t: number): Stats;
  dispose(): void;
};

const RAD = Math.PI / 180;
/** Where the mascot floats in each picture: how far to the side (-1 the left edge of what's free, 1 the right) and how far behind what the picture is about (metres; less than 0 is in front). */
const BY_THE_BAR: [number, number] = [0.46, 2];
const FLOATS: Record<ShotName, [side: number, deep: number]> = { photo: [0.72, -0.75], bar: BY_THE_BAR, ready: BY_THE_BAR, count: BY_THE_BAR, lean: BY_THE_BAR, fail: BY_THE_BAR, fall: BY_THE_BAR, pass: [0.5, 3.4], table: [-0.72, 4], top: [-0.62, -0.7] };
/** How far along the bar a body reaches either side of where it goes under (the slant allows for it: `slantFor`). */
const REACH = 0.45;
/** Which stand the way back goes round: the one away from the camera (it looks from +x). */
const BACK_STAND = -1;
/** How fast someone jogs to a new place (metres a second). */
const JOG = 2.9;
/** Somebody walking under the bar: how much of their way the picture goes with them. */
const ALONG = 0.72;
/** ...and when they come down half way, all of it, and this much further towards their feet (metres): they lie across the picture, and all of them is in it. */
const LYING = 0.3;
/** Going under the bar, alone on it, time runs this fast. */
const SLOW = 0.42;
/** How long a way under the bar of `time` seconds takes to go by at that (seconds, in steps of `dt`): a film has them out on a beat (film/film.ts). */
export function slowly(time: number, dt: number) {
  let rate = 1;
  let gone = 0;
  let t = 0;
  while (gone < time) {
    rate = pacing(rate, gone < time * 0.9, dt);
    gone += dt * rate;
    t += dt;
  }
  return t;
}
/** Time slowing down, or picking up again. */
const pacing = (rate: number, slow: boolean, dt: number) => rate + ((slow ? SLOW : 1) - rate) * Math.min(1, dt * (slow ? 9 : 5));
/** In the slow light of a pass and the red one of a fall: the paper's colours. */
const LAMPS = ["#ffc27a", "#ffa45c", "#ffd79a"];
const PAPER = ["#ff5fa2", "#ffb82e", "#31b9ff", "#4be38f", "#b072ff", "#ffffff"];
/** How far a season's hat stands up over the hair (metres): the camera goes up with it, so nobody's covers the word. */
const HAT_UP = { xmas: 0.12, nye: 0.19 };
/** How many fireworks go up for one celebration (about twelve seconds of them). */
const SHELLS = 13;

const bounceOut = (u: number) => {
  const n = 7.5625;
  const d = 2.75;
  if (u < 1 / d) return n * u * u;
  if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75;
  if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375;
  return n * (u -= 2.625 / d) * u + 0.984375;
};
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

type Walk = { at: number; time: number; path: (u: number) => { x: number; z: number; yaw: number; stride: number } };

type Figure = {
  spec: FigureSpec;
  look: Look;
  row: number; // its colours' row in the crew's table
  rig: Rig;
  state: FigureState;
  since: number; // when the pose began (seconds, the stage's own time)
  phase: number;
  cur: Joints;
  home: Place;
  /** how high what they stand on is (the champion's plinth) */
  lift: number;
  leaving: boolean;
  /** its way under the bar, planned as it sets off (figure.ts `planPass`) */
  pass: Pass | null;
  /** jogging to a new place */
  walk: Walk | null;
  step: number; // how many footfalls of the walk have rung in the water
  /** gone over backwards and hit the floor (the thud has been felt) */
  landed: boolean;
  /** which way it faces now */
  yaw: number;
  /** the hair at the back: its swing (radians from the head) and how fast that changes */
  swing: number;
  swingV: number;
  /** how far up their hat stands (1: all of it), under a bar */
  hat: number;
  /** when the next blink is, and a hop asked for (its start) */
  blink: number;
  hop: number;
  x: number;
  z: number;
};

/** `drawn`: painted flat on an ordinary canvas (painter.ts) instead of in 3D by the graphics chip; everything else is the same. */
export function createWorld(canvas: HTMLCanvasElement, opts: { gel: string; hour: Hour; reduced: boolean; drawn?: boolean; /** what the season has everybody wear */ festive?: Festive; /** something just went into the water (a back, or the bar), or a firework opened over it */ heard?: (what: "splash" | "plop" | "boom") => void }): World {
  const { reduced } = opts;
  const painter = opts.drawn ? makePainter(canvas) : null;
  const renderer = painter ? null : new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  if (renderer) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // (keeps the toys' colours as bright as they're painted)
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setClearColor(0x000000, 0);
    renderer.info.autoReset = false;
  }
  const scene = new THREE.Scene();
  const director = makeDirector(reduced);
  const { camera } = director;

  // ---- light: soft from the front, wherever the camera is; the sky from above and off the water; the evening from behind
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.55);
  const key = new THREE.DirectionalLight(0xffffff, 2.05);
  const back = new THREE.DirectionalLight(0xffffff, 1.5);
  scene.add(hemi, key, key.target, back, back.target);

  const water = makeWater();
  scene.add(water.mesh);
  const stands = makeStands();
  scene.add(stands.group);
  const bits = makeBits();
  scene.add(bits.group);
  const fire = makeFireworks(!!painter);
  scene.add(fire.mesh);
  const parts: Parts = makeParts();
  const crew = makeCrew(parts, opts.festive);
  scene.add(crew.group);
  const tags = makeTags(CREW, opts.gel);
  scene.add(tags.mesh);
  const float = makeFloat(() => undefined);
  scene.add(float.group);

  // a soft dark patch where each person's feet are, and one under the bar: they stand on the water, not over it
  const shadeTex = radial(96, [
    [0, "rgba(10,6,34,0.62)"],
    [0.45, "rgba(10,6,34,0.26)"],
    [1, "rgba(10,6,34,0)"],
  ]);
  const shadeGeo = new THREE.PlaneGeometry(1, 1);
  shadeGeo.rotateX(-Math.PI / 2);
  const shadeMat = new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false });
  const shades = new THREE.InstancedMesh(shadeGeo, shadeMat, CREW + 1);
  shades.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shades.frustumCulled = false;
  shades.renderOrder = -4;
  scene.add(shades);

  // the champion's plinth, down under the water until it's wanted, and the crown
  const plinth = new THREE.Group();
  const block = new THREE.CylinderGeometry(0.46, 0.5, PLINTH_H, 40);
  block.translate(0, PLINTH_H / 2, 0);
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x4a4488, roughness: 0.4, metalness: 0.2 });
  const hoop = new THREE.TorusGeometry(0.472, 0.014, 8, 48);
  hoop.rotateX(Math.PI / 2);
  hoop.translate(0, PLINTH_H - 0.02, 0);
  const hoopMat = new THREE.MeshBasicMaterial();
  plinth.add(new THREE.Mesh(block, blockMat), new THREE.Mesh(hoop, hoopMat));
  plinth.position.set(TOP.x, -PLINTH_H - 0.05, TOP.z);
  plinth.visible = false;
  scene.add(plinth);
  // the steps a big table's back rows stand on in the photo, under the water until they're wanted as well: a block and a lit edge each
  const stepGeo = new THREE.BoxGeometry(1, 1, STEP_DEEP);
  stepGeo.translate(0, -0.5, 0);
  const edgeGeo = new THREE.BoxGeometry(1, 0.022, 0.022);
  edgeGeo.translate(0, -0.011, STEP_DEEP / 2);
  const risers = [0, 1].map(() => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(stepGeo, blockMat), new THREE.Mesh(edgeGeo, hoopMat));
    group.visible = false;
    scene.add(group);
    return { group, for: null as Step | null };
  });
  /** How high somebody at the back of the photo stands just now: as high as the step has come up. */
  const stepAt = (up: number) => Math.max(0, risers.find((r) => r.for?.up === up)?.group.position.y ?? 0);
  const crown = makeCrown();
  crown.group.visible = false;
  crown.group.matrixAutoUpdate = false;
  scene.add(crown.group);

  // ---- colours
  const gel = new THREE.Color(opts.gel);
  let gelHex = opts.gel;
  let hour = opts.hour;
  // (what the lights are now, gliding to what the hour wants)
  const lit = { key: new THREE.Color(hour.key), above: new THREE.Color(hour.above), below: new THREE.Color(hour.below), rim: new THREE.Color(hour.rim), glitter: hour.glitter, back: new THREE.Color(hour.low) };
  const want = { key: lit.key.clone(), above: lit.above.clone(), below: lit.below.clone(), rim: lit.rim.clone(), glitter: hour.glitter, back: lit.back.clone() };
  const floodColor = new THREE.Color(opts.gel);
  let floodTo = 0;
  let floodNow = 0;
  const c1 = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  stands.paint(gel);
  float.paint(gel);
  hoopMat.color.copy(gel);

  // ---- time: the stage's own, slower while someone goes under the bar
  let now = 0;
  let lastReal = -1;
  let rate = 1;

  // ---- the bar's state: where it should be, where it is, and what it's doing
  const barGroup = stands.bar;
  let barAngle = 20;
  let barSide = 0;
  let barY = barHeight(barAngle);
  let barFrom = barY;
  let barAt = -1; // when the drop began, -1 at rest
  let barSway = false;
  let swayY = barY; // a moving bar, gliding to where its path says
  let knockAt = -1;
  let knockFull = false;
  let fallen = false;
  let litAt = -10;
  const fall = { y: 0, vy: 0, rz: 0, vrz: 0, x: 0, wet: false };
  /** the bar's height last frame, and whether it is being held up for someone under it */
  let lastY = -1;
  let held = false;
  /** The bar back on its pegs (dropped in from above) after it was knocked off. */
  const restore = () => {
    if (!fallen && knockAt < 0) return;
    if (fallen && !reduced) {
      barFrom = barY + 0.6;
      barAt = now;
    }
    fallen = false;
    knockAt = -1;
  };

  // ---- the people
  const figures: Figure[] = [];
  const rows = Array.from({ length: CREW }, () => false);
  const figureOf = (id: string) => figures.find((f) => f.spec.id === id);
  let named = false;
  let shotName: ShotName = "photo";
  let cheering = false;
  let blazing = false;
  /** when it began, and whether the lanterns have gone up for it (they do unless there are fireworks: a sky has room for one or the other) */
  let cheerAt = 0;
  let lampsUp = false;
  /** the last firework to open: everybody stands in its light for a moment */
  let popAt = -10;
  const popColor = new THREE.Color();

  /** the lane is being kept clear for a lean (from the count-in to how it went) */
  let clearing = false;
  /** the free part of the stage, and how many go side by side in the photo there */
  let room = { w: 1, h: 1 };
  let abreast = { n: 0, w: 0, most: 5 };
  const homes = () => {
    const live = figures.filter((f) => !f.leaving);
    const of = (at: FigureSpec["at"]) => live.filter((f) => f.spec.at === at);
    const bar = of("bar");
    const spots = placesFor(bar.length);
    spots.forEach((p, i) => {
      const row = spots.filter((other) => other.depth === p.depth);
      const k = row.indexOf(p);
      bar[i].state.room = [k ? ((p.slot - row[k - 1].slot) * FWD.z) / 2 : Infinity, k + 1 < row.length ? ((row[k + 1].slot - p.slot) * FWD.z) / 2 : Infinity];
      go(bar[i], { x: p.slot, z: Z_BEFORE + p.depth, yaw: FACE });
    });
    const crowd = of("crowd");
    watching(crowd.length, crowd.map((f) => !!f.spec.sit), clearing).forEach((p, i) => go(crowd[i], p));
    const group = of("photo");
    // (as wide as this stage has room for; and once they stand they stay, whatever comes and goes on the page)
    if (abreast.n !== group.length || abreast.w !== size.w) abreast = { n: group.length, w: size.w, most: abreastFor(group.length, room.w, room.h) };
    photo(group.length, abreast.most).forEach((p, i) => go(group[i], p));
    const stand = steps(group.length, abreast.most);
    risers.forEach((r, i) => (r.for = stand[i] ?? null));
    const near = of("round");
    round(near.length).forEach((p, i) => go(near[i], p));
    for (const f of of("top")) go(f, TOP);
  };

  /** Off to a new place at a jog: straight there, or round the far stand when the bar is in between (never through it). */
  const go = (f: Figure, to: Place) => {
    const was = f.home;
    f.home = to;
    if (Math.hypot(was.x - to.x, was.z - to.z) < 0.02 && !f.walk) return;
    f.cur.z = Z_BEFORE;
    f.cur.x = 0;
    if (reduced || f.cur.scale < 0.5) {
      f.walk = null;
      return;
    }
    const from = { x: f.x, z: f.z };
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    if (d < 0.05) {
      f.walk = null;
      return;
    }
    // (they don't all set off on the same foot)
    const late = f.phase * 0.045;
    f.step = 0;
    if (from.z > 0.2 && to.z < -0.2) {
      const way = roundTheStand(from, to, POLE_X, BACK_STAND);
      f.walk = { at: now + late, time: way.time, path: (u) => way.at(u) };
      return;
    }
    if (from.z < -0.2 && to.z > 0.2) {
      const way = roundTheStand(to, from, POLE_X, BACK_STAND);
      const all = way.at(1).stride;
      f.walk = {
        at: now + late,
        time: way.time,
        path: (u) => {
          const p = way.at(1 - u);
          return { x: p.x, z: p.z, yaw: p.yaw + Math.PI, stride: all - p.stride };
        },
      };
      return;
    }
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    f.walk = {
      at: now + late,
      time: Math.max(0.35, d / JOG),
      path: (u) => {
        const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        return { x: from.x + (to.x - from.x) * e, z: from.z + (to.z - from.z) * e, yaw, stride: ((d * e) / 1.5) * Math.PI * 2 };
      },
    };
  };

  const add = (spec: FigureSpec) => {
    const row = rows.indexOf(false);
    if (row < 0) return;
    rows[row] = true;
    const rig = buildFigure(parts);
    const look = lookFor(spec.color, spec.seat, spec.hair);
    crew.paint(row, look);
    tags.write(row, spec.name, spec.color, spec.mark);
    const cur = standing();
    cur.z = Z_BEFORE;
    cur.scale = 0.001;
    const home = { x: 0, z: Z_BEFORE, yaw: 0 };
    figures.push({ spec, look, row, rig, state: { pose: "idle", lean: 0, side: 0 }, since: now, phase: ((spec.seat * 2.399 + 0.7) % 1) * Math.PI * 2, cur, home, lift: 0, leaving: false, pass: null, walk: null, step: 0, landed: false, yaw: NaN, swing: 0, swingV: 0, hat: 1, blink: reduced ? Infinity : 1 + Math.random() * 4, hop: -10, x: 0, z: 0 });
  };
  const remove = (f: Figure) => {
    rows[f.row] = false;
    figures.splice(figures.indexOf(f), 1);
  };

  /** Is this one still on its way under the bar (or about to straighten up from under it)? Walking, from the first step on. */
  const under = (f: Figure) => !f.leaving && f.pass !== null && ((f.state.pose === "pass" && now - f.since < f.pass.time + 0.2) || (f.state.pose === "lean" && !!f.state.go));
  /**
   * The way under the bar as it is now for this one (the next bar may already be asked for: no shallower
   * than that), tilted with it if it slants; a bar someone knocked off its pegs is no bar to get under.
   */
  const wayUnder = (f: Figure, st: FigureState) => {
    const y = barGroup.position.y;
    return fallen ? null : planPass(Math.max(st.pose === "pass" ? st.lean : 0, barAngle), st.side || barSide, f.home.x, f.home.z, y - (opts.festive ? DUCK[opts.festive] : 0), slant(y), f.state.room);
  };
  /** How far the bar slants now: half the tilt it asks for, less when that would bring its low end down onto the row (`slantFor`). */
  const slant = (y: number) => {
    if (!barSide) return 0;
    let reach = REACH;
    for (const f of figures) if (!f.leaving && f.spec.at === "bar") reach = Math.max(reach, Math.abs(f.home.x) + REACH);
    return slantFor(barSide, y, reach);
  };

  // ---- the camera
  /** Whoever the picture is about: the one under the bar, or the champion. */
  const star = () => figures.find((f) => !f.leaving && f.spec.at === (shotName === "top" ? "top" : "bar"));
  /** a poster is being taken (`still`): from a little lower than the game's own pictures, so a champion's crown stands up into the word, if it's a big one */
  let posing: Framing | null = null;
  const frameShot = (cut = false) => {
    if (posing) {
      const { under } = posing;
      return director.call(shotName === "top" ? { yaw: 4, at: [0, TOP.z], sky: 0, eye: under ? 2.66 : 2.1, foot: 1, wide: 1.2 } : { yaw: 8, at: [0, 0.95], sky: 0, eye: under ? 2.3 : 1.98, foot: 1, wide: 1.1 }, true);
    }
    const f = star();
    // (walking under it, the picture goes along with them, but only some of the way: it's the bar they are seen to get past)
    const go = f && f.pass && (f.state.pose === "lean" || f.state.pose === "fall") ? clamp01(f.state.go ?? 0) : 0;
    const flat = go > 0 && f?.state.pose === "fall";
    const x = f ? f.home.x + (go && (f.x - f.home.x) * (flat ? 1 : ALONG)) + (flat ? FWD.x * LYING : 0) : 0;
    const z = f ? f.home.z + (go && (f.z - f.home.z) * (flat ? 1 : ALONG)) + (flat ? FWD.z * LYING : 0) : 0;
    const k = f && f.state.pose === "lean" ? clamp01(f.state.lean / 90) : 0;
    const n = figures.filter((g) => !g.leaving).length;
    // (standing people reach 1.8 m: from a little higher than that they are all under the horizon, and
    // the word has the sky to itself. The count's number is so big that a head in front only sets it back.)
    // (a hat is a hand taller than hair, and the names go over it)
    const hat = opts.festive ? HAT_UP[opts.festive] : 0;
    // (the photo: from higher still when somebody stands on the second step, and wide enough for a row of five)
    const group = figures.filter((g) => !g.leaving && g.spec.at === "photo").map((g) => g.home);
    const high = Math.max(0, ...group.map((p) => p.up ?? 0));
    const across = Math.max(0, ...group.map((p) => Math.abs(p.x)));
    const shots: Record<ShotName, Omit<Shot, "sky"> & { sky?: number }> = {
      photo: { yaw: 9, at: [0, 0.95], eye: 2.06 + hat * 1.9 + Math.max(0, high - 0.2), foot: 0.93, wide: n <= 2 ? 1.1 : n <= 4 ? 1.16 : Math.max(1.36, across + ELBOWS), drift: 9, ease: 0.7 },
      ready: { yaw: 32, at: [x + 0.14, z], eye: 1.95 + hat, foot: 0.985, wide: 0.98, drift: 3, ease: 0.62 },
      count: { yaw: 34, at: [x + 0.1, z], eye: 1.6, foot: 0.94, wide: 0.86, ease: 0.7 },
      // round to their side a little, and down with them as they go (more sky then): back is to the right of the picture
      lean: { yaw: 32 - 6 * go, at: [x + 0.16 + 0.04 * k, z - 0.36 * k], sky: SKY.lean + 0.14 * k, eye: 1.92 + hat - 0.62 * k, foot: 0.95, wide: 0.98 - 0.08 * k + 0.08 * go, ease: 0.5 },
      pass: { yaw: 14, at: [x - 0.5, 0.85], eye: 1.92 + hat, foot: 0.96, wide: 0.98, ease: 0.85, drift: 4 },
      fail: { yaw: 34, at: [x + 0.14, z - 0.12], eye: 1.86 + hat, foot: 0.96, wide: 1.0, ease: 0.6, drift: 3 },
      fall: { yaw: 40, at: [x + 0.2, z - 0.3], eye: 1.86 + hat, foot: 0.9, wide: 1.08, ease: 0.55, drift: 3 },
      bar: { yaw: 26, at: [0, 0], eye: 1.95 + hat, foot: 0.96, wide: 1.3, ease: 0.7, drift: 4 },
      table: { yaw: 27, at: [0, -0.1], eye: 1.95 + hat * 1.9, foot: 0.96, wide: 1.5, ease: 0.7, drift: 3 },
      top: { yaw: 3, at: [0, TOP.z], eye: 2.5, foot: 0.95, wide: 1.1, drift: 11, ease: 0.8 },
    };
    director.call({ sky: SKY[shotName], ...shots[shotName] }, cut);
  };

  const tmp = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const stats: Stats = { calls: 0, tris: 0, figures: 0, crowd: 0, bar: barAngle, fps: 60, shot: shotName, mirror: true, yaw: 0, mascot: null, stars: 0, people: [] };
  let fps = 60;
  let mirrored = true;
  let ringAt = 0;
  let size = { w: 1, h: 1, dpr: 1 };
  /** what the mascot's place was worked out for */
  let floats = "";
  /** the next frame puts the plinth and the stands where they belong at once (`cut`) */
  let snap = false;

  /** Everyone round the bar reacts: up and clapping, or hands to the head and then laughing. */
  let mood: { kind: "clap" | "gasp"; at: number } | null = null;

  const faceOf = (f: Figure, since: number): Face => {
    const { pose, lean } = f.state;
    const calm: Face = now > f.blink && now < f.blink + 0.13 ? "blink" : "smile";
    if (now > f.blink + 0.13) f.blink = now + 1.6 + ((f.phase * 7.3 + now) % 1) * 3.4;
    if (now - f.hop < 0.9) return "joy";
    switch (pose) {
      case "demo":
        return demoBack(since, f.state.go !== undefined) > 0.2 ? "focus" : calm;
      case "lean":
        return f.state.lean > barAngle + 14 && barAngle < 70 ? "oops" : lean > 34 ? "strain" : lean > 5 ? "focus" : "smile";
      case "pass":
        return f.pass && since < f.pass.time ? (f.pass.lean > 34 ? "strain" : "focus") : "joy";
      case "fail":
        return since < 0.7 ? "oops" : "sad";
      case "fall":
        return since < FALL_LAND_S ? "oops" : "dizzy";
      case "clap":
      case "champ":
        return "joy";
      case "gasp":
        return "oops";
      case "sit":
        return f.spec.sit && since < 2.5 ? "sad" : calm;
      default:
        return pose === "wave" ? "joy" : calm;
    }
  };

  const frame = (t: number) => {
    const real = lastReal < 0 ? 1 / 60 : Math.min(0.1, Math.max(0.001, t - lastReal));
    lastReal = t;
    fps += (1 / real - fps) * 0.05;
    // someone alone on the bar goes under it in slow motion, and the world picks up again as they come out
    const alone = figures.filter((f) => !f.leaving && f.spec.at === "bar");
    const slow = !reduced && alone.length === 1 && alone[0].pass && alone[0].state.pose === "pass" && now - alone[0].since < alone[0].pass.time * 0.9;
    rate = pacing(rate, !!slow, real);
    const dt = real * rate;
    now += dt;

    // ---- the bar
    let y = barY;
    let rz = 0;
    let x = 0;
    if (barSway) {
      // a moving bar: close behind its path (it glides over from wherever the last bar left it)
      swayY += (barY - swayY) * (1 - Math.exp(-16 * dt));
      y = swayY;
    } else if (barAt >= 0) {
      const u = clamp01((now - barAt) / (barFrom > barY ? 0.95 : 0.7));
      // down with a bounce onto the pegs, up with an ease
      y = barFrom + (barY - barFrom) * (barFrom > barY ? bounceOut(u) : 1 - (1 - u) ** 3);
      if (u >= 1) barAt = -1;
    }
    // nobody gets the bar lowered onto them: it stays where it is until whoever is under it is through
    // (online the next bar is set the moment the last one gets under this one), then comes down
    if (lastY >= 0 && y < lastY && figures.some(under)) {
      y = lastY;
      held = true;
      if (barSway) swayY = y;
      else if (barAt >= 0) {
        barAt = now;
        barFrom = y;
      }
    } else if (held) {
      held = false;
      // (a bar that would have jumped down comes down the usual way from where it was held)
      if (!barSway && barAt < 0 && !reduced && lastY > barY + 0.001) {
        barFrom = lastY;
        barAt = now;
        y = lastY;
      }
    }
    lastY = y;
    if (knockAt >= 0) {
      const k = now - knockAt;
      if (!knockFull || k < 0.22) {
        // rattled on its pegs
        const decay = Math.exp(-k * 3.2);
        rz = Math.sin(k * 26) * 0.045 * decay;
        y += Math.abs(Math.sin(k * 26)) * 0.02 * decay;
        if (!knockFull && decay < 0.03) knockAt = -1;
      } else {
        // off the pegs: one end slips, it drops, splashes, lies there
        if (!fallen) {
          fallen = true;
          Object.assign(fall, { y, vy: 0.2, rz: 0.03, vrz: 0.9, x: 0, wet: false });
        }
        fall.vy -= 9.8 * dt;
        fall.y += fall.vy * dt;
        fall.rz += fall.vrz * dt;
        // it slides a little toward the stand it came off, while it's still in the air
        if (fall.vy !== 0) fall.x = Math.min(0.18, fall.x + 0.3 * dt);
        const floor = 0.035 + Math.abs(Math.sin(fall.rz)) * (BAR_LEN / 2);
        if (fall.y < floor && fall.vy < 0) {
          fall.y = floor;
          fall.vy = -fall.vy * 0.32;
          fall.vrz = -fall.vrz * 0.45;
          if (!fall.wet) {
            fall.wet = true;
            const end = -Math.sign(fall.rz) * (BAR_LEN / 2) * 0.9;
            water.ring(end, 0, now, 1.1);
            opts.heard?.("plop");
            if (!reduced) bits.burst("drop", { x: end, y: 0.05, z: 0 }, [gelHex, "#ffffff"], 14, { up: 1.7, out: 0.6, spread: 0.3 });
          }
          if (Math.abs(fall.vy) < 0.25) fall.vy = 0;
        }
        if (fall.y <= floor + 0.001 && fall.vy === 0) {
          // settling flat
          fall.rz += (0 - fall.rz) * Math.min(1, dt * 4);
          fall.y = 0.035;
        }
        y = fall.y;
        rz = fall.rz;
        x = fall.x;
      }
    }
    barGroup.position.set(x, y, 0);
    barGroup.rotation.set(0, 0, rz + (fallen ? 0 : slant(y)));
    // lit up for a moment when someone clears it, and brighter while the whole picture is lit
    stands.shine(1 + Math.max(0, 1 - (now - litAt) / 1.3) * 1.6 + floodNow * 0.3);

    /** the underside of the bar, this far along it */
    const slope = Math.tan(barGroup.rotation.z);
    const underside = y - BAR_R / Math.cos(barGroup.rotation.z);
    const underAt = (along: number) => underside + (along - x) * slope;

    // ---- the people
    crew.begin();
    tags.begin();
    let shade = 0;
    const camYaw = director.yaw() * RAD;
    for (let i = figures.length - 1; i >= 0; i--) {
      const f = figures[i];
      const since = now - f.since;
      let { x: px, z: pz } = f.home;
      let facing = f.home.yaw;
      // which way to look: at the camera when it's their picture, at whoever is playing otherwise
      const watchBar = f.spec.at === "crowd";
      const lookAt = watchBar ? Math.atan2(-0.1 - f.x, -0.3 - f.z) : camYaw;
      f.state.look = Math.max(-0.95, Math.min(0.95, turnTo(f.yaw || 0, lookAt)));
      if (f.leaving) {
        approach(f.cur, { ...f.cur, scale: 0 }, 9, dt);
        if (f.cur.scale < 0.02) {
          remove(f);
          continue;
        }
        px = f.x;
        pz = f.z;
      } else if (f.walk) {
        const u = (now - f.walk.at) / f.walk.time;
        const p = f.walk.path(clamp01(u));
        const run = jogging(p.stride + f.phase);
        run.z = Z_BEFORE;
        // (waiting its turn to set off, it has stopped waving and turned to go)
        approach(f.cur, u > 0 ? run : { ...standing(), z: Z_BEFORE }, 12, dt);
        px = p.x;
        pz = p.z;
        facing = p.yaw;
        // a ring in the water at every footfall
        const foot = Math.floor(p.stride / Math.PI);
        if (u > 0 && foot > f.step) {
          f.step = foot;
          water.ring(px, pz, now, 0.32);
        }
        if (u >= 1) {
          f.walk = null;
          f.since = now;
        }
      } else {
        // the ones round the bar react to what just happened there
        let st = f.state;
        let s = since;
        if (mood && f.spec.at === "crowd") {
          const age = now - mood.at - f.phase * 0.03;
          if (age > 0 && age < (mood.kind === "clap" ? 2.6 : 1.1)) {
            st = { ...st, pose: mood.kind };
            s = age;
          } else if (mood.kind === "gasp" && age >= 1.1 && age < 3 && !f.spec.sit) {
            st = { ...st, pose: "clap" };
            s = age - 1.1;
          }
        }
        if (now - f.hop < 0.75 && !f.home.sit) st = { ...st, pose: "clap" };
        // (the front row of the photo sits, and so do the ones who are out)
        if (f.home.sit && f.spec.at !== "bar") st = { ...st, pose: "sit" };
        // (with reduced motion a pose is a picture: everyone stands as they'd be in the middle of it)
        const still = reduced && !(st.pose === "lean" || st.pose === "pass" || st.pose === "fail" || st.pose === "fall");
        advance(f.cur, st, still ? 2.2 : s, reduced ? 0.6 : now, f.phase, f.pass, dt);
        const at = standAt(f.cur, px, pz - Z_BEFORE);
        if (f.spec.at === "bar") {
          px = at.x;
          pz = at.z;
        }
        // (going over backwards, a twist on the way down; and when the back hits the water, a great splash)
        if (st.pose === "fall") {
          // (under the bar there's a stand by their head: straight back, the way they came)
          facing = FACE + (st.go ? 0 : fallTurn(since));
          if (!f.landed && since >= FALL_LAND_S) {
            f.landed = true;
            director.jolt(0.6);
            const bx = px - FWD.x * 0.45;
            const bz = pz - FWD.z * 0.45;
            water.ring(bx, bz, now, 1.6);
            opts.heard?.("splash");
            // (and the wave gets the mascot)
            float.feel("dizzy", now, 3);
            float.bob(2.2);
            if (!reduced) bits.burst("drop", { x: bx, y: 0.04, z: bz }, ["#ffffff", "#dff2ff", hour.glow], 46, { up: 2.3, out: 1.5, spread: 0.9 });
          }
        }
        if (st.pose === "champ") {
          const cyc = (now * 0.55 + f.phase) % 1;
          if (cyc > 0.36 && cyc < 0.4 && now - ringAt > 0.4) {
            ringAt = now;
            water.ring(TOP.x, TOP.z, now, 0.7);
          }
        }
      }
      // (turning the short way round; just arrived, already the right way)
      if (Number.isNaN(f.yaw)) f.yaw = facing;
      f.yaw += turnTo(f.yaw, facing) * (1 - Math.exp(-12 * dt));
      f.rig.root.rotation.y = f.yaw;
      const up = f.walk ? 0 : f.spec.at === "top" ? PLINTH_H * clamp01((plinth.position.y + PLINTH_H) / PLINTH_H) : f.home.up ? stepAt(f.home.up) : 0;
      f.lift += (up - f.lift) * (1 - Math.exp(-14 * dt));
      const breath = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(now * 2.3 + f.phase);
      // the strain of a deep lean: a shake that grows past 30° (two tremors, 5 and 7 a second, so it never settles into a rhythm; none with reduced motion)
      const strain = f.state.pose === "lean" && !reduced ? clamp01((f.state.lean - 30) / 45) : 0;
      const tremor = strain ? strain * strain * (Math.sin(now * 44 + f.phase) * 0.6 + Math.sin(now * 31 + f.phase * 1.7) * 0.4) : 0;
      applyJoints(f.rig, f.cur, breath, tremor);
      f.x = px;
      f.z = pz;
      f.rig.root.position.set(px, f.lift, pz);
      // the hair at the back hangs straight down however the head is tipped, and swings
      const pivot = crew.pivot(f.look.hair);
      if (pivot) {
        const hang = -(f.cur.pelvisX + f.cur.chestX + f.cur.neckX) * 0.95;
        f.swingV += ((Math.max(-0.35, hang) - f.swing) * 70 - f.swingV * 6) * dt;
        f.swing += f.swingV * dt;
        f.rig.tail.position.set(pivot[0], HEAD_Y + pivot[1], pivot[2]);
        f.rig.tail.rotation.x = reduced ? Math.max(-0.35, hang) : f.swing;
      }
      f.rig.root.updateMatrixWorld(true);
      // (a champion has a crown to wear)
      const hat = !!opts.festive && f.spec.at !== "top";
      if (hat) {
        // (it is pressed down as the bar goes over, at once, and springs up again)
        const k = f.spec.at === "bar" && !fallen ? press(opts.festive!, f.rig.meshes[3].matrixWorld, underAt) : 1;
        f.hat = k < f.hat ? k : f.hat + (k - f.hat) * (1 - Math.exp(-10 * dt));
      }
      if (painter) painter.person(f.rig, f.look, faceOf(f, since), !!f.state.phone, f.cur.scale, hat ? f.hat : 0);
      else {
        crew.put(f.rig, f.row, f.look.hair, faceOf(f, since), !!f.state.phone);
        if (hat) crew.hat(hatOn(m4, f.rig.meshes[3].matrixWorld, opts.festive!, f.hat), f.row);
      }
      // the patch under the feet: smaller and darker the lower the body
      const lift = clamp01((f.cur.hipY - 0.2) / 0.8);
      const wide = (0.66 + 0.26 * (1 - lift)) * f.cur.scale;
      tmp.set(px + Math.sin(f.yaw) * (f.cur.hipZ * 0.55 + 0.03), 0.005, pz + Math.cos(f.yaw) * (f.cur.hipZ * 0.55 + 0.03));
      if (f.lift < 0.05) shades.setMatrixAt(shade++, m4.makeScale(wide, 1, wide * 0.94).setPosition(tmp));
      if (named && !f.leaving && f.cur.scale > 0.6 && !(posing && f.spec.at === "top")) {
        const e = f.rig.head.matrixWorld.elements;
        tags.put(f.row, e[12], e[13] + HEAD_Y + HEAD.y + (hat ? HAT_UP[opts.festive!] + 0.15 : 0.13), e[14]);
      }
      if (f.spec.at === "top" && crown.group.visible) {
        // the crown comes down onto the head and stays there
        const on = clamp01((now - f.since - 0.35) / 0.55);
        const dropY = (1 - bounceOut(on)) * 1.1;
        m4.makeTranslation(0, HEAD_Y + HEAD.y + 0.012 + dropY, -0.012);
        crown.group.matrix.multiplyMatrices(f.rig.head.matrixWorld, m4);
        crown.group.matrixWorldNeedsUpdate = true;
      }
    }
    if (!fallen && stands.group.position.y > -0.05) shades.setMatrixAt(shade++, m4.makeScale(BAR_LEN + 0.2, 1, 0.24 + 0.18 * (y / 2)).setPosition(0, 0.004, 0));
    shades.count = shade;
    shades.instanceMatrix.needsUpdate = true;

    // the plinth comes up out of the water for a champion, and goes down again
    const top = figures.some((f) => f.spec.at === "top" && !f.leaving);
    const rise = top ? 0 : -PLINTH_H - 0.05;
    if (top) plinth.visible = true;
    plinth.position.y += (rise - plinth.position.y) * (reduced || snap ? 1 : 1 - Math.exp(-5 * dt));
    if (!top && plinth.position.y < -PLINTH_H) plinth.visible = false;
    for (const { group, for: s } of risers) {
      if (!s) {
        if (group.visible) group.position.y += (-0.1 - group.position.y) * (reduced || snap ? 1 : 1 - Math.exp(-7 * dt));
        if (group.position.y < -0.04) group.visible = false;
        continue;
      }
      if (!group.visible) group.position.y = -0.1;
      group.visible = true;
      group.position.set(s.x, group.position.y + (s.up - group.position.y) * (reduced || snap ? 1 : 1 - Math.exp(-5 * dt)), s.z);
      // (as tall as it stands: nothing of it hangs in the reflection)
      group.scale.set(s.wide, Math.max(0.01, group.position.y), 1);
    }
    crown.group.visible = top;
    // (and the stands down out of the picture: it's the champion's)
    const down = top ? -2.6 : 0;
    stands.group.position.y += (down - stands.group.position.y) * (reduced || snap ? 1 : 1 - Math.exp(-3.2 * dt));
    snap = false;
    stands.group.visible = stands.group.position.y > -2.5;

    // paper and lanterns, as long as there's something to celebrate
    if (cheering && !reduced && bits.count() < 150 && Math.random() < dt * 9) {
      bits.burst("paper", { x: 0, y: 3.4, z: 0.6 }, PAPER, 3, { up: 0.1, out: 0.5, spread: 3, life: 6.5 });
      if (!blazing && Math.random() < 0.35) bits.burst("lantern", { x: 0, y: 0.1, z: -7 }, LAMPS, 1, { up: 0.6, out: 1.2, spread: 9, life: 12 });
    }

    if (cheering && !lampsUp && now - cheerAt > 0.25) {
      lampsUp = true;
      if (!blazing && !reduced) bits.burst("lantern", { x: 0, y: 0.1, z: -7 }, LAMPS, 30, { up: 0.6, out: 1.2, spread: 9, life: 12, tall: 4.5 });
    }

    // ---- light and colour, gliding to the hour's
    const k = reduced ? 1 : 1 - Math.exp(-2.2 * real);
    lit.key.lerp(want.key, k);
    lit.above.lerp(want.above, k);
    lit.below.lerp(want.below, k);
    lit.rim.lerp(want.rim, k);
    lit.back.lerp(want.back, k);
    lit.glitter += (want.glitter - lit.glitter) * k;
    floodNow += (floodTo - floodNow) * (1 - Math.exp(-14 * real));
    hemi.color.copy(lit.above).lerp(c1.copy(floodColor).lerp(white, 0.4), floodNow * 0.85);
    hemi.groundColor.copy(lit.below).lerp(floodColor, floodNow * 0.85);
    const pop = Math.max(0, 1 - (now - popAt) / 0.55) ** 2;
    hemi.intensity = 1.55 + pop * 0.8;
    if (pop) hemi.color.lerp(popColor, pop * 0.55);
    key.color.copy(lit.key);
    back.color.copy(lit.back).lerp(floodColor, floodNow);
    // the soft light goes round with the camera, a little to its left and above; the evening's comes from the far side
    const a = camYaw - 0.62;
    tmp.set(director.camera.position.x, 0, director.camera.position.z);
    key.position.set(Math.sin(a) * 5, 4.6, Math.cos(a) * 5);
    back.position.set(-Math.sin(camYaw - 0.4) * 5, 2.2, -Math.cos(camYaw - 0.4) * 5);
    crew.light(c1.copy(lit.rim).lerp(white, floodNow * 0.5).multiplyScalar(1.5 + floodNow * 0.6), 0.94);

    // ---- the picture
    frameShot();
    director.step(t, real);
    // (what is worked out from the picture below, names and fireworks, wants this frame's camera)
    camera.updateMatrixWorld();
    // ---- the mascot: up where this picture has room for it, watching whoever it's about
    if (!posing) {
      const [side, deep] = FLOATS[shotName];
      const where = `${side}|${deep}|${size.w}|${size.h}`;
      if (where !== floats) {
        floats = where;
        const at = director.spot(side, deep);
        float.go(at.x, at.z);
      }
    }
    const f0 = star();
    if (f0 && shotName !== "photo") {
      tmp.set(f0.x, 0.9, f0.z).project(camera);
      const x0 = tmp.x;
      tmp.copy(float.group.position).project(camera);
      float.watch(Math.sign(x0 - tmp.x));
      // (somebody that far back, right over it: it hardly dares look)
      if (f0.state.pose === "lean" && f0.state.lean > 32) float.feel("wow", now, 0.4);
    } else float.watch(0);
    float.step(now, dt, director.yaw() * RAD, reduced);
    // (its hat goes where it is now: a frame late, and a wave throws it clear of the hat)
    if (opts.festive && !painter && float.group.visible && figures.length) crew.hat(float.brow(m4, opts.festive), figures[0].row);
    crew.end();
    bits.step(now, dt);
    fire.step(now, dt, camera, director.horizon() / size.h, (color) => {
      popAt = now;
      popColor.set(color);
      opts.heard?.("boom");
    });
    // (a phone's names are 22 pixels tall; a television's are read from the sofa)
    const line = posing ? (posing.under ? 30 : 36) : Math.max(22, Math.min(46, size.w / 38));
    // (on a poster the word is behind them, and taller than anybody)
    tags.end(camera, size.h, line, posing ? -Infinity : director.horizon());
    c1.copy(lit.rim).lerp(floodColor, floodNow);
    water.update(now, gel, c1, lit.glitter * (1 - floodNow), reduced);
    if (renderer) {
      renderer.info.reset();
      if (mirrored) {
        // (names don't stand in the water)
        const n = tags.mesh.visible;
        tags.mesh.visible = false;
        shades.visible = false;
        water.mirror(renderer, scene, camera);
        shades.visible = true;
        tags.mesh.visible = n;
      }
      renderer.render(scene, camera);
      stats.calls = renderer.info.render.calls;
      stats.tris = renderer.info.render.triangles;
    }
    painter?.draw({ camera, t: now, horizon: director.horizon(), gel: gelHex, bar: barGroup, stands: stands.group, plinth, plinthH: PLINTH_H, risers: risers.map((r) => r.group), crown: crown.group, bits: bits.group.children as THREE.InstancedMesh[], fire, tags: tags.mesh, line, rings: water.rings, mirror: mirrored, still: reduced, float, festive: opts.festive ?? null });
    stats.figures = figures.filter((f) => f.spec.at !== "crowd").length;
    stats.crowd = figures.length - stats.figures;
    stats.bar = barAngle;
    stats.fps = Math.round(fps);
    stats.shot = shotName;
    stats.mirror = mirrored;
    stats.yaw = Math.round(director.yaw() * 10) / 10;
    stats.stars = fire.count();
    stats.mascot = null;
    if (float.group.visible) {
      tmp.set(float.group.position.x, 0.22, float.group.position.z).project(camera);
      stats.mascot = { mood: float.mood(), x: Math.round(((tmp.x + 1) / 2) * size.w), y: Math.round(((1 - tmp.y) / 2) * size.h) };
    }
    stats.people = figures.map((f) => {
      const e = f.rig.head.matrixWorld.elements;
      tmp.set(e[12], e[13] + HEAD_Y, e[14]).project(camera);
      return { id: f.spec.id, pose: f.state.pose, since: Math.round((now - f.since) * 100) / 100, lean: Math.round(f.state.lean), z: Math.round(f.cur.z * 100) / 100, hipY: Math.round(f.cur.hipY * 100) / 100, at: f.spec.at, face: faceOf(f, now - f.since), px: Math.round(((tmp.x + 1) / 2) * size.w), py: Math.round(((1 - tmp.y) / 2) * size.h), way: f.state.pose === "pass" ? (f.pass?.time ?? 0) : 0 };
    });
    return stats;
  };

  /** The canvas this big, this sharp. */
  const sheet = (w: number, h: number, dpr: number) => {
    if (w === size.w && h === size.h && dpr === size.dpr) return;
    size = { w, h, dpr };
    painter?.size(w, h, dpr);
    renderer?.setPixelRatio(dpr);
    renderer?.setSize(w, h, false);
    // (half as sharp is enough for a picture broken up by ripples)
    if (mirrored) water.size(w * Math.min(1, dpr * 0.5), h * Math.min(1, dpr * 0.5));
  };

  return {
    resize(w, h, dpr, view) {
      sheet(w, h, dpr);
      director.size(w, h, view);
      room = view;
      // (a screen that has just been turned, or a window made wider)
      if (abreast.n && abreast.w !== w) homes();
    },
    still(how, take) {
      const was = size;
      const wasNamed = named;
      const pace = fps;
      const back = director.keep();
      const at = Math.max(0, lastReal);
      const { w, h, sky, foot } = how;
      posing = how;
      named = figures.length > 1 && figures.length <= 9;
      try {
        sheet(w, h, 1);
        director.size(w, h, { x: w / 2, y: (sky + foot) / 2, w, h: foot - sky });
        fire.pose(blazing);
        frame(at + 0.001);
        take(canvas);
      } finally {
        posing = null;
        fire.pose(false);
        named = wasNamed;
        back();
        // (drawn again at its own size at once: nobody sees the big one go by)
        sheet(was.w, was.h, was.dpr);
        frame(at + 0.002);
        fps = pace;
      }
    },
    light(hex, h, now = false) {
      if (hex !== gelHex) {
        gelHex = hex;
        gel.set(hex);
        stands.paint(gel);
        float.paint(gel);
        hoopMat.color.copy(gel);
      }
      hour = h;
      want.key.set(h.key);
      want.above.set(h.above);
      want.below.set(h.below);
      want.rim.set(h.rim);
      want.back.set(h.low);
      want.glitter = h.glitter;
      if (!now) return;
      for (const part of ["key", "above", "below", "rim", "back"] as const) lit[part].copy(want[part]);
      lit.glitter = want.glitter;
    },
    flood(color, k) {
      if (k > 0) floodColor.set(color);
      floodTo = k;
    },
    setBar(angle, side, snap) {
      barSide = side;
      const to = barHeight(angle);
      if (angle === barAngle && !fallen && !snap) return;
      barAngle = angle;
      const was = fallen ? barHeight(angle) + 0.6 : barSway ? swayY : barY;
      barSway = false;
      fallen = false;
      knockAt = -1;
      barY = to;
      if (snap || reduced) {
        barAt = -1;
        return;
      }
      barFrom = was;
      barAt = now;
    },
    swayBar(angle) {
      if (!barSway) swayY = fallen ? barHeight(angle) + 0.6 : barGroup.position.y;
      barSway = true;
      barAt = -1;
      fallen = false;
      knockAt = knockAt >= 0 && !knockFull ? knockAt : -1;
      barAngle = angle;
      barY = barHeight(angle);
    },
    sync(specs) {
      for (const f of figures) {
        if (!f.leaving && !specs.some((s) => s.id === f.spec.id)) {
          f.leaving = true;
          f.since = now;
          if (f.state.pose === "fail") restore();
        }
      }
      for (const s of specs) {
        const f = figureOf(s.id);
        if (!f) {
          add(s);
          continue;
        }
        if (f.leaving) {
          f.leaving = false;
          f.since = now;
        }
        if (f.spec.color !== s.color || f.spec.hair !== s.hair || f.spec.seat !== s.seat) {
          f.look = lookFor(s.color, s.seat, s.hair);
          crew.paint(f.row, f.look);
        }
        if (f.spec.name !== s.name || f.spec.color !== s.color || f.spec.mark !== s.mark) tags.write(f.row, s.name, s.color, s.mark);
        f.spec = s;
      }
      homes();
      // (whoever has only just arrived starts in their place)
      for (const f of figures) if (f.cur.scale < 0.5 && !f.leaving) [f.x, f.z] = [f.home.x, f.home.z];
    },
    pose(id, st, full = false) {
      const f = figureOf(id);
      if (!f) return;
      const was = f.state.pose;
      // (someone still on the way under the bar finishes that first: the next bar can come up the moment they're through)
      if (was === "pass" && st.pose !== "pass" && f.spec.at === "bar" && under(f)) return;
      // walking under it: how far they had got; and coming up into the bar half way, it jumps on its pegs and they go down where they are
      const walked = (was === "lean" && f.pass && f.state.go) || 0;
      const knocked = walked > 0 && st.pose === "fail";
      if (walked && (st.pose === "fail" || st.pose === "fall")) st = { ...st, pose: "fall", go: walked };
      else if (was === "fall" && f.state.go && (st.pose === "fail" || st.pose === "fall")) st = { ...st, pose: "fall", go: f.state.go };
      f.state = { ...st, room: f.state.room, look: f.state.look };
      // (worked out as they get ready, for their arms, and again as they set off: the bar may still have been on its way)
      if (st.pose === "lean") f.pass = st.go === undefined ? null : f.pass && was === "lean" && !(st.go && !walked) ? f.pass : wayUnder(f, st);
      if (st.pose === was) return;
      f.since = now;
      f.landed = false;
      if (was === "fail") restore();
      // back behind the bar for the next one (someone whose place changed is on the way there already)
      if ((was === "pass" || was === "fall") && f.spec.at === "bar" && !f.walk && Math.hypot(f.x - f.home.x, f.z - f.home.z) > 0.25) {
        const home = f.home;
        f.home = { x: f.x, z: f.z, yaw: f.yaw };
        go(f, home);
      }
      if (st.pose !== "idle" && st.pose !== "lean" && st.pose !== "demo" && f.spec.at === "bar") f.walk = null;
      if (st.pose === "fail") {
        knockAt = now;
        knockFull = full;
        director.jolt(full ? 0.75 : 0.45);
        tmp.set(f.home.x, 0.05, f.home.z);
        water.ring(f.home.x, f.home.z, now, 0.8);
        if (!reduced) bits.burst("drop", tmp, ["#ffffff", hour.glow], 12, { up: 1.2, out: 0.7, spread: 0.4, size: 0.8 });
        mood = { kind: "gasp", at: now };
        float.feel("wow", now, 1.4);
      } else if (st.pose === "fall") {
        mood = { kind: "gasp", at: now + (knocked ? 0 : 0.3) };
        float.feel("wow", now, FALL_LAND_S + 0.1);
        if (knocked) {
          // (it stays on its pegs: whoever hit it is lying under it)
          knockAt = now;
          knockFull = false;
          director.jolt(0.6);
        }
      } else if (st.pose === "pass") {
        // (who walked it is nearly out already)
        f.pass = walked ? walkedOut(f.pass!, f.cur.z) : wayUnder(f, st);
        const y = barGroup.position.y;
        litAt = now;
        mood = { kind: "clap", at: now + (f.pass?.time ?? 0.7) * 0.7 };
        float.feel("cheer", now, 3.4);
        float.bob(0.8);
        water.ring(f.home.x - 0.2, 0, now, 1.2);
        if (!reduced) {
          bits.burst("spark", { x: f.home.x - 0.1, y: y + 0.02, z: 0 }, [gelHex, "#ffffff"], 22, { up: 1.5, out: 1.2, spread: 1.1 });
          bits.burst("paper", { x: f.home.x - 0.5, y: 0.5, z: 0.75 }, PAPER, 34, { up: 4.6, out: 1.5, spread: 0.7, life: 3.6 });
        }
      }
    },
    shot(name, cut) {
      shotName = name;
      const clear = name === "count" || name === "lean" || name === "fail" || name === "fall";
      if (clear !== clearing) {
        clearing = clear;
        homes();
      }
      frameShot(cut);
    },
    cut() {
      for (const f of figures) {
        if (f.leaving) continue;
        f.walk = null;
        [f.x, f.z, f.yaw] = [f.home.x, f.home.z, f.home.yaw];
        f.lift = f.spec.at === "top" ? PLINTH_H : (f.home.up ?? 0);
        f.cur = standing();
        f.cur.z = Z_BEFORE;
        f.cur.scale = 1;
        f.swing = f.swingV = 0;
        f.since = now;
      }
      mood = null;
      knockAt = -1;
      fallen = false;
      snap = true;
      floats = "";
      frameShot(true);
    },
    names(on) {
      named = on;
    },
    drag: director.drag,
    release: director.release,
    tip: director.tip,
    pick(px, py) {
      let best: string | null = null;
      let near = Infinity;
      if (float.group.visible) {
        const p = float.group.position;
        const d = tmp.set(p.x, 0.22, p.z).distanceTo(camera.position);
        tmp.project(camera);
        const r = Math.max(26, (0.36 * size.h) / (2 * Math.tan((camera.fov * RAD) / 2) * d));
        const off = Math.hypot(px - ((tmp.x + 1) / 2) * size.w, py - ((1 - tmp.y) / 2) * size.h) / r;
        if (off < 1) {
          near = off + d * 0.12;
          best = MASCOT;
        }
      }
      for (const f of figures) {
        if (f.leaving) continue;
        // (the head and the chest: a finger goes for the face)
        for (const [joint, dy, reach] of [[f.rig.head, HEAD_Y, 0.2], [f.rig.chest, 0.25, 0.3]] as const) {
          const e = joint.matrixWorld.elements;
          tmp.set(e[12], e[13] + dy, e[14]);
          const d = tmp.distanceTo(camera.position);
          tmp.project(camera);
          const sx = ((tmp.x + 1) / 2) * size.w;
          const sy = ((1 - tmp.y) / 2) * size.h;
          const r = Math.max(26, (reach * size.h) / (2 * Math.tan((camera.fov * RAD) / 2) * d));
          const off = Math.hypot(px - sx, py - sy) / r;
          // (of two under the finger, the one in front)
          if (off < 1 && off + d * 0.12 < near) {
            near = off + d * 0.12;
            best = f.spec.id;
          }
        }
      }
      return best;
    },
    hop(id) {
      if (id === MASCOT) {
        float.bob(1.1);
        float.feel("cheer", now, 1.3);
        water.ring(float.group.position.x, float.group.position.z, now, 0.9);
        return;
      }
      const f = figureOf(id);
      if (!f || f.state.pose === "lean" || f.state.pose === "pass" || f.state.pose === "fail" || f.state.pose === "fall") return;
      f.hop = now;
      water.ring(f.x, f.z, now, 0.6);
      if (!reduced) bits.burst("spark", { x: f.x, y: 1.5, z: f.z + 0.1 }, [f.spec.color, "#ffffff"], 12, { up: 1.3, out: 0.9, spread: 0.5 });
    },
    celebrate(on, blaze = false) {
      if (reduced || !on || !blaze) fire.stop();
      else if (!blazing) fire.light(SHELLS);
      blazing = on && blaze;
      if (on && !cheering && !reduced) {
        for (const x of [-1.2, 1.2]) bits.burst("paper", { x, y: 0.4, z: 1.2 }, PAPER, 44, { up: 5.6, out: 1.5, spread: 0.3, life: 5 });
        water.ring(TOP.x, TOP.z, now, 1.5);
      }
      if (on && !cheering) {
        cheerAt = now;
        lampsUp = false;
      }
      if (on !== cheering) float.feel(on ? "cheer" : "idle", now, on ? Infinity : 0);
      cheering = on;
    },
    plain(level) {
      const on = level < 1;
      if (on === mirrored) return;
      mirrored = on;
      water.plain(!on);
      if (on) water.size(size.w * Math.min(1, size.dpr * 0.5), size.h * Math.min(1, size.dpr * 0.5));
    },
    horizon: director.horizon,
    yaw: director.yaw,
    frame,
    dispose() {
      crew.dispose();
      float.dispose();
      parts.dispose();
      tags.dispose();
      stands.dispose();
      water.dispose();
      bits.dispose();
      fire.dispose();
      crown.dispose();
      shades.dispose();
      for (const d of [shadeTex, shadeGeo, shadeMat, block, blockMat, hoop, hoopMat, stepGeo, edgeGeo]) d.dispose();
      renderer?.dispose();
      // the graphics context back at once (a phone keeps few)
      renderer?.forceContextLoss();
    },
  };
}

/** The champion's crown: a band, five points, a ball on each. */
function makeCrown() {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc64a, roughness: 0.28, metalness: 0.35, emissive: 0x7a4a00, emissiveIntensity: 0.55 });
  const gem = new THREE.MeshStandardMaterial({ color: 0xff5fa2, roughness: 0.2, emissive: 0xff2f80, emissiveIntensity: 0.4 });
  const band = new THREE.CylinderGeometry(0.102, 0.094, 0.05, 26, 1, true);
  const point = new THREE.ConeGeometry(0.036, 0.088, 4);
  const bead = new THREE.SphereGeometry(0.0145, 10, 8);
  gold.side = THREE.DoubleSide;
  group.add(new THREE.Mesh(band, gold));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(point, gold);
    p.position.set(Math.sin(a) * 0.096, 0.056, Math.cos(a) * 0.096);
    p.rotation.y = a + Math.PI / 4;
    const b = new THREE.Mesh(bead, i ? gold : gem);
    b.position.set(Math.sin(a) * 0.096, 0.104, Math.cos(a) * 0.096);
    group.add(p, b);
  }
  return {
    group,
    dispose() {
      for (const d of [gold, gem, band, point, bead]) d.dispose();
    },
  };
}

export type { FigurePose };
