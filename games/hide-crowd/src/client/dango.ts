// 团子: a player's face in this game. changle.ca's mascot is a little dice dumpling (骰子团子); here every
// player is one, in a flavour of their own (fifteen: a whole table), hiding inside a person of the
// crowd. The same drawing everywhere: the lobby, the scores and the results (ui/Dango.tsx, as SVG), and over
// the crowd in the 3D view and on the shared picture (paintDango, on a canvas). One square, 58 by 58.

/** how many flavours there are: a full room (the engine's MAX_PLAYERS; tests/room.test.ts checks) */
export const FLAVOURS = 15;
/** the first eight show a die's one on their foreheads, the others its two: a colour never has to tell two of them apart by itself */
export const pipsOf = (seat: number): 1 | 2 => (seat % FLAVOURS < 8 ? 1 : 2);

/** calm; happy (scored, won); shock (spotted); dizzy (knocked down); fierce (a punch); sly (a trickster); asleep (away) */
export const MOODS = ["calm", "happy", "shock", "dizzy", "fierce", "sly", "asleep"] as const;
export type DangoMood = (typeof MOODS)[number];

/** what a shape is: the body in the flavour's colour, its features in the night's, a cheek, the light on it, a crown; a hat's cloth (white, blue, red), its gold and the lantern's ribs */
export type DangoInk = "body" | "ink" | "line" | "cheek" | "shine" | "crown" | "paper" | "blue" | "red" | "gold" | "rib";
export interface DangoShape {
  d: string;
  ink: DangoInk;
}

const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;

/** the mascot's body: a die with its corners rounded off */
export const DANGO_BODY = "M21 9h16a15 15 0 0 1 15 15v13a15 15 0 0 1-15 15H21a15 15 0 0 1-15-15V24a15 15 0 0 1 15-15z";
const PIPS: Record<1 | 2, DangoShape> = { 1: { d: dot(29, 17.5, 3), ink: "ink" }, 2: { d: dot(23, 17.5, 2.8) + dot(35, 17.5, 2.8), ink: "ink" } };
const SHINE: DangoShape = { d: "M12.5 22.5q1.6-7 8.5-8.4", ink: "shine" };
const CHEEKS: readonly DangoShape[] = [
  { d: oval(14.5, 38, 4, 2.6), ink: "cheek" },
  { d: oval(43.5, 38, 4, 2.6), ink: "cheek" }
];
const CROWN: DangoShape = { d: "M17 9.5l1.4-10 6.2 5 4.4-7 4.4 7 6.2-5 1.4 10z", ink: "crown" };

/**
 * 闯关's hats, one for each chapter got through (client/levels.ts), numbered from 1 (0: none): the seawall's
 * skipper's cap, the station's conductor's, the stage's scholar's hat with its two wings, the night market's
 * lantern.
 */
export type Hat = 0 | 1 | 2 | 3 | 4;
export const HATS: readonly Exclude<Hat, 0>[] = [1, 2, 3, 4];
/** a hat's number, from anywhere (another phone, this one's storage): one there is, or none */
export const asHat = (value: unknown): Hat => (value === 1 || value === 2 || value === 3 || value === 4 ? value : 0);

/** who has which on, by their colour: the room's views say (ui/Room.tsx), and it's read wherever a 团子 is drawn */
let worn = new Map<number, Hat>();
export const hatOf = (seat: number): Hat => worn.get(seat) ?? 0;
export function noteHats(players: readonly { seat: number; hat?: number }[]): void {
  worn = new Map(players.flatMap((player) => (player.hat ? [[player.seat, asHat(player.hat)] as const] : [])));
}

const HAT: Record<Exclude<Hat, 0>, readonly DangoShape[]> = {
  1: [
    { d: "M11 7.5q-3.5-12 8-13.5q10-2 20 0q11.5 1.5 8 13.5q-18-5.5-36 0z", ink: "paper" },
    { d: "M12.5 13.5q16.5-5.5 33 0l.9-6q-17.4-5.5-34.8 0z", ink: "blue" },
    { d: "M13 13.8q16-5.6 32 0q-3.2 4.7-16 4.7t-16-4.7z", ink: "ink" },
    { d: dot(29, 5, 3.4), ink: "gold" }
  ],
  2: [
    { d: "M12 4.5q-1.5-9.5 6-10.5h22q7.5 1 6 10.5z", ink: "blue" },
    { d: "M12.5 12.5l-.7-8.5h34.4l-.7 8.5z", ink: "red" },
    { d: "M12.5 12h33q-1.5 6.5-16.5 6.5t-16.5-6.5z", ink: "ink" },
    { d: "M25 1.5h8v7.5l-4 2.5-4-2.5z", ink: "gold" }
  ],
  3: [
    { d: oval(6.5, 5.5, 8, 3.4) + oval(51.5, 5.5, 8, 3.4), ink: "red" },
    { d: "M13.5 12.5q-1.5-9 3.5-10.5q1.5-10.5 12-10.5t12 10.5q5 1.5 3.5 10.5q-15.5-4.5-31 0z", ink: "red" },
    { d: "M13.2 14.2q15.8-4.7 31.6 0l.2-5.2q-16-4.7-32 0z", ink: "gold" },
    { d: dot(29, 0, 3), ink: "gold" }
  ],
  4: [
    { d: oval(29, 1.5, 16, 10.5), ink: "red" },
    { d: "M29-8.5v20M20.5-7q-5.5 8.5 0 17M37.5-7q5.5 8.5 0 17", ink: "rib" },
    { d: "M23.5-12h11v4h-11zM20 9.5h18v4.5h-18z", ink: "gold" }
  ]
};

const FACE: Record<DangoMood, readonly DangoShape[]> = {
  calm: [
    { d: dot(20.5, 30.5, 3.5) + dot(37.5, 30.5, 3.5), ink: "ink" },
    { d: "M24.5 38.5q4.5 4 9 0", ink: "line" }
  ],
  happy: [
    { d: "M16.5 32q4-6 8 0M33.5 32q4-6 8 0", ink: "line" },
    { d: "M22.5 37h13q-.8 8-6.5 8t-6.5-8z", ink: "ink" }
  ],
  shock: [
    { d: dot(20.5, 30, 4.4) + dot(37.5, 30, 4.4), ink: "ink" },
    { d: oval(29, 42, 3.4, 4), ink: "ink" }
  ],
  dizzy: [
    { d: "M17 27l7 7M24 27l-7 7M34 27l7 7M41 27l-7 7", ink: "line" },
    { d: "M22 42q3.5-4 7 0t7 0", ink: "line" }
  ],
  fierce: [
    { d: dot(20.5, 32, 3.5) + dot(37.5, 32, 3.5), ink: "ink" },
    { d: "M15 25.5l9 3.4M43 25.5l-9 3.4M24 42q5-4 10 0", ink: "line" }
  ],
  sly: [
    { d: "M16 29h9M33 29h9", ink: "line" },
    { d: "M17.5 29.5a3.2 3.2 0 0 0 6.4 0zM34.5 29.5a3.2 3.2 0 0 0 6.4 0z", ink: "ink" },
    { d: "M23.5 39.5q6 4 12-2", ink: "line" }
  ],
  asleep: [
    { d: "M16.5 30.5q4 4 8 0M33.5 30.5q4 4 8 0", ink: "line" },
    { d: "M26 40h6", ink: "line" }
  ]
};

/** The shapes that make a 团子, back to front (a crown goes on in place of its hat, and either hides its pips). */
export function dangoShapes(mood: DangoMood, crown = false, hat: Hat = 0, pips: 1 | 2 = 1): DangoShape[] {
  const on = crown ? 0 : hat;
  return [...(crown ? [CROWN] : []), { d: DANGO_BODY, ink: "body" }, SHINE, ...(crown || on ? [] : [PIPS[pips]]), ...CHEEKS, ...FACE[mood], ...(on ? HAT[on] : [])];
}

/** how thick its lines are, and the lantern's ribs, on its 58-wide square */
export const DANGO_LINE = 3.4;
export const DANGO_RIB = 1.8;
/** the parts a rim goes round */
const OUTLINED: ReadonlySet<DangoInk> = new Set(["body", "crown", "paper", "blue", "red", "gold"]);

export interface DangoPaint {
  body: string;
  pips: 1 | 2;
  ink: string;
  cheek: string;
  shine: string;
  crown: string;
  paper: string;
  blue: string;
  red: string;
  gold: string;
  /** a rim round it all, to stand out over anything (none: no rim) */
  rim?: string;
}

/** The same 团子 on a canvas, `size` across, its middle at (x, y). */
export function paintDango(context: CanvasRenderingContext2D, x: number, y: number, size: number, mood: DangoMood, paint: DangoPaint, crown = false, hat: Hat = 0): void {
  const scale = size / 58;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.translate(-29, -30.5);
  context.lineCap = "round";
  context.lineJoin = "round";
  const shapes = dangoShapes(mood, crown, hat, paint.pips);
  if (paint.rim) {
    context.strokeStyle = paint.rim;
    context.lineWidth = 7;
    for (const shape of shapes) if (OUTLINED.has(shape.ink)) context.stroke(new Path2D(shape.d));
  }
  for (const shape of shapes) {
    const path = new Path2D(shape.d);
    if (shape.ink === "line" || shape.ink === "shine" || shape.ink === "rib") {
      context.strokeStyle = shape.ink === "line" ? paint.ink : shape.ink === "rib" ? paint.gold : paint.shine;
      context.lineWidth = shape.ink === "rib" ? DANGO_RIB : DANGO_LINE;
      context.stroke(path);
    } else {
      context.fillStyle = paint[shape.ink];
      context.fill(path);
    }
  }
  context.restore();
}

/** The colours for a flavour, read from the page (styles.css, --seat-0 to --seat-14), and its pips. */
export function dangoPaint(seat: number, rim?: string): DangoPaint {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    body: read(`--seat-${seat % FLAVOURS}`, "#ffb82e"),
    pips: pipsOf(seat),
    ink: read("--night", "#0e0c22"),
    cheek: read("--dango-cheek", "rgba(255, 77, 109, 0.5)"),
    shine: read("--dango-shine", "rgba(255, 255, 255, 0.55)"),
    crown: read("--gel-lemon", "#f5df3b"),
    paper: read("--moon", "#f5f4fd"),
    blue: read("--gel-blue", "#5b9bff"),
    red: read("--stop", "#ff4d6d"),
    gold: read("--gel-honey", "#ffcf6b"),
    ...(rim ? { rim } : {})
  };
}
