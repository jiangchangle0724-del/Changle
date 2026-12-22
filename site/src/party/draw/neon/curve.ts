/*
 * A drawn line as short straight pieces. The finger's points are joined by curves through the middle
 * of each pair (a quick circle stays round); every renderer of a drawing works from these pieces, so a
 * line has the same shape on the board, in a replay, on the street and in the saved picture.
 * Everything here is in board units: 0..1 of the board's width.
 */

/** the longest a piece may be, and how far one may stray from the true curve */
const STEP = 0.012;
const FLAT = 0.0006;

/** Turns points into the line's corners as they come in, so a line can grow under a finger. */
export class Tracer {
  /** the corners so far: x, y, x, y… */
  readonly v: number[] = [];
  private n = 0;
  private px = 0;
  private py = 0;
  private mx = 0;
  private my = 0;

  push(x: number, y: number) {
    if (this.n === 0) {
      this.v.push(x, y);
      this.mx = x;
      this.my = y;
    } else {
      const hx = (this.px + x) / 2;
      const hy = (this.py + y) / 2;
      if (this.n === 1) this.line(hx, hy);
      else this.bend(this.px, this.py, hx, hy);
      this.mx = hx;
      this.my = hy;
    }
    this.px = x;
    this.py = y;
    this.n++;
  }

  /** The last half step, from the middle of the last two points to the last one (null: a single point). */
  tail(): [number, number, number, number] | null {
    return this.n > 1 ? [this.mx, this.my, this.px, this.py] : null;
  }

  /** The line is finished: its last half step becomes part of it. */
  end() {
    if (this.n > 1) this.line(this.px, this.py);
  }

  private line(x: number, y: number) {
    const k = Math.max(1, Math.ceil(Math.hypot(x - this.mx, y - this.my) / STEP));
    for (let i = 1; i <= k; i++) this.v.push(this.mx + ((x - this.mx) * i) / k, this.my + ((y - this.my) * i) / k);
  }

  private bend(cx: number, cy: number, x: number, y: number) {
    const ax = this.mx;
    const ay = this.my;
    const stray = Math.hypot(ax - 2 * cx + x, ay - 2 * cy + y) / 4;
    const long = Math.hypot(cx - ax, cy - ay) + Math.hypot(x - cx, y - cy);
    const k = Math.min(64, Math.max(1, Math.ceil(Math.max(Math.sqrt(stray / FLAT), long / STEP))));
    for (let i = 1; i <= k; i++) {
      const t = i / k;
      const u = 1 - t;
      this.v.push(u * u * ax + 2 * u * t * cx + t * t * x, u * u * ay + 2 * u * t * cy + t * t * y);
    }
  }
}

/** A whole line's corners at once. */
export function trace(p: readonly number[]): number[] {
  const t = new Tracer();
  for (let i = 0; i + 1 < p.length; i += 2) t.push(p[i], p[i + 1]);
  t.end();
  return t.v;
}

/** How far a point is from a piece (squared). */
export function away2(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const h = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
  const ex = x - ax - dx * h;
  const ey = y - ay - dy * h;
  return ex * ex + ey * ey;
}
