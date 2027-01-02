// The middle of the 3D board: a toy sea with an island for each region, as near as can be to its cities on
// the ring. Each city has a plate on its region's island, cream while it's for sale; once it's bought the
// plate turns its owner's colour, the city's landmark springs up on it and the owner's flag beside it, so
// the middle says who has what, and by the end the teams have built a small world between them. The bank is
// the treasure chest on the island in the middle: its lid jumps as money comes and goes. Two boats and a
// few clouds go round, a balloon hangs about near the city of the team on turn (whose island has a ring of
// that team's colour in the water round it), and a team flying to another region is a little airliner
// from island to island.
//
// All of it but the water is one mesh out of one file (scripts/toys/isles.mjs), each thing on a joint of its
// own: one draw. The ring's own landmarks and airliners are the same shapes on joints of their own: one more.
import {
  Bone,
  BufferGeometry,
  CircleGeometry,
  Color,
  DataTexture,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RGBAFormat,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SphereGeometry,
  Vector3,
  Vector4,
  type BufferAttribute,
} from "three";
import type { OwnerIn } from "./pins";
import { readMesh, vinyl, type Head } from "./toy";

const { abs, atan2, cos, exp, hypot, max, min, PI, round, sin } = Math;

/** The file's units to the board's; how high the water lies, and the land it washes. */
export const UNIT = 106;
const WATER = 2.2;
const LAND = 1;
/** How long the airliner's puffs last (s), and how many there can be. */
const PUFF = { life: 1.5, most: 28, each: 0.055 };
/** A landmark coming up: its springs, and how long after its plate it, and the flag, start (s): the map of the
 * phone that bought the city is over its island by then (ui/Board.tsx boughtHere, sound.ts `grow`). */
const GROW = { hz: 1.9, damp: 0.36, mark: 0.5, flag: 0.85 };
/** The islands coming up at the start of a game: how long after the board's there, and one after another (s). */
const OPEN = { wait: 0.9, each: 0.16 };
/** A plate that's for sale. */
const CREAM = "#fff6e4";
/** The ring in the water round an island having its New Year. */
const FEAST = "#ffc95c";

interface IslesHead extends Head {
  /** Every joint's name, in order: tray, isle0 (the bank's) to isle8, chest, lid, … `plate-<city>`,
   * `flag-<city>`, `mark-<city>`. */
  joints: string[];
  /** Where each kind of thing's triangles are in the index: [from, how many]. */
  runs: Record<string, [number, number]>;
  /** The chart of the sea is this many points across, and the sea this far (the file's units). */
  chart: number;
  sea: number;
  /** The top of the islands' ground; the lid's hinge on the chest. */
  ground: number;
  hinge: [number, number, number];
  plates: Record<string, [number, number]>;
  isles: { cities: string[]; at: [number, number] }[];
}

export interface IslesOptions {
  /** The file. */
  url: string;
  /** Which space each city is (OwnerIn's `at` to a city id). */
  cityAt(at: number): string | undefined;
  /** The teams' colours, by kind. */
  teams: string[];
  /** Where the ring's landmarks stand ("plane": an airliner parked on a route's space). */
  ring?: { id: string; x: number; y: number; angle: number; scale?: number; along?: boolean }[];
  /** How long a flight takes (ms). */
  flyMs: number;
  /** A light phone: the middle casts no shadows. */
  light?: boolean;
  /** It's there: the page puts its flat map away. */
  onUp(places: Record<string, [number, number]>): void;
}

export interface IslesIn {
  /** The team on turn: where its traveler is on its way round the ring (degrees from the top, clockwise),
   * and its colour (by kind). Null: nobody's turn. */
  on: { deg: number; kind: number } | null;
  /** The game has only just begun: the islands come up out of the sea. */
  fresh?: boolean;
  /** The latest flight: from where to where (city ids), changing `key` for each, the team (its colour:
   * `kind`), and when it takes off (performance.now ms; none, at once). */
  flight: { from: string; to: string; key: string | number; kind: number; at?: number } | null;
  /** Cities whose landmark is up whoever has them, or nobody: the real ones are having their New Year
   * (client/midnight.ts), and each has a ring of gold in the water round its island. */
  up?: readonly string[] | null;
  /** How far down the islands and everything about them are (0: they're up): the baggage claim has their place
   * (carousel.ts). */
  sunk?: number;
}

/** A thing chasing where it should be, and going past it a little on the way. */
class Spring {
  v = 0;
  constructor(public x = 0) {}
  step(to: number, dt: number, hz: number, damp: number): number {
    const w = hz * PI * 2;
    const n = max(1, Math.ceil(dt / 0.012));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (to - this.x) - 2 * damp * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  still(to: number) {
    return abs(this.x - to) < 0.002 && abs(this.v) < 0.01;
  }
}

interface City {
  id: string;
  isle: number;
  /** Where its plate is (the file's units). */
  x: number;
  z: number;
  plate: Bone;
  flag: Bone;
  mark: Bone;
  /** The points painted in its owner's colour: its plate's and its flag's. */
  own: number[];
  /** Whose it is now (null: for sale), mortgaged; since when (s). */
  color: string | null;
  down: boolean;
  since: number;
  up: Spring;
  pole: Spring;
  /** The plate giving under it, and the landmark hopping (rent, a new owner). */
  dip: Spring;
  hop: number;
  turn: number;
  /** Just bought: its landmark hasn't started up yet. */
  due?: boolean;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lin = (c: string) => {
  const k = new Color(c);
  return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`;
};

/** The water: deep blue between the islands and pale over their sands, a net of light on the bottom,
 * foam coming in to every shore, and a ring of colour round an island (`uRing`: the bank's first). */
function water(chart: DataTexture, sea: number, clock: { value: number }, rings: Vector4[]): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.24, metalness: 0 });
  m.envMapIntensity = 0.42;
  m.onBeforeCompile = (s) => {
    s.uniforms.uChart = { value: chart };
    s.uniforms.uT = clock;
    s.uniforms.uRing = { value: rings };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSea;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSea = vec2(position.x, -position.y);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vSea;\nuniform sampler2D uChart;\nuniform float uT;\nuniform vec4 uRing[${rings.length}];`)
      .replace(
        "#include <color_fragment>",
        `vec4 chart = texture2D(uChart, vSea / ${(2 * sea).toFixed(2)} + 0.5);
        float off = chart.r * ${(0.5 * UNIT).toFixed(1)};
        vec3 sea = mix(${lin("#5fe0dc")}, ${lin("#12a3df")}, smoothstep(1.0, 13.0, off));
        sea = mix(sea, ${lin("#0a70c6")}, smoothstep(11.0, 38.0, off));
        vec2 q = vSea * 0.085;
        q += vec2(sin(q.y * 1.7 + uT * 0.5), cos(q.x * 1.5 - uT * 0.42)) * 0.55;
        float net = sin(q.x * 2.1 + uT * 0.35) + sin(q.y * 2.3 - uT * 0.3) + sin((q.x + q.y) * 1.6 + uT * 0.27);
        sea += vec3(0.36, 0.6, 0.55) * (1.0 - smoothstep(0.0, 0.26, abs(net))) * mix(0.34, 0.16, smoothstep(4.0, 30.0, off));
        float shore = off + 0.8 * sin(vSea.x * 0.21 + uT * 0.6) + 0.8 * sin(vSea.y * 0.24 - uT * 0.5);
        float foam = 1.0 - smoothstep(1.5, 2.7, shore);
        for (int i = 0; i < 2; i++) {
          float ph = fract(uT * 0.085 + float(i) * 0.5);
          foam += (1.0 - smoothstep(0.5, 1.2, abs(shore - mix(12.5, 2.0, ph)))) * sin(ph * 3.14159) * 0.72;
        }
        foam = clamp(foam, 0.0, 1.0);
        vec4 ring = uRing[int(chart.g * 255.0 / 28.0 + 0.5)];
        sea = mix(sea, vec3(0.93, 0.97, 0.97), foam * 0.94);
        sea = mix(sea, ring.rgb, (1.0 - smoothstep(2.1, 3.1, abs(shore - 6.2))) * ring.a);
        diffuseColor.rgb = sea;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.7, foam);")
      // (seen from low over the table water turns to a mirror, and the lamp in it to a white sheet: not a toy's)
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularF90 = 0.22;")
      // (and the sun in it would whiten the whole sea as the camera passes: it's a soft sheen, bright only along the ripples)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular = (1.0 - exp(-reflectedLight.directSpecular)) * mix(0.14, 0.85, 1.0 - smoothstep(0.0, 0.3, abs(net)));")
      .replace(
        "#include <normal_fragment_maps>",
        `vec2 slope = vec2(cos(vSea.x * 0.31 + uT * 1.1) * 0.007 + cos(vSea.x * 0.12 - vSea.y * 0.17 + uT * 0.7) * 0.01, cos(vSea.y * 0.37 - uT * 0.9) * 0.007 + cos(vSea.x * 0.15 + vSea.y * 0.11 - uT * 0.8) * 0.01);
        normal = normalize(normal + (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);`,
      )
      .replace("#include <opaque_fragment>", "outgoingLight += sea * 0.05 + ring.rgb * ring.a * (1.0 - smoothstep(2.1, 6.0, abs(shore - 6.2))) * 0.12;\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "toy-sea";
  return m;
}

export class Isles {
  readonly root = new Group();
  /** The ring's landmarks. */
  readonly ring = new Group();
  ready = false;
  failed = false;
  private readonly clock = { value: 0 };
  private readonly night = { value: 0 };
  private bones: Bone[] = [];
  private mesh: SkinnedMesh | null = null;
  private head!: IslesHead;
  private readonly cities = new Map<string, City>();
  private readonly rings: Vector4[] = [];
  /** The colour each island's ring goes to, and how strongly (0: none). */
  private readonly wants: Vector4[] = [];
  private first = true;
  private seen = "";
  /** Which island the team on turn is by (1 to 8), and each island coming up out of the sea at the start
   * of a game (`up`, the bank's first: when, by `clock`; null: they were always there). */
  private near = 0;
  private up: number | null = null;
  private readonly risen: Spring[] = [];
  private lid = new Spring(1);
  private jump = new Spring(0);
  private readonly balloon = { x: new Spring(0.5), z: new Spring(-0.4) };
  private yaw = new Spring(0);
  private yawAt = 0;
  private flight: { a: Vector3; b: Vector3; c: Vector3; start: number; color: Color; puffed: number } | null = null;
  private seenFlight: string | number | null | undefined = undefined;
  private flights = 0;
  private puffs: InstancedMesh;
  private smoke: { x: number; y: number; z: number; t: number }[] = [];
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly t = new Vector3();

  constructor(private readonly o: IslesOptions) {
    this.root.visible = false;
    this.puffs = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ transparent: true, opacity: 0.9 }), PUFF.most);
    this.puffs.count = 0;
    this.puffs.frustumCulled = false;
    this.root.add(this.puffs);
    fetch(o.url)
      .then((r) => {
        if (!r.ok) throw new Error(`${o.url}: ${r.status}`);
        return r.arrayBuffer();
      })
      .then((b) => readMesh<IslesHead>(b))
      .then(({ geo, head, rows }) => this.build(geo, head, rows("sea", 4, head.chart ** 2)))
      .catch(() => {
        // (without it the page's flat map stays in the middle, and the ring goes without its landmarks)
        this.failed = true;
      });
  }

  /** `geo`'s things of these kinds on joints of their own, as one mesh. */
  private rig(geo: BufferGeometry, from: string, to: string, of: IslesHead): [SkinnedMesh, Bone[]] {
    const g = new BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
    g.setIndex(geo.index);
    const a = of.runs[from][0];
    g.setDrawRange(a, of.runs[to][0] + of.runs[to][1] - a);
    g.boundingSphere = new Sphere(new Vector3(), 6);
    const bones = of.joints.map(() => new Bone());
    const mesh = new SkinnedMesh(g, vinyl(null, this.night));
    for (const b of bones) mesh.add(b);
    mesh.bind(new Skeleton(bones), new Matrix4());
    mesh.scale.setScalar(UNIT);
    mesh.frustumCulled = false;
    mesh.castShadow = !this.o.light;
    mesh.receiveShadow = true;
    return [mesh, bones];
  }

  private build(geo: BufferGeometry, head: IslesHead, chart: Uint8Array) {
    this.head = head;
    const [mesh, bones] = this.rig(geo, "tray", "mark", head);
    this.mesh = mesh;
    this.bones = bones;
    mesh.position.y = LAND;
    this.root.add(mesh);
    const bone = (n: string) => bones[head.joints.indexOf(n)];
    // Each city's things, and the points of them that take its owner's colour.
    const who = geo.getAttribute("skinIndex") as BufferAttribute;
    const stuff = geo.getAttribute("stuff") as BufferAttribute;
    const own = new Map<number, number[]>();
    for (let v = 0; v < who.count; v++) {
      if (stuff.getZ(v) < 0.5) continue;
      const j = who.getX(v);
      let list = own.get(j);
      if (!list) own.set(j, (list = []));
      list.push(v);
    }
    head.isles.forEach((isle, i) =>
      isle.cities.forEach((id) => {
        const [x, z] = head.plates[id];
        const of = (n: string) => own.get(head.joints.indexOf(`${n}-${id}`)) ?? [];
        const c: City = { id, isle: i + 1, x, z, plate: bone(`plate-${id}`), flag: bone(`flag-${id}`), mark: bone(`mark-${id}`), own: [...of("plate"), ...of("flag")], color: null, down: false, since: -9, up: new Spring(0), pole: new Spring(0), dip: new Spring(0), hop: 0, turn: 0 };
        c.plate.position.set(x, head.ground + 0.004, z);
        c.mark.position.set(x, head.ground + 0.02, z);
        this.cities.set(id, c);
      }),
    );
    for (let i = 0; i <= head.isles.length; i++) {
      this.rings.push(new Vector4(1, 1, 1, 0));
      this.wants.push(new Vector4(1, 1, 1, 0));
      this.risen.push(new Spring(1));
    }
    const tex = new DataTexture(chart as Uint8Array<ArrayBuffer>, head.chart, head.chart, RGBAFormat);
    tex.magFilter = tex.minFilter = LinearFilter;
    tex.needsUpdate = true;
    const sea = new Mesh(new CircleGeometry(head.sea * UNIT, 128), water(tex, head.sea * UNIT, this.clock, this.rings));
    sea.rotation.x = -PI / 2;
    sea.position.y = WATER;
    sea.receiveShadow = true;
    this.root.add(sea);
    // The ring's landmarks, each on its space (facing out to the table's edge; `along`: along the ring).
    if (this.o.ring?.length) {
      const [marks, at] = this.rig(geo, "park", "mark", head);
      for (const b of at) b.scale.setScalar(0);
      let parked = 0;
      for (const s of this.o.ring) {
        const j = head.joints.indexOf(s.id === "plane" ? `park${parked++}` : `mark-${s.id}`);
        if (j < 0) continue;
        at[j].position.set(s.x / UNIT, (s.id === "plane" ? 0.042 * (s.scale ?? 1) : 0), s.y / UNIT);
        at[j].rotation.y = atan2(sin(s.angle), -cos(s.angle)) + (s.along ? PI : 0);
        at[j].scale.setScalar(((s.scale ?? 1) * 100) / UNIT);
      }
      this.ring.add(marks);
    }
    this.ready = true;
    this.root.visible = true;
    this.o.onUp(Object.fromEntries([...this.cities.values()].map((c) => [c.id, [round(c.x * UNIT), round(c.z * UNIT)]])));
  }

  /** A city's plate and flag in its owner's colour (greyed: mortgaged). */
  private paint(c: City) {
    const at = this.mesh!.geometry.getAttribute("paint") as BufferAttribute;
    const k = new Color(c.color ?? CREAM);
    if (c.down) k.lerp(new Color("#8d90a3"), 0.62);
    const [r, g, b] = [k.r, k.g, k.b].map((v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
    for (const v of c.own) at.setXYZ(v, r, g, b);
    at.needsUpdate = true;
  }

  /** What's owned has changed: whoever's it is now, on the plates. */
  private deeds(owners: readonly OwnerIn[], s: number) {
    const now = owners.map((x) => `${x.at}${x.color}${x.down ? "-" : ""}`).join();
    if (now === this.seen && !this.first) return;
    this.seen = now;
    const by = new Map<string, OwnerIn>();
    for (const x of owners) {
      const id = this.o.cityAt(x.at);
      if (id) by.set(id, x);
    }
    for (const c of this.cities.values()) {
      const x = by.get(c.id);
      const color = x?.color ?? null;
      const down = !!x?.down;
      if (color === c.color && down === c.down) continue;
      const bought = !c.color && color;
      const sold = c.color && color && c.color !== color;
      c.color = color;
      c.down = down;
      c.since = s;
      this.paint(c);
      if (this.first) {
        c.up.x = c.pole.x = color ? 1 : 0;
        c.since = -9;
      } else {
        c.dip.v -= 9;
        // (another team's now: it jumps right round)
        if (sold) this.hop(c.id, true);
        if (bought) c.due = true;
      }
    }
    // (an island all one team's keeps a ring of its colour)
    this.head.isles.forEach((isle, i) => {
      const owner = this.cities.get(isle.cities[0])!.color;
      this.sets[i + 1] = owner && isle.cities.every((id) => this.cities.get(id)!.color === owner) ? owner : null;
    });
  }
  private readonly sets: (string | null)[] = [];
  /** The landmarks that have just started up, and their owner's colour: main.ts blows a little sand about at each,
   * and a handful of sparks. */
  readonly born: { id: string; color: string }[] = [];

  /** A city's landmark jumps (its rent paid; `round`: right round, a new owner's). */
  hop(id: string, round = false) {
    const c = this.cities.get(id);
    if (!c || c.up.x < 0.5) return;
    c.hop = 0.001;
    c.turn = round ? 1 : 0;
  }

  /** Where a city's plate is (board units), or null. */
  place(id: string, out: Vector3): Vector3 | null {
    const c = this.cities.get(id);
    return c ? out.set(c.x * UNIT, (this.head.ground + 0.03) * UNIT, c.z * UNIT) : null;
  }

  /** The mouth of the bank's chest: where its money comes from and goes. */
  bank(out: Vector3): Vector3 {
    return out.set(0, this.ready ? 26 : 12, 0);
  }
  /** Money has gone in, or is about to come out. */
  paid() {
    this.lid.v -= 7;
    this.jump.v += 2.6;
  }

  private setFlight(f: NonNullable<IslesIn["flight"]>, now: number) {
    const a = this.cities.get(f.from);
    const b = this.cities.get(f.to);
    if (!a || !b) return;
    const y = this.head.ground + 0.24;
    const far = hypot(b.x - a.x, b.z - a.z);
    const c = new Vector3((a.x + b.x) / 2, y + 0.42 + 0.3 * far, (a.z + b.z) / 2);
    // (never over the palms of the bank's island: round them, on the side it would pass them)
    const side = new Vector3(-(b.z - a.z), 0, b.x - a.x).normalize();
    if (hypot(c.x, c.z) < 0.4) c.addScaledVector(side, c.x * side.x + c.z * side.z < 0 ? -0.5 : 0.5);
    this.flight = { a: new Vector3(a.x, y, a.z), b: new Vector3(b.x, y, b.z), c, start: f.at ?? now, color: new Color(this.o.teams[f.kind] ?? "#ffffff"), puffed: 0 };
    this.flights++;
    const at = this.mesh!.geometry.getAttribute("paint") as BufferAttribute;
    const who = this.mesh!.geometry.getAttribute("skinIndex") as BufferAttribute;
    const stuff = this.mesh!.geometry.getAttribute("stuff") as BufferAttribute;
    const j = this.head.joints.indexOf("plane");
    const k = new Color(this.o.teams[f.kind] ?? "#ffffff").convertLinearToSRGB();
    const [from, n] = this.head.runs.plane;
    const idx = this.mesh!.geometry.index!;
    for (let i = from; i < from + n; i++) {
      const v = idx.getX(i);
      if (who.getX(v) === j && stuff.getZ(v) > 0.5) at.setXYZ(v, k.r, k.g, k.b);
    }
    at.needsUpdate = true;
    (this.puffs.material as MeshBasicMaterial).color.copy(this.flight.color).lerp(new Color("#ffffff"), 0.72);
  }

  /**
   * A frame. `yaw`: which way the viewer is from the middle (radians, 0 toward +z); `lamp`: how far the
   * room's lamp is up (0 by day); `shown`: the layer shows. True while something in it is moving more than
   * the water does.
   */
  update(f: IslesIn, owners: readonly OwnerIn[], now: number, dt: number, yaw: number, lamp: number, still: boolean, shown = true): boolean {
    if (!this.ready) return false;
    const h = this.head;
    const s = now / 1000;
    if (this.first && f.fresh && !still) {
      this.up = OPEN.wait;
      for (const r of this.risen) r.x = 0;
    }
    if (!still) this.clock.value += dt;
    this.night.value += (lamp - this.night.value) * (this.first ? 1 : 1 - exp(-dt * 3));
    this.deeds(owners, s);
    // (everything with a front turns to the viewer, a little behind the table's own turn)
    let d = yaw - this.yawAt;
    d -= round(d / (2 * PI)) * 2 * PI;
    if (this.first) {
      this.yawAt = yaw;
      this.yaw.x = 0;
      d = 0;
    }
    this.yawAt += d;
    this.yaw.x -= d;
    this.yaw.step(0, dt, 1.1, 0.8);
    const face = this.yawAt + this.yaw.x;
    const [fs, fc] = [sin(face), cos(face)];
    let busy = !this.yaw.still(0);

    // The islands: at the start of a game each comes up out of the sea, the bank's first, then round.
    if (this.up !== null) {
      busy = true;
      if (shown) this.up -= dt;
      let left = false;
      this.risen.forEach((r, i) => {
        const on = -this.up! > i * OPEN.each ? 1 : 0;
        r.step(on, dt, 1.5, 0.42);
        if (!on || !r.still(1)) left = true;
      });
      if (!left) {
        this.up = null;
        for (const r of this.risen) r.x = 1;
      }
    }
    // (and down again, one after another, for the baggage claim; what sails and floats about them goes too)
    const sunk = f.sunk ?? 0;
    const rise = (i: number) => this.risen[i].x * (sunk ? 1 - ease(min(1, max(0, sunk * 1.5 - (i % 5) * 0.12))) : 1);
    const about = 1 - ease(sunk);
    if (sunk > 0 && sunk < 1) busy = true;
    this.risen.forEach((_, i) => {
      const b = this.bones[h.joints.indexOf(`isle${i}`)];
      const [x, z] = i ? h.isles[i - 1].at : [0, 0];
      const up = rise(i);
      const k = max(1e-4, 0.4 + 0.6 * up);
      b.scale.set(k, max(1e-4, up), k);
      b.position.set(x * (1 - k), min(0, up - 1) * 0.1, z * (1 - k));
    });

    for (const c of this.cities.values()) {
      const age = s - c.since;
      const owned = c.color ? 1 : 0;
      const shown = f.up?.includes(c.id) ? 1 : 0;
      const up = shown || (owned && age < GROW.mark ? 0 : owned);
      const pole = owned && age < GROW.flag ? 0 : owned * (c.down ? 0.62 : 1);
      if (owned && age < GROW.flag + 0.1) busy = true;
      if (c.due && age >= GROW.mark) {
        c.due = false;
        if (c.color) this.born.push({ id: c.id, color: c.color });
      }
      if (!c.up.still(up)) busy = true;
      c.up.step(up, dt, up ? GROW.hz : 1.6, up ? GROW.damp : 1);
      c.pole.step(pole, dt, 2.3, owned ? 0.42 : 1);
      if (!c.dip.still(0)) busy = true;
      c.dip.step(0, dt, 3.2, 0.3);
      let lift = 0;
      let twist = 0;
      if (c.hop) {
        busy = true;
        c.hop += dt / 0.62;
        if (c.hop >= 1) {
          c.hop = 0;
          c.dip.v -= 5;
        } else {
          lift = (c.turn ? 0.2 : 0.12) * 4 * c.hop * (1 - c.hop);
          twist = c.turn * 2 * PI * ease(c.hop);
        }
      }
      const isle = rise(c.isle);
      const g = max(0, c.up.x) * max(0, isle);
      const y = g + max(-0.3, c.dip.x * 0.25);
      c.mark.scale.set(max(1e-4, g ? 1 + (1 - g) * 0.45 : 0), max(1e-4, y), max(1e-4, g ? 1 + (1 - g) * 0.45 : 0));
      c.mark.position.y = h.ground + 0.02 + lift + c.dip.x * 0.02;
      c.mark.rotation.y = face + twist;
      // (small and low while it's for sale; out to its full size as it's bought)
      const w = 0.76 + 0.24 * min(1.15, g);
      c.plate.scale.set(w * max(1e-4, isle), max(0.2, 0.55 + 0.45 * min(1, g) + c.dip.x * 0.8), w * max(1e-4, isle));
      c.plate.position.y = h.ground * isle + 0.004;
      const q = max(1e-4, c.pole.x * isle);
      c.flag.scale.set(min(1, q * 1.4), q, min(1, q * 1.4));
      // (behind it and to the viewer's right)
      c.flag.position.set(c.x + 0.112 * fc - 0.062 * fs, h.ground + 0.02, c.z - 0.112 * fs - 0.062 * fc);
      c.flag.rotation.y = face + (still ? 0 : 0.2 * sin(s * 1.6 + c.x * 9));
    }

    // The bank's chest, open to the viewer.
    const J = (n: string) => this.bones[h.joints.indexOf(n)];
    const chest = J("chest");
    const lid = J("lid");
    this.lid.step(1, dt, 1.7, 0.24);
    this.jump.step(0, dt, 2.6, 0.3);
    if (!this.lid.still(1) || !this.jump.still(0)) busy = true;
    const hop = max(-0.12, this.jump.x);
    const bank = max(1e-4, rise(0));
    chest.position.set(0, h.ground * bank + 0.006 + max(0, hop) * 0.22, 0.012);
    chest.rotation.y = face;
    const big = 1.12 * bank;
    chest.scale.set(big * (1 - hop * 0.3), big * (1 + hop * 0.5), big * (1 - hop * 0.3));
    this.p.set(h.hinge[0], h.hinge[1], h.hinge[2]).multiply(chest.scale).applyAxisAngle(UP, face).add(chest.position);
    lid.position.copy(this.p);
    lid.scale.copy(chest.scale);
    lid.rotation.set(-1.22 * max(0.05, min(1.25, this.lid.x)), face, 0, "YXZ");

    const palms = J("palms");
    palms.position.set(0, h.ground - 0.01, 0);
    palms.rotation.set(0, face, still ? 0 : 0.02 * sin(s * 0.9));
    palms.scale.setScalar(bank);

    // The boats: one in the water round the bank, the other outside the islands.
    const sail = (n: string, r: number, w: number, a0: number, size: number) => {
      const a = a0 + this.clock.value * w;
      const b = J(n);
      b.position.set(r * sin(a), (WATER - LAND) / UNIT + 0.012 + 0.006 * sin(this.clock.value * 1.7 + a0), -r * cos(a));
      b.rotation.set(0.05 * sin(this.clock.value * 1.3 + a0), -a + (w > 0 ? 0 : PI), 0.05 * sin(this.clock.value * 1.9 + a0), "YXZ");
      b.scale.setScalar(max(1e-4, size * about));
    };
    sail("boatA", 0.7, -0.075, 2.1, 0.92);
    sail("boatB", 1.655, 0.034, 4.3, 0.8);
    // The clouds.
    // (low over the open water, where they hide nothing but each other)
    [
      [0.86, 0.3, 0.022, 0.55, 0.42],
      [0.78, 0.36, -0.017, 2.9, 0.36],
      [0.98, 0.26, 0.013, 4.4, 0.34],
      [0.66, 0.4, -0.02, 5.6, 0.3],
    ].forEach(([r, y, w, a0, size], i) => {
      const a = a0 + this.clock.value * w;
      const b = J(`cloud${i}`);
      b.position.set(r * sin(a), y + 0.02 * sin(this.clock.value * 0.7 + i), -r * cos(a));
      b.rotation.y = face;
      b.scale.setScalar(max(1e-4, size * about));
    });
    // The balloon, over the water between the bank and the island of the team on turn.
    if (!f.on) this.near = 0;
    else {
      // (the nearest to where its traveler is on the ring; halfway between two, the one it had)
      let best = 1e9;
      let which = 0;
      h.isles.forEach(({ at: [x, z] }, i) => {
        let d = abs((atan2(x, -z) * 180) / PI - f.on!.deg) % 360;
        d = min(d, 360 - d) - (this.near === i + 1 ? 3 : 0);
        if (d < best) {
          best = d;
          which = i + 1;
        }
      });
      this.near = which;
    }
    const isle = this.near ? h.isles[this.near - 1].at : null;
    // (to one side of the way there, or it would hang in front of the chest)
    const ba = isle ? atan2(isle[0], isle[1]) + 0.66 : 2.4;
    const [bx, bz] = [0.76 * sin(ba), 0.76 * cos(ba)];
    if (this.first) {
      this.balloon.x.x = bx;
      this.balloon.z.x = bz;
    }
    this.balloon.x.step(bx, dt, 0.16, 1);
    this.balloon.z.step(bz, dt, 0.16, 1);
    const balloon = J("balloon");
    balloon.position.set(this.balloon.x.x, 0.24 + 0.03 * sin(this.clock.value * 0.8), this.balloon.z.x);
    balloon.rotation.set(-this.balloon.z.v * 0.5, face + 0.4 * sin(this.clock.value * 0.23), -this.balloon.x.v * 0.5);
    balloon.scale.setScalar(max(1e-4, 0.74 * about));

    // The ring in the water: round the island of the team on turn, or one that's all a team's own.
    for (let i = 1; i < this.rings.length; i++) {
      const feast = !!f.up?.some((id) => this.cities.get(id)?.isle === i);
      const here = feast || (this.near === i && !!f.on);
      const color = feast ? FEAST : here ? this.o.teams[f.on!.kind] : this.sets[i];
      const want = this.wants[i];
      if (color) {
        const c = LOOK.set(color);
        want.set(c.r, c.g, c.b, here ? 0.86 + (still ? 0 : 0.14 * sin(s * 2.6)) : 0.8);
      } else want.w = 0;
      const ring = this.rings[i];
      const g = this.first ? 1 : 1 - exp(-dt * 3.5);
      if (ring.w < 0.02) ring.set(want.x, want.y, want.z, ring.w);
      ring.lerp(want, g);
    }

    // A flight.
    const key = f.flight ? f.flight.key : null;
    if (key !== this.seenFlight) {
      const old = this.seenFlight === undefined;
      this.seenFlight = key;
      if (f.flight && !old) this.setFlight(f.flight, now);
    }
    const plane = J("plane");
    const fl = this.flight;
    const u = fl ? (now - fl.start) / this.o.flyMs : 2;
    if (fl && u < 1) {
      busy = true;
      if (u < 0) plane.scale.setScalar(1e-4);
      else {
        const e = ease(u) * 0.75 + u * 0.25;
        const curve = (e: number, out: Vector3) => out.copy(fl.a).multiplyScalar((1 - e) ** 2).addScaledVector(fl.c, 2 * e * (1 - e)).addScaledVector(fl.b, e * e);
        curve(e, plane.position);
        curve(min(1, e + 0.02), this.t).sub(curve(max(0, e - 0.02), this.p));
        const flat = hypot(this.t.x, this.t.z);
        const bank = (fl.a.x - fl.b.x) * (fl.c.z - fl.a.z) - (fl.a.z - fl.b.z) * (fl.c.x - fl.a.x);
        plane.rotation.set(max(-0.5, min(0.5, bank * 1.2)) * sin(e * PI), atan2(-this.t.z, this.t.x), atan2(this.t.y, flat) * 0.7, "YZX");
        plane.scale.setScalar(1.75 * min(1, u / 0.08, (1 - u) / 0.08));
        if (s - fl.puffed > PUFF.each && u < 0.97) {
          fl.puffed = s;
          this.p.set(-0.3, 0.01, 0).applyEuler(plane.rotation).add(plane.position);
          this.smoke.push({ x: this.p.x, y: this.p.y, z: this.p.z, t: 0 });
          if (this.smoke.length > PUFF.most) this.smoke.shift();
        }
      }
    } else {
      plane.scale.setScalar(1e-4);
      this.flight = null;
    }
    if (this.smoke.length || this.puffs.count) {
      busy = true;
      for (const p of this.smoke) p.t += dt;
      this.smoke = this.smoke.filter((p) => p.t < PUFF.life);
      this.smoke.forEach((p, i) => {
        const a = p.t / PUFF.life;
        const r = 4.6 * min(1, p.t / 0.12) * (1 - a * a);
        this.m.makeScale(r, r, r).setPosition(p.x * UNIT, LAND + (p.y + 0.03 * a) * UNIT, p.z * UNIT);
        this.puffs.setMatrixAt(i, this.m);
      });
      this.puffs.count = this.smoke.length;
      this.puffs.instanceMatrix.needsUpdate = true;
    }
    this.first = false;
    return busy;
  }

  /** (tests) */
  debug() {
    if (!this.ready) return { up: false, failed: this.failed };
    return {
      up: true,
      triangles: this.mesh!.geometry.drawRange.count / 3,
      near: this.near,
      risen: this.risen.map((r) => +r.x.toFixed(2)),
      flights: this.flights,
      flying: !!this.flight,
      puffs: this.puffs.count,
      lid: +this.lid.x.toFixed(2),
      rings: this.rings.map((r) => +r.w.toFixed(2)),
      sets: this.sets.map((c) => c ?? null),
      cities: Object.fromEntries([...this.cities.values()].map((c) => [c.id, { color: c.color, down: c.down, up: +c.up.x.toFixed(2), flag: +c.pole.x.toFixed(2), isle: c.isle, at: [round(c.x * UNIT), round(c.z * UNIT)] }])),
    };
  }
}
const UP = new Vector3(0, 1, 0);
const LOOK = new Color();
