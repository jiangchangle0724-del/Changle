import { MARKED } from "../../../data/postit";
import type { T } from "../../../i18n";
import type { Ink } from "./engine";
import { fit, line, pieces, sheetInk, writeWord } from "./ink";
import { INK } from "./marker";

/** What a sheet of the pad says. */
export type Face =
  | { k: "word"; t: T }
  | { k: "digit"; n: number }
  /** the first sheet: put the phone up. `marked`: where the Chinese may break, as in the decks */
  | { k: "raise"; big: string; small: string }
  /** a sheet over somebody's word: hold it to look under (Peek.tsx) */
  | { k: "peek"; big: string; small: string }
  | { k: "blank" };

export const sameFace = (a: Face, b: Face) =>
  a.k === b.k && (a.k === "word" && b.k === "word" ? a.t.zh === b.t.zh && a.t.en === b.t.en : a.k === "digit" && b.k === "digit" ? a.n === b.n : (a.k === "raise" && b.k === "raise") || (a.k === "peek" && b.k === "peek") ? a.big === b.big : true);

/** A little drawing in the same pen: someone holding the phone across their forehead, screen out. */
function raiseDoodle(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  const curve = (...p: number[]) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 4) ctx.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]);
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = 0.075;
  // the head, a tuft on top, ears
  curve(-0.6, -0.42, -0.5, -1.02, 0.02, -1.03, 0.55, -1.02, 0.62, -0.4);
  curve(-0.1, -1.02, -0.12, -1.26, 0.1, -1.3);
  curve(0.06, -1.03, 0.1, -1.2, 0.3, -1.2);
  curve(-0.66, 0.2, -0.62, 0.95, 0.0, 0.97, 0.62, 0.95, 0.67, 0.2);
  // the phone across the forehead
  ctx.save();
  ctx.rotate(-0.04);
  ctx.beginPath();
  ctx.roundRect(-0.94, -0.42, 1.88, 0.62, 0.13);
  ctx.stroke();
  ctx.restore();
  // the face under it
  for (const x of [-0.24, 0.25]) {
    ctx.beginPath();
    ctx.arc(x, 0.42, 0.058, 0, 7);
    ctx.fill();
  }
  curve(-0.18, 0.62, 0.01, 0.84, 0.2, 0.61);
  // a hand at each end
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(d * 1.0, -0.08, 0.15, 0.23, 0, 0, 7);
    ctx.stroke();
    curve(d * 1.06, 0.16, d * 1.2, 0.6, d * 0.98, 1.0);
    // and up it goes
    curve(d * 1.36, -0.42, d * 1.37, -0.7, d * 1.36, -0.98);
    ctx.beginPath();
    ctx.moveTo(d * 1.36 - 0.14, -0.83);
    ctx.lineTo(d * 1.36, -1.0);
    ctx.lineTo(d * 1.36 + 0.14, -0.83);
    ctx.stroke();
  }
  ctx.restore();
  // (at its real size: of letters a third of a pixel high, made big, Safari has the middle in the wrong place)
  line(ctx, "? ? ?", cx, cy - 0.1 * s, 0.36 * s);
}

/** Somebody looking over an edge: two eyes, a tuft, and their fingers. */
function peekDoodle(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = 0.08;
  // the edge
  ctx.beginPath();
  ctx.moveTo(-1.55, 0.52);
  ctx.quadraticCurveTo(0, 0.45, 1.55, 0.53);
  ctx.stroke();
  // the top of a head, and a tuft on it
  ctx.beginPath();
  ctx.moveTo(-0.74, 0.46);
  ctx.bezierCurveTo(-0.8, -0.76, 0.8, -0.78, 0.76, 0.46);
  ctx.moveTo(-0.02, -0.46);
  ctx.quadraticCurveTo(-0.04, -0.74, 0.2, -0.78);
  ctx.moveTo(0.1, -0.46);
  ctx.quadraticCurveTo(0.18, -0.64, 0.4, -0.6);
  ctx.stroke();
  // both eyes on the same thing
  for (const x of [-0.29, 0.31]) {
    ctx.beginPath();
    ctx.ellipse(x, 0.12, 0.2, 0.23, 0, 0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 0.07, 0.17, 0.09, 0, 7);
    ctx.fill();
  }
  // fingers over the edge
  for (const d of [-1, 1])
    for (const k of [0, 1, 2]) {
      ctx.beginPath();
      ctx.ellipse(d * (1.0 + k * 0.17), 0.55, 0.078, 0.15, 0, 0, 7);
      ctx.fillStyle = "rgba(255, 255, 255, 0)";
      ctx.stroke();
    }
  ctx.restore();
}

/** Write a face on a sheet w by h. */
export function writeFace(w: number, h: number, dpr: number, face: Face, zh: boolean): Ink {
  return sheetInk(w, h, dpr, (ctx) => {
    const tall = h > w;
    // inside the band that sticks and the foot that curls
    const box = { x: w * 0.07, y: h * (tall ? 0.12 : 0.1), w: w * 0.86, h: h * (tall ? 0.78 : 0.8) };
    if (face.k === "word") writeWord(ctx, box, face.t, zh, MARKED.get(face.t.zh));
    else if (face.k === "digit") line(ctx, String(face.n), w / 2, h * 0.5, Math.min(w * 1.05, h * 0.74));
    else if (face.k === "peek") {
      peekDoodle(ctx, w / 2, h * 0.36, Math.min(w * 0.23, h * 0.24));
      const big = fit(ctx, pieces(face.big), { w: w * 0.84, h: h * 0.2 }, h * 0.17, 1);
      line(ctx, big.lines[0], w / 2, h * 0.67, big.size);
      const small = fit(ctx, [{ text: face.small, space: false }], { w: w * 0.8, h: h * 0.12 }, big.size * 0.56, 1);
      ctx.globalAlpha = 0.8;
      line(ctx, small.lines[0], w / 2, h * 0.67 + big.size * 0.5 + small.size * 0.95, small.size);
    }
    else if (face.k === "raise") {
      const big = fit(ctx, pieces(face.big.replaceAll("｜", ""), face.big), { w: tall ? box.w : box.w * 0.52, h: h * (tall ? 0.2 : 0.42) }, w * 0.2, 2);
      const small = fit(ctx, pieces(face.small.replaceAll("｜", ""), face.small), { w: tall ? box.w * 0.92 : box.w * 0.5, h: h * (tall ? 0.09 : 0.2) }, big.size * 0.5, 2);
      const d = tall ? Math.min(w * 0.25, h * 0.15) : h * 0.27;
      raiseDoodle(ctx, tall ? w / 2 : w * 0.25, tall ? h * 0.38 : h * 0.53, d);
      const x = tall ? w / 2 : w * 0.68;
      let y = tall ? h * 0.62 : h * 0.5 - (big.lines.length * big.size * 1.12 + small.lines.length * small.size * 1.3) / 2;
      for (const l of big.lines) {
        line(ctx, l, x, y + big.size * 0.56, big.size);
        y += big.size * 1.12;
      }
      y += big.size * 0.2;
      ctx.globalAlpha = 0.86;
      for (const l of small.lines) {
        line(ctx, l, x, y + small.size * 0.6, small.size);
        y += small.size * 1.24;
      }
    }
  });
}

/** Marks stamped over what a sheet says as it goes: got it, or time. */
export function stampOn(ink: Ink, w: number, h: number, mark: "ok" | "time", text: string) {
  const c = ink.canvas;
  const ctx = c.getContext("2d")!;
  const s = Math.min(w, h);
  ctx.save();
  ctx.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
  ctx.globalAlpha = 1;
  ctx.lineCap = ctx.lineJoin = "round";
  if (mark === "ok") {
    // a tick as big as the note, in a green pen
    ctx.translate(w / 2, h * 0.5);
    ctx.rotate(-0.06);
    ctx.strokeStyle = "rgba(9, 138, 74, 0.94)";
    ctx.lineWidth = s * 0.1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.27, s * 0.02);
    ctx.lineTo(-s * 0.08, s * 0.22);
    ctx.lineTo(s * 0.32, -s * 0.26);
    ctx.stroke();
  } else {
    ctx.translate(w / 2, h * 0.5);
    ctx.rotate(-0.13);
    const size = fit(ctx, [{ text, space: false }], { w: w * 0.7, h: h * 0.5 }, s * 0.3, 1).size;
    const tw = ctx.measureText(text).width * (size / 100) || size * text.length;
    const pw = tw + size * 0.7;
    const ph = size * 1.5;
    ctx.fillStyle = "#ff4757";
    ctx.beginPath();
    ctx.roundRect(-pw / 2, -ph / 2, pw, ph, size * 0.22);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = size * 0.05;
    ctx.beginPath();
    ctx.roundRect(-pw / 2 + size * 0.11, -ph / 2 + size * 0.11, pw - size * 0.22, ph - size * 0.22, size * 0.14);
    ctx.stroke();
    line(ctx, text, 0, size * 0.02, size, "#fff");
  }
  ctx.restore();
  ink.touch();
}
