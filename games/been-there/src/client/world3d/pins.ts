// A pin in every place a team owns, as a traveler marks a map: a ball-headed pin in the owner's colour
// stuck in at the rim of the space, beside its name. It comes down into the board when the place is
// bought, is pulled and another put in when the place changes hands, and lies flat, its colour gone,
// while the place is mortgaged. The 2D board's own mark (the chip with the team's letter) stays where
// it is: the pin is what stands up.
import { Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from "three";

export interface OwnerIn {
  /** Which space. */
  at: number;
  /** Where the pin goes in (board units, the table unturned), and the space's angle (radians, from
   * the board's middle), for which way it leans. */
  x: number;
  y: number;
  angle: number;
  /** The owner's colour. */
  color: string;
  /** Mortgaged: the pin lies flat. */
  down: boolean;
}

/** The pin (board units: a unit is 0.6 mm): its head's radius, its needle's length above the board. */
const HEAD = 10;
const NEEDLE = 30;
/** Put in: this long (s), from this high. Pulled: this long. Laid flat or stood up again: this long. */
const IN = 0.42;
const DROP = 110;
const OUT = 0.24;
const LAY = 0.35;
const MOST = 48;

interface Pin {
  at: number;
  x: number;
  y: number;
  angle: number;
  color: Color;
  /** 0 just put in, to 1 standing. */
  into: number;
  /** 0 standing, to 1 flat (mortgaged). */
  flat: number;
  down: boolean;
  /** Being pulled: 0 to 1, then gone. */
  out: number;
  pulled: boolean;
  /** It has struck the board (put in while watching: sparks fly off it, sparks.ts). */
  struck: boolean;
}

/** How far in (of `into`) a pin coming down meets the board. */
const STRIKES = 0.58;

const UP = new Vector3(0, 1, 0);
const GREY = new Color("#8d8a9c");
const outBack = (p: number) => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);

/** How much of its own colour a pin's head glows with when the room's lamp is `night` on (0 by day,
 * 1 at night): a third of it at full night, so who owns what stays readable in the dark; less as it
 * is laid flat, and none once it lies there (mortgaged). The heads' program does this same sum. */
export const headGlow = (night: number, flat: number) => (night * (1 - flat)) / 3;

export class Pins {
  root = new Group();
  private heads: InstancedMesh;
  private needles: InstancedMesh;
  private pins: Pin[] = [];
  private first = true;
  private m = new Matrix4();
  private q = new Quaternion();
  private lean = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();
  private axis = new Vector3();
  private c = new Color();
  /** How far on the room's lamp is, and how upright each pin stands (1, to 0 lying flat): headGlow. */
  private dark = { value: 0 };
  private up = new InstancedBufferAttribute(new Float32Array(MOST), 1);
  /** Pins that have just struck the board, for whoever takes them (main.ts: sparks off each). */
  hits: { x: number; y: number; color: Color }[] = [];

  constructor() {
    this.heads = new InstancedMesh(new SphereGeometry(HEAD, 16, 12), new MeshStandardMaterial({ roughness: 0.22, metalness: 0 }), MOST);
    this.needles = new InstancedMesh(new CylinderGeometry(1.3, 0.5, NEEDLE, 6, 1, false).translate(0, NEEDLE / 2, 0), new MeshStandardMaterial({ color: "#c9ccd6", roughness: 0.3, metalness: 0.85 }), MOST);
    this.up.setUsage(DynamicDrawUsage);
    this.heads.geometry.setAttribute("up", this.up);
    const dark = this.dark;
    (this.heads.material as MeshStandardMaterial).onBeforeCompile = (shader) => {
      shader.uniforms.night = dark;
      shader.vertexShader = "attribute float up; varying float vUp;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = up;");
      shader.fragmentShader =
        "uniform float night; varying float vUp;\n" + shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = diffuseColor.rgb * (night * vUp / 3.0);");
    };
    for (const im of [this.heads, this.needles]) {
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.count = 0;
      im.castShadow = true;
      im.frustumCulled = false;
    }
    // (the heads have their colours' store from the start: getting it with the first pin made the
    // heads' drawing programs anew right then, the page held up as the first place was bought)
    this.heads.setColorAt(0, this.c.set("#ffffff"));
    this.root.add(this.heads, this.needles);
  }

  /** The room's lamp (room.ts: 0 by day, 1 at night): one number, nothing sent with it. */
  night(lamp: number): void {
    this.dark.value = lamp;
  }
  /** For tests: how much of its colour each head glows with now. */
  glows(): number[] {
    return Array.from({ length: this.heads.count }, (_, i) => headGlow(this.dark.value, 1 - this.up.getX(i)));
  }

  /** Something is still moving (the scene isn't at rest). */
  get busy(): boolean {
    return this.pins.some((p) => p.into < 1 || p.pulled || (p.down ? p.flat < 1 : p.flat > 0));
  }

  /** Every pin stands where it was last sent to the graphics card. */
  private settled = false;
  /** How many times the pins were sent to the graphics card (for tests). */
  sent = 0;

  /** A frame: who owns what now (`dt` seconds since the last). */
  update(list: OwnerIn[], dt: number): void {
    const now = new Map(list.map((o) => [o.at, o]));
    let changed = false;
    // Pins whose place has no owner now, or another: pulled.
    for (const p of this.pins) {
      const o = now.get(p.at);
      if (!p.pulled && (!o || !this.c.set(o.color).equals(p.color))) {
        p.pulled = true;
        changed = true;
      }
    }
    // Places with no pin standing for their owner: one put in (all at once, already in, on the first
    // look at a board: only what's bought while watching comes down).
    for (const o of list) {
      const has = this.pins.find((p) => p.at === o.at && !p.pulled);
      if (has) {
        if (has.down !== o.down) changed = true;
        has.down = o.down;
        continue;
      }
      if (this.pins.length >= MOST) continue;
      changed = true;
      this.pins.push({ at: o.at, x: o.x, y: o.y, angle: o.angle, color: new Color(o.color), into: this.first ? 1 : 0, flat: this.first && o.down ? 1 : 0, down: o.down, out: 0, pulled: false, struck: this.first });
    }
    this.first = false;
    // (nothing bought, sold or mortgaged, and no pin on its way: what the graphics card has is right.
    // It used to be sent again every frame, three buffers of it)
    if (this.settled && !changed && !this.busy) return;
    let n = 0;
    for (const p of this.pins) {
      if (p.pulled) p.out = Math.min(1, p.out + dt / OUT);
      else {
        p.into = Math.min(1, p.into + dt / IN);
        if (!p.struck && p.into >= STRIKES) {
          p.struck = true;
          this.hits.push({ x: p.x, y: p.y, color: p.color });
        }
        p.flat = Math.max(0, Math.min(1, p.flat + ((p.down ? 1 : -1) * dt) / LAY));
      }
      // It leans a little outward (about the rim's own line there), each its own way; flat, it has
      // fallen over along the rim (about the line out from the middle).
      const sway = ((p.at * 37) % 11) / 11 - 0.5;
      this.axis.set(Math.sin(p.angle), 0, -Math.cos(p.angle));
      this.lean.setFromAxisAngle(this.axis, 0.2 + sway * 0.16);
      this.q.setFromAxisAngle(UP, sway * 0.9).premultiply(this.lean);
      if (p.flat > 0) {
        this.axis.set(Math.cos(p.angle), 0, Math.sin(p.angle));
        this.q.premultiply(this.lean.setFromAxisAngle(this.axis, p.flat * 1.28));
      }
      // (down into the board from above, a little past and back; pulled, straight up and away)
      const drop = (1 - outBack(p.into)) * DROP + p.out * p.out * 90;
      const size = 1 - p.out * p.out;
      this.s.setScalar(Math.max(0.001, size));
      this.p.set(p.x, drop, p.y);
      this.needles.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
      this.p.set(0, NEEDLE + HEAD * 0.7, 0).applyQuaternion(this.q).multiplyScalar(size);
      this.p.x += p.x;
      this.p.y += drop;
      this.p.z += p.y;
      this.heads.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
      this.heads.setColorAt(n, this.c.copy(p.color).lerp(GREY, p.flat * 0.8));
      this.up.setX(n, 1 - p.flat);
      n++;
    }
    this.pins = this.pins.filter((p) => p.out < 1);
    this.heads.count = this.needles.count = n;
    this.heads.instanceMatrix.needsUpdate = this.needles.instanceMatrix.needsUpdate = true;
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
    this.up.needsUpdate = true;
    this.sent++;
    this.settled = !this.busy;
  }

  /** For tests: each pin now. */
  debug(): { at: number; color: string; standing: boolean; flat: boolean }[] {
    return this.pins.filter((p) => !p.pulled).map((p) => ({ at: p.at, color: `#${p.color.getHexString()}`, standing: p.into >= 1, flat: p.flat >= 1 }));
  }
}
