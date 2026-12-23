// The teachers' fingers: how far each joint bends for each shape a hand makes (hands.ts says which move
// wants which), and where that puts the fingertips, so they too stay out of hips and cheeks.
import { Quaternion, Vector3 } from "three";
import type { Joint } from "./suit";

export type Grip = "open" | "flat" | "easy" | "fist" | "point" | "thumb" | "vee" | "hold" | "heart";
export const FINGERS = ["index", "middle", "ring", "little", "thumb"] as const;

/** each finger's three bends, then how far it spreads (radians; +: towards the thumb) */
type Bend = [number, number, number, number];
const row = (i: Bend, m: Bend, r: Bend, l: Bend, t: Bend): readonly Bend[] => [i, m, r, l, t];
const IN: Bend = [1.42, 1.72, 1.05, 0];
export const GRIPS: Record<Grip, readonly Bend[]> = {
  open: row([0.06, 0.12, 0.08, 0.10], [0.04, 0.12, 0.08, 0.02], [0.08, 0.15, 0.10, -0.06], [0.10, 0.18, 0.12, -0.14], [-0.10, 0.06, 0.06, 0]),
  flat: row([0.02, 0.05, 0.04, -0.05], [0.02, 0.05, 0.04, 0], [0.02, 0.06, 0.04, 0.04], [0.04, 0.08, 0.06, 0.10], [0.18, 0.10, 0.05, 0]),
  easy: row([0.32, 0.44, 0.24, 0.03], [0.40, 0.54, 0.28, 0], [0.46, 0.60, 0.32, 0], [0.50, 0.62, 0.34, -0.03], [0.16, 0.24, 0.20, 0]),
  fist: row(IN, IN, IN, [1.38, 1.66, 1.0, 0.06], [0.62, 0.80, 0.72, 0]),
  point: row([-0.04, 0.03, 0.02, 0], IN, IN, [1.38, 1.66, 1.0, 0.06], [0.58, 0.78, 0.70, 0]),
  thumb: row(IN, IN, IN, [1.38, 1.66, 1.0, 0.06], [-0.42, -0.12, -0.10, 0]),
  vee: row([-0.02, 0.04, 0.03, 0.17], [-0.02, 0.04, 0.03, -0.15], [1.38, 1.70, 1.05, 0], [1.34, 1.62, 1.0, 0.06], [0.66, 0.84, 0.70, 0]),
  // (half a heart: the fingers come over and down to meet the other hand's, the thumb comes across below)
  heart: row([0.62, 0.98, 0.62, -0.02], [0.64, 1.0, 0.62, 0], [0.66, 1.02, 0.62, 0.02], [0.68, 1.02, 0.62, 0.06], [0.52, -0.16, -0.10, 0.30]),
  hold: row([0.30, 0.34, 0.20, 0.10], [0.34, 0.38, 0.22, 0.02], [0.38, 0.42, 0.24, -0.05], [0.40, 0.46, 0.26, -0.12], [-0.22, 0.14, 0.12, 0]),
};

/** a hand's points to keep out of things: which, and how thick */
export const POINTS = 11;

const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);

/** One hand's finger bones, bent. */
export class Fingers {
  /** each of the 15 bones' turn in its parent, now */
  readonly turns: Quaternion[] = Array.from({ length: 15 }, () => new Quaternion());
  /** x, y, z, how thick, for the solver (in the hand's own frame) */
  readonly points = new Float64Array(POINTS * 4);
  private readonly bends = new Float64Array(20);
  private readonly rest: { at: Vector3; turn: Quaternion }[] = [];
  private readonly q = { a: new Quaternion(), b: new Quaternion(), w: new Quaternion() };
  private readonly v = new Vector3();
  private readonly tip: number[] = [];
  private fresh = true;

  /** `joints`: the suit's; `hand`: this hand's bone */
  constructor(
    joints: readonly Joint[],
    private readonly side: "R" | "L",
    private readonly palm: number,
  ) {
    const get = (n: string) => joints.find((j) => j.name === n + side)!;
    const local = (n: string, p: string) => {
      const a = get(n), b = get(p);
      const bi = new Quaternion(...b.turn).invert();
      return { at: new Vector3(...a.at).sub(new Vector3(...b.at)).applyQuaternion(bi), turn: bi.multiply(new Quaternion(...a.turn)) };
    };
    for (const f of FINGERS) {
      for (let k = 0; k < 3; k++) this.rest.push(local(`${f}${k}`, k ? `${f}${k - 1}` : "hand"));
      // (the last bone is about as long as the one before it is, less a fifth)
      this.tip.push(this.rest[this.rest.length - 1]!.at.length() * (f === "thumb" ? 0.70 : 0.62));
    }
  }

  /** Towards this shape: k 1 at once. */
  to(g: Grip, k: number) {
    if (this.fresh) k = 1;
    this.fresh = false;
    const want = GRIPS[g];
    const s = this.side === "R" ? 1 : -1;
    const P = this.points;
    for (let f = 0; f < 5; f++) {
      const w = this.q.w.identity();
      const p = this.v.set(0, 0, 0);
      for (let j = 0; j < 3; j++) {
        const i = f * 4 + j;
        this.bends[i]! += (want[f]![j]! - this.bends[i]!) * k;
        if (j === 0) this.bends[f * 4 + 3]! += (want[f]![3]! - this.bends[f * 4 + 3]!) * k;
        const r = this.rest[f * 3 + j]!;
        const t = this.turns[f * 3 + j]!.copy(r.turn);
        if (j === 0) t.multiply(this.q.b.setFromAxisAngle(Z, s * this.bends[f * 4 + 3]!));
        t.multiply(this.q.a.setFromAxisAngle(X, -this.bends[i]!));
        p.add(TMP.copy(r.at).applyQuaternion(w));
        if (j === 1 && f < 2) this.put(8 + f, p, 0.0105);
        w.multiply(t);
      }
      p.add(TMP.set(0, -this.tip[f]!, 0).applyQuaternion(w));
      this.put([4, 3, 5, 6, 7][f]!, p, f === 4 ? 0.0095 : 0.0078);
    }
    // the palm: the two outer knuckles, and its middle
    P.set([s * 0.028, -0.090, 0, this.palm], 0);
    P.set([s * -0.032, -0.082, 0, this.palm], 4);
    P.set([0, -0.058, 0, this.palm], 8);
    P.set([0, -0.030, 0, this.palm + 0.004], 40);
  }

  private put(i: number, p: Vector3, r: number) {
    this.points[i * 4] = p.x;
    this.points[i * 4 + 1] = p.y;
    this.points[i * 4 + 2] = p.z;
    this.points[i * 4 + 3] = r;
  }
}
const TMP = new Vector3();
