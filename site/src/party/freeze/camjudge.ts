/**
 * The camera judge (手机当裁判, 摄像头裁判) as numbers: who moved, from everyone's outlines.
 *
 * Until Dec 22 it went by joints (a pose model, each person 33 points). In a group that model misses
 * whoever stands close to somebody else (it found two of three, two of four, in our own pictures) and hangs
 * one person's hand on another's arm, so it blamed whoever stood beside the one who moved. The outline
 * model gives every body at once, is a twentieth of the size and takes a fifth of the time.
 *
 * In the first 300 ms of the hold everyone's outlines are kept, at their widest and at their narrowest, and
 * the picture itself. From then on something has moved where
 *   - a point is surely somebody now and was clearly nobody then, or the other way round, or
 *   - it was somebody all along and looks different now (an arm across a chest);
 * and only if the picture has changed there too: an outline can flicker on a coat, the coat doesn't. A
 * piece of that as big as a forearm, twice running, is somebody moving. Whose arm it is: from where it
 * was, the way through the outline to the nearest trunk (where it went may be right across a neighbour).
 * Lights that change colour (it's a party) change the whole room at once, and then only outlines count.
 * Kept apart from the camera so the test can drive it.
 */
export type Box = { x0: number; y0: number; x1: number; y1: number };
/** how far the whole picture has slid since the hold began (steady.ts): a phone in a hand is never quite still */
export type Slide = { x: number; y: number };
/** One look: how surely each point is a person (0 to 255), and how bright it is (0 to 255). */
export type Look = { who: Uint8Array; grey: Float32Array; w: number; h: number };
/** Someone caught, and when: the middle of them across the picture, and the box round them (0 to 1). */
export type Mover = { x: number; box: Box; at: number };

const SURELY = 150;
const MAYBE = 90;
const LEARN_MS = 300;
/** in torso lengths (shoulders to hips): an outline may sway this much; a piece must be this large (torso lengths squared), an inside one twice that; two pieces whose owners are this near are one person's */
const SWAY = 0.09;
const PIECE = 0.055;
const SAME = 0.6;
/** how much a point's brightness must have changed, of 255: at an edge, and in the middle of somebody */
const CHANGED = 13;
const CHANGED_IN = 26;

/** Everything within `r` points of a set one is set (a square brush). */
export function grown(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const across = new Uint8Array(src.length);
  const out = new Uint8Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let n = 0;
    for (let x = 0; x < Math.min(r, w); x++) n += src[row + x];
    for (let x = 0; x < w; x++) {
      if (x + r < w) n += src[row + x + r];
      if (x - r - 1 >= 0) n -= src[row + x - r - 1];
      across[row + x] = n > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < Math.min(r, h); y++) n += across[y * w + x];
    for (let y = 0; y < h; y++) {
      if (y + r < h) n += across[(y + r) * w + x];
      if (y - r - 1 >= 0) n -= across[(y - r - 1) * w + x];
      out[y * w + x] = n > 0 ? 1 : 0;
    }
  }
  return out;
}
/** What is left of an outline with `r` points taken off all round: arms go, trunks and heads stay. */
function pared(on: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const off = new Uint8Array(on.length);
  for (let i = 0; i < on.length; i++) off[i] = on[i] ? 0 : 1;
  const out = grown(off, w, h, r);
  for (let i = 0; i < out.length; i++) out[i] = out[i] ? 0 : 1;
  return out;
}
/**
 * How long people are from shoulders to hips, in points: a body standing up is a bit over three of
 * them. Its height is measured where its trunk is, so arms in the air don't make it taller. 0: nobody there.
 */
export function torsoIn(who: Uint8Array, w: number, h: number): number {
  const on = new Uint8Array(who.length);
  let all = 0;
  let tall = 0;
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < h; y++) if (who[y * w + x] > SURELY) ((on[y * w + x] = 1), n++);
    all += n;
    if (n > tall) tall = n;
  }
  if (all < w * h * 0.008) return 0;
  const r = Math.max(1, Math.round(tall * 0.045));
  const trunk = pared(on, w, h, r);
  let long = 0;
  for (let x = 0; x < w; x++) {
    let top = -1;
    let foot = 0;
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      if (trunk[i] && top < 0) top = y;
      if (on[i]) foot = y;
    }
    if (top >= 0) long = Math.max(long, foot - top + r);
  }
  return (long || tall) * 0.3;
}

/** How bright the room itself is, people left out: a camera changes its exposure as it likes. */
function lightOf(o: Look) {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < o.who.length; i += 3) if (o.who[i] < 40) ((sum += o.grey[i]), n++);
  return n > 50 ? sum / n : 0;
}

/** marks on a point: looks different inside an outline; somebody came; somebody is gone */
const INSIDE = 1;
const CAME = 2;
const GONE = 3;
type Piece = { n: number; gone: number; x0: number; y0: number; x1: number; y1: number };

export function outlineJudge() {
  let ref: { hi: Uint8Array; lo: Uint8Array; grey: Float32Array; w: number; h: number; at: number; n: number; from: Slide; light: number } | null = null;
  let armed = false;
  let caught: Mover[] = [];
  let maybe: Mover[] = [];

  /** the marked points as pieces, those with hardly a gap between them together */
  const pieces = (on: Uint8Array, w: number, h: number, t: number): Piece[] => {
    const c = Math.max(2, Math.round(t * 0.12));
    const cw = Math.ceil(w / c);
    const ch = Math.ceil(h / c);
    const cells = new Uint16Array(cw * ch);
    const left = new Uint16Array(cw * ch);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = on[y * w + x];
        if (!v) continue;
        const k = Math.floor(y / c) * cw + Math.floor(x / c);
        // (a point at an edge counts two, one inside somebody one)
        cells[k] += v === INSIDE ? 1 : 2;
        if (v === GONE) left[k]++;
      }
    const out: Piece[] = [];
    const done = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) {
      if (done[i] || cells[i] < 3) continue;
      const p = { n: 0, gone: 0, x0: w, y0: h, x1: 0, y1: 0 };
      const todo = [i];
      done[i] = 1;
      while (todo.length) {
        const k = todo.pop()!;
        const x = k % cw;
        const y = (k - x) / cw;
        p.n += cells[k];
        p.gone += left[k];
        p.x0 = Math.min(p.x0, x * c);
        p.y0 = Math.min(p.y0, y * c);
        p.x1 = Math.max(p.x1, Math.min(w, (x + 1) * c));
        p.y1 = Math.max(p.y1, Math.min(h, (y + 1) * c));
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            const j = ny * cw + nx;
            if (nx < 0 || ny < 0 || nx >= cw || ny >= ch || done[j] || cells[j] < 3) continue;
            done[j] = 1;
            todo.push(j);
          }
      }
      if (p.n >= Math.max(24, 2 * PIECE * t * t)) out.push(p);
    }
    return out;
  };

  /** Whose piece it is: from what they left behind (else from where they came), through the outlines, the shortest way to a trunk; then that body, head to feet. */
  const whose = (p: Piece, on: Uint8Array, body: Uint8Array, trunk: Uint8Array, w: number, h: number, t: number, at: number): Mover | null => {
    const seen = new Uint8Array(w * h);
    let edge: number[] = [];
    for (const kind of [GONE, CAME, INSIDE]) {
      edge = [];
      for (let y = p.y0; y < p.y1; y++) for (let x = p.x0; x < p.x1; x++) if (on[y * w + x] === kind) edge.push(y * w + x);
      if (edge.length > Math.max(8, t * t * 0.012)) break;
    }
    for (const i of edge) seen[i] = 1;
    let hit = -1;
    for (let steps = 0; edge.length && hit < 0 && steps < t * 3; steps++) {
      const next: number[] = [];
      for (const i of edge) {
        if (trunk[i]) {
          hit = i;
          break;
        }
        const x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
          if (j < 0 || j >= seen.length || seen[j] || !body[j]) continue;
          seen[j] = 1;
          next.push(j);
        }
      }
      if (hit < 0) edge = next;
    }
    // (a piece joined to nobody: a hand cut off by the picture's edge, a flicker)
    if (hit < 0) return null;
    let cx = hit % w;
    const cy = (hit - cx) / w;
    // the middle of the trunk it came to: that one, not the one next to it
    const points: number[] = [hit];
    const mine = new Uint8Array(w * h);
    mine[hit] = 1;
    for (let k = 0; k < points.length; k++) {
      const i = points[k];
      const x = i % w;
      const y = (i - x) / w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= mine.length || mine[j] || !trunk[j] || Math.abs((j % w) - cx) > t * 0.75 || Math.abs(y - cy) > t) continue;
        mine[j] = 1;
        points.push(j);
      }
    }
    for (const wide of [0.75, 0.45, 0.4]) {
      let sum = 0;
      let n = 0;
      for (const i of points) if (Math.abs((i % w) - cx) <= t * wide) ((sum += i % w), n++);
      if (n) cx = sum / n;
    }
    // up to the head and down to the feet
    const x0 = Math.max(0, Math.round(cx - t * 0.22));
    const x1 = Math.min(w, Math.round(cx + t * 0.22) + 1);
    const any = (y: number) => {
      for (let x = x0; x < x1; x++) if (body[y * w + x]) return true;
      return false;
    };
    const gap = Math.max(1, Math.round(t * 0.12));
    let y0 = cy;
    for (let y = cy, miss = 0; y >= 0 && miss <= gap; y--) any(y) ? ((y0 = y), (miss = 0)) : miss++;
    let y1 = cy;
    for (let y = cy, miss = 0; y < h && miss <= gap; y++) any(y) ? ((y1 = y), (miss = 0)) : miss++;
    const own: Box = { x0: (cx - t * 0.55) / w, y0: (y0 - t * 0.08) / h, x1: (cx + t * 0.55) / w, y1: (y1 + 1) / h };
    const part: Box = { x0: (p.x0 - t * 0.12) / w, y0: (p.y0 - t * 0.12) / h, x1: (p.x1 + t * 0.12) / w, y1: (p.y1 + t * 0.12) / h };
    return { x: cx / w, box: over(own, part), at };
  };
  const inside = (b: Box): Box => ({ x0: Math.max(0, b.x0), y0: Math.max(0, b.y0), x1: Math.min(1, b.x1), y1: Math.min(1, b.y1) });
  const over = (a: Box, b: Box): Box => inside({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

  const clear = () => {
    armed = false;
    ref = null;
    caught = [];
    maybe = [];
  };
  return {
    /** start judging: the next outlines are the still ones */
    arm() {
      clear();
      armed = true;
    },
    /** stop judging (who moved stays, for the photo) */
    disarm() {
      armed = false;
    },
    /** forget who moved, for the next round */
    clear,
    get armed() {
      return armed;
    },
    get caught() {
      return caught;
    },
    /** One look at time `at` (ms); `t`: a torso, in points; `slide`: how far the picture has slid since the hold began. Gives back everyone caught so far. */
    feed(o: Look, at: number, t: number, slide: Slide = { x: 0, y: 0 }): Mover[] {
      if (!armed || t < 5) return caught;
      const { w, h, who, grey } = o;
      if (!ref || ref.w !== w || ref.h !== h) {
        ref = { hi: who.slice(), lo: who.slice(), grey: grey.slice(), w, h, at, n: 1, from: slide, light: lightOf(o) };
        return caught;
      }
      const sx = Math.round((slide.x - ref.from.x) * w);
      const sy = Math.round((slide.y - ref.from.y) * h);
      if (at - ref.at < LEARN_MS || ref.n < 3) {
        ref.n++;
        for (let y = Math.max(0, -sy); y < Math.min(h, h - sy); y++)
          for (let x = Math.max(0, -sx); x < Math.min(w, w - sx); x++) {
            const i = y * w + x;
            const v = who[(y + sy) * w + x + sx];
            if (v > ref.hi[i]) ref.hi[i] = v;
            if (v < ref.lo[i]) ref.lo[i] = v;
          }
        return caught;
      }
      const then = ref;
      const light = lightOf(o);
      const gain = light > 4 && then.light > 4 ? Math.max(0.5, Math.min(2, then.light / light)) : 1;
      /** how different the picture is at (x, y): from the nearest it was within `r` points of there (a slide is never a whole number of points) */
      const off = (x: number, y: number, r: number) => {
        const v = grey[y * w + x] * gain;
        let best = 255;
        for (let j = Math.max(0, y - sy - r); j <= Math.min(h - 1, y - sy + r); j++)
          for (let i = Math.max(0, x - sx - r); i <= Math.min(w - 1, x - sx + r); i++) {
            const d = Math.abs(v - then.grey[j * w + i]);
            if (d < best) best = d;
          }
        return best;
      };
      const was = new Uint8Array(w * h);
      const now = new Uint8Array(w * h);
      const known = new Uint8Array(w * h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const rx = x - sx;
          const ry = y - sy;
          now[i] = who[i] > MAYBE ? 1 : 0;
          if (rx < 0 || ry < 0 || rx >= w || ry >= h) continue;
          known[i] = 1;
          was[i] = then.hi[ry * w + rx] > MAYBE ? 1 : 0;
        }
      const r = Math.max(3, Math.round(t * SWAY));
      const near = grown(was, w, h, r);
      const here = grown(now, w, h, r);
      const on = new Uint8Array(w * h);
      const within: number[] = [];
      let room = 0;
      let lit = 0;
      let all = 0;
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          // (what the slide brought in at the edge was never seen before)
          if (!known[i]) continue;
          const lo = then.lo[(y - sy) * w + x - sx];
          if (!near[i] && !here[i]) {
            if ((i & 7) === 0) (room++, off(x, y, 1) > CHANGED && lit++);
          } else if ((who[i] > SURELY && !near[i]) || (lo > SURELY && !here[i])) {
            if (off(x, y, 1) > CHANGED) on[i] = who[i] > SURELY && !near[i] ? CAME : GONE;
          } else if (who[i] > SURELY && lo > SURELY) {
            all++;
            if (off(x, y, 2) > CHANGED_IN) within.push(i);
          }
        }
      // the room's own light has changed (a lamp, a television): what is inside an outline says nothing now
      if (lit <= room * 0.05 && within.length < all * 0.35) for (const i of within) on[i] = INSIDE;
      const found: Mover[] = [];
      const bits = pieces(on, w, h, t);
      if (bits.length) {
        const pare = Math.max(2, Math.round(t * 0.17));
        const bridge = Math.max(1, Math.round(t * 0.05));
        const bodies = { was: { on: grown(was, w, h, bridge), trunk: pared(was, w, h, pare) }, now: { on: grown(now, w, h, bridge), trunk: pared(now, w, h, pare) } };
        const enough = Math.max(8, t * t * 0.012);
        // whoever left something behind first; then what only came: theirs, if it's in their reach
        for (const p of bits.sort((a, b) => Number(b.gone > enough) - Number(a.gone > enough))) {
          const left = p.gone > enough;
          const theirs = left ? undefined : [...found, ...caught].find((m) => Math.max(p.x0 - m.x * w, m.x * w - p.x1, 0) < t * 1.4 && p.y1 > m.box.y0 * h && p.y0 < m.box.y1 * h);
          if (theirs) continue;
          const b = left ? bodies.was : bodies.now;
          const m = whose(p, on, b.on, b.trunk, w, h, t, at);
          if (m) join(found, m, (SAME * t) / w);
        }
      }
      const reach = (SAME * t) / w;
      for (const m of found) {
        // (twice running: one odd outline is nobody)
        if (caught.some((c) => Math.abs(c.x - m.x) < reach) || maybe.some((c) => Math.abs(c.x - m.x) < reach)) join(caught, m, reach);
      }
      maybe = found;
      return caught;
    },
  };

  /** add someone to a list, or to themselves if they're in it */
  function join(list: Mover[], m: Mover, reach: number) {
    const same = list.find((c) => Math.abs(c.x - m.x) < reach);
    if (same) same.box = over(same.box, m.box);
    else list.push(m);
  }
}

/**
 * Which points are the bodies of these people and nobody else's, 0 to 255, soft at the edge. Every point
 * of the outlines goes to the trunk it is nearest to by way of the outlines, so an arm stays with its
 * owner. `spread`: how far out from the trunk it has got, 0 to 1 for each of them.
 */
export function bodiesOf(who: Uint8Array, w: number, h: number, t: number, movers: Mover[], spread: (m: Mover) => number): Uint8Array {
  const some = new Uint8Array(w * h);
  for (let i = 0; i < some.length; i++) some[i] = who[i] > MAYBE ? 1 : 0;
  const trunk = pared(some, w, h, Math.max(2, Math.round(t * 0.17)));
  // whose each trunk is: a mover's where they stand (two trunks that touch are cut down the middle), else somebody else's
  const OTHER = 255;
  const label = new Uint8Array(w * h);
  const steps = new Uint16Array(w * h);
  let edge: number[] = [];
  for (let i = 0; i < trunk.length; i++) {
    if (!trunk[i]) continue;
    const x = i % w;
    let best = -1;
    let d = t * 0.52;
    movers.forEach((m, k) => {
      const far = Math.abs(x - m.x * w);
      if (far < d && (i - x) / w > (m.box.y0 - 0.05) * h) ((d = far), (best = k));
    });
    label[i] = best < 0 ? OTHER : best + 1;
    edge.push(i);
  }
  for (let n = 1; edge.length; n++) {
    const next: number[] = [];
    for (const i of edge) {
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= label.length || label[j] || !some[j]) continue;
        label[j] = label[i];
        steps[j] = n;
        next.push(j);
      }
    }
    edge = next;
  }
  const reach = movers.map((m) => {
    const f = spread(m);
    return f >= 1 ? Infinity : f * t * 2.6;
  });
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) {
    const k = label[i];
    if (!k || k === OTHER) continue;
    // (the trunk itself opens from the middle)
    const from = steps[i] || (Math.abs((i % w) - movers[k - 1].x * w) - t * 0.35) * 0.9;
    if (from <= reach[k - 1]) out[i] = 255;
  }
  return softened(softened(out, w, h), w, h);
}
/** each point the mean of itself and its neighbours */
function softened(v: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(v.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      let sum = 0;
      for (const yy of [Math.max(0, y - 1), y, Math.min(h - 1, y + 1)]) sum += v[yy * w + x0] + v[yy * w + x] + v[yy * w + x1];
      out[y * w + x] = sum / 9;
    }
  return out;
}
