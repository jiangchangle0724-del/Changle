// The table's dishes, seen from above, drawn for 随便: one for each kind of food on round 1's menu.
// Every phone shows the same picture (emoji differ from phone to phone, and some are missing), they
// stay sharp at any size, and all of them together weigh less than one photo.
//
// The drawing is 100 across, light from the top left. A dish is its vessel (plate, bowl, steamer,
// iron pan, banana leaf…) and what is on it. Art colors are a named palette, as docs/DESIGN.md asks.
import { Component, type ComponentChildren, type JSX } from "preact";
import type { CuisineId } from "../../engine";

const C = {
  white: "#fffefb", cream: "#fbf2df", edge: "#e6dac4", shade: "#d8c8ab", ink: "#1d1a33",
  porcelain: "#f4f7ff", blue: "#3d6bd6", sky: "#bcd0fb",
  wood: "#dea05c", woodDark: "#b87a3f", woodLight: "#f0c48b", bamboo: "#eccb8e", bambooDark: "#c99a54",
  iron: "#2c2b3b", ironLight: "#474559", steel: "#e3e7ef", steelDark: "#b7becd", clay: "#c4623a", lacquer: "#c8342c",
  rice: "#fffaf0", riceDark: "#ecdfc4", noodle: "#f8da8d", noodleDark: "#e5b654",
  miso: "#eba958", red: "#e4502c", redDark: "#bf3519", clear: "#f5d79c", milky: "#fff0d8", green: "#8fbf5a",
  chili: "#e2332e", chiliDark: "#ad1f1c", leaf: "#4cb257", leafDark: "#2c8443", leafLight: "#a6dc78",
  egg: "#fffaf1", yolk: "#ffae2b", yolkLight: "#ffd06b",
  salmon: "#ff8957", salmonLight: "#ffc6a8", tuna: "#e0405a", tunaLight: "#f58a99", shrimp: "#ff8a64", shrimpLight: "#ffd3c0",
  nori: "#22302f", meat: "#a64d2d", meatDark: "#78331d", meatLight: "#cf7b50", beef: "#c5473f", fat: "#ffdcd2",
  bun: "#f0a349", bunDark: "#d5812d", bunLight: "#ffd18c", cheese: "#ffd35a", tomato: "#ef4d3a", tomatoLight: "#ff8c74",
  ube: "#8f5cd8", pink: "#ff79a8", lime: "#aed84a", limeLight: "#e6f6b0", lemon: "#ffe14f",
  tofu: "#fff5e0", tofuDark: "#efdcb8", coffee: "#7f4c2e", latte: "#d9a673", foam: "#fff2df", mushroom: "#d9b48a", mushroomDark: "#a87b4f",
} as const;

type Shape = JSX.Element;
const rad = (d: number) => (d * Math.PI) / 180;
const n1 = (v: number) => Math.round(v * 10) / 10;

/** `n` things around a point, each handed where it goes and which way out is. */
const around = (n: number, r: number, draw: (x: number, y: number, deg: number, i: number) => Shape, from = -90, cx = 50, cy = 50) =>
  Array.from({ length: n }, (_, i) => {
    const deg = from + (360 / n) * i;
    return draw(n1(cx + Math.cos(rad(deg)) * r), n1(cy + Math.sin(rad(deg)) * r), n1(deg), i);
  });
const at = (x: number, y: number, deg = 0, k = 1) => `translate(${x} ${y})${deg ? ` rotate(${deg})` : ""}${k === 1 ? "" : ` scale(${k})`}`;
const dots = (spots: [number, number][], r: number, fill: string) => spots.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={fill} />);

/* ---------- what it's served on ---------- */

/** The light on a rim: one soft stroke, top left. */
const Shine = ({ r = 42, o = 0.85, w = 2.6 }: { r?: number; o?: number; w?: number }) => (
  <path d={`M${n1(50 - r * 0.98)} ${n1(50 - r * 0.2)}A${r} ${r} 0 0 1 ${n1(50 - r * 0.2)} ${n1(50 - r * 0.98)}`} fill="none" stroke="#fff" stroke-width={w} stroke-linecap="round" opacity={o} />
);
const Plate = ({ rim = C.white, well = C.cream, line = C.edge }: { rim?: string; well?: string; line?: string }) => (
  <>
    <circle cx="50" cy="50" r="48" fill={line} />
    <circle cx="50" cy="50" r="46.6" fill={rim} />
    <circle cx="50" cy="50" r="36" fill={well} />
    <path d="M50 14a36 36 0 0 0-36 36 38 38 0 0 1 36-33 38 38 0 0 1 36 33 36 36 0 0 0-36-36z" fill={C.ink} opacity=".07" />
  </>
);
const Bowl = ({ rim, inside, soup, line }: { rim: string; inside: string; soup: string; line?: string }) => (
  <>
    <circle cx="50" cy="50" r="48" fill={line ?? rim} />
    <circle cx="50" cy="50" r="46" fill={rim} />
    <circle cx="50" cy="50" r="41" fill={inside} />
    <circle cx="50" cy="51" r="37.5" fill={soup} />
    <path d="M50 13.500a37.500 37.500 0 0 0-37.500 37.500 40 40 0 0 1 37.500-33 40 40 0 0 1 37.500 33 37.500 37.500 0 0 0-37.500-37.500z" fill={C.ink} opacity=".1" />
    <Shine r={43.500} o={0.6} w={2} />
  </>
);
const Steamer = () => (
  <>
    <circle cx="50" cy="50" r="48" fill={C.bambooDark} />
    <circle cx="50" cy="50" r="46" fill={C.bamboo} />
    {around(16, 43, (x, y, d, i) => <path key={i} d="M-3 0h6" transform={at(x, y, d)} stroke={C.bambooDark} stroke-width="1.400" stroke-linecap="round" />)}
    <circle cx="50" cy="50" r="39.500" fill={C.bambooDark} />
    <circle cx="50" cy="50" r="38" fill="#f7e3b9" />
    <path d="M17 32h66M13.500 42h73M12 52h76M14 62h72M19 72h62" stroke={C.bamboo} stroke-width="2" />
    <Shine r={43} o={0.5} w={2} />
  </>
);
const Iron = ({ inside = C.ironLight }: { inside?: string }) => (
  <>
    <circle cx="50" cy="50" r="48" fill={C.iron} />
    <circle cx="50" cy="50" r="42" fill={inside} />
    <circle cx="50" cy="50" r="42" fill="none" stroke={C.ink} stroke-width="1.500" opacity=".5" />
    <Shine r={45} o={0.28} w={2} />
  </>
);
const Board = () => (
  <>
    <circle cx="50" cy="50" r="48" fill={C.woodDark} />
    <circle cx="50" cy="50" r="46.500" fill={C.wood} />
    <path d="M12 30q38-9 76 0M6 46q44-8 88 0M7 62q43-7 86 0M17 78q33-6 66 0" fill="none" stroke={C.woodDark} stroke-width="1.300" opacity=".45" />
    <Shine r={43} o={0.35} w={2} />
  </>
);
const Leaf = () => (
  <>
    <Plate rim={C.woodLight} well={C.wood} line={C.woodDark} />
    <path d="M8 58C10 30 34 10 62 10c16 0 28 8 31 14-3 34-26 66-60 66C18 90 8 76 8 58z" fill={C.leafDark} />
    <path d="M12 58C14 33 36 14 62 14c13 0 23 5 27 11-4 31-25 61-56 61-13 0-21-12-21-28z" fill={C.leaf} />
    <path d="M20 80C40 66 66 42 88 22M34 69 25 52M46 58 38 36M58 47l-6-28M70 36l-3-19M38 65l18 12M52 53l20 9M64 42l19 5" fill="none" stroke={C.leafLight} stroke-width="1.300" opacity=".7" />
  </>
);

/* ---------- what's on it ---------- */

const Egg = ({ x, y, k = 1, deg = 0 }: { x: number; y: number; k?: number; deg?: number }) => (
  <g transform={at(x, y, deg, k)}>
    <ellipse cx="0" cy="1" rx="9.500" ry="11.500" fill={C.ink} opacity=".12" />
    <ellipse rx="9" ry="11" fill={C.egg} />
    <circle cy="1.500" r="5.600" fill={C.yolk} />
    <circle cx="-1.600" cy="-.2" r="1.700" fill={C.yolkLight} />
  </g>
);
const Fried = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <g transform={at(x, y, 0, k)}>
    <path d="M-14-3C-15-12-5-15 1-13 9-15 16-8 14 0 17 8 9 14 2 13-6 16-15 11-14 3z" fill={C.egg} />
    <path d="M-11 6q5 7 14 5" fill="none" stroke={C.riceDark} stroke-width="1.500" stroke-linecap="round" />
    <circle r="6.500" fill={C.yolk} />
    <circle cx="-2" cy="-2" r="1.900" fill={C.yolkLight} />
  </g>
);
const Scallions = ({ spots, r = 2 }: { spots: [number, number][]; r?: number }) => (
  <>{spots.map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={C.leafLight} stroke={C.leafDark} stroke-width="1.100" />)}</>
);
const Chili = ({ x, y, deg, k = 1 }: { x: number; y: number; deg: number; k?: number }) => (
  <g transform={at(x, y, deg, k)}>
    <path d="M-9-1.500C-4-5 5-4 10 2 4 2.500-4 4-9 2z" fill={C.chili} />
    <path d="M-7-1.400q6-2 11 1" fill="none" stroke="#ff8a7a" stroke-width="1.100" stroke-linecap="round" />
    <path d="M-9 0-12-1.500" stroke={C.leafDark} stroke-width="1.800" stroke-linecap="round" />
  </g>
);
const Lime = ({ x, y, k = 1, lemon, deg = 0 }: { x: number; y: number; k?: number; lemon?: boolean; deg?: number }) => (
  <g transform={at(x, y, deg, k)}>
    <circle r="7.500" fill={lemon ? C.lemon : C.lime} />
    <circle r="6" fill={lemon ? "#fff8cf" : C.limeLight} />
    {around(6, 0, (_x, _y, d, i) => <path key={i} d="M0 0 5.400 0" transform={`rotate(${d})`} stroke={lemon ? C.lemon : C.lime} stroke-width="1.300" />, 0, 0, 0)}
  </g>
);
const Herb = ({ x, y, deg = 0, k = 1 }: { x: number; y: number; deg?: number; k?: number }) => (
  <g transform={at(x, y, deg, k)}>
    <path d="M0 6C-7 4-8-4-3-7-1-3 1-3 3-7 8-4 7 4 0 6z" fill={C.leaf} />
    <path d="M0 6V-2M0 2-3-2M0 2l3-4" stroke={C.leafDark} stroke-width=".9" stroke-linecap="round" fill="none" />
  </g>
);
const Shrimp = ({ x, y, deg = 0, k = 1 }: { x: number; y: number; deg?: number; k?: number }) => (
  <g transform={at(x, y, deg, k)}>
    <path d="M9-4A10 10 0 1 0 5 9" fill="none" stroke={C.shrimp} stroke-width="7" stroke-linecap="round" />
    <path d="M9-4A10 10 0 1 0 5 9" fill="none" stroke={C.shrimpLight} stroke-width="7" stroke-dasharray="1.600 4.200" opacity=".85" />
    <path d="M5 9l5 1-3 4z" fill={C.tomato} />
  </g>
);
/** A skewer, its pieces along it. */
const Skewer = ({ x, y, deg, piece, k = 1 }: { x: number; y: number; deg: number; k?: number; piece: (i: number) => Shape }) => (
  <g transform={at(x, y, deg, k)}>
    <path d="M-34 0h68" stroke={C.bambooDark} stroke-width="2" stroke-linecap="round" />
    {[-20, -9, 2, 13].map((dx, i) => <g key={dx} transform={at(dx, 0)}>{piece(i)}</g>)}
  </g>
);
const cube = (fill: string, top: string) => <><rect x="-5" y="-6.500" width="10" height="13" rx="3.200" fill={fill} /><path d="M-3-4q3-1.400 6 0" stroke={top} stroke-width="1.700" stroke-linecap="round" fill="none" /></>;
/** Ribbons of noodle, turned round the middle of a bowl. */
const Noodles = ({ fill = C.noodle, line = C.noodleDark, r = 30 }: { fill?: string; line?: string; r?: number }) => (
  <>
    <circle cx="50" cy="52" r={r} fill={fill} />
    <path
      d={`M${50 - r + 4} 50q${r - 6}-26 ${2 * r - 9}-6M${50 - r + 3} 58q${r - 2}-26 ${2 * r - 6}-4M${50 - r + 8} 67q${r - 8}-24 ${2 * r - 15}-4M${50 - r + 10} 42q${r - 8}-18 ${2 * r - 22}-4M${50 - r + 15} 74q${r - 14}-15 ${2 * r - 29}-2`}
      fill="none"
      stroke={line}
      stroke-width="1.600"
      stroke-linecap="round"
    />
  </>
);
const Rice = ({ x = 50, y = 50, r = 17 }: { x?: number; y?: number; r?: number }) => (
  <g transform={at(x, y)}>
    <circle r={r} cy="1.500" fill={C.riceDark} />
    <circle r={r} fill={C.rice} />
    {around(9, r * 0.62, (dx, dy, d, i) => <path key={i} d="M-1.700 0h3.400" transform={at(dx, dy, d + 50 * i)} stroke={C.riceDark} stroke-width="1.500" stroke-linecap="round" />, 10, 0, 0)}
    <path d="M-3-2h3M2 4l2.600-1.500" stroke={C.riceDark} stroke-width="1.500" stroke-linecap="round" />
  </g>
);
const Dumpling = ({ x, y, deg, k = 1 }: { x: number; y: number; deg: number; k?: number }) => (
  <g transform={at(x, y, deg, k)}>
    <path d="M-12 5C-12-7 12-7 12 5 8 8.500-8 8.500-12 5z" fill={C.ink} transform="translate(0 1.600)" opacity=".14" />
    <path d="M-12 5C-12-7 12-7 12 5 8 8.500-8 8.500-12 5z" fill="#fff6e4" />
    <path d="M-11.500 5.200C-7 3 7 3 11.500 5.200 8 8.400-8 8.400-11.500 5.200z" fill={C.bun} opacity=".75" />
    <path d="M-8.500 2q1-2.600 2.300-3.800M-4 2.200q.6-3.600 1.300-5.200M.3 2.400V-3.400M4.600 2.200q-.6-3.600-1.300-5.200M8.800 2q-1-2.600-2.300-3.800" stroke={C.shade} stroke-width="1.300" stroke-linecap="round" fill="none" />
  </g>
);
/** A soup dumpling, its pleats turned in. */
const Bao = ({ x, y, r = 12 }: { x: number; y: number; r?: number }) => (
  <g transform={at(x, y)}>
    <circle r={r} cy="1.500" fill={C.shade} opacity=".7" />
    <circle r={r} fill="#fff8ea" />
    {around(9, 0, (_x, _y, d, i) => <path key={i} d={`M1.800 0Q${r * 0.5} -2.400 ${r * 0.86} 1.200`} transform={`rotate(${d})`} stroke={C.shade} stroke-width="1.200" stroke-linecap="round" fill="none" />, 0, 0, 0)}
    <circle r="1.800" fill={C.riceDark} />
  </g>
);

const D: Record<CuisineId | "stirfry" | "curry" | "pasta", () => ComponentChildren> = {
  // 虾饺和烧卖
  cantonese: () => (
    <>
      <Steamer />
      {([[36, 37], [63, 63]] as const).map(([x, y]) => (
        <g key={x} transform={at(x, y)}>
          <circle r="12.500" cy="1.400" fill={C.ink} opacity=".12" />
          {around(10, 10.500, (dx, dy, _d, i) => <circle key={i} cx={dx} cy={dy} r="3" fill={C.cheese} />, 0, 0, 0)}
          <circle r="10.500" fill={C.cheese} />
          <circle r="7.800" fill={C.shrimp} />
          <circle r="2.900" fill={C.tomato} />
          <path d="M-4.500-3.600q2.600-2 5-1.500" stroke={C.shrimpLight} stroke-width="1.500" stroke-linecap="round" fill="none" />
        </g>
      ))}
      {([[64, 36, 18], [36, 64, -18]] as const).map(([x, y, d]) => (
        <g key={x} transform={at(x, y, d)}>
          <path d="M-13 6C-14-8 14-8 13 6 8 10-8 10-13 6z" fill={C.ink} opacity=".12" transform="translate(0 1.400)" />
          <path d="M-13 6C-14-8 14-8 13 6 8 10-8 10-13 6z" fill="#fdf3ea" />
          <path d="M-8 4.500C-7-3 7-3 8 4.500z" fill={C.shrimp} opacity=".5" />
          <path d="M-10 4.500q1-5 3.600-7M-5 6q.6-6 2-9M0 6.500V-3.600M5 6q-.6-6-2-9M10 4.500q-1-5-3.600-7" stroke="#fff" stroke-width="1.500" stroke-linecap="round" fill="none" />
        </g>
      ))}
    </>
  ),
  // 菠萝油和奶茶
  hk_cafe: () => (
    <>
      <Plate rim={C.white} well="#fdeccb" line={C.edge} />
      <circle cx="41" cy="55" r="25" fill={C.bunDark} />
      <circle cx="41" cy="54" r="24" fill={C.bun} />
      <circle cx="41" cy="53" r="20.500" fill={C.cheese} />
      <path d="M24 44l30 26M22 53l23 20M29 37l30 26M37 33l23 20M58 44 28 70M60 53 37 73M53 37 23 62M45 33 21 53" stroke={C.bunDark} stroke-width="1.500" opacity=".75" />
      <rect x="31" y="47" width="20" height="14" rx="3.500" fill="#fff3b8" transform="rotate(-14 41 54)" />
      <path d="M34 51q6-3 12-3" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" />
      <path d="M82 38q9 0 8-8" stroke={C.edge} stroke-width="4" fill="none" stroke-linecap="round" />
      <circle cx="72" cy="31" r="15" fill={C.edge} />
      <circle cx="72" cy="31" r="13.600" fill={C.white} />
      <circle cx="72" cy="31" r="10.600" fill={C.latte} />
      <path d="M65 28q6-5 12-1" stroke="#f0cfa4" stroke-width="2" stroke-linecap="round" fill="none" />
    </>
  ),
  // 麻婆豆腐
  sichuan: () => (
    <>
      <Bowl rim={C.ink} inside={C.ironLight} soup={C.redDark} />
      <circle cx="50" cy="51" r="34" fill={C.red} />
      <path d="M22 44q8-10 18-12M66 80q9-4 13-13" stroke="#ff8a4e" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8" />
      {([[36, 40, 12], [55, 35, -8], [68, 48, 20], [32, 58, -15], [49, 54, 5], [62, 66, -12], [45, 71, 14]] as const).map(([x, y, d]) => (
        <g key={`${x}${y}`} transform={at(x, y, d)}>
          <rect x="-7.500" y="-6" width="15" height="14" rx="3" fill={C.tofuDark} />
          <rect x="-7.500" y="-7.500" width="15" height="13" rx="3" fill={C.tofu} />
        </g>
      ))}
      {dots([[44, 44], [60, 56], [38, 67], [27, 48], [55, 45], [71, 60], [54, 76]], 1.700, C.meatDark)}
      <Scallions spots={[[46, 33], [62, 42], [41, 50], [57, 61], [36, 74], [75, 54], [28, 66]]} />
      <Chili x={51} y={64} deg={-28} k={0.85} />
      <Chili x={34} y={33} deg={30} k={0.7} />
    </>
  ),
  // 鸳鸯锅
  hotpot: () => (
    <>
      <rect x="-1" y="42" width="102" height="16" rx="7" fill={C.steelDark} />
      <circle cx="50" cy="50" r="46.500" fill={C.steelDark} />
      <circle cx="50" cy="50" r="44.500" fill={C.steel} />
      <circle cx="50" cy="50" r="39.500" fill={C.milky} />
      <path d="M50 10.500a39.500 39.500 0 0 1 0 79 19.750 19.750 0 0 1 0-39.500 19.750 19.750 0 0 0 0-39.500z" fill={C.red} />
      <path d="M50 10.500a19.750 19.750 0 0 1 0 39.500 19.750 19.750 0 0 0 0 39.500" fill="none" stroke={C.steel} stroke-width="4" />
      <path d="M50 10.500a19.750 19.750 0 0 1 0 39.500 19.750 19.750 0 0 0 0 39.500" fill="none" stroke={C.steelDark} stroke-width="1" transform="translate(1.900 0)" />
      <Chili x={73} y={40} deg={35} k={0.85} />
      <Chili x={62} y={71} deg={-20} k={0.85} />
      {dots([[80, 55], [70, 60], [77, 66], [58, 60], [82, 46], [69, 80], [66, 52]], 1.700, C.chiliDark)}
      <path d="M72 50q4-3 8-1M58 82q5 1 8-1" stroke="#ff9a63" stroke-width="2.400" stroke-linecap="round" fill="none" />
      <g transform={at(30, 40)}>
        <circle r="8" fill={C.mushroom} /><path d="M-5-5 5 5M-5 5 5-5" stroke={C.foam} stroke-width="2.200" stroke-linecap="round" />
      </g>
      <g transform={at(27, 63, 15)}><rect x="-7" y="-6" width="14" height="12" rx="2.600" fill={C.tofuDark} /><rect x="-7" y="-7" width="14" height="11.500" rx="2.600" fill="#fff" /></g>
      <Herb x={44} y={23} deg={-20} />
      <circle cx="42" cy="38" r="4.200" fill={C.tomato} /><circle cx="17" cy="51" r="3.400" fill={C.yolk} />
      <Shine r={42.500} o={0.9} w={2} />
    </>
  ),
  // 卤肉饭
  taiwanese: () => (
    <>
      <Bowl rim={C.porcelain} inside="#dfe8fb" soup={C.rice} line={C.blue} />
      <Rice x={50} y={52} r={35} />
      <path d="M50 18c18 0 33 13 34 32-8 6-20 3-27 6-9 4-20 0-22-9-2-12 3-29 15-29z" fill={C.meatDark} />
      <path d="M50 21c16 0 29 11 31 27-8 4-18 1-25 4-8 4-17 0-18-7-2-10 3-24 12-24z" fill={C.meat} />
      {([[48, 29, 15], [60, 27, -20], [70, 36, 40], [57, 38, 10], [45, 40, -25], [66, 45, 15], [52, 47, 30]] as const).map(([x, y, d]) => (
        <g key={`${x}${y}`} transform={at(x, y, d)}><rect x="-4.500" y="-3" width="9" height="6" rx="2" fill={C.meatLight} /><path d="M-3.500-1.500h7" stroke={C.fat} stroke-width="1.600" stroke-linecap="round" /></g>
      ))}
      <Egg x={33} y={64} deg={35} k={1.05} />
      <path d="M58 82c-4-9 2-18 12-18 3 6-2 16-12 18z" fill={C.leaf} /><path d="M60 80q4-8 8-14" stroke={C.leafLight} stroke-width="1.700" fill="none" stroke-linecap="round" />
      <circle cx="52" cy="70" r="6.500" fill={C.cheese} /><circle cx="52" cy="70" r="6.500" fill="none" stroke={C.yolk} stroke-width="1.500" />
      <Scallions spots={[[56, 32], [64, 40], [48, 35]]} r={1.700} />
    </>
  ),
  // 小笼包
  shanghai: () => (
    <>
      <Steamer />
      <Bao x={50} y={50} r={12.500} />
      {around(5, 25.500, (x, y, _d, i) => <Bao key={i} x={x} y={y} r={11.500} />, -90)}
    </>
  ),
  // 馕和孜然羊肉
  northern: () => (
    <>
      <Board />
      <circle cx="45" cy="47" r="34" fill={C.bunDark} />
      <circle cx="45" cy="46" r="33" fill={C.bun} />
      <circle cx="45" cy="46" r="24.500" fill={C.bunLight} />
      <circle cx="45" cy="46" r="24.500" fill="none" stroke={C.bunDark} stroke-width="1.300" opacity=".6" />
      {around(12, 19.500, (x, y, _d, i) => <circle key={i} cx={x} cy={y} r="1.700" fill={C.bunDark} />, 0, 45, 46)}
      {around(8, 11.500, (x, y, _d, i) => <circle key={i} cx={x} cy={y} r="1.700" fill={C.bunDark} />, 0, 45, 46)}
      {around(4, 4, (x, y, _d, i) => <circle key={i} cx={x} cy={y} r="1.600" fill={C.bunDark} />, 45, 45, 46)}
      {around(13, 28.700, (x, y, d, i) => <path key={i} d="M-1.500 0h3" transform={at(x, y, d + 60)} stroke={C.foam} stroke-width="2" stroke-linecap="round" />, 12, 45, 46)}
      <Skewer x={62} y={74} deg={-22} k={0.92} piece={(i) => cube(i % 2 ? C.meat : C.meatDark, C.meatLight)} />
      {dots([[52, 72], [63, 67], [73, 72], [58, 80], [80, 64]], 1.100, C.chili)}
    </>
  ),
  // 一盘饺子
  noodles: () => (
    <>
      <Plate rim={C.porcelain} well="#dfe9ff" line={C.blue} />
      <circle cx="50" cy="50" r="41.500" fill="none" stroke={C.blue} stroke-width="1.500" stroke-dasharray="3 4.200" opacity=".7" />
      {([[35, 33, -28], [63, 30, 16], [26, 56, -68], [50, 52, -8], [43, 75, 24], [76, 50, 62]] as const).map(([x, y, d]) => <Dumpling key={x} x={x} y={y} deg={d} k={1.12} />)}
      <circle cx="69" cy="72" r="12.500" fill={C.edge} />
      <circle cx="69" cy="72" r="11.300" fill={C.white} />
      <circle cx="69" cy="72" r="9" fill={C.meatDark} />
      <path d="M63 70q4-4 8-3" stroke={C.meatLight} stroke-width="1.700" stroke-linecap="round" fill="none" />
      {dots([[71, 74], [66, 75], [73, 70]], 1.300, C.chili)}
      <Scallions spots={[[68.500, 72]]} r={1.500} />
    </>
  ),
  // 羊肉串
  chinese_bbq: () => (
    <>
      <Plate rim={C.steel} well="#cfd6e2" line={C.steelDark} />
      {[-24, -8, 8, 24].map((dy, i) => (
        <Skewer key={dy} x={50 + (i % 2 ? 2 : -2)} y={51 + dy * 0.86} deg={-18} k={1.02} piece={(j) => cube([C.meat, C.meatDark, C.meat, C.meatDark][(i + j) % 4], C.meatLight)} />
      ))}
      {dots([[34, 34], [47, 29], [60, 26], [40, 48], [55, 43], [69, 38], [35, 63], [49, 59], [63, 53], [44, 75], [58, 71], [71, 65]], 1.300, C.chili)}
      {([[41, 33], [54, 30], [47, 46], [62, 41], [42, 61], [57, 57], [51, 74], [65, 68]] as const).map(([x, y]) => <path key={x} d="M-1.600 0h3.200" transform={at(x, y, 30)} stroke={C.cheese} stroke-width="1.300" stroke-linecap="round" />)}
    </>
  ),
  // 清蒸鱼
  chinese: () => (
    <>
      <Plate rim={C.porcelain} well="#eef3ff" line={C.blue} />
      <circle cx="50" cy="50" r="41.500" fill="none" stroke={C.blue} stroke-width="1.500" stroke-dasharray="3 4.200" opacity=".7" />
      <ellipse cx="50" cy="53" rx="34" ry="21" fill={C.miso} opacity=".45" transform="rotate(-14 50 53)" />
      <g transform="rotate(-14 50 50)">
        <path d="M78 50c7-7 10-9 13-9-2 5-2 13 0 18-3 0-6-2-13-9z" fill={C.steelDark} />
        <path d="M12 50c6-13 22-18 38-17 14 1 24 9 31 17-7 8-17 16-31 17-16 1-32-4-38-17z" fill={C.steelDark} />
        <path d="M13 49c6-12 21-16 37-15 13 1 23 8 30 15-7 7-17 13-30 14-16 1-31-3-37-14z" fill="#eef1f7" />
        <path d="M27 38q6 12 0 24" stroke={C.steelDark} stroke-width="1.700" fill="none" />
        <circle cx="20.500" cy="46.500" r="2.300" fill={C.ink} /><circle cx="19.800" cy="45.800" r=".8" fill="#fff" />
        <path d="M40 38l7 22M51 37l7 23M62 39l5 18" stroke={C.steelDark} stroke-width="1.700" stroke-linecap="round" />
        <path d="M36 45q11-6 22 1M39 52q12-6 25 0M47 41q9 5 17 3" stroke={C.leafLight} stroke-width="2.400" stroke-linecap="round" fill="none" />
        <path d="M42 48q8 5 18 2M37 50q8 6 15 4" stroke={C.leaf} stroke-width="2" stroke-linecap="round" fill="none" />
        <path d="M50 46l8-4M44 55l9-2" stroke={C.cheese} stroke-width="2" stroke-linecap="round" />
        <path d="M55 52l6 3M47 43l5 3" stroke={C.chili} stroke-width="2" stroke-linecap="round" />
      </g>
    </>
  ),
  // 寿司
  japanese: () => (
    <>
      <Plate rim={C.iron} well={C.ironLight} line={C.ink} />
      <Shine r={43} o={0.28} w={2} />
      {([[33, 39, -20, C.salmon, C.salmonLight], [54, 31, -20, C.tuna, C.tunaLight], [74, 39, -20, C.yolk, C.yolkLight]] as const).map(([x, y, d, a, b], i) => (
        <g key={x} transform={at(x, y, d)}>
          <rect x="-8.500" y="-14" width="17" height="30" rx="8" fill={C.ink} opacity=".25" transform="translate(1 1.500)" />
          <rect x="-8" y="-14" width="16" height="29" rx="7.500" fill={C.rice} />
          <rect x="-8.800" y="-13" width="17.600" height="26" rx="7" fill={a} />
          {i < 2 ? <path d="M-7-5 6-9M-8 1l15-4.500M-7.500 7 7 2.500" stroke={b} stroke-width="2" stroke-linecap="round" /> : <rect x="-9" y="-3" width="18" height="5.500" fill={C.nori} />}
        </g>
      ))}
      {([[34, 68, C.salmon], [53, 71, C.leaf], [71, 66, C.tuna]] as const).map(([x, y, f]) => (
        <g key={x} transform={at(x, y)}>
          <circle r="9.800" cy="1.200" fill={C.ink} opacity=".3" />
          <circle r="9.500" fill={C.nori} /><circle r="7.700" fill={C.rice} /><circle r="3.700" fill={f} />
        </g>
      ))}
      <circle cx="19" cy="57" r="4" fill={C.leafLight} /><path d="M81 57q5-1 6-6-6 0-6 6z" fill={C.pink} /><path d="M84 61q5 1 7-3-5-2-7 3z" fill="#ffb0cb" />
    </>
  ),
  // 拉面
  ramen: () => (
    <>
      <Bowl rim={C.lacquer} inside={C.ink} soup={C.miso} line="#a02821" />
      <Noodles r={29} />
      <path d="M59 8h20l6 27-22 5z" fill={C.nori} /><path d="M63 11h13M64 16h13.500" stroke="#3f5552" stroke-width="1.500" stroke-linecap="round" />
      <g transform={at(34, 38, -15)}>
        <ellipse rx="14" ry="11.500" fill={C.meatDark} /><ellipse rx="12.500" ry="10" fill={C.fat} /><path d="M-9-1q4-7 11-6 8 1 7 7-5 6-11 4-7 1-7-5z" fill={C.meatLight} /><path d="M-5 0q4-4 9-2" stroke={C.fat} stroke-width="2" fill="none" stroke-linecap="round" />
      </g>
      <Egg x={39} y={66} deg={65} />
      <Egg x={59} y={71} deg={100} />
      <g transform={at(69, 53)}>{around(8, 7.200, (x, y, _d, i) => <circle key={i} cx={x} cy={y} r="2.700" fill={C.white} />, 0, 0, 0)}<circle r="7.500" fill={C.white} /><path d="M2 0a2 2 0 1 0-2 2.200A4.400 4.400 0 1 0-4.200-1.500" fill="none" stroke={C.pink} stroke-width="1.900" stroke-linecap="round" /></g>
      <Scallions spots={[[48, 50], [54, 45], [50, 57], [45, 44], [56, 55]]} />
    </>
  ),
  // 居酒屋：烤串、毛豆、啤酒
  izakaya: () => (
    <>
      <Plate rim="#e8ddc7" well="#d8c7a6" line={C.woodDark} />
      <Skewer x={43} y={60} deg={-24} piece={(i) => (i % 2 ? <rect x="-3.500" y="-5.500" width="7" height="11" rx="2.600" fill={C.leafLight} /> : cube(C.meatLight, C.bunLight))} />
      <Skewer x={51} y={75} deg={-24} k={0.86} piece={(i) => (i % 2 ? <rect x="-3.500" y="-5.500" width="7" height="11" rx="2.600" fill={C.leafLight} /> : cube(C.meat, C.bunLight))} />
      <path d="M81 41q12 2 9-11" stroke={C.steelDark} stroke-width="4.500" fill="none" stroke-linecap="round" />
      <circle cx="69" cy="34" r="17" fill={C.steelDark} /><circle cx="69" cy="34" r="15.500" fill={C.yolk} />
      <circle cx="69" cy="34" r="12.800" fill={C.foam} />
      {([[64, 30, 5], [72, 28, 6], [75, 37, 5], [66, 39, 6]] as const).map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" />)}
      <path d="M20 37q3-10 15-10-1 10-15 10zM27 44q6-7 15-3-5 8-15 3zM17 48q5-7 13-4-3 8-13 4z" fill={C.leaf} />
      {dots([[27, 33], [23, 35], [33, 43], [37, 42], [22, 47]], 1.500, C.leafLight)}
    </>
  ),
  // 石锅拌饭
  korean: () => (
    <>
      <circle cx="50" cy="50" r="48" fill={C.ink} /><circle cx="50" cy="50" r="45.500" fill={C.iron} /><circle cx="50" cy="50" r="39.500" fill={C.ink} />
      <circle cx="50" cy="50" r="37.500" fill={C.rice} />
      {([[C.leafDark, C.leaf], [C.yolk, C.lemon], [C.meatDark, C.meat], ["#fff", C.riceDark], [C.tomato, C.salmon], [C.mushroomDark, C.mushroom]] as const).map(([a, b], i) => (
        <g key={i} transform={`rotate(${i * 60 - 90} 50 50)`}>
          <path d="M50 50 86 32.500A40 40 0 0 1 86 67.500z" fill={a} />
          <path d="M64 46h20M62 52h24M66 57.500h17M70 41h13" stroke={b} stroke-width="2.200" stroke-linecap="round" />
        </g>
      ))}
      <Fried x={50} y={50} k={1.02} />
      <circle cx="50" cy="50" r="42.500" fill="none" stroke={C.ironLight} stroke-width="1.500" />
      {dots([[38, 38], [62, 40], [40, 63], [61, 62], [50, 33]], 1.100, C.foam)}
      <Shine r={45.500} o={0.3} w={2} />
    </>
  ),
  // 韩国烤肉
  kbbq: () => (
    <>
      <Iron inside="#3a3848" />
      <circle cx="50" cy="50" r="38" fill={C.redDark} opacity=".45" />
      <path d="M24 22v56M33 15v70M42 12v76M58 12v76M67 15v70M76 22v56M50 11v78" stroke={C.ironLight} stroke-width="2.400" stroke-linecap="round" />
      {([[34, 35, -24], [58, 31, 14], [35, 57, 18], [61, 53, -16], [49, 74, 6]] as const).map(([x, y, d], i) => (
        <g key={`${x}${y}`} transform={at(x, y, d)}>
          <rect x="-15" y="-7" width="30" height="14" rx="5.500" fill={C.meatDark} />
          <rect x="-14.500" y="-7.600" width="29" height="13" rx="5" fill={i % 2 ? C.beef : C.meatLight} />
          <path d="M-12-3.600q12 3 24 0M-12 1.600q12 3 24 0" stroke={C.fat} stroke-width="2.300" stroke-linecap="round" fill="none" />
          <path d="M-6-7v12M4-7v12" stroke={C.meatDark} stroke-width="1.700" stroke-linecap="round" opacity=".55" />
        </g>
      ))}
      <circle cx="78" cy="69" r="6.500" fill={C.mushroom} /><circle cx="78" cy="69" r="3" fill={C.mushroomDark} />
      <ellipse cx="21" cy="71" rx="4.500" ry="3.500" fill={C.foam} /><ellipse cx="78" cy="42" rx="4" ry="3.200" fill={C.foam} />
    </>
  ),
  // 越南河粉
  vietnamese: () => (
    <>
      <Bowl rim={C.white} inside="#eef1f7" soup={C.clear} line={C.edge} />
      <Noodles r={27} fill="#fff8e8" line={C.riceDark} />
      {([[35, 41, -20], [48, 34, 8], [36, 57, 15]] as const).map(([x, y, d]) => (
        <g key={y} transform={at(x, y, d)}><ellipse rx="12" ry="8" fill={C.meatDark} opacity=".5" transform="translate(0 1)" /><ellipse rx="12" ry="8" fill={C.tunaLight} /><path d="M-8-2q8 4 16 0M-7 3q7 3 13 0" stroke={C.fat} stroke-width="1.700" stroke-linecap="round" fill="none" /></g>
      ))}
      <Lime x={70} y={40} k={1.05} />
      <Herb x={61} y={60} deg={25} k={1.15} /><Herb x={70} y={66} deg={70} k={0.95} /><Herb x={58} y={72} deg={-30} />
      <path d="M40 73q6-6 14-3M36 69q5-6 11-5M47 78q5-3 10-2" stroke="#fff" stroke-width="2.400" stroke-linecap="round" fill="none" />
      {([[52, 49], [46, 63], [64, 49]] as const).map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="3" fill={C.chili} /><circle cx={x} cy={y} r="1.200" fill={C.foam} /></g>)}
    </>
  ),
  // 冬阴功
  thai: () => (
    <>
      <Bowl rim="#ffd98a" inside={C.bun} soup={C.red} line={C.bunDark} />
      <circle cx="50" cy="51" r="33" fill="#f47a3a" />
      <path d="M24 47q7-13 21-16M60 79q11-3 17-13" stroke="#ffb27a" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8" />
      <Shrimp x={38} y={42} deg={-25} k={1.08} />
      <Shrimp x={63} y={46} deg={95} k={1.08} />
      <Shrimp x={47} y={67} deg={200} k={1.02} />
      <g transform={at(70, 66)}><path d="M-7 1a7 7 0 0 1 14 0z" fill={C.mushroom} /><rect x="-2.500" y="0" width="5" height="6" rx="2" fill={C.foam} /></g>
      <Lime x={29} y={62} k={0.85} />
      <Herb x={51} y={51} deg={10} k={1.05} /><Herb x={57} y={30} deg={50} k={0.85} />
      <Chili x={64} y={75} deg={-15} k={0.62} /><Chili x={47} y={30} deg={20} k={0.62} />
    </>
  ),
  // 菲律宾 halo-halo
  filipino: () => (
    <>
      <circle cx="50" cy="50" r="48" fill="#bfe3f5" /><circle cx="50" cy="50" r="45.500" fill="#e8f7ff" />
      <circle cx="50" cy="50" r="39" fill="#fff" />
      {around(8, 28.500, (x, y, d, i) => (
        <g key={i} transform={at(x, y, d + 20)}>
          <rect x="-7" y="-7" width="14" height="14" rx={i % 2 ? 7 : 4} fill={[C.tomato, C.lime, C.yolk, C.pink, C.leaf, C.cheese, C.chili, "#7fd3f0"][i]} />
          <path d="M-3.500-3.500q2.500-1.700 5-1" stroke="#fff" stroke-width="1.700" stroke-linecap="round" fill="none" opacity=".8" />
        </g>
      ))}
      <circle cx="45" cy="45" r="15.500" fill={C.ube} /><path d="M35 40q4-7 12-7" stroke="#c3a0f5" stroke-width="3" stroke-linecap="round" fill="none" />
      <g transform={at(62, 57, 18)}><rect x="-9.500" y="-7" width="19" height="15" rx="4" fill={C.bunDark} /><rect x="-9.500" y="-9" width="19" height="13.500" rx="4" fill={C.yolk} /><path d="M-6-5h9" stroke={C.yolkLight} stroke-width="2.200" stroke-linecap="round" /></g>
      <Shine r={43} o={1} w={3} />
    </>
  ),
  // 椰浆饭
  sea: () => (
    <>
      <Leaf />
      <Rice x={50} y={48} r={17.500} />
      <path d="M62 62c8-5 20-3 22 4-3 8-15 11-22 6-3-3-3-7 0-10z" fill={C.chiliDark} /><path d="M65 63c6-3 15-2 17 3-3 5-12 7-17 4-2-2-2-5 0-7z" fill={C.chili} /><path d="M68 65q4-2 8 0" stroke="#ff9a85" stroke-width="1.600" stroke-linecap="round" fill="none" />
      <Egg x={30} y={40} deg={-30} />
      {([[25, 61], [32, 68], [40, 74]] as const).map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="6.200" fill={C.leafDark} /><circle cx={x} cy={y} r="5" fill={C.limeLight} /><circle cx={x} cy={y} r="2" fill={C.leafLight} /></g>)}
      {([[68, 33], [74, 38], [66, 41], [73, 29], [78, 33]] as const).map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="3.200" ry="2.500" fill={C.bunDark} transform={`rotate(${x * 7} ${x} ${y})`} />)}
      <path d="M52 73q6 1 9 5M55 70q6 3 8 7" stroke={C.steelDark} stroke-width="2.200" stroke-linecap="round" fill="none" />
    </>
  ),
  // 印度套餐
  indian: () => (
    <>
      <Plate rim={C.steel} well="#cdd4e0" line={C.steelDark} />
      <path d="M56 86c-14 0-23-11-20-24 2-8 12-9 20-7 11 2 22 3 25 9 3 9-10 22-25 22z" fill={C.bunDark} /><path d="M56 83c-12 0-20-9-18-21 2-6 11-6 18-4 10 2 20 3 22 7 3 7-9 18-22 18z" fill={C.bunLight} />
      {dots([[47, 65], [57, 70], [66, 66], [54, 77], [68, 74]], 2.300, C.bun)}
      {([[32, 34, C.red, "#ff9a5a"], [64, 31, C.leafDark, C.leafLight]] as const).map(([x, y, a, b]) => (
        <g key={x} transform={at(x, y)}><circle r="16" fill={C.steelDark} /><circle r="14.500" fill="#f4f6fa" /><circle r="12" fill={a} /><path d="M-7-3q6-6 12-3" stroke={b} stroke-width="2.400" stroke-linecap="round" fill="none" /><circle cx="-2" cy="4" r="3" fill={b} /><circle cx="5" cy="1" r="2.600" fill={C.foam} /></g>
      ))}
      <Rice x={24} y={62} r={10.500} /><path d="M20 58h3M25 65h3M27 59l2 1.500" stroke={C.yolk} stroke-width="1.700" stroke-linecap="round" />
      <Herb x={64} y={34} k={0.7} />
    </>
  ),
  // 玛格丽特披萨
  italian: () => (
    <>
      <Board />
      <circle cx="50" cy="50" r="42" fill={C.bunDark} /><circle cx="50" cy="49.300" r="41" fill={C.bun} />
      <circle cx="50" cy="50" r="34.500" fill={C.tomato} /><circle cx="50" cy="50" r="32.500" fill={C.cheese} />
      <path d="M24 44q8-14 24-16 19 0 27 15-3 9-12 7-9 9-18 3-13 6-21-9zM32 66q8-8 17-3 10-6 21 1-5 12-19 14-13-1-19-12z" fill="#ffe59a" />
      {([[36, 36], [62, 34], [70, 56], [50, 53], [31, 58], [54, 72]] as const).map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="6.200" fill={C.chiliDark} /><circle cx={x} cy={y} r="5.300" fill={C.tomato} /><path d={`M${x - 3} ${y - 1.500}q2-2 4-1.500`} stroke={C.tomatoLight} stroke-width="1.400" stroke-linecap="round" fill="none" /></g>)}
      <Herb x={49} y={39} deg={-30} k={0.95} /><Herb x={62} y={68} deg={40} k={0.9} /><Herb x={41} y={64} deg={110} k={0.8} />
      <path d="M50 50V9M50 50l35.500 20.500M50 50 14.500 70.500" stroke={C.bunDark} stroke-width="1.500" opacity=".55" />
      {dots([[20, 32], [80, 31], [87, 55], [15, 57], [36, 87], [66, 86]], 2, C.bunLight)}
    </>
  ),
  // 塔可
  mexican: () => (
    <>
      <Plate rim="#ffe9d0" well="#ffd9ad" line={C.clay} />
      <circle cx="50" cy="50" r="41.500" fill="none" stroke={C.clay} stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" />
      {([[29, 47, -78], [50, 44, -90], [71, 47, -102]] as const).map(([x, y, d], i) => (
        <g key={x} transform={at(x, y, d)}>
          <path d="M-22 8A22 17 0 0 1 22 8z" fill={C.bunDark} transform="translate(0 1.500)" />
          <path d="M-20-1q4-7 8-3 3-6 8-2 4-5 8 0 5-4 8 1 4-1 7 6H-20z" fill={C.leaf} transform="translate(0 -3)" />
          {([[-12, -2], [-3, -5], [6, -4], [14, -1]] as const).map(([a, b], j) => <circle key={a} cx={a} cy={b} r="3.700" fill={(i + j) % 2 ? C.tomato : C.meat} />)}
          <path d="M-22 8A22 15 0 0 1 22 8z" fill={C.cheese} /><path d="M-15 3.500q14-9 30 0" stroke="#ffe79c" stroke-width="2" fill="none" stroke-linecap="round" />
        </g>
      ))}
      <Lime x={35} y={76} k={0.95} /><Lime x={51} y={79} k={0.8} deg={20} />
      <circle cx="67" cy="77" r="7" fill={C.white} /><circle cx="67" cy="77" r="5.200" fill={C.tomato} />
    </>
  ),
  // 汉堡薯条
  western: () => (
    <>
      <Plate rim={C.white} well="#ffe9c9" line={C.edge} />
      <g transform="rotate(20 68 50)">{[56, 61, 66, 71, 76, 81].map((x, i) => <rect key={x} x={x} y={[26, 21, 24, 20, 25, 30][i]} width="4.600" height={[46, 54, 50, 55, 47, 38][i]} rx="1.500" fill={i % 2 ? C.cheese : C.yolkLight} stroke={C.bunDark} stroke-width=".7" />)}</g>
      {around(11, 21.500, (x, y, d, i) => <circle key={i} cx={x} cy={y} r="7.200" fill={i % 2 ? C.leaf : C.leafLight} />, -90, 37, 50)}
      {around(3, 15.500, (x, y, _d, i) => <circle key={i} cx={x} cy={y} r="10.500" fill={C.tomato} />, 32, 37, 50)}
      <path d="M37 24l26 26-26 26-26-26z" fill={C.cheese} transform="rotate(8 37 50)" />
      <circle cx="37" cy="51" r="20.500" fill={C.bunDark} /><circle cx="37" cy="49.500" r="20" fill={C.bun} />
      <path d="M22 42q6-10 16-9.500" stroke={C.bunLight} stroke-width="4" stroke-linecap="round" fill="none" />
      {([[37, 41], [46, 46], [29, 49], [39, 52], [48, 56], [31, 59], [41, 62]] as const).map(([x, y], i) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2" ry="1.300" fill={C.foam} transform={`rotate(${i * 40} ${x} ${y})`} />)}
      <circle cx="66" cy="82" r="7.500" fill={C.white} /><circle cx="66" cy="82" r="5.700" fill={C.tomato} /><path d="M63 80q2-2 4-1.500" stroke={C.tomatoLight} stroke-width="1.500" stroke-linecap="round" fill="none" />
    </>
  ),
  // 牛排
  steak: () => (
    <>
      <Iron />
      <path d="M22 52c-3-16 13-28 30-26 17 1 30 10 29 25-1 14-12 16-22 15-7 0-8 9-18 9-11-1-17-12-19-23z" fill={C.ink} opacity=".35" transform="translate(0 2.500)" />
      <path d="M22 50c-3-16 13-28 30-26 17 1 30 10 29 25-1 14-12 16-22 15-7 0-8 9-18 9-11-1-17-12-19-23z" fill={C.fat} />
      <path d="M26 49c-2-13 12-22 26-21 15 1 26 8 25 20-1 11-10 12-19 11-8 0-9 9-17 9-9-1-14-9-15-19z" fill={C.meat} />
      <path d="M33 34l26 26M42 30l25 25M53 29l20 20M28 42l22 23" stroke={C.meatDark} stroke-width="3.200" stroke-linecap="round" />
      <path d="M31 41q4-8 13-9" stroke={C.meatLight} stroke-width="2.600" stroke-linecap="round" fill="none" />
      <g transform={at(54, 45, 14)}><rect x="-7" y="-5.500" width="14" height="12" rx="3" fill={C.yolk} /><rect x="-7" y="-7" width="14" height="11.500" rx="3" fill="#fff0a6" /></g>
      <path d="M62 78q12-3 20-14" stroke={C.leafDark} stroke-width="2" fill="none" stroke-linecap="round" /><path d="M66 77l-1-6M70 76l-2-6M74 73l-3-6M78 69l-4-5M69 77l5 3M73 75l6 3M77 71l7 2" stroke={C.leaf} stroke-width="2.300" stroke-linecap="round" />
      <circle cx="25" cy="76" r="5" fill={C.tomato} /><circle cx="34" cy="82" r="4.500" fill={C.tomato} />{dots([[23.500, 74.500], [32.700, 80.700]], 1.300, C.tomatoLight)}
    </>
  ),
  // 西班牙海鲜饭
  french: () => (
    <>
      <rect x="0" y="43" width="100" height="14" rx="6" fill={C.ink} />
      <Iron inside={C.iron} />
      <circle cx="50" cy="50" r="38" fill={C.yolk} />
      {([[30, 36], [44, 27], [60, 31], [72, 44], [66, 60], [54, 70], [36, 68], [26, 54], [48, 46], [40, 55], [58, 50], [50, 60]] as const).map(([x, y], i) => <path key={`${x}${y}`} d="M-2 0h4" transform={at(x, y, i * 50)} stroke={C.lemon} stroke-width="2.200" stroke-linecap="round" />)}
      <Shrimp x={35} y={39} deg={-30} k={0.95} /><Shrimp x={65} y={62} deg={140} k={0.95} />
      {([[61, 36, 20], [37, 65, -40], [74, 49, 70], [51, 54, -10]] as const).map(([x, y, d]) => (
        <g key={x} transform={at(x, y, d)}><path d="M-9 4C-9-6 9-6 9 4 5 7-5 7-9 4z" fill={C.ink} /><path d="M-6 3C-6-3 6-3 6 3 3 4.500-3 4.500-6 3z" fill={C.salmon} /></g>
      ))}
      <Lime x={50} y={22} lemon k={0.8} /><Lime x={22} y={56} lemon k={0.8} /><Lime x={56} y={79} lemon k={0.8} />
      {dots([[45, 36], [54, 43], [29, 47], [44, 74], [70, 73], [63, 48], [40, 48]], 2, C.leaf)}
      {([[50, 34, 20], [32, 74, -30], [68, 40, 60]] as const).map(([x, y, d]) => <rect key={x} x="-5" y="-1.400" width="10" height="2.800" rx="1.400" fill={C.tomato} transform={at(x, y, d)} />)}
    </>
  ),
  // 鹰嘴豆泥和皮塔饼
  mediterranean: () => (
    <>
      <Plate rim="#dff0ff" well="#c6e2fb" line={C.blue} />
      {around(5, 31, (x, y, d, i) => <g key={i} transform={at(x, y, d + 90)}><path d="M-12 7 0-12 12 7q-12 6-24 0z" fill={C.bunDark} transform="translate(0 1.300)" /><path d="M-12 7 0-12 12 7q-12 6-24 0z" fill={C.bunLight} />{dots([[0, -3], [-5, 4], [4, 3]], 1.400, C.bun)}</g>, -54)}
      <circle cx="50" cy="51" r="22.500" fill={C.shade} /><circle cx="50" cy="50" r="22" fill="#f3dfae" />
      <path d="M66 46A17 17 0 1 0 60 63.500 13 13 0 1 0 41 43 9.500 9.500 0 0 0 57 52" fill="none" stroke="#dfc07c" stroke-width="2.600" stroke-linecap="round" />
      <path d="M40 41q7-6 16-1.500" stroke={C.yolk} stroke-width="3.400" stroke-linecap="round" fill="none" /><path d="M44 60q7 3 13-1.500" stroke={C.yolk} stroke-width="2.800" stroke-linecap="round" fill="none" />
      {([[50, 50], [59, 53], [43, 52]] as const).map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="3.600" fill="#4a3a63" /><circle cx={x} cy={y} r="1.300" fill="#c9b6e6" /></g>)}
      <Herb x={52} y={39} k={0.75} />{dots([[38, 41], [62, 45], [55, 62], [41, 60]], 1.200, C.chili)}
    </>
  ),
  // 波斯烤肉饭
  middle_eastern: () => (
    <>
      <Plate rim={C.white} well="#e7f5ee" line="#3aa78a" />
      <circle cx="50" cy="50" r="41.500" fill="none" stroke="#3aa78a" stroke-width="2" stroke-dasharray="5 3.500" opacity=".75" />
      <path d="M18 57c0-18 14-32 34-31 12 0 21 6 26 14L32 80c-9-5-14-13-14-23z" fill={C.riceDark} /><path d="M20 55c0-16 13-28 32-27 10 0 19 5 23 11L33 76c-8-4-13-11-13-21z" fill={C.rice} />
      {([[30, 46], [38, 37], [49, 34], [43, 46], [32, 58], [54, 41], [41, 57], [28, 53]] as const).map(([x, y], i) => <path key={`${x}${y}`} d="M-2.200 0h4.400" transform={at(x, y, i * 47)} stroke={i % 2 ? C.yolk : C.riceDark} stroke-width="1.900" stroke-linecap="round" />)}
      {([[56, 57, -40], [66, 67, -40]] as const).map(([x, y, d]) => (
        <g key={x} transform={at(x, y, d)}><path d="M-32 0h64" stroke={C.steelDark} stroke-width="2.200" stroke-linecap="round" /><rect x="-23" y="-5.500" width="46" height="11.500" rx="5" fill={C.meatDark} /><rect x="-23" y="-6.200" width="46" height="10.500" rx="5" fill={C.meat} /><path d="M-17-5v8M-9-5v8M-1-5v8M7-5v8M15-5v8" stroke={C.meatDark} stroke-width="1.700" stroke-linecap="round" /></g>
      ))}
      <circle cx="78" cy="42" r="7" fill={C.chiliDark} /><circle cx="78" cy="41.500" r="6.300" fill={C.tomato} /><path d="M74 38.500l8 6M82 38.500l-8 6" stroke={C.chiliDark} stroke-width="1.600" stroke-linecap="round" />
      <Herb x={36} y={71} deg={-20} k={0.9} /><Lime x={40} y={26} lemon k={0.7} />
    </>
  ),
  // 螃蟹
  seafood: () => (
    <>
      <Plate rim={C.white} well="#d8f1fb" line="#8fcbe6" />
      {([[22, 30], [80, 33], [77, 77], [25, 77], [50, 83]] as const).map(([x, y], i) => <rect key={x} x={x - 5.500} y={y - 5.500} width="11" height="11" rx="3" fill="#f3fcff" stroke="#b9e3f4" stroke-width="1.200" transform={`rotate(${i * 25} ${x} ${y})`} />)}
      <g fill="none" stroke={C.chili} stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round">
        <path d="M34 56 21 53 14 60M34 62l-13 3-4 8M37 67l-9 8-1 7M66 56l13-3 7 7M66 62l13 3 4 8M63 67l9 8 1 7" />
        <path d="M37 47q-10-5-9-15M63 47q10-5 9-15" stroke-width="5" />
      </g>
      <path d="M28 34c-9-4-9-15-1-19 0 5 2 7 5 8 0-4 2-7 5-8 4 8 0 18-9 19zM72 34c9-4 9-15 1-19 0 5-2 7-5 8 0-4-2-7-5-8-4 8 0 18 9 19z" fill={C.chili} />
      <ellipse cx="50" cy="60" rx="21" ry="16" fill={C.chiliDark} /><ellipse cx="50" cy="58" rx="21" ry="15.500" fill={C.chili} /><path d="M36 53q6-6 15-6" stroke="#ff8f7d" stroke-width="3.200" stroke-linecap="round" fill="none" />
      {dots([[41, 60], [50, 63], [59, 60], [46, 55], [55, 55]], 1.700, "#ff8f7d")}
      <circle cx="45" cy="42" r="2.600" fill={C.ink} /><circle cx="55" cy="42" r="2.600" fill={C.ink} /><circle cx="44.200" cy="41.200" r=".9" fill="#fff" /><circle cx="54.200" cy="41.200" r=".9" fill="#fff" />
      <Lime x={50} y={27} lemon k={0.9} />
    </>
  ),
  // 沙拉碗
  vegetarian: () => (
    <>
      <Bowl rim={C.wood} inside={C.woodLight} soup={C.leafDark} line={C.woodDark} />
      {around(9, 26, (x, y, d, i) => <path key={i} d="M-11 0C-9-10 8-11 12 0 8 10-9 10-11 0z" transform={at(x, y, d + 24)} fill={i % 2 ? C.leaf : C.leafLight} />)}
      {around(6, 11, (x, y, d, i) => <path key={i} d="M-10 0C-8-9 7-10 11 0 7 9-8 9-10 0z" transform={at(x, y, d + 40)} fill={i % 2 ? C.leafLight : "#c8ec9d"} />)}
      <g transform={at(36, 39, -30)}><path d="M-9 8C-13-4-4-14 3-13 11-10 12 4 5 11 0 14-6 13-9 8z" fill={C.leafDark} /><path d="M-7 7C-10-3-3-11 3-10.500 9-8 9.500 3 4 9 0 11.500-5 11-7 7z" fill={C.limeLight} /><circle cx="0" cy="2" r="4.700" fill={C.woodDark} /><circle cx="-1.300" cy=".6" r="1.400" fill={C.woodLight} /></g>
      {([[63, 37], [71, 53], [35, 66]] as const).map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="6.300" fill={C.chiliDark} /><circle cx={x} cy={y - 0.600} r="5.900" fill={C.tomato} /><circle cx={x - 2} cy={y - 2.500} r="1.500" fill={C.tomatoLight} /></g>)}
      {([[56, 66], [48, 74], [67, 68]] as const).map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="5.800" fill={C.pink} /><circle cx={x} cy={y} r="4.500" fill="#fff" /><path d={`M${x - 2.500} ${y}h5M${x} ${y - 2.500}v5`} stroke="#ffd0e0" stroke-width="1.100" /></g>)}
      <Egg x={53} y={50} deg={20} k={0.85} />
      {dots([[47, 31], [77, 42], [27, 55], [59, 80], [43, 58]], 2.700, C.cheese)}
    </>
  ),
  // 松饼
  brunch: () => (
    <>
      <Plate rim={C.white} well="#e4f2ff" line="#a9cdf0" />
      <circle cx="51" cy="55" r="30" fill={C.meatDark} opacity=".18" /><circle cx="48" cy="52" r="29.500" fill={C.bunDark} /><circle cx="48" cy="51" r="28.500" fill={C.bunLight} />
      <circle cx="50" cy="49" r="28" fill={C.bunDark} /><circle cx="50" cy="48" r="27" fill={C.bun} /><circle cx="50" cy="48" r="21.500" fill="#f7b565" />
      <path d="M34 47c0-10 9-15 17-15 10 0 16 7 16 14 0 6 6 8 5 14-1 5-7 5-8 0 0-4-4-5-7-3-4 3-3 12-8 12s-3-8-6-11c-3-2-9-4-9-11z" fill={C.coffee} opacity=".55" />
      <g transform={at(50, 44, 12)}><rect x="-8" y="-6" width="16" height="14" rx="3" fill={C.yolk} /><rect x="-8" y="-8" width="16" height="13.500" rx="3" fill="#fff3b4" /><path d="M-5-5h7" stroke="#fff" stroke-width="2.200" stroke-linecap="round" /></g>
      {([[72, 27], [80, 35], [72, 38]] as const).map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="5" fill="#4a5bc4" /><circle cx={x} cy={y} r="1.900" fill="#2f3b91" /><circle cx={x - 1.800} cy={y - 1.800} r="1" fill="#aab6ff" /></g>)}
      <g transform={at(24, 73, -20)}><path d="M0 9C-9 3-9-7 0-7S9 3 0 9z" fill={C.tomato} />{dots([[-3, -2], [3, -2], [0, 3]], 0.900, C.cheese)}<path d="M-5-6Q0-11 5-6 0-4-5-6z" fill={C.leaf} /></g>
      <Herb x={34} y={77} deg={-30} k={0.75} />
    </>
  ),
  // 拉花咖啡和蛋糕
  cafe: () => (
    <>
      <Plate rim={C.white} well="#ffe3ea" line={C.pink} />
      <path d="M66 60q16 3 12-14" stroke={C.edge} stroke-width="6" fill="none" stroke-linecap="round" /><path d="M66 60q16 3 12-14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" />
      <circle cx="46" cy="49" r="29" fill={C.edge} /><circle cx="46" cy="48.500" r="27.300" fill={C.white} /><circle cx="46" cy="48.500" r="23" fill={C.coffee} /><circle cx="46" cy="48.500" r="20.500" fill={C.latte} />
      <path d="M46 66C28 52 32 36 41 37c3 0 5 3 5 5 0-2 2-5 5-5 9-1 13 15-5 29z" fill={C.foam} /><path d="M46 58c-8-7-7-14-3-14 2 0 3 2 3 3 0-1 1-3 3-3 4 0 5 7-3 14z" fill={C.latte} /><path d="M46 53c-3-3-3-5-1.500-5 1 0 1.500 1 1.500 1.500 0-.5.5-1.500 1.500-1.500 1.500 0 1.500 2-1.500 5z" fill={C.foam} />
      <g transform={at(74, 75)}>
        <circle r="14" cy="1.200" fill={C.ink} opacity=".12" /><circle r="14" fill={C.bun} /><circle r="12.200" fill={C.pink} />
        <path d="M-8.500-5q3-4 7.500-4.300" stroke="#ffc2d8" stroke-width="2.200" stroke-linecap="round" fill="none" />
        {around(7, 8.200, (x, y, d, i) => <path key={i} d="M-1.500 0h3" transform={at(x, y, d + 60 * i)} stroke={[C.white, C.cheese, C.leafLight][i % 3]} stroke-width="1.900" stroke-linecap="round" />, 20, 0, 0)}
        <circle r="4.300" fill={C.bunDark} /><circle r="3.300" cy=".5" fill="#ffe3ea" />
      </g>
    </>
  ),
  // 放题：样样来一点
  ayce: () => (
    <>
      <Plate rim={C.white} well="#fff0d2" line={C.yolk} />
      <circle cx="50" cy="50" r="41.500" fill="none" stroke={C.yolk} stroke-width="2" />
      <path d="M50 50 50 15M50 50 83 39M50 50 71 78M50 50 29 78M50 50 17 39" stroke="#f2d79c" stroke-width="2" stroke-linecap="round" />
      <g transform={at(63, 29, 28)}><rect x="-6.500" y="-10" width="13" height="21" rx="6" fill={C.rice} /><rect x="-7.200" y="-9.500" width="14.400" height="18.500" rx="5.500" fill={C.salmon} /><path d="M-5-4 5-7M-6 1 6-2.500M-5 6 5 2.500" stroke={C.salmonLight} stroke-width="1.700" stroke-linecap="round" /></g>
      <Shrimp x={71} y={59} deg={-40} k={0.95} />
      <g transform={at(50, 71)}><rect x="-11" y="-6" width="22" height="13" rx="5" fill={C.meatDark} /><rect x="-11" y="-7" width="22" height="12" rx="5" fill={C.beef} /><path d="M-8-3q8 3 16 0M-8 1.500q8 3 16 0" stroke={C.fat} stroke-width="1.900" stroke-linecap="round" fill="none" /></g>
      <Bao x={29} y={60} r={10} />
      <g transform={at(36, 30)}>{([[-5, 0], [4, -4], [5, 4], [-1, -6]] as const).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.500" fill={C.leaf} />)}{dots([[-6, -1], [3, -5], [5, 3], [-1, -7], [0, 0]], 1.700, C.leafLight)}<path d="M0 5v6" stroke={C.leafLight} stroke-width="4" stroke-linecap="round" /></g>
      <circle cx="50" cy="49" r="6.500" fill={C.white} /><circle cx="50" cy="49" r="4.800" fill={C.meatDark} />
    </>
  ),
  other: () => (
    <>
      <Plate />
      <Shine r={42} />
      <path d="M41 30v11q0 4 3 5v24M38 30v9M44 30v9M58 70V30q7 5 6 18l-6 3" fill="none" stroke={C.steelDark} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </>
  ),
  // 一锅炒菜
  stirfry: () => (
    <>
      <path d="M50 88h0" /><rect x="43" y="82" width="14" height="19" rx="6" fill={C.woodDark} />
      <circle cx="50" cy="48" r="46.500" fill={C.ink} /><circle cx="50" cy="48" r="43" fill={C.ironLight} /><circle cx="50" cy="50" r="34" fill={C.iron} />
      {([[34, 40, -20], [56, 35, 15], [40, 62, 30], [65, 55, -25], [50, 50, 5]] as const).map(([x, y, d]) => <g key={x} transform={at(x, y, d)}><path d="M-10 3C-10-6 8-8 11 0 9 7-8 9-10 3z" fill={C.meatDark} /><path d="M-9 1C-8-6 7-7 9-1 7 4-8 6-9 1z" fill={C.meatLight} /><path d="M-5-1q5-2 9-1" stroke={C.fat} stroke-width="1.700" stroke-linecap="round" fill="none" /></g>)}
      {([[46, 28, 20], [70, 42, 80], [28, 52, 140], [56, 68, 200], [44, 74, 10]] as const).map(([x, y, d]) => <path key={x} d="M-8 5Q-8-5 2-6 9-5 8 3 2-2-2 0-6 2-8 5z" transform={at(x, y, d)} fill={x % 4 ? C.leaf : C.leafLight} />)}
      {([[62, 27, 40], [30, 66, -30], [68, 66, 10], [40, 48, 60]] as const).map(([x, y, d]) => <path key={x} d="M-7 3Q-6-5 3-5 8-3 6 3 0-2-7 3z" transform={at(x, y, d)} fill={x % 3 ? C.chili : C.yolk} />)}
      <Shine r={43.500} o={0.3} w={2} />
    </>
  ),
  // 意大利面
  pasta: () => (
    <>
      <Plate rim={C.white} well="#fbe6cf" line={C.tomato} />
      <circle cx="50" cy="52" r="29" fill={C.noodleDark} /><circle cx="50" cy="50.500" r="28.500" fill={C.noodle} />
      <path d="M25 50A25 25 0 1 1 50 75M31 58A20 20 0 1 1 62 66M37 62A15 15 0 1 1 64 47M24 60q6 14 24 17M76 42q4 18-10 28M42 24q18-4 28 10" fill="none" stroke={C.noodleDark} stroke-width="1.900" stroke-linecap="round" />
      <path d="M36 44c2-9 12-13 20-10 9 2 13 10 10 17-2 8-9 9-15 12-7 1-13-1-15-7-2-4-1-8 0-12z" fill={C.chiliDark} /><path d="M38 44c2-8 11-11 18-8 8 2 11 9 8 15-2 6-8 7-13 9-6 1-11-1-13-6-1-3-1-7 0-10z" fill={C.tomato} />
      {([[45, 44], [56, 42], [51, 53]] as const).map(([x, y]) => <g key={x}><circle cx={x} cy={y + 0.800} r="6.300" fill={C.meatDark} /><circle cx={x} cy={y} r="6" fill={C.meat} /><path d={`M${x - 3} ${y - 2}q2-2 4-1.500`} stroke={C.meatLight} stroke-width="1.500" stroke-linecap="round" fill="none" /></g>)}
      <Herb x={62} y={52} deg={40} k={0.9} /><Herb x={42} y={55} deg={-40} k={0.8} />
      {dots([[48, 36], [59, 49], [40, 49], [55, 59], [66, 42]], 1.300, C.foam)}
    </>
  ),
  // 咖喱饭
  curry: () => (
    <>
      <Plate rim={C.white} well="#fff0d2" line={C.edge} />
      <circle cx="50" cy="50" r="33" fill="#c97a1e" /><circle cx="50" cy="49.500" r="32" fill="#e59a35" />
      <path d="M18 50C18 32 32 18 50 18c-8 9-4 17-8 26-4 10-14 14-22 14-1-3-2-5-2-8z" fill={C.riceDark} /><path d="M19 48C19 32 32 19 49 19c-7 8-4 16-8 25-4 9-13 13-21 12-1-3-1-5-1-8z" fill={C.rice} />
      <path d="M28 40h3M33 32l3 1M27 48l3-1M35 41l3-1M41 27l3 1" stroke={C.riceDark} stroke-width="1.700" stroke-linecap="round" />
      {([[58, 38, 10, C.salmon], [68, 52, 35, C.yolkLight], [50, 62, -20, C.salmon], [62, 68, 20, C.meat], [42, 70, 0, C.yolkLight]] as const).map(([x, y, d, f]) => <g key={x} transform={at(x, y, d)}><rect x="-6" y="-4.500" width="12" height="11" rx="3.500" fill={C.ink} opacity=".14" /><rect x="-6" y="-6" width="12" height="11" rx="3.500" fill={f} /></g>)}
      <path d="M57 28q9 2 14 10" stroke="#ffc36d" stroke-width="3" stroke-linecap="round" fill="none" />
      <Herb x={47} y={47} deg={15} k={0.85} />
    </>
  ),
};

export type DishId = keyof typeof D;

/** A dish as a picture. Decoration beside words that say the same, so readers skip it. (It never changes once drawn: a turning table draws many frames.) */
export class Dish extends Component<{ id: DishId; class?: string }> {
  shouldComponentUpdate(next: { id: DishId; class?: string }) {
    return next.id !== this.props.id || next.class !== this.props.class;
  }
  render({ id, class: c = "" }: { id: DishId; class?: string }) {
    return (
      <svg class={`dish ${c}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        {(D[id] ?? D.other)()}
      </svg>
    );
  }
}

export const DISH_IDS = Object.keys(D) as DishId[];
