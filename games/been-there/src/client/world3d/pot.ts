// What lies at the Transit Lounge (休息室奖池, engine/fortune.ts): gold coins in stacks on its space, more of them
// the more there is, and a sign behind them that says how much. What a team pays the bank in taxes, fines and
// cards flies there and drops onto it; whoever comes to the lounge takes it all, and only the bank's own
// share is left. One instanced draw for the coins, one small board for the sign.
import { CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const { PI, abs, cos, exp, max, min, round, sin } = Math;

/** A coin of the heap, and how many there can be: one for every $25, so $100 is a handful and the most the eye counts. */
const COIN = { r: 8.4, thick: 3 };
export const MOST_IN = 64;
export const coinsIn = (amount: number): number => (amount <= 0 ? 0 : min(MOST_IN, max(3, round(amount / 25))));

/** The stacks: where each stands (board units from the heap's middle, +z toward the viewer), and its share of the coins. */
const STACKS: [x: number, z: number, share: number][] = [
  [0, -4, 1.7],
  [17.5, -2, 1.15],
  [-17, 0, 1.3],
  [8, 12.5, 0.8],
  [-9.5, 13, 0.65],
  [25, 13, 0.45],
  [-26, 14, 0.5],
];
/** Which stack each coin goes on, and how high: the one that's lowest for its share, always the same. */
const PLACES = (() => {
  const high = STACKS.map(() => 0);
  return Array.from({ length: MOST_IN }, (_, i) => {
    let k = 0;
    STACKS.forEach(([, , share], j) => {
      if ((high[j] + 1) / share < (high[k] + 1) / STACKS[k][2] - 1e-9) k = j;
    });
    const n = high[k]++;
    // (none quite over the one below it)
    return { k, n, dx: 1.1 * sin(i * 2.7), dz: 1.1 * cos(i * 1.9), turn: i * 1.3 };
  });
})();

/** How long after the room says so the heap grows: the coins that bring it are in the air (coins.ts: 0.6 s and a little). */
const LATE = 0.72;
/** One coin drops this long after the one before it, and is this long in the air (s), from so high. */
const DROP = { each: 0.045, air: 0.3, from: 95 };

/** The sign: this much bigger than it's made, and its middle so high. */
const SIGN = { big: 1.45, high: 44 };

const UP = new Vector3(0, 1, 0);

export class Pot {
  readonly root = new Group();
  private coins: InstancedMesh;
  private sign = new Group();
  private face: { cv: HTMLCanvasElement; tex: CanvasTexture };
  private said = -1;
  private amount = -1;
  private took = 0;
  /** What the heap is growing to, and when it may start (s). */
  private next: { amount: number; at: number } | null = null;
  /** When each coin landed or is to (s); how many there are; and how many are leaving, since when. */
  private born: number[] = [];
  private gone: { n: number; at: number } | null = null;
  private clock = 0;
  private bump = 0;
  private m = new Matrix4();
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();

  constructor(gold: string, private readonly font: string) {
    const c = new Color(gold);
    this.coins = new InstancedMesh(new CylinderGeometry(COIN.r, COIN.r, COIN.thick, 20), new MeshStandardMaterial({ color: c, roughness: 0.34, metalness: 0.7, emissive: c, emissiveIntensity: 0.22 }), MOST_IN);
    this.coins.castShadow = this.coins.receiveShadow = true;
    this.coins.frustumCulled = false;
    this.coins.count = 0;
    const cv = document.createElement("canvas");
    cv.width = 320;
    cv.height = 128;
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    this.face = { cv, tex };
    const board = new Mesh(new RoundedBoxGeometry(68, 29, 5, 2, 2.4), new MeshStandardMaterial({ color: "#f0c04f", roughness: 0.35, metalness: 0.5 }));
    board.castShadow = true;
    const front = new Mesh(new PlaneGeometry(63, 25.2), new MeshStandardMaterial({ map: tex, color: "#4a4a52", roughness: 1, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.72 }));
    // (mostly by its own light: leaning back as it does, the window's would wash it pale from across the board)
    (front.material as MeshStandardMaterial).envMapIntensity = 0;
    front.position.z = 2.7;
    this.sign.add(board, front);
    this.root.add(this.coins, this.sign);
    this.root.visible = false;
  }

  /** Where money flies to and from: the top of the heap. */
  top(out: Vector3): Vector3 {
    return out.set(this.root.position.x, 22, this.root.position.z);
  }

  private write(amount: number) {
    if (amount === this.said) return;
    this.said = amount;
    const { cv, tex } = this.face;
    const c = cv.getContext("2d")!;
    c.fillStyle = "#26204d";
    c.fillRect(0, 0, 320, 128);
    c.fillStyle = "#ffd873";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const text = `$${amount.toLocaleString("en-US")}`;
    let px = 92;
    do c.font = `800 ${px}px ${this.font}`;
    while (c.measureText(text).width > 292 && (px -= 4) > 30);
    c.fillText(text, 160, 68);
    tex.needsUpdate = true;
  }

  /**
   * A frame: `pot` (where its space is, board units, what lies there, and which time it was last taken; null: this
   * game has none), `yaw`: which way the viewer is, `still`: nothing falls or jumps. True while something of it moves.
   */
  update(pot: { x: number; y: number; amount: number; took: number } | null, yaw: number, dt: number, still: boolean): boolean {
    this.root.visible = !!pot;
    if (!pot) {
      this.amount = -1;
      return false;
    }
    this.clock += dt;
    const s = this.clock;
    this.root.position.set(pot.x, 0, pot.y);
    this.root.rotation.y = yaw;
    if (pot.amount !== this.amount || pot.took !== this.took) {
      const first = this.amount < 0;
      // (the bank's own share alone, taken, is what lies there again at once: the sum says nothing of it)
      const less = pot.took !== this.took;
      this.amount = pot.amount;
      this.took = pot.took;
      if (first || still) {
        this.born = Array.from({ length: coinsIn(pot.amount) }, () => -9);
        this.write(pot.amount);
      } else if (less) {
        // (taken: off the top, quickly; what's left is the bank's own, dropped there afresh)
        this.gone = { n: this.born.length, at: s };
        this.born = [];
        this.next = { amount: pot.amount, at: s + 1.1 };
        this.bump = s;
      } else this.next = { amount: pot.amount, at: s + LATE };
    }
    if (this.next && s >= this.next.at) {
      const n = coinsIn(this.next.amount);
      const from = this.born.length;
      for (let i = this.born.length; i < n; i++) this.born.push(s + DROP.air + (i - from) * DROP.each);
      this.write(this.next.amount);
      this.next = null;
      this.bump = s;
    }
    let n = 0;
    let busy = !!this.next;
    const put = (i: number, y: number, k: number) => {
      const at = PLACES[i];
      const [x, z] = STACKS[at.k];
      this.p.set(x + at.dx, 0.4 + (at.n + 0.5) * COIN.thick + y, z + at.dz);
      this.q.setFromAxisAngle(UP, at.turn);
      this.coins.setMatrixAt(n++, this.m.compose(this.p, this.q, this.s.setScalar(max(1e-4, k))));
    };
    if (this.gone) {
      const t = s - this.gone.at;
      for (let i = 0; i < this.gone.n; i++) {
        // (the last one in goes first)
        const u = (t - (this.gone.n - 1 - i) * 0.012) / 0.24;
        if (u < 1) put(i, u > 0 ? 46 * u * u : 0, u > 0 ? 1 - u * u : 1);
      }
      busy = true;
      if (t > 0.24 + this.gone.n * 0.012) this.gone = null;
    } else
      this.born.forEach((at, i) => {
        const t = s - at;
        if (t < 0.5) busy = true;
        if (t < -DROP.air) return;
        const fall = t < 0 ? DROP.from * (1 - (1 + t / DROP.air) ** 2) : t < 0.5 ? abs(sin(t * 17)) * 5 * exp(-t * 9) : 0;
        put(i, fall, 1);
      });
    this.coins.count = n;
    this.coins.instanceMatrix.needsUpdate = true;
    // The sign stands behind them, leaning back to the viewer, and gives a hop as the sum changes.
    const age = this.bump ? s - this.bump : 9;
    const hop = !still && age < 1 ? exp(-age * 5) * sin(age * 19) : 0;
    if (age < 1) busy = true;
    this.sign.position.set(0, SIGN.high + 9 * max(0, hop), -21);
    this.sign.rotation.x = -0.5;
    this.sign.scale.set(SIGN.big * (1 + 0.12 * hop), SIGN.big * (1 - 0.1 * hop), SIGN.big);
    return busy;
  }

  /** (tests) */
  debug() {
    return { amount: this.amount, said: this.said, coins: this.coins.count, at: [round(this.root.position.x), round(this.root.position.z)], leaving: !!this.gone, turn: +(this.root.rotation.y % (2 * PI)).toFixed(2) };
  }
}
