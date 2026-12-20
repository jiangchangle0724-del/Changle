// The board's 3D layer (world3d.js, built on its own, loaded only where it's wanted: ui/World3D.tsx).
// A transparent WebGL canvas over the board, its camera the board's own CSS camera (ui/Ride.tsx
// viewBoard) worked out as a matrix, so what stands on the board stands exactly on its spaces, at rest,
// while the phone's map is dragged and zoomed, and on a ride. On it: each team's traveler, a real person
// (MakeHuman's CC0 bodies, media/3d/*.glb) with the team's own thing (camera, neck pillow, flag,
// backpack, suitcase, globe), on a base of the team's colour; they walk and run from space to space,
// face the table between moves, wave when their turn comes and react to what happens to them (the
// moods the 2D tokens play). Real light and soft shadows fall on the board under them.
import {
  ACESFilmicToneMapping,
  AdditiveAnimationBlendMode,
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  AnimationUtils,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  LoopOnce,
  LoopRepeat,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  RingGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  VectorKeyframeTrack,
  WebGLRenderer,
  type KeyframeTrack,
  type SkinnedMesh,
  type Texture,
} from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CALM, SHADOW_REST, drawDue, shadowDue } from "./pace";
import { shareSkeletons } from "./skeletons";
import { landmarkTown } from "./landmarks";
import { Globe, type GlobeIn, type GlobeOptions } from "./globe";
import { Dice3D, type DiceIn } from "./dice";
import { Cards, type CamNow, type CardColors, type DrawIn } from "./cards";
import { Sparks } from "./sparks";
import { Pins, type OwnerIn } from "./pins";
import { bakePrint, type BoardPrint, type Paper, type PrintIn } from "./print";
import { Room, type RoomNow } from "./room";
import { askOnly, askScene, askShadows, built, open, pictures, sliceFor } from "./warm";

/** The board camera as ui/Ride.tsx keeps it (its `Cam`). */
export interface CamIn {
  z: number;
  tx: number;
  ty: number;
  rot: number;
  tilt: number;
  g: number;
  fade: number;
  mz?: number;
  mx?: number;
  my?: number;
}
export interface TokenIn {
  seat: number;
  /** Which character (and colour): 0 to 5, as art/characters.tsx CHARACTERS. */
  kind: number;
  /** Where it stands (board units, the table unturned), and how big (crowded spaces draw them smaller). */
  x: number;
  y: number;
  k: number;
  mood: string;
  now: boolean;
  /** How high its 2D token is off the board (board units): a flight straight over the middle. */
  hop: number;
  /** Dancing Rio's samba lesson. */
  dance: boolean;
}
export interface BuildingIn {
  /** The space. */
  at: number;
  /** 1 to 4 houses, or 5: a hotel. */
  n: number;
  /** Where they stand (board units, the table unturned), and the space's angle (radians). */
  x: number;
  y: number;
  angle: number;
  /** The owner's colour (on a hotel's sign), or null. */
  owner: string | null;
  /** Rent being paid there: they bounce. */
  rent: boolean;
}
export interface RideIn {
  seat: number;
  x: number;
  y: number;
}
export interface FrameIn {
  cam: CamIn;
  /** The board's width as it shows (px), and the camera's lens and pivot (ui/Ride.tsx CAM). */
  size: number;
  lens: number;
  ay: number;
  /** The board's frame (px) to the canvas (px): canvas = (ox + m X, oy + m Y). */
  m: number;
  ox: number;
  oy: number;
  /** The canvas as it shows (CSS px). */
  w: number;
  h: number;
  tokens: TokenIn[];
  ride: RideIn | null;
  buildings: BuildingIn[];
  /** How big the tokens are drawn (art/RoundBoard.tsx TOKEN_SCALE). */
  scale: number;
  /** The fog the board wears on a ride (a CSS mask), worn by the canvas too. */
  mask: string;
  /** The globe in the middle: the team on turn's city, the latest flight, the table's rest (globe.ts). */
  globe?: GlobeIn | null;
  /** How far through its day the room is (0 to 1: room.ts), the game's time. */
  day?: number;
  /** The throw in play (dice.ts): the dice fly in and lie on the board beside the thrower. */
  dice?: DiceIn | null;
  /** No throw in play, and this team's dice are in the hand (its throw hasn't been answered yet):
   * they shake in the air beside it. */
  hand?: { seat: number } | null;
  /** A card being drawn (cards.ts): it comes off its pile on the table and up to the viewer. */
  draw?: DrawIn | null;
  /** How much of the canvas, from its bottom, the page has something over (px: a phone's play window). */
  covered?: number;
  /** A team has just completed a set: fireworks over the middle of the board (sparks.ts), in these
   * colours (the team's, the set's), from `at` (Date.now() ms; another `key`, another show). */
  cheer?: { key: string; colors: string[]; at: number } | null;
  /** Who owns what (pins.ts): a pin in the owner's colour stands at each place. */
  owners?: OwnerIn[];
  print?: PrintIn;
  /** How far round the table the camera has gone (degrees: a game's opening shot): the room turns
   * with the board by that much, where otherwise it stays put on the screen as the board turns. */
  orbit?: number;
}
export interface WorldOptions {
  canvas: HTMLCanvasElement;
  /** Where the models are (ending in /). */
  assets: string;
  /** `drew`: the frame before this one was drawn (a calm scene draws every other frame, and a probe
   * holds a few back: `WorldApi.probe`). */
  /** `drew`: whether the frame before this one was drawn; `ms`: the script time it took, all told. */
  read(drew: boolean, ms: number): FrameIn | null;
  print?: boolean;
  paper?: Paper;
  onReady(printed: boolean): void;
  /** The dice of a throw have been thrown onto the board: where they'll lie (board units), for the
   * page's sum to pop over them. */
  onDice?(key: number, x: number, y: number): void;
  onFail(why: string): void;
  /** Lighter: a smaller shadow map and drawing pixels. */
  light?: boolean;
  /** The board's own colours (art/art.css): its edge, the edge's lit top, the shade it casts. */
  colors: { edge: string; edgeHi: string; shade: string; die?: { face: string; edge: string; pip: string; red: string; paper?: string; ink?: string; font?: string }; card?: CardColors };
  /** Where each city's landmark stands (board units, the table unturned) and its space's angle (radians). */
  landmarks?: {
    id: string;
    x: number;
    y: number;
    angle: number;
    scale?: number;
    along?: boolean;
  }[];
  /** The real world as a globe in the board's middle, where its flat map is (a phone's: globe.ts). */
  globe?: GlobeOptions;
  /** The step of `QUALITY` to start at (this visit found it slow before: ui/World3D.tsx). */
  quality?: number;
  /** The room the board sits in (room.ts): a wooden table under it, the window's sun and the lamp.
   * `onLook`: the room looks different now (the far wall and its glow, for the haze of a move). */
  room?: { onLook(now: RoomNow): void };
  /** The big screen's: what's read in the picture (a throw's sum) is sized for a room. */
  big?: boolean;
}
export interface WorldApi {
  dispose(): void;
  /** Draw less, a screen being slow: one step down `QUALITY`. The step it's at now, or null: nothing
   * left to give up (ui/World3D.tsx then goes back to the 2D board). */
  lighten(): number | null;
  /** Hold the drawing back for a few frames (when the camera next rests, or within `PROBE_PATIENCE`
   * frames anyway), so the page can tell what its frames take without it: a browser holding every
   * frame back (a phone saving its battery draws 30 a second, a window out of sight fewer) is not a
   * slow drawing. */
  probe(): void;
}

/** Coming up (warm.ts): the longest the layer waits (ms) for the browser to build what it asked for,
 * the room's reflections' programs (`env`) and then everything else's (`asked`), and for the graphics
 * card to finish its first frame (`drawn`), before going on anyway; and how long the pictures still to
 * send keep it waiting once the programs are there (`grace`: the rest go with the first frame). How
 * much of a frame it spends asking, sending pictures and looking into programs: warm.ts `sliceFor`. */
const WARM = { env: 4000, set: Infinity, asked: 8000, drawn: 2000, grace: 300 };
/** A traveler taken by a ride steps over to the ride's line in this long (s), then is where the ride says. */
const RIDE_ONTO = 0.45;
/** A probe: this many frames not drawn, after waiting no more than this many for the camera to rest
 * (frames, not seconds: ui/World3D.tsx counts the same way how long it waits for them). */
const PROBE = 6;
export const PROBE_PATIENCE = 30;

/** What a screen draws, from the most to the least: at most so many pixels to the screen's pixel, and
 * the lamp's shadow map (0: no shadows, nothing cast on the board). A light phone starts a step down;
 * a slow screen steps down (ui/World3D.tsx) before it gives up the 3D board. */
export const QUALITY = [
  { dpr: 2, shadow: 2048 },
  { dpr: 1.5, shadow: 1024 },
  { dpr: 1, shadow: 0 },
];

const KEYS = ["click", "snooze", "flaggy", "packy", "trunky", "globey"];
const COLORS = [
  "#4a6683",
  "#8a4fc4",
  "#c23a5e",
  "#178a7a",
  "#b8670a",
  "#3b6fd6",
];
/** Board units to a metre, at a phone's token size (a traveler's about as tall as the 2D token). */
const UNITS_PER_M = 70;
/** The moods' gestures (played once, over standing still). */
const GESTURE: Record<string, string> = {
  happy: "cheer",
  shock: "shock",
  sad: "sad",
  curious: "think",
  smug: "smug",
};
const BASES = ["idle", "walk", "run", "samba"] as const;
type Base = (typeof BASES)[number];
/** Walking and running speeds the clips are made for (board units a second at a phone's size, per metre). */
const WALK_MPS = 1.35;
/** The layer's own clock (ms): the time its moves have been given, a slow frame counting for no more
 * than 60 ms of it. How long a talk between two travelers lasts is kept on it, so on a slow screen a
 * talk lasts as many frames as on a quick one: long enough to turn to each other and say their piece.
 * (When one begins goes by the real clock, like every pause between a traveler's looks about.) */
let clock = 0;
/** How near (metres, at a traveler's size) another traveler stands for the two to talk now and then:
 * on the same space. */
const CHAT_R = 1.6;
const RUN_MPS = 3.4;

const TMP_Q1 = new Quaternion();
const TMP_V = new Vector3();
const TMP_Q2 = new Quaternion();
const TMP_Q3 = new Quaternion();
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const angDiff = (a: number, b: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** The view matrix (board units to the eye) and the projection, as the board's CSS camera has them. */
function cameraFor(f: FrameIn, view: Matrix4, proj: Matrix4) {
  const c = f.cam;
  const k = f.size / 1000;
  const ox = f.size / 2;
  const oy = (f.ay + 500) * k;
  const L = f.lens * f.size;
  const a = (c.rot * Math.PI) / 180;
  const th = (c.tilt * Math.PI) / 180;
  const s = c.z * k * c.g;
  // world (x, height, board y) -> css (x, y, z): turned, zoomed, moved, about the pivot, leaned back
  const ca = Math.cos(a),
    sa = Math.sin(a),
    ct = Math.cos(th),
    st = Math.sin(th);
  // css plane after turn/zoom/move, relative to the pivot, scaled by g: dx = s*(x ca - z sa) + bx, dy = s*(x sa + z ca) + by, dz = s*h
  const bx = ((c.tx + 500) * k - ox) * c.g;
  const by = ((c.ty + 500) * k - oy) * c.g;
  // leaned: x1 = dx; y1 = dy ct - dz st; z1 = dy st + dz ct; eye: (x1, -y1, z1 - L)
  // rows of the 4x4 (world x, h, z)
  const r0 = [s * ca, 0, -s * sa, bx];
  const rdy = [s * sa, 0, s * ca, by];
  const rdz = [0, s, 0, 0];
  const r1 = rdy.map((vv, i) => -(vv * ct - rdz[i] * st));
  const r2 = rdy.map((vv, i) => vv * st + rdz[i] * ct - (i === 3 ? L : 0));
  view.set(
    r0[0],
    r0[1],
    r0[2],
    r0[3],
    r1[0],
    r1[1],
    r1[2],
    r1[3],
    r2[0],
    r2[1],
    r2[2],
    r2[3],
    0,
    0,
    0,
    1,
  );
  // the screen: the pivot at (ox, oy) of the board's frame, the phone's map zoom round its middle, then
  // the frame on the canvas
  const mz = c.mz ?? 1;
  const hh = f.size / 2;
  const m = f.m * mz;
  const Tx = f.ox + f.m * (hh + (c.mx ?? 0) * k + mz * (ox - hh));
  const Ty = f.oy + f.m * (hh + (c.my ?? 0) * k + mz * (oy - hh));
  const n = 0.08 * L;
  // (far enough for the room beyond the table: its wall is some three metres off)
  const fa = 40 * L;
  const W = f.w,
    H = f.h;
  proj.set(
    (2 * m * L) / W,
    0,
    -((2 * Tx) / W - 1),
    0,
    0,
    (2 * m * L) / H,
    -(1 - (2 * Ty) / H),
    0,
    0,
    0,
    -(fa + n) / (fa - n),
    (-2 * fa * n) / (fa - n),
    0,
    0,
    -1,
    0,
  );
}

interface Kit {
  scene: Object3D;
  hipsY: number;
}
class Traveler {
  root = new Group();
  body: Object3D;
  mixer: AnimationMixer;
  base: Record<Base, AnimationAction>;
  gestures: Record<string, AnimationAction> = {};
  baseNow: Base = "idle";
  pos = new Vector3();
  heading = 0;
  speed = 0;
  /** Seconds it has been on the ride that has it now (0: on none). */
  rode = 0;
  mood = "idle";
  now = false;
  seen = false;
  gone = 0;
  lift = 0;
  ring: Mesh;
  glow: Mesh;
  disc: Mesh;
  playing: AnimationAction | null = null;
  /** A gesture that waits for it to stop walking. */
  owed: string | null = null;
  /** For tests: the highest its feet have come above its hips (board units; below zero, never), and
   * how many gestures it has made. */
  fold = -Infinity;
  made = 0;
  /** When it next looks round, or nods, of its own accord, standing about (ms, the page's clock). */
  fidget = performance.now() + 5000 + Math.random() * 9000;
  /** Talking with another traveler on its space: whom (seat), till when, and when it answers (a nod or
   * a shake of the head, the other having started it). */
  chat: { other: number; until: number; answer: number } | null = null;
  /** What it holds in a hand (a flag, a suitcase, a globe): held upright as it was standing, whatever the
   * hand does (a flag goes up with a wave, a suitcase hangs). */
  upright: { node: Object3D; rel: Quaternion; own: Quaternion }[] = [];
  constructor(
    public seat: number,
    public kind: number,
    kit: Kit,
    clips: Map<string, AnimationClip>,
    canonHipsY: number,
  ) {
    this.body = kit.scene;
    // (its six parts list the same 52 joints six times over: one skeleton between them)
    shareSkeletons(this.body);
    this.body.traverse((o) => {
      const m = o as SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.frustumCulled = false;
        const mat = m.material as MeshStandardMaterial;
        if (mat && "envMapIntensity" in mat) mat.envMapIntensity = 0.55;
      }
    });
    const color = new Color(COLORS[kind] ?? "#888");
    // the base: a disc of the team's colour with a pale rim, as a board game's piece stands on
    const disc = new Mesh(
      new CylinderGeometry(0.3, 0.33, 0.06, 40),
      new MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.15 }),
    );
    disc.position.y = 0.03;
    disc.castShadow = true;
    disc.receiveShadow = true;
    const ring = new Mesh(
      new RingGeometry(0.3, 0.335, 48),
      new MeshStandardMaterial({
        color: "#f4ead2",
        roughness: 0.5,
        metalness: 0.3,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.0605;
    // its turn: a soft light round the base
    const glow = new Mesh(
      new RingGeometry(0.34, 0.62, 48),
      new MeshBasicMaterial({
        color: color.clone().lerp(new Color("#ffffff"), 0.35),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.004;
    this.disc = disc;
    this.ring = ring;
    this.glow = glow;
    this.body.position.y = 0.06;
    this.root.add(glow, disc, ring, this.body);
    this.body.updateMatrixWorld(true);
    const bq = this.body.getWorldQuaternion(new Quaternion()).invert();
    this.body.traverse((n) => {
      if (n.name.startsWith("prop-up"))
        this.upright.push({
          node: n,
          rel: bq.clone().multiply(n.getWorldQuaternion(new Quaternion())),
          own: n.quaternion.clone(),
        });
    });
    this.mixer = new AnimationMixer(this.body);
    // the clips were made on one body: the hips' height scaled to this one's legs
    const k = kit.hipsY / canonHipsY;
    const fit = (c: AnimationClip) => {
      const tracks = c.tracks.map((t: KeyframeTrack) => {
        if (
          !(t instanceof VectorKeyframeTrack) ||
          !/Hips\.position$/.test(t.name)
        )
          return t;
        const u = t.clone();
        for (let i = 0; i < u.values.length; i++) u.values[i] *= k;
        return u;
      });
      return new AnimationClip(c.name, c.duration, tracks);
    };
    const idle = fit(clips.get("idle")!);
    this.base = {
      idle: this.mixer.clipAction(idle),
      walk: this.mixer.clipAction(fit(clips.get("walk")!)),
      run: this.mixer.clipAction(fit(clips.get("run")!)),
      samba: this.mixer.clipAction(
        fit(clips.get("samba") ?? clips.get("idle")!),
      ),
    };
    for (const b of BASES) {
      this.base[b].setLoop(LoopRepeat, Infinity);
      this.base[b].play();
      this.base[b].setEffectiveWeight(b === "idle" ? 1 : 0);
    }
    // (no two travelers breathe in step)
    this.base.idle.time = Math.random() * idle.duration;
    for (const name of [
      "wave",
      "cheer",
      "shock",
      "sad",
      "smug",
      "think",
      "nod",
      "shake",
    ]) {
      const src = clips.get(name);
      if (!src) continue;
      const own = name === "nod" || name === "shake";
      // (a copy: making a clip additive changes its tracks in place, and the clips are every
      // traveler's; made twice, the second traveler's gestures folded its legs over its head)
      const add = AnimationUtils.makeClipAdditive(
        fit(src.clone()),
        0,
        own ? undefined : idle,
      );
      const act = this.mixer.clipAction(add);
      act.blendMode = AdditiveAnimationBlendMode;
      act.setLoop(LoopOnce, 1);
      act.clampWhenFinished = false;
      this.gestures[name] = act;
    }
  }
  gesture(name: string) {
    const a = this.gestures[name];
    if (!a) return;
    if (this.playing && this.playing !== a) this.playing.fadeOut(0.25);
    a.reset();
    a.setEffectiveWeight(1);
    a.fadeIn(0.2);
    a.play();
    this.playing = a;
    this.made++;
  }
  /** For tests: how far its feet are above its hips now (a fold: its legs over its head). */
  watchFold() {
    const hips = this.body.getObjectByName("mixamorigHips");
    if (!hips) return;
    const y = hips.getWorldPosition(TMP_V).y;
    for (const n of ["mixamorigLeftFoot", "mixamorigRightFoot"]) {
      const foot = this.body.getObjectByName(n);
      if (foot) this.fold = Math.max(this.fold, foot.getWorldPosition(TMP_V).y - y);
    }
  }
  /** After the clips have posed it: what it holds, upright again. */
  holdUp() {
    if (!this.upright.length) return;
    this.root.updateMatrixWorld(true);
    const body = this.body.getWorldQuaternion(TMP_Q1);
    for (const u of this.upright) {
      const hand = u.node.parent!.getWorldQuaternion(TMP_Q2);
      const want = TMP_Q3.copy(body).multiply(u.rel);
      // (a little of the hand's own swing kept)
      u.node.quaternion.copy(u.own).slerp(hand.invert().multiply(want), 0.88);
    }
  }
  setBase(b: Base, timeScale: number) {
    this.base[b].timeScale = timeScale;
    if (b === this.baseNow) return;
    const from = this.base[this.baseNow];
    const to = this.base[b];
    to.enabled = true;
    to.setEffectiveTimeScale(timeScale);
    to.setEffectiveWeight(1);
    if (b !== "idle") to.time = from.time % to.getClip().duration;
    from.crossFadeTo(to, b === "idle" ? 0.28 : 0.18, false);
    this.baseNow = b;
    // (a gesture is played standing: walking off drops it)
    if (b !== "idle" && this.playing) {
      this.playing.fadeOut(0.15);
      this.playing = null;
    }
  }
}

// ---------------------------------------------------------------- buildings
// A city's houses and hotel as little models standing on its space, facing out to the table's edge:
// green houses with a darker roof, a door and a lit window; a coral hotel of three lit floors with its
// owner's colour on the sign. They come up out of the board as they're built (overshooting, then
// settling), sink back when sold, and jump when rent is paid there.
const HOUSE = { w: 11, h: 9, d: 10, roof: 7 };
const LOT = { out: 4, scale: 1.75 };
const HOTEL = { w: 20, h: 26, d: 14 };
interface Kits {
  wall: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  door: MeshStandardMaterial;
  glow: MeshStandardMaterial;
  hotel: MeshStandardMaterial;
  hotelTop: MeshStandardMaterial;
  box: BoxGeometry;
  prism: BufferGeometry;
  windows: MeshStandardMaterial;
}
function buildingKits(): Kits {
  // (a triangular prism: the roof's gable, along x)
  const prism = new BufferGeometry();
  const hw = HOUSE.w / 2 + 0.8;
  const hd = HOUSE.d / 2 + 0.6;
  const r = HOUSE.roof;
  const p = [
    [-hw, 0, -hd],
    [hw, 0, -hd],
    [0, r, -hd],
    [-hw, 0, hd],
    [0, r, hd],
    [hw, 0, hd],
    // the two slopes
    [-hw, 0, -hd],
    [0, r, -hd],
    [0, r, hd],
    [-hw, 0, -hd],
    [0, r, hd],
    [-hw, 0, hd],
    [hw, 0, -hd],
    [hw, 0, hd],
    [0, r, hd],
    [hw, 0, -hd],
    [0, r, hd],
    [0, r, -hd],
  ].flat();
  // (each face wound to face out)
  for (let i = 0; i < p.length; i += 9)
    for (let k = 0; k < 3; k++)
      [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  prism.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  prism.computeVertexNormals();
  // (the hotel's windows: three floors of four, lit warm)
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ff8a6b";
  x.fillRect(0, 0, 128, 160);
  x.fillStyle = "#cf6249";
  for (let f = 1; f < 3; f++) x.fillRect(0, f * 53 - 2, 128, 4);
  for (let f = 0; f < 3; f++)
    for (let i = 0; i < 4; i++) {
      x.fillStyle = (f + i) % 3 === 0 ? "#ffd58a" : "#ffe9c4";
      x.fillRect(12 + i * 28, 14 + f * 53, 18, 24);
    }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return {
    wall: new MeshStandardMaterial({ color: "#5fc48a", roughness: 0.55 }),
    roof: new MeshStandardMaterial({ color: "#2c6e4c", roughness: 0.6 }),
    door: new MeshStandardMaterial({ color: "#1f3b2c", roughness: 0.8 }),
    glow: new MeshStandardMaterial({
      color: "#ffe9c4",
      emissive: "#ffcf87",
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
    hotel: new MeshStandardMaterial({ color: "#ff8a6b", roughness: 0.5 }),
    hotelTop: new MeshStandardMaterial({ color: "#9e4636", roughness: 0.55 }),
    windows: new MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: "#ffffff",
      emissiveIntensity: 0.35,
      roughness: 0.5,
    }),
    box: new BoxGeometry(1, 1, 1),
    prism,
  };
}
function house(k: Kits): Group {
  const g = new Group();
  const walls = new Mesh(k.box, k.wall);
  walls.scale.set(HOUSE.w, HOUSE.h, HOUSE.d);
  walls.position.y = HOUSE.h / 2;
  const roof = new Mesh(k.prism, k.roof);
  roof.position.y = HOUSE.h;
  const door = new Mesh(k.box, k.door);
  door.scale.set(2.6, 4.8, 0.4);
  door.position.set(-2.2, 2.4, HOUSE.d / 2 + 0.15);
  const win = new Mesh(k.box, k.glow);
  win.scale.set(2.6, 2.4, 0.4);
  win.position.set(2.4, 5, HOUSE.d / 2 + 0.15);
  for (const m of [walls, roof, door, win]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  g.add(walls, roof, door, win);
  return g;
}
function hotel(k: Kits, owner: string | null): Group {
  const g = new Group();
  const faces = [
    k.hotel,
    k.hotel,
    k.hotelTop,
    k.hotelTop,
    k.windows,
    k.windows,
  ];
  const body = new Mesh(k.box, faces);
  body.scale.set(HOTEL.w, HOTEL.h, HOTEL.d);
  body.position.y = HOTEL.h / 2;
  const top = new Mesh(k.box, k.hotelTop);
  top.scale.set(HOTEL.w + 1.6, 2, HOTEL.d + 1.6);
  top.position.y = HOTEL.h + 1;
  const sign = new Mesh(
    k.box,
    new MeshStandardMaterial({
      color: owner ?? "#f1e6cf",
      emissive: owner ?? "#f1e6cf",
      emissiveIntensity: 0.25,
      roughness: 0.4,
    }),
  );
  sign.scale.set(HOTEL.w * 0.7, 5, 1.2);
  sign.position.set(0, HOTEL.h + 5, HOTEL.d / 2 - 1);
  for (const m of [body, top, sign]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  g.add(body, top, sign);
  g.userData.sign = sign;
  return g;
}
interface Lot {
  group: Group;
  n: number;
  owner: string | null;
  parts: { obj: Group; born: number; dying: number }[];
  bounce: number;
  rent: boolean;
}
const rise = (t: number) => {
  // up out of the board in 0.45 s, past its height, and back: an ease out with overshoot
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  const c = 2.2;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
/** A puff of the board flying up round something that comes up out of it. */
interface Puff {
  bits: Mesh[];
  vel: Vector3[];
  born: number;
}
class Town {
  lots = new Map<number, Lot>();
  kits = buildingKits();
  puffs: Puff[] = [];
  dust = new MeshBasicMaterial({
    color: "#f1e6cf",
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  constructor(public scene: Scene) {}
  puff(lot: Lot, x: number, at: number) {
    const bits: Mesh[] = [];
    const vel: Vector3[] = [];
    lot.group.updateMatrixWorld(true);
    const base = new Vector3(x, 0, 0).applyMatrix4(lot.group.matrixWorld);
    for (let i = 0; i < 10; i++) {
      const m = new Mesh(this.kits.box, this.dust.clone());
      const sz = 1.2 + Math.random() * 1.6;
      m.scale.setScalar(sz);
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
      m.position
        .copy(base)
        .add(new Vector3(Math.cos(a) * 8, 1, Math.sin(a) * 8));
      bits.push(m);
      vel.push(
        new Vector3(
          Math.cos(a) * (30 + Math.random() * 30),
          55 + Math.random() * 45,
          Math.sin(a) * (30 + Math.random() * 30),
        ),
      );
      this.scene.add(m);
    }
    this.puffs.push({ bits, vel, born: at });
  }
  update(list: BuildingIn[], now: number, dt: number) {
    // (the dust of what came up: flying out, falling, fading)
    this.puffs = this.puffs.filter((p) => {
      const age = (now - p.born) / 1000;
      if (age < 0) {
        p.bits.forEach((b) => (b.visible = false));
        return true;
      }
      p.bits.forEach((b, i) => {
        b.visible = true;
        p.vel[i].y -= 260 * dt;
        b.position.addScaledVector(p.vel[i], dt);
        if (b.position.y < 0.5) b.position.y = 0.5;
        (b.material as MeshBasicMaterial).opacity = Math.max(
          0,
          0.9 * (1 - age / 0.7),
        );
      });
      if (age > 0.7) {
        p.bits.forEach((b) => this.scene.remove(b));
        return false;
      }
      return true;
    });
    const seen = new Set<number>();
    for (const b of list) {
      seen.add(b.at);
      let lot = this.lots.get(b.at);
      if (!lot) {
        const group = new Group();
        // (a little way out from the 2D drawing's spot, so they stand inside the city's band, at a size
        // that reads from the table's height)
        group.position.set(
          b.x + Math.sin(b.angle) * LOT.out,
          0,
          b.y - Math.cos(b.angle) * LOT.out,
        );
        group.scale.setScalar(LOT.scale);
        // (its front out to the table's edge)
        group.rotation.y = Math.atan2(Math.sin(b.angle), -Math.cos(b.angle));
        this.scene.add(group);
        lot = {
          group,
          n: 0,
          owner: b.owner,
          parts: [],
          bounce: -1,
          rent: false,
        };
        this.lots.set(b.at, lot);
      }
      this.build(lot, b.n, b.owner, now);
      if (b.rent && !lot.rent) lot.bounce = now;
      lot.rent = b.rent;
    }
    for (const [at, lot] of this.lots)
      if (!seen.has(at)) this.build(lot, 0, lot.owner, now);
    this.first = false;
    for (const [at, lot] of this.lots) {
      lot.parts = lot.parts.filter((p) => {
        if (p.dying && now - p.dying > 450) {
          lot.group.remove(p.obj);
          return false;
        }
        return true;
      });
      if (!lot.parts.length && lot.n === 0) {
        this.scene.remove(lot.group);
        this.lots.delete(at);
        continue;
      }
      const jump =
        lot.bounce >= 0 && now - lot.bounce < 420
          ? Math.sin(((now - lot.bounce) / 420) * Math.PI)
          : 0;
      for (const p of lot.parts) {
        const up = p.dying
          ? 1 - Math.min(1, (now - p.dying) / 450)
          : rise(Math.min(1, (now - p.born) / 450));
        p.obj.scale.set(
          1 + 0.08 * jump,
          Math.max(0.001, up) * (1 + 0.18 * jump),
          1 + 0.08 * jump,
        );
        p.obj.visible = up > 0.002;
      }
    }
  }
  /** The first look at the board: what's already built is simply there. */
  first = true;
  private build(lot: Lot, n: number, owner: string | null, now: number) {
    if (n === lot.n && owner === lot.owner) return;
    const live = lot.parts.filter((p) => !p.dying);
    const wasHotel = lot.n >= 5;
    const isHotel = n >= 5;
    if (wasHotel !== isHotel || n < lot.n || owner !== lot.owner) {
      // (a hotel for four houses, or houses sold: what stood goes down; what stays is put up anew,
      // already standing)
      const keep =
        !isHotel && !wasHotel && owner === lot.owner
          ? Math.min(n, live.length)
          : 0;
      live.forEach((p, i) => {
        if (i >= keep) p.dying = now;
      });
      live.length = keep;
    }
    if (isHotel) {
      if (!live.length) {
        const h = hotel(this.kits, owner);
        lot.group.add(h);
        lot.parts.push({ obj: h, born: this.first ? 0 : now, dying: 0 });
        if (!this.first) this.puff(lot, 0, now);
      }
    } else {
      const gap = n <= 3 ? 18.6 : 15;
      const standing = lot.parts.filter((p) => !p.dying);
      for (let i = standing.length; i < n; i++) {
        const h = house(this.kits);
        lot.group.add(h);
        // (each new one a beat after the last)
        const born = this.first ? 0 : now + (i - standing.length) * 140;
        lot.parts.push({ obj: h, born, dying: 0 });
        if (!this.first) this.puff(lot, (i - (n - 1) / 2) * gap, born);
      }
      lot.parts
        .filter((p) => !p.dying)
        .forEach((p, i) => (p.obj.position.x = (i - (n - 1) / 2) * gap));
    }
    lot.n = n;
    lot.owner = owner;
  }
}

export function mountWorld(o: WorldOptions): WorldApi {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas: o.canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
  } catch (e) {
    o.onFail(`webgl: ${(e as Error).message}`);
    return { dispose() {}, lighten: () => null, probe() {} };
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // (drawn again when the frame loop says so, not by itself every frame: `pace.ts`)
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  scene.environmentIntensity = 0.6;
  // Coming up without holding the page (warm.ts), where the browser builds drawing programs off to one
  // side: the room's reflections are asked for and then made ("env"), the layer waits for its travelers
  // and asks for every program it will ever draw with, the scene's and then its shadows', a few at a
  // time ("set"), sends its pictures and looks into the programs as they're built ("asked"), draws its
  // first frame and waits for the graphics card to finish it ("drawn"), and shows ("live"). Nothing is
  // drawn before: on a computer with nothing cached the page used to stand still for nearly four
  // seconds as the board came up. Where the browser can't build them aside, it's live from the start,
  // as it always was.
  let aside = renderer.extensions.has("KHR_parallel_shader_compile");
  let stage: "env" | "set" | "asked" | "drawn" | "live" = "live";
  /** When the stage began (performance.now()), what's still to ask for in it, and what coming up took
   * (ms: tests and measuring). */
  let staged = 0;
  let stagedLast = 0;
  let asking = false;
  const toAsk: (() => void)[] = [];
  /** The scene's pictures still to go to the graphics card, a few a frame while the programs are built;
   * when the programs were all built and looked into; the mark the graphics card passes as it finishes
   * the first frame. */
  let toSend: Texture[] = [];
  let builtAt = 0;
  let fence: WebGLSync | null = null;
  const took = { env: 0, asking: 0, built: 0, first: 0, shown: 0, sent: 0, late: 0 };
  /** (tests and measuring: what coming up took, ms) */
  const note = () => {
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
      (window as unknown as { __w3dStart: unknown }).__w3dStart = { aside, stage, env: took.env, asking: Math.round(took.asking), built: took.built, first: took.first, shown: took.shown, programs: renderer.info.programs?.length ?? 0, pictures: took.sent, late: took.late };
  };
  const pmrem = new PMREMGenerator(renderer);
  const around = new RoomEnvironment();
  /** The room's reflections: what the polish of the table, the dice and the pins shows. */
  const reflect = () => {
    scene.environment = pmrem.fromScene(around, 0.04).texture;
    pmrem.dispose();
    around.dispose();
  };
  if (aside) {
    try {
      askOnly(renderer, () => pmrem.fromScene(around, 0.04)).dispose();
      stage = "env";
      staged = performance.now();
    } catch {
      // (then as it always was, below and from here on)
      aside = false;
    }
  }
  if (stage === "live") reflect();

  const camera = new PerspectiveCamera();
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;
  // the room's light: a warm lamp up behind the viewer's left, a cool sky, a rim from across the table
  const hemi = new HemisphereLight("#dfe7ff", "#2b2342", 1.05);
  const key = new DirectionalLight("#fff0dc", 2.3);
  key.castShadow = true;
  let level = Math.min(QUALITY.length - 1, Math.max(o.quality ?? 0, o.light ? 1 : 0));
  const sh = QUALITY[level].shadow || 1024;
  key.shadow.mapSize.set(sh, sh);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.6;
  key.shadow.radius = 4;
  const kc = key.shadow.camera;
  kc.left = -540;
  kc.right = 540;
  kc.top = 540;
  kc.bottom = -540;
  kc.near = 10;
  kc.far = 2400;
  const rim = new DirectionalLight("#9cc0ff", 1.5);
  scene.add(hemi, key, key.target, rim, rim.target);
  // the board takes the shadows (and only them: the board itself is the page underneath)
  const catcher = new Mesh(
    new CircleGeometry(492, 96),
    new ShadowMaterial({ opacity: 0.42, depthWrite: false }),
  );
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.2;
  catcher.receiveShadow = true;
  scene.add(catcher);

  // The face writes only depth while the page draws the board. A successful print
  // puts the page's colours on this same disc, above the table and under the wash.
  const R = 498.6;
  const T = 15;
  const face = new Mesh(
    new CircleGeometry(R, 160),
    new MeshBasicMaterial({ colorWrite: false }),
  );
  face.rotation.x = -Math.PI / 2;
  face.renderOrder = -10;
  // (the board's own shadow on the table)
  face.castShadow = !!o.room;
  const edge = new Mesh(
    new CylinderGeometry(R, R, T, 192, 1, true),
    new MeshStandardMaterial({
      color: o.colors.edge,
      roughness: 0.5,
      metalness: 0.2,
    }),
  );
  edge.position.y = -T / 2;
  edge.receiveShadow = true;
  edge.castShadow = !!o.room;
  const lip = new Mesh(
    new CylinderGeometry(R + 0.25, R + 0.25, 2.2, 192, 1, true),
    new MeshStandardMaterial({
      color: o.colors.edgeHi,
      roughness: 0.35,
      metalness: 0.45,
    }),
  );
  lip.position.y = -1.3;
  const fade = document.createElement("canvas");
  fade.width = fade.height = 256;
  const fx = fade.getContext("2d")!;
  const OUT = R + 46;
  const g = fx.createRadialGradient(
    128,
    128,
    (128 * (R - 4)) / OUT,
    128,
    128,
    128,
  );
  g.addColorStop(0, "rgba(255,255,255,0.5)");
  g.addColorStop(0.3, "rgba(255,255,255,0.2)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  fx.fillStyle = g;
  fx.fillRect(0, 0, 256, 256);
  const fadeTex = new CanvasTexture(fade);
  const contact = new Mesh(
    new RingGeometry(R - 2, OUT, 192, 1),
    new MeshBasicMaterial({
      color: o.colors.shade,
      alphaMap: fadeTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -T + 0.2;
  contact.renderOrder = -5;
  // (on the room's table the board casts a real shadow: this is only the dark where the two meet)
  if (o.room) {
    (contact.material as MeshBasicMaterial).color.set("#2a1608");
    (contact.material as MeshBasicMaterial).opacity = 0.55;
    contact.scale.setScalar(0.965);
    contact.position.y = -T + 0.6;
  }
  scene.add(face, edge, lip, contact);
  const room = o.room ? new Room(R, T) : null;
  if (room) {
    scene.add(room.root);
    // (the lamp's shadows reach the things on the table round the board)
    kc.left = kc.bottom = -860;
    kc.right = kc.top = 860;
    kc.updateProjectionMatrix();
  }
  let look = "";

  const town = new Town(scene);
  // (each city's landmark on its space: static, built once)
  if (o.landmarks?.length) scene.add(landmarkTown(o.landmarks));
  const globe = o.globe
    ? new Globe(o.globe, COLORS, renderer.capabilities.getMaxAnisotropy(), (t) => {
        // (each picture goes to the graphics card as it arrives, a task of its own, not all of them in
        // the frame the globe first shows in)
        try {
          if (!disposed) renderer.initTexture(t);
        } catch {
          // (then with its first frame, as before)
        }
      })
    : null;
  if (globe) scene.add(globe.root);
  let globeBusy = false;
  // The dice: real ones, thrown onto the board (dice.ts).
  const dice = new Dice3D(o.colors.die ?? { face: "#f4ead5", edge: "#c9b994", pip: "#1d2340", red: "#c8102e" });
  scene.add(dice.root);
  const seen3 = new Vector3();
  // Sparks off a pin put in, fireworks for a set made (sparks.ts).
  const sparks = new Sparks();
  scene.add(sparks.points);
  const cheered: string[] = [];
  // The two decks on the table and the card drawn from one (cards.ts): where the table has things on it.
  const cards = room && o.colors.card ? new Cards(R, o.colors.card) : null;
  if (cards) {
    cards.root.position.y = -T;
    room!.root.add(cards.root);
    scene.add(cards.card);
  }
  // A pin in every place a team owns (pins.ts).
  const pins = new Pins();
  scene.add(pins.root);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const kits = new Map<number, Promise<Kit>>();
  const kit = (kind: number) => {
    let p = kits.get(kind);
    if (!p) {
      p = loader
        .loadAsync(`${o.assets}${KEYS[kind] ?? KEYS[0]}.glb`)
        .then((g: GLTF) => {
          const top = g.scene.children[0];
          return {
            scene: g.scene,
            hipsY: Number(top?.userData?.hipsY) || 0.86,
          };
        });
      kits.set(kind, p);
    }
    return p;
  };
  let clips: Map<string, AnimationClip> | null = null;
  let canonHipsY = 0.86;
  const anims = loader.loadAsync(`${o.assets}anims.glb`).then((g: GLTF) => {
    clips = new Map(g.animations.map((c) => [c.name, c]));
    canonHipsY = Number(g.scene.children[0]?.userData?.hipsY) || 0.86;
  });
  const travelers = new Map<number, Traveler>();
  const pending = new Set<number>();
  let failed = false;
  const fail = (why: string) => {
    if (failed) return;
    failed = true;
    o.onFail(why);
  };
  anims.catch((e) => fail(`anims: ${(e as Error).message}`));

  const want = (t: TokenIn) => {
    if (travelers.has(t.seat) || pending.has(t.seat)) return;
    pending.add(t.seat);
    Promise.all([kit(t.kind), anims])
      .then(([k]) => {
        pending.delete(t.seat);
        if (disposed || !clips) return;
        // (a second team of the same character gets its own copy)
        const used = [...travelers.values()].some((x) => x.kind === t.kind);
        const kk = used ? { scene: cloneSkinned(k.scene), hipsY: k.hipsY } : k;
        const tr = new Traveler(t.seat, t.kind, kk, clips, canonHipsY);
        tr.pos.set(t.x, 0, t.y);
        tr.mood = t.mood;
        travelers.set(t.seat, tr);
        scene.add(tr.root);
      })
      .catch((e) => fail(`model: ${(e as Error).message}`));
  };

  const view = new Matrix4();
  const proj = new Matrix4();
  const eye = new Vector3();
  // (what the camera says to the cards each frame; `pxK`: how many px a board unit shows as, a view's
  // unit away)
  let pxK = 0;
  const camNow: CamNow = {
    eye,
    world: camera.matrixWorld,
    w: 0,
    h: 0,
    through: (fx, fy, out) => out.set(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(camera),
    px: (p) => pxK / Math.max(1e-6, -seen3.copy(p).applyMatrix4(view).z),
  };
  let raf = 0;
  let last = 0;
  let disposed = false;
  let ink: BoardPrint | undefined;
  let baking = !!o.print;
  if (baking) {
    bakePrint(o.paper, renderer, face, scene, () => disposed).then((result) => {
      ink = result;
      baking = false;
    });
  }
  let ready = false;
  let shownW = 0;
  let shownH = 0;
  let maskShown = "";
  let dpr = Math.min(window.devicePixelRatio || 1, QUALITY[level].dpr);
  /** Drawn frames since the shadow map was last drawn (starting, and after a change of quality: due). */
  let shadowAge = SHADOW_REST;
  /** Draw at a step of `QUALITY`: its pixels (the size set again next frame), its shadows. */
  const quality = (n: number) => {
    level = n;
    shadowAge = SHADOW_REST;
    const q = QUALITY[n];
    dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
    shownW = -1;
    key.castShadow = q.shadow > 0;
    catcher.visible = q.shadow > 0;
    room?.least(n >= QUALITY.length - 1);
    if (q.shadow && key.shadow.mapSize.x !== q.shadow) {
      key.shadow.map?.dispose();
      key.shadow.map = null;
      key.shadow.mapSize.set(q.shadow, q.shadow);
    }
  };
  quality(level);
  // (when nothing but breathing moves, 30 frames a second is plenty, and kinder to a phone's battery)
  let calm = 0;
  let camWas = "";
  // (a probe asked for: how many frames it has waited for the camera to rest, -1: none asked; the
  // frames of it still to hold back; whether the last frame was drawn)
  let probeWait = -1;
  let hold = 0;
  let drew = false;
  // (what the last frame took of the script's time, the reading included: told to the page with the next)
  let spent = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const began = performance.now();
    step(now);
    spent = performance.now() - began;
  };
  const step = (now: number) => {
    const f = o.read(drew, spent);
    drew = false;
    if (f) {
      const camNow = `${f.cam.rot.toFixed(2)},${f.cam.z.toFixed(3)},${f.cam.tx.toFixed(1)},${f.cam.ty.toFixed(1)},${f.cam.tilt.toFixed(2)},${f.cam.mz ?? 1},${f.cam.mx ?? 0},${f.cam.my ?? 0},${f.m.toFixed(3)},${f.ox.toFixed(1)},${f.oy.toFixed(1)}`;
      const busy =
        camNow !== camWas ||
        !!f.ride ||
        globeBusy ||
        dice.leaving ||
        dice.moving ||
        !!f.draw ||
        sparks.busy ||
        pins.busy ||
        [...travelers.values()].some(
          (t) =>
            t.baseNow !== "idle" ||
            t.speed > 1 ||
            t.playing?.isRunning() ||
            t.lift > 0.5 ||
            t.gone > 0,
        );
      // (a probe waits for the camera to rest, the travelers then only stopping a moment; not for long)
      if (probeWait >= 0) {
        if ((camNow === camWas && !f.ride) || probeWait >= PROBE_PATIENCE) {
          probeWait = -1;
          hold = PROBE;
        } else probeWait++;
      }
      camWas = camNow;
      calm = busy ? 0 : calm + 1;
      if (hold > 0) {
        hold--;
        return;
      }
      // (at rest: about 30 frames a second, by the clock, `pace.ts`)
      if (calm > CALM && last && !drawDue(calm, now - last)) return;
    }
    const dt = last ? Math.min(0.06, (now - last) / 1000) : 0;
    // (by the wall's clock, for what has to keep up with a ride: a ride runs by it however slow the frames)
    const wall = last ? Math.min(0.5, (now - last) / 1000) : 0;
    last = now;
    clock += dt * 1000;
    if (!f || f.cam.tilt < 0.05 || f.w < 2 || f.h < 2) {
      o.canvas.style.visibility = "hidden";
      return;
    }
    if (f.w !== shownW || f.h !== shownH) {
      shownW = f.w;
      shownH = f.h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(f.w, f.h, false);
      room?.size(f.w, f.h, dpr);
    }
    if (f.mask !== maskShown) {
      maskShown = f.mask;
      o.canvas.style.setProperty("mask-image", f.mask || "none");
      o.canvas.style.setProperty("-webkit-mask-image", f.mask || "none");
    }
    cameraFor(f, view, proj);
    camera.matrixWorldInverse.copy(view);
    camera.matrixWorld.copy(view).invert();
    camera.projectionMatrix.copy(proj);
    camera.projectionMatrixInverse.copy(proj).invert();
    eye.setFromMatrixPosition(camera.matrixWorld);
    // (a view's unit is `s` of the board's, and shows `m L / d` px long a depth `d` away: cameraFor)
    pxK = f.cam.z * (f.size / 1000) * f.cam.g * f.m * (f.cam.mz ?? 1) * f.lens * f.size;
    // the lights stay where they are in the room as the table turns under them (`yaw`: the camera's
    // way round the board; the room's: less what the camera itself has gone round the table)
    const camYaw = Math.atan2(eye.x, eye.z);
    const yaw = camYaw - ((f.orbit ?? 0) * Math.PI) / 180;
    const at = (az: number, el: number, d: number, out: Vector3) =>
      out.set(
        Math.sin(yaw + az) * Math.cos(el) * d,
        Math.sin(el) * d,
        Math.cos(yaw + az) * Math.cos(el) * d,
      );
    at(0.75, 0.95, 1400, key.position);
    at(Math.PI - 0.4, 0.5, 1400, rim.position);
    if (room) {
      // (the room's own light for this moment of its day: the sun through the window, or the lamp)
      const r = room.update(f.day ?? 0, yaw, key, hemi, eye, clock / 1000);
      rim.intensity = 1.5 * (0.35 + 0.65 * Math.min(1, r.sun / 2));
      scene.environmentIntensity = 0.25 + 0.4 * hemi.intensity;
      renderer.toneMappingExposure = r.exposure;
      (catcher.material as ShadowMaterial).opacity = 0.42 * Math.min(1, Math.max(0.35, r.keyI / 1.3));
      const said = `${r.wall}${r.glow}`;
      if (said !== look) {
        look = said;
        o.room!.onLook(r);
      }
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
        (window as unknown as { __w3dRoom: unknown }).__w3dRoom = { p: +r.p.toFixed(3), sun: +r.sun.toFixed(2), lamp: +r.lamp.toFixed(2), key: +r.keyI.toFixed(2), wall: r.wall, orbit: Math.round(f.orbit ?? 0) || 0, dark: +r.dark.toFixed(3), leak: +r.leak.toFixed(3) };
    }
    globeBusy = !!(globe && f.globe && globe.update(f.globe, now, dt, key.position));
    // (the dice of the throw in play, thrown from the viewer's side to lie beside the thrower)
    const thrower = f.dice ? (f.ride?.seat === f.dice.seat ? f.ride : (f.tokens.find((t) => t.seat === f.dice!.seat) ?? null)) : null;
    const holder = !f.dice && f.hand ? (f.tokens.find((t) => t.seat === f.hand!.seat) ?? null) : null;
    if (dice.update(f.dice ?? null, thrower, f.tokens, camYaw, dt, holder) && dice.at && f.dice) o.onDice?.(f.dice.key, dice.at.x, dice.at.y);
    if (dice.sum.visible) {
      // (the sum's sign is as big on every screen whatever the camera: a sprite's size is the view's,
      // in which a length `d` away shows `m L / d` times as long: cameraFor)
      const d = -seen3.copy(dice.sum.position).applyMatrix4(view).z;
      dice.sumSize(d / (f.m * (f.cam.mz ?? 1) * f.lens * f.size), o.big ? 58 : 36);
    }
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) {
      (window as unknown as { __w3dDice: unknown }).__w3dDice = dice.debug();
      (window as unknown as { __w3dToss: unknown }).__w3dToss = dice.debugToss();
    }
    if (cards) {
      camNow.w = f.w;
      camNow.h = f.h;
      cards.update(f.draw ?? null, camNow, f.covered ?? 0);
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dCard: unknown }).__w3dCard = cards.debug(camNow);
    }
    pins.update(f.owners ?? [], dt);
    // (a pin just put in: sparks off it in its colour; a set just made: fireworks, once it's time)
    for (const h of pins.hits.splice(0)) sparks.pin(h.x, h.y, h.color);
    if (f.cheer && Date.now() >= f.cheer.at && !cheered.includes(f.cheer.key)) {
      cheered.push(f.cheer.key);
      if (cheered.length > 12) cheered.shift();
      sparks.fireworks(clock / 1000, f.cheer.colors.map((c) => new Color(c)));
    }
    sparks.update(clock / 1000, pxK, dpr);
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dSparks: unknown }).__w3dSparks = { ...sparks.count, busy: sparks.busy };
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dPins: unknown }).__w3dPins = pins.debug();
    // (the big screen's 2D tokens are drawn smaller; its travelers, seen from across the room, less so)
    const scale = (UNITS_PER_M * Math.max(f.scale, 0.76)) / 0.88;

    const seen = new Set<number>();
    for (const t of f.tokens) {
      seen.add(t.seat);
      want(t);
      const tr = travelers.get(t.seat);
      if (!tr) continue;
      const ride = f.ride && f.ride.seat === t.seat ? f.ride : null;
      const gx = ride ? ride.x : t.x;
      const gz = ride ? ride.y : t.y;
      // (where it should be: eased there, so a hand-over from the ride to the board never jumps; nor
      // the one onto the ride, from where it stood on its space to the ride's line: it steps over in
      // the ride's first moments, the dice still in the air, and is the ride's to the hair after that)
      const dx = gx - tr.pos.x;
      const dz = gz - tr.pos.z;
      const dist = Math.hypot(dx, dz);
      const prev = tr.pos.clone();
      tr.rode = ride ? tr.rode + wall : 0;
      const onto = ride ? Math.min(1, tr.rode / RIDE_ONTO) : 0;
      const follow = onto >= 1 ? 1 : ride ? 1 - Math.exp(-wall / Math.max(1e-4, 0.07 * (1 - onto))) : 1 - Math.exp(-dt / 0.06);
      if (dist > 400) tr.pos.set(gx, 0, gz);
      else tr.pos.set(tr.pos.x + dx * follow, 0, tr.pos.z + dz * follow);
      const moved = dt > 0 ? prev.distanceTo(tr.pos) / dt : 0;
      tr.speed += (moved - tr.speed) * (1 - Math.exp(-dt / 0.12));
      const mps = tr.speed / scale;
      let goal: number;
      if (mps > 0.25 && dist > 0.5) {
        goal = Math.atan2(tr.pos.x - prev.x, tr.pos.z - prev.z);
        if (mps > 2.2) tr.setBase("run", clamp(mps / RUN_MPS, 0.7, 1.7));
        else tr.setBase("walk", clamp(mps / WALK_MPS, 0.7, 1.6));
      } else {
        // standing: facing the table's edge nearest the viewer (dancing Rio's samba, for the table too),
        // or, talking with another traveler on its space, that one
        const other = tr.chat && clock < tr.chat.until ? travelers.get(tr.chat.other) : undefined;
        goal = other
          ? Math.atan2(other.pos.x - tr.pos.x, other.pos.z - tr.pos.z)
          : Math.atan2(eye.x - tr.pos.x, eye.z - tr.pos.z);
        if (tr.speed < 6) tr.setBase(t.dance ? "samba" : "idle", 1);
      }
      // (a talk ends when its time is up, or either of them moves on or has its turn)
      if (tr.chat) {
        const o = travelers.get(tr.chat.other);
        if (clock > tr.chat.until || t.now || tr.speed > 4 || !o || o.speed > 4 || o.now) tr.chat = null;
        else if (tr.chat.answer && clock > tr.chat.answer && tr.baseNow === "idle") {
          tr.chat.answer = 0;
          tr.gesture(Math.random() < 0.7 ? "nod" : "shake");
        }
      }
      tr.heading +=
        angDiff(tr.heading, goal) *
        (1 - Math.exp(-dt / (tr.baseNow === "idle" ? 0.35 : 0.08)));
      // reactions: a new mood plays its gesture; a turn that comes waves
      if (t.mood !== tr.mood) {
        tr.mood = t.mood;
        const g = GESTURE[t.mood];
        if (g) tr.owed = g;
      }
      if (t.now && !tr.now && !GESTURE[t.mood]) tr.owed = tr.owed ?? "wave";
      tr.now = t.now;
      if (tr.owed && tr.baseNow === "idle" && tr.speed < 4) {
        tr.gesture(tr.owed);
        tr.owed = null;
        tr.fidget = now + 6000 + Math.random() * 8000;
      } else if (now > tr.fidget) {
        // (standing about: now and then a look round, or a nod; with another traveler standing about on
        // its space, more often a word with it: they turn to each other, one says something, a hand to
        // the chin or a nod, the other nods or shakes its head, and both turn back to the table)
        if (tr.baseNow === "idle" && tr.speed < 1 && !tr.playing?.isRunning() && !tr.chat) {
          let mate: Traveler | undefined;
          if (!t.now)
            for (const o of travelers.values())
              if (o !== tr && !o.now && !o.chat && o.baseNow === "idle" && o.speed < 1 && o.pos.distanceTo(tr.pos) < CHAT_R * scale)
                mate = o;
          if (mate && Math.random() < 0.65) {
            const until = clock + 4200 + Math.random() * 1800;
            tr.chat = { other: mate.seat, until, answer: 0 };
            mate.chat = { other: tr.seat, until, answer: clock + 1300 + Math.random() * 500 };
            tr.gesture(Math.random() < 0.5 ? "think" : "nod");
            mate.fidget = Math.max(mate.fidget, now + (until - clock) + 2000);
          } else tr.gesture(Math.random() < 0.7 ? "look" : "nod");
        }
        tr.fidget = now + 8000 + Math.random() * 10000;
      }
      const gm = tr.glow.material as MeshBasicMaterial;
      const glowGoal = t.now ? 0.55 + 0.2 * Math.sin(now / 380) : 0;
      gm.opacity += (glowGoal - gm.opacity) * (1 - Math.exp(-dt / 0.2));
      tr.glow.visible = gm.opacity > 0.01;
      const s = scale * t.k;
      tr.root.position.copy(tr.pos);
      // (sent straight over the middle, it flies up as its 2D token does; a step's little hop it runs instead)
      const lift = t.hop > 30 ? t.hop : 0;
      tr.lift += (lift - tr.lift) * (1 - Math.exp(-dt / 0.05));
      tr.root.position.y = tr.lift;
      tr.root.scale.setScalar(s);
      tr.body.rotation.y = tr.heading;
      tr.root.visible = true;
      tr.mixer.update(dt);
      tr.holdUp();
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) tr.watchFold();
    }
    town.update(f.buildings, now, dt);
    for (const [seat, tr] of travelers) {
      if (seen.has(seat)) continue;
      // (a team gone: its traveler sinks away)
      tr.gone += dt;
      tr.root.position.y = -tr.gone * 60;
      if (tr.gone > 1.2) {
        scene.remove(tr.root);
        travelers.delete(seat);
      }
    }
    // Let models load alongside the print. Warm the actual face before showing anyone.
    if (baking) return;
    if (ink && f.print) ink.update(f.print, f.owners ?? [], f.cam.rot, now);
    // Coming up (above): nothing is drawn until what it's drawn with is built. A stage that takes too
    // long is given up on, and what isn't built by then is built as it's first used.
    if (stage !== "live") {
      const clock = performance.now();
      const late = clock - staged > WARM[stage];
      // (how much of this frame coming up may take: more where frames come slowly)
      const slice = sliceFor(stagedLast ? clock - stagedLast : 0);
      stagedLast = clock;
      if (stage === "env") {
        if (!built(renderer) && !late) return;
        took.env = Math.round(clock - staged);
        try {
          reflect();
        } catch {
          // (no reflections then: the room's own lights still fall on everything)
        }
        stage = "set";
        return;
      }
      if (stage === "set") {
        if (!f.tokens.length || !f.tokens.every((t) => travelers.has(t.seat))) return;
        if (!asking) {
          // (the scene's own programs, a few things' at a time, and then its shadows')
          asking = true;
          try {
            toAsk.push(...askScene(renderer, scene, camera));
          } catch {
            toAsk.push(() => renderer.compile(scene, camera));
          }
          toAsk.push(() => askShadows(renderer, scene, camera, [key]));
        }
        try {
          do toAsk.shift()?.();
          while (toAsk.length && performance.now() - clock < slice);
        } catch {
          // (then the rest are built as they're first drawn)
          toAsk.length = 0;
        }
        took.asking += performance.now() - clock;
        if (toAsk.length) return;
        stage = "asked";
        staged = performance.now();
        try {
          toSend = pictures(scene);
        } catch {
          // (then they go with the first frame, as before)
        }
        took.sent = toSend.length;
        return;
      }
      if (stage === "asked") {
        // While the browser builds: each program is looked into as it's built (warm.ts `open`), and the
        // pictures go to the graphics card, a few thousandths of a second's worth a frame in all.
        const until = clock + slice;
        let all = true;
        try {
          all = open(renderer, until);
        } catch {
          // (then as they're first drawn with)
        }
        while (toSend.length && performance.now() < until) {
          try {
            renderer.initTexture(toSend.pop()!);
          } catch {
            toSend.length = 0;
          }
        }
        if (all && !builtAt) builtAt = clock;
        if (!late && !(all && (!toSend.length || clock - builtAt > WARM.grace))) return;
        if (late) took.late = 1;
        took.built = Math.round(clock - staged);
        // (the first frame, below; then the layer waits for the graphics card to have done with it)
        stage = "drawn";
        staged = clock;
      } else {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        let done = true;
        try {
          // (looked for without waiting: passed, or not yet)
          done = !fence || gl.clientWaitSync(fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0) !== gl.TIMEOUT_EXPIRED;
        } catch {
          // (no telling: it shows now)
        }
        if (!done && !late) return;
        if (!done) took.late = 2;
        try {
          if (fence) gl.deleteSync(fence);
        } catch {
          // (gone with the context)
        }
        fence = null;
        took.shown = Math.round(clock - staged);
        stage = "live";
        note();
      }
    }
    const drawing = took.first ? 0 : performance.now();
    // (the shadow map: again while something moves, now and then while only breathing does)
    if (shadowDue(calm, shadowAge)) {
      renderer.shadowMap.needsUpdate = true;
      shadowAge = 0;
    } else shadowAge++;
    renderer.render(scene, camera);
    if (drawing) {
      took.first = Math.max(1, Math.round(performance.now() - drawing));
      if (stage === "drawn") {
        // The first frame is with the graphics card, which takes its time over a program's first
        // drawing: a mark behind it says when it's all done, and the layer shows then, not before.
        try {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          if (typeof gl.fenceSync === "function") {
            fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
          }
        } catch {
          fence = null;
        }
      }
      note();
    }
    drew = true;
    o.canvas.style.visibility = "";
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) {
      const w = window as unknown as { __w3dDrawn?: number };
      w.__w3dDrawn = (w.__w3dDrawn ?? 0) + 1;
    }
    // (tests: what was drawn at spots of the frame, read while the drawing is still there)
    const spots = (window as unknown as { __w3dLook?: [number, number][] }).__w3dLook;
    if (spots && (window as unknown as { __w3dDebug?: boolean }).__w3dDebug) {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      (window as unknown as { __w3dSeen: number[][] }).__w3dSeen = spots.map(([fx, fy]) => {
        gl.readPixels(Math.round(fx * gl.drawingBufferWidth), Math.round((1 - fy) * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return [...px];
      });
    }
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
      (window as unknown as { __w3dQuality: number }).__w3dQuality = level;
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug && globe)
      (window as unknown as { __w3dGlobe: unknown }).__w3dGlobe =
        globe.debug(now);
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
      (window as unknown as { __w3dTown: unknown }).__w3dTown = [
        ...town.lots,
      ].map(([at, lot]) => ({
        at,
        n: lot.n,
        standing: lot.parts.filter((p) => !p.dying).length,
      }));
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
      (window as unknown as { __w3d: unknown }).__w3d = [
        ...travelers.values(),
      ].map((tr) => ({
        seat: tr.seat,
        kind: tr.kind,
        base: tr.baseNow,
        w: BASES.map((b) => +tr.base[b].getEffectiveWeight().toFixed(2)),
        g: Object.entries(tr.gestures)
          .filter(([, a]) => a.isRunning())
          .map(
            ([n, a]) =>
              `${n}:${a.getEffectiveWeight().toFixed(2)}@${a.time.toFixed(2)}`,
          ),
        mood: tr.mood,
        speed: +tr.speed.toFixed(1),
        head: +tr.heading.toFixed(2),
        // (where it stands on the board, the table unturned)
        pos: [+tr.pos.x.toFixed(2), +tr.pos.z.toFixed(2)],
        at: [
          Math.round(tr.root.position.x),
          Math.round(tr.root.position.y),
          Math.round(tr.root.position.z),
        ],
        fold: +tr.fold.toFixed(0),
        chat: tr.chat ? tr.chat.other : null,
        made: tr.made,
        top: (() => {
          const h = tr.body.getObjectByName("mixamorigHead");
          const hp = tr.body.getObjectByName("mixamorigHips");
          if (!h || !hp) return null;
          const a = h.getWorldPosition(new Vector3()).sub(tr.root.position);
          const b = hp.getWorldPosition(new Vector3()).sub(tr.root.position);
          return [a.x, a.y, a.z, b.x, b.y, b.z].map((x) => Math.round(x));
        })(),
      }));
    if (
      !ready &&
      stage === "live" &&
      f.tokens.length &&
      f.tokens.every((t) => travelers.has(t.seat))
    ) {
      ready = true;
      // What first shows in the middle of play (the dice and their sum's sign, the walls a ride looks
      // at, a drawn card, the sparks, the pins) has its drawing programs made by now, the board still
      // coming up: made at their first draw, each held the page up right then (the first throw's three
      // for a tenth of a second and more on a computer, measured). Where the layer came up in stages
      // they were asked for with everything else, and are built (above). Elsewhere they're asked for
      // here, the browser building them as it can before they're first drawn; not the ones that draw
      // shadows, which three only makes as a shadow is first drawn.
      if (!aside) {
        const asked = performance.now();
        try {
          renderer.compile(scene, camera);
        } catch {
          // (then they're made as they're first drawn, as before)
        }
        took.asking = performance.now() - asked;
      }
      // (tests: how long the asking itself held the page, ms)
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dWarm?: number }).__w3dWarm = +took.asking.toFixed(1);
      o.onReady(!!ink);
    }
  };
  raf = requestAnimationFrame(frame);
  const lost = (e: Event) => {
    e.preventDefault();
    fail("context lost");
  };
  o.canvas.addEventListener("webglcontextlost", lost);
  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      o.canvas.removeEventListener("webglcontextlost", lost);
      ink?.dispose();
      renderer.dispose();
      if (!o.print || !renderer.getContext().isContextLost()) renderer.forceContextLoss?.();
    },
    lighten() {
      if (level >= QUALITY.length - 1) return null;
      quality(level + 1);
      return level;
    },
    probe() {
      if (probeWait < 0 && !hold) probeWait = 0;
    },
  };
}

(
  window as unknown as { BeenThereWorld: { mountWorld: typeof mountWorld } }
).BeenThereWorld = { mountWorld };
