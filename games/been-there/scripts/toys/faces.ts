// The travelers' faces, painted as a vinyl toy's are: a drawing for each face it can make, laid side by
// side on one sheet (src/client/world3d/toy.ts FACES), on the colour of its skin. Run in a browser by
// faces.cjs, which puts the sheet into the toy's file. The strokes are the site's own toys'
// (site/src/account/toy/face.ts).
import { FACES, SHEET, type FaceId } from "../../src/client/world3d/toy";

type Eye = "oval" | "big" | "lash" | "cat" | "dot" | "smile" | "sharp" | "sleepy" | "side" | "star" | "wide" | "wink" | "closed" | "heart" | "spiral" | "squeeze" | "dash";
type Mouth = "smile" | "grin" | "cat" | "fang" | "teeth" | "tongue" | "smirk" | "flat" | "o" | "pout" | "lips" | "wavy" | "open" | "sad" | "wail" | "grit" | "tiny";
type Brow = "soft" | "thick" | "angry" | "worried" | "thin" | "none";
type Cheek = "blush" | "spot" | "lines" | "freckles" | "maple" | "hearts" | "whiskers" | "none";
export interface Own { eye: Eye; iris: number; brow: Brow; mouth: Mouth; cheek: Cheek }
type FaceState = { lookX: number; lookY: number; blink: number };
const IRIS = ["#6b3f6e", "#7a4a26", "#2f6fd0", "#2c9a6b", "#8d8fa6", "#c9862b", "#d23f6e", "#7b4be0"];
const EYE_X = 0.212;
const EYE_Y = 1.325;
const INK = "#24152e";

type Look = { eye?: Eye; mouth?: Mouth; brow?: Brow; blush?: number; tears?: boolean; open?: number; x?: number; y?: number };
/** What each face changes; the rest stays the toy's own. */
const LOOKS: Record<FaceId, Look> = {
  own: {},
  shut: { eye: "closed" },
  happy: { eye: "smile", mouth: "grin", blush: 0.9 },
  shock: { eye: "wide", mouth: "o", open: 1, brow: "worried" },
  sad: { brow: "worried", mouth: "sad", y: -0.6 },
  curious: { mouth: "tiny", brow: "soft", x: 0.9, y: 0.9 },
  smug: { eye: "sleepy", mouth: "smirk", brow: "angry" },
  left: { x: 1 },
  right: { x: -1 },
  open: { mouth: "open", open: 0.5 },
  cry: { eye: "squeeze", mouth: "wail", brow: "worried", open: 0.8, tears: true, blush: 0.5 },
  love: { eye: "star", mouth: "grin", blush: 0.8 },
};

/** The whole sheet, `size` px a face. */
export function drawSheet(own: Own, paint: { skin: string; hair: string }, size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size * SHEET.cols;
  c.height = size * SHEET.rows;
  const g = c.getContext("2d")!;
  g.fillStyle = paint.skin;
  g.fillRect(0, 0, c.width, c.height);
  FACES.forEach((f, i) => {
    g.save();
    g.beginPath();
    g.rect((i % SHEET.cols) * size, Math.floor(i / SHEET.cols) * size, size, size);
    g.clip();
    const U = size / SHEET.w;
    // from here on: x to the viewer's right, y up, in the toy's own lengths
    g.setTransform(U, 0, 0, -U, ((i % SHEET.cols) + 0.5) * size, (Math.floor(i / SHEET.cols) + 0.5) * size + SHEET.y * U);
    drawFace(g, own, paint, LOOKS[f], f);
    g.restore();
  });
  return c;
}

function drawFace(g: CanvasRenderingContext2D, own: Own, paint: { skin: string; hair: string }, look: Look, f: FaceId) {
  g.lineCap = "round";
  g.lineJoin = "round";
  let eye = look.eye ?? own.eye;
  // (someone half asleep all day is smug with a side glance; dots stay dots)
  if (f === "smug" && own.eye === "sleepy") eye = "side";
  const s: FaceState = { lookX: look.x ?? 0, lookY: look.y ?? 0, blink: 0 };
  cheeks(g, own.cheek, look.blush ?? 0);
  for (const side of [-1, 1] as const) {
    g.save();
    g.translate(side * EYE_X, EYE_Y);
    // (bigger than the site's own toys': on the board a head is as small as a thumbnail)
    g.scale(1.2, 1.2);
    // (dark eyes on dark skin: a little white round them)
    if (dark(paint.skin) && !["closed", "smile", "dash", "squeeze", "wide", "side", "sleepy"].includes(eye)) oval(g, 0, eye === "dot" ? 0 : 0.002, eye === "dot" ? 0.052 : 0.082, eye === "dot" ? 0.057 : 0.114, "#fff4ea");
    drawEye(g, eye === "wink" ? (side === -1 ? "oval" : "smile") : eye, side, s, IRIS[own.iris], paint.skin);
    g.restore();
    drawBrow(g, look.brow ?? own.brow, side, browInk(paint.hair, paint.skin), eye === "squeeze" ? -0.02 : f === "shock" ? 0.035 : f === "curious" && side > 0 ? 0.03 : 0, own.brow === "thick");
  }
  if (look.tears) tears(g);
  g.save();
  g.translate(0, 1.186);
  g.scale(1.3, 1.3);
  drawMouth(g, look.mouth ?? own.mouth, look.open ?? 0);
  g.restore();
}

const dark = (skin: string) => [1, 3, 5].reduce((a, i) => a + parseInt(skin.slice(i, i + 2), 16), 0) < 400;

/** Brows a shade darker than the hair, so they show on every skin. */
function browInk(hair: string, skin: string) {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, q, b] = rgb(hair);
  const deep = dark(skin);
  const k = (v: number, d: number) => Math.round(v * (deep ? 0.4 : 0.62) + (deep ? 0 : d));
  return `rgb(${k(r, 14)},${k(q, 8)},${k(b, 16)})`;
}

const line = (g: CanvasRenderingContext2D, w: number, col: string, f: () => void) => {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  f();
  g.stroke();
};
const oval = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: string | CanvasGradient, turn = 0) => {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  g.fill();
};

function drawEye(g: CanvasRenderingContext2D, eye: Eye, side: -1 | 1, s: FaceState, iris: string, skin: string) {
  const shut = (w = 0.066, bend = -0.03) => line(g, 0.0195, INK, () => (g.moveTo(-w, 0), g.quadraticCurveTo(0, bend * 2, w, 0)));
  if (eye === "closed") return shut();
  if (eye === "smile") return line(g, 0.0225, INK, () => (g.moveTo(-0.07, -0.026), g.quadraticCurveTo(0, 0.086, 0.07, -0.026)));
  if (eye === "dash") return line(g, 0.021, INK, () => (g.moveTo(-0.06, 0), g.lineTo(0.06, 0)));
  if (eye === "squeeze")
    // > <
    return line(g, 0.0225, INK, () => (g.moveTo(-side * -0.055, 0.05), g.lineTo(side * -0.05, 0), g.lineTo(-side * -0.055, -0.05)));
  if (eye === "heart") return heart(g, 0, -0.004, 0.105, "#ff3d6e", true);
  if (eye === "spiral")
    return line(g, 0.0145, INK, () => {
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 5.2 * side + s.lookX * 3;
        const r = 0.006 + (i / 64) * 0.078;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    });
  // a blink: the eye flattens, then is a line
  if (s.blink > 0.82) return shut(0.062, -0.012);
  const open = 1 - s.blink * 0.92;
  const lx = s.lookX * 0.016;
  const ly = s.lookY * 0.016;
  if (eye === "dot") {
    g.scale(1, open);
    oval(g, lx, ly, 0.037, 0.042, INK);
    return oval(g, lx - 0.011, ly + 0.014, 0.0095, 0.011, "#fff");
  }
  if (eye === "wide") {
    g.scale(1, open);
    oval(g, 0, 0, 0.099, 0.099, INK);
    oval(g, 0, 0, 0.085, 0.085, "#fff");
    oval(g, lx * 2.2, ly * 2.2, 0.031, 0.033, INK);
    return oval(g, lx * 2.2 - 0.009, ly * 2.2 + 0.011, 0.009, 0.009, "#fff");
  }
  if (eye === "side") {
    // half a white, the pupil in the corner
    g.scale(1, open);
    g.save();
    g.beginPath();
    g.moveTo(-0.088, 0.022);
    g.lineTo(0.088, 0.022);
    g.bezierCurveTo(0.09, -0.085, -0.09, -0.085, -0.088, 0.022);
    g.closePath();
    g.fillStyle = "#fff";
    g.fill();
    g.clip();
    oval(g, 0.047 + lx, -0.012, 0.037, 0.044, INK);
    oval(g, 0.037 + lx, 0.002, 0.0105, 0.011, "#fff");
    g.restore();
    line(g, 0.022, INK, () => (g.moveTo(-0.096, 0.024), g.lineTo(0.096, 0.024)));
    return line(g, 0.0085, INK, () => (g.moveTo(-0.088, 0.02), g.bezierCurveTo(-0.09, -0.085, 0.09, -0.085, 0.088, 0.02)));
  }
  // the rest are lacquered ovals: ink at the top, their colour coming up from below, two lights in them
  const big = eye === "big" || eye === "star";
  const rx = eye === "sharp" ? 0.07 : eye === "cat" ? 0.073 : big ? 0.084 : 0.067;
  const ry = eye === "sharp" ? 0.07 : eye === "cat" ? 0.075 : big ? 0.11 : 0.098;
  g.scale(1, open);
  const shape = () => {
    g.beginPath();
    if (eye === "cat") {
      // an almond that lifts at the outer corner
      g.moveTo(-side * 0.082, -0.03);
      g.bezierCurveTo(-side * 0.055, 0.07, side * 0.045, 0.098, side * 0.098, 0.062);
      g.bezierCurveTo(side * 0.086, -0.03, side * 0.04, -0.08, -side * 0.012, -0.078);
      g.bezierCurveTo(-side * 0.05, -0.074, -side * 0.074, -0.054, -side * 0.082, -0.03);
    } else if (eye === "sharp") {
      g.moveTo(-side * 0.082, 0.012);
      g.lineTo(side * 0.094, 0.066);
      g.bezierCurveTo(side * 0.09, -0.02, side * 0.05, -0.07, 0, -0.07);
      g.bezierCurveTo(-side * 0.045, -0.07, -side * 0.072, -0.04, -side * 0.082, 0.012);
    } else g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.closePath();
  };
  const lac = g.createLinearGradient(0, ry, 0, -ry);
  lac.addColorStop(0, "#170d1e");
  lac.addColorStop(big ? 0.42 : 0.55, "#2a1836");
  lac.addColorStop(1, iris);
  g.save();
  shape();
  g.fillStyle = lac;
  g.fill();
  g.clip();
  if (big) {
    const glow = g.createRadialGradient(0, -ry * 0.75, 0.004, 0, -ry * 0.7, ry * 0.95);
    glow.addColorStop(0, iris);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = glow;
    g.fillRect(-0.12, -0.13, 0.24, 0.26);
  }
  if (eye === "star") {
    star(g, -0.014 + lx, 0.024 + ly, 0.047, "#ffe27a");
    star(g, 0.032 + lx, -0.05 + ly, 0.021, "#fff");
  } else {
    const k = eye === "sharp" || eye === "cat" ? 0.74 : big ? 1.22 : 1;
    oval(g, -0.018 * k + lx, (eye === "sharp" ? 0.012 : eye === "cat" ? 0.024 : 0.04) * (big ? 1.05 : 1) + ly, 0.026 * k, 0.033 * k, "#fff");
    g.globalAlpha = 0.92;
    oval(g, 0.025 * k + lx, -0.042 * k + ly, 0.0125 * k, 0.0125 * k, "#fff");
    g.globalAlpha = 1;
  }
  g.restore();
  if (eye === "sleepy") {
    // a lid half down over it
    g.fillStyle = skin;
    g.fillRect(-0.12, 0.014, 0.24, 0.1);
    line(g, 0.02, INK, () => (g.moveTo(-0.082, 0.01), g.quadraticCurveTo(0, 0.024, 0.082, 0.01)));
    line(g, 0.008, "rgba(36,21,46,.42)", () => (g.moveTo(-0.062, 0.05), g.quadraticCurveTo(0, 0.066, 0.062, 0.05)));
  }
  if (eye === "lash" || eye === "big") {
    line(g, eye === "big" ? 0.02 : 0.017, INK, () => (g.moveTo(-side * rx * 0.98, ry * 0.46), g.quadraticCurveTo(0, ry * 1.42, side * rx * 1.12, ry * 0.5)));
    if (eye === "lash")
      for (const [a, b, c, d] of [[0.052, 0.078, 0.092, 0.118], [0.067, 0.05, 0.116, 0.078], [0.07, 0.02, 0.121, 0.032]]) line(g, 0.0135, INK, () => (g.moveTo(side * a, b), g.lineTo(side * c, d)));
  }
  if (eye === "cat") line(g, 0.018, INK, () => (g.moveTo(-side * 0.083, -0.022), g.bezierCurveTo(-side * 0.055, 0.078, side * 0.05, 0.106, side * 0.134, 0.096)));
  if (eye === "sharp") line(g, 0.021, INK, () => (g.moveTo(-side * 0.09, 0.012), g.lineTo(side * 0.112, 0.074)));
}

function drawBrow(g: CanvasRenderingContext2D, brow: Brow, side: -1 | 1, col: string, dy: number, thick: boolean) {
  if (brow === "none") return;
  g.save();
  g.translate(side * EYE_X, 1.488 + dy);
  g.scale(1.12, 1.12);
  const w = brow === "thick" || thick ? 0.034 : brow === "thin" ? 0.0115 : 0.0215;
  line(g, w, col, () => {
    if (brow === "angry") (g.moveTo(-side * 0.062, -0.012), g.quadraticCurveTo(0, 0.022, side * 0.074, 0.044));
    else if (brow === "worried") (g.moveTo(-side * 0.064, 0.04), g.quadraticCurveTo(-side * 0.01, 0.032, side * 0.066, -0.004));
    else if (brow === "thick") (g.moveTo(-side * 0.058, 0.008), g.quadraticCurveTo(side * 0.01, 0.034, side * 0.066, 0.01));
    else (g.moveTo(-0.06, 0.002), g.quadraticCurveTo(0, 0.034, 0.06, 0.002));
  });
  g.restore();
}

function drawMouth(g: CanvasRenderingContext2D, mouth: Mouth, open: number) {
  const w = 0.0172;
  const smile = (r = 0.056, d = 0.036) => line(g, w, INK, () => (g.moveTo(-r, 0.012), g.bezierCurveTo(-r * 0.62, 0.012 - d * 1.34, r * 0.62, 0.012 - d * 1.34, r, 0.012)));
  // a mouth with an inside: a D on its back, tongue at the bottom
  const inside = (r: number, h: number, top: "tongue" | "teeth" | "fang") => {
    g.save();
    g.beginPath();
    g.moveTo(-r, 0.018);
    g.quadraticCurveTo(0, 0.004, r, 0.018);
    g.bezierCurveTo(r * 1.02, -h * 0.82, r * 0.5, -h, 0, -h);
    g.bezierCurveTo(-r * 0.5, -h, -r * 1.02, -h * 0.82, -r, 0.018);
    g.closePath();
    g.fillStyle = top === "teeth" ? "#fff" : "#6d1833";
    g.fill();
    g.save();
    g.clip();
    if (top !== "teeth") oval(g, 0, -h * 1.02, r * 0.66, h * 0.52, "#ff7690");
    if (top === "fang") {
      g.fillStyle = "#fff";
      g.beginPath();
      g.moveTo(r * 0.22, 0.03);
      g.lineTo(r * 0.72, 0.03);
      g.lineTo(r * 0.47, -h * 0.42);
      g.closePath();
      g.fill();
    }
    if (top === "teeth") line(g, 0.0085, INK, () => (g.moveTo(-r, -h * 0.42), g.quadraticCurveTo(0, -h * 0.56, r, -h * 0.42)));
    g.restore();
    g.lineWidth = w * 0.86;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
  };
  if (open > 0.04 && mouth !== "wail" && mouth !== "o" && mouth !== "open") return inside(0.05 + 0.026 * open, 0.03 + 0.075 * open, mouth === "teeth" ? "teeth" : mouth === "fang" ? "fang" : "tongue");
  switch (mouth) {
    case "smile":
      return smile();
    case "grin":
      return inside(0.079, 0.086, "tongue");
    case "open":
      return inside(0.07 + 0.012 * open, 0.05 + 0.055 * open, "tongue");
    case "fang":
      return inside(0.07, 0.066, "fang");
    case "teeth":
      return inside(0.08, 0.062, "teeth");
    case "cat":
      return line(g, w * 0.94, INK, () => {
        g.moveTo(-0.062, 0.014);
        g.bezierCurveTo(-0.054, -0.04, -0.006, -0.036, 0, 0.012);
        g.bezierCurveTo(0.006, -0.036, 0.054, -0.04, 0.062, 0.014);
      });
    case "flat":
      return line(g, w, INK, () => (g.moveTo(-0.046, -0.006), g.lineTo(0.046, -0.006)));
    case "tiny":
      return line(g, w, INK, () => (g.moveTo(-0.018, -0.006), g.lineTo(0.018, -0.006)));
    case "o":
      oval(g, 0, -0.012, 0.03 + 0.012 * open, 0.036 + 0.02 * open, INK);
      return oval(g, 0, -0.02, 0.018 + 0.01 * open, 0.018 + 0.012 * open, "#8c2442");
    case "tongue":
      g.beginPath();
      g.moveTo(-0.004, -0.03);
      g.lineTo(0.05, -0.014);
      g.bezierCurveTo(0.066, -0.066, 0.05, -0.088, 0.028, -0.088);
      g.bezierCurveTo(0.004, -0.088, -0.006, -0.066, -0.004, -0.03);
      g.closePath();
      g.fillStyle = "#ff6f8c";
      g.fill();
      line(g, 0.0075, "#d9436a", () => (g.moveTo(0.026, -0.034), g.lineTo(0.0275, -0.062)));
      return smile(0.066, 0.034);
    case "smirk":
      line(g, w, INK, () => (g.moveTo(-0.05, -0.012), g.bezierCurveTo(-0.01, -0.03, 0.036, -0.022, 0.066, 0.024)));
      return line(g, 0.011, INK, () => (g.moveTo(0.06, 0.036), g.quadraticCurveTo(0.08, 0.026, 0.08, 0.008)));
    case "pout":
      return line(g, w * 0.94, INK, () => {
        g.moveTo(-0.016, 0.026);
        g.bezierCurveTo(0.03, 0.03, 0.03, -0.004, -0.004, -0.005);
        g.bezierCurveTo(0.034, -0.008, 0.03, -0.044, -0.016, -0.038);
      });
    case "lips":
      g.beginPath();
      g.moveTo(-0.062, 0);
      g.bezierCurveTo(-0.04, 0.03, -0.014, 0.036, 0, 0.018);
      g.bezierCurveTo(0.014, 0.036, 0.04, 0.03, 0.062, 0);
      g.bezierCurveTo(0.036, -0.048, -0.036, -0.048, -0.062, 0);
      g.closePath();
      g.fillStyle = "#e0325f";
      g.fill();
      line(g, 0.0075, "#8f1738", () => (g.moveTo(-0.05, 0), g.quadraticCurveTo(0, -0.012, 0.05, 0)));
      return oval(g, -0.02, -0.02, 0.012, 0.005, "rgba(255,255,255,.62)", 0.2);
    case "wavy":
      return line(g, w, INK, () => {
        for (let i = 0; i <= 24; i++) g.lineTo(-0.066 + (0.132 * i) / 24, Math.sin((i / 24) * Math.PI * 4) * 0.0135 - 0.006);
      });
    case "sad":
      return line(g, w, INK, () => (g.moveTo(-0.046, -0.03), g.quadraticCurveTo(0, 0.036, 0.046, -0.03)));
    case "grit":
      return inside(0.066, 0.046, "teeth");
    case "wail": {
      const h = 0.05 + 0.05 * open;
      g.beginPath();
      g.moveTo(-0.07, -h * 0.72);
      g.bezierCurveTo(-0.07, 0.036, 0.07, 0.036, 0.07, -h * 0.72);
      g.quadraticCurveTo(0, -h * 0.5, -0.07, -h * 0.72);
      g.closePath();
      g.fillStyle = "#6d1833";
      g.fill();
      g.lineWidth = w * 0.86;
      g.strokeStyle = INK;
      return g.stroke();
    }
  }
}

function cheeks(g: CanvasRenderingContext2D, kind: Cheek, more: number) {
  const soft = (a: number) => {
    for (const s of [-1, 1]) {
      const b = g.createRadialGradient(s * 0.365, 1.19, 0, s * 0.365, 1.19, 0.108);
      b.addColorStop(0, `rgba(255,86,122,${a})`);
      b.addColorStop(0.45, `rgba(255,98,130,${a * 0.66})`);
      b.addColorStop(1, "rgba(255,120,150,0)");
      g.save();
      g.translate(0, 1.19);
      g.scale(1, 0.72);
      g.translate(0, -1.19);
      g.fillStyle = b;
      g.fillRect(s * 0.365 - 0.12, 1.07, 0.24, 0.24);
      g.restore();
    }
  };
  if (more > 0.02) soft(0.62 * more);
  for (const s of [-1, 1] as const)
    switch (kind) {
      case "spot":
        oval(g, s * 0.365, 1.19, 0.062, 0.055, "rgba(255,92,120,.72)");
        break;
      case "lines":
        for (const d of [-0.034, 0, 0.034]) line(g, 0.0125, "rgba(255,72,108,.85)", () => (g.moveTo(s * 0.362 + d - 0.012, 1.166), g.lineTo(s * 0.362 + d + 0.012, 1.214)));
        break;
      case "freckles":
        for (const [x, y] of [[0.3, 1.215], [0.345, 1.235], [0.39, 1.212], [0.322, 1.18], [0.368, 1.186]]) oval(g, s * x, y, 0.0105, 0.0095, "rgba(120,58,30,.6)");
        break;
      case "hearts":
        heart(g, s * 0.362, 1.19, 0.052, "#ff4d7e", false);
        break;
      case "whiskers":
        for (const [a, b] of [[1.225, 1.246], [1.19, 1.19], [1.155, 1.134]]) line(g, 0.0115, "rgba(36,21,46,.82)", () => (g.moveTo(s * 0.3, a), g.lineTo(s * 0.43, b)));
        break;
    }
  if (kind === "blush") soft(0.6);
  if (kind === "maple") maple(g, 0.36, 1.19, 0.078);
}

function tears(g: CanvasRenderingContext2D) {
  for (const s of [-1, 1]) {
    const t = g.createLinearGradient(0, EYE_Y - 0.02, 0, 0.98);
    t.addColorStop(0, "rgba(126,205,255,.95)");
    t.addColorStop(1, "rgba(126,205,255,.5)");
    g.fillStyle = t;
    g.beginPath();
    g.moveTo(s * EYE_X - 0.034, EYE_Y - 0.025);
    g.lineTo(s * EYE_X + 0.034, EYE_Y - 0.025);
    g.bezierCurveTo(s * (EYE_X + 0.034) + 0.012, 1.12, s * (EYE_X + 0.05) + 0.03, 1.02, s * (EYE_X + 0.05) + 0.02, 0.97);
    g.lineTo(s * (EYE_X + 0.05) - 0.035, 0.97);
    g.bezierCurveTo(s * (EYE_X + 0.03) - 0.035, 1.05, s * EYE_X - 0.036, 1.14, s * EYE_X - 0.034, EYE_Y - 0.025);
    g.fill();
    oval(g, s * EYE_X - 0.012, EYE_Y - 0.09, 0.007, 0.034, "rgba(255,255,255,.75)");
  }
}

function heart(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, shine: boolean) {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.beginPath();
  g.moveTo(0, -0.86);
  g.bezierCurveTo(-0.5, -0.4, -1, 0, -1, 0.42);
  g.bezierCurveTo(-1, 0.92, -0.28, 1.02, 0, 0.46);
  g.bezierCurveTo(0.28, 1.02, 1, 0.92, 1, 0.42);
  g.bezierCurveTo(1, 0, 0.5, -0.4, 0, -0.86);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  if (shine) oval(g, -0.5, 0.44, 0.2, 0.17, "rgba(255,255,255,.85)", 0.5);
  g.restore();
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.5 : r;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
  g.fill();
}

/** a red maple leaf, half of it mirrored */
function maple(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const half = [[0, 1], [0.17, 0.66], [0.42, 0.78], [0.32, 0.26], [0.58, 0.5], [0.64, 0.36], [0.96, 0.4], [0.84, 0.12], [0.96, 0.02], [0.46, -0.38], [0.52, -0.54], [0.06, -0.46], [0.07, -0.98]];
  g.save();
  g.translate(x, y);
  g.rotate(-0.12);
  g.scale(r, r);
  g.beginPath();
  for (const [a, b] of half) g.lineTo(a, b);
  for (const [a, b] of [...half].reverse()) g.lineTo(-a, b);
  g.closePath();
  g.fillStyle = "#e0263c";
  g.fill();
  g.restore();
}
