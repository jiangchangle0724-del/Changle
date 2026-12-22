/**
 * 木头人蹦迪 · the camera in a hand (Dec 22): how far the whole picture has slid since the hold began,
 * read from the room behind the people, so that a judge who can't hold the phone dead still doesn't
 * get everybody caught. The room is looked at small and in grey, and slid over its first picture until
 * the two agree; the people (whatever `skip` covers) don't count, since they're the ones who may move.
 */
export type Shift = { x: number; y: number };

/** `w` by `h` greys; the slide is looked for this far from the last one, a frame at a time */
const REACH = 3;

export function makeSteady(w: number, h: number) {
  const first = new Float32Array(w * h);
  const use = new Uint8Array(w * h);
  let set = false;
  let at: Shift = { x: 0, y: 0 };

  /** how badly the picture slid by (dx, dy) agrees with the first (the light may have changed a little: only the differences between neighbours count) */
  const off = (now: Float32Array, dx: number, dy: number) => {
    let sum = 0;
    let n = 0;
    for (let y = Math.max(1, -dy); y < Math.min(h - 1, h - dy) - 1; y++) {
      const a = y * w;
      const b = (y + dy) * w + dx;
      for (let x = Math.max(1, -dx); x < Math.min(w - 1, w - dx) - 1; x++) {
        if (!use[a + x]) continue;
        const gx = first[a + x + 1] - first[a + x] - (now[b + x + 1] - now[b + x]);
        const gy = first[a + x + w] - first[a + x] - (now[b + x + w] - now[b + x]);
        sum += Math.min(40, Math.abs(gx)) + Math.min(40, Math.abs(gy));
        n++;
      }
    }
    return n > (w * h) / 12 ? sum / n : Infinity;
  };

  return {
    /** this is where the hold began; `skip`: where people are (over 0) */
    begin(grey: Float32Array, skip: Uint8Array | null) {
      first.set(grey);
      for (let i = 0; i < use.length; i++) use[i] = skip?.[i] ? 0 : 1;
      at = { x: 0, y: 0 };
      set = true;
    },
    /** how far the room has slid since, in parts of the picture's width and height */
    since(grey: Float32Array): Shift {
      if (!set) return { x: 0, y: 0 };
      const cx = Math.round(at.x);
      const cy = Math.round(at.y);
      let best = Infinity;
      let bx = cx;
      let by = cy;
      const seen = new Map<number, number>();
      const cost = (dx: number, dy: number) => {
        const k = dy * 1000 + dx;
        let v = seen.get(k);
        if (v === undefined) seen.set(k, (v = Math.abs(dx) < w / 3 && Math.abs(dy) < h / 3 ? off(grey, dx, dy) : Infinity));
        return v;
      };
      for (let dy = cy - REACH; dy <= cy + REACH; dy++)
        for (let dx = cx - REACH; dx <= cx + REACH; dx++) {
          const c = cost(dx, dy);
          // (a plain wall agrees with itself anywhere: the nearest to where it was wins)
          if (c < best - 1e-6) ((best = c), (bx = dx), (by = dy));
        }
      if (!Number.isFinite(best)) return { x: at.x / w, y: at.y / h };
      // between two pixels: where a curve through the three costs is lowest
      const between = (l: number, m: number, r: number) => {
        const bend = l + r - 2 * m;
        return Number.isFinite(bend) && bend > 1e-6 ? Math.max(-0.5, Math.min(0.5, (l - r) / (2 * bend))) : 0;
      };
      // and a room with nothing in it to go by says nothing
      const flat = cost(bx - 2, by) - best < 0.02 && cost(bx + 2, by) - best < 0.02;
      const flatY = cost(bx, by - 2) - best < 0.02 && cost(bx, by + 2) - best < 0.02;
      const x = flat ? at.x : bx + between(cost(bx - 1, by), best, cost(bx + 1, by));
      const y = flatY ? at.y : by + between(cost(bx, by - 1), best, cost(bx, by + 1));
      at = { x, y };
      return { x: x / w, y: y / h };
    },
  };
}
export type Steady = ReturnType<typeof makeSteady>;
