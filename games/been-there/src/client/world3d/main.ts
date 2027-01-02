// The board's 3D layer (world3d.js, built on its own, loaded only where it's wanted: ui/World3D.tsx).
// A transparent WebGL canvas over the board, its camera the board's own CSS camera (ui/Ride.tsx
// viewBoard) worked out as a matrix, so what stands on the board stands exactly on its spaces, at rest,
// while the phone's map is dragged and zoomed, and on a ride. On it: each team's traveler, a vinyl toy
// (toy.ts, media/3d/*.toy) with the team's own thing (camera, neck pillow, flag, backpack, suitcase,
// globe), on a base of the team's colour; they bound from space to space, face the table between
// moves, wave when their turn comes and react to what happens to them (the moods the 2D tokens play). In
// the board's middle, a toy sea and its islands, where the cities the teams buy go up (isles.ts).
// Real light and soft shadows fall on the board under them.
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RingGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { lineAt, stride, type Walk } from "../stride";
import { PLANT_MS, bank, dip, patch, pitch, settle, swell, turn } from "./gait";
import { CALM, SHADOW_REST, drawDue, shadowDue } from "./pace";
import { loadToy, Toy, type Act, type Base, type ToyKit, type Who } from "./toy";
import { landmarkTown } from "./landmarks";
import { Isles, type IslesIn, type IslesOptions } from "./isles";
import type { DiceLook } from "../diceLooks";
import { Dice3D, type DiceIn } from "./dice";
import { Cards, type CamNow, type CardColors, type DrawIn, type FreePart } from "./cards";
import { Sparks } from "./sparks";
import { Town } from "./town";
import { Lamps, lampAt } from "./night";
import { BAGS } from "../../engine/fortune";
import { BANK, POT } from "./ends";
import { Carousel } from "./carousel";
import { CLAIM, caseAt, type ClaimIn } from "./claim";
import { Coins, GAP_S, coinsFor, type End } from "./coins";
import { Pins, type OwnerIn } from "./pins";
import { Pot } from "./pot";
import { INK, Stamp3D, type StampIn } from "./stamp";
import { bakePrint, type BoardPrint, type Paper, type PrintIn } from "./print";
import { Room, type RoomNow } from "./room";
import { MATTER, Rain } from "./rain";
import type { RainIn } from "./fall";
import type { DropLook } from "../../room/drop";
import { askOnly, askScene, askShadows, built, open, pictures, sliceFor } from "./warm";
import { RISE, dimDuring, type Shell } from "./year";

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
  /** What its team has just said (a reaction from a phone: one of the moods); a new one has a new id. */
  said?: { id: number; r: string } | null;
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
type WalkNow = { k: number; steps: number; from: number; dir: number };
export interface RideIn {
  seat: number;
  x: number;
  y: number;
  walk?: WalkNow;
  /** Key of the throw once it reaches its final space. */
  landed?: number;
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
  walks: ReadonlyMap<number, Walk>;
  /** Payments the page plays, each to cross the board as coins at its moment (ui/stage3d.ts `pays`). */
  pays?: readonly { id: number; from: number; to: number; amount: number; at: number }[];
  angleOf(at: number): number;
  buildings: BuildingIn[];
  /** How big the tokens are drawn (art/RoundBoard.tsx TOKEN_SCALE). */
  scale: number;
  /** For the islands in the middle (isles.ts): the latest flight, and whether the game is a new one. */
  isles?: Pick<IslesIn, "flight" | "fresh"> | null;
  /** How far through its day the room is (0 to 1: room.ts), the game's time. */
  day?: number;
  /** The throw in play (dice.ts): the dice fly in and lie on the board beside the thrower. */
  dice?: DiceIn | null;
  /** No throw in play, and this team's dice are in the hand (its throw hasn't been answered yet):
   * they shake in the air beside it. */
  hand?: { seat: number; look?: DiceLook } | null;
  /** A card being drawn (cards.ts): it comes off its pile on the table and up to the viewer. */
  draw?: DrawIn | null;
  /** The part of the canvas nothing of the page is over: where a card is held up. */
  free?: FreePart;
  /** A team has just completed a set: fireworks over the middle of the board (sparks.ts), in these
   * colours (the team's, the set's), from `at` (Date.now() ms; another `key`, another show). */
  cheer?: { key: string; colors: string[]; at: number } | null;
  /** The real New Year has come to these cities, or is about to (client/midnight.ts): their landmarks are up
   * on their islands and rockets go up from them. `t`: ms from midnight; `show`: how long it goes on (ms);
   * another `key`, another midnight. */
  year?: { key: number; t: number; cities: string[]; shells: Shell[]; show: number } | null;
  /** Who owns what (pins.ts): a pin in the owner's colour stands at each place. */
  owners?: OwnerIn[];
  /** The latest landing (stamp.ts): a rubber stamp comes down beside the token and leaves its ink. */
  stamp?: StampIn | null;
  print?: PrintIn;
  /** How far round the table the camera has gone (degrees: a game's opening shot): the room turns
   * with the board by that much, where otherwise it stays put on the screen as the board turns. */
  orbit?: number;
  /** The baggage claim while it's up (carousel.ts, claim.ts): the islands make way for it. */
  claim?: ClaimIn | null;
  /** What lies at the Transit Lounge, where that is (board units), and when it was last taken (another number,
   * another time): pot.ts. Null: nothing does in this game. */
  pot?: { x: number; y: number; amount: number; took: number } | null;
  /** A drop while it's on (rain.ts, fall.ts): drawn over everything else here. */
  rain?: RainIn | null;
}
export interface WorldOptions {
  canvas: HTMLCanvasElement;
  /** Where the models are (ending in /). */
  assets(name: string): string;
  /** `drew`: the frame before this one was drawn (a calm scene draws every other frame, and a probe
   * holds a few back: `WorldApi.probe`). */
  /** `drew`: whether the frame before this one was drawn; `ms`: the script time it took, all told. */
  read(drew: boolean, ms: number): FrameIn | null;
  print?: boolean;
  paper?: Paper;
  /** `printed`: the layer draws the board's face itself; `why`: if it was asked to and couldn't, the step that failed. */
  onReady(printed: boolean, why?: string): void;
  /** The dice of a throw have been thrown onto the board: where they'll lie (board units), for the
   * page's sum to pop over them. */
  onDice?(key: number, x: number, y: number): void;
  /** Where the baggage claim's cases show now (px of the canvas): x and y of each one's middle, then px to a board
   * unit there; each frame, for the page's buttons over them (ui/Bags.tsx). */
  onCases?(at: Float32Array): void;
  /** This game has baggage claims: what one is drawn with is made ready once the board is up and calm. */
  claims?: boolean;
  /** …and drops: what falls at this time of year (rain.ts). */
  rains?: DropLook | null;
  /** It has just drawn one (without that the page shows pictures of it: ui/Drop.tsx). */
  onRain?(): void;
  onFail(why: string): void;
  /** Lighter: a smaller shadow map and drawing pixels. */
  light?: boolean;
  /** The board's own colours (art/art.css): its edge, the edge's lit top, the shade it casts. */
  colors: { edge: string; edgeHi: string; shade: string; coin?: string; die?: { face: string; edge: string; pip: string; red: string; paper?: string; ink?: string; font?: string }; card?: CardColors };
  /** Where each city's landmark stands (board units, the table unturned) and its space's angle (radians). */
  landmarks?: {
    id: string;
    x: number;
    y: number;
    angle: number;
    scale?: number;
    along?: boolean;
  }[];
  /** The toy sea and its islands in the board's middle, where the page's flat map is (isles.ts). */
  isles?: Omit<IslesOptions, "ring">;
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
const WARM = { env: 4000, set: Infinity, isles: 6000, asked: 8000, drawn: 2000, grace: 300 };
/** The toy landmarks are taller than the ones the ring's scale was made for (World3D.tsx LANDMARK). */
const RING_TOY = 0.8;
/** The islands with no team on turn. */
const NOWHERE: IslesIn = { on: null, flight: null };
/** How long before a city's New Year its landmark comes up on its island (ms: as the room goes dark). */
const YEAR_UP = 4200;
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
  { dpr: 2, shadow: 2048, most: 2.6e6 },
  { dpr: 1.5, shadow: 1024, most: 1.3e6 },
  { dpr: 1, shadow: 0, most: 0.8e6 },
];
/** How many pixels to each of the page's a picture `w` by `h` is drawn with at a step of `QUALITY`: the
 * step's, the screen's, and no more in all than `most` (the picture fills the screen, and a tablet's or
 * a laptop's has five times a phone's). */
export const sharpness = (level: number, w: number, h: number, screen: number): number =>
  Math.max(0.6, Math.min(screen, QUALITY[level].dpr, Math.sqrt(QUALITY[level].most / Math.max(1, w * h))));

const KEYS: Who[] = ["click", "snooze", "flaggy", "packy", "trunky", "globey"];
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
/** How big the toys are made (their own lengths, toy.ts, in metres): about 1.5 m to the top of the head. */
const TOY = 0.76;
/** How big the travelers stand on the big screen (a phone's are TOKEN_SCALE.phone, 0.88). */
const BIG_SCREEN = 1.12;
/** The moods' gestures (played once, over standing still). */
const GESTURE: Record<string, Act> = {
  happy: "cheer",
  shock: "shock",
  sad: "sad",
  curious: "think",
  smug: "smug",
};
/** The layer's own clock (ms): the time its moves have been given, a slow frame counting for no more
 * than 60 ms of it. How long a talk between two travelers lasts is kept on it, so on a slow screen a
 * talk lasts as many frames as on a quick one: long enough to turn to each other and say their piece.
 * (When one begins goes by the real clock, like every pause between a traveler's looks about.) */
let clock = 0;
/** The sparks' (s): the same, but by the wall's clock while a city has its New Year. Its fireworks go up by
 * that one, and a screen that draws ten frames a second had one burst after another still hanging there. */
let sparkClock = 0;
/** How near (metres, at a traveler's size) another traveler stands for the two to talk now and then:
 * on the same space, or the next. */
const CHAT_R = 1.6;
/** As fast as a traveler goes (metres a second): the lean into it is worked out from this. */
const RUN_MPS = 4.8;

const TMP_V = new Vector3();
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

class Traveler {
  root = new Group();
  /** What leans, turns and gives: the toy, not the base under it. */
  body = new Group();
  toy: Toy;
  baseNow: Base = "idle";
  pos = new Vector3();
  heading = 0;
  speed = 0;
  /** Seconds on the line of a ride or a walk (0: on neither). */
  rode = 0;
  line?: Walk;
  /** Where it stood as that walk began, from the walk's first point (board units). */
  lead?: { line: Walk; x: number; z: number };
  walk: WalkNow | null = null;
  landedRide?: number;
  landedAt = -Infinity;
  /** How fast it is turning (radians a second): standing, it turns as a person does (gait.ts `turn`). */
  spin = 0;
  arrivals = 0;
  mood = "idle";
  now = false;
  gone = 0;
  lift = 0;
  /** How big it is beside one alone on its space, easing to what its place there asks for (`TokenIn.k`). */
  size = 0;
  sized = true;
  ring: Mesh;
  glow: Mesh;
  disc: Mesh;
  /** A gesture that waits for it to stop walking. */
  owed: Act | null = null;
  /** The last of its team's reactions it has acted out. */
  said = 0;
  /** Paying someone: where they stand, and till when (the frame clock, ms) it stays turned to them. */
  pays: { x: number; z: number; until: number } | null = null;
  /** For tests: the highest its feet have come above its hips (board units; below zero, never: flying, it
   * lies nearly flat and they're about level), and how many gestures it has made. */
  fold = -Infinity;
  made = 0;
  /** When it next looks round, or does its own thing, standing about (ms, the page's clock). */
  fidget = performance.now() + 5000 + Math.random() * 9000;
  /** Talking with another traveler on its space: whom (seat), till when, and when it answers (a nod or
   * a shake of the head, the other having started it). */
  chat: { other: number; until: number; answer: number } | null = null;
  constructor(
    public seat: number,
    public kind: number,
    kit: ToyKit,
  ) {
    const color = new Color(COLORS[kind] ?? "#888");
    // the base: a disc of the team's colour with a pale rim, as a board game's piece stands on
    const disc = new Mesh(
      new CylinderGeometry(0.36, 0.4, 0.07, 44),
      new MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.1 }),
    );
    disc.position.y = 0.035;
    disc.castShadow = true;
    disc.receiveShadow = true;
    const ring = new Mesh(
      new RingGeometry(0.33, 0.362, 52),
      new MeshStandardMaterial({
        color: "#f4ead2",
        roughness: 0.5,
        metalness: 0.3,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.0705;
    // its turn: a soft light round the base
    const glow = new Mesh(
      new RingGeometry(0.41, 0.72, 52),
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
    this.toy = new Toy(KEYS[kind] ?? KEYS[0], kit);
    this.toy.root.scale.setScalar(TOY);
    this.body.add(this.toy.root);
    this.body.position.y = 0.07;
    this.root.add(glow, disc, ring, this.body);
  }
  /** Tilt and compress about the feet. The root (where the traveler stands) never leans. */
  weight(speed: number, braking: number, dt: number, now: number) {
    const rot = this.body.rotation;
    const since = now - this.landedAt;
    // On a one-space walk much of the braking happens on the very last frame.
    const lean = this.walk || since < 50 ? pitch(speed, braking) : 0;
    const roll = this.walk ? bank(speed, this.walk.dir) : 0;
    rot.set(settle(rot.x, lean, dt), this.heading, settle(rot.z, roll, dt), "YXZ");
    // (soft vinyl: it gives three times as far as a person's knees would, and bulges as it does)
    const give = 3.2 * dip(since);
    this.body.scale.set(1 + give * 0.45, 1 - give, 1 + give * 0.45);
    const spread = swell(since);
    this.disc.scale.set(spread, 1, spread);
    this.ring.scale.setScalar(spread);
  }
  gesture(name: Act) {
    this.toy.do(name);
    this.made++;
  }
  /** Acting something out. */
  get acting() {
    return this.toy.acting !== null;
  }
  setBase(b: Base) {
    if (b === this.baseNow) return;
    this.baseNow = b;
    // (a gesture is played standing: walking off drops it)
    if (b !== "idle") this.toy.drop();
  }
  /** For tests: how far its feet are above its hips now (a fold: its legs over its head). */
  watchFold() {
    const y = this.toy.joint("hips").getWorldPosition(TMP_V).y;
    for (const foot of this.toy.feet) this.fold = Math.max(this.fold, foot.getWorldPosition(TMP_V).y - y);
  }
}

/** One small quad per traveler in a single draw, including at the shadowless quality step.
 * The lamp moves the whole batch. Only a change of position, size or lift needs an upload. */
function travelerPatches(shade: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "white");
  g.addColorStop(0.48, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const geo = new PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2);
  const tint = new InstancedBufferAttribute(new Float32Array(6 * 4).fill(1), 4);
  geo.setAttribute("color", tint);
  const mesh = new InstancedMesh(geo, new MeshBasicMaterial({
    map: new CanvasTexture(canvas), color: shade, vertexColors: true,
    transparent: true, depthWrite: false, opacity: 0.78,
  }), 6);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const matrix = new Matrix4();
  const ground = patch(0);
  function place(tr: Traveler, scale: number) {
    const i = mesh.count++;
    const { size, strength } = tr.lift > 0.01 ? patch(tr.lift) : ground;
    const { x, z } = tr.pos;
    const d = size * scale;
    const a = mesh.instanceMatrix.array;
    const j = 16 * i;
    if (a[j] !== Math.fround(d) || a[j + 12] !== Math.fround(x) || a[j + 14] !== Math.fround(z)) {
      mesh.setMatrixAt(i, matrix.makeScale(d, 1, d).setPosition(x, 0, z));
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (tint.getW(i) !== Math.fround(strength)) {
      tint.setW(i, strength);
      tint.needsUpdate = true;
    }
  }
  return { mesh, place };
}

// ---------------------------------------------------------------- buildings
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
    // (scripts/photo.cjs photographs the bare table for the board without 3D)
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dScene: unknown }).__w3dScene = { scene, room: room.root };
    // (the lamp's shadows reach the things on the table round the board)
    kc.left = kc.bottom = -860;
    kc.right = kc.top = 860;
    kc.updateProjectionMatrix();
  }
  let look = "";
  const spot = new Vector3();
  /** How far the room's lamp is up now, and the islands' sand. */
  let lampNow = 0;
  const sand = new Color("#ffe9bd");
  const water = new Color("#9fe3ff");

  const town = new Town(scene);
  // (the street lamps round the ring, lit when the room's lamp is: night.ts)
  const lamps = new Lamps(scene);
  // The islands in the middle, and each city's landmark on its space, out of the same file (isles.ts).
  // (without it: the landmarks as they were before it, built here)
  const isles = o.isles ? new Isles({ ...o.isles, ring: o.landmarks?.map((l) => ({ ...l, scale: (l.scale ?? 1) * RING_TOY })) }) : null;
  if (isles) scene.add(isles.root, isles.ring);
  let landmarks = false;
  const oldLandmarks = () => {
    landmarks = true;
    if (o.landmarks?.length) scene.add(landmarkTown(o.landmarks));
  };
  if (!isles) oldLandmarks();
  let islesBusy = false;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  /** The cities whose rent is being paid now (their landmarks in the middle have jumped). */
  const renting = new Set<number>();
  // The dice: real ones, thrown onto the board (dice.ts).
  const dice = new Dice3D(o.colors.die ?? { face: "#f4ead5", edge: "#c9b994", pip: "#1d2340", red: "#c8102e" });
  scene.add(dice.root);
  const seen3 = new Vector3();
  // The baggage claim (carousel.ts), made as the first one comes, or before it: once the board is up and calm,
  // what it's drawn with is asked for a little at a time (warm.ts), so the first one doesn't hold the page up.
  let carousel: Carousel | null = null;
  let toWarm: (() => void)[] | null = o.claims ? null : [];
  const cases = new Float32Array(3 * BAGS);
  const claims = () => {
    if (!carousel) {
      carousel = new Carousel(o.colors.die?.font ?? "sans-serif");
      scene.add(carousel.root);
    }
    return carousel;
  };
  // What a drop rains down (rain.ts), in a picture of its own over the board's: made as the first one comes, or before
  // it, like the baggage claim.
  let rain: Rain | null = null;
  let toWarmRain: (() => void)[] | null = o.rains ? null : [];
  const rains = () => (rain ??= new Rain());
  // Sparks off a pin put in, fireworks for a set made (sparks.ts).
  const sparks = new Sparks();
  scene.add(sparks.points);
  const cheered: string[] = [];
  /** The midnight being shown, and how many of its fireworks have gone up. */
  const midnight = { key: 0, gone: 0 };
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
  // "Been here": the stamp that comes down beside a token as it lands (stamp.ts).
  const stamper = new Stamp3D(Math.min(4, renderer.capabilities.getMaxAnisotropy()), (t) => {
    try {
      if (!disposed) renderer.initTexture(t);
    } catch {
      // (then with the frame it first shows in)
    }
  });
  scene.add(stamper.root);
  const inked = new Color();
  // Money changing hands: coins from the payer's traveler to the receiver's (coins.ts).
  const coins = new Coins(o.colors.coin);
  scene.add(coins.mesh);
  const gold = new Color(o.colors.coin ?? "#e9b949");
  // What lies at the lounge (pot.ts).
  const pot = new Pot(o.colors.coin ?? "#e9b949", o.colors.die?.font ?? "sans-serif");
  scene.add(pot.root);
  let potBusy = false;
  /** The payments already played (their ids), and what the last one was (for tests). */
  const paid = new Set<number>();
  let lastPay: { from: number; to: number; n: number } | null = null;

  const kits = new Map<number, Promise<ToyKit>>();
  const kit = (kind: number) => {
    let p = kits.get(kind);
    if (!p) kits.set(kind, (p = loadToy(o.assets(`${KEYS[kind] ?? KEYS[0]}.toy`))));
    return p;
  };
  const travelers = new Map<number, Traveler>();
  const patches = travelerPatches(o.colors.shade);
  scene.add(patches.mesh);
  const paper = new Color(o.colors.die?.paper ?? "#1c2238");
  const pending = new Set<number>();
  let failed = false;
  const fail = (why: string) => {
    if (failed) return;
    failed = true;
    o.onFail(why);
  };
  const want = (t: TokenIn) => {
    if (travelers.has(t.seat) || pending.has(t.seat)) return;
    pending.add(t.seat);
    kit(t.kind)
      .then((k) => {
        pending.delete(t.seat);
        if (disposed) return;
        const tr = new Traveler(t.seat, t.kind, k);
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
  let inkWhy = "";
  if (baking) {
    bakePrint(o.paper, renderer, face, scene, () => disposed, (why) => {
      inkWhy = why;
    }).then((result) => {
      ink = result;
      baking = false;
    });
  }
  let ready = false;
  let shownW = 0;
  let shownH = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, QUALITY[level].dpr);
  /** Drawn frames since the shadow map was last drawn (starting, and after a change of quality: due). */
  let shadowAge = SHADOW_REST;
  /** Draw at a step of `QUALITY`: its pixels (the size set again next frame), its shadows. */
  const quality = (n: number) => {
    level = n;
    shadowAge = SHADOW_REST;
    const q = QUALITY[n];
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
  /** …and since anything on the board moved: while a drop is on, that's as good as nothing. */
  let boardCalm = 0;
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
        !!f.claim ||
        potBusy ||
        islesBusy ||
        dice.leaving ||
        dice.moving ||
        !!f.draw ||
        sparks.busy ||
        pins.busy ||
        stamper.busy ||
        [...travelers.values()].some(
          (t) =>
            t.baseNow !== "idle" ||
            t.speed > 1 ||
            t.acting ||
            t.lift > 0.5 ||
            !t.sized ||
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
      boardCalm = busy ? 0 : boardCalm + 1;
      calm = busy || f.rain ? 0 : calm + 1;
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
    sparkClock += f.year ? wall : dt;
    // (a photograph of the table asks for its own: scripts/photo.cjs)
    const asked = (window as unknown as { __w3dSharp?: number }).__w3dSharp;
    if (f.w !== shownW || f.h !== shownH || (asked && asked !== dpr)) {
      shownW = f.w;
      shownH = f.h;
      dpr = asked ?? sharpness(level, f.w, f.h, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(f.w, f.h, false);
      room?.size(f.w, f.h, dpr);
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
      const r = room.update(f.day ?? 0, yaw, key, hemi, eye, clock / 1000, f.year ? dimDuring(f.year.t, f.year.show) : 0);
      // (a firework lights what's under it for a moment: a little, and never by day)
      const lit = f.year ? sparks.glow(sparkClock) : null;
      if (lit?.k) {
        hemi.intensity += 0.7 * lit.k * r.lamp;
        hemi.color.lerp(lit.color, 0.45 * lit.k * r.lamp);
      }
      // (the board's own lights answer the room's: its street lamps, its windows, its pins' heads)
      lamps.update(r.lamp, dt);
      lampNow = r.lamp;
      town.night(r.lamp);
      pins.night(r.lamp);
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
        (window as unknown as { __w3dRoom: unknown }).__w3dRoom = { p: +r.p.toFixed(3), sun: +r.sun.toFixed(2), lamp: +r.lamp.toFixed(2), key: +r.keyI.toFixed(2), wall: r.wall, orbit: Math.round(f.orbit ?? 0) || 0, dark: +r.dark.toFixed(3), leak: +r.leak.toFixed(3), lamps: lamps.wave.count, beside: [10, 20, 30].map((i) => { const b = lampAt(i + 0.2); spot.set(b.x, 1, b.y).project(camera); return [+(spot.x / 2 + 0.5).toFixed(4), +(0.5 - spot.y / 2).toFixed(4)]; }) };
    }
    if (isles?.failed && !landmarks) oldLandmarks();
    if (isles?.ready) {
      for (const b of f.buildings) {
        if (!b.rent) renting.delete(b.at);
        else if (!renting.has(b.at)) {
          renting.add(b.at);
          const city = o.isles!.cityAt(b.at);
          if (city) isles.hop(city);
        }
      }
      // (where the team on turn is on its way round, a move's walk and all)
      const turn = f.tokens.find((t) => t.now);
      const at = turn && (travelers.get(turn.seat)?.pos ?? spot.set(turn.x, 0, turn.y));
      const on = turn && at ? { deg: (Math.atan2(at.x, -at.z) * 180) / Math.PI, kind: turn.kind } : null;
      const feast = f.year && f.year.t > -YEAR_UP && f.year.t < f.year.show ? f.year.cities : null;
      islesBusy = isles.update({ ...NOWHERE, ...f.isles, on, up: feast, sunk: Carousel.sunk(f.claim ?? null) }, f.owners ?? [], now, dt, camYaw, lampNow, !!still?.matches, stage === "live");
      // (a landmark coming up blows a little sand about, and throws up a handful in its owner's colour)
      for (const { id, color } of isles.born.splice(0)) {
        if (!isles.place(id, spot)) continue;
        sparks.dust(spot.x, spot.z, 34, sand);
        sparks.crown(spot.x, spot.z, new Color(color));
      }
    }
    if (f.year) {
      const { key, t, cities, shells } = f.year;
      if (midnight.key !== key) {
        midnight.key = key;
        midnight.gone = 0;
      }
      for (let next = shells[midnight.gone]; next && t / 1000 >= next.t - RISE; next = shells[midnight.gone]) {
        const n = midnight.gone++;
        const left = next.t - t / 1000;
        // (a page that has only just opened, or was asleep: what has burst has burst)
        if (left < -0.5) continue;
        const id = cities[next.city] ?? cities[0];
        const at = isles?.ready ? isles.place(id, spot) : null;
        // (the big screen has the whole board in view, and is seen from across the room: bigger ones)
        sparks.rocket(at?.x ?? 0, at?.z ?? 0, next, n, left, o.big ? 1.3 : 1);
        if (n % 2 === 0) isles?.hop(id);
      }
    }
    if (f.claim || carousel?.root.visible) {
      const c = claims();
      if (c.update(f.claim ?? null, camYaw) && f.claim) {
        const turn = f.claim.still ? 0 : f.claim.t;
        for (let i = 0; i < BAGS; i++) {
          const [x, y] = caseAt(i, turn);
          const d = -spot.set(x, CLAIM.top + 0.6 * CLAIM.high + c.root.position.y, y).applyMatrix4(view).z;
          const px = pxK / Math.max(1, d);
          spot.applyMatrix4(proj);
          cases[3 * i] = (spot.x / 2 + 0.5) * f.w;
          cases[3 * i + 1] = (0.5 - spot.y / 2) * f.h;
          cases[3 * i + 2] = px;
        }
        o.onCases?.(cases);
      }
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dClaim: unknown }).__w3dClaim = { ...c.debug(), cases: f.claim ? Array.from(cases) : null };
      const team = f.claim ? inked.set(f.claim.color) : gold;
      for (const p of c.puffs.splice(0)) {
        if (p.what === "up") sparks.splash(CLAIM.rim, water);
        else if (p.what === "land") sparks.dust(p.x, p.z, 15, paper);
        else if (p.what === "open") sparks.pin(p.x, p.z, team, "coin");
        else sparks.burst(p.x, p.y, p.z, gold);
      }
    } else if (stage === "live" && calm > CALM && (!toWarm || toWarm.length)) {
      // (one thing a frame, and only while nothing else is going on)
      try {
        toWarm ??= askScene(renderer, scene, camera, 3, claims().root);
        toWarm.shift()?.();
      } catch {
        toWarm = [];
      }
    } else if (stage === "live" && calm > CALM && (!toWarmRain || toWarmRain.length)) {
      try {
        if (!toWarmRain) {
          const r = rains();
          r.prepare(o.rains!);
          r.scene.environment = scene.environment;
          toWarmRain = askScene(renderer, r.scene, r.cam, 2);
        }
        toWarmRain.shift()?.();
      } catch {
        toWarmRain = [];
      }
    }
    const falls = f.rain || rain ? rains().update(f.rain ?? null, f.w, f.h) : false;
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dRain: unknown }).__w3dRain = falls ? rain!.debug() : null;
    // (the dice of the throw in play, thrown from the viewer's side to lie beside the thrower)
    const thrower = f.dice ? (f.ride?.seat === f.dice.seat ? f.ride : (f.tokens.find((t) => t.seat === f.dice!.seat) ?? null)) : null;
    const holder = !f.dice && f.hand ? (f.tokens.find((t) => t.seat === f.hand!.seat) ?? null) : null;
    if (dice.update(f.dice ?? null, thrower, f.tokens, camYaw, dt, holder, f.hand?.look) && dice.at && f.dice) o.onDice?.(f.dice.key, dice.at.x, dice.at.y);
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
      cards.update(f.draw ?? null, camNow, f.free);
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dCard: unknown }).__w3dCard = cards.debug(camNow);
    }
    pins.update(f.owners ?? [], dt);
    // (a pin just put in: sparks off it in its colour; a set just made: fireworks, once it's time)
    for (const h of pins.hits.splice(0)) sparks.pin(h.x, h.y, h.color);
    if (f.cheer && Date.now() >= f.cheer.at && !cheered.includes(f.cheer.key)) {
      cheered.push(f.cheer.key);
      if (cheered.length > 12) cheered.shift();
      sparks.fireworks(sparkClock, f.cheer.colors.map((c) => new Color(c)));
    }
    if (stamper.update(f.stamp ?? null, f.tokens, dice.lying, camYaw, dt) && f.stamp) {
      const at = stamper.debug().at;
      sparks.stamp(at[0], at[1], INK, inked.set(f.stamp.color));
    }
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dStamp: unknown }).__w3dStamp = stamper.debug();
    sparks.update(sparkClock, pxK, dpr);
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dSparks: unknown }).__w3dSparks = { ...sparks.count, busy: sparks.busy };
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dPins: unknown }).__w3dPins = pins.debug();
    // (the big screen's 2D tokens are drawn smaller; its travelers, seen from across the room, bigger)
    const scale = (UNITS_PER_M * (o.big ? BIG_SCREEN : f.scale)) / 0.88;

    const away = -0.07 * scale / Math.max(1, Math.hypot(key.position.x, key.position.z));
    patches.mesh.position.set(key.position.x * away, 0.15, key.position.z * away);
    patches.mesh.count = 0;
    const seen = new Set<number>();
    for (const t of f.tokens) {
      seen.add(t.seat);
      want(t);
      const tr = travelers.get(t.seat);
      if (!tr) continue;
      const ride = f.ride && f.ride.seat === t.seat ? f.ride : null;
      let gx = ride ? ride.x : t.x;
      let gz = ride ? ride.y : t.y;
      const landed = ride?.landed;
      let arrived = landed !== undefined && landed !== tr.landedRide;
      if (arrived) tr.landedRide = landed;
      tr.walk = ride?.walk ?? null;
      // RoundBoard may run before or after this frame. Take the last step exactly once
      // in either order, but never land a walk that the board cancelled part-way.
      const line = ride ? undefined : f.walks.get(t.seat);
      const previous = tr.line;
      tr.line = undefined;
      // (until its walk begins it stands where it stood, among the others: the dice are still in the air)
      const off = !!line && now >= line.start;
      if (line && now < line.start + Math.abs(line.delta) * line.per) tr.line = line;
      if (line && off) {
        const { from, delta, start, per } = line;
        const k = (now - start) / per, steps = Math.abs(delta), dir = Math.sign(delta);
        const gone = stride(k, steps);
        const { fan, ring, left } = lineAt(line, gone);
        // (from where it stood, not from the middle of its space)
        if (tr.lead?.line !== line) {
          const a = f.angleOf(from) * Math.PI / 180;
          tr.lead = { line, x: tr.pos.x - line.mid * Math.sin(a), z: tr.pos.z + line.mid * Math.cos(a) };
        }
        const a = (f.angleOf(from + dir * gone) + fan) * Math.PI / 180;
        gx = ring * Math.sin(a) + tr.lead.x * left;
        gz = -ring * Math.cos(a) + tr.lead.z * left;
        if (tr.line) tr.walk = { k, steps, from, dir };
      }
      if (!ride && previous && previous !== tr.line)
        arrived = now >= previous.start + Math.abs(previous.delta) * previous.per;
      const guided = ride || off || arrived;
      // (where it should be: eased there, so a hand-over from the ride to the board never jumps; nor
      // the one onto the ride, from where it stood on its space to the ride's line: it steps over in
      // the ride's first moments, the dice still in the air, and is the ride's to the hair after that)
      const dx = gx - tr.pos.x;
      const dz = gz - tr.pos.z;
      const dist = Math.hypot(dx, dz);
      tr.rode = guided ? tr.rode + wall : 0;
      const onto = Math.min(1, tr.rode / RIDE_ONTO);
      const follow = dist > 400 || onto >= 1 ? 1 : guided ? 1 - Math.exp(-wall / Math.max(1e-4, 0.07 * (1 - onto))) : 1 - Math.exp(-dt / 0.06);
      if (follow === 1) tr.pos.set(gx, 0, gz);
      else tr.pos.set(tr.pos.x + dx * follow, 0, tr.pos.z + dz * follow);
      const moved = dt > 0 ? dist * follow / dt : 0;
      tr.speed += (moved - tr.speed) * (1 - Math.exp(-dt / 0.12));
      const mps = tr.speed / scale;
      let goal: number;
      const going = mps > 0.25 && dist > 0.5;
      // (a step or two to another place on its space, or onto the line of a walk while the dice are in the
      // air: it hops across as it stands, still facing the table)
      const across = going && !tr.walk && !off && dist < 60 && tr.lift < 1;
      if (going && !across) {
        goal = Math.atan2(dx, dz);
        tr.setBase("walk");
      } else if (across) {
        goal = Math.atan2(eye.x - tr.pos.x, eye.z - tr.pos.z);
        tr.setBase("walk");
      } else {
        // standing: facing the table's edge nearest the viewer (dancing Rio's samba, for the table too),
        // or, talking with another traveler on its space, that one
        const other = tr.chat && clock < tr.chat.until ? travelers.get(tr.chat.other) : undefined;
        goal = other
          ? Math.atan2(other.pos.x - tr.pos.x, other.pos.z - tr.pos.z)
          : Math.atan2(eye.x - tr.pos.x, eye.z - tr.pos.z);
        // (its speed is a slow readout: left to that, a traveler ran on the spot for 0.4 s after its last
        // step. Come to the end of its walk, it stands at once.)
        if (tr.speed < 6 || now - tr.landedAt < 500 || arrived) tr.setBase(t.dance ? "samba" : "idle");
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
      // (paying: it turns to whoever it pays till its last coin has left)
      if (tr.pays && clock < tr.pays.until && tr.speed < 6) goal = Math.atan2(tr.pays.x - tr.pos.x, tr.pays.z - tr.pos.z);
      if (going && !across) {
        // (on its way: its heading keeps to its path)
        const by = angDiff(tr.heading, goal) * (1 - Math.exp(-dt / 0.08));
        tr.heading += by;
        tr.spin = dt > 0 ? by / dt : 0;
      } else {
        // (standing: it turns as a person does, off slowly and slowing into it; half a turn, as when it
        // comes to its space with its back to the table, takes half a second, where it used to spin
        // round in a tenth. Not yet: while it is still coming to a stop (the last frame of its walk, a
        // pause on a card's space in the middle of a move), and while it plants its weight on landing
        // (gait.ts PLANT_MS: the stamp comes down in that time). It only lets go of the turn it was in.)
        const settled = tr.baseNow === "idle" || tr.baseNow === "samba";
        const planting = !settled || arrived || now - tr.landedAt < PLANT_MS;
        const round = turn(planting ? 0 : angDiff(tr.heading, goal), tr.spin, dt);
        tr.heading += round.by;
        tr.spin = round.spin;
      }
      // reactions: a new mood plays its gesture; a turn that comes waves
      if (t.mood !== tr.mood) {
        tr.mood = t.mood;
        const g = GESTURE[t.mood];
        if (g) tr.owed = g;
      }
      // (its team taps a reaction on a phone: it says so with its whole body)
      if (t.said && t.said.id !== tr.said) {
        tr.said = t.said.id;
        tr.owed = GESTURE[t.said.r] ?? tr.owed;
      }
      if (t.now && !tr.now && !GESTURE[t.mood]) tr.owed = tr.owed ?? "wave";
      tr.now = t.now;
      if (tr.owed && tr.baseNow === "idle" && tr.speed < 4) {
        tr.gesture(tr.owed);
        tr.owed = null;
        tr.fidget = now + 6000 + Math.random() * 8000;
      } else if (now > tr.fidget) {
        // (standing about: now and then a look round, or what it alone does (a picture taken, a nap, the
        // world spun round); with another traveler standing about on
        // its space, more often a word with it: they turn to each other, one says something, a hand to
        // the chin or a nod, the other nods or shakes its head, and both turn back to the table)
        if (tr.baseNow === "idle" && tr.speed < 1 && !tr.acting && !tr.chat) {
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
          } else tr.gesture(Math.random() < 0.6 ? "own" : "look");
        }
        tr.fidget = now + 8000 + Math.random() * 10000;
      }
      const gm = tr.glow.material as MeshBasicMaterial;
      const glowGoal = t.now ? 0.55 + 0.2 * Math.sin(now / 380) : 0;
      gm.opacity += (glowGoal - gm.opacity) * (1 - Math.exp(-dt / 0.2));
      tr.glow.visible = gm.opacity > 0.01;
      // (smaller as others come to stand with it, bigger as they go, in step with its stepping over; and as big
      // as one alone on its way)
      const size = ride || tr.walk ? 1 : t.k;
      tr.size = tr.size ? tr.size + (size - tr.size) * (1 - Math.exp(-dt / 0.1)) : size;
      tr.sized = Math.abs(size - tr.size) < 0.004;
      const s = scale * tr.size;
      tr.root.position.copy(tr.pos);
      // (sent straight over the middle, it flies up as its 2D token does; a step's little hop it runs instead)
      const lift = t.hop > 30 ? t.hop : 0;
      tr.lift += (lift - tr.lift) * (1 - Math.exp(-dt / 0.05));
      tr.root.position.y = tr.lift;
      tr.root.scale.setScalar(s);
      if (arrived) {
        tr.arrivals++;
        tr.landedAt = now;
        sparks.dust(tr.pos.x, tr.pos.z, s, paper);
      }
      tr.weight(mps / RUN_MPS, (mps - moved / scale) / 1.5, wall, now);
      patches.place(tr, s);
      tr.root.visible = true;
      tr.root.updateMatrixWorld(true);
      // (how high over it the viewer is: it looks up at them)
      const above = Math.atan2(eye.y - tr.root.position.y - 1.1 * s, Math.hypot(eye.x - tr.pos.x, eye.z - tr.pos.z));
      tr.toy.update(dt, { base: tr.baseNow, walk: tr.walk, drift: mps, air: clamp(tr.lift / 60, 0, 1), scared: t.mood === "shock" || t.mood === "sad", mood: tr.mood, above });
      if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) tr.watchFold();
    }
    town.update(f.buildings, now, dt);
    potBusy = pot.update(f.pot ?? null, camYaw, dt, !!still?.matches);
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug) (window as unknown as { __w3dPot: unknown }).__w3dPot = pot.debug();
    // (money changing hands: each payment the page plays crosses the board as coins at the same moment,
    // from the payer's chest to the receiver's; the bank is the treasure chest in the middle)
    for (const pay of f.pays ?? []) {
      if (paid.has(pay.id) || now < pay.at) continue;
      paid.add(pay.id);
      // (one the layer came too late for isn't played after the fact)
      if (now - pay.at > 1500) continue;
      const end =
        (seat: number): End =>
        (out) => {
          const tr = seat >= 0 ? travelers.get(seat) : undefined;
          if (seat === POT && f.pot) return pot.top(out);
          return tr ? out.set(tr.root.position.x, tr.root.position.y + 0.95 * tr.root.scale.x, tr.root.position.z) : isles ? isles.bank(out) : out.set(0, 12, 0);
        };
      const payer = pay.from >= 0 ? travelers.get(pay.from) : undefined;
      const payee = pay.to >= 0 ? travelers.get(pay.to) : undefined;
      // (the arc's top: half a traveler over the higher end's head)
      const tall = (payer ?? payee)?.root.scale.x ?? UNITS_PER_M;
      const n = coins.pay(end(pay.from), end(pay.to), coinsFor(pay.amount), 1.3 * tall, pay.id, (last, at) => {
        if (!last) return;
        if (pay.to === BANK) isles?.paid();
        // (the last one in: a glint where it lands, and whoever was paid is glad of it)
        sparks.pin(at.x, at.z, gold, "coin");
        if (payee && !payee.owed) payee.owed = "cheer";
      });
      if (!n) continue;
      if (pay.from === BANK) isles?.paid();
      lastPay = { from: pay.from, to: pay.to, n };
      if (payer && payee) payer.pays = { x: payee.pos.x, z: payee.pos.z, until: clock + ((n - 1) * GAP_S + 0.35) * 1000 };
    }
    if (paid.size > 64) for (const id of paid) if (!f.pays?.some((p) => p.id === id)) paid.delete(id);
    coins.update(dt);
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug)
      (window as unknown as { __w3dCoins: unknown }).__w3dCoins = { flying: coins.flying, landed: coins.landed, sent: coins.sent, last: lastPay };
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
        // (the islands' file too, so they're there from the first; not for long)
        if (isles && !isles.ready && !isles.failed && clock - staged < WARM.isles) return;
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
    if (shadowDue(boardCalm, shadowAge)) {
      renderer.shadowMap.needsUpdate = true;
      shadowAge = 0;
    } else shadowAge++;
    renderer.render(scene, camera);
    if (falls && rain) {
      // (over the board whatever its depth, in a light of its own)
      rain.scene.environment = scene.environment;
      rain.scene.environmentIntensity = MATTER.room;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(rain.scene, rain.cam);
      renderer.autoClear = true;
      o.onRain?.();
    }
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
    if ((window as unknown as { __w3dDebug?: boolean }).__w3dDebug && isles)
      (window as unknown as { __w3dIsles: unknown }).__w3dIsles = isles.debug();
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
        // (what it's acting out and how far into it, and its face)
        g: tr.toy.acting ? `${tr.toy.acting}@${tr.toy.actingFor.toFixed(2)}` : null,
        face: tr.toy.looks,
        mood: tr.mood,
        speed: +tr.speed.toFixed(1),
        walk: tr.walk,
        arrivals: tr.arrivals,
        head: +tr.heading.toFixed(2),
        // (where it stands on the board, the table unturned)
        pos: [+tr.pos.x.toFixed(2), +tr.pos.z.toFixed(2)],
        size: +tr.size.toFixed(3),
        at: [
          Math.round(tr.root.position.x),
          Math.round(tr.root.position.y),
          Math.round(tr.root.position.z),
        ],
        fold: +tr.fold.toFixed(1),
        chat: tr.chat ? tr.chat.other : null,
        made: tr.made,
        top: (() => {
          const a = tr.toy.joint("head").getWorldPosition(new Vector3()).sub(tr.root.position);
          const b = tr.toy.joint("hips").getWorldPosition(new Vector3()).sub(tr.root.position);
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
      o.onReady(!!ink, inkWhy);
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
