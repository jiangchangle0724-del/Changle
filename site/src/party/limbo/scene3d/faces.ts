import * as THREE from "three";

/**
 * The faces, drawn once on one sheet: eight little drawings, and everyone wears one of them at a time
 * (crew.ts picks which by a number). Two big eyes, brows, a mouth, a blush: enough to read a mood off
 * a head a few millimetres high on a phone.
 */

export const FACES = { smile: 0, focus: 1, strain: 2, joy: 3, oops: 4, sad: 5, dizzy: 6, blink: 7 } as const;
export type Face = keyof typeof FACES;
export const FACE_COLS = 4;
export const FACE_ROWS = 2;
const CELL = 256;

/** The sheet's own colours: ink, blush, the inside of a mouth, a tongue, teeth. */
const INK = "#1c1734";
const BLUSH = "rgba(255, 92, 104, 0.34)";
const MOUTH = "#6d1c3c";
const TONGUE = "#ff7f90";
const TEETH = "#fffdfa";

type Pen = CanvasRenderingContext2D;
const EYE_X = 47;
const EYE_Y = 100;
const MOUTH_Y = 176;

function oval(g: Pen, x: number, y: number, rx: number, ry: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}
function line(g: Pen, width: number, path: () => void, color = INK) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  path();
  g.stroke();
}
/** both sides of the face: -1 the one on the left of the picture, 1 the one on the right */
const each = (f: (s: -1 | 1) => void) => {
  f(-1);
  f(1);
};
const eyeOpen = (g: Pen, x: number, y: number, k = 1) => {
  oval(g, x, y, 13.5 * k, 21 * k, INK);
  oval(g, x - 4, y - 8 * k, 5 * k, 6.5 * k, "#ffffff");
  oval(g, x + 4.5, y + 8 * k, 2.6 * k, 3 * k, "rgba(255,255,255,0.75)");
};
/** a brow: how high over the eye, how much its inner end drops (positive: cross, negative: worried) */
const brow = (g: Pen, s: -1 | 1, up: number, tilt: number, w = 9) => {
  const x = 128 + s * EYE_X;
  const y = EYE_Y - up;
  line(g, w, () => {
    g.moveTo(x - s * 17, y + tilt);
    g.quadraticCurveTo(x, y - 5, x + s * 17, y - tilt * 0.55);
  });
};
const blush = (g: Pen, k = 1) => each((s) => oval(g, 128 + s * 74, 142, 17 * k, 10.5 * k, BLUSH));

const DRAW: Record<Face, (g: Pen) => void> = {
  smile(g) {
    each((s) => {
      eyeOpen(g, 128 + s * EYE_X, EYE_Y);
      brow(g, s, 37, -1);
    });
    blush(g);
    line(g, 8, () => {
      g.moveTo(105, MOUTH_Y - 6);
      g.quadraticCurveTo(128, MOUTH_Y + 17, 151, MOUTH_Y - 6);
    });
  },
  focus(g) {
    each((s) => {
      eyeOpen(g, 128 + s * EYE_X, EYE_Y + 3, 0.94);
      brow(g, s, 28, 8, 10);
    });
    line(g, 8, () => {
      g.moveTo(112, MOUTH_Y);
      g.quadraticCurveTo(130, MOUTH_Y - 6, 146, MOUTH_Y + 1);
    });
  },
  strain(g) {
    each((s) => {
      const x = 128 + s * EYE_X;
      // eyes screwed shut: a sideways V each
      line(g, 9, () => {
        g.moveTo(x + s * 16, EYE_Y - 13);
        g.lineTo(x - s * 13, EYE_Y + 1);
        g.lineTo(x + s * 16, EYE_Y + 13);
      });
      brow(g, s, 28, 12, 10);
    });
    blush(g, 1.25);
    // teeth clenched
    g.fillStyle = TEETH;
    g.beginPath();
    g.roundRect(102, MOUTH_Y - 14, 52, 25, 11);
    g.fill();
    line(g, 7, () => g.roundRect(102, MOUTH_Y - 14, 52, 25, 11));
    line(g, 4, () => {
      g.moveTo(103, MOUTH_Y - 1.5);
      g.lineTo(153, MOUTH_Y - 1.5);
      for (const x of [115, 128, 141]) {
        g.moveTo(x, MOUTH_Y - 12);
        g.lineTo(x, MOUTH_Y + 9);
      }
    });
  },
  joy(g) {
    each((s) => {
      const x = 128 + s * EYE_X;
      line(g, 10, () => {
        g.moveTo(x - 17, EYE_Y + 8);
        g.quadraticCurveTo(x, EYE_Y - 21, x + 17, EYE_Y + 8);
      });
      brow(g, s, 41, -3);
    });
    blush(g, 1.2);
    g.save();
    g.beginPath();
    g.moveTo(94, MOUTH_Y - 17);
    g.quadraticCurveTo(128, MOUTH_Y - 9, 162, MOUTH_Y - 17);
    g.quadraticCurveTo(160, MOUTH_Y + 30, 128, MOUTH_Y + 31);
    g.quadraticCurveTo(96, MOUTH_Y + 30, 94, MOUTH_Y - 17);
    g.closePath();
    g.fillStyle = MOUTH;
    g.fill();
    g.clip();
    oval(g, 128, MOUTH_Y + 27, 24, 17, TONGUE);
    g.fillStyle = TEETH;
    g.fillRect(90, MOUTH_Y - 22, 76, 14);
    g.restore();
    line(g, 7, () => {
      g.moveTo(94, MOUTH_Y - 17);
      g.quadraticCurveTo(128, MOUTH_Y - 9, 162, MOUTH_Y - 17);
      g.quadraticCurveTo(160, MOUTH_Y + 30, 128, MOUTH_Y + 31);
      g.quadraticCurveTo(96, MOUTH_Y + 30, 94, MOUTH_Y - 17);
    });
  },
  oops(g) {
    each((s) => {
      const x = 128 + s * EYE_X;
      oval(g, x, EYE_Y, 20, 25, "#ffffff");
      line(g, 6, () => g.ellipse(x, EYE_Y, 20, 25, 0, 0, Math.PI * 2));
      oval(g, x, EYE_Y + 1, 7, 9, INK);
      brow(g, s, 46, -6);
    });
    oval(g, 128, MOUTH_Y + 3, 13, 18, MOUTH);
    line(g, 7, () => g.ellipse(128, MOUTH_Y + 3, 13, 18, 0, 0, Math.PI * 2));
  },
  sad(g) {
    each((s) => {
      eyeOpen(g, 128 + s * EYE_X, EYE_Y + 5, 0.92);
      brow(g, s, 33, -11);
    });
    blush(g, 0.85);
    line(g, 8, () => {
      g.moveTo(108, MOUTH_Y + 8);
      g.quadraticCurveTo(128, MOUTH_Y - 12, 148, MOUTH_Y + 8);
    });
  },
  dizzy(g) {
    each((s) => {
      const x = 128 + s * EYE_X;
      line(g, 9.5, () => {
        g.moveTo(x - 14, EYE_Y - 14);
        g.lineTo(x + 14, EYE_Y + 14);
        g.moveTo(x + 14, EYE_Y - 14);
        g.lineTo(x - 14, EYE_Y + 14);
      });
      brow(g, s, 37, -8);
    });
    blush(g);
    line(g, 8, () => {
      g.moveTo(98, MOUTH_Y + 3);
      g.quadraticCurveTo(108, MOUTH_Y - 11, 118, MOUTH_Y + 2);
      g.quadraticCurveTo(128, MOUTH_Y + 15, 138, MOUTH_Y + 2);
      g.quadraticCurveTo(148, MOUTH_Y - 11, 158, MOUTH_Y + 3);
    });
  },
  blink(g) {
    each((s) => {
      const x = 128 + s * EYE_X;
      line(g, 9, () => {
        g.moveTo(x - 15, EYE_Y + 3);
        g.quadraticCurveTo(x, EYE_Y + 14, x + 15, EYE_Y + 3);
      });
      brow(g, s, 34, -1);
    });
    blush(g);
    line(g, 8, () => {
      g.moveTo(105, MOUTH_Y - 6);
      g.quadraticCurveTo(128, MOUTH_Y + 17, 151, MOUTH_Y - 6);
    });
  },
};

/** The sheet, as a texture. */
export function faceSheet() {
  const c = document.createElement("canvas");
  c.width = CELL * FACE_COLS;
  c.height = CELL * FACE_ROWS;
  const g = c.getContext("2d")!;
  for (const [name, i] of Object.entries(FACES) as [Face, number][]) {
    g.save();
    g.translate((i % FACE_COLS) * CELL, Math.floor(i / FACE_COLS) * CELL);
    DRAW[name](g);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
