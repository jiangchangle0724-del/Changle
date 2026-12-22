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

export const SCENES: Record<string, Scene> = {
  beijing,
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
