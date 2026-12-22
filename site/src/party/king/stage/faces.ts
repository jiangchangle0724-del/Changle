/**
 * 国王游戏 · the faces, printed on the front of everyone (as on a vinyl toy): one sheet with every
 * mood on it, so a change of mood is only a different corner of the sheet. Drawn to the site's
 * mascot: eyes low and far apart, cheeks under them.
 */
import type * as THREE from "three";
import { canvasTexture } from "./kit";

export const MOODS = ["idle", "blink", "happy", "wow", "dizzy", "worried", "sly", "shout", "proud", "up", "left", "right", "sad", "giggle", "grit", "sleepy"] as const;
export type Mood = (typeof MOODS)[number];

/** The part of the body the face is printed on, in the body's own size (one tall). */
export const FACE_BOX = { w: 0.86, y0: 0.25, h: 0.5 };
const CELL_W = 512;
const CELL_H = 298;
const COLS = 4;
const ROWS = 4;

export const faceUv = (m: Mood): [number, number] => {
  const i = MOODS.indexOf(m);
  return [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS];
};
export const FACE_REPEAT: [number, number] = [1 / COLS, 1 / ROWS];

const INK = "#17122d";
const BLUSH = "rgba(255, 86, 142, 0.5)";

export function faceSheet(): THREE.CanvasTexture {
  return canvasTexture(CELL_W * COLS, CELL_H * ROWS, (g) => {
    MOODS.forEach((m, i) => {
      g.save();
      g.translate((i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H);
      g.beginPath();
      g.rect(0, 0, CELL_W, CELL_H);
      g.clip();
      paint(g, m);
      g.restore();
    });
  });
}

function paint(g: CanvasRenderingContext2D, m: Mood) {
  // in the body's own units: x to the right, y up from the feet
  const X = (x: number) => (x / FACE_BOX.w + 0.5) * CELL_W;
  const Y = (y: number) => (1 - (y - FACE_BOX.y0) / FACE_BOX.h) * CELL_H;
  const S = CELL_W / FACE_BOX.w;
  g.lineCap = "round";
  g.lineJoin = "round";
  const ex = 0.187;
  const ey = 0.565;

  // cheeks first, everything else over them
  const warm = m === "happy" || m === "giggle" || m === "proud";
  for (const s of [-1, 1]) {
    g.fillStyle = BLUSH;
    g.beginPath();
    g.ellipse(X(0.312 * s), Y(0.447), 0.066 * S * (warm ? 1.12 : 1), 0.04 * S * (warm ? 1.12 : 1), 0, 0, Math.PI * 2);
    g.fill();
  }

  const eye = (s: number, dx = 0, dy = 0, r = 1) => {
    const cx = X(ex * s + dx * 0.35);
    const cy = Y(ey + dy * 0.35);
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(cx, cy, 0.058 * S * r, 0.073 * S * r, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(cx + (-0.018 + dx) * S * 1, cy - (0.028 + dy) * S * 1, 0.0205 * S * r, 0, Math.PI * 2);
    g.arc(cx + (0.02 + dx) * S * 1, cy - (-0.026 + dy) * S * 1, 0.0105 * S * r, 0, Math.PI * 2);
    g.fill();
  };
  const line = (w = 0.024) => {
    g.strokeStyle = INK;
    g.lineWidth = w * S;
  };
  /** a closed eye: an arch (up) or a bow (down) */
  const lid = (s: number, up: boolean, w = 0.064, lift = 0) => {
    line(0.0245);
    g.beginPath();
    const cy = Y(ey + lift - (up ? 0.022 : -0.004));
    g.moveTo(X(ex * s - w), cy);
    g.quadraticCurveTo(X(ex * s), cy + (up ? -0.092 : 0.062) * S, X(ex * s + w), cy);
    g.stroke();
  };
  const brow = (s: number, inner: number, outer: number) => {
    line(0.02);
    g.beginPath();
    g.moveTo(X((ex - 0.062) * s), Y(ey + 0.108 + inner));
    g.lineTo(X((ex + 0.058) * s), Y(ey + 0.108 + outer));
    g.stroke();
  };
  const smile = (w = 0.066, d = 0.05, y = 0.462) => {
    line(0.022);
    g.beginPath();
    g.moveTo(X(-w), Y(y));
    g.quadraticCurveTo(X(0), Y(y - d * 1.6), X(w), Y(y));
    g.stroke();
  };
  /** an open mouth: flat on top, round below, a tongue in it */
  const laugh = (w = 0.094, h = 0.118, y = 0.486) => {
    g.fillStyle = "#3b0f24";
    g.beginPath();
    g.moveTo(X(-w), Y(y));
    g.quadraticCurveTo(X(0), Y(y - 0.012), X(w), Y(y));
    g.bezierCurveTo(X(w * 1.02), Y(y - h * 0.92), X(-w * 1.02 + 0), Y(y - h * 0.92), X(-w), Y(y));
    g.closePath();
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "#ff6f91";
    g.beginPath();
    g.ellipse(X(0), Y(y - h * 0.86), w * 0.66 * S, h * 0.4 * S, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  const round = (rx: number, ry = rx, y = 0.44) => {
    g.fillStyle = "#3b0f24";
    g.beginPath();
    g.ellipse(X(0), Y(y), rx * S, ry * S, 0, 0, Math.PI * 2);
    g.fill();
  };
  const wavy = (y = 0.452, w = 0.082) => {
    line(0.021);
    g.beginPath();
    g.moveTo(X(-w), Y(y - 0.006));
    g.quadraticCurveTo(X(-w * 0.55), Y(y + 0.034), X(-w * 0.12), Y(y));
    g.quadraticCurveTo(X(w * 0.3), Y(y - 0.034), X(w * 0.52), Y(y + 0.004));
    g.quadraticCurveTo(X(w * 0.8), Y(y + 0.03), X(w), Y(y - 0.006));
    g.stroke();
  };
  const drop = (x: number, y: number, r = 0.026) => {
    g.fillStyle = "#7fd4ff";
    g.beginPath();
    g.moveTo(X(x), Y(y + r * 2.1));
    g.bezierCurveTo(X(x + r * 1.4), Y(y + r * 0.4), X(x + r * 1.1), Y(y - r), X(x), Y(y - r));
    g.bezierCurveTo(X(x - r * 1.1), Y(y - r), X(x - r * 1.4), Y(y + r * 0.4), X(x), Y(y + r * 2.1));
    g.fill();
  };
  const both = (f: (s: number) => void) => {
    f(-1);
    f(1);
  };

  switch (m) {
    case "idle":
      both((s) => eye(s));
      smile();
      break;
    case "blink":
      both((s) => lid(s, false, 0.056));
      smile();
      break;
    case "happy":
      both((s) => lid(s, true));
      laugh();
      break;
    case "wow":
      both((s) => eye(s, 0, 0, 1.22));
      both((s) => brow(s, 0.034, 0.03));
      round(0.036, 0.05, 0.435);
      break;
    case "dizzy":
      both((s) => {
        line(0.017);
        g.beginPath();
        for (let k = 0; k <= 60; k++) {
          const a = (k / 60) * Math.PI * 4.4 * s;
          const r = 0.008 + (k / 60) * 0.062;
          const x = X(ex * s + Math.cos(a) * r);
          const y = Y(ey + Math.sin(a) * r);
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
      });
      wavy();
      break;
    case "worried":
      both((s) => eye(s, 0, -0.004, 0.94));
      both((s) => brow(s, 0.036, 0.004));
      wavy();
      drop(0.345, 0.6);
      break;
    case "sly":
      both((s) => eye(s, 0.008, -0.01, 0.95));
      both((s) => {
        // a heavy lid over each eye, in the skin's own light
        line(0.026);
        g.beginPath();
        g.moveTo(X(ex * s - 0.07), Y(ey + 0.028));
        g.lineTo(X(ex * s + 0.07), Y(ey + 0.028));
        g.stroke();
      });
      line(0.022);
      g.beginPath();
      g.moveTo(X(-0.05), Y(0.448));
      g.quadraticCurveTo(X(0.04), Y(0.41), X(0.092), Y(0.476));
      g.stroke();
      break;
    case "shout":
      both((s) => {
        line(0.0245);
        g.beginPath();
        g.moveTo(X((ex + 0.052) * s), Y(ey + 0.05));
        g.lineTo(X((ex - 0.04) * s), Y(ey + 0.004));
        g.lineTo(X((ex + 0.052) * s), Y(ey - 0.042));
        g.stroke();
      });
      laugh(0.104, 0.165, 0.498);
      break;
    case "proud":
      both((s) => lid(s, false, 0.062, 0.006));
      line(0.022);
      g.beginPath();
      g.moveTo(X(-0.078), Y(0.474));
      g.quadraticCurveTo(X(0), Y(0.378), X(0.078), Y(0.474));
      g.stroke();
      break;
    case "up":
      both((s) => eye(s, 0, 0.03, 1.08));
      round(0.027, 0.034, 0.452);
      break;
    case "left":
      both((s) => eye(s, -0.03));
      smile(0.05, 0.035);
      break;
    case "right":
      both((s) => eye(s, 0.03));
      smile(0.05, 0.035);
      break;
    case "sad":
      both((s) => eye(s, 0, -0.018, 0.96));
      both((s) => brow(s, 0.03, -0.012));
      line(0.022);
      g.beginPath();
      g.moveTo(X(-0.056), Y(0.42));
      g.quadraticCurveTo(X(0), Y(0.492), X(0.056), Y(0.42));
      g.stroke();
      drop(-0.225, 0.462, 0.022);
      break;
    case "giggle":
      both((s) => lid(s, true));
      smile(0.074, 0.062, 0.47);
      break;
    case "grit":
      both((s) => {
        line(0.0245);
        g.beginPath();
        g.moveTo(X((ex + 0.052) * s), Y(ey + 0.046));
        g.lineTo(X((ex - 0.04) * s), Y(ey + 0.002));
        g.lineTo(X((ex + 0.052) * s), Y(ey - 0.04));
        g.stroke();
      });
      wavy(0.446, 0.07);
      break;
    case "sleepy":
      both((s) => lid(s, false, 0.052, -0.012));
      round(0.022, 0.026, 0.448);
      break;
  }
}
