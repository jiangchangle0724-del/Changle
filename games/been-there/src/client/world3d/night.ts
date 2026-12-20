// The board at night: forty street lamps round the ring, one on each line between two spaces, just
// inside the spaces' inner edge. By day they stand unlit, part of the board. As the room's lamp comes
// on (room.ts: `lamp`) they light one after another from the Departure space round, the whole ring in
// two seconds, and in the morning they go out the same way. Lit, a head glows and lays a soft pool of
// light on the board under it. All of it is glow, none of it a light: no light source, no shadow, no
// pass over the picture. Two instanced draws (one by day), and the only thing sent to the graphics
// card after the start is two numbers while a wave runs.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, type Scene } from "three";

/** One lamp on each line between two of the board's forty spaces. */
export const LAMPS = 40;
/** Where they stand (board units from the middle): inside the spaces' inner edge (342), outside the
 * ring the travelers walk (294). */
export const LAMP_R = 336;
/** The whole ring lights, or goes out, in this long (s). */
export const WAVE_S = 2;
/** The room's lamp this far on, the street lamps light; back under this, they go out (between the
 * two nothing changes, so a dusk that wavers doesn't flicker them). */
export const ON = 0.35;
export const OFF = 0.25;
/** A lamp takes this many lamps of the wave to come fully on (a quarter of a second). */
const EASE = 5;
const END = LAMPS + EASE;
/** The room's lamp (room.ts LAMP.color): what the heads glow and the pools are. */
const GLOW = "#ffd7a3";
const BRASS = "#b08f55";
const GLASS = "#efe6d2";
const POST = { foot: 1.5, top: 1, h: 19 };
const HEAD = { r: 3.5 };
const POOL = { r: 46, lift: 1, strength: 0.5 };

const unit = (x: number) => Math.max(0, Math.min(1, x));

/** Where lamp `i` stands, in the board's own frame (its y is the scene's z): on the line between
 * spaces `i` and `i + 1` (art/RoundBoard.tsx `angleOf`: Departure is at 180 degrees, nine a space). */
export function lampAt(i: number): { x: number; y: number } {
  const a = ((180 + (i + 0.5) * (360 / LAMPS)) * Math.PI) / 180;
  return { x: LAMP_R * Math.sin(a), y: -LAMP_R * Math.cos(a) };
}

/** How lit lamp `i` is (0 to 1) when the lighting wave has run `on` lamps round and the wave that
 * puts them out `out` lamps. The same sum is in the two programs below. */
export const litAt = (i: number, on: number, out: number) => unit((on - i) / EASE) * (1 - unit((out - i) / EASE));
const LIT = `clamp((fronts.x - order) / ${EASE}., 0., 1.) * (1. - clamp((fronts.y - order) / ${EASE}., 0., 1.))`;

/** Which lamps are lit: from how far on the room's lamp is, and the time that passes. */
export class Wave {
  /** How far round the wave that lights them has run, and the one that puts them out (lamps). */
  on = 0;
  out = 0;
  /** How many times those two changed: all that is ever sent to the graphics card. */
  sent = 0;
  private lit = false;
  private first = true;

  /** A frame: true when anything changed. */
  step(lamp: number, dt: number): boolean {
    const want = this.lit ? lamp > OFF : lamp >= ON;
    if (this.first) {
      // (a game joined at night finds its lamps already on)
      this.first = false;
      this.lit = want;
      this.on = want ? END : 0;
      this.sent++;
      return true;
    }
    this.lit = want;
    const run = (END / WAVE_S) * dt;
    if (want) {
      if (this.on >= END && !this.out) return false;
      // (asked to light while going out: start over from the dark)
      if (this.out) this.on = this.out = 0;
      this.on = Math.min(END, this.on + run);
    } else {
      if (!this.on) return false;
      // (asked to go out while lighting: the rest come on at once, then all go out in order)
      this.on = END;
      this.out = Math.min(END, this.out + run);
      if (this.out >= END) this.on = this.out = 0;
    }
    this.sent++;
    return true;
  }

  /** How many are fully lit. */
  get count(): number {
    let n = 0;
    for (let i = 0; i < LAMPS; i++) if (litAt(i, this.on, this.out) >= 1) n++;
    return n;
  }
}

/** A post, its collar and its head as one list of triangles: each corner carries its paint, and
 * whether it is the part that glows. */
function lamp(): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const head: number[] = [];
  const c = new Color();
  const add = (indexed: BufferGeometry, paint: string, glows: number) => {
    const g = indexed.toNonIndexed();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    c.set(paint);
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      color.push(c.r, c.g, c.b);
      head.push(glows);
    }
  };
  add(new CylinderGeometry(POST.top, POST.foot, POST.h, 6).translate(0, POST.h / 2, 0), BRASS, 0);
  add(new CylinderGeometry(HEAD.r * 0.6, POST.top, 1.6, 6).translate(0, POST.h + 0.8, 0), BRASS, 0);
  add(new SphereGeometry(HEAD.r, 10, 8).translate(0, POST.h + 1.6 + HEAD.r * 0.8, 0), GLASS, 1);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  g.setAttribute("head", new BufferAttribute(new Float32Array(head), 1));
  return g;
}

export class Lamps {
  readonly wave = new Wave();
  readonly posts: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
  readonly pools: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  /** The two waves' fronts, as the programs read them. */
  private fronts = { value: new Vector2() };

  constructor(scene: Scene) {
    const fronts = this.fronts;
    // (each lamp's place in the wave: sent once, with where it stands)
    const order = () => new InstancedBufferAttribute(new Float32Array(Array.from({ length: LAMPS }, (_, i) => i)), 1);
    const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3, emissive: GLOW });
    metal.onBeforeCompile = (shader) => {
      shader.uniforms.fronts = fronts;
      shader.vertexShader =
        "attribute float order; attribute float head; uniform vec2 fronts; varying float vGlow;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\nvGlow = head * ${LIT};`);
      shader.fragmentShader = "varying float vGlow;\n" + shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= vGlow * 2.2;");
    };
    this.posts = new InstancedMesh(lamp(), metal, LAMPS);
    this.posts.geometry.setAttribute("order", order());
    const light = new ShaderMaterial({
      uniforms: { fronts, tint: { value: new Color(GLOW) }, strength: { value: POOL.strength } },
      vertexShader: `attribute float order; uniform vec2 fronts; varying vec2 st; varying float lit;
        void main() {
          st = uv * 2. - 1.;
          lit = ${LIT};
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `uniform vec3 tint; uniform float strength; varying vec2 st; varying float lit;
        void main() {
          float a = smoothstep(1., 0., length(st));
          gl_FragColor = vec4(tint, a * a * lit * strength);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    this.pools = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), light, LAMPS);
    this.pools.geometry.setAttribute("order", order());
    const m = new Matrix4();
    for (let i = 0; i < LAMPS; i++) {
      const { x, y } = lampAt(i);
      this.posts.setMatrixAt(i, m.makeTranslation(x, 0, y));
      this.pools.setMatrixAt(i, m.makeScale(POOL.r * 2, 1, POOL.r * 2).setPosition(x, POOL.lift, y));
    }
    this.posts.frustumCulled = this.pools.frustumCulled = false;
    // (over the board's print, its lettering and the room's own light and shade on it: room.ts)
    this.pools.renderOrder = -3;
    this.pools.visible = false;
    scene.add(this.posts, this.pools);
  }

  /** A frame: how far on the room's lamp is (0 by day, 1 at night), and the time since the last. */
  update(lamp: number, dt: number): void {
    if (!this.wave.step(lamp, dt)) return;
    this.fronts.value.set(this.wave.on, this.wave.out);
    // (by day the pools aren't drawn at all)
    this.pools.visible = this.wave.on > 0;
  }

  /** How many times anything was sent to the graphics card (for tests). */
  get sent(): number {
    return this.wave.sent;
  }
}
