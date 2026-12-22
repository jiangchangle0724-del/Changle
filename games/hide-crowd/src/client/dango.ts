// 团子: a player's face in this game. changle.ca's mascot is a little dice dumpling (骰子团子); here every
// player is one, in a flavour of their own (eight: a room's eight players), hiding inside a person of the
// crowd. The same drawing everywhere: the lobby, the scores and the results (ui/Dango.tsx, as SVG), and over
// the crowd in the 3D view and on the shared picture (paintDango, on a canvas). One square, 58 by 58.

/** how many flavours there are: a full room (the engine's MAX_PLAYERS; tests/room.test.ts checks) */
export const FLAVOURS = 8;

/** calm; happy (scored, won); shock (spotted); dizzy (knocked down); fierce (a punch); sly (a trickster); asleep (away) */
export const MOODS = ["calm", "happy", "shock", "dizzy", "fierce", "sly", "asleep"] as const;
export type DangoMood = (typeof MOODS)[number];

/** what a shape is: the body in the flavour's colour, its features in the night's, a cheek, the light on it, a crown */
export type DangoInk = "body" | "ink" | "line" | "cheek" | "shine" | "crown";
export interface DangoShape {
  d: string;
  ink: DangoInk;
}

const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;

/** the mascot's body: a die with its corners rounded off */
export const DANGO_BODY = "M21 9h16a15 15 0 0 1 15 15v13a15 15 0 0 1-15 15H21a15 15 0 0 1-15-15V24a15 15 0 0 1 15-15z";
const PIP: DangoShape = { d: dot(29, 17.5, 3), ink: "ink" };
const SHINE: DangoShape = { d: "M12.5 22.5q1.6-7 8.5-8.4", ink: "shine" };
const CHEEKS: readonly DangoShape[] = [
  { d: oval(14.5, 38, 4, 2.6), ink: "cheek" },
  { d: oval(43.5, 38, 4, 2.6), ink: "cheek" }
];
const CROWN: DangoShape = { d: "M17 9.5l1.4-10 6.2 5 4.4-7 4.4 7 6.2-5 1.4 10z", ink: "crown" };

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

/** The shapes that make a 团子, back to front. */
export function dangoShapes(mood: DangoMood, crown = false): DangoShape[] {
  return [...(crown ? [CROWN] : []), { d: DANGO_BODY, ink: "body" }, SHINE, ...(crown ? [] : [PIP]), ...CHEEKS, ...FACE[mood]];
}

/** how thick its lines are, on its 58-wide square */
export const DANGO_LINE = 3.4;

export interface DangoPaint {
  body: string;
  ink: string;
  cheek: string;
  shine: string;
  crown: string;
  /** a rim round it all, to stand out over anything (none: no rim) */
  rim?: string;
}

/** The same 团子 on a canvas, `size` across, its middle at (x, y). */
export function paintDango(context: CanvasRenderingContext2D, x: number, y: number, size: number, mood: DangoMood, paint: DangoPaint, crown = false): void {
  const scale = size / 58;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.translate(-29, -30.5);
  context.lineCap = "round";
  context.lineJoin = "round";
  const shapes = dangoShapes(mood, crown);
  if (paint.rim) {
    context.strokeStyle = paint.rim;
    context.lineWidth = 7;
    for (const shape of shapes) if (shape.ink === "body" || shape.ink === "crown") context.stroke(new Path2D(shape.d));
  }
  for (const shape of shapes) {
    const path = new Path2D(shape.d);
    if (shape.ink === "line" || shape.ink === "shine") {
      context.strokeStyle = shape.ink === "line" ? paint.ink : paint.shine;
      context.lineWidth = DANGO_LINE;
      context.stroke(path);
    } else {
      context.fillStyle = shape.ink === "body" ? paint.body : shape.ink === "cheek" ? paint.cheek : shape.ink === "crown" ? paint.crown : paint.ink;
      context.fill(path);
    }
  }
  context.restore();
}

/** The colours for a flavour, read from the page (styles.css, --seat-0 to --seat-7). */
export function dangoPaint(seat: number, rim?: string): DangoPaint {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    body: read(`--seat-${seat % FLAVOURS}`, "#ffb82e"),
    ink: read("--night", "#0e0c22"),
    cheek: read("--dango-cheek", "rgba(255, 77, 109, 0.5)"),
    shine: read("--dango-shine", "rgba(255, 255, 255, 0.55)"),
    crown: read("--gel-lemon", "#f5df3b"),
    ...(rim ? { rim } : {})
  };
}
