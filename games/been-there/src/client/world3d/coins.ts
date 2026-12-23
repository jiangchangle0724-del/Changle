// Money changes hands on the board: when one team pays another, coins leave the payer's traveler at
// chest height and arc over the board to the receiver's, one after another, turning as they fly; to
// or from the bank they fall into or rise from the treasure chest in the middle. One instanced draw for every
// coin in the air, made once: none flying, nothing is drawn and nothing sent to the graphics card.
import { Color, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";

/** The most coins in the air at once: more wanted are not thrown, the pool never grows. */
export const MOST = 48;
/** One coin leaves this long after the one before (s), and is this long in the air. */
export const GAP_S = 0.07;
export const AIR_S = 0.6;
/** How far to a side of the straight line a coin may fly (board units), so they don't fly in a file. */
export const SPREAD = 12;
/** A coin: big for the board it flies over, as a game's coins are, so a phone shows it as a coin. */
const COIN = { r: 7, thick: 1.8 };

/** How many coins a payment throws: four for a small one, two more for every $150, twelve at most. */
export const coinsFor = (amount: number) => Math.min(12, 4 + 2 * Math.floor(Math.max(0, amount) / 150));

/** How long a payment of `n` coins takes from its first coin leaving to its last landing (s). */
export const lasts = (n: number) => (n - 1) * GAP_S + AIR_S;

/** How far to the side coin `k` flies: each its own way, the same every time (tests). */
export const sideOf = (k: number, seed: number) => (((k * 0.618 + seed * 0.371) % 1) - 0.5) * 2 * SPREAD;

/** Where coin `k` is, `t` seconds after its payment began, between two ends: null before it leaves
 * and after it lands. It starts at `from`, ends at `to`, is highest half way (`top` above the higher
 * end), and bows to a side by its own amount. */
export function coinAt(k: number, t: number, from: Vector3, to: Vector3, top: number, seed: number, out: Vector3): Vector3 | null {
  const u = (t - k * GAP_S) / AIR_S;
  if (u < 0 || u >= 1) return null;
  const bow = 4 * u * (1 - u);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const far = Math.hypot(dx, dz) || 1;
  const side = sideOf(k, seed) * bow;
  // (a straight line between the two heights, and an arc over it that clears the higher end by `top`)
  const base = from.y + (to.y - from.y) * u;
  const over = Math.max(from.y, to.y) + top - (from.y + to.y) / 2;
  return out.set(from.x + dx * u + (-dz / far) * side, base + over * bow, from.z + dz * u + (dx / far) * side);
}

/** An end of a payment: where it is now, written into `out` (a traveler's chest, or the bank). */
export type End = (out: Vector3) => Vector3;

interface Payment {
  from: End;
  to: End;
  n: number;
  top: number;
  seed: number;
  t: number;
  landed: number;
  onLand?: (last: boolean, at: Vector3) => void;
}

export class Coins {
  readonly mesh: InstancedMesh<CylinderGeometry, MeshStandardMaterial>;
  /** How many times the coins were sent to the graphics card (for tests). */
  sent = 0;
  /** How many have landed since the start (for tests). */
  landed = 0;
  private list: Payment[] = [];
  private a = new Vector3();
  private b = new Vector3();
  private p = new Vector3();
  private s = new Vector3(1, 1, 1);
  private q = new Quaternion();
  private spin = new Quaternion();
  private axis = new Vector3();
  private m = new Matrix4();

  constructor(color = "#e9b949") {
    const c = new Color(color);
    // (gold that still reads at night: a little of its own colour given off)
    const material = new MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.75, emissive: c, emissiveIntensity: 0.3 });
    this.mesh = new InstancedMesh(new CylinderGeometry(COIN.r, COIN.r, COIN.thick, 14), material, MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  /** How many coins are spoken for: in the air, or still to leave. */
  get out(): number {
    return this.list.reduce((n, p) => n + p.n - p.landed, 0);
  }
  /** How many are in the air now. */
  get flying(): number {
    return this.mesh.count;
  }

  /** A payment of `n` coins begins: as many of them as the pool has left (0: none thrown).
   * `top`: how far over the higher end the arc goes. `onLand`: as each coin lands. */
  pay(from: End, to: End, n: number, top: number, seed: number, onLand?: Payment["onLand"]): number {
    const got = Math.max(0, Math.min(n, MOST - this.out));
    if (got) this.list.push({ from, to, n: got, top, seed, t: 0, landed: 0, onLand });
    return got;
  }

  /** A frame. */
  update(dt: number): void {
    if (!this.list.length) return;
    let n = 0;
    for (const pay of this.list) {
      pay.t += dt;
      const from = pay.from(this.a);
      const to = pay.to(this.b);
      // (those whose time in the air is up have landed, in order)
      while (pay.landed < pay.n && pay.t >= pay.landed * GAP_S + AIR_S) {
        pay.landed++;
        this.landed++;
        pay.onLand?.(pay.landed === pay.n, to);
      }
      for (let k = pay.landed; k < pay.n; k++) {
        const at = coinAt(k, pay.t, from, to, pay.top, pay.seed, this.p);
        if (!at) continue;
        // (turning over as it flies, about the line across its path, each from its own start)
        const u = (pay.t - k * GAP_S) / AIR_S;
        this.axis.set(to.z - from.z, 0, from.x - to.x).normalize();
        if (!this.axis.lengthSq()) this.axis.set(1, 0, 0);
        this.q.setFromAxisAngle(this.axis, u * Math.PI * 4 + k * 1.3);
        this.spin.setFromAxisAngle(this.axis.set(0, 1, 0), k * 0.9);
        this.mesh.setMatrixAt(n++, this.m.compose(at, this.q.multiply(this.spin), this.s));
      }
    }
    this.list = this.list.filter((p) => p.landed < p.n);
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.sent++;
  }
}
