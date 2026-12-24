/*
 * Where everything stands on the street of a lap's drawings (street.ts draws it): how big each sign can
 * be, the house it hangs on, the shop under it, the road in front. Plain sums, so the tests can check
 * them. Lengths are in street px: a css px on a phone.
 */

export type Lot = {
  x: number;
  w: number;
  /** how far down its roof is */
  top: number;
  /** which shop is at its foot (LOT_F in streetGlsl.ts; 6: shut), and how tall that is */
  shop: number;
  foot: number;
  /** its bricks */
  tint: string;
  /** its own number: no two houses alike */
  own: number;
  /** a lit panel on it, for a cinema's letters: left, top, width, height from the lot's own corner */
  panel?: [number, number, number, number];
};
/** a sign: its square, and the word under it (where its middle is, how tall the letters are, how wide it may be) */
export type Hung = { x: number; y: number; size: number; word: { x: number; y: number; h: number; max: number } };
export type Plan = {
  /** how long the street is */
  long: number;
  /** where the city behind the houses stands */
  city: number;
  /** where the houses end and the road starts */
  ground: number;
  /** how far up the wall the road shows, for each px down */
  reach: number;
  lots: Lot[];
  signs: Hung[];
};

/** a number for each house that always comes out the same */
const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

const BRICKS = ["#b8a29a", "#a9adbd", "#c2a184", "#9aa6a2", "#b39aa8", "#a69a8c"];
/** the shops in turn, a shut one now and then: a street is dark in places */
const SHOPS = [0, 3, 1, 5, 6, 2, 4];

const lot = (own: number, x: number, w: number, top: number, foot: number, shop?: number): Lot => ({
  x,
  w,
  top,
  foot,
  own,
  shop: shop ?? SHOPS[own % SHOPS.length],
  tint: BRICKS[(own * 5) % BRICKS.length],
});

export type Street = Plan & {
  /** the cinema at the start: who won, and the awards on its lit panel (street px, the whole house); `rows`: how many of them fit on it at once, `two`: each on two lines */
  cinema: { x: number; w: number; top: number; bottom: number; rows: number; two: boolean; panel: { x: number; y: number; w: number; h: number } };
  /** where the view starts (its left edge) to have each thing in its middle: the cinema, then each sign */
  stops: number[];
};

/**
 * The street as it is walked along: the cinema with the winners first, then a house for each drawing.
 * `w`, `h`: the screen. `top`: how much of it is taken at the top; `foot`: where the buttons start (the
 * road goes on under them). `rows`: how many awards there are for the cinema's panel. `wordy`: they are
 * long, as in English, and on a phone go on two lines each.
 */
export function streetPlan(n: number, v: { w: number; h: number; top: number; foot: number; rows: number; wordy?: boolean }): Street {
  const tall = v.foot - v.top;
  const part = (share: number, least: number, most: number) => Math.round(Math.max(least, Math.min(most, tall * share)));
  const road = part(0.17, 44, 170);
  const shop = part(0.145, 50, 132);
  const letters = part(0.056, 22, 46);
  const roof = part(0.085, 30, 64);
  const size = Math.round(Math.max(120, Math.min(v.w * 0.77, tall - road - shop - letters * 1.7 - roof - 10)));
  const ground = v.foot - road;
  const wordY = ground - shop - 8 - letters * 0.62;
  const y = Math.round(wordY - letters * 0.85 - size);
  const house = Math.round(size + Math.max(34, size * 0.14));
  const roofOf = (own: number) => Math.max(v.top * 0.5, y - roof * (0.74 + 0.62 * dice(own)));

  // the cinema: as wide as a phone allows, its panel over the doors, the winners over that
  const wide = Math.round(Math.min(v.w - 18, Math.max(house, 350, Math.min(640, tall * 0.92))));
  const all = wide + n * house;
  const from = all < v.w ? Math.round((v.w - all) / 2) : Math.round((v.w - wide) / 2);
  const cinemaTop = Math.max(v.top * 0.4, Math.min(y - roof * 0.9, roofOf(3)));
  const two = !!v.wordy && wide < 480;
  const line = part(0.062, 25, 50) * (two ? 1.4 : 1);
  const spare = ground - shop - cinemaTop - 34 - 24 - Math.max(116, tall * 0.26) - line * 0.62;
  const rows = v.rows ? Math.max(1, Math.min(v.rows, Math.floor(spare / line))) : 0;
  const panelH = Math.round(rows * line + line * 0.62);
  const lots: Lot[] = [];
  // (houses with nothing on them, so the street goes on past both ends)
  for (let x = from, k = 0; x > -v.w * 0.2; k++) {
    const w = house * (0.7 + 0.3 * dice(k + 50));
    x -= w;
    lots.push(lot(40 + k, x, w, roofOf(60 + k), shop, 6));
  }
  const panel = { x: from + 26, y: ground - shop - 16 - panelH, w: wide - 52, h: panelH };
  lots.push({ ...lot(30, from, wide, cinemaTop, shop, 0), tint: "#c08a90", panel: rows ? [26, panel.y - cinemaTop, panel.w, panel.h] : undefined });
  const signs: Hung[] = [];
  for (let i = 0; i < n; i++) {
    const x = from + wide + i * house;
    lots.push(lot(i, x, house, roofOf(i), shop));
    signs.push({ x: x + (house - size) / 2, y, size, word: { x: x + house / 2, y: wordY, h: letters, max: house - 40 } });
  }
  const end = from + all;
  const long = all < v.w ? v.w : Math.round(end - house / 2 + v.w / 2);
  for (let x = end, k = 0; x < long + v.w * 0.2; k++) {
    const w = house * (0.7 + 0.3 * dice(k + 80));
    lots.push(lot(20 + k, x, w, roofOf(90 + k), shop, 6));
    x += w;
  }
  const stop = (middle: number) => Math.max(0, Math.min(long - v.w, middle - v.w / 2));
  return {
    long,
    city: y - roof * 0.2,
    ground,
    reach: Math.max(1.4, (ground - y - size * 0.1) / Math.max(60, v.h - ground)),
    lots,
    signs,
    cinema: { x: from, w: wide, top: cinemaTop, bottom: ground - shop, rows, two, panel },
    stops: [stop(from + wide / 2), ...signs.map((s) => stop(s.x + s.size / 2))],
  };
}

/**
 * The same street as one picture (the poster), `W` by `H` of its own px: every drawing of the lap on
 * two, three or four houses side by side, under `TOP` px of sky and over `SHOP` px of shops. `px` says how many of the picture's px
 * a street px is.
 */
export function posterPlan(n: number, W: number, H: number, TOP = 250, SHOP = 112): Plan & { px: number } {
  const ROAD = 270; // the road, with the code to scan
  const EACH = 1.34; // a sign, the word under it and who drew it, against the sign alone
  let best = { cols: 1, rows: 1, size: 0 };
  for (let cols = 1; cols <= Math.min(5, Math.max(1, n)); cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min((W - 60) / cols / 1.14, (H - TOP - ROAD - SHOP - 60) / rows / EACH);
    if (size > best.size) best = { cols, rows, size };
  }
  const { cols, rows } = best;
  // the signs are as big as a phone's, and the picture is taken from further away
  const px = Math.max(0.8, Math.min(2.6, best.size / 300));
  const size = best.size / px;
  const [w, h] = [W / px, H / px];
  const ground = h - ROAD / px;
  const shop = SHOP / px;
  const letters = size * 0.115;
  const step = size * EACH;
  const house = Math.min(size * 1.36, (w - 24 / px) / cols);
  const from = (w - house * cols) / 2;
  const lots: Lot[] = [];
  const signs: Hung[] = [];
  const side = (x: number, own: number) => lot(own, x, from + 4, ground - shop - step * (0.35 + 0.5 * dice(own)), shop, 6);
  if (from > 8) lots.push(side(-4, 41), side(w - from, 42));
  // (the last row may have a house or two less: those are lower, and the city shows over them)
  const places: { col: number; row: number }[] = [];
  const over = rows * cols - n;
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (row > 0 || col >= over) places.push({ col, row });
  for (let col = 0; col < cols; col++) {
    const first = col < over ? 1 : 0;
    const top = ground - shop - step * (rows - first) - 58 / px - size * 0.06 * dice(col + 2);
    lots.push(lot(col + 1, from + col * house, house, top, shop));
  }
  for (const { col, row } of places) {
    const x = from + col * house;
    const y = ground - shop - step * (rows - row) + size * 0.02;
    signs.push({ x: x + (house - size) / 2, y, size, word: { x: x + house / 2, y: y + size + letters * 0.85, h: letters, max: house - 34 } });
  }
  return { long: w, city: ground - shop - step * (rows - (over ? 1 : 0)) + 10, ground, reach: Math.min(3.4, (shop + step * 0.8) / (ROAD / px / 2)), lots, signs, px };
}
