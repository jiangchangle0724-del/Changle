/**
 * The toy on its stand, alive: it breathes, blinks, looks at your finger, spins when you flick it and
 * gets dizzy if you overdo it. three.js, loaded only by the pages that show it (ToyStage.tsx).
 */
import {
  AdditiveBlending,
  Bone,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type MeshPhysicalMaterial,
  type Texture,
} from "three";
import { TOY_SKINS, type Toy } from "../../shared/toy";
import { colorOf, HOLDS, surface, type Kind } from "./colors";
import { drawFace, type Mood } from "./face";
import { here, load, type Item, type Part, type Slot } from "./load";
import { flowing, headUniforms, makeStand, painted, studio, swinging, vinyl } from "./look";
import { MOVE, newOut, runMove, type FxKind, type MoveId, type Out, type PropId } from "./moves";
import { PARTS } from "./parts";
import { Mini, stock, type Shelf } from "./thumbs";
import { DIRECT, P, REST, SIZE, Springs, type Pose } from "./pose";
import { makeRig } from "./rig";
import { SEAT, SEAT_MOODS } from "../../shared/seat";
import { CAUGHT } from "./seat";

export type View = "full" | "head" | "body" | "feet";
export type Touch = "head" | "body" | "feet" | "dizzy";

/** where the camera looks, and how much of the toy (in its own units) has to fit */
const VIEWS: Record<View, { y: number; tall: number; wide: number; pitch: number }> = {
  full: { y: 1.05, tall: 2.72, wide: 1.95, pitch: 6 },
  head: { y: 1.46, tall: 1.78, wide: 1.7, pitch: 5 },
  body: { y: 0.66, tall: 1.5, wide: 1.5, pitch: 6 },
  feet: { y: 0.5, tall: 1.3, wide: 1.4, pitch: 9 },
};
/** a seat's picture: this much of the toy's own units from top to bottom, looked at from a little above, as a table is */
const SEATED = { y: 1.5, tall: 2.72, pitch: 11 };
const FX_MAX = 16;
const TAU = Math.PI * 2;

type Dressed = { kind: Kind; key: string; group: Group; meshes: { mesh: Mesh; slot: Slot }[] };
type Mote = { kind: FxKind; on: boolean; life: number; for: number; at: Vector3; v: Vector3; spin: Vector3; turn: Vector3; size: number; color: Color };

export type StageOptions = {
  canvas: HTMLCanvasElement;
  toy: Toy;
  /** the ring of light under it, and the glow behind */
  color: string;
  /** someone who asked their phone for less motion: it stands still, and changes without a show */
  still?: boolean;
  view?: View;
  /** small versions of the parts first (the maker has them all at hand) */
  quick?: boolean;
  /** how much of the canvas's top (px) is only room to jump in: what's framed is what's under it */
  head?: number;
  /** no stand under it: the toy alone (a sticker) */
  bare?: boolean;
  /** no graphics chip: fewer pixels, fewer frames */
  slow?: boolean;
  onTouch?: (what: Touch) => void;
};

export class ToyStage {
  readonly r: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly cam = new PerspectiveCamera(24, 1, 0.1, 40);
  private readonly env: Texture;
  private mini: Mini | null = null;
  private readonly table = new Group();
  private readonly stand = makeStand();
  private readonly rig = makeRig();
  private readonly skeleton: Skeleton;
  private readonly headG = new Group();
  private readonly topG = new Group();
  private readonly propG = new Group();
  private readonly frontG = new Group();
  private readonly heads = headUniforms();
  private readonly cape = { value: new Vector3() };
  private readonly faceG: CanvasRenderingContext2D;
  private readonly faceT: CanvasTexture;
  private readonly faceU: { value: Texture };
  private faceKey = "";
  private readonly key = new DirectionalLight("#fff1e2", 2.9);
  private readonly worn = new Map<Kind, Dressed>();
  private readonly asked = new Map<Kind, number>();
  private base: Dressed["meshes"] = [];
  private headShade: Uint8Array | null = null;
  private toy: Toy;
  private readonly springs = new Springs();
  private readonly want: Pose = new Float32Array(SIZE);
  private readonly from: Pose = new Float32Array(SIZE);
  private move: MoveId = "idle";
  private moveT = 0;
  private blend = 1;
  private back: MoveId = "idle";
  private untilBack = 0;
  private mood: { for: number; mood: Mood; open?: number } | null = null;
  private yaw = 0;
  private spin = 0;
  private dragging = false;
  private idleT = 0;
  private dizzy = 0;
  private windup = 0;
  private blinkIn = 2;
  private blink = 0;
  private glance = { x: 0, y: 0, until: 0, next: 3 };
  private eye = new Vector2();
  private pointer: Vector2 | null = null;
  private held = "";
  private readonly motes: Mote[] = [];
  private readonly moteMesh = new Map<FxKind, InstancedMesh>();
  private fxIn = 0;
  private trail: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private view: View;
  private readonly at = { y: 1.05, d: 7, pitch: 6, x: 0 };
  private readonly lens = { y: 1.05, d: 7, pitch: 6 };
  private size = { w: 1, h: 1 };
  private raf = 0;
  private last = 0;
  private running = false;
  private drop = 0;
  private gone = false;
  private readonly off: (() => void)[] = [];
  /** the first look is whole */
  readonly ready: Promise<void>;
  loaded = false;

  constructor(private readonly o: StageOptions) {
    this.toy = o.toy;
    this.view = o.view ?? "full";
    this.r = new WebGLRenderer({ canvas: o.canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.r.setClearColor(0x000000, 0);
    this.r.toneMapping = NeutralToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = PCFShadowMap;
    this.env = studio(this.r);
    this.scene.environment = this.env;
    const k = this.key;
    k.position.set(-1.8, 5, 4.2);
    k.target.position.set(0, 0.9, 0);
    k.castShadow = true;
    k.shadow.mapSize.set(1536, 1536);
    Object.assign(k.shadow.camera, { left: -1.7, right: 1.7, top: 2.1, bottom: -1.7, near: 1, far: 12 });
    k.shadow.radius = 6;
    k.shadow.intensity = 0.62;
    k.shadow.bias = -0.0006;
    k.shadow.normalBias = 0.012;
    const pink = new DirectionalLight("#ff5fa2", 1.5);
    pink.position.set(-4, 2, -3);
    const cyan = new DirectionalLight("#31b9ff", 1.5);
    cyan.position.set(4, 2.2, -3);
    this.scene.add(k, k.target, pink, cyan, this.table);
    this.table.add(this.stand.group, this.rig.root, this.frontG);
    this.stand.light(o.color);
    this.stand.group.visible = !o.bare;
    this.table.updateMatrixWorld(true);
    this.skeleton = new Skeleton(this.rig.bones);
    // what's on the head keeps the toy's own measures: the neck joint is taken off again
    this.headG.position.y = -0.9;
    this.rig.neck.add(this.headG);
    this.headG.add(this.topG);
    this.rig.handR.add(this.propG);
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    this.faceG = c.getContext("2d")!;
    this.faceT = new CanvasTexture(c);
    this.faceT.colorSpace = SRGBColorSpace;
    this.faceT.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    this.faceU = { value: this.faceT };
    this.springs.set(REST);
    this.resize();
    Object.assign(this.lens, this.at);
    this.listen();
    this.ready = this.dress(o.toy, true);
  }

  // ---- what it wears ----

  private file(kind: Kind, toy: Toy): string | null {
    if (kind === "wear") return PARTS.wear[toy.wear];
    if (kind === "tops") return toy.top === "none" ? null : PARTS.tops[toy.top];
    if (kind === "specs") return toy.specs === "none" ? null : PARTS.specs[toy.specs];
    if (kind === "beards") return toy.beard === "none" ? null : PARTS.beards[toy.beard];
    if (toy.hair === "none") return null;
    // a hat that holds the hair down needs what's tied up high tied low
    const low = `${toy.hair}-low` as keyof typeof PARTS.hair;
    return low in PARTS.hair && HOLDS.has(toy.top) ? PARTS.hair[low] : PARTS.hair[toy.hair];
  }

  /** Change into this. What's the same stays; what's new arrives with a little pop. */
  async dress(toy: Toy, first = false): Promise<void> {
    this.toy = toy;
    const kinds: Kind[] = ["wear", "hair", "tops", "specs", "beards"];
    const jobs = kinds.map(async (kind) => {
      const n = (this.asked.get(kind) ?? 0) + 1;
      this.asked.set(kind, n);
      const file = this.file(kind, toy);
      const id = kind === "wear" ? toy.wear : kind === "hair" ? toy.hair : kind === "tops" ? toy.top : kind === "specs" ? toy.specs : toy.beard;
      if (this.worn.get(kind)?.key === (file ?? "")) return;
      if (!file) return this.put(kind, "", null, first);
      let item = here(file)?.[0];
      if (!item && this.o.quick) {
        // the small one is here already: wear it now, and the full one when it lands
        const lo = here(PARTS[`${kind}Lo`])?.find((x) => x.id === id);
        if (lo) this.put(kind, `${file}?lo`, lo, first);
      }
      const wasLo = this.worn.get(kind)?.key === `${file}?lo`;
      item ??= (await load(file))[0];
      if (this.gone || this.asked.get(kind) !== n) return;
      this.put(kind, file, item, first || wasLo);
    });
    if (first) jobs.push(this.body());
    this.paint();
    await Promise.all(jobs);
    if (this.gone) return;
    this.paint();
    this.aim();
    if (first) {
      Object.assign(this.lens, this.at);
      await this.r.compileAsync(this.scene, this.cam).catch(() => {});
      if (this.gone) return;
      if (!this.o.still) this.drop = 1;
      this.loaded = true;
      this.start();
    }
  }

  private async body() {
    const [base] = await load(PARTS.base);
    if (this.gone) return;
    for (const p of base.parts) {
      const m = vinyl("skin", TOY_SKINS[this.toy.skin]);
      if (p.slot === "head") {
        // (its own copy: the shadow on it changes with the hair)
        const g = p.geo.clone();
        const mesh = new Mesh(g, painted(m, this.faceU));
        mesh.castShadow = mesh.receiveShadow = true;
        this.headG.add(mesh);
        this.base.push({ mesh, slot: "head" });
        this.headShade = (p.geo.getAttribute("color").array as Uint8Array).slice();
        this.shade();
      } else this.base.push({ mesh: this.skinned(p, m, this.table), slot: p.slot });
    }
  }

  private skinned(p: Part, m: MeshPhysicalMaterial, into: Object3D): Mesh {
    const mesh = new SkinnedMesh(p.geo, m);
    mesh.bind(this.skeleton, new Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  }

  private put(kind: Kind, key: string, item: Item | null, quiet: boolean) {
    const old = this.worn.get(kind);
    if (old) {
      old.group.removeFromParent();
      for (const { mesh } of old.meshes) (mesh.material as MeshPhysicalMaterial).dispose();
    }
    const group = new Group();
    const meshes: Dressed["meshes"] = [];
    this.worn.set(kind, { kind, key, group, meshes });
    if (kind === "hair") {
      this.hairShade = item?.shade ?? null;
      this.shade();
    }
    if (kind === "tops") {
      const a = ((item?.clip?.deg ?? 0) * Math.PI) / 180;
      this.heads.uClip.value.set(item?.clip?.y ?? 99, Math.cos(a), Math.sin(a));
    }
    if (item) {
      for (const p of item.parts) {
        const m = vinyl(surface(p.slot), "#ffffff");
        if (kind === "wear") {
          if (p.cape) flowing(m, this.cape);
          meshes.push({ mesh: this.skinned(p, m, group), slot: p.slot });
        } else {
          if (kind === "hair" || kind === "tops") swinging(m, this.heads, kind === "hair");
          const mesh = new Mesh(p.geo, m);
          mesh.castShadow = p.slot !== "lens" && p.slot !== "glow";
          mesh.receiveShadow = p.slot !== "lens";
          group.add(mesh);
          meshes.push({ mesh, slot: p.slot });
        }
      }
      (kind === "wear" ? this.table : kind === "tops" ? this.topG : this.headG).add(group);
      group.userData.item = item;
    }
    this.seat();
    if (!quiet && !this.o.still) {
      group.userData.pop = 0;
      if (kind === "wear") this.springs.kick(P.chP, 60);
      else this.springs.kick(P.hdP, 90);
      this.squash = 1;
    }
  }
  private squash = 0;

  /** a hat sits as high as the hair under it stands */
  private seat() {
    const top = this.worn.get("tops")?.group.userData.item as Item | undefined;
    const hair = this.worn.get("hair")?.group.userData.item as Item | undefined;
    this.topG.position.y = top?.sit ? Math.max(0, (hair?.top ?? 1.94) - 1.985) * top.sit : 0;
    this.topG.userData.item = top;
  }

  /** the shadow the hair leaves on the head (a bald head's own, until the full hair is here) */
  private shade() {
    const head = this.base.find((b) => b.slot === "head");
    if (!head || !this.headShade) return;
    const a = head.mesh.geometry.getAttribute("color");
    const arr = a.array as Uint8Array;
    const by = this.hairShade;
    if (by && by.length * 4 === arr.length) for (let i = 0; i < by.length; i++) arr[i * 4] = arr[i * 4 + 1] = arr[i * 4 + 2] = by[i];
    else arr.set(this.headShade);
    a.needsUpdate = true;
  }
  private hairShade: Uint8Array | null = null;

  private paint() {
    const t = this.toy;
    for (const { mesh, slot } of this.base) (mesh.material as MeshPhysicalMaterial).color.set(colorOf(t, "wear", slot));
    for (const d of this.worn.values())
      for (const { mesh, slot } of d.meshes) {
        const m = mesh.material as MeshPhysicalMaterial;
        m.color.set(colorOf(t, d.kind, slot));
        // a buzz cut and curls aren't as shiny as long hair
        if (slot === "hair") m.clearcoat = t.hair === "crop" || t.hair === "mohawk" ? 0.12 : 0.5;
      }
    this.faceKey = "";
  }

  // ---- what it does ----

  /** Do this, over and over, or once and then go back. */
  play(id: MoveId, once = false) {
    if (once) {
      this.back = this.untilBack > 0 ? this.back : this.move;
      this.untilBack = MOVE[id].loop;
    } else this.untilBack = 0;
    this.turnTo(id);
  }
  get playing(): MoveId {
    return this.move;
  }
  private turnTo(id: MoveId) {
    // from wherever it is now (a turn and a half is still facing you)
    this.from.set(this.springs.at);
    this.from[P.yaw] = wrap(this.from[P.yaw]);
    this.from[P.pitch] = wrap(this.from[P.pitch]);
    this.move = id;
    this.moveT = 0;
    this.blend = 0;
    this.fxIn = 0.12;
    void this.hold(id);
  }

  private readonly props = new Map<PropId, Group>();
  private async hold(id: MoveId, quiet = false) {
    const p = MOVE[id].prop;
    const key = p?.id ?? "";
    if (key === this.held) return;
    this.held = key;
    for (const g of this.props.values()) g.visible = false;
    if (!p) return;
    const g = await this.prop(p.id, p.at);
    if (!g || this.held !== key || this.gone) return;
    g.visible = true;
    g.userData.pop = quiet || this.o.still ? undefined : 0;
    g.scale.setScalar(g.userData.pop === 0 ? 0.01 : 1);
  }
  private async prop(id: PropId, at: "R" | "front"): Promise<Group | null> {
    const had = this.props.get(id);
    if (had) return had;
    const item = (await load(PARTS.props)).find((x) => x.id === id);
    if (!item || this.gone) return null;
    const again = this.props.get(id);
    if (again) return again;
    const g = new Group();
    for (const part of item.parts) {
      const mesh = new Mesh(part.geo, vinyl(surface(part.slot), part.slot === "main" ? PROP_COLOR[id] : part.slot === "trim" ? this.o.color : colorOf(this.toy, "props", part.slot)));
      mesh.castShadow = part.slot !== "glass" && part.slot !== "tea";
      mesh.receiveShadow = true;
      if (part.slot === "tea" || part.slot === "glass") mesh.renderOrder = 2;
      g.add(mesh);
    }
    g.visible = false;
    (at === "front" ? this.frontG : this.propG).add(g);
    this.props.set(id, g);
    return g;
  }

  /** once round, quickly: what comes out the other side may be somebody else */
  whirl() {
    if (this.o.still) return;
    this.round = { t: 0, from: this.yaw };
    this.spin = 0;
    this.idleT = 0;
  }
  private round: { t: number; from: number } | null = null;

  /** a face it makes for a moment */
  feel(mood: Mood, seconds: number, open?: number) {
    this.mood = { mood, for: seconds, open };
  }

  setView(v: View) {
    this.view = v;
    this.aim();
  }
  /** no entrance: it's standing there already */
  settle() {
    this.drop = 0;
  }
  /** Somebody else stands here now, just as they are: no pop, no fall. */
  async become(toy: Toy) {
    await this.dress(toy);
    for (const d of this.worn.values()) d.group.userData.pop = undefined;
    this.squash = 0;
    this.springs.set(REST);
    this.yaw = this.spin = 0;
    this.mood = null;
    for (const m of this.motes) m.on = false;
  }
  setColor(hex: string) {
    this.o.color = hex;
    this.stand.light(hex);
  }

  /** Somebody touched it here. */
  poke(what: Touch) {
    this.squash = 1.25;
    if (what === "head") {
      this.springs.kick(P.hdP, 160);
      this.feel({ eye: "smile", mouth: "grin", blush: 0.9 }, 1.5);
      this.burst("heart", 5, "top", ["#ff3d6e", "#ff5fa2", "#ff8fb8"]);
    } else if (what === "body") {
      this.springs.kick(P.chP, 150);
      this.springs.kick(P.Lu, 260);
      this.springs.kick(P.Ru, 260);
      this.feel({ eye: "squeeze", mouth: "open" }, 1.2, 0.8);
    } else if (what === "feet") {
      this.hopT = 0.0001;
      this.feel({ eye: "wide", mouth: "o" }, 0.7);
    }
  }
  private hopT = 0;

  // ---- fingers ----

  private listen() {
    const c = this.o.canvas;
    let id = -1;
    let x0 = 0, y0 = 0, x = 0, t0 = 0, moved = false, vx = 0, tLast = 0;
    const spot = (e: PointerEvent) => {
      const b = c.getBoundingClientRect();
      return new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    };
    const down = (e: PointerEvent) => {
      if (id !== -1) return;
      id = e.pointerId;
      x0 = x = e.clientX;
      y0 = e.clientY;
      t0 = tLast = performance.now();
      moved = false;
      vx = 0;
      this.pointer = spot(e);
      this.dragging = false;
    };
    const go = (e: PointerEvent) => {
      if (id === -1) {
        if (e.pointerType === "mouse") this.pointer = spot(e);
        return;
      }
      if (e.pointerId !== id) return;
      this.pointer = spot(e);
      const dx = e.clientX - x;
      if (!moved && Math.abs(e.clientX - x0) > 7 && Math.abs(e.clientX - x0) > Math.abs(e.clientY - y0)) {
        moved = true;
        this.dragging = true;
        c.setPointerCapture?.(id);
      }
      if (moved) {
        const now = performance.now();
        const k = 5.6 / Math.max(240, c.clientWidth);
        this.yaw += dx * k;
        const v = (dx * k) / Math.max(0.008, (now - tLast) / 1000);
        vx = vx * 0.6 + v * 0.4;
        this.spin = 0;
        this.idleT = 0;
        tLast = now;
      }
      x = e.clientX;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (moved) {
        this.spin = performance.now() - tLast > 90 ? 0 : MathUtils.clamp(vx, -26, 26);
        this.dragging = false;
      } else if (e.type === "pointerup" && performance.now() - t0 < 450 && Math.hypot(e.clientX - x0, e.clientY - y0) < 12) {
        const what = this.hit(spot(e));
        if (what) {
          if (!this.o.still) this.poke(what);
          else this.feel({ eye: "smile", mouth: "grin", blush: 0.9 }, 1.5);
          this.o.onTouch?.(what);
        }
      }
      if (e.pointerType !== "mouse") this.pointer = null;
    };
    const leave = () => {
      if (id === -1) this.pointer = null;
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", go);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("pointerleave", leave);
    this.off.push(() => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", go);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
      c.removeEventListener("pointerleave", leave);
    });
  }

  /** which part of it is under a finger */
  private hit(at: Vector2): Touch | null {
    const see = (y: number, r: number) => {
      const v = new Vector3(0, y, 0).applyMatrix4(this.rig.root.matrixWorld).project(this.cam);
      const e = new Vector3(0, y + r, 0).applyMatrix4(this.rig.root.matrixWorld).project(this.cam);
      const ry = Math.abs(e.y - v.y);
      return Math.hypot((at.x - v.x) * (this.size.w / this.size.h), at.y - v.y) < ry * 1.08;
    };
    if (see(1.45, 0.66)) return "head";
    if (see(0.6, 0.38)) return "body";
    if (see(0.16, 0.26)) return "feet";
    return null;
  }

  // ---- the clock ----

  resize() {
    const c = this.o.canvas;
    const w = Math.max(1, c.clientWidth);
    const h = Math.max(1, c.clientHeight);
    if (w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.r.setPixelRatio(this.o.slow ? 0.8 : Math.min(2, window.devicePixelRatio || 1));
    this.r.setSize(w, h, false);
    this.frame();
    this.aim();
    if (!this.running) this.draw();
  }
  /** the canvas as it is on the page: the picture, and the room above it */
  private frame() {
    const { w, h } = this.size;
    const head = Math.min(this.o.head ?? 0, h / 2);
    this.cam.aspect = w / (h - head);
    if (head) this.cam.setViewOffset(w, h - head, 0, -head, w, h);
    else this.cam.clearViewOffset();
  }

  /** where the camera should be for this view and this shape of canvas */
  private aim() {
    const v = VIEWS[this.view];
    const half = Math.tan((this.cam.fov / 2) * (Math.PI / 180));
    const hat = this.view === "full" ? Math.max(0, (this.topOf() - 2.12) * 0.5) : this.view === "head" ? Math.max(0, (this.topOf() - 2.12) * 0.42) : 0;
    // (a wide brim or two tails need more room at the sides)
    const wide = WIDE.has(this.toy.top) || (!HOLDS.has(this.toy.top) && WIDE.has(this.toy.hair)) ? 0.42 : 0;
    this.at.d = Math.max((v.tall / 2 + hat) / half, (v.wide + (this.view === "feet" ? 0 : wide)) / 2 / (half * this.cam.aspect)) + 0.5;
    this.at.y = v.y + hat;
    this.at.pitch = v.pitch;
  }
  private topOf() {
    const top = this.toy.top;
    const hair = (this.worn.get("hair")?.group.userData.item as Item | undefined)?.top ?? 1.94;
    return Math.max(hair, top === "bunny" ? 2.75 : top === "party" ? 2.62 : top === "santa" || top === "chefhat" ? 2.55 : top === "tophat" ? 2.42 : top === "duck" || top === "crown" || top === "halo" || top === "sprout" ? 2.4 : 2.0);
  }

  start() {
    if (this.running || this.gone) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      if (this.o.slow && now - this.last < 60) return;
      const dt = Math.min(0.08, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(tick);
  }
  /** nobody's looking */
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** everything a moment further on */
  step(dt: number) {
    const still = !!this.o.still;
    this.moveT += dt;
    if (this.untilBack > 0 && (this.untilBack -= dt) <= 0) {
      this.untilBack = 0;
      this.turnTo(this.back);
    }
    const m = MOVE[this.move];
    let out: Out;
    if (still) {
      out = newOut();
      if (this.move === "idle") this.want.set(REST);
      else out = runMove(this.move, m.loop * 0.42, this.want);
      this.springs.set(this.want);
    } else {
      out = runMove(this.move, this.moveT, this.want);
      this.extras(dt, out);
      this.blend = Math.min(1, this.blend + dt / 0.28);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      if (k < 1) for (let i = 0; i < DIRECT; i++) this.want[i] = MathUtils.lerp(this.from[i], this.want[i], k);
      this.springs.step(this.want, dt, m.hz ?? 3.2, m.z ?? 0.52);
    }
    this.rig.pose(this.springs.at);
    this.turn(dt);
    this.dangle(dt);
    this.faceOf(dt, out);
    this.table.updateMatrixWorld(true);
    this.grip(out);
    this.pops(dt);
    this.fly(dt, out);
    // the camera glides
    const g = still ? 1 : 1 - Math.exp(-dt * 7);
    this.lens.y += (this.at.y - this.lens.y) * g;
    this.lens.d += (this.at.d - this.lens.d) * g;
    this.lens.pitch += (this.at.pitch - this.lens.pitch) * g;
    this.r.toneMappingExposure = 1 + out.flash * 1.6;
  }

  /** what happens to it on top of the move: the drop in, a poke, being looked at, being dizzy */
  private extras(dt: number, o: Out) {
    const w = this.want;
    if (this.drop > 0) {
      // it falls onto its stand and lands with a squash
      this.drop = Math.max(0, this.drop - dt / 1.05);
      const t = (1 - this.drop) * 1.05;
      if (t < 0.36) (w[P.y] += 2.6 * (1 - (t / 0.36) ** 2), (w[P.sq] += 0.1));
      else w[P.sq] -= 0.24 * Math.exp(-6.2 * (t - 0.36)) * Math.cos((t - 0.36) * 17);
      this.springs.kick(P.hdP, t > 0.34 && t < 0.38 ? 26 : 0);
    }
    if (this.squash > 0) {
      this.squash = Math.max(0, this.squash - dt / 0.62);
      const t = (1 - Math.min(1, this.squash)) * 0.62;
      w[P.sq] -= 0.13 * Math.exp(-6.5 * t) * Math.sin(t * 21 + 0.35);
    }
    if (this.hopT > 0) {
      this.hopT += dt / 0.62;
      const u = this.hopT;
      if (u >= 1) this.hopT = 0;
      else if (u < 0.62) (w[P.y] += 0.3 * 4 * (u / 0.62) * (1 - u / 0.62), (w[P.sq] += 0.06));
      else w[P.sq] -= 0.15 * Math.exp(-5 * (u - 0.62) * 2) * Math.cos((u - 0.62) * 20);
    }
    if (this.dizzy > 0) {
      this.dizzy = Math.max(0, this.dizzy - dt);
      const k = Math.min(1, this.dizzy) * 9;
      const t = performance.now() / 1000;
      w[P.roll] += k * 0.7 * Math.sin(t * 5.2);
      w[P.hdR] += k * 1.5 * Math.sin(t * 5.2 - 0.8);
      w[P.hdP] += k * 0.6 * Math.cos(t * 5.2);
      o.mood = { ...o.mood, eye: "spiral", mouth: "wavy", brow: "worried" };
      o.lookX = t * 2.2;
    } else if (this.pointer && (this.move === "idle" || this.move === "shy")) {
      // it watches your finger (and turns its head as far as it can)
      const a = MathUtils.clamp(this.pointer.x * 1.15, -1, 1);
      const b = MathUtils.clamp(this.pointer.y * 0.9 - (this.view === "head" ? 0 : 0.35), -1, 1);
      const face = Math.cos(this.yaw);
      w[P.hdY] += 17 * a * face;
      w[P.hdP] -= 9 * b;
      o.lookX = a * face;
      o.lookY = b;
    }
  }

  /** the turntable: flicked, it runs down; left alone, it comes round to face you */
  private turn(dt: number) {
    if (this.round && !this.dragging) {
      const w = this.round;
      w.t = Math.min(1, w.t + dt / 0.72);
      this.yaw = w.from + TAU * 2 * (1 - (1 - w.t) ** 3);
      if (w.t >= 1) this.round = null;
    } else if (this.dragging) {
      this.round = null;
      this.windup = Math.max(0, this.windup - dt * 0.4);
    } else if (Math.abs(this.spin) > 0.05) {
      this.yaw += this.spin * dt;
      this.windup = Math.min(2, this.windup + Math.max(0, Math.abs(this.spin) - 7) * dt * 0.16);
      this.spin *= Math.exp(-dt * 1.25);
      this.idleT = 0;
      if (this.windup > 0.85 && Math.abs(this.spin) < 5) {
        this.windup = 0;
        this.dizzy = 2.8;
        this.o.onTouch?.("dizzy");
      }
    } else {
      this.idleT += dt;
      this.windup = Math.max(0, this.windup - dt);
      if (this.idleT > 1.6) {
        const home = Math.round(this.yaw / TAU) * TAU;
        this.yaw += (home - this.yaw) * (1 - Math.exp(-dt * 2.6));
      }
    }
    this.table.rotation.y = this.yaw;
  }

  /** hair, ears and capes lag behind what carries them */
  private readonly sway = { p: new Vector3(), v: new Vector3(), last: new Vector3(), lastV: new Vector3(), seen: false, cp: new Vector3(), cv: new Vector3() };
  private dangle(dt: number) {
    if (this.o.still || dt <= 0) return;
    const s = this.sway;
    const now = tmpA.set(0, 0.75, 0).applyMatrix4(this.rig.neck.matrixWorld);
    if (!s.seen) (s.last.copy(now), (s.seen = true));
    const v = tmpB.copy(now).sub(s.last).divideScalar(dt);
    s.last.copy(now);
    const acc = tmpC.copy(v).sub(s.lastV).divideScalar(Math.max(dt, 0.008));
    s.lastV.copy(v);
    acc.clampLength(0, 60);
    // a spin throws it outwards: the table's own turn, as a push to the side
    const turnV = this.spin + this.springs.speed(P.hdY) * 0.012;
    for (let i = 0; i < 2; i++) {
      const h = dt / 2;
      const [p, q, mass, stiff, damp] = i ? [s.cp, s.cv, 0.05, 62, 7] : [s.p, s.v, 0.03, 150, 9];
      for (let n = 0; n < 2; n++) {
        q.x += (-stiff * p.x - damp * q.x - acc.x * mass * stiff * 0.12 - turnV * (i ? 0 : 0.9)) * h;
        q.y += (-stiff * p.y - damp * q.y - acc.y * mass * stiff * 0.1) * h;
        q.z += (-stiff * p.z - damp * q.z - acc.z * mass * stiff * 0.12) * h;
        p.addScaledVector(q, h);
      }
      p.clampLength(0, i ? 0.42 : 0.2);
    }
    // into the head's own directions
    this.rig.neck.getWorldQuaternion(quatA).invert();
    this.heads.uSway.value.copy(s.p).applyQuaternion(quatA);
    this.cape.value.copy(s.cp);
    this.cape.value.z -= 0.05 + Math.abs(this.spin) * 0.012;
  }

  private faceOf(dt: number, o: Out) {
    if (!this.o.still) {
      this.blinkIn -= dt;
      if (this.blinkIn < 0) {
        this.blink = 1;
        this.blinkIn = Math.random() < 0.18 ? 0.32 : 2 + Math.random() * 3.6;
      }
      this.blink = Math.max(0, this.blink - dt / 0.16);
      if (this.move === "idle" && !this.pointer) {
        const g = this.glance;
        g.next -= dt;
        if (g.next < 0) {
          const look = Math.random() < 0.6;
          g.x = look ? (Math.random() * 2 - 1) * 0.9 : 0;
          g.y = look ? (Math.random() * 2 - 1) * 0.5 : 0;
          g.next = look ? 0.7 + Math.random() * 1.4 : 1.6 + Math.random() * 3;
        }
        o.lookX = g.x;
        o.lookY = g.y;
      }
    }
    if (this.mood) {
      this.mood.for -= dt;
      o.mood = { ...o.mood, ...this.mood.mood };
      if (this.mood.open !== undefined) o.open = this.mood.open * (0.7 + 0.3 * Math.sin(performance.now() / 45));
      if (this.mood.for <= 0) this.mood = null;
    }
    const spun = o.mood.eye === "spiral";
    const g = 1 - Math.exp(-dt * 22);
    this.eye.x = spun ? o.lookX : this.eye.x + (o.lookX - this.eye.x) * (this.eye.x > 1.5 ? 1 : g);
    this.eye.y += (o.lookY - this.eye.y) * g;
    // shut in the middle of a blink
    const b = this.blink > 0 ? Math.sin((1 - this.blink) * Math.PI) : 0;
    const q = (v: number, n: number) => Math.round(v * n) / n;
    const s = { toy: this.toy, mood: o.mood, blink: q(b, 8), lookX: q(this.eye.x, spun ? 24 : 14), lookY: q(this.eye.y, 14), open: q(o.open, 12) };
    const t = this.toy;
    const key = [t.eye, t.iris, t.brow, t.hairColor, t.mouth, t.cheek, s.blink, s.lookX, s.lookY, s.open, s.mood.eye, s.mood.brow, s.mood.mouth, s.mood.blush, s.mood.tears].join();
    if (key === this.faceKey) return;
    this.faceKey = key;
    drawFace(this.faceG, s);
    this.faceT.needsUpdate = true;
  }

  /** what's in its hand, kept the right way up */
  private grip(o: Out, move: MoveId = this.move) {
    const p = MOVE[move].prop;
    if (!p) return;
    if (p.at === "front") {
      this.frontG.position.set(0, 0, 0.36);
      return;
    }
    this.rig.handR.getWorldQuaternion(quatA);
    this.table.getWorldQuaternion(quatB);
    const g = this.propG;
    if (p.hold === "hand") {
      // the blade stands off the forearm, up and outwards
      const a = tmpA.set(-0.16, -0.215, 0.04).normalize();
      const up = tmpB.set(-0.74, 0.58, 0.16).addScaledVector(a, 0.42).normalize();
      g.quaternion.setFromUnitVectors(UP, up);
      g.position.set(0, 0, 0.0);
      return;
    }
    const hand = this.rig.handR.getWorldPosition(tmpA);
    this.table.worldToLocal(hand);
    const head = tmpB.set(0, 1.186, 0.5).applyMatrix4(this.headG.matrixWorld);
    this.table.worldToLocal(head);
    if (p.hold === "up") {
      const side = Math.atan2(head.x - hand.x, head.z - hand.z);
      quatC.setFromAxisAngle(tmpC.set(Math.cos(side), 0, -Math.sin(side)), (o.tip * Math.PI) / 180);
      g.position.set(0, 0, 0);
    } else if (p.hold === "face") {
      const d = tmpC.set(0, 1.42, 0).applyMatrix4(this.headG.matrixWorld);
      this.table.worldToLocal(d);
      quatC.setFromRotationMatrix(matA.lookAt(d, hand, UP));
      g.position.set(0, 0, 0);
    } else quatC.setFromUnitVectors(UP, tmpC.copy(head).sub(hand).normalize());
    // from the table's directions into the hand's
    g.quaternion.copy(quatA.invert()).multiply(quatB).multiply(quatC);
  }

  private pops(dt: number) {
    const pop = (g: Object3D, base = 1, pivot = 0) => {
      const t = g.userData.pop as number | undefined;
      if (t === undefined) return;
      const n = t + dt / 0.42;
      const k = this.o.still || n >= 1 ? 1 : 1 + 0.16 * Math.exp(-5 * n) * Math.sin(n * 15);
      g.userData.pop = n >= 1 ? undefined : n;
      g.scale.setScalar(base * k);
      g.position.y = pivot * (1 - k);
    };
    for (const d of this.worn.values()) if (d.kind !== "wear") pop(d.group, 1, d.kind === "specs" ? 1.33 : d.kind === "beards" ? 1.05 : 1.62);
    for (const g of this.props.values()) {
      const t = g.userData.pop as number | undefined;
      if (t === undefined) continue;
      const n = t + dt / 0.4;
      g.userData.pop = n >= 1 ? undefined : n;
      g.scale.setScalar(this.o.still || n >= 1 ? 1 : Math.max(0.01, 1 - Math.exp(-7 * n) * Math.cos(n * 11)));
    }
    const top = this.topG.userData.item as Item | undefined;
    const t = performance.now() / 1000;
    const live = !this.o.still;
    this.topG.rotation.set(0, 0, top?.tilt ? (-top.tilt * Math.PI) / 180 : 0);
    if (top?.tilt) this.topG.position.x = -Math.sin((top.tilt * Math.PI) / 180) * 1.95 * -1 * -1;
    else this.topG.position.x = 0;
    if (top?.float && live) this.topG.children[0]?.position.setY(0.03 * Math.sin(t * 2.2));
    if (top?.wobble && live) this.topG.rotation.z += 0.05 * Math.sin(t * 2.6) + this.springs.speed(P.hdR) * 0.0007;
  }

  // ---- what floats out of it ----

  burst(kind: FxKind, n: number, from: "top" | "hands", colors: readonly string[]) {
    void this.fxReady(kind).then(() => {
      if (!this.gone) for (let i = 0; i < n; i++) this.emit(kind, from, colors, 1.5);
    });
  }

  private async fxReady(kind: FxKind) {
    if (this.moteMesh.has(kind)) return;
    const item = (await load(PARTS.props)).find((x) => x.id === kind);
    if (!item || this.gone || this.moteMesh.has(kind)) return;
    const m = vinyl("fx", "#ffffff");
    const mesh = new InstancedMesh(item.parts[0].geo, m, FX_MAX);
    mesh.frustumCulled = false;
    mesh.count = 0;
    for (let i = 0; i < FX_MAX; i++) mesh.setColorAt(i, WHITE_C);
    this.moteMesh.set(kind, mesh);
    this.scene.add(mesh);
  }

  private emit(kind: FxKind, from: string, colors: readonly string[], burst = 0) {
    if (!this.moteMesh.has(kind)) return;
    let m = this.motes.find((x) => !x.on);
    if (!m) {
      if (this.motes.length >= 40) return;
      m = { kind, on: false, life: 0, for: 1, at: new Vector3(), v: new Vector3(), spin: new Vector3(), turn: new Vector3(), size: 1, color: new Color() };
      this.motes.push(m);
    }
    const rnd = (a: number) => (Math.random() * 2 - 1) * a;
    const side = Math.random() < 0.5 ? -1 : 1;
    const at = m.at;
    const head = this.headG.matrixWorld;
    if (from === "handR") this.rig.handR.getWorldPosition(at);
    else if (from === "handL") this.rig.handL.getWorldPosition(at);
    else if (from === "hands") (side > 0 ? this.rig.handL : this.rig.handR).getWorldPosition(at);
    else if (from === "eyes") at.set(0.3 * side, 1.32, 0.5).applyMatrix4(head);
    else if (from === "mouth") at.set(0.22 * side, 1.25, 0.62).applyMatrix4(head);
    else if (from === "head") at.set(0.5, 1.8, 0.2).applyMatrix4(head);
    else at.set(rnd(0.45), 2.0, rnd(0.2)).applyMatrix4(head);
    m.kind = kind;
    m.on = true;
    m.life = 0;
    m.color.set(colors[Math.floor(Math.random() * colors.length)]);
    m.turn.set(0, rnd(0.5), rnd(0.4));
    if (kind === "drop") {
      m.for = 0.8;
      m.v.set(side * (0.9 + Math.random() * 0.7), 1 + Math.random() * 0.7, 0.35).applyQuaternion(this.table.quaternion);
      m.spin.set(0, 0, 0);
      m.size = 0.6 + Math.random() * 0.35;
    } else if (kind === "zed") {
      m.for = 2.6;
      m.v.set(0.17, 0.36, 0.02);
      m.spin.set(0, 0.3, 0.25);
      m.size = 0.85;
      m.turn.set(0, 0, -0.1);
    } else {
      const k = burst || 1;
      m.for = kind === "spark" ? 0.75 : 1.5;
      m.v.set(rnd(0.42) * k, (0.42 + Math.random() * 0.45) * k, 0.15 + rnd(0.25));
      m.spin.set(0, rnd(2.4), rnd(0.8));
      m.size = kind === "spark" ? 0.5 + Math.random() * 0.4 : 0.72 + Math.random() * 0.5;
    }
  }

  private fly(dt: number, o: Out) {
    const m = MOVE[this.move];
    if (!this.o.still) {
      const fx = m.fx;
      if (fx) {
        void this.fxReady(fx.kind);
        const t = this.moveT % m.loop;
        if (!fx.when || (t > fx.when[0] && t < fx.when[1])) {
          this.fxIn -= dt;
          if (this.fxIn <= 0) {
            this.fxIn = fx.every;
            this.emit(fx.kind, fx.from, fx.colors ?? ["#ffffff"]);
          }
        }
      }
      if (o.flash > 0.95) this.burst("spark", 1, "hands", ["#ffffff"]);
    }
    const n = new Map<FxKind, number>();
    for (const p of this.motes) {
      if (!p.on) continue;
      p.life += dt;
      const u = p.life / p.for;
      if (u >= 1) {
        p.on = false;
        continue;
      }
      p.v.y += (p.kind === "drop" ? -5.2 : p.kind === "spark" ? -0.5 : 0) * dt;
      p.at.addScaledVector(p.v, dt);
      if (p.kind !== "drop") p.v.multiplyScalar(Math.exp(-dt * (p.kind === "zed" ? 0 : 0.9)));
      p.turn.addScaledVector(p.spin, dt);
      const mesh = this.moteMesh.get(p.kind);
      const i = n.get(p.kind) ?? 0;
      if (!mesh || i >= FX_MAX) continue;
      n.set(p.kind, i + 1);
      const grow = p.kind === "zed" ? 0.5 + u * 0.7 : 1;
      const k = p.size * grow * Math.min(1, u * 7) * (1 - Math.max(0, (u - 0.72) / 0.28) ** 2);
      dummy.position.copy(p.at);
      if (p.kind === "zed") dummy.position.x += Math.sin(p.life * 2.6) * 0.05;
      dummy.quaternion.copy(this.cam.quaternion).multiply(quatA.setFromEuler(dummyE.set(p.turn.x, p.turn.y, p.turn.z)));
      dummy.scale.setScalar(Math.max(0.001, k));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, p.color);
    }
    for (const [kind, mesh] of this.moteMesh) {
      mesh.count = n.get(kind) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.swipe(o.slash && this.held === "sword" ? true : false, dt);
  }

  /** a blade's path through the air: a ribbon between where the hilt and the tip have just been */
  private readonly path: number[] = [];
  private swipe(on: boolean, dt: number) {
    if (!on && !this.path.length) return;
    const N = 16;
    if (!this.trail) {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(N * 6), 3));
      g.setAttribute("a", new BufferAttribute(new Float32Array(N * 2), 1));
      const idx: number[] = [];
      for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setIndex(idx);
      this.trail = new Mesh(
        g,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
          vertexShader: "attribute float a;varying float k;void main(){k=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: "varying float k;void main(){gl_FragColor=vec4(mix(vec3(.45,.72,1.),vec3(1.),k*k),k*.85);}",
        }),
      );
      this.trail.frustumCulled = false;
      this.table.add(this.trail);
    }
    if (on) {
      const hilt = tmpA.set(0, 0.12, 0).applyMatrix4(this.propG.matrixWorld);
      const tip = tmpB.set(0, 0.68, 0).applyMatrix4(this.propG.matrixWorld);
      this.table.worldToLocal(hilt);
      this.table.worldToLocal(tip);
      this.path.unshift(hilt.x, hilt.y, hilt.z, tip.x, tip.y, tip.z);
      if (this.path.length > N * 6) this.path.length = N * 6;
    } else this.path.length = Math.max(0, this.path.length - 6 * Math.max(1, Math.round(dt * 90)));
    const n = this.path.length / 6;
    const pos = this.trail.geometry.getAttribute("position") as BufferAttribute;
    const a = this.trail.geometry.getAttribute("a") as BufferAttribute;
    for (let i = 0; i < N; i++) {
      const j = Math.min(i, n - 1);
      for (let c = 0; c < 6; c++) (pos.array as Float32Array)[i * 6 + c] = n ? this.path[j * 6 + c] : 0;
      const k = n > 1 && i < n ? (1 - i / (n - 1)) ** 1.4 : 0;
      a.setX(i * 2, k * 0.12);
      a.setX(i * 2 + 1, k);
    }
    pos.needsUpdate = a.needsUpdate = true;
    this.trail.visible = n > 1;
  }

  // ---- pictures ----

  draw() {
    const c = this.cam;
    const a = (this.lens.pitch * Math.PI) / 180;
    c.position.set(0, this.lens.y + this.lens.d * Math.sin(a), this.lens.d * Math.cos(a));
    c.lookAt(0, this.lens.y, 0);
    c.updateProjectionMatrix();
    this.r.render(this.scene, c);
  }

  /** Lends the stage out for pictures: whatever `f` does to it, it goes on after as if nothing had happened. */
  private aside<T>(f: () => T): T {
    const { r } = this;
    const keep = { view: this.view, lens: { ...this.lens }, at: { ...this.at }, yaw: this.table.rotation.y, ratio: r.getPixelRatio(), exposure: r.toneMappingExposure, sway: this.heads.uSway.value.clone() };
    const props = [...this.props.values()].map((g): [Group, boolean] => [g, g.visible]);
    const motes = [...this.moteMesh.values()].map((m) => m.count);
    for (const m of this.moteMesh.values()) m.count = 0;
    this.heads.uSway.value.set(0, 0, 0);
    this.cam.clearViewOffset();
    r.toneMappingExposure = 1;
    r.setPixelRatio(1);
    try {
      return f();
    } finally {
      this.view = keep.view;
      this.frame();
      Object.assign(this.lens, keep.lens);
      Object.assign(this.at, keep.at);
      this.heads.uSway.value.copy(keep.sway);
      this.table.rotation.y = keep.yaw;
      for (const [g, on] of props) g.visible = on;
      this.stand.group.visible = !this.o.bare;
      [...this.moteMesh.values()].forEach((m, i) => (m.count = motes[i]));
      this.rig.pose(this.springs.at);
      this.table.updateMatrixWorld(true);
      this.faceKey = "";
      r.toneMappingExposure = keep.exposure;
      r.setPixelRatio(keep.ratio);
      r.setSize(this.size.w, this.size.h, false);
      this.draw();
    }
  }
  /** Stands it in a pose, turned so (degrees), with what the move holds, and paints the face for it. */
  private strike(pose: Pose, out: Out, move: MoveId | undefined, turn: number, blink = 0) {
    this.rig.pose(pose);
    this.table.rotation.y = (turn * Math.PI) / 180;
    this.table.updateMatrixWorld(true);
    for (const [id, g] of this.props) g.visible = id === (move && MOVE[move].prop?.id);
    if (move) this.grip(out, move);
    drawFace(this.faceG, { toy: this.toy, mood: out.mood, blink, lookX: out.lookX, lookY: out.lookY, open: out.open });
    this.faceT.needsUpdate = true;
    // (three.js moves a skeleton once a frame, and may think this one has had its turn)
    this.skeleton.update();
  }

  /**
   * A picture of it as it stands: see-through behind, or on `bg`. `yaw` turns it (degrees), `pose` is
   * a move caught at a moment.
   */
  shot(o: { w: number; h: number; view?: View; yaw?: number; stand?: boolean; move?: MoveId; at?: number; zoom?: number; dy?: number; mood?: Mood }): HTMLCanvasElement {
    return this.aside(() => {
      const pose = new Float32Array(SIZE);
      const out = runMove(o.move ?? "idle", o.at ?? 0, pose);
      if (o.mood) out.mood = o.mood;
      this.strike(pose, out, o.move, (o.yaw ?? 0) + (o.move ? (TURN[o.move] ?? 0) : 0));
      this.stand.group.visible = o.stand ?? false;
      this.cam.aspect = o.w / o.h;
      this.view = o.view ?? "full";
      this.aim();
      Object.assign(this.lens, this.at);
      this.lens.d /= o.zoom ?? 1;
      this.lens.y += o.dy ?? 0;
      // drawn twice the size and brought down, for clean edges
      const k = Math.min(2, Math.max(1, Math.floor(2400 / Math.max(o.w, o.h))));
      this.r.setSize(o.w * k, o.h * k, false);
      this.draw();
      const c = document.createElement("canvas");
      c.width = o.w;
      c.height = o.h;
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      g.drawImage(this.r.domElement, 0, 0, o.w, o.h);
      return c;
    });
  }

  /** Itself from the waist up in every mood it can be in at a table, on one canvas (shared/seat.ts). Every toy at the same size. (`readyProps` first: it raises a glass.) */
  seated(): HTMLCanvasElement {
    const { cell, cols, rows } = SEAT;
    return this.aside(() => {
      const c = document.createElement("canvas");
      c.width = cell * cols;
      c.height = cell * rows;
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      this.stand.group.visible = false;
      this.cam.aspect = 1;
      const half = Math.tan((this.cam.fov / 2) * (Math.PI / 180));
      Object.assign(this.lens, { y: SEATED.y, d: SEATED.tall / 2 / half, pitch: SEATED.pitch });
      this.r.setSize(cell * 2, cell * 2, false);
      SEAT_MOODS.forEach((m, i) => {
        const how = CAUGHT[m];
        const pose = new Float32Array(SIZE);
        const out = runMove(how.move, (how.at ?? 0) * MOVE[how.move].loop, pose);
        how.pose?.(pose);
        out.mood = how.mood ?? {};
        out.open = how.open ?? out.open;
        [out.lookX, out.lookY] = how.look ?? [0, 0];
        this.strike(pose, out, how.holds ? how.move : undefined, how.turn ?? 0, how.blink);
        // (seen from across a table: what it holds is a size larger)
        this.propG.scale.setScalar(how.holds ? 1.45 : 1);
        this.float(how.heart);
        this.draw();
        g.drawImage(this.r.domElement, (i % cols) * cell, Math.floor(i / cols) * cell, cell, cell);
      });
      this.propG.scale.setScalar(1);
      this.float();
      return c;
    });
  }

  /** One heart in the air for a picture, so far from its right hand; without a place, none. */
  private float(from?: [number, number, number]) {
    const mesh = this.moteMesh.get("heart");
    if (!mesh) return;
    mesh.count = from ? 1 : 0;
    if (!from) return;
    this.rig.handR.getWorldPosition(dummy.position).add(tmpA.set(...from));
    dummy.quaternion.copy(this.cam.quaternion).multiply(quatA.setFromEuler(dummyE.set(0, -0.25, 0.16)));
    dummy.scale.setScalar(2.3);
    dummy.updateMatrix();
    mesh.setMatrixAt(0, dummy.matrix);
    mesh.setColorAt(0, new Color("#ff4b6e"));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /**
   * Many small pictures in one go, for the maker's choices: each is this toy with something else on
   * (`toy`), or doing something (`move`). They're drawn side by side on the stage's own canvas and
   * copied off it, and the stage is put back before the screen shows anything.
   */
  sheet(list: { toy: Toy; move?: MoveId }[], view: "head" | "body" | "full", cell: number, lift: (i: number) => number = () => 0): HTMLCanvasElement[] {
    const { r, cam } = this;
    const cols = Math.max(1, Math.min(list.length, Math.floor(2048 / cell)));
    const rows = Math.ceil(list.length / cols);
    const mini = (this.mini ??= new Mini(this.env));
    const keep = { ratio: r.getPixelRatio(), view: this.view, lens: { ...this.lens }, at: { ...this.at }, exposure: r.toneMappingExposure, yaw: this.table.rotation.y, shade: this.key.shadow.intensity };
    r.toneMappingExposure = 1;
    r.setPixelRatio(1);
    r.setSize(cols * cell, rows * cell, false);
    r.setScissorTest(true);
    r.shadowMap.autoUpdate = false;
    const moves = list.some((x) => x.move);
    const props = [...this.props];
    const shown = props.map(([, g]) => g.visible);
    if (moves) {
      this.faceU.value = mini.face.value;
      this.key.shadow.intensity = 0;
      this.stand.group.visible = false;
      this.table.rotation.y = 0.32;
      cam.clearViewOffset();
      cam.aspect = 1;
      this.view = "full";
      this.aim();
      Object.assign(this.lens, this.at, { y: this.at.y + 0.06, d: this.at.d * 0.94 });
    } else {
      mini.paint(list[0].toy);
      r.compile(mini.scene, mini.cam);
    }
    const motes = [...this.moteMesh.values()].map((m) => m.count);
    for (const m of this.moteMesh.values()) m.count = 0;
    list.forEach(({ toy, move }, i) => {
      const x = (i % cols) * cell;
      const y = (rows - 1 - Math.floor(i / cols)) * cell;
      r.setViewport(x, y, cell, cell);
      r.setScissor(x, y, cell, cell);
      if (move) {
        const pose = new Float32Array(SIZE);
        const out = runMove(move, STILL[move] * MOVE[move].loop, pose);
        pose[P.y] *= 0.6;
        this.rig.pose(pose);
        this.table.updateMatrixWorld(true);
        for (const [id, g] of props) g.visible = id === MOVE[move].prop?.id;
        this.table.rotation.y = 0.32 + ((TURN[move] ?? 0) * Math.PI) / 180;
        this.table.updateMatrixWorld(true);
        this.grip(out, move);
        mini.paintAs(this.toy, out);
        // (three.js moves a skeleton once a frame, and may think this one has had its turn)
        this.skeleton.update();
        this.draw();
      } else {
        mini.dress(toy, view === "body");
        mini.look(view === "body" ? "body" : "head", -24, lift(i));
        r.render(mini.scene, mini.cam);
      }
    });
    const pics = list.map((_, i) => {
      const c = document.createElement("canvas");
      c.width = c.height = cell;
      c.getContext("2d")!.drawImage(r.domElement, (i % cols) * cell, Math.floor(i / cols) * cell, cell, cell, 0, 0, cell, cell);
      return c;
    });
    r.setScissorTest(false);
    r.shadowMap.autoUpdate = true;
    this.faceU.value = this.faceT;
    this.key.shadow.intensity = keep.shade;
    this.stand.group.visible = !this.o.bare;
    this.table.rotation.y = keep.yaw;
    props.forEach(([, g], i) => (g.visible = shown[i]));
    [...this.moteMesh.values()].forEach((m, i) => (m.count = motes[i]));
    this.view = keep.view;
    this.frame();
    Object.assign(this.lens, keep.lens);
    Object.assign(this.at, keep.at);
    this.rig.pose(this.springs.at);
    this.table.updateMatrixWorld(true);
    r.toneMappingExposure = keep.exposure;
    r.setPixelRatio(keep.ratio);
    r.setSize(this.size.w, this.size.h, false);
    this.draw();
    return pics;
  }

  /** the moment of a move that says it best (a share of its loop) */
  stillOf(m: MoveId) {
    return STILL[m];
  }

  /** everything a shelf's pictures need, here */
  stock(shelf: Shelf) {
    return stock(shelf);
  }

  /** what every move holds (and a heart), ready for its picture */
  readyProps() {
    return Promise.all([this.fxReady("heart"), ...Object.values(MOVE).flatMap((m) => (m.prop ? [this.prop(m.prop.id, m.prop.at)] : []))]);
  }

  dispose() {
    this.gone = true;
    this.mini?.dispose();
    this.stop();
    this.off.forEach((f) => f());
    for (const d of this.worn.values()) for (const { mesh } of d.meshes) (mesh.material as MeshPhysicalMaterial).dispose();
    for (const { mesh, slot } of this.base) {
      (mesh.material as MeshPhysicalMaterial).dispose();
      if (slot === "head") mesh.geometry.dispose();
    }
    for (const m of this.moteMesh.values()) ((m.material as MeshPhysicalMaterial).dispose(), m.dispose());
    for (const g of this.props.values()) for (const c of g.children) ((c as Mesh).material as MeshPhysicalMaterial).dispose();
    if (this.trail) (this.trail.geometry.dispose(), this.trail.material.dispose());
    this.stand.dispose();
    this.env.dispose();
    this.faceT.dispose();
    this.skeleton.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
  }
}

/** what sticks out at the sides */
const WIDE = new Set<string>(["bucket", "cowboy", "twin", "braids", "afro", "wavy", "spiky"]);
/** the moment of each move that says it best, for its picture (a share of its loop) */
const STILL: Record<MoveId, number> = { idle: 0, wave: 0.36, cheer: 0.3, dance: 0.19, twist: 0.2, disco: 0.06, robot: 0.62, spin: 0.35, flip: 0.7, heart: 0.12, laugh: 0.35, cry: 0.3, angry: 0.2, shy: 0.2, bless: 0.2, cheers: 0.2, tea: 0.35, photo: 0.3, sing: 0.7, dj: 0.4, sword: 0.42, kungfu: 0.12, think: 0.3, zombie: 0.22, sleep: 0.5 };
/** a picture of a move that's seen from the side is taken from round there (degrees) */
const TURN: Partial<Record<MoveId, number>> = { sword: -44, spin: 70 };
const PROP_COLOR: Record<PropId, string> = { mug: "#ff5fa2", tea: "#ff5fa2", phone: "#ff8fbf", mic: "#ff5fa2", sword: "#7b4be0", deck: "#3a2d86" };
const wrap = (deg: number) => deg - Math.round(deg / 360) * 360;
const UP = new Vector3(0, 1, 0);
const WHITE_C = new Color("#ffffff");
const tmpA = new Vector3();
const tmpB = new Vector3();
const tmpC = new Vector3();
const quatA = new Quaternion();
const quatB = new Quaternion();
const quatC = new Quaternion();
const matA = new Matrix4();
const dummy = new Object3D();
const dummyE = new Bone().rotation;
