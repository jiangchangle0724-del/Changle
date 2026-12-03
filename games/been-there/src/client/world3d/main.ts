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
} from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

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
  /** How big the tokens are drawn (art/RoundBoard.tsx TOKEN_SCALE). */
  scale: number;
  /** The fog the board wears on a ride (a CSS mask), worn by the canvas too. */
  mask: string;
}
export interface WorldOptions {
  canvas: HTMLCanvasElement;
  /** Where the models are (ending in /). */
  assets: string;
  read(): FrameIn | null;
  onReady(): void;
  onFail(why: string): void;
  /** Lighter: a smaller shadow map and drawing pixels. */
  light?: boolean;
  /** The board's own colours (art/art.css): its edge, the edge's lit top, the shade it casts. */
  colors: { edge: string; edgeHi: string; shade: string };
}
export interface WorldApi {
  dispose(): void;
}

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
const RUN_MPS = 3.4;

const TMP_Q1 = new Quaternion();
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
  const fa = 6 * L;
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
      const add = AnimationUtils.makeClipAdditive(
        fit(src),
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
    return { dispose() {} };
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();

  const camera = new PerspectiveCamera();
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;
  // the room's light: a warm lamp up behind the viewer's left, a cool sky, a rim from across the table
  const hemi = new HemisphereLight("#dfe7ff", "#2b2342", 1.05);
  const key = new DirectionalLight("#fff0dc", 2.3);
  key.castShadow = true;
  const sh = o.light ? 1024 : 2048;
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

  // The board as a thing on the table: its round edge going down to the table (the face is the page's,
  // under the canvas: a disc that only fills the depth stands for it, so nothing under the board shows
  // through it), a fine lit line along the top of the edge, and its soft shadow on the table round it.
  const R = 498.6;
  const T = 15;
  const face = new Mesh(
    new CircleGeometry(R, 160),
    new MeshBasicMaterial({ colorWrite: false }),
  );
  face.rotation.x = -Math.PI / 2;
  face.renderOrder = -10;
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
  scene.add(face, edge, lip, contact);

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
  let raf = 0;
  let last = 0;
  let disposed = false;
  let ready = false;
  let shownW = 0;
  let shownH = 0;
  let maskShown = "";
  const dpr = Math.min(window.devicePixelRatio || 1, o.light ? 1.5 : 2);
  // (when nothing but breathing moves, 30 frames a second is plenty, and kinder to a phone's battery)
  let calm = 0;
  let camWas = "";
  let skip = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const f = o.read();
    if (f) {
      const camNow = `${f.cam.rot.toFixed(2)},${f.cam.z.toFixed(3)},${f.cam.tx.toFixed(1)},${f.cam.ty.toFixed(1)},${f.cam.tilt.toFixed(2)},${f.cam.mz ?? 1},${f.cam.mx ?? 0},${f.cam.my ?? 0},${f.m.toFixed(3)},${f.ox.toFixed(1)},${f.oy.toFixed(1)}`;
      const busy =
        camNow !== camWas ||
        !!f.ride ||
        [...travelers.values()].some(
          (t) =>
            t.baseNow !== "idle" ||
            t.speed > 1 ||
            t.playing?.isRunning() ||
            t.lift > 0.5 ||
            t.gone > 0,
        );
      camWas = camNow;
      calm = busy ? 0 : calm + 1;
      skip = calm > 30 && !skip;
      if (skip) return;
    }
    const dt = last ? Math.min(0.06, (now - last) / 1000) : 0;
    last = now;
    if (!f || f.cam.tilt < 0.05 || f.w < 2 || f.h < 2) {
      o.canvas.style.visibility = "hidden";
      return;
    }
    if (f.w !== shownW || f.h !== shownH) {
      shownW = f.w;
      shownH = f.h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(f.w, f.h, false);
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
    // the lights stay where they are in the room as the table turns under them
    const yaw = Math.atan2(eye.x, eye.z);
    const at = (az: number, el: number, d: number, out: Vector3) =>
      out.set(
        Math.sin(yaw + az) * Math.cos(el) * d,
        Math.sin(el) * d,
        Math.cos(yaw + az) * Math.cos(el) * d,
      );
    at(0.75, 0.95, 1400, key.position);
    at(Math.PI - 0.4, 0.5, 1400, rim.position);
    const scale = (UNITS_PER_M * f.scale) / 0.88;

    const seen = new Set<number>();
    for (const t of f.tokens) {
      seen.add(t.seat);
      want(t);
      const tr = travelers.get(t.seat);
      if (!tr) continue;
      const ride = f.ride && f.ride.seat === t.seat ? f.ride : null;
      const gx = ride ? ride.x : t.x;
      const gz = ride ? ride.y : t.y;
      // (where it should be: eased there, so a hand-over from the ride to the board never jumps)
      const dx = gx - tr.pos.x;
      const dz = gz - tr.pos.z;
      const dist = Math.hypot(dx, dz);
      const prev = tr.pos.clone();
      const follow = ride ? 1 : 1 - Math.exp(-dt / 0.06);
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
        // standing: facing the table's edge nearest the viewer (dancing Rio's samba, for the table too)
        goal = Math.atan2(eye.x - tr.pos.x, eye.z - tr.pos.z);
        if (tr.speed < 6) tr.setBase(t.dance ? "samba" : "idle", 1);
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
    }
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
    renderer.render(scene, camera);
    o.canvas.style.visibility = "";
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
        at: [
          Math.round(tr.root.position.x),
          Math.round(tr.root.position.y),
          Math.round(tr.root.position.z),
        ],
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
      f.tokens.length &&
      f.tokens.every((t) => travelers.has(t.seat))
    ) {
      ready = true;
      o.onReady();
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
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}

(
  window as unknown as { BeenThereWorld: { mountWorld: typeof mountWorld } }
).BeenThereWorld = { mountWorld };
