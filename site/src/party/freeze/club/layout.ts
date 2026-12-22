/**
 * 木头人蹦迪 · who stands where (Dec 21), in 团子 widths on the floor, x to the right and z towards
 * you. On a phone held upright the floor is deep: short rows, one behind the other, set in the gaps
 * of the row in front so every face shows and every one can be tapped. On a TV it is wide.
 */
export type Spot = { x: number; z: number };

/** `n` people in `r` rows, back to front, as even as they go: 5 in 3 is the five on a die. */
export function rowsOf(n: number, r: number): number[] {
  const base = Math.floor(n / r);
  let extra = n - base * r;
  const rows = Array.from({ length: r }, () => base);
  // one over: the middle row; more: every other row from the front, then the ones between
  if (extra === 1 && r % 2) return rows.map((k, i) => (i === (r - 1) / 2 ? k + 1 : k));
  for (let from = r - 1; extra > 0 && from >= r - 2; from--) for (let i = from; i >= 0 && extra > 0; i -= 2) (rows[i]++, extra--);
  return rows;
}

export type Floor = { spots: Spot[]; half: number; front: number; back: number; rows: number };

/** Everyone's place in these rows, first to last from the front row's left to the back row's right. */
export function floorOf(rows: number[], wide: boolean): Floor {
  const most = Math.max(1, ...rows);
  const gapX = wide ? 1.7 : most >= 4 ? 1.42 : most === 3 ? 1.5 : 1.62;
  const gapZ = wide ? 2.0 : 1.72;
  const depth = (rows.length - 1) * gapZ;
  const spots: Spot[] = [];
  let half = 0;
  // the front row first: whoever is listed first is nearest
  for (let r = rows.length - 1; r >= 0; r--) {
    const k = rows[r];
    const back = rows.length - 1 - r;
    // a row with as many as its neighbour (or two more) steps sideways into its gaps
    const like = (o: number | undefined) => o !== undefined && (o - k) % 2 === 0;
    const slide = like(rows[r - 1]) || like(rows[r + 1]) ? ((back % 2 ? 1 : -1) * gapX) / 4 : 0;
    for (let i = 0; i < k; i++) {
      const x = (i - (k - 1) / 2) * gapX + slide;
      const u = k > 1 ? (i / (k - 1)) * 2 - 1 : 0;
      half = Math.max(half, Math.abs(x));
      // the rows curve a little round the middle, like people round a floor
      spots.push({ x, z: depth / 2 - back * gapZ - 0.18 * u * u });
    }
  }
  return { spots, half, front: depth / 2, back: -depth / 2, rows: rows.length };
}

/**
 * The ways `n` people could stand here (the camera picks the one that shows them biggest). `solo`:
 * one of them (this phone's own) in front of everyone else.
 */
export function floorsFor(n: number, wide: boolean, solo = false): Floor[] {
  const front = solo && n > 1 ? [1] : [];
  const rest = n - front.length;
  const per = wide ? 9 : 5;
  const out: Floor[] = [];
  for (let r = 1; r <= (wide ? 2 : 5) - front.length; r++) if (r <= rest && Math.ceil(rest / r) <= per) out.push(floorOf([...rowsOf(rest, r), ...front], wide));
  return out.length ? out : [floorOf([...rowsOf(rest, Math.max(1, Math.ceil(rest / per))), ...front], wide)];
}

/** The bench at the back of a phone's floor, for the ones who are out: small, side by side, in one row or two. */
export function benchFor(n: number): Spot[] {
  const per = 7;
  const gap = 0.86;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / per);
    const k = Math.min(per, n - row * per);
    return { x: ((i % per) - (k - 1) / 2) * gap + (row ? gap / 2 : 0), z: row };
  });
}

/**
 * And on a TV: two benches, either side of the screen on the wall (which has to stay in sight), filled
 * from the middle out, the right one first. `clear`: how far out they start; `reach`: how far they may go.
 */
export function wingsFor(n: number, clear: number, reach: number): Spot[] {
  const side = Math.ceil(n / 2);
  const room = Math.max(0.9, reach - clear);
  const per = Math.max(1, Math.floor(room / 0.86), Math.ceil(side / 2));
  const gap = Math.min(0.86, room / per);
  return Array.from({ length: n }, (_, i) => {
    const k = i >> 1;
    return { x: (i % 2 ? -1 : 1) * (clear + (0.5 + (k % per)) * gap), z: Math.floor(k / per) };
  });
}
