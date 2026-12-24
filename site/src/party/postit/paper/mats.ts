import { Paper, type Sheet, type Vec3 } from "./engine";
import { resting } from "./peel";

/**
 * The table two people sit at, face to face: a sheet of paper each, the one's upside down to the other. They lie
 * still, one corner turned up, and jump a little when a note is slapped down on them. Without WebGL there is nothing
 * here: the halves are plain paper then (board.css).
 */
export type Spread = { w: number; h: number; /** the strip between the two */ band: number; /** next to each other, not across */ beside: boolean; /** the far one is turned round */ facing: boolean };

const COMES_MS = 460;
/** the far one follows the near one */
const LATER_MS = 110;

export class Mats {
  private paper: Paper;
  private at: Spread | null = null;
  /** how far each is off its rest: 1 as a note lands */
  private jolt: [number, number] = [0, 0];
  /** when they started to come in from both ends (0: they lie there) */
  private came = 0;
  private raf = 0;
  private last = 0;

  static on(canvas: HTMLCanvasElement, colors: [Vec3, Vec3], still: boolean): Mats | null {
    const paper = Paper.on(canvas);
    return paper && new Mats(paper, colors, still);
  }
  private constructor(
    paper: Paper,
    private colors: [Vec3, Vec3],
    private still: boolean,
  ) {
    this.paper = paper;
    paper.onRestore = () => this.draw();
  }

  lay(at: Spread) {
    this.at = at;
    this.paper.resize(at.w, at.h);
    this.draw();
  }

  /** Laid down, one from each end of the table. */
  come() {
    if (this.still) return;
    this.came = performance.now();
    this.wake();
  }

  /** Something landed on this one. */
  slap(side: 0 | 1) {
    if (this.still) return;
    this.jolt[side] = 1;
    this.wake();
  }

  private wake() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  end() {
    cancelAnimationFrame(this.raf);
    this.paper.end();
  }

  private frame = (now: number) => {
    const dt = Math.min(50, now - this.last);
    this.last = now;
    this.jolt = this.jolt.map((j) => (j < 0.01 ? 0 : j * Math.exp(-dt / 130))) as [number, number];
    if (this.came && now - this.came > COMES_MS + LATER_MS) this.came = 0;
    this.draw(now);
    this.raf = this.came || this.jolt.some(Boolean) ? requestAnimationFrame(this.frame) : 0;
  };

  private draw(now = performance.now()) {
    if (!this.at) return;
    const { w, h, band, beside, facing } = this.at;
    const [sw, sh] = beside ? [(w - band) / 2, h] : [w, (h - band) / 2];
    const things: Parameters<Paper["draw"]>[0] = [];
    for (const n of [0, 1] as const) {
      const far = n === 1;
      const out = far ? 1 : -1;
      // (still on its way: that much further out, and a little askew)
      const t = this.came ? Math.max(0, Math.min(1, (now - this.came - (far ? LATER_MS : 0)) / COMES_MS)) : 1;
      const off = Math.pow(1 - t, 3);
      const x = beside ? out * ((band + sw) / 2 + off * sw * 1.1) : 0;
      const y = beside ? 0 : out * ((band + sh) / 2 + off * sh * 1.1);
      const base: Sheet = { w: sw, h: sh, x, y, rz: (far && facing && !beside ? Math.PI : 0) + off * 0.09, paper: this.colors[n], lamp: 0.34 };
      const lying = resting(sw, sh, this.jolt[n] * 5 + off * 6);
      const c = lying.curl!;
      // the next sheet down shows under the corner that is turned up
      things.push({ sheet: { ...base, cast: { dx: c.dx, dy: c.dy, at: c.at, soft: c.r * 1.1, dark: 0.44 } } }, { sheet: { ...base, ...lying } });
    }
    this.paper.draw(things);
  }
}
