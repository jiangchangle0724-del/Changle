/**
 * What stands in each city's window: its landmark, the hills or the skyline behind it, the water or
 * the trees in front. Our own drawings, written out as shapes: x runs from the middle of the window,
 * y up from the ground, and one unit is a pixel in a window 92 pixels tall (paint.ts draws them).
 * A color is the thing's own by day; at night everything turns to its outline against the sky.
 */
export type Part = [
  color: string,
  shape: string,
  /** "tower": a building with windows that light up; "lamp": lit itself after dark (a clock's face) */
  kind?: "tower" | "lamp",
  rule?: "evenodd",
];
export type Scene = {
  far: "peaks" | "fuji" | "rainier" | "hills" | "dunes" | "diamond" | "flat";
  ground: "water" | "bushes" | "grass" | "sand";
  plants?: "pine" | "palm";
  /** low houses with pitched roofs around it, not towers */
  roof?: string;
  walls?: string[];
  /** half the width the landmark keeps to itself */
  half: number;
  parts: Part[];
  /** on the water, nearer than everything else */
  front?: Part[];
  /** red lights at the very top, after dark */
  beacons?: [number, number][];
};

/* ---------------- shapes ---------------- */

const n = (v: number) => String(Math.round(v * 100) / 100);
export const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
export const poly = (...p: [number, number][]) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}z`;
const disc = (x: number, y: number, rx: number, ry = rx) => `M${n(x - rx)} ${n(y)}a${rx} ${ry} 0 1 0 ${n(2 * rx)} 0a${rx} ${ry} 0 1 0 ${n(-2 * rx)} 0z`;
const ring = (x: number, y: number, r: number, t: number) => `${disc(x, y, r)}M${n(x - r + t)} ${n(y)}a${n(r - t)} ${n(r - t)} 0 1 1 ${n(2 * (r - t))} 0a${n(r - t)} ${n(r - t)} 0 1 1 ${n(-2 * (r - t))} 0z`;
const line = (x1: number, y1: number, x2: number, y2: number, t = 0.5) => {
  const l = Math.hypot(x2 - x1, y2 - y1);
  const a = ((y1 - y2) / l) * (t / 2);
  const b = ((x2 - x1) / l) * (t / 2);
  return poly([x1 + a, y1 + b], [x2 + a, y2 + b], [x2 - a, y2 - b], [x1 - a, y1 - b]);
};
const spokes = (x: number, y: number, r: number, count: number, t = 0.5) =>
  each(count, (i) => {
    const a = (i * Math.PI) / count;
    return line(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, t);
  });
const each = (count: number, f: (i: number) => string) => Array.from({ length: count }, (_, i) => f(i)).join("");
const at = (xs: number[], f: (x: number) => string) => xs.map(f).join("");
const arch = (x: number, y: number, w: number, h: number) => `M${n(x - w / 2)} ${n(y)}V${n(y + h - w / 2)}A${n(w / 2)} ${n(w / 2)} 0 0 0 ${n(x + w / 2)} ${n(y + h - w / 2)}V${n(y)}z`;
const dome = (x: number, y: number, r: number, h = r) =>
  `M${n(x - r)} ${n(y)}C${n(x - r)} ${n(y + h * 0.62)} ${n(x - r * 0.5)} ${n(y + h)} ${n(x)} ${n(y + h)}C${n(x + r * 0.5)} ${n(y + h)} ${n(x + r)} ${n(y + h * 0.62)} ${n(x + r)} ${n(y)}z`;
const onion = (x: number, y: number, r: number, h: number) =>
  `M${n(x - r * 0.55)} ${n(y)}C${n(x - r * 1.5)} ${n(y + h * 0.3)} ${n(x - r * 0.9)} ${n(y + h * 0.62)} ${n(x)} ${n(y + h)}C${n(x + r * 0.9)} ${n(y + h * 0.62)} ${n(x + r * 1.5)} ${n(y + h * 0.3)} ${n(x + r * 0.55)} ${n(y)}z`;
/** a roof with turned-up eaves: half its width at the eaves, and at the top */
const eaves = (x: number, half: number, y: number, top: number, ytop: number) =>
  `M${n(x - half)} ${n(y + 1.4)}Q${n(x - half * 0.62)} ${n(y + 2.2)} ${n(x - top)} ${n(ytop)}H${n(x + top)}Q${n(x + half * 0.62)} ${n(y + 2.2)} ${n(x + half)} ${n(y + 1.4)}L${n(x + half * 0.97)} ${n(y)}H${n(x - half * 0.97)}z`;
/** a tower of many floors, each with a roof of its own: its walls, and the roofs */
const pagoda = (x: number, y: number, half: number, rise: number, floors: number, narrow: number, tip = 0.9) => {
  const w = (i: number) => half - i * narrow;
  const base = (i: number) => y + i * rise;
  const top = floors - 1;
  return {
    walls: each(floors, (i) => rect(x - w(i) * 0.7, base(i), w(i) * 1.4, rise * 0.7)),
    roofs: each(floors, (i) => eaves(x, w(i), base(i) + rise * 0.52, i < top ? w(i + 1) * 0.72 : 0.7, base(i) + rise * (i < top ? 1.02 : 1 + tip))),
    top: base(top) + rise * (1 + tip),
  };
};
/** a wall's teeth */
const teeth = (x: number, y: number, w: number, step = 3) => each(Math.floor(w / step), (i) => rect(x + i * step, y, step * 0.55, 1.4));
export const pine = (x: number, h: number) =>
  poly([x - h * 0.28, 0], [x - h * 0.1, h * 0.38], [x - h * 0.2, h * 0.36], [x - h * 0.06, h * 0.7], [x - h * 0.12, h * 0.68], [x, h], [x + h * 0.12, h * 0.68], [x + h * 0.06, h * 0.7], [x + h * 0.2, h * 0.36], [x + h * 0.1, h * 0.38], [x + h * 0.28, 0]);
const LEAVES = [[-1, 0.28], [-0.86, -0.42], [-0.45, 0.72], [0.45, 0.72], [0.86, -0.42], [1, 0.28]] as const;
export const palm = (x: number, h: number, lean: number) => {
  const t = x + lean;
  return {
    trunk: `M${n(x - 1)} 0Q${n(x + lean * 0.2 - 0.8)} ${n(h * 0.6)} ${n(t - 0.5)} ${n(h)}H${n(t + 0.5)}Q${n(x + lean * 0.2 + 1)} ${n(h * 0.6)} ${n(x + 1.2)} 0z`,
    leaves: LEAVES.map(([a, b]) => `M${n(t)} ${n(h)}Q${n(t + a * 4.7)} ${n(h + b * 8.5 + 3)} ${n(t + a * 8.5)} ${n(h + b * 8.5 - 1.5)}Q${n(t + a * 4.2)} ${n(h + b * 5.1)} ${n(t)} ${n(h - 1)}z`).join(""),
  };
};

/* ---------------- colors by day ---------------- */

const WHITE = "#f6f9fc";
const GLASS = "#a9d4ee";
const PANE = "#c4d9ea";
const PEACH = "#ffe1cc";
const STONE = "#dfe7ee";
const SAND = "#e6cb9a";
const BRICK = "#d98a6c";
const RED = "#e2574c";
const GOLD = "#f2c14e";
const SLATE = "#7d93ad";
const COPPER = "#6fae98";

/* ---------------- the cities ---------------- */

const beijing: Scene = {
  far: "hills", ground: "bushes", half: 36, roof: "#7f8fa6", walls: ["#f0e2cd", "#e9d7bd", "#f3eadb"],
  parts: [
    ["#fbf8f1", rect(-32, 0, 64, 2.8) + rect(-25, 2.8, 50, 2.7) + rect(-19, 5.5, 38, 2.5)],
    [RED, rect(-11.8, 8, 23.6, 8) + rect(-8, 21, 16, 4) + rect(-5.6, 30, 11.2, 4)],
    ["#8f2f2b", each(5, (i) => rect(-9.6 + i * 4.3, 8, 2, 5.8))],
    ["#3d68c4", eaves(0, 19.5, 14.6, 8.6, 22.4) + eaves(0, 15, 24, 6, 31) + eaves(0, 11.4, 33, 1.4, 44.6)],
    [GOLD, disc(0, 46, 2.1) + rect(-0.5, 47.4, 1, 3.6)],
  ],
};

const yellowCrane = pagoda(-8, 3, 18.5, 8.6, 5, 1.9);
const leifeng = pagoda(14, 8.4, 13, 7.2, 5, 1.5, 1.1);
const tigerHill = pagoda(-33, 5, 7.4, 4.5, 7, 0.62, 1.2);
const whitePagoda = pagoda(2, 0, 9.4, 6.2, 7, 0.86, 1.3);
const riverPavilion = pagoda(-14, 3, 17, 8.6, 4, 2.2);
const lakeTower = pagoda(0, 3, 17.5, 8.8, 5, 1.7);
const twins = [-15, 13].map((x) => pagoda(x, 0, 8.2, 3.9, 11, 0.34, 1.3));
const breeze = pagoda(-6, 4, 14.5, 8, 5, 1.8, 1.1);
const onTheRock = pagoda(0, 8, 14, 9.4, 3, 2.6, 1.3);
/** a white stupa and its gold, `k` times as large */
const stupa = (x: number, y: number, k: number) => ({
  body: rect(x - 5 * k, y, 10 * k, 2.4 * k) + rect(x - 4 * k, y + 2.4 * k, 8 * k, 1.8 * k) + `M${n(x - 2.7 * k)} ${n(y + 4.2 * k)}Q${n(x - 4.6 * k)} ${n(y + 9.4 * k)} ${n(x - 1.7 * k)} ${n(y + 10.4 * k)}H${n(x + 1.7 * k)}Q${n(x + 4.6 * k)} ${n(y + 9.4 * k)} ${n(x + 2.7 * k)} ${n(y + 4.2 * k)}z` + rect(x - 1.3 * k, y + 10.4 * k, 2.6 * k, 1.3 * k),
  gold: poly([x - 1 * k, y + 11.7 * k], [x - 0.35 * k, y + 17 * k], [x + 0.35 * k, y + 17 * k], [x + 1 * k, y + 11.7 * k]) + disc(x, y + 17.6 * k, 0.95 * k),
});
const eight = Array.from({ length: 8 }, (_, i) => stupa(-45.5 + i * 13, 0, 1.08));
const straits = pagoda(29, 0, 7.4, 4.5, 8, 0.55, 1.4);

export const SCENES: Record<string, Scene> = {
  beijing,
  chongqing: {
    far: "hills", ground: "water", half: 52,
    parts: [
      [WHITE, rect(-50, 0, 6, 30) + rect(-14, 0, 7, 33), "tower"],
      ["#8d9a86", "M-52 0L-49 9Q-47 19-41 22Q-34 25-28 19Q-14 17-9 9L-4 0z"],
      ["#a8563c", rect(-44, 1, 38, 6.4) + rect(-45, 10, 31, 5.4) + rect(-41, 18.6, 24, 5) + rect(-37, 26.8, 15, 4.6) + rect(-15, 10, 6, 11)],
      ["#ffd37e", each(9, (i) => rect(-42.6 + i * 4.1, 2.4, 2.3, 3.4)) + each(8, (i) => rect(-43.6 + i * 3.8, 11, 2.1, 3)) + each(6, (i) => rect(-39.8 + i * 3.9, 19.4, 2.1, 2.8)) + each(3, (i) => rect(-35.6 + i * 4.4, 27.4, 2.3, 2.6)) + rect(-13.4, 15.6, 2.8, 3.2), "lamp"],
      ["#54657a", eaves(-25, 21, 7, 16.4, 10.6) + eaves(-29.6, 17.4, 15.2, 12.6, 19) + eaves(-29, 14, 23.4, 8.4, 27.2) + eaves(-29.6, 10, 31, 1, 38.6) + eaves(-12, 5.6, 20.6, 0.7, 27)],
      ["#a9d4ee", each(4, (i) => `M${5 + i * 11} 0C${3.6 + i * 11} 14 ${5.4 + i * 11} 28 ${8.6 + i * 11} ${i % 3 ? 47 : 42}H${12.2 + i * 11}C${11.4 + i * 11} 30 ${11.6 + i * 11} 14 ${12.4 + i * 11} 0z`), "tower"],
      ["#e4eef6", "M6 37.4Q5 39 6.6 41H48.6Q51.4 39.2 49.6 37.4z"],
    ],
    beacons: [[21, 47], [32, 47]],
  },
  wuhan: {
    far: "hills", ground: "water", half: 52,
    parts: [
      ["#8fae8d", "M-40 0Q-8 9 22 0z"],
      ["#f4e6cc", yellowCrane.walls],
      ["#b9553f", each(5, (i) => at([-0.62, -0.3, 0.3, 0.62], (k) => rect(-8 + k * (18.5 - i * 1.9) - 0.5, 3 + i * 8.6, 1, 5)))],
      ["#e2a03a", yellowCrane.roofs],
      [GOLD, disc(-8, yellowCrane.top + 0.4, 1.5) + rect(-8.4, yellowCrane.top + 1, 0.8, 4)],
      ["#7f93a8", rect(16, 9.6, 38, 1.5) + rect(16, 14.4, 38, 1.1) + each(9, (i) => line(16.4 + i * 4.2, 10.6, 18.5 + i * 4.2, 15, 0.6) + line(18.5 + i * 4.2, 15, 20.6 + i * 4.2, 10.6, 0.6))],
      ["#c4b8a4", at([22, 34, 46], (x) => rect(x - 1.6, -1, 3.2, 10.8)) + rect(13, 0, 6, 18) + rect(14, 18, 4, 3)],
    ],
  },
  hangzhou: {
    far: "hills", ground: "water", half: 52, roof: "#5d6b7d", walls: ["#fbfaf6", "#f2efe8", "#efe1cb"],
    parts: [
      ["#6fae8b", "M-16 0Q-6 9 14 9.4Q36 9 48 0z"],
      ["#e7c9a0", leifeng.walls],
      ["#4c7a72", leifeng.roofs],
      [GOLD, disc(14, leifeng.top + 0.2, 1.4) + rect(13.6, leifeng.top + 1, 0.8, 5)],
      ["#c9c4b8", "M-56 0Q-34 14.6-12 0H-26.4A7.6 7.6 0 0 1-41.6 0z"],
      ["#e4e0d6", "M-56 .9Q-34 15.6-12 .9V2.6Q-34 17.4-56 2.6z"],
    ],
    front: [
      ["#dfe3e6", at([28, 38, 48], (x) => rect(x - 0.7, -2.2, 1.4, 1.6) + disc(x, 0.4, 1.8, 1.5) + poly([x - 2, 1.7], [x, 3.6], [x + 2, 1.7]) + disc(x, 4, 0.6))],
      ["#6b4a38", "M-10-1.4Q-4-3.4 2-1.4L.4-3.8H-8.4z"],
      ["#5d6b7d", "M-7.4.9Q-4 2.8-.6.9V0H-7.4z" + rect(-7, -1.8, 0.5, 2) + rect(-1.5, -1.8, 0.5, 2)],
    ],
  },
  nanjing: {
    far: "hills", ground: "bushes", half: 52, roof: "#6b7a8e", walls: ["#efe1cb", STONE, "#f4ead9"],
    parts: [
      [WHITE, rect(40, 0, 9, 24), "tower"],
      [PANE, rect(10, 0, 8, 22), "tower"],
      ["#9fcbe6", "M21 0L21.6 38Q24 46 31 48.6L36.6 40L37 0z", "tower"],
      [STONE, rect(29.6, 46, 1, 17) + "M31 48.6L36.6 40L37 0H35.4L35 39z"],
      ["#a79f93", rect(-52, 0, 58, 12) + arch(-23, 0, 8, 9.4) + arch(-37, 0, 5.4, 7) + arch(-9, 0, 5.4, 7), undefined, "evenodd"],
      ["#938b80", rect(-52.6, 11.6, 59.2, 1.3) + teeth(-52.4, 12.9, 59)],
      ["#b9553f", rect(-36, 12.9, 26, 5.6) + rect(-32, 23, 18, 4.6)],
      ["#8f2f2b", each(6, (i) => rect(-34.8 + i * 4.6, 12.9, 1.1, 5.6))],
      ["#5f7187", eaves(-23, 17.4, 18, 10.6, 23.6) + eaves(-23, 13.4, 27, 7, 35)],
      [GOLD, rect(-30.2, 34.6, 14.4, 1.1)],
    ],
    beacons: [[30.1, 63]],
  },
  xian: {
    far: "hills", ground: "bushes", half: 50, roof: "#76869a", walls: ["#e9d7bd", "#efe1cb", "#dcc7a4"],
    parts: [
      ["#b3a48e", rect(-50, 0, 32, 8.4) + rect(18, 0, 32, 8.4) + arch(-34, 0, 6, 6.4) + arch(34, 0, 6, 6.4), undefined, "evenodd"],
      ["#9c8d78", rect(-50.6, 8, 33, 1.2) + teeth(-50.4, 9.2, 33) + rect(17.6, 8, 33, 1.2) + teeth(17.8, 9.2, 33)],
      ["#b9553f", at([-34, 34], (x) => rect(x - 7, 9.2, 14, 4.4))],
      ["#5f7187", at([-34, 34], (x) => eaves(x, 10.6, 13, 5.4, 20))],
      ["#cdb48a", rect(-17, 0, 34, 3.4)],
      ["#ddb981", each(7, (i) => poly([-12.4 + i * 1.32, 3.4 + i * 6.3], [-11.7 + i * 1.32, 9.2 + i * 6.3], [11.7 - i * 1.32, 9.2 + i * 6.3], [12.4 - i * 1.32, 3.4 + i * 6.3]))],
      ["#b08d58", each(7, (i) => rect(-12.7 + i * 1.32, 8.6 + i * 6.3, 25.4 - i * 2.64, 1.2))],
      ["#7c5f3c", each(7, (i) => arch(0, 3.6 + i * 6.3, 2.7 - i * 0.16, 3.9 - i * 0.14))],
      ["#b08d58", poly([-3.4, 47.6], [-0.7, 51.6], [-0.4, 56], [0.4, 56], [0.7, 51.6], [3.4, 47.6])],
    ],
  },
  tianjin: {
    far: "flat", ground: "water", half: 54,
    parts: [
      [WHITE, rect(-52, 0, 9, 25) + rect(43, 0, 8, 29), "tower"],
      [GLASS, rect(-41, 0, 8, 33) + rect(33, 0, 8, 21), "tower"],
      ["#f3f6f9", ring(0, 30, 23.6, 1.7) + ring(0, 30, 20.4, 0.6) + spokes(0, 30, 22.6, 12, 0.45)],
      ["#c9d5e0", poly([-13, 5], [-1.6, 31.4], [1.6, 31.4], [13, 5], [10, 5], [0, 27.4], [-10, 5])],
      ["#e2675a", each(16, (i) => disc(Math.cos((i * Math.PI) / 8) * 23.4, 30 + Math.sin((i * Math.PI) / 8) * 23.4, 1.35, 1.35)) + disc(0, 30, 2.6)],
      ["#dfe7ee", rect(-58, 5, 116, 3.2)],
      ["#b4c3d1", rect(-58, 4, 116, 1.2) + at([-40, -20, 20, 40], (x) => arch(x, -2, 4, 6.6))],
    ],
  },
  suzhou: {
    far: "flat", ground: "water", half: 54, roof: "#56657a", walls: ["#fbfaf6", "#f2efe8", "#ffffff"],
    parts: [
      ["#7fb894", "M-54 0Q-34 11-14 0z"],
      ["#d9b48a", tigerHill.walls],
      ["#8b6f58", tigerHill.roofs],
      ["#a9d4ee", "M-9 0C-8.4 18-7.6 34-5 44Q-3 50.6 4 50.6Q11 50.6 13 44C15.6 34 16.4 18 17 0H9.4C9.4 14 9 24 7.8 32Q7 37.4 4 37.4Q1 37.4 .2 32C-1 24-1.4 14-1.4 0z", "tower"],
      ["#7fb6dc", "M4 50.6Q11 50.6 13 44C15.6 34 16.4 18 17 0H13C12.6 18 11.6 32 9.6 42Q8 49 4 50.6z"],
      ["#fbfaf6", rect(22, 0, 14, 10) + rect(38, 0, 14, 12) + rect(41.6, 12, 7, 4)],
      ["#56657a", rect(21, 9.6, 16, 1.6) + rect(24.6, 11, 8.8, 1.8) + rect(37, 11.6, 5, 1.5) + rect(48.2, 11.6, 5, 1.5) + rect(40.6, 15.6, 9, 1.6)],
      ["#8f9aa6", ring(29, 4.6, 3, 0.8)],
      ["#ffe08a", rect(43.8, 4, 2.6, 3.6), "lamp"],
    ],
  },
  changsha: {
    far: "hills", ground: "water", half: 50,
    parts: [
      ["#9fcbe6", poly([10, 0], [10, 44], [13, 49], [21, 49], [21, 0]), "tower"],
      [WHITE, rect(24, 0, 9, 34) + rect(-48, 0, 8, 25), "tower"],
      [GLASS, rect(35, 0, 7, 24) + rect(-38, 0, 7, 32) + rect(44, 0, 6, 29), "tower"],
      ["#cbd3da", rect(-34, 0, 40, 3.2)],
      ["#f0e2c8", riverPavilion.walls],
      ["#a5463c", each(4, (i) => at([-0.6, -0.3, 0, 0.3, 0.6], (k) => rect(-14 + k * (17 - i * 2.2) - 0.5, 3 + i * 8.6, 1, 5)))],
      ["#3f7f8a", riverPavilion.roofs],
      [GOLD, disc(-14, riverPavilion.top + 0.2, 1.4) + rect(-14.4, riverPavilion.top + 1, 0.8, 3)],
    ],
    beacons: [[17, 49]],
  },
  zhengzhou: {
    far: "flat", ground: "water", half: 50,
    parts: [
      [WHITE, rect(-48, 0, 9, 24) + rect(-37, 0, 8, 17), "tower"],
      [GLASS, rect(41, 0, 8, 26), "tower"],
      ["#edc97c", "M-20 0V37Q-20 44-15.4 46H-2.6Q2 44 2 37V0z", "tower"],
      ["#cf9f4c", each(9, (i) => rect(-20.5, 4 + i * 4.3, 23, 0.9)) + rect(-14, 46, 10, 2)],
      [STONE, poly([-10, 48], [-9, 63], [-8, 48])],
      ["#f1ead9", rect(15, 0, 9.4, 30) + rect(26, 0, 9.4, 30)],
      ["#5b9a86", each(7, (i) => poly([13.6, 4 + i * 4.2], [15, 5.6 + i * 4.2], [24.4, 5.6 + i * 4.2], [25.8, 4 + i * 4.2]) + poly([24.6, 4 + i * 4.2], [26, 5.6 + i * 4.2], [35.4, 5.6 + i * 4.2], [36.8, 4 + i * 4.2])) + poly([13.8, 33.4], [18, 38], [21.4, 38], [25.4, 33.4]) + poly([25, 33.4], [29, 38], [32.4, 38], [36.6, 33.4])],
      ["#f1ead9", rect(17.6, 38, 4.2, 4) + rect(28.6, 38, 4.2, 4) + rect(17.4, 33.4, 4.6, 1)],
      ["#ffffff", disc(19.7, 31.6, 1.9) + disc(30.7, 31.6, 1.9), "lamp"],
      [RED, disc(25.2, 44.4, 1.2) + rect(25, 38, 0.5, 6)],
    ],
    beacons: [[-9, 63]],
  },
  qingdao: {
    far: "hills", ground: "water", half: 50, roof: "#d9694f", walls: ["#f7e6c4", "#fbf4e8", "#efd9b0"],
    parts: [
      ["#7fb894", "M-54 0Q-38 12-18 10Q-4 8 6 0z"],
      ["#ecd3a0", rect(-34, 8, 5.6, 21) + rect(-22, 8, 5.6, 21) + rect(-29, 8, 8, 14) + disc(-25.2, 17, 1.9), undefined, "evenodd"],
      ["#c9573f", poly([-34.8, 29], [-31.2, 45], [-27.6, 29]) + poly([-22.8, 29], [-19.2, 45], [-15.6, 29]) + poly([-29.4, 22], [-25.2, 26.4], [-21, 22])],
      ["#8a6d4f", rect(-31.5, 45, 0.6, 3.6) + rect(-32.4, 46.8, 2.4, 0.6) + rect(-19.5, 45, 0.6, 3.6) + rect(-20.4, 46.8, 2.4, 0.6)],
      ["#fbf4e8", rect(-48, 3, 9, 9) + rect(-12, 4, 10, 8)],
      ["#d9694f", poly([-49.4, 12], [-43.5, 17], [-37.6, 12]) + poly([-13.4, 12], [-7, 17], [-0.6, 12])],
      ["#d3cdc0", rect(0, 0, 58, 3) + "M12 3H40V6H12z"],
      ["#b9553f", at([16.4, 20.8, 25.2, 29.6, 34], (x) => rect(x, 6, 1.3, 8)) + rect(19, 18, 14, 4)],
      ["#f3e3c4", rect(18, 6, 15.6, 6)],
      ["#e2a03a", eaves(25.8, 14.6, 13.6, 8, 18.6) + eaves(25.8, 11, 21.6, 0.7, 32)],
      [GOLD, disc(25.8, 32.6, 1.2)],
    ],
    front: [["#ffffff", poly([-24, 0.4], [-24, 10], [-18, 0.4]) + poly([-25, 0.4], [-25, 7.6], [-28.6, 0.4])], ["#5b6f86", poly([-29.6, 0], [-17, 0], [-19, -2], [-28, -2])]],
  },
  dalian: {
    far: "hills", ground: "water", half: 72,
    parts: [
      ["#7fb894", "M-26 0Q0 19 27 0z"],
      ["#f3e3c4", rect(-6.4, 8, 12.8, 12.6) + rect(-10.6, 6, 4.4, 17) + rect(6.2, 6, 4.4, 17) + rect(-2.2, 20, 4.4, 8), "tower"],
      ["#6f86a0", poly([-11.4, 23], [-8.4, 31.4], [-5.4, 23]) + poly([5.4, 23], [8.4, 31.4], [11.4, 23]) + poly([-3.2, 28], [0, 38.6], [3.2, 28])],
      [
        "#dfe9f2",
        rect(-72, 7.6, 144, 1.6) +
          rect(-72, 11, 144, 1) +
          at([-30, 30], (x) => rect(x - 3, 0, 1.6, 37) + rect(x + 1.4, 0, 1.6, 37) + at([15, 24, 33], (y) => rect(x - 3, y, 6, 1.4))) +
          "M-30 36.6Q0 3 30 36.6V35.2Q0 1.4-30 35.2zM-30 36.6Q-50 13-72 11.6V10.8Q-50 11.6-30 35.2zM30 36.6Q50 13 72 11.6V10.8Q50 11.6 30 35.2z" +
          each(22, (i) => {
            const a = Math.abs(-63 + i * 6);
            const y = a < 30 ? 11 + (a / 30) ** 2 * 24 : 11 + (1 - (a - 30) / 42) ** 2 * 24;
            return a > 26 && a < 34 ? "" : rect(-63.2 + i * 6, 11, 0.4, Math.max(0, y - 11.4));
          }),
      ],
    ],
    front: [["#ffffff", poly([42, 0.6], [42, 15], [50, 0.6]) + poly([41, 0.6], [41, 11.4], [36, 0.6])], ["#5b6f86", poly([35, 0], [51, 0], [49, -2], [37, -2])]],
    beacons: [[-30, 37], [30, 37]],
  },
  shenyang: {
    far: "flat", ground: "bushes", half: 46, roof: "#d3a13e", walls: ["#e9c9a8", "#e2b08c", "#efe1cb"],
    parts: [
      [WHITE, rect(-44, 0, 8, 23), "tower"],
      ["#e9e4da", poly([32, 0], [34.4, 36], [36, 36], [38.4, 0]) + rect(34.7, 36, 1, 20)],
      ["#8ea6bb", poly([30.4, 38.4], [32, 35.4], [38.4, 35.4], [40, 38.4], [38.6, 40.8], [31.8, 40.8])],
      ["#e4ddd0", rect(-23, 0, 46, 2.4) + rect(-18.6, 2.4, 37.2, 2.2)],
      ["#b9443a", at([-14.4, -9, -3.6, 2, 7.4, 12.8], (x) => rect(x, 4.6, 1.8, 9)) + rect(-10, 20, 20, 5)],
      ["#e8c39a", rect(-12.6, 4.6, 25.2, 8)],
      ["#8f2f2b", each(5, (i) => rect(-10.8 + i * 4.8, 4.6, 2.6, 6.6))],
      ["#3f8f6f", eaves(0, 19.4, 12.6, 11, 20) + eaves(0, 15, 23.6, 5, 33.6)],
      ["#eec04c", eaves(0, 17.4, 13.8, 10.6, 20.2) + eaves(0, 13.2, 24.8, 0.9, 40.4)],
      [GOLD, disc(0, 41.6, 1.9) + rect(-0.4, 43, 0.8, 2.6)],
    ],
    beacons: [[35.2, 56]],
  },
  harbin: {
    far: "flat", ground: "grass", plants: "pine", half: 40, roof: "#7f93a8", walls: ["#f3dfb4", "#f0c9a0", "#cfe0d2"],
    parts: [
      ["#b5553f", rect(-20, 0, 40, 14) + rect(-26, 0, 7, 11) + rect(19, 0, 7, 11) + rect(-8.4, 14, 16.8, 12)],
      ["#d98a6c", arch(0, 0, 9, 11.4) + at([-14, 14], (x) => arch(x, 3, 5.4, 9)) + at([-4.8, 0, 4.8], (x) => arch(x, 16, 2.6, 8))],
      ["#7c332a", arch(0, 0, 5, 8) + at([-14, 14], (x) => arch(x, 4, 2.8, 6))],
      ["#f3dfb4", rect(-20.6, 13.4, 41.2, 1.1) + rect(-9, 25.4, 18, 1.2)],
      ["#3f8f78", onion(0, 26.4, 11, 22) + poly([-27, 11], [-22.5, 25], [-18, 11]) + poly([18, 11], [22.5, 25], [27, 11]) + poly([-6, 13.6], [0, 19], [6, 13.6]) + poly([-17.6, 14.2], [-14, 20.4], [-10.4, 14.2]) + poly([10.4, 14.2], [14, 20.4], [17.6, 14.2])],
      ["#58ab92", "M-9.6 33C-10 38-5 42-1.4 45.6C-4 41-7 38-6.6 31z"],
      [GOLD, rect(-0.4, 48, 0.8, 7) + rect(-2, 51.4, 4, 0.8) + at([-22.5, 22.5], (x) => disc(x, 25.6, 1.1) + rect(x - 0.3, 26, 0.6, 3.8) + rect(x - 1.1, 27.8, 2.2, 0.6))],
    ],
  },
  fuzhou: {
    far: "hills", ground: "bushes", half: 50, roof: "#56657a", walls: ["#fbfaf6", "#f4ead9", "#ffffff"],
    parts: [
      ["#f7f4ec", whitePagoda.walls],
      ["#c5beb0", whitePagoda.roofs],
      [GOLD, rect(1.6, whitePagoda.top - 1, 0.8, 5)],
      ["#fbfaf6", "M-50 0V13Q-46.4 13-44.6 17Q-41.4 21.6-38 17Q-36.4 13-33 13V0zM-32 0V10Q-29 10-27.4 13.4Q-24.8 17-22 13.4Q-20.6 10-17.6 10V0zM20 0V12Q23.4 12 25 16Q28 20.4 31.2 16Q32.8 12 36 12V0z"],
      ["#56657a", "M-51 12.4Q-46.8 12.6-45 16.6Q-41.4 21.4-37.8 16.6Q-36 12.6-32 12.4V14Q-35.4 14.2-37 18Q-41.4 23.4-45.8 18Q-47.6 14.2-51 14zM-33 9.4Q-29.4 9.6-27.8 13Q-24.8 16.8-21.8 13Q-20.2 9.6-16.6 9.4V11Q-19.4 11.2-21 14.4Q-24.8 18.8-28.6 14.4Q-30.2 11.2-33 11zM19 11.4Q23 11.6 24.6 15.6Q28 20 31.6 15.6Q33.2 11.6 37 11.4V13Q33.8 13.2 32.4 17Q28 22 23.8 17Q22.2 13.2 19 13z"],
      ["#8a6d4f", "M43 0Q44.4 6 41.6 12L43.4 12.6L45 8L46.6 13L48.4 12.4Q46.4 6 48 0z"],
      ["#4f9c6c", disc(45, 17.4, 10.6, 6.6) + disc(38.6, 14, 6, 4.4) + disc(51.4, 14.4, 6, 4.4)],
      ["#ffe08a", rect(-43, 4, 3, 4) + rect(-26.4, 3.4, 3, 4) + rect(26.6, 4, 3, 4), "lamp"],
    ],
  },
  xiamen: {
    far: "hills", ground: "water", plants: "palm", half: 50,
    parts: [
      [WHITE, rect(-5, 0, 8, 20) + rect(41, 0, 8, 22), "tower"],
      ["#7fb894", "M-54 0Q-46 10-36 10.6Q-22 10-8 0z"],
      ["#b8ab98", "M-51 3Q-50 17-44 17.6Q-40 17-39.4 9z"],
      ["#f7eedd", rect(-36, 9, 20, 7) + rect(-31, 16, 10, 4)],
      ["#d3c3a4", rect(-36.6, 15.4, 21.2, 1.2) + each(6, (i) => rect(-35 + i * 3.5, 9, 0.9, 6.4))],
      ["#cf5a48", dome(-26, 20, 5.6, 8.4)],
      ["#f7eedd", rect(-26.8, 28, 1.6, 2.6)],
      ["#a9d4ee", "M8 0C7 20 11 40 20.4 54C22 40 22 20 21 0zM25 0C24 22 28 40 37 50C39 36 39 18 38 0z", "tower"],
      ["#eef5fa", "M8 0C7 20 11 40 20.4 54C13.6 38 11.4 20 12 0zM25 0C24 22 28 40 37 50C30.6 36 28.4 20 29 0z"],
    ],
    beacons: [[20.4, 54], [37, 50]],
  },
  kunming: {
    far: "hills", ground: "bushes", half: 46, roof: "#dd9a5e", walls: ["#fbf4e8", "#f3e3c4", "#f7eedd"],
    parts: [
      ["#cdbf9f", rect(-34, 0, 68, 2)],
      ["#b9443a", at([-29, -12, 12, 29], (x) => rect(x - 1.5, 2, 3, Math.abs(x) > 20 ? 17 : 25))],
      ["#d8cdb8", at([-29, -12, 12, 29], (x) => rect(x - 2.6, 2, 5.2, 3.4))],
      ["#2f7f8f", rect(-29, 15, 17, 3) + rect(12, 15, 17, 3) + rect(-12, 22, 24, 3.6)],
      [GOLD, rect(-29, 18, 17, 1) + rect(12, 18, 17, 1) + rect(-12, 25.6, 24, 1.1) + rect(-4.6, 22.5, 9.2, 2.6)],
      ["#c65a48", rect(-31, 19, 20, 3.4) + rect(11, 19, 20, 3.4) + rect(-12.6, 26.7, 25.2, 4.4)],
      ["#e2a03a", eaves(-21, 14, 22, 7, 28.4) + eaves(21, 14, 22, 7, 28.4) + eaves(0, 18.6, 31, 9.6, 40)],
      ["#4f8f6f", rect(-28.4, 28, 14.8, 1.2) + rect(13.6, 28, 14.8, 1.2) + rect(-10, 39.6, 20, 1.4)],
      ["#ffffff", at([-40, 36, 43], (x) => `M${x - 4} ${32 + (x % 5)}q2 2.6 4 .4q2 2.2 4-.4q-2 1.2-4-1.4q-2 2.6-4 1.4z`)],
    ],
  },
  lhasa: {
    far: "peaks", ground: "grass", half: 58, roof: "#c9a06a", walls: ["#fbf6ec", "#f6ecd9", "#ffffff"],
    parts: [
      ["#b79d78", "M-62 0Q-48 7-40 14L-30 17H34L44 12Q52 5 62 0z"],
      ["#fbf8f1", poly([-44, 8], [-41.4, 24], [-14, 24], [-14, 8]) + poly([14, 8], [14, 26], [39, 26], [42, 8]) + poly([-18, 4], [-15, 20], [15, 20], [18, 4])],
      ["#dcd3c0", poly([-40, 3], [-12, 12], [-12, 10.4], [-38, 2]) + poly([42, 2], [12, 13], [12, 11.4], [40, 1])],
      ["#a5463c", poly([-15.6, 18], [-13.6, 38], [13.6, 38], [15.6, 18])],
      ["#7c332a", rect(-14, 36.4, 28, 1.8) + rect(-41.6, 22.8, 27.6, 1.5) + rect(14, 24.8, 25.2, 1.5)],
      ["#4f5a68", each(3, (r) => each(7, (i) => rect(-39 + i * 3.5, 11 + r * 4, 1.5, 2.2))) + each(3, (r) => each(6, (i) => rect(17 + i * 3.7, 11.6 + r * 4.3, 1.5, 2.2))) + each(4, (r) => each(6, (i) => rect(-11.4 + i * 4.1, 20.6 + r * 4, 1.6, 2.3)))],
      [GOLD, at([-8, 0, 8], (x) => eaves(x, 4.4, 38, 2.2, 42.6)) + at([-32, 28], (x) => eaves(x, 5, x < 0 ? 24.2 : 26.2, 2.6, x < 0 ? 28.6 : 30.6)) + rect(-0.3, 42, 0.6, 3)],
    ],
  },
  jinan: {
    far: "hills", ground: "water", half: 46, roof: "#64748a", walls: ["#fbf4e8", STONE, "#efe1cb"],
    parts: [
      ["#cbd3da", rect(-24, 0, 48, 3.2)],
      ["#e6c294", lakeTower.walls],
      ["#ffd37e", each(5, (i) => each(5, (k) => rect(-0.9 + (k - 2) * (4.3 - i * 0.42), 4 + i * 8.8, 1.9, 3.6))), "lamp"],
      ["#8a5f42", lakeTower.roofs],
      [GOLD, disc(0, lakeTower.top + 0.2, 1.4) + rect(-0.4, lakeTower.top + 1, 0.8, 3.4)],
      ["#7c6248", at([-35, 36], (x) => poly([x - 1, 0], [x - 0.5, 12], [x + 0.5, 12], [x + 1, 0]))],
      ["#6fb07c", at([-35, 36], (x) => `M${x - 7.4} 2.6Q${x - 9.6} 14 ${x - 3} 17.6Q${x} 19.4 ${x + 3} 17.6Q${x + 9.6} 14 ${x + 7.4} 2.6Q${x + 6.2} 8 ${x + 4.8} 3.8Q${x + 3.6} 9 ${x + 2.2} 5.4Q${x} 10 ${x - 2.2} 5Q${x - 3.6} 9 ${x - 4.8} 3.4Q${x - 6.2} 8 ${x - 7.4} 2.6z`)],
    ],
    // the three springs
    front: [["#ffffff", at([-11, 0, 11], (x) => `M${x - 4} -2.6Q${x - 2.6} 1.6 ${x} 2Q${x + 2.6} 1.6 ${x + 4} -2.6Q${x} -1.2 ${x - 4} -2.6z`)]],
  },
  changchun: {
    far: "flat", ground: "grass", plants: "pine", half: 52, walls: [STONE, "#efe1cb", "#e9d7bd", PANE],
    parts: [
      ["#f1e6cf", rect(-46, 0, 92, 12) + rect(-14, 12, 28, 8) + rect(-48, 0, 12, 15) + rect(36, 0, 12, 15), "tower"],
      ["#d8c6a3", rect(-46, 11.4, 92, 1.2) + rect(-10, 0, 20, 4) + each(6, (i) => rect(-9.4 + i * 3.5, 4, 1.4, 8))],
      ["#4f8f7a", eaves(0, 19, 19.6, 12, 26.4) + eaves(-42, 8.6, 14.6, 4.4, 19.4) + eaves(42, 8.6, 14.6, 4.4, 19.4)],
      ["#f1e6cf", rect(-9, 26, 18, 4)],
      ["#4f8f7a", eaves(0, 13.6, 29.4, 7.4, 38)],
      [GOLD, rect(-7.8, 37.6, 15.6, 1.1)],
    ],
  },
  taiyuan: {
    far: "hills", ground: "bushes", half: 40, roof: "#6b7a8e", walls: ["#e9d7bd", "#efe1cb", "#dcc7a4"],
    parts: [
      [WHITE, rect(-38, 0, 8, 21) + rect(30, 0, 8, 26), "tower"],
      ["#d8b184", twins[0].walls + twins[1].walls],
      ["#94785c", twins[0].roofs + twins[1].roofs],
      [GOLD, at([-15, 13], (x) => rect(x - 0.4, twins[0].top - 1, 0.8, 4))],
      ["#b9553f", rect(-7, 0, 12, 7)],
      ["#5f7187", eaves(-1, 9, 7, 5.4, 12.6)],
    ],
  },
  shijiazhuang: {
    far: "hills", ground: "water", half: 58,
    parts: [
      [WHITE, rect(-26, 0, 8, 29) + rect(20, 0, 8, 25), "tower"],
      [GLASS, rect(-15, 0, 8, 38) + rect(10, 0, 8, 33), "tower"],
      [PANE, rect(-5, 0, 7, 24), "tower"],
      [
        "#d6cdbb",
        "M-58 0V5.4Q0 25 58 5.4V0H39Q0 23.4-39 0z" + "M-39.6 3.6A4.4 4.4 0 0 0-30.8 7.6L-31.6 5.6zM39.6 3.6A4.4 4.4 0 0 1 30.8 7.6L31.6 5.6zM-29.4 6.6A3.6 3.6 0 0 0-22.4 10.2L-23 9.4zM29.4 6.6A3.6 3.6 0 0 1 22.4 10.2L23 9.4z",
        undefined,
        "evenodd",
      ],
      ["#b8ad98", "M-39 0Q0 23.4 39 0H36.6Q0 21.4-36.6 0z"],
      ["#efe8da", each(23, (i) => rect(-55.4 + i * 5, 6 + (1 - (Math.abs(-55 + i * 5) / 58) ** 2) * 9.6, 0.9, 3.4)) + "M-58 7.6Q0 27.4 58 7.6V8.6Q0 28.4-58 8.6z"],
    ],
  },
  lanzhou: {
    far: "hills", ground: "water", half: 60,
    parts: [
      ["#a9b48a", "M-60 0Q-20 30 6 24Q30 26 60 0z"],
      ["#f6f1e6", rect(-6, 22, 12, 4) + "M-3.6 26Q-5.4 33-1.8 35H1.8Q5.4 33 3.6 26z" + poly([-1.4, 35], [-0.5, 43], [0.5, 43], [1.4, 35])],
      [GOLD, disc(0, 43.6, 1.1)],
      ["#b9553f", at([-22, 21], (x) => rect(x - 4.4, 14, 8.8, 4.6))],
      ["#5f7187", at([-22, 21], (x) => eaves(x, 7.2, 18.2, 4, 23.6))],
      ["#cbbfa8", at([-39, -13, 13, 39], (x) => poly([x - 2.6, -3], [x - 1.8, 5.6], [x + 1.8, 5.6], [x + 2.6, -3]))],
      ["#64829b", rect(-64, 5.4, 128, 1.8) + at([-52, -26, 0, 26, 52], (x) => `M${x - 13} 7Q${x} 23.4 ${x + 13} 7H${x + 11.4}Q${x} 21 ${x - 11.4} 7z` + each(7, (i) => rect(x - 9.3 + i * 3, 7, 0.6, 7.2 - ((i - 3) / 3) ** 2 * 4.6)) + each(3, (i) => line(x - 9 + i * 3, 7, x - 6 + i * 3, 11.4 + i * 1.2, 0.5) + line(x + 9 - i * 3, 7, x + 6 - i * 3, 11.4 + i * 1.2, 0.5)))],
    ],
  },
  hohhot: {
    far: "hills", ground: "grass", half: 58, walls: [STONE, "#efe1cb", WHITE],
    parts: [
      ["#f7f4ec", at([-36, 34], (x) => rect(x - 13, 0, 26, 8.4)) + rect(-17, 0, 34, 11)],
      ["#ffffff", at([-36, 34], (x) => `M${x - 14} 8Q${x - 6} 16.6 ${x - 2.4} 17.4H${x + 2.4}Q${x + 6} 16.6 ${x + 14} 8z`) + "M-18.4 10.6Q-8 21.6-3.2 22.6H3.2Q8 21.6 18.4 10.6z"],
      ["#4a86c8", at([-36, 34], (x) => rect(x - 13, 5.8, 26, 1.6) + rect(x - 2.6, 17, 5.2, 1.7)) + rect(-17, 7.6, 34, 2) + rect(-3.6, 22.2, 7.2, 2.2) + "M-12 14.6Q-9 16-10 18.4L-7.4 19.4Q-6.4 15.6-9 13.8zM12 14.6Q9 16 10 18.4L7.4 19.4Q6.4 15.6 9 13.8z"],
      ["#d8563f", at([-36, 34], (x) => rect(x - 2, 0, 4, 5.6)) + rect(-2.8, 0, 5.6, 7.4)],
      [GOLD, rect(-0.4, 0, 0.8, 7.4) + rect(-0.5, 24, 1, 5) + disc(0, 29.4, 1.3)],
      ["#8a6d4f", rect(-16.9, 0, 0.8, 34) + rect(20.4, 0, 0.8, 30)],
      ["#4a86c8", poly([-16.4, 34], [-6, 30.6], [-16.4, 28.4])],
      ["#e8b63e", poly([21, 30], [30.6, 27], [21, 24.6])],
    ],
  },
  urumqi: {
    far: "peaks", ground: "bushes", plants: "pine", half: 46, walls: ["#efd9b0", "#e9c9a8", STONE, WHITE],
    parts: [
      [WHITE, rect(36, 0, 8, 26), "tower"],
      ["#d99a6a", rect(-42, 0, 32, 13) + rect(-29, 13, 7, 5) + rect(8, 0, 25, 11), undefined],
      ["#8a4f35", at([-38, -32.6, -19.4, -14], (x) => arch(x, 0, 3.6, 8.4)) + arch(-26, 0, 6, 11) + at([12.4, 18, 23.6, 29.2], (x) => arch(x, 0, 3.6, 7.4))],
      ["#f3dcb8", rect(-42.6, 12.4, 33, 1.3) + rect(7.4, 10.4, 26, 1.3)],
      ["#3f97a0", onion(-25.5, 18, 5, 10) + onion(-39, 13.6, 2.7, 6) + onion(-13, 13.6, 2.7, 6) + onion(20.5, 11.6, 4.2, 9)],
      ["#c47f55", poly([-5.4, 0], [-3.9, 38], [3.9, 38], [5.4, 0])],
      ["#8a4f35", at([7, 14, 21, 28], (y) => rect(-5.1 + y * 0.036, y, 10.2 - y * 0.072, 1.1) + each(4, (i) => poly([-3.9 + i * 2.2, y + 3.4], [-2.9 + i * 2.2, y + 4.8], [-1.9 + i * 2.2, y + 3.4], [-2.9 + i * 2.2, y + 2])))],
      ["#f3dcb8", rect(-5, 37.4, 10, 1.6) + rect(-3.4, 39, 6.8, 5)],
      ["#3f97a0", onion(0, 44, 3.6, 9)],
      [GOLD, rect(-0.35, 52.4, 0.7, 4)],
    ],
  },
  yinchuan: {
    far: "peaks", ground: "sand", half: 56, roof: "#b9956a", walls: ["#e9d0a4", "#efdcb8", "#dcc194"],
    parts: [
      ["#dcb988", "M-54 0Q-51 14-42 20.6Q-38 23.4-34 20.6Q-25 14-22 0zM-16 0Q-11 21 0 29.6Q4 32.4 8 29.6Q19 21 24 0zM30 0Q32.4 10 39.4 15Q43 17.4 46.6 15Q53.6 10 56 0z"],
      ["#c09a66", at([4.6, 9, 13.4], (y) => `M${n(-52.6 + y * 0.55)} ${y}Q-38 ${n(y - 1.6)} ${n(-23.4 - y * 0.55)} ${y}V${y + 0.9}Q-38 ${n(y - 0.7)} ${n(-52.6 + y * 0.55)} ${y + 0.9}z`) + at([6, 12, 18, 24], (y) => `M${n(-14.6 + y * 0.52)} ${y}Q4 ${y - 2} ${n(22.6 - y * 0.52)} ${y}V${y + 1}Q4 ${y - 1} ${n(-14.6 + y * 0.52)} ${y + 1}z`) + at([4.4, 9.4], (y) => `M${n(31.4 + y * 0.6)} ${y}Q43 ${n(y - 1.4)} ${n(54.6 - y * 0.6)} ${y}V${y + 0.8}Q43 ${n(y - 0.6)} ${n(31.4 + y * 0.6)} ${y + 0.8}z`)],
      ["#c9a573", rect(-58, 0, 5, 7) + rect(24, 0, 5, 9) + rect(-21, 0, 4, 6)],
    ],
  },
  xining: {
    far: "peaks", ground: "grass", half: 56, roof: "#c9a06a", walls: ["#efe1cb", "#fbf6ec", "#e9c9a8"],
    parts: [
      ["#b9553f", rect(-15, 12, 30, 8) + rect(-10.6, 24.6, 21.2, 5)],
      ["#fbf6ec", rect(-20, 0, 40, 12)],
      ["#eec04c", eaves(0, 19, 19.4, 12, 25.4) + eaves(0, 14, 28.8, 7.4, 38)],
      [GOLD, disc(0, 39, 1.6) + rect(-0.4, 40, 0.8, 3)],
      ["#ffffff", eight.map((o) => o.body).join("")],
      ["#d8563f", each(8, (i) => rect(-48.3 + i * 13, 6.6, 0.01, 0.01) + rect(-46.3 + i * 13, 5.6, 1.7, 3))],
      ["#dfa93a", eight.map((o) => o.gold).join("")],
    ],
  },
  nanning: {
    far: "hills", ground: "bushes", plants: "palm", half: 46,
    parts: [
      [WHITE, rect(-44, 0, 8, 23), "tower"],
      [GLASS, rect(36, 0, 8, 31), "tower"],
      ["#dfe7ee", rect(-32, 0, 64, 8) + rect(-26, 8, 52, 2.6)],
      ["#b9c8d6", each(13, (i) => rect(-30.6 + i * 5, 1, 1.2, 7))],
      ["#f7e3e6", "M-21 10.6Q-22 25-14 35Q-10 41-10.6 47.6L-7 43.4L-5.4 50L-2 44.4L0 51.4L2 44.4L5.4 50L7 43.4L10.6 47.6Q10 41 14 35Q22 25 21 10.6z"],
      ["#e59aa8", "M-7 43.4Q-9 32-13.4 10.6H-12.2Q-7.4 32-7 43.4zM-2 44.4Q-3.4 30-4.8 10.6H-3.6Q-2.2 30-2 44.4zM2 44.4Q3.4 30 4.8 10.6H3.6Q2.2 30 2 44.4zM7 43.4Q9 32 13.4 10.6H12.2Q7.4 32 7 43.4z"],
    ],
  },
  hefei: {
    far: "flat", ground: "water", half: 46, roof: "#56657a", walls: ["#fbfaf6", "#f2efe8", "#ffffff"],
    parts: [
      [WHITE, rect(26, 0, 8, 28), "tower"],
      [GLASS, rect(36, 0, 8, 35), "tower"],
      ["#cbd3da", rect(-26, 0, 40, 4)],
      ["#fbf6ec", breeze.walls],
      ["#a5463c", each(5, (i) => at([-0.62, -0.31, 0.31, 0.62], (k) => rect(-6 + k * (14.5 - i * 1.8) - 0.5, 4 + i * 8, 1, 4.6)))],
      ["#56657a", breeze.roofs],
      [GOLD, disc(-6, breeze.top + 0.2, 1.3) + rect(-6.4, breeze.top + 1, 0.8, 3.4)],
    ],
    // the lotus of Lord Bao's pond
    front: [
      ["#5fae86", at([16, 25, 35, -34, -25], (x) => disc(x, -1, 4, 1.1))],
      ["#f3a6b8", at([20, 31, -30], (x) => `M${x} 5.4Q${x - 2} 3.4 ${x - 1.2} .8H${x + 1.2}Q${x + 2} 3.4 ${x} 5.4zM${x - 1} .8Q${x - 3.6} 1.6 ${x - 3.4} 4Q${x - 1.6} 3.4 ${x - 0.6} .8zM${x + 1} .8Q${x + 3.6} 1.6 ${x + 3.4} 4Q${x + 1.6} 3.4 ${x + 0.6} .8z`)],
    ],
  },
  nanchang: {
    far: "flat", ground: "water", half: 54,
    parts: [
      ["#f3f6f9", ring(38, 24, 15.6, 1.3) + spokes(38, 24, 15, 9, 0.4)],
      ["#c9d5e0", poly([31, 0], [37.2, 24.6], [38.8, 24.6], [45, 0], [43, 0], [38, 21], [33, 0])],
      ["#b8ad9c", rect(-48, 0, 62, 6.4) + rect(-40, 6.4, 46, 3)],
      ["#9c907e", teeth(-48, 6.4, 8, 2.6) + teeth(6.4, 6.4, 8, 2.6)],
      ["#c0503f", rect(-34, 9.4, 34, 6) + rect(-29, 18.8, 24, 5.6) + rect(-26.4, 28, 18.8, 5) + rect(-45, 6.4, 7, 6) + rect(4, 6.4, 7, 6)],
      ["#f4e2c0", each(7, (i) => rect(-32.6 + i * 4.8, 9.8, 2.4, 4.4)) + each(5, (i) => rect(-27.8 + i * 4.8, 19.2, 2.4, 4)) + each(4, (i) => rect(-25.2 + i * 4.6, 28.4, 2.4, 3.6))],
      ["#4f9c86", eaves(-17, 22, 14.6, 14, 19.4) + eaves(-17, 17.6, 23.6, 11, 28.6) + eaves(-17, 14.6, 32.4, 6.4, 42) + eaves(-41.5, 5.8, 12, 1.4, 17) + eaves(7.5, 5.8, 12, 1.4, 17)],
      [GOLD, rect(-23.6, 41.6, 13.2, 1.2) + rect(-24.4, 42, 1, 2.2) + rect(-10.6, 42, 1, 2.2)],
    ],
  },
  guiyang: {
    far: "hills", ground: "water", half: 52, roof: "#56657a", walls: ["#f4ead9", "#efe1cb", STONE],
    parts: [
      ["#7fae92", "M-52 0Q-47 17-41 19Q-35 17-31 0zM30 0Q34 21 41 23Q48 21 53 0z"],
      ["#cdc4b2", "M-62 5.4H62V8H-62z" + "M-62 0V6H62V0H57A6 6 0 0 1 45 0H39A6 6 0 0 1 27 0H20V-2H-20V0H-27A6 6 0 0 1-39 0H-45A6 6 0 0 1-57 0z"],
      ["#8f9a8c", "M-20-4Q-18 6-10 8.4H10Q18 6 20-4z"],
      ["#f4ead9", onTheRock.walls],
      ["#b9443a", each(3, (i) => at([-0.64, -0.33, 0.33, 0.64], (k) => rect(k * (14 - i * 2.6) - 0.55, 8 + i * 9.4, 1.1, 5.6)))],
      ["#3f7f6d", onTheRock.roofs],
      [GOLD, disc(0, onTheRock.top + 0.2, 1.5) + rect(-0.4, onTheRock.top + 1, 0.8, 3.4)],
      ["#ffe08a", rect(-1.6, 9, 3.2, 4) + rect(-1.4, 18.4, 2.8, 3.4), "lamp"],
    ],
  },
  haikou: {
    far: "flat", ground: "water", plants: "palm", half: 56,
    parts: [
      ["#dfe9f2", rect(8, 6, 56, 1.8) + poly([33, 0], [36.4, 47], [37.6, 47], [41, 0], [39.2, 0], [37, 30], [34.8, 0]) + each(7, (i) => line(37, 45 - i * 3, 11 + i * 3.6, 7.4, 0.4) + line(37, 45 - i * 3, 63 - i * 3.6, 7.4, 0.4))],
      ...([["#f6d9a8", -54, 15], ["#f2b6a0", -43, 18], ["#cfe6d6", -32, 14], ["#fbf0dc", -21, 19], ["#f2c9a0", -10, 15]] as const).flatMap(([c, x, h], i): Part[] => [
        [c, rect(x, 0, 10.6, h) + (i % 2 ? `M${x} ${h}Q${x + 5.3} ${h + 7.4} ${x + 10.6} ${h}z` : rect(x + 2.4, h, 5.8, 2.6) + rect(x, h, 1.6, 1.8) + rect(x + 9, h, 1.6, 1.8))],
        ["#ffffff", rect(x - 0.3, h - 1.2, 11.2, 1.1) + rect(x - 0.3, 6.6, 11.2, 0.9)],
        ["#7f93a8", arch(x + 3, 0, 3.6, 5.6) + arch(x + 7.8, 0, 3.6, 5.6) + arch(x + 3, 8.6, 2.4, 4) + arch(x + 7.8, 8.6, 2.4, 4)],
      ]),
    ],
    beacons: [[37, 47]],
  },
  macau: {
    far: "hills", ground: "bushes", plants: "palm", half: 48, roof: "#d98a5e", walls: ["#f7d98f", "#f2b6a0", "#cfe6d6", "#fbf4e8"],
    parts: [
      [WHITE, rect(-46, 0, 8, 21), "tower"],
      ["#d3cdc0", each(5, (i) => rect(-24 + i * 1.4, i * 1.5, 34 - i * 2.8, 1.6))],
      [
        "#efdcb6",
        rect(-18, 7.4, 22, 9) + rect(-17, 16.4, 20, 8) + rect(-14, 24.4, 14, 6.4) + poly([-14, 30.8], [-7, 38], [0, 30.8]) + "M-17 24.4Q-14.6 25-14 30.8V24.4zM3 24.4Q.6 25 0 30.8V24.4z" + arch(-7, 7.4, 4.4, 7) + arch(-14, 7.4, 3, 5.4) + arch(0, 7.4, 3, 5.4) + at([-13.6, -7, -0.4], (x) => arch(x, 17.6, 2.6, 5)) + arch(-7, 25.4, 2.6, 4),
        undefined,
        "evenodd",
      ],
      ["#d3b98a", rect(-18.8, 15.8, 23.6, 1.2) + rect(-17.8, 23.8, 21.6, 1.2) + rect(-14.6, 30.2, 15.2, 1.1) + at([-17, -10.6, -4.2, 2.2], (x) => rect(x - 0.1, 7.4, 1, 8.4))],
      ["#9c8a68", rect(-7.3, 38, 0.6, 5) + rect(-8.5, 40.4, 3, 0.6)],
      ["#e9b94a", "M22 0C22 8 24 14 25.4 18C20 21 17.4 26 17 33C20.6 31 23 31.4 25 34C24.4 40 26 47 30 53C34 47 35.6 40 35 34C37 31.4 39.4 31 43 33C42.6 26 40 21 34.6 18C36 14 38 8 38 0z", "tower"],
      ["#fbe2a0", "M30 53C27.4 44 27 30 28.4 18H31.6C33 30 32.6 44 30 53z"],
    ],
    beacons: [[30, 53]],
  },
  kaohsiung: {
    far: "hills", ground: "water", plants: "palm", half: 50,
    parts: [
      [WHITE, rect(-48, 0, 8, 23) + rect(20, 0, 8, 19), "tower"],
      [PANE, rect(-38, 0, 8, 17), "tower"],
      ["#8fbfe0", "M-17 0V32H-7V46L-3 49V54H3V49L7 46V32H17V0H7V17H-7V0z", "tower"],
      ["#e4eef6", rect(-17.6, 31, 10.6, 1.4) + rect(7, 31, 10.6, 1.4) + rect(-7.4, 45.4, 14.8, 1.2) + poly([-1, 54], [0, 63], [1, 54])],
      ["#f6cf66", straits.walls],
      ["#e07a4a", straits.roofs],
      [RED, rect(28.6, straits.top - 1, 0.8, 4) + rect(20, 0, 26, 1.8)],
    ],
    front: [["#ffffff", rect(-42, 1, 10, 3.4) + rect(-39, 4.4, 5, 2.6)], ["#e2574c", rect(-37.6, 7, 2, 2.6)], ["#5b6f86", poly([-46, 1.4], [-28, 1.4], [-31, -2], [-44, -2])]],
    beacons: [[0, 63]],
  },
  vancouver: {
    far: "peaks", ground: "water", plants: "pine", half: 54, walls: [WHITE, "#cfe6f3", "#b9dcee", "#e3eef6"],
    parts: [
      [GLASS, rect(-46, 0, 9, 21) + poly([18, 0], [18, 34], [25, 30], [25, 0]) + rect(39, 0, 7, 27), "tower"],
      [WHITE, poly([-35, 0], [-35, 29], [-27, 33], [-27, 0]) + rect(7, 0, 9, 28), "tower"],
      ["#8fc4e4", rect(-24, 0, 8, 25) + rect(28, 0, 9, 22) + rect(-13, 0, 7, 33), "tower"],
      ["#e9eef3", rect(-3.2, 0, 6.4, 38), "tower"],
      [SLATE, "M-9 40.4a9 3 0 1 1 18 0a9 3 0 1 1-18 0z" + rect(-4.6, 42.6, 9.2, 2.6) + rect(-0.5, 45, 1, 10)],
      ["#e8ecf0", rect(-54, 0, 46, 3)],
      ["#ffffff", each(5, (i) => `M${n(-53 + i * 9)} 3Q${n(-49.8 + i * 9)} 6.5 ${n(-48.6 + i * 9)} 14Q${n(-47.2 + i * 9)} 6.5 ${n(-44 + i * 9)} 3z`)],
    ],
    beacons: [[0, 55]],
  },
  toronto: {
    far: "flat", ground: "water", half: 46,
    parts: [
      [GLASS, rect(-42, 0, 8, 27) + rect(37, 0, 8, 31), "tower"],
      [WHITE, rect(-32, 0, 7, 34) + rect(-13, 0, 5, 17), "tower"],
      [PANE, poly([-23, 0], [-23, 24], [-15, 28], [-15, 0]), "tower"],
      ["#f4f1ec", "M-4.2 0C-2.6 14-1.9 26-1.5 40L-1.1 52H-.45L-.3 64H.3L.45 52H1.1L1.5 40C1.9 26 2.6 14 4.2 0z"],
      [SLATE, "M-6.8 38.6C-6.8 36.6-3 35.4-2 34.6H2C3 35.4 6.8 36.6 6.8 38.6L5.6 41.4H-5.6z" + disc(0, 50.6, 2.3, 1.3)],
      [WHITE, "M9 5Q22 20 35 5z"],
      ["#b9c8d6", rect(9, 0, 26, 5.6)],
    ],
    beacons: [[0, 64]],
  },
  paris: {
    far: "flat", ground: "bushes", half: 24, roof: "#8a9db5", walls: ["#f4ead9", "#efe1cb", "#f7f0e4"],
    parts: [
      ["#a77b5b", "M-18 0C-10.5 8-5.6 21-2.9 42L-1.5 52L-.5 59H.5L1.5 52L2.9 42C5.6 21 10.5 8 18 0H11.2C9.8 6.2 5.6 10.2 0 10.2C-5.6 10.2-9.8 6.2-11.2 0zM-6.2 16.2L-4.7 24.4H4.7L6.2 16.2zM-3.3 28.6L-1.7 40H1.7L3.3 28.6z", undefined, "evenodd"],
      ["#8d6448", rect(-11.8, 12.2, 23.6, 2.7) + rect(-6.9, 25.2, 13.8, 2.1) + rect(-3, 46.2, 6, 1.7)],
    ],
    beacons: [[0, 59]],
  },
  london: {
    far: "flat", ground: "water", half: 50, roof: "#7a8ea3", walls: ["#f0dfc4", "#e4b69c", "#f4ead9"],
    parts: [
      ["#f3f6f9", ring(-30, 20, 16.6, 1.8) + spokes(-30, 20, 15, 8)],
      ["#cfdae4", poly([-34, 0], [-30.4, 20], [-29.6, 20], [-26, 0], [-27.4, 0], [-30, 15], [-32.6, 0])],
      [SAND, rect(-4.4, 0, 8.8, 34) + rect(4, 0, 38, 11.5) + at([8, 14, 20, 26, 32], (x) => poly([x - 1, 11], [x, 16.5], [x + 1, 11])) + rect(37, 0, 8.4, 20) + at([37.9, 41.2, 44.5], (x) => poly([x - 0.9, 20], [x, 24.6], [x + 0.9, 20])), "tower"],
      ["#d8b57e", rect(-5.4, 33.6, 10.8, 10)],
      ["#58788c", poly([-5.4, 43.4], [-3.4, 47], [-3.4, 49], [0, 60], [3.4, 49], [3.4, 47], [5.4, 43.4])],
      ["#ffffff", disc(0, 38.6, 3.6), "lamp"],
    ],
  },
  tokyo: {
    far: "fuji", ground: "bushes", half: 40,
    parts: [
      [WHITE, rect(-38, 0, 9, 24) + rect(26, 0, 9, 29) + rect(28, 29, 5, 3), "tower"],
      [GLASS, rect(-27, 0, 8, 19) + rect(16, 0, 8, 21), "tower"],
      ["#ff6f4e", "M-12.5 0C-7.4 8-4.4 18-2.7 32L-1.4 46L-.5 61H.5L1.4 46L2.7 32C4.4 18 7.4 8 12.5 0H8.2C7 5.2 4 8.4 0 8.4C-4 8.4-7 5.2-8.2 0zM-6 11L-4.4 18.8H4.4L6 11zM-3 26.2L-1.8 35.6H1.8L3 26.2z", undefined, "evenodd"],
      ["#ffffff", rect(-6.8, 20.4, 13.6, 4.2) + rect(-3, 37.4, 6, 3) + rect(-1.3, 47, 2.6, 2.4)],
    ],
    beacons: [[0, 61]],
  },
  sydney: {
    far: "flat", ground: "water", half: 64,
    parts: [
      ["#8398ad", rect(-64, 7.6, 59, 2.4) + "M-59 8Q-34 42-9 8H-11.4Q-34 35-56.6 8z" + at([-50, -44, -38, -32, -26, -20], (x) => rect(x, 9, 0.9, 15.5 - Math.abs(x + 34) * 0.56))],
      ["#dcc7a4", rect(-62, 0, 5, 15) + rect(-11, 0, 5, 15) + rect(4, 0, 52, 4.4)],
      ["#dfe8f1", "M18 4.4C18.6 16 24 25.4 34 29.6C34.6 19 32 10.4 27 4.4zM42 4.4C42.4 10 45.6 15 51 17.4C51.4 12 50 7.6 47.4 4.4z"],
      ["#ffffff", "M8 4.4C8 14 13 21 22 24.4C22.4 16 20 9 15.6 4.4zM30 4.4C30.6 13 35 20.6 43 24C43.4 15.6 41.4 9 37.6 4.4z"],
    ],
  },
  newyork: {
    far: "flat", ground: "water", half: 52,
    parts: [
      [GLASS, poly([25, 0], [26.6, 44], [34.4, 44], [36, 0]) + rect(-44, 0, 10, 23), "tower"],
      [STONE, rect(-30, 0, 11, 28) + rect(30.2, 44, 0.7, 13), "tower"],
      ["#b7c7d6", "M-30 28Q-24.6 40-24.5 47Q-24.4 40-19 28z" + rect(-24.8, 45, 0.6, 8)],
      ["#e8b79b", rect(-17, 0, 6, 26) + rect(39, 0, 10, 26) + rect(41, 26, 6, 4), "tower"],
      [WHITE, rect(13, 0, 9, 30), "tower"],
      ["#efe3cf", rect(-9, 0, 18, 22) + rect(-7, 22, 14, 11) + rect(-5, 33, 10, 7) + rect(-3.2, 40, 6.4, 4), "tower"],
      ["#c9b89c", poly([-1.7, 44], [-0.5, 51], [-0.4, 61], [0.4, 61], [0.5, 51], [1.7, 44])],
    ],
    beacons: [[0, 61], [30.5, 57]],
  },
  losangeles: {
    far: "hills", ground: "grass", plants: "palm", half: 50,
    parts: [
      ["#a8c08a", "M-66 0Q-40 19-12 0z"],
      [WHITE, rect(-46, 9, 26, 5) + rect(-37.4, 14, 8.8, 2.4) + dome(-33, 16.4, 4.4) + dome(-44, 14, 2.8) + dome(-22, 14, 2.8)],
      [GLASS, rect(14, 0, 9, 25) + rect(36, 0, 9, 21), "tower"],
      ["#e8ddd0", rect(-6, 0, 12, 30) + rect(-4.6, 30, 9.2, 6), "tower"],
      ["#cbbda9", rect(-3.4, 36, 6.8, 3.4)],
      [PANE, poly([25, 0], [25, 31], [34, 27], [34, 0]), "tower"],
    ],
  },
  seattle: {
    far: "rainier", ground: "water", plants: "pine", half: 46,
    parts: [
      [GLASS, rect(-44, 0, 9, 25) + rect(29, 0, 9, 24), "tower"],
      [PANE, poly([-33, 0], [-33, 34], [-24, 31], [-24, 0]) + rect(18, 0, 9, 30), "tower"],
      [WHITE, rect(-22, 0, 8, 21) + rect(39, 0, 7, 17), "tower"],
      ["#f4f1ec", "M-8 0C-3.4 14-2.2 22-2.4 30L-4.4 37.4H4.4L2.4 30C2.2 22 3.4 14 8 0H5.4C2.6 10 1.2 18 0 25C-1.2 18-2.6 10-5.4 0zM-13.4 39.4Q0 33.6 13.4 39.4Q9 43 0 43.4Q-9 43-13.4 39.4zM-6 42.8Q0 47 6 42.8z" + rect(-0.55, 44, 1.1, 15)],
      ["#f2894b", rect(-13, 39.1, 26, 1.1)],
    ],
    beacons: [[0, 59]],
  },
  calgary: {
    far: "peaks", ground: "grass", plants: "pine", half: 48,
    parts: [
      [GLASS, rect(-27, 0, 11, 37), "tower"],
      [WHITE, rect(-38, 0, 9, 27), "tower"],
      [PANE, poly([-48, 0], [-48, 18], [-40, 22], [-40, 0]), "tower"],
      ["#e9e4da", poly([-3.2, 0], [-2.1, 33], [2.1, 33], [3.2, 0])],
      [RED, poly([-6.8, 34.6], [-5.2, 31.8], [5.2, 31.8], [6.8, 34.6], [6.8, 38], [-6.8, 38])],
      [WHITE, rect(-4.6, 38, 9.2, 2.6) + rect(-0.5, 40.6, 1, 10)],
      [STONE, "M13 0V9Q29 3.4 45 9V0z"],
      ["#b9c8d6", "M11 11.6Q29 4 47 11.6L45.4 8.4Q29 1.6 12.6 8.4z"],
    ],
    beacons: [[0, 50]],
  },
  montreal: {
    far: "hills", ground: "bushes", half: 46, roof: "#77b39c", walls: ["#efe1cb", "#e2b49a", "#f4ead9"],
    parts: [
      [STONE, "M-36 0Q-31 13-9 13Q9 13 14 0z"],
      [WHITE, "M20 0C16 19 5 36-10 45.4L-14 42.6C-3 34 3.4 17 4 0z"],
      ["#b9c8d6", poly([-14, 42.6], [-10, 45.4], [-9, 47], [-15.4, 43.4])],
      ["#4f9bd6", ring(36, 8.6, 8.6, 0.9) + spokes(36, 8.6, 8, 5, 0.7)],
    ],
  },
  halifax: {
    far: "hills", ground: "water", half: 30, roof: "#6f829a", walls: ["#e2675a", "#f2c863", "#7cc0a4", "#7fb0e0", "#f6f1e6"],
    parts: [
      ["#b3b1a8", "M-32 0Q-24 7-8 6.8Q10 9 26 0z"],
      [WHITE, poly([-5.4, 6], [-3.5, 33], [3.5, 33], [5.4, 6])],
      [RED, rect(-4.9, 17, 9.8, 5.4) + poly([-3.9, 40], [0, 45], [3.9, 40]) + disc(0, 45.4, 0.9)],
      [SLATE, rect(-5, 33, 10, 1.7)],
      ["#ffe08a", rect(-2.8, 34.7, 5.6, 5.4), "lamp"],
    ],
  },
  hongkong: {
    far: "hills", ground: "water", half: 52,
    parts: [
      [WHITE, rect(-22, 0, 9, 30) + rect(32, 0, 8, 28), "tower"],
      [GLASS, rect(-43, 0, 9, 34) + rect(-11, 0, 3, 18), "tower"],
      [PEACH, rect(-32, 0, 8, 24) + rect(42, 0, 8, 21), "tower"],
      ["#8dc2e6", poly([-7, 0], [-7, 28], [0, 35], [0, 45], [7, 52], [7, 0]), "tower"],
      [WHITE, line(-7, 14, 7, 28, 0.9) + line(7, 14, -7, 28, 0.9) + line(0, 35, 7, 42, 0.9) + rect(5.4, 51, 0.7, 10) + rect(2.8, 47.4, 0.7, 11)],
      [STONE, rect(18, 0, 11, 45) + "M18 45L19.4 50L21.2 47L23.5 51L25.8 47L27.6 50L29 45z", "tower"],
    ],
    front: [
      ["#7a4a34", "M-58 2.6L-55-.8H-40L-37 3.6Q-47 1.4-58 2.6z"],
      [RED, "M-55 3L-54 15.6Q-49.4 12-48.4 2.6zM-47.6 2.6L-46.4 20.4Q-41 14.6-40 3z"],
    ],
    beacons: [[5.7, 61]],
  },
  taipei: {
    far: "hills", ground: "bushes", half: 34,
    parts: [
      [WHITE, rect(-32, 0, 9, 19) + rect(24, 0, 8, 15), "tower"],
      [PANE, rect(-21, 0, 8, 14) + rect(14, 0, 8, 21), "tower"],
      ["#8ccabb", poly([-9.4, 0], [-6.6, 14], [6.6, 14], [9.4, 0]) + each(8, (i) => poly([-4.9, 14 + i * 3.9], [-6.8, 17.9 + i * 3.9], [6.8, 17.9 + i * 3.9], [4.9, 14 + i * 3.9])), "tower"],
      ["#6fb3a4", rect(-3.8, 45.2, 7.6, 3) + rect(-2.3, 48.2, 4.6, 2.8) + poly([-0.9, 51], [0, 63], [0.9, 51])],
    ],
    beacons: [[0, 63]],
  },
  singapore: {
    far: "flat", ground: "water", plants: "palm", half: 56,
    parts: [
      ["#c98bb4", "M-51 0L-50.4 14L-56 19.6H-42L-47.6 14L-47 0zM-39 0L-38.6 9L-42.6 13.4H-32.4L-36.4 9L-36 0z"],
      ["#cfe3f2", at([-24, -8, 8], (x) => poly([x - 1, 0], [x + 1.8, 30], [x + 9, 30], [x + 10.6, 0])), "tower"],
      [WHITE, "M-31 30.2L-27 35Q2 36.6 36 35.2Q31 30.4 22 29.8z"],
      ["#ffffff", "M44.6 0Q41 9.4 32 12Q41.4 13 45.4 4.4Q46 11 47 15.4Q48 11 48.6 4.4Q52.6 13 62 12Q53 9.4 49.4 0z"],
    ],
  },
  seoul: {
    far: "hills", ground: "bushes", half: 46,
    parts: [
      [WHITE, rect(-44, 0, 8, 24) + rect(38, 0, 8, 27), "tower"],
      ["#8cc6a0", "M-46 0Q-22 18 0 18.6Q22 18 48 0z"],
      ["#f4f1ec", poly([-2, 17], [-1.5, 37], [1.5, 37], [2, 17])],
      ["#c9d8e6", poly([-4.8, 37], [-5.8, 41], [-4.2, 45], [4.2, 45], [5.8, 41], [4.8, 37])],
      ["#e2675a", rect(-1.1, 45, 2.2, 6) + rect(-0.45, 51, 0.9, 11)],
      ["#efe1cb", rect(17, 0, 24, 5)],
      ["#b9553f", rect(20, 5, 18, 5)],
      ["#4f7f8f", eaves(29, 14, 9, 8, 15)],
    ],
    beacons: [[0, 62]],
  },
  bangkok: {
    far: "flat", ground: "water", plants: "palm", half: 46,
    parts: [
      ["#f3e6ca", "M-14 0V5H-11V9H-8.4Q-6.6 16-4.8 20L-5.8 21.6L-3.8 23.2Q-2.6 34-1.6 42L-.4 54H.4L1.6 42Q2.6 34 3.8 23.2L5.8 21.6L4.8 20Q6.6 16 8.4 9H11V5H14V0z" + at([-23, 23], (x) => `M${x - 6} 0V3H${x - 4}Q${n(x - 2.4)} 11 ${n(x - 1.4)} 17L${x} 26L${n(x + 1.4)} 17Q${n(x + 2.4)} 11 ${x + 4} 3H${x + 6}V0z`)],
      ["#e0b064", rect(-9.4, 8.4, 18.8, 1.5) + rect(-6, 20, 12, 1.4) + rect(-27.6, 2.6, 9.2, 1.2) + rect(18.4, 2.6, 9.2, 1.2)],
      ["#f6f1e6", rect(33, 0, 12, 7) + rect(-45, 0, 12, 7)],
      ["#e8804f", poly([31, 6.6], [39, 17], [47, 6.6]) + poly([-47, 6.6], [-39, 17], [-31, 6.6])],
      ["#4f9c7c", poly([34.4, 6.6], [39, 12.6], [43.6, 6.6]) + poly([-43.6, 6.6], [-39, 12.6], [-34.4, 6.6])],
    ],
  },
  delhi: {
    far: "flat", ground: "bushes", half: 44,
    parts: [
      ["#e3bd86", rect(-14, 0, 28, 30) + rect(-9.4, 30, 18.8, 3) + rect(-5.4, 33, 10.8, 2.2) + arch(0, 0, 12, 22), undefined, "evenodd"],
      ["#cfa56c", rect(-15.6, 25.6, 31.2, 2.4)],
      ["#ffffff", "M24 0Q19.6 6 22.6 12.6Q27 8.6 27.6 0zM42 0Q46.4 6 43.4 12.6Q39 8.6 38.4 0zM27.4 0Q24.6 10 30 16.6Q34 9 33.4 0zM38.6 0Q41.4 10 36 16.6Q32 9 32.6 0z"],
      ["#e8a07f", rect(-42, 0, 20, 9)],
      [WHITE, dome(-32, 9, 7, 9) + rect(-32.4, 18, 0.8, 4)],
    ],
  },
  dubai: {
    far: "dunes", ground: "sand", plants: "palm", half: 48,
    parts: [
      ["#e8ddd0", rect(-42, 0, 9, 24) + rect(-20, 0, 8, 20), "tower"],
      [WHITE, rect(-31, 0, 9, 30) + rect(12, 0, 8, 22), "tower"],
      ["#b3d6ea", poly([-8.6, 0], [-8.6, 12], [-6.8, 12], [-6.8, 22], [-5, 22], [-5, 31], [-3.4, 31], [-3.4, 40], [-1.9, 40], [-1.9, 49], [-0.8, 49], [-0.4, 68], [0.4, 68], [0.8, 53], [1.7, 53], [1.7, 44], [3, 44], [3, 35], [4.6, 35], [4.6, 26], [6.2, 26], [6.2, 17], [7.8, 17], [7.8, 8], [9.2, 8], [9.2, 0]), "tower"],
      ["#ffffff", "M27 0V35Q44.4 27 46 0z"],
      ["#9db5c9", rect(26, 0, 1.1, 41) + poly([27, 8], [42.6, 8], [41.6, 11], [27, 11])],
    ],
    beacons: [[0, 68]],
  },
  moscow: {
    far: "flat", ground: "grass", plants: "pine", half: 38, roof: "#7f93a8", walls: ["#f0dfc4", "#e9c9a8", "#f4ead9"],
    parts: [
      [BRICK, rect(-20, 0, 40, 9) + rect(-18, 9, 7, 7) + rect(-9.4, 9, 6.4, 5) + rect(4, 9, 6.4, 6) + rect(12.4, 9, 6.4, 4)],
      ["#c9684f", poly([-5.4, 12], [-3, 24], [0, 41], [3, 24], [5.4, 12])],
      ["#f6f1e6", rect(-20, 5.6, 40, 1.4) + rect(-5, 12, 10, 1.4)],
      [GOLD, onion(0, 40, 2.6, 7.6) + rect(-0.3, 47, 0.6, 4) + onion(15.6, 13, 4.2, 10.4)],
      ["#4a90d6", onion(-14.5, 16, 4.6, 11.4)],
      ["#58b98c", onion(-6.2, 14, 3.6, 9)],
      [RED, onion(7.2, 15, 3.8, 9.6) + disc(31.2, 42, 1.3)],
      ["#b9553f", rect(27, 0, 8.4, 20) + rect(28.4, 20, 5.6, 5)],
      ["#4f8f7a", poly([27.8, 25], [31.2, 41], [34.6, 25])],
    ],
  },
  berlin: {
    far: "flat", ground: "bushes", half: 54, roof: "#d98f6f", walls: ["#f0dfc4", "#f4ead9", STONE],
    parts: [
      ["#e9e4da", "M-3 0C-2 10-1.3 22-1.1 35H1.1C1.3 22 2 10 3 0z"],
      ["#c4d3e0", disc(0, 38.6, 5.4)],
      ["#8ea6bb", rect(-5.6, 37.8, 11.2, 1.3)],
      ["#e2675a", rect(-1, 43.4, 2, 4) + rect(-0.6, 51, 1.2, 4)],
      [WHITE, rect(-0.8, 47.4, 1.6, 3.6) + rect(-0.35, 55, 0.7, 8)],
      ["#e3cfa4", rect(-53, 0, 36, 1.8) + each(6, (i) => rect(-51.4 + i * 6.3, 1.8, 2.7, 13)) + rect(-54, 14.8, 38, 3.4) + rect(-46.6, 18.2, 23.2, 3)],
      ["#5fa58c", "M-40 21.2L-39 24.6L-36.4 23.8L-35.4 28L-33.8 23.8L-31.4 24.4L-30.4 21.2z"],
      [GLASS, rect(20, 0, 9, 24) + rect(42, 0, 9, 19), "tower"],
      [WHITE, rect(31, 0, 9, 17), "tower"],
    ],
    beacons: [[0, 63]],
  },
  madrid: {
    far: "hills", ground: "bushes", half: 50, roof: "#dd8d68", walls: ["#f7eedd", "#f3dcb8", "#fbf4e8"],
    parts: [
      [GLASS, rect(33, 0, 6, 38) + rect(41, 0, 6, 33), "tower"],
      [PANE, poly([-47, 0], [-47, 32], [-41, 36], [-41, 0]) + rect(-39, 0, 6, 29), "tower"],
      ["#f0e6d4", rect(-27, 0, 54, 17) + rect(-9.6, 17, 19.2, 5) + poly([-10.4, 22], [0, 26.6], [10.4, 22]) + arch(0, 0, 7.4, 13.4) + arch(-11.4, 0, 7, 12.6) + arch(11.4, 0, 7, 12.6) + rect(-24, 0, 4.6, 9.6) + rect(19.4, 0, 4.6, 9.6), undefined, "evenodd"],
      ["#d9c7a5", rect(-28, 15.2, 56, 1.8) + at([-24, -17.4, 17.4, 24], (x) => rect(x - 0.9, 17, 1.8, 3.6))],
    ],
  },
  rome: {
    far: "hills", ground: "bushes", half: 52, roof: "#dd8d68", walls: ["#f3d9b4", "#eec39a", "#f7eedd"],
    parts: [
      ["#e6c594", "M-32 0V25H-6V22.6H-2V17H22L25 13V0z" + each(12, (i) => arch(-29 + i * 4.6, 2, 2.8, 5.4) + arch(-29 + i * 4.6, 9.6, 2.8, 5.4)) + each(5, (i) => arch(-29 + i * 4.6, 18, 2.6, 4.8)), undefined, "evenodd"],
      ["#cda877", rect(-32.8, 24.6, 27, 1.4) + rect(-32, 16.2, 54, 0.9) + rect(-32, 8.2, 57, 0.9)],
      ["#f4ead9", rect(31, 0, 20, 9) + rect(34.4, 9, 13.2, 4)],
      ["#9cb8cc", dome(41, 13, 6.6, 9.4)],
      [WHITE, rect(40, 22, 2, 3.4) + rect(40.7, 25.4, 0.6, 3)],
    ],
  },
  auckland: {
    far: "hills", ground: "water", half: 42,
    parts: [
      [WHITE, rect(-40, 0, 8, 22) + rect(20, 0, 8, 25), "tower"],
      [GLASS, rect(-30, 0, 9, 28) + rect(30, 0, 9, 19), "tower"],
      [PANE, poly([-19, 0], [-19, 18], [-11, 22], [-11, 0]) + rect(10, 0, 8, 16), "tower"],
      ["#eef1f4", poly([-2.8, 0], [-1.7, 40], [1.7, 40], [2.8, 0]) + poly([-5.8, 41.4], [-4.4, 38.8], [4.4, 38.8], [5.8, 41.4], [5.8, 44.4], [-5.8, 44.4]) + rect(-3.6, 44.4, 7.2, 2.4) + rect(-1.4, 46.8, 2.8, 5) + rect(-0.5, 51.8, 1, 13)],
      [SLATE, rect(-5.8, 41.4, 11.6, 1.4)],
    ],
    front: [
      ["#ffffff", poly([44, 1], [44, 16], [52, 1]) + poly([43, 1], [43, 12.6], [38, 1]) + poly([-56, 0.6], [-56, 11], [-50.6, 0.6])],
      ["#5b6f86", poly([37, 0.4], [53, 0.4], [51, -1.6], [39, -1.6]) + poly([-57.4, 0], [-49.6, 0], [-51, -1.6], [-56, -1.6])],
    ],
    beacons: [[0, 64]],
  },
  honolulu: {
    far: "diamond", ground: "water", plants: "palm", half: 40,
    parts: [
      [WHITE, rect(-38, 0, 10, 21) + rect(17, 0, 9, 17), "tower"],
      [PEACH, rect(-26, 0, 8, 27) + rect(28, 0, 10, 12), "tower"],
      ["#f4a9a0", rect(-15, 0, 30, 11) + rect(-10, 11, 20, 4) + rect(-4, 15, 8, 4), "tower"],
      ["#d9796f", poly([-5, 19], [0, 23.4], [5, 19]) + rect(-16, 10.6, 32, 1.2)],
    ],
    front: [
      ["#ffffff", poly([52, 1], [52, 14], [59, 1])],
      ["#f2894b", poly([49.6, 0.4], [60, 0.4], [58, -1.4], [51, -1.4])],
    ],
  },
  mexicocity: {
    far: "fuji", ground: "bushes", half: 40, roof: BRICK, walls: ["#f6d9a8", "#f2b6a0", "#f7eedd", "#a9d8cf"],
    parts: [
      [PANE, rect(19, 0, 10, 30) + rect(21, 30, 6, 8), "tower"],
      [SLATE, rect(23.7, 38, 0.7, 11)],
      ["#ecdcc0", rect(-40, 0, 24, 11) + rect(-39, 11, 6, 9) + rect(-23, 11, 6, 9)],
      ["#d9b98a", dome(-36, 20, 3, 4.4) + dome(-20, 20, 3, 4.4) + dome(-28, 11, 4.6, 5.6)],
      ["#f0ece4", rect(-13, 0, 26, 2.2) + rect(-9.6, 2.2, 19.2, 2.2) + rect(-6.4, 4.4, 12.8, 4.4) + rect(-1.7, 8.8, 3.4, 29.6) + rect(-3, 38.4, 6, 2)],
      [GOLD, "M-1.3 40.4L-.8 46.6L0 48L.8 46.6L1.3 40.4zM-.4 46Q-5 52-8.4 50.6Q-5.4 46-.8 43zM.4 46Q5 52 8.4 50.6Q5.4 46 .8 43z" + disc(0, 49, 1.3)],
    ],
  },
  saopaulo: {
    far: "hills", ground: "bushes", half: 56,
    parts: [
      [WHITE, rect(-54, 0, 8, 26) + rect(46, 0, 8, 22), "tower"],
      [PEACH, rect(-44, 0, 8, 19) + rect(36, 0, 8, 29), "tower"],
      [GOLD, each(6, (i) => line(-7.6, 43 - i * 2.6, -54 + i * 7, 6.4, 0.55) + line(7.6, 43 - i * 2.6, 54 - i * 7, 6.4, 0.55))],
      ["#c4d3e0", rect(-56, 4.6, 112, 2)],
      ["#f4f1ec", "M-14 0L-2.2 22.6L-9.6 46H-6L0 29L6 46H9.6L2.2 22.6L14 0H10L0 17.6L-10 0z"],
    ],
    beacons: [[-7.8, 46], [7.8, 46]],
  },
  shanghai: {
    far: "flat", ground: "water", half: 54,
    parts: [
      [WHITE, rect(-52, 0, 9, 25) + rect(-41, 0, 8, 19), "tower"],
      [STONE, poly([-26, 0], [-18, 13], [-16.6, 13], [-23.6, 0]) + poly([-8, 0], [-16, 13], [-17.4, 13], [-10.4, 0]) + rect(-19.4, 12, 1.5, 24) + rect(-16.1, 12, 1.5, 24) + rect(-17.7, 38, 1.4, 14) + rect(-17.3, 50, 0.6, 11)],
      ["#e0688f", disc(-17, 15, 6.4) + disc(-17, 35.6, 4.2) + disc(-17, 45, 1.7)],
      ["#b3d6ea", "M4 0C2 20 5.4 40 8 55L13 52.6C14 38 16.4 20 15 0z", "tower"],
      ["#8dbfe0", "M20 0L21.8 45H29.2L31 0zM23.2 37H27.8L27.2 43H23.8z", "tower", "evenodd"],
      ["#d8c9a8", rect(35, 0, 10, 18) + rect(36, 18, 8, 8) + rect(37, 26, 6, 6) + rect(38.2, 32, 3.6, 4) + poly([39.4, 36], [40, 43], [40.6, 36]), "tower"],
    ],
    beacons: [[-17, 61]],
  },
  guangzhou: {
    far: "hills", ground: "water", plants: "palm", half: 44,
    parts: [
      [WHITE, rect(-42, 0, 9, 27) + rect(23, 0, 8, 33), "tower"],
      [GLASS, rect(-31, 0, 8, 35) + rect(33, 0, 9, 25), "tower"],
      [PANE, rect(-21, 0, 7, 20) + rect(14, 0, 7, 17), "tower"],
      ["#f0a9c4", "M-8.6 0Q-1.4 23-5.8 43L5.8 39.6Q1.4 23 8.6 0H5.8Q.2 22 3.4 36.6L-3.2 38.8Q.2 23-5.8 0z"],
      ["#d9799f", at([6, 12, 18, 24, 30, 35], (y) => rect(-3.4 - Math.abs(y - 21) * 0.09, y, 6.8 + Math.abs(y - 21) * 0.18, 0.8)) + rect(-0.55, 41, 1.1, 21)],
    ],
    beacons: [[0, 62]],
  },
  shenzhen: {
    far: "hills", ground: "bushes", half: 48,
    parts: [
      [WHITE, rect(-46, 0, 9, 29) + rect(36, 0, 9, 25), "tower"],
      [GLASS, rect(-35, 0, 8, 22) + poly([13, 0], [14, 40], [18, 45], [22, 40], [23, 0]), "tower"],
      [PANE, poly([-24, 0], [-24, 33], [-14, 37], [-14, 0]) + rect(25, 0, 9, 32), "tower"],
      ["#9ecbe8", poly([-7, 0], [-5.6, 44], [-2, 52], [2, 52], [5.6, 44], [7, 0]), "tower"],
      [STONE, poly([-2, 52], [0, 63], [2, 52]) + rect(-3.4, 0, 0.7, 46) + rect(2.7, 0, 0.7, 46)],
    ],
    beacons: [[0, 63]],
  },
  chengdu: {
    far: "peaks", ground: "bushes", half: 40, walls: ["#f6f1e6", "#efe1cb", "#e9d7bd"], roof: "#74839a",
    parts: [
      [GLASS, rect(-38, 0, 9, 31) + rect(28, 0, 9, 35), "tower"],
      ["#efe1cb", rect(-15, 0, 30, 3.4)],
      ["#b9553f", rect(-10, 3.4, 20, 7) + rect(-8, 14, 16, 5) + rect(-6, 23, 12, 5) + rect(-4.4, 32, 8.8, 4)],
      ["#3f8f78", eaves(0, 16.4, 9.8, 7.6, 15.4) + eaves(0, 13.6, 18.6, 6, 24) + eaves(0, 11, 27.4, 4.4, 32.6) + eaves(0, 8.6, 35.6, 0.8, 45)],
      [GOLD, disc(0, 46.4, 1.7) + rect(-0.4, 47.4, 0.8, 4) + rect(-16.2, 9.4, 32.4, 0.9) + rect(-13.4, 18.2, 26.8, 0.9) + rect(-10.8, 27, 21.6, 0.9)],
    ],
  },
  edmonton: {
    far: "flat", ground: "grass", plants: "pine", half: 52,
    parts: [
      [WHITE, rect(-50, 0, 9, 27) + rect(41, 0, 9, 31), "tower"],
      [PANE, rect(-39, 0, 8, 34) + rect(31, 0, 8, 24), "tower"],
      ["#8dc2e6", poly([-30, 0], [-17, 25], [-4, 0]) + poly([4, 0], [17, 22], [30, 0])],
      ["#b9dcf0", poly([-17, 25], [-4, 0], [-13, 0]) + poly([17, 22], [30, 0], [21, 0])],
      ["#6fa9d3", poly([-13, 0], [0, 32], [13, 0])],
      ["#a9d4ee", poly([0, 32], [13, 0], [4, 0])],
      [WHITE, line(-13, 0, 0, 32, 0.6) + line(0, 32, 13, 0, 0.6) + line(0, 32, 4, 0, 0.5) + line(-9, 10, 9, 10, 0.4) + line(-5, 20, 5, 20, 0.4)],
    ],
  },
  winnipeg: {
    far: "flat", ground: "water", half: 58,
    parts: [
      [WHITE, rect(-56, 0, 8, 28) + rect(48, 0, 8, 23), "tower"],
      [GLASS, rect(-46, 0, 8, 21) + rect(38, 0, 8, 30), "tower"],
      ["#e7eef5", each(9, (i) => line(1.6, 48 - i * 1.6, -44 + i * 4.6, 8, 0.5)) + each(6, (i) => line(2, 48 - i * 1.6, 36 - i * 4.4, 8, 0.5))],
      ["#c4d3e0", rect(-60, 5.6, 120, 2.6)],
      ["#f4f1ec", poly([6, 0], [0.4, 50], [2.6, 50], [10, 0])],
    ],
    beacons: [[1.5, 50]],
  },
  sanfrancisco: {
    far: "hills", ground: "water", plants: "pine", half: 74,
    parts: [
      [
        "#e4624a",
        rect(-74, 8, 148, 2.2) +
          at([-26, 26], (x) => rect(x - 3, 0, 1.8, 40) + rect(x + 1.2, 0, 1.8, 40) + at([14, 22, 30], (y) => rect(x - 3, y, 6, 1.6)) + rect(x - 3, 37.6, 6, 1.8)) +
          "M-26 39.6Q0 4 26 39.6V38Q0 2.4-26 38zM-26 39.6Q-48 13-74 10V9.2Q-48 11.6-26 38zM26 39.6Q48 13 74 10V9.2Q48 11.6 26 38z" +
          each(23, (i) => {
            const a = Math.abs(-66 + i * 6);
            const y = a < 26 ? 11 + (a / 26) ** 2 * 27 : 10 + (1 - (a - 26) / 48) ** 2 * 28;
            return a > 22 && a < 30 ? "" : rect(-66.2 + i * 6, 10, 0.4, Math.max(0, y - 10.6));
          }),
      ],
    ],
  },
  chicago: {
    far: "flat", ground: "water", half: 48,
    parts: [
      [WHITE, rect(-46, 0, 8, 26) + rect(39, 0, 8, 23), "tower"],
      [PANE, rect(-36, 0, 7, 20) + rect(12, 0, 7, 24), "tower"],
      ["#6f86a0", rect(-9, 0, 18, 27) + rect(-9, 27, 12, 8) + rect(-4, 35, 7, 9) + rect(-2.8, 44, 0.8, 14) + rect(1, 44, 0.8, 14), "tower"],
      ["#8ea6bb", poly([22, 0], [24, 41], [34, 41], [36, 0]) + rect(26, 41, 0.8, 12) + rect(31, 41, 0.8, 12), "tower"],
      [STONE, rect(-26, 0, 10, 32) + poly([-26, 32], [-21, 37], [-16, 32]), "tower"],
    ],
    beacons: [[-2.4, 58], [1.4, 58], [26.4, 53], [31.4, 53]],
  },
  ottawa: {
    far: "hills", ground: "bushes", half: 48, roof: COPPER, walls: ["#efe1cb", "#e6cba4", "#f4ead9"],
    parts: [
      ["#e3c999", rect(-44, 0, 88, 11) + rect(-4.4, 0, 8.8, 33) + rect(-30, 11, 7, 6) + rect(23, 11, 7, 6), "tower"],
      [COPPER, poly([-45, 11], [-41, 16], [-32, 16], [-30, 11]) + poly([30, 11], [32, 16], [41, 16], [45, 11]) + poly([-23, 11], [-20, 15.6], [-6, 15.6], [-4.4, 11]) + poly([4.4, 11], [6, 15.6], [20, 15.6], [23, 11]) + poly([-31, 17], [-26.5, 26], [-22, 17]) + poly([22, 17], [26.5, 26], [31, 17]) + poly([-5.2, 37], [0, 52], [5.2, 37])],
      ["#d8b57e", rect(-5, 32.6, 10, 4.8)],
      ["#ffffff", disc(0, 29.4, 2.6), "lamp"],
      [RED, rect(0, 54.6, 6, 3.4)],
      [SLATE, rect(-0.3, 50, 0.6, 8.6)],
    ],
  },
  kualalumpur: {
    far: "hills", ground: "grass", plants: "palm", half: 42,
    parts: [
      [WHITE, rect(-40, 0, 9, 21) + rect(31, 0, 9, 25), "tower"],
      [GLASS, rect(-29, 0, 8, 29) + rect(22, 0, 7, 17), "tower"],
      ["#cfdde8", at([-10, 10], (x) => rect(x - 5.4, 0, 10.8, 30) + rect(x - 4.4, 30, 8.8, 7) + rect(x - 3.3, 37, 6.6, 5) + rect(x - 2.2, 42, 4.4, 4) + poly([x - 1.1, 46], [x - 0.35, 53], [x, 63], [x + 0.35, 53], [x + 1.1, 46])), "tower"],
      ["#8ea6bb", rect(-6, 20, 12, 2) + poly([-4.6, 13], [0, 20], [4.6, 13], [3.4, 13], [0, 18], [-3.4, 13]) + at([-10, 10], (x) => rect(x - 5.8, 29.4, 11.6, 1.1) + rect(x - 4.8, 36.4, 9.6, 1.1))],
    ],
    beacons: [[-10, 63], [10, 63]],
  },
  melbourne: {
    far: "flat", ground: "water", half: 50,
    parts: [
      [GLASS, rect(20, 0, 9, 36), "tower"],
      [GOLD, rect(20, 36, 9, 5)],
      [WHITE, rect(31, 0, 8, 29) + rect(-48, 0, 8, 24), "tower"],
      [PANE, rect(41, 0, 8, 21) + rect(-38, 0, 7, 32), "tower"],
      ["#f0cf86", rect(-28, 0, 44, 10) + rect(-10, 10, 14, 7), "tower"],
      ["#d9a95c", rect(-28.6, 9.4, 45, 1.4)],
      [COPPER, dome(-3, 17, 7.4, 9.6) + dome(-24, 10.4, 3.2, 4.4) + dome(12, 10.4, 3.2, 4.4)],
      ["#ffffff", disc(-3, 13.4, 2.5), "lamp"],
      [SLATE, rect(-3.4, 26, 0.8, 6)],
    ],
  },
  istanbul: {
    far: "hills", ground: "water", half: 48, roof: "#dd8d68", walls: ["#f7eedd", "#f3dcb8", "#eec9ae"],
    parts: [
      ["#eee3cf", rect(-28, 0, 56, 11) + rect(-17, 11, 34, 4) + at([-40, -31, 31, 40], (x) => rect(x - 1.3, 0, 2.6, 34) + rect(x - 2.2, 21, 4.4, 1.3) + rect(x - 2.2, 29.4, 4.4, 1.3)), "tower"],
      ["#8fa9bf", dome(0, 15, 13.4, 13) + dome(-19, 11, 7.6, 7.6) + dome(19, 11, 7.6, 7.6) + at([-40, -31, 31, 40], (x) => poly([x - 1.8, 34], [x, 45], [x + 1.8, 34]))],
      [GOLD, rect(-0.45, 27.6, 0.9, 3.4) + "M-1.9 33.6A2 2 0 1 1 1.9 33.6A2.5 2.5 0 0 0-1.9 33.6z"],
    ],
  },
  cairo: {
    far: "dunes", ground: "sand", plants: "palm", half: 78, roof: "#d9b98a", walls: ["#ecd6ae", "#e6c594", "#f3e3c4"],
    parts: [
      ["#ecc98e", poly([-74, 0], [-56, 18], [-38, 0]) + poly([20, 0], [46, 27], [72, 0]) + poly([-40, 0], [-4, 38], [32, 0])],
      ["#d3a868", poly([-56, 18], [-38, 0], [-50, 0]) + poly([46, 27], [72, 0], [54, 0]) + poly([-4, 38], [32, 0], [8, 0])],
    ],
  },
  athens: {
    far: "hills", ground: "bushes", half: 46, roof: "#e0946f", walls: ["#fbf6ec", "#f6ecd9", "#ffffff"],
    parts: [
      ["#cdbf9f", poly([-50, 0], [-41, 13], [-33, 16], [34, 17], [43, 11], [50, 0])],
      ["#f7f0e2", rect(-27, 16.4, 54, 2.2) + each(9, (i) => rect(-25 + i * 6, 18.6, 2.6, 12)) + rect(-27, 30.6, 54, 3.4) + poly([-28, 34], [0, 43], [28, 34])],
      ["#dccfb2", poly([-20, 35.2], [0, 41], [20, 35.2])],
    ],
  },
  amsterdam: {
    far: "flat", ground: "water", half: 58, roof: "#b06a52", walls: ["#d9836a", "#b9594a", "#efe1cb", "#8f5a4c"],
    parts: [
      ...([["#c9604c", -58], ["#f2dfbf", -46], ["#7f5a50", -34], [BRICK, -22], ["#5f7f96", 10], ["#c9604c", 22], ["#f2dfbf", 34], ["#9c5147", 46]] as const).map(([c, x], i): Part => {
        const h = 20 + ((i * 5) % 7);
        const gable = i % 2 ? rect(x, h, 11.4, 2.4) + rect(x + 2, h + 2.4, 7.4, 2.4) + rect(x + 4, h + 4.8, 3.4, 2.6) : poly([x, h], [x + 3, h + 6.4], [x + 8.4, h + 6.4], [x + 11.4, h]);
        return [c, rect(x, 0, 11.4, h) + gable, "tower"];
      }),
      ["#b9594a", rect(-9.6, 0, 17, 17) + rect(-5.6, 17, 9, 12)],
      ["#efe1cb", rect(-6.4, 27, 10.6, 3) + rect(-4, 30, 5.8, 6)],
      ["#6f8ea6", poly([-4.6, 36], [-1.1, 55], [2.4, 36])],
      ["#ffffff", disc(-1.1, 23.4, 2.6), "lamp"],
    ],
  },
};
