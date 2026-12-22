/**
 * 国王游戏 · someone at court, painted flat: for the drawn court (Flat.tsx) and for the edict's picture
 * where there is no 3D one to photograph (edictPicture.ts).
 */
import hatsPic from "./art/hats.webp";
import { CELL_H, CELL_W, FACE_BOX, paintFace, type Mood } from "./faceArt";
import { SLIP_FACE } from "./slipArt";
import type { Guest } from "./stage/stage";
import { WEARS } from "./who";

/** The hats, cut from the 3D ones: a sheet of cells seven across, in the order of WEARS (people a unit tall, their heads' tops HAT.up from a cell's foot). */
const HAT = { across: 7, down: 3, w: 1.5, h: 620 / 480, up: 320 / 480 };
/** the ones worn low go on a little higher: seen flat from the front, they'd cover the letter on the forehead */
const RAISED: Partial<Record<Guest["wear"], number>> = { beanie: 0.11, santa: 0.06, steamer: 0.025 };
let sheet: Promise<HTMLImageElement> | null = null;
export const hatSheet = () =>
  (sheet ??= new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.src = hatsPic;
  }));

/** how much picture there is over someone's feet, hat and all (nothing goes higher than the pompom of a raised Santa hat) */
export const tallOf = (who: Guest) => (who.wear === "santa" ? 1.7 : 1.64);
export function paintHat(g: CanvasRenderingContext2D, s: number, all: HTMLImageElement, who: Guest) {
  const i = WEARS.indexOf(who.wear);
  if (i < 0) return;
  const w = all.naturalWidth / HAT.across;
  const h = all.naturalHeight / HAT.down;
  const { width: W, height: H } = g.canvas;
  g.globalAlpha = who.away ? 0.55 : 1;
  g.drawImage(all, (i % HAT.across) * w, Math.floor(i / HAT.across) * h, w, h, W / 2 - (HAT.w / 2) * s, H - 0.02 * s - (0.985 + (RAISED[who.wear] ?? 0) + HAT.h - HAT.up) * s, HAT.w * s, HAT.h * s);
  g.globalAlpha = 1;
}

export function paintGuest(g: CanvasRenderingContext2D, s: number, who: Guest, mood: Mood) {
  const { width: W, height: H } = g.canvas;
  g.clearRect(0, 0, W, H);
  const X = (x: number) => W / 2 + x * s;
  const Y = (y: number) => H - 0.02 * s - y * s;
  const color = who.away ? "#6d687c" : who.color;
  // the shadow it stands on
  const sh = g.createRadialGradient(X(0), Y(0.02), 0, X(0), Y(0.02), 0.62 * s);
  sh.addColorStop(0, "rgba(5, 3, 15, 0.6)");
  sh.addColorStop(1, "rgba(5, 3, 15, 0)");
  g.save();
  g.translate(0, Y(0.02) * 0.82);
  g.scale(1, 0.18);
  g.fillStyle = sh;
  g.fillRect(0, 0, W, Y(0.02) * 2);
  g.restore();
  // feet and arms
  g.fillStyle = "#f4f1ff";
  for (const k of [-1, 1]) {
    g.beginPath();
    g.ellipse(X(0.21 * k), Y(0.065), 0.15 * s, 0.075 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = "round";
  g.lineWidth = 0.155 * s;
  g.strokeStyle = color;
  const up = mood === "happy" || mood === "wow" || mood === "dizzy";
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(X(0.47 * k), Y(0.44));
    g.lineTo(X(0.64 * k), Y(up ? 0.66 : 0.27));
    g.stroke();
  }
  // the body: a cube with soft corners, lit from above
  const body = new Path2D();
  body.roundRect(X(-0.52), Y(0.99), 1.04 * s, 0.94 * s, 0.31 * s);
  g.fillStyle = color;
  g.fill(body);
  g.save();
  g.clip(body);
  const lit = g.createLinearGradient(0, Y(1), 0, Y(0.05));
  lit.addColorStop(0, "rgba(255, 255, 255, 0.34)");
  lit.addColorStop(0.34, "rgba(255, 255, 255, 0.04)");
  lit.addColorStop(0.68, "rgba(23, 18, 45, 0)");
  lit.addColorStop(1, "rgba(23, 18, 45, 0.42)");
  g.fillStyle = lit;
  g.fillRect(X(-0.6), Y(1.02), 1.2 * s, 1.02 * s);
  // the lamps either side of the court
  for (const [k, c] of [[-1, "255, 95, 162"], [1, "74, 168, 255"]] as const) {
    const rim = g.createRadialGradient(X(0.56 * k), Y(0.5), 0, X(0.56 * k), Y(0.5), 0.26 * s);
    rim.addColorStop(0, `rgba(${c}, 0.55)`);
    rim.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = rim;
    g.fillRect(X(-0.6), Y(1.02), 1.2 * s, 1.02 * s);
  }
  g.fillStyle = "rgba(255, 255, 255, 0.5)";
  g.beginPath();
  g.ellipse(X(-0.17), Y(0.9), 0.2 * s, 0.035 * s, -0.08, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // the face, and their letter
  const f = document.createElement("canvas");
  f.width = CELL_W;
  f.height = CELL_H;
  paintFace(f.getContext("2d")!, who.away ? "sleepy" : mood);
  g.drawImage(f, X(-FACE_BOX.w / 2), Y(FACE_BOX.y0 + FACE_BOX.h), FACE_BOX.w * s, FACE_BOX.h * s);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(X(0), Y(0.8), 0.098 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#17122d";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `800 ${0.115 * s}px ${SLIP_FACE}`;
  const m = g.measureText(who.letter);
  g.fillText(who.letter, X(0), Y(0.8) + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}
