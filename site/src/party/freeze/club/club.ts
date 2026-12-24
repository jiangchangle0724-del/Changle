/**
 * 木头人蹦迪 · the club, directed (Dec 21): everyone at the table as a 骰子团子 on a lit floor, dancing
 * on the music's beat; the instant it cuts, time stops, the camera swings round them where they hang
 * in the air, and wood runs out from the middle of the floor over everyone and everything. Whoever
 * moved is pushed over (a tap, a flick, or their own phone gave them away). When the music comes back
 * they crack and burst out of it. The last one standing is turned to gold.
 *
 * Nothing here knows the rules or the network: the game says who's here, what's happening and since
 * when (`guests`, `show`), and reads back where everyone stands on the screen (`tags`) to lay their
 * names and buttons over them. Time comes in with each frame, so a test can step it.
 */
import type * as THREE_NS from "three";
import type { RoundedBoxGeometry as RoundedBox } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { jumpAt, poseAt, REST, type Pose, type Prop } from "../../dj/crowd/moves";
import { makeCrowd, type Eyes, type Stand } from "./crowd";
import type { Insets } from "./insets";
import { benchFor, floorOf, floorsFor, wingsFor, type Floor } from "./layout";
import { makeRoom, type Gels } from "./room";
import { drawSign, signKey, type Sign } from "./screen";
import { crownRig, rigOf, type Rig } from "./statue";
import { beatAt, partAt, type Tempo } from "./time";
import { clubUniforms, noiseTexture } from "./wood";

type Three = typeof THREE_NS;

export type Guest = {
  id: string;
  color: string;
  prop: Prop;
  /** out of the game: watching from the bench */
  out?: boolean;
  /** moved: pushed over */
  moved?: boolean;
  /** this phone's own: stands in front */
  me?: boolean;
  /** hasn't picked up their phone yet: asleep */
  asleep?: boolean;
};

export type Show =
  /** standing about before the music, or between games */
  | { kind: "idle" }
  | { kind: "dance"; tempo: Tempo; round: number }
  /** the music cut `at` (performance.now ms); `pose`: the one to strike, or -1 */
  | { kind: "freeze"; at: number; pose: number; round: number }
  /** `tempo`: music to dance to round the winner, from its first beat on (the film has some) */
  | { kind: "end"; at: number; winner: string | null; tempo?: Tempo };

export type Tag = { id: string; x: number; y: number; /** the top of its head */ head: number; /** one 团子 wide, in pixels */ px: number; bench: boolean };

export type ClubEvent = "land" | "thud" | "burst" | "hop" | "gold" | "knock";

export type ClubOptions = {
  gels: Gels;
  /** a TV or computer: wide rows, a longer swing of the camera */
  wide: boolean;
  /** reduced motion: no swings, no shakes, no falling through the air */
  calm: boolean;
  /** the letters on the screen */
  font: string;
  /** how much of the free height the winner takes at the end (a film has no buttons to leave room for) */
  close?: number;
  onEvent?: (e: ClubEvent, id?: string) => void;
};

type Body = {
  g: Guest;
  k: number;
  seed: number;
  bench: boolean;
  x: number;
  y: number;
  z: number;
  size: number;
  to: { x: number; y: number; z: number; size: number };
  /** hopping over to a new place since (ms), from where */
  hop: { at: number; x: number; y: number; z: number; size: number } | null;
  /** its last pose, and how it was when time stopped */
  now: Pose;
  held: Pose;
  /** the shape its arms and legs make as a statue, how far they're out, and when they began to come (ms) */
  rig: Rig | null;
  limb: number;
  sprung: number;
  crowned: boolean;
  lift: number;
  vy: number;
  landed: boolean;
  fall: number;
  fallV: number;
  fallTo: number;
  finger: number | null;
  /** when a finger last said which way it goes over (ms) */
  aimed: number;
  wood: number;
  crack: number;
  gold: number;
  burstAt: number;
  poke: number;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => 1 - (1 - clamp(k)) ** 3;
const inOut = (k: number) => {
  const x = clamp(k);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
/** out past where it's going, and back */
const pop = (k: number) => {
  const x = clamp(k) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
};
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  squash: mix(a.squash, b.squash, k),
  lean: mix(a.lean, b.lean, k),
  nod: mix(a.nod, b.nod, k),
  turn: mix(a.turn, b.turn, k),
  left: mix(a.left, b.left, k),
  right: mix(a.right, b.right, k),
  open: mix(a.open, b.open, k),
});
/** how the body of a statue sits on its arms and legs (statue.ts says where those go) */
const seated = (r: Rig): Pose => ({ ...REST, lean: r.lean, nod: r.nod, turn: r.turn, open: r.open });

/** the longest step whatever falls over takes at once (s) */
const STEP = 1 / 60;

/** how far the wood has got, `t` seconds after the cut, in 团子 from the middle of the floor */
const woodReach = (t: number) => (t < 0.05 ? -9 : 11.5 * (t - 0.05) ** 1.3);
/** when it gets to someone standing `d` from there */
const woodAt = (d: number) => 0.05 + ((d + 0.2) / 11.5) ** (1 / 1.3);
/** and the colour coming back, from the first beat */
const thawReach = (t: number) => (t < 0 ? -9 : 26 * t ** 1.25);

export type Club = ReturnType<typeof makeClub>;

export function makeClub(THREE: Three, RoundedBoxGeometry: typeof RoundedBox, canvas: HTMLCanvasElement, o: ClubOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05040d);
  const camera = new THREE.PerspectiveCamera(o.wide ? 26 : 38, 1, 0.5, 120);

  const noise = noiseTexture(THREE);
  const u = clubUniforms(noise);
  const crowd = makeCrowd(THREE, RoundedBoxGeometry, u);

  // the screen's two pictures: lit, and cut into the boards
  const board = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 8;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    return { c, t, key: "" };
  };
  const lit = board();
  const cut = board();
  const room = makeRoom(THREE, u, o.gels, lit.t, o.wide);
  room.uniforms.uScreenA.value = lit.t;
  room.uniforms.uScreenB.value = cut.t;
  scene.add(room.under, crowd.mirror, room.group, crowd.group);

  /* ---- light ---- */
  const sky = new THREE.HemisphereLight(0xcfd6ff, 0x3a2070, 1.1);
  const key = new THREE.SpotLight(0xffffff, 2.2, 0, 0.5, 0.9, 0);
  key.position.set(3.4, 10.5, 7.4);
  key.target.position.set(0, 0.2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 30;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const rimL = new THREE.DirectionalLight(o.gels.list[1], 2.6);
  rimL.position.set(-6, 5, -5);
  const rimR = new THREE.DirectionalLight(o.gels.list[0], 2.6);
  rimR.position.set(6, 5, -5);
  scene.add(sky, key, key.target, rimL, rimR);
  const env = (() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const g = c.getContext("2d")!;
    const up = g.createLinearGradient(0, 0, 0, 64);
    up.addColorStop(0, "#dfe4ff");
    up.addColorStop(0.4, "#5b5690");
    up.addColorStop(0.6, "#231a42");
    up.addColorStop(1, "#0c0818");
    g.fillStyle = up;
    g.fillRect(0, 0, 128, 64);
    for (const [x, y, r, color] of [
      [92, 11, 19, "#ffffff"],
      [36, 15, 13, "#ffffff"],
      [64, 30, 10, "#ff7cc4"],
      [4, 28, 12, "#59c8ff"],
      [124, 28, 12, "#59c8ff"],
      [78, 34, 6, "#ffc46b"],
    ] as const) {
      const s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, color);
      s.addColorStop(1, `${color}00`);
      g.fillStyle = s;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    const out = pm.fromEquirectangular(t);
    pm.dispose();
    t.dispose();
    return out;
  })();
  scene.environment = env.texture;

  /* ---- a puff of dust, where something lands ---- */
  const puffTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,226,186,0.75)");
    r.addColorStop(0.5, "rgba(255,214,160,0.28)");
    r.addColorStop(1, "rgba(255,214,160,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const puffs = Array.from({ length: 26 }, () => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false;
    m.renderOrder = 5;
    scene.add(m);
    return { m, vx: 0, vy: 0, vz: 0, life: 0, full: 1, s: 1 };
  });
  let puffAt = 0;
  const dust = (x: number, y: number, z: number, n: number, power = 1) => {
    for (let i = 0; i < n; i++) {
      const p = puffs[puffAt++ % puffs.length];
      const a = Math.random() * 6.283;
      p.m.position.set(x + Math.cos(a) * 0.35, y + 0.08, z + Math.sin(a) * 0.3);
      p.vx = Math.cos(a) * (0.8 + Math.random()) * power;
      p.vz = Math.sin(a) * (0.6 + Math.random() * 0.6) * power;
      p.vy = 0.35 + Math.random() * 0.5;
      p.life = p.full = 0.55 + Math.random() * 0.4;
      p.s = (0.35 + Math.random() * 0.35) * power;
      p.m.visible = true;
    }
  };

  /* ---- the winner's stand ---- */
  const stand = new THREE.Group();
  const drum = new THREE.CylinderGeometry(0.92, 1.0, 0.46, 48);
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x5b3315, roughness: 0.5 });
  const band = new THREE.TorusGeometry(0.93, 0.035, 10, 56);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc04a, roughness: 0.22, metalness: 1 });
  const drumMesh = new THREE.Mesh(drum, drumMat);
  drumMesh.position.y = 0.23;
  drumMesh.castShadow = drumMesh.receiveShadow = true;
  const bandMesh = new THREE.Mesh(band, goldMat);
  bandMesh.rotation.x = Math.PI / 2;
  bandMesh.position.y = 0.46;
  stand.add(drumMesh, bandMesh);
  stand.visible = false;
  scene.add(stand);

  /* ---- who's here ---- */
  const bodies = new Map<string, Body>();
  let order: string[] = [];
  let show: Show = { kind: "idle" };
  let floor: Floor = floorOf([1], o.wide);
  let W = 1;
  let H = 1;
  let insets: Insets = { top: 60, bottom: 90, side: 14, right: 0 };
  /** the middle of the part they stand in (a phone on its side has its buttons on the right) */
  const midX = () => (W - insets.right) / 2;
  let last = -1;
  /** the room is wood (from a freeze) until the next first beat breaks it */
  let wooden = false;
  let thawFrom = -1;
  let energy = 0;
  let still = 0;
  let shake = 0;
  let mood = 0;
  let swing = 1;
  let tags: Tag[] = [];
  let sec = 0;
  let ballTurn = 0;
  let freshFrame = true;
  const freezeFrom = { yaw: 0, pitch: 0.4, dist: 14 };
  const warmSky = new THREE.Color(0xffd9ae);
  const warmGround = new THREE.Color(0x4a2a12);
  const warmKey = new THREE.Color(0xffd7a1);
  const warmRim = new THREE.Color(0xff9a4a);
  const coldKey = new THREE.Color(0x9fc4ff);
  const coldRim = new THREE.Color(0x5b9bff);
  const cam = { yaw: 0, pitch: 0.4, dist: 14, lx: 0, ly: 0.5, lz: 0, shift: 0 };
  const fitted = { pitch: 0.4, dist: 14, shift: 0, look: 0.5 };
  const say = (e: ClubEvent, id?: string) => o.onEvent?.(e, id);
  const v3 = new THREE.Vector3();

  /** Backwards, away from you, so its face still shows; to the side it was pushed, but never off the edge of the picture. */
  const tipTo = (b: Body, by: number) => {
    const edge = floor.half > 0.4 ? b.x / floor.half : 0;
    const side = by > 0 && edge > 0.8 ? Math.min(by, 0.1) : by < 0 && edge < -0.8 ? Math.max(by, -0.1) : by;
    return Math.PI / 2 - clamp(side, -1, 1) * 0.95;
  };

  /** how high the bench is on a phone, and how far back */
  const BENCH = 0.62;
  const benchAt = () => Math.min(floor.back - 1.9, -2.7);
  /** Everyone to their places: the ones still in on the floor, the ones out on the bench. */
  const lay = (now: number, jump: boolean) => {
    const list = order.map((id) => bodies.get(id)!).filter(Boolean);
    const winner = show.kind === "end" ? show.winner : null;
    const on = winner ? list.filter((b) => b.g.id === winner) : list.filter((b) => !b.bench);
    const off = winner ? list.filter((b) => b.g.id !== winner) : list.filter((b) => b.bench);
    // this phone's own stands in front of everyone, a little bigger
    const mine = o.wide ? undefined : on.find((b) => b.g.me);
    floor = pickFloor(on.length, !!mine);
    const line = mine ? [mine, ...on.filter((b) => b !== mine)] : on;
    line.forEach((b, i) => {
      const s = floor.spots[i];
      b.to = { x: winner ? 0 : s.x, y: winner ? 0.46 : 0, z: winner ? 0.4 : s.z, size: winner ? 1.18 : b === mine && on.length > 1 ? 1.12 : 1 };
    });
    room.spread.w = o.wide ? 15 : Math.max(5.5, floor.half * 2 + 2.6);
    room.spread.d = floor.front - floor.back + 6;
    fit();
    // the bench: higher on a TV, where the camera looks straight across the floor, and either side of the sign
    const step = o.wide ? 1.3 : BENCH;
    const benchZ = benchAt();
    const unit = px(1, step, benchZ).x - px(0, step, benchZ).x;
    const clear = ((px(room.uniforms.uScreen.value.x / 2, 3, room.wall.position.z).x - midX()) / unit || 0) + 0.25;
    const spots = o.wide ? wingsFor(off.length, clear, (midX() - 30) / unit) : benchFor(off.length);
    off.forEach((b, i) => (b.to = { x: spots[i].x, y: step + spots[i].z * 0.5, z: benchZ - spots[i].z * 0.72, size: 0.62 }));
    for (const i of [0, 1]) {
      const mine = o.wide ? spots.filter((s) => s.x < 0 === !!i) : i ? [] : spots;
      const xs = mine.map((s) => s.x);
      room.seat(i, mine.length ? { x0: Math.min(...xs, o.wide ? 99 : -1) - 0.55, x1: Math.max(...xs, o.wide ? -99 : 1) + 0.55, high: step, z: benchZ, rows: Math.max(...mine.map((s) => s.z + 1)) } : null);
    }
    for (const b of list) {
      const far = Math.hypot(b.to.x - b.x, b.to.z - b.z, b.to.y - b.y) > 0.05;
      if (!Number.isFinite(b.x) || (jump && far)) {
        Object.assign(b, { x: b.to.x, y: b.to.y, z: b.to.z, size: b.to.size });
        b.hop = null;
      } else if (far) b.hop = { at: now, x: b.x, y: b.y, z: b.z, size: b.size };
    }
  };

  /* ---- the camera ---- */
  const aim = (yaw: number, pitch: number, dist: number, lx: number, ly: number, lz: number, shift: number) => {
    camera.position.set(lx + Math.sin(yaw) * Math.cos(pitch) * dist, ly + Math.sin(pitch) * dist, lz + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(lx, ly, lz);
    camera.setViewOffset(W, H, insets.right / 2, -shift, W, H);
    camera.updateMatrixWorld();
  };
  const px = (x: number, y: number, z: number) => {
    v3.set(x, y, z).project(camera);
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H };
  };
  /** How far back to stand so a floor of people fits between the top bar and the buttons. */
  const fitOf = (f: Floor, end: boolean, share = 0, spare = 0.68) => {
    const half = end ? 1.45 : Math.max(0.9, f.half + spare);
    const z1 = end ? 1.1 : f.front + 0.55;
    const z0 = end ? -0.6 : f.back - 0.4;
    const tall = end ? 2.3 : 1.45;
    const pitch = o.wide ? 0.21 : end ? 0.14 : f.rows > 3 ? 0.56 : f.rows > 2 ? 0.5 : f.rows > 1 ? 0.42 : 0.3;
    const free = H - insets.bottom - insets.top;
    const most = free * (share || (o.wide ? (end ? 0.66 : 0.58) : 0.6));
    const measure = (dist: number) => {
      aim(0, pitch, dist, 0, 0.5, 0, 0);
      return { wide: Math.max(Math.abs(px(half, 0.4, z1).x - midX()), Math.abs(px(half, 0.4, z0).x - midX())), foot: px(0, 0, z1).y, top: Math.min(px(0, tall, z0).y, px(0, tall, z1).y), one: px(0.5, 0.5, 0).x - px(-0.5, 0.5, 0).x };
    };
    let near = 3;
    let far = 90;
    for (let i = 0; i < 22; i++) {
      const mid = (near + far) / 2;
      const m = measure(mid);
      if (m.wide > midX() - insets.side || m.foot - m.top > most) near = mid;
      else far = mid;
    }
    return { pitch, dist: far, ...measure(far) };
  };
  /** The rows that show everyone biggest here. */
  const pickFloor = (n: number, solo: boolean): Floor => {
    if (n < 1) return floorOf([1], o.wide);
    const all = floorsFor(n, o.wide, solo);
    if (all.length === 1 || W < 2 || H < 2) return all[0];
    let best = all[0];
    let big = 0;
    for (const f of all) {
      const one = fitOf(f, false).one;
      if (one > big * 1.03) ((big = one), (best = f));
    }
    return best;
  };
  /** The sign on the wall fills the room between `top` and `head` (their screen heights), as the camera stands now. */
  const hangSign = (wallZ: number, top: number, head: number, share: number, most: number) => {
    const at = (y: number) => px(0, y, wallZ).y;
    const space = Math.max(40, head - top);
    const one = at(3) - at(4);
    const size = clamp((space * share) / one, 1.4, Math.min(most, ((midX() - 6) / one) * 2));
    let lo = 0;
    let hi = 24;
    for (let i = 0; i < 20; i++) {
      const y = (lo + hi) / 2;
      if (at(y) > top + space / 2) lo = y;
      else hi = y;
    }
    room.uniforms.uScreen.value.set(size, Math.max(size / 2 + 0.2, lo));
  };
  const fit = () => {
    if (W < 2 || H < 2) return;
    const end = show.kind === "end" && !!show.winner;
    const m = fitOf(floor, end, end ? o.close : 0);
    const free = { top: insets.top, bottom: H - insets.bottom };
    fitted.pitch = m.pitch;
    fitted.dist = m.dist;
    // the floor sits low: the screen on the wall has the room above it
    const slack = free.bottom - free.top - (m.foot - m.top);
    fitted.shift = free.top + slack * (o.wide ? 0.62 : end ? 0.7 : 0.94) - m.top;
    // the wall behind them, its screen in the middle of the room that's left over their heads
    const benched = end || order.some((id) => bodies.get(id)?.bench);
    const wallZ = Math.min(floor.back - (benched ? 3.6 : 2.5), -3.6);
    room.wall.position.z = room.wallBelow.position.z = wallZ;
    aim(0, m.pitch, m.dist, 0, 0.5, 0, fitted.shift);
    // (on a phone whoever is out sits right under the sign: it hangs over their heads too)
    const out = end || o.wide ? 0 : order.filter((id) => bodies.get(id)?.bench).length;
    const row = out ? Math.max(...benchFor(out).map((s) => s.z)) : 0;
    const heads = out ? px(0, BENCH + row * 0.5 + 0.8, benchAt() - row * 0.72).y : Infinity;
    hangSign(wallZ, free.top, Math.min(heads, m.top + fitted.shift), o.wide ? 1.05 : 0.94, o.wide ? 6 : 6.2);
    // the mirror ball in the corner over their heads, clear of the screen; the lamps hang out of sight
    const ground = (sx: number, sy: number, z: number) => {
      const p = new THREE.Vector3((sx / W) * 2 - 1, 1 - (sy / H) * 2, 0.5).unproject(camera).sub(camera.position);
      const k = (z - camera.position.z) / p.z;
      return { x: camera.position.x + p.x * k, y: camera.position.y + p.y * k };
    };
    const rpx = clamp(Math.min(W, H) * (o.wide ? 0.075 : 0.085), 26, 80);
    const hangs = ground(o.wide ? W * 0.17 : rpx * 1.25, free.top + rpx * (o.wide ? 1.15 : 1.05), -0.6);
    const unit = px(1, hangs.y, -0.6).x - px(0, hangs.y, -0.6).x;
    room.hang({ x: hangs.x, y: hangs.y, r: rpx / unit }, ground(midX(), free.top, 0).y, wallZ, o.wide);
    room.uniforms.uStage.value = Math.max(5.5, floor.half + 4);
  };

  return {
    renderer,
    scene,
    camera,
    crowd,
    room,
    uniforms: u,
    bodies,
    get tags() {
      return tags;
    },
    get fit() {
      return { ...fitted, floor: floor.rows, screen: room.uniforms.uScreen.value.toArray() };
    },

    resize(w: number, h: number, ratio: number, next: Insets) {
      W = Math.max(1, w);
      H = Math.max(1, h);
      insets = next;
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      if (order.length) lay(Math.max(0, last), true);
      else fit();
      freshFrame = true;
    },

    /** What the screen on the wall says: lit while they dance, cut into the boards once it's wood. */
    signs(a: Sign | null, b: Sign | null) {
      for (const [s, t] of [
        [a, lit],
        [b, cut],
      ] as const) {
        const k = s ? signKey(s) : "-";
        if (k === t.key) continue;
        t.key = k;
        drawSign(t.c, s ?? {}, o.font);
        t.t.dispose();
        t.t.needsUpdate = true;
      }
    },

    guests(list: Guest[], now: number) {
      const was = order.join();
      order = list.map((g) => g.id);
      let moved = false;
      for (const [id] of bodies) if (!order.includes(id)) (bodies.delete(id), (moved = true));
      list.forEach((g, k) => {
        let b = bodies.get(g.id);
        if (!b) {
          b = { g, k, seed: crowd.seed(g.id), bench: !!g.out && show.kind !== "freeze", x: NaN, y: 0, z: 0, size: 1, to: { x: 0, y: 0, z: 0, size: 1 }, hop: null, now: { ...REST }, held: { ...REST }, rig: null, limb: 0, sprung: 0, crowned: false, lift: 0, vy: 0, landed: true, fall: 0, fallV: 0, fallTo: Math.PI / 2, finger: null, aimed: -1e9, wood: 0, crack: 0, gold: 0, burstAt: -1e9, poke: -1e9 };
          bodies.set(g.id, b);
          moved = true;
        }
        if (g.moved && !b.g.moved && b.fall === 0 && b.finger === null && b.aimed < now - 400) b.fallTo = tipTo(b, b.seed > 0.5 ? 0.5 : -0.5);
        // whoever goes out stays where they fell until the music starts again
        if (show.kind === "idle" && b.bench !== !!g.out) (b.bench = !!g.out), (moved = true);
        b.g = g;
        b.k = k;
      });
      crowd.sync(list.map((g) => ({ id: g.id, color: g.color, prop: g.prop })));
      if (moved || was !== order.join()) lay(now, was === "");
      freshFrame = true;
    },

    show(next: Show, now: number) {
      const was = show;
      show = next;
      freshFrame = true;
      if (next.kind === "freeze") {
        // time stops: everyone as they are, wherever they are
        for (const b of bodies.values()) {
          b.held = { ...b.now };
          b.lift = b.y - b.to.y + b.now.y * b.size;
          b.vy = 0;
          b.landed = b.lift < 0.02;
          b.rig = rigOf(next.pose, b.seed, next.round);
        }
        if (was.kind !== "freeze" || was.at !== next.at) swing = next.round % 2 ? 1 : -1;
        wooden = true;
        thawFrom = -1;
      } else if (next.kind === "dance") {
        thawFrom = wooden ? next.tempo.start : -1;
        if (was.kind !== "dance" || was.round !== next.round) {
          let changed = false;
          for (const b of bodies.values())
            if (b.bench !== !!b.g.out) {
              // (they fall in with the others once they've burst out)
              if (!wooden) b.bench = !!b.g.out;
              changed = true;
            }
          if (changed && !wooden) lay(now, false);
        }
      } else if (next.kind === "end") {
        thawFrom = wooden ? now + 250 : -1;
        for (const b of bodies.values()) b.bench = next.winner ? b.g.id !== next.winner : false;
        lay(now, false);
      } else if (was.kind !== "idle") {
        if (wooden) thawFrom = now;
        for (const b of bodies.values()) b.bench = !!b.g.out;
        lay(now, false);
      }
      stand.visible = next.kind === "end" && !!next.winner;
      stand.position.set(0, 0, 0.4);
      if (was.kind === "end" && next.kind !== "end") lay(now, false);
      fit();
    },

    /** The phone in the hand: how much it's moving (0 still, 1 dancing), in the ready room. */
    feel(e: number) {
      energy = e;
    },
    /** How far this phone's own is from giving itself away in the hold (0 still, 1 caught): its cracks. */
    crack(id: string, k: number) {
      const b = bodies.get(id);
      if (b) b.crack = Math.max(b.crack, clamp(k) * 0.92);
    },
    /** A finger on one: it tips the way it's pushed (`by` -1 left to 1 right); null lets it go. */
    push(id: string, by: number | null) {
      const b = bodies.get(id);
      if (!b) return;
      if (by === null) {
        b.finger = null;
        return;
      }
      if (Math.abs(b.fall) < 0.03) b.fallTo = tipTo(b, by);
      b.finger = Math.abs(by);
    },
    /** Which way the next one pushed over goes: -1 left, 1 right, 0 straight back. */
    aimAt(id: string, by: number, now: number) {
      const b = bodies.get(id);
      if (!b || b.fall > 0.3) return;
      b.fallTo = tipTo(b, by);
      b.aimed = now;
    },
    /** A tap on one that's only dancing: it hops. */
    poke(id: string, now: number) {
      const b = bodies.get(id);
      if (b) b.poke = now;
    },
    /** Who is under a finger (the nearest one, if it's near enough). */
    at(x: number, y: number): string | null {
      let best: string | null = null;
      let near = 1.05;
      for (const t of tags) {
        if (t.bench) continue;
        const dx = Math.abs(x - t.x) / (t.px * 0.78);
        const mid = (t.y + t.head) / 2;
        const dy = Math.abs(y - mid) / ((t.y - t.head) * 0.5 + 18);
        const d = Math.max(dx, dy * 0.95) + 0.25 * Math.hypot(dx, dy);
        if (d < near * 1.25 && Math.max(dx, dy) < near) {
          near = Math.max(dx, dy);
          best = t.id;
        }
      }
      return best;
    },

    /** Move everything on to `now` (ms). Drawing is apart, so a test can step without it. */
    update(now: number) {
      const first = last < 0;
      const dt = first ? 0.016 : clamp((now - last) / 1000, 0, 0.1);
      last = now;
      sec += dt;
      const s = show;
      const list = order.map((id) => bodies.get(id)!).filter(Boolean);

      /* the music */
      let beat = NaN;
      let slow = false;
      let power = 1;
      let pulse = 0;
      let level = 0.5;
      let part: ReturnType<typeof partAt> = "play";
      if (s.kind === "dance") {
        beat = beatAt(s.tempo, now);
        part = partAt(s.tempo, now);
        slow = part === "slow";
        level = clamp(0.55 + s.round * 0.06, 0, 0.92);
        pulse = part === "wait" ? 0.25 : 1;
        if (part === "fake") power = 0.05;
        if (part === "wait") power = wooden ? 1 : 0.55 + 0.45 * clamp((now - s.tempo.start) / 600 + 1);
      } else if (s.kind === "end") {
        beat = s.tempo && now >= s.tempo.start ? beatAt(s.tempo, now) : (now - s.at) / 500;
        pulse = 0.8;
      } else if (s.kind === "idle") {
        beat = now / 640;
        pulse = 0.42;
        power = 0.8;
      }

      /* wood, and out of it */
      const ft = s.kind === "freeze" ? (now - s.at) / 1000 : 0;
      if (s.kind === "freeze") {
        u.uWood.value = o.calm ? 40 : woodReach(ft);
        u.uThaw.value = -9;
        u.uFlare.value = o.calm ? 0 : clamp(1.25 - ft * 0.9) * (ft < 1.6 ? 1 : 0);
      } else if (wooden && thawFrom >= 0) {
        const t = (now - thawFrom) / 1000;
        u.uWood.value = 40;
        u.uThaw.value = o.calm ? (t >= 0 ? 60 : -9) : thawReach(t);
        u.uFlare.value = t < 0 ? 0 : clamp(1.1 - t * 1.6);
        for (const b of list) {
          if (b.burstAt > thawFrom - 1) continue;
          if (t < 0) {
            // about to break: they strain at it
            b.crack = Math.max(b.crack, clamp((t + 0.75) / 0.75) * 0.95);
            continue;
          }
          if (Math.hypot(b.x, b.z) < u.uThaw.value - 0.2) {
            b.burstAt = now;
            b.crack = 0;
            b.landed = true;
            b.lift = 0;
            if (!o.calm) {
              room.burst(b.x, b.y, b.z, b.bench ? 5 : list.length > 9 ? 9 : 14, new THREE.Color(b.g.color), b.bench ? 0.6 : 1);
              b.poke = now;
            }
            say("burst", b.g.id);
          }
        }
        if (t > 0.9) {
          wooden = false;
          thawFrom = -1;
          u.uWood.value = u.uThaw.value = -9;
          u.uFlare.value = 0;
          for (const b of list) b.crack = 0;
          if (s.kind === "dance") {
            let changed = false;
            for (const b of list) if (b.bench !== !!b.g.out) (b.bench = !!b.g.out), (changed = true);
            if (changed) (lay(now, false), say("hop"));
          }
        }
      } else if (!wooden) {
        u.uWood.value = u.uThaw.value = -9;
        u.uFlare.value = 0;
      }
      const isWood = (x: number, z: number) => wooden && Math.hypot(x, z) < u.uWood.value - 0.2 && !(Math.hypot(x, z) < u.uThaw.value - 0.2);

      /* everyone */
      const stands: Stand[] = [];
      for (const b of list) {
        const stiff = isWood(b.x, b.z);
        let pose: Pose = REST;
        let eyes: Eyes = "open";
        let step = dt;
        let clock = sec + b.seed * 10;
        const down = !!b.g.moved;

        /* where it stands */
        if (b.hop) {
          const long = Math.hypot(b.to.x - b.hop.x, b.to.z - b.hop.z);
          const ms = o.calm ? 1 : 260 + Math.min(620, long * 150);
          const k = (now - b.hop.at) / ms;
          if (k >= 1) {
            Object.assign(b, { x: b.to.x, y: b.to.y, z: b.to.z, size: b.to.size });
            b.hop = null;
          } else if (!stiff) {
            const e = inOut(k) * 0.35 + clamp(k) * 0.65;
            const up = Math.min(1.7, 0.35 + long * 0.28);
            b.x = mix(b.hop.x, b.to.x, e);
            b.z = mix(b.hop.z, b.to.z, e);
            b.y = mix(b.hop.y, b.to.y, e) + 4 * up * k * (1 - k);
            b.size = mix(b.hop.size, b.to.size, e);
          }
        }

        if (s.kind === "freeze" || stiff) {
          /* stopped dead */
          const t = s.kind === "freeze" ? ft : 9;
          const shape = b.rig ?? (b.rig = rigOf(-1, b.seed));
          // as they are until the wood gets to them; then arms and legs spring out, into what the wall asks for
          const from = woodAt(Math.hypot(b.x, b.z)) - 0.03;
          const k = o.calm ? 1 : pop((t - from) / 0.21);
          if (s.kind === "freeze") b.limb = k;
          pose = s.kind === "freeze" ? mixPose(b.held, seated(shape), k) : { ...b.now };
          pose.y = 0;
          if (s.kind === "freeze" || !b.landed) {
            // hung in the air until the wood has them; then down, like the wood they are
            const fallsAt = 0.52 + b.seed * 0.12;
            if (o.calm) (b.lift = 0), (b.landed = true);
            if (!b.landed && t > fallsAt) {
              b.vy -= 30 * dt;
              b.lift += b.vy * dt;
              if (b.lift <= 0) {
                b.lift = 0;
                if (Math.abs(b.vy) > 2.4) {
                  b.vy = -b.vy * 0.26;
                  shake = Math.max(shake, 0.05);
                } else (b.landed = true), (b.vy = 0);
                dust(b.x, b.y, b.z, 3);
                say("land", b.g.id);
              }
            }
          }
          eyes = "blank";
          step = s.kind === "freeze" && t < from + 0.24 ? Math.max(dt, 0.03) : 0;
          clock = b.seed * 10;
          b.now = pose;
          // straining at it, just before the first beat
          if (wooden && thawFrom >= 0 && now < thawFrom && now > thawFrom - 450 && !o.calm) pose = { ...pose, lean: pose.lean + Math.sin(now * 0.09 + b.seed * 9) * 0.025 };
        } else if (s.kind === "dance") {
          b.lift = 0;
          if (part === "wait" && !(b.burstAt > s.tempo.start - 1)) {
            pose = { ...REST, y: 0.03 * Math.abs(Math.sin(sec * 5 + b.seed * 9)), squash: 0.03 * Math.sin(sec * 5 + b.seed * 9) };
          } else if (part === "fake") {
            // the music dropped out: they stop where they are, and look about
            pose = { ...b.now, y: 0, squash: 0.02, turn: b.now.turn + Math.sin(sec * 2.6 + b.seed * 9) * 0.02 };
            eyes = "blank";
          } else pose = poseAt(beat, b.bench ? 0.35 : level, slow, b.k);
          b.now = pose;
        } else if (s.kind === "end") {
          if (s.winner === b.g.id) {
            // on the drum, turning to gold: both arms up, one leg kicked
            b.rig = crownRig();
            pose = seated(b.rig);
            step = Math.max(dt, 0.03);
          } else pose = poseAt(beat, 0.9, false, b.k);
          b.now = pose;
        } else {
          /* about, before the music */
          const f = (sec / 5.5 + b.seed * 5) % 1;
          const hop = f < 0.09 ? f / 0.09 : 0;
          pose = o.calm ? REST : { ...REST, y: 0.18 * 4 * hop * (1 - hop), squash: 0.03 * Math.sin(sec * 2.4 + b.seed * 8), turn: Math.sin(sec * 0.55 + b.seed * 11) * 0.34, lean: Math.sin(sec * 0.9 + b.seed * 4) * 0.045, left: 0.12, right: 0.12 };
          if (b.g.me) {
            // this phone's own: it does what the phone does, and turns to wood when the phone is held still
            if (energy > 0.16) {
              still = 0;
              if (b.wood > 0.6) {
                room.burst(b.x, b.y, b.z, 12, new THREE.Color(b.g.color), 0.9);
                b.poke = now;
                say("burst", b.g.id);
              }
              b.wood = Math.max(0, b.wood - dt * 9);
              pose = poseAt((now / 1000) * 2.2, clamp(energy), false, 0);
            } else if (energy >= 0) {
              still += dt;
              const w = clamp((still - 0.45) / 0.7);
              if (w >= 1 && b.wood < 1) (say("knock", b.g.id), (shake = Math.max(shake, 0.03)));
              b.wood = Math.max(b.wood, w);
              if (b.wood > 0.02) {
                // held still: a statue already, a new one each time
                if (b.limb === 0) ((b.rig = rigOf(-1, b.seed, Math.floor(sec))), (b.sprung = now));
                pose = seated(b.rig!);
              }
            }
            if (b.wood > 0.5) eyes = "blank";
          }
          b.now = pose;
        }

        /* arms and legs: out for as long as it's a statue, and folded away as it breaks out */
        const crowned = s.kind === "end" && s.winner === b.g.id && now - s.at > 450;
        if (crowned && !b.crowned) b.sprung = now;
        b.crowned = crowned;
        if (crowned || (s.kind === "idle" && !!b.g.me && b.wood > 0.02)) b.limb = o.calm ? 1 : pop((now - b.sprung) / 240);
        else if (s.kind !== "freeze" && !stiff) b.limb = o.calm ? 0 : Math.max(0, b.limb - dt * 9);

        /* a tap, or breaking out: up it goes */
        if (!stiff && !down && !o.calm) {
          const j = jumpAt((now - b.poke) * (b.bench ? 1.2 : 1));
          if (j) pose = { ...j, lean: pose.lean, turn: pose.turn + (b.burstAt === b.poke ? 0 : (now - b.poke) * 0.0112) };
        }

        /* pushed over, or getting up again */
        if (b.finger !== null) {
          const want = clamp(b.finger, -0.12, 0.42);
          b.fallV = 0;
          b.fall += (want - b.fall) * Math.min(1, dt * 26);
        } else if (down) {
          if (o.calm) b.fall = 1;
          // (in small steps: at fifteen pictures a second one long step would have it bouncing, and thudding, for ever)
          for (let left = dt; left > 1e-4 && (b.fall < 1 || b.fallV !== 0); left -= STEP) {
            const h = Math.min(left, STEP);
            b.fallV += (3.2 + 24 * Math.sin((Math.max(0.03, b.fall) * Math.PI) / 2)) * h;
            b.fall += b.fallV * h;
            if (b.fall >= 1) {
              b.fall = 1;
              if (b.fallV > 1.1) {
                say("thud", b.g.id);
                shake = Math.max(shake, 0.02 + b.fallV * 0.012);
                dust(b.x + Math.cos(b.fallTo) * 0.9, b.y, b.z, 5, 1.2);
                b.fallV *= -0.3;
              } else b.fallV = 0;
            }
          }
        } else if (b.fall !== 0 || b.fallV !== 0) {
          // back up, rocking like the toy that can't be knocked down
          b.fallV += (-95 * b.fall - 7.5 * b.fallV) * dt;
          b.fall = clamp(b.fall + b.fallV * dt, -0.4, 1);
          if (o.calm || (Math.abs(b.fall) < 0.004 && Math.abs(b.fallV) < 0.05)) b.fall = b.fallV = 0;
        }
        if (down || b.fall > 0.55) eyes = "cross";

        if (s.kind !== "freeze" && !(wooden && thawFrom >= 0)) b.crack = Math.max(0, b.crack - dt * 3);
        const wantGold = s.kind === "end" && s.winner === b.g.id && now - s.at > 500 ? 1 : 0;
        if (wantGold && b.gold === 0) say("gold", b.g.id);
        b.gold = o.calm ? wantGold : clamp(b.gold + (wantGold ? dt * 1.5 : -dt * 6));
        if (s.kind !== "idle" || !b.g.me) b.wood = Math.max(0, b.wood - dt * 8);

        // (tipped the other way while it rocks)
        const tip = b.fall < 0;
        stands.push({
          id: b.g.id,
          x: b.x,
          y: b.y + b.lift,
          z: b.z,
          size: b.size,
          face: s.kind === "end" && s.winner === b.g.id ? (o.calm ? 0.2 : Math.sin((now - s.at) * 0.0011) * 0.62) : 0,
          fall: Math.abs(b.fall),
          fallTo: b.fallTo + (tip ? Math.PI : 0),
          pose,
          // (as they fold away they go with the dancing body)
          rig: b.rig && { ...b.rig, lean: pose.lean, nod: pose.nod, turn: pose.turn },
          limb: b.limb,
          t: clock,
          dt: step,
          eyes: b.gold > 0.5 ? "blank" : eyes,
          wood: b.wood,
          crack: b.crack,
          gold: b.gold,
          light: slow,
          bright: b.bench && s.kind !== "end" ? 0.5 : b.g.asleep ? 0.42 : 1,
          asleep: !!b.g.asleep && s.kind === "idle",
        });
      }
      crowd.draw(stands, (x, _y, z) => (isWood(x, z) ? 1 : 0));

      /* the room */
      const woodNow = wooden && !(thawFrom >= 0 && now >= thawFrom);
      const want = woodNow ? 1 : 0;
      mood = first || o.calm ? want : mood + (want - mood) * Math.min(1, dt * (want ? 5 : 9));
      u.uBeat.value = Number.isFinite(beat) ? Math.max(0, beat) : 0;
      u.uPulse.value = s.kind === "freeze" ? 0.4 : pulse;
      u.uPower.value += (power - u.uPower.value) * Math.min(1, dt * (power < u.uPower.value ? 40 : 14));
      u.uCold.value += ((slow ? 1 : 0) - u.uCold.value) * Math.min(1, dt * 8);
      room.uniforms.uWarm.value = mood;
      const p = u.uPower.value;
      const hit = Number.isFinite(beat) && beat >= 0 ? Math.exp(-(beat % 1) * 3) * pulse : 0;
      const cold = u.uCold.value;
      sky.intensity = mix(0.95 * mix(0.25, 1, p), 0.34, mood);
      sky.color.set(0xcfd6ff).lerp(warmSky, mood);
      sky.groundColor.set(o.gels.list[Math.floor(Math.max(0, beat || 0)) % 4]).multiplyScalar(0.35 + 0.5 * hit).lerp(warmGround, mood);
      key.intensity = mix((1.7 + 0.35 * hit) * mix(0.18, 1, p) * mix(1, 0.55, cold), 3.4, mood);
      key.color.set(0xffffff).lerp(coldKey, cold * 0.7).lerp(warmKey, mood);
      rimL.intensity = mix((2.3 + 1.2 * hit) * mix(0.3, 1, p), 1.1, mood);
      rimR.intensity = mix((2.3 + 1.2 * hit) * mix(0.3, 1, p), 1.5, mood);
      rimL.color.set(o.gels.list[1]).lerp(coldRim, cold).lerp(warmRim, mood);
      rimR.color.set(o.gels.list[0]).lerp(warmRim, mood);
      scene.environmentIntensity = mix(0.72 * mix(0.35, 1, p), 0.24, mood);
      if (!woodNow) ballTurn += dt * (slow ? 0.25 : 0.6);
      room.ball.rotation.y = ballTurn;
      room.uniforms.uBall.value.w = ballTurn;
      room.step(woodNow && !o.calm ? 0 : dt, s.kind === "idle" ? 0.35 : s.kind === "end" ? 1 : 0.75);
      const swept = Number.isFinite(beat) ? beat : 0;
      room.beams.forEach((m, i) => {
        const a = (swept / (slow ? 16 : 8)) * Math.PI + i * 1.7;
        if (!woodNow) m.rotation.set(0.32 + 0.16 * Math.sin(a * 0.7), 0, 0.62 * Math.sin(a) + (i - 1.5) * 0.14);
        const mat = m.material as THREE_NS.ShaderMaterial;
        mat.uniforms.uA.value = (0.10 + 0.16 * hit) * p * (1 - mood) * (s.kind === "idle" ? 0.6 : 1);
      });
      room.lampMat.uniforms.uA.value = 0.15 * mood;

      /* dust */
      for (const q of puffs) {
        if (q.life <= 0) continue;
        q.life -= dt;
        if (q.life <= 0) {
          q.m.visible = false;
          continue;
        }
        q.m.position.x += q.vx * dt;
        q.m.position.y += q.vy * dt;
        q.m.position.z += q.vz * dt;
        q.vx *= 1 - dt * 3;
        q.vz *= 1 - dt * 3;
        const k = 1 - q.life / q.full;
        q.m.scale.setScalar(q.s * (1 + k * 2));
        (q.m.material as THREE_NS.SpriteMaterial).opacity = 0.5 * (1 - k);
      }

      /* the camera */
      const base = fitted;
      let yaw = o.calm ? 0 : Math.sin(sec * 0.42) * (o.wide ? 0.2 : 0.13);
      let pitch = base.pitch;
      let dist = base.dist * (1 - 0.012 * hit * (o.calm ? 0 : 1));
      let snap = false;
      if (s.kind === "freeze" && !o.calm) {
        // round them while they hang there, then home to the front, where every face can be tapped
        const T = o.wide ? 3.3 : 1.55;
        const far = (o.wide ? 1.15 : 0.92) * swing;
        const a = ease(ft / (T * 0.42));
        const c = inOut((ft - T * 0.38) / (T * 0.62));
        const from = freezeFrom;
        yaw = mix(mix(from.yaw, far, a), 0, c);
        pitch = mix(mix(from.pitch, base.pitch * 0.5, a), base.pitch, c);
        dist = mix(mix(from.dist, base.dist * (o.wide ? 0.72 : 0.8), a), base.dist, c);
        snap = true;
      } else {
        if (s.kind === "end" && !o.calm) yaw = Math.sin(sec * 0.5) * 0.22;
        freezeFrom.yaw = cam.yaw;
        freezeFrom.pitch = cam.pitch;
        freezeFrom.dist = cam.dist;
      }
      const near = first || snap || o.calm ? 1 : Math.min(1, dt * 4.2);
      cam.yaw += (yaw - cam.yaw) * near;
      cam.pitch += (pitch - cam.pitch) * near;
      cam.dist += (dist - cam.dist) * near;
      cam.shift += (base.shift - cam.shift) * (first || o.calm ? 1 : Math.min(1, dt * 5));
      shake = o.calm ? 0 : shake * Math.exp(-dt * 9);
      const sx = shake * Math.sin(now * 0.11);
      const sy = shake * Math.cos(now * 0.137);
      aim(cam.yaw, cam.pitch, cam.dist, sx, 0.5 + sy, 0, cam.shift);

      /* where everyone is on the glass */
      tags = stands.map((q) => {
        const b = bodies.get(q.id)!;
        const foot = px(q.x, b.y, q.z + 0.52 * q.size);
        const head = px(q.x, b.y + (1.22 + 0.4 * Math.min(1, b.limb)) * q.size, q.z);
        const side = px(q.x + 0.5, b.y + 0.5, q.z);
        const other = px(q.x - 0.5, b.y + 0.5, q.z);
        return { id: q.id, x: foot.x, y: foot.y, head: head.y, px: Math.max(8, Math.hypot(side.x - other.x, side.y - other.y)), bench: b.bench };
      });
      freshFrame = false;
    },

    get fresh() {
      return freshFrame;
    },

    draw() {
      renderer.render(scene, camera);
    },

    /**
     * A still of the floor as it is now, for the photo strip: closer, lower and from one side, everyone
     * in it. Drawn over the live picture and put back at once, so nobody sees it happen.
     */
    photo(w: number, h: number, side = 1): HTMLCanvasElement {
      const was = { W, H, insets, ratio: renderer.getPixelRatio(), shift: fitted.shift, pitch: fitted.pitch, dist: fitted.dist };
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const hidden = [room.wall, room.wallBelow].map((m) => m.position.z);
      const screen = room.uniforms.uScreen.value.clone();
      W = w;
      H = h;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      insets = { top: 0, bottom: 0, side: w * 0.04, right: 0 };
      // (room for arms held out)
      const tight = fitOf(floor, false, 0.74, 0.98);
      const low = Math.min(tight.pitch, 0.34);
      aim(0.26 * side, low, tight.dist, 0, 0.5, 0, 0);
      const mid = (px(0, 0, floor.front + 0.55).y + px(0, 1.45, floor.back - 0.4).y) / 2;
      aim(0.26 * side, low, tight.dist, 0, 0.5, 0, h * 0.67 - mid);
      // (the sign whole, over their heads)
      hangSign(room.wall.position.z, h * 0.035, px(0, 1.3, floor.back - 0.4).y, 1, 6.2);
      renderer.render(scene, camera);
      out.getContext("2d")!.drawImage(renderer.domElement, 0, 0, w, h);
      W = was.W;
      H = was.H;
      insets = was.insets;
      Object.assign(fitted, { shift: was.shift, pitch: was.pitch, dist: was.dist });
      room.wall.position.z = hidden[0];
      room.wallBelow.position.z = hidden[1];
      room.uniforms.uScreen.value.copy(screen);
      renderer.setPixelRatio(was.ratio);
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      aim(cam.yaw, cam.pitch, cam.dist, 0, 0.5, 0, cam.shift);
      renderer.render(scene, camera);
      return out;
    },

    dispose() {
      crowd.dispose();
      room.dispose();
      noise.dispose();
      env.dispose();
      lit.t.dispose();
      cut.t.dispose();
      puffTex.dispose();
      puffs.forEach((q) => (q.m.material as THREE_NS.SpriteMaterial).dispose());
      drum.dispose();
      drumMat.dispose();
      band.dispose();
      goldMat.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
