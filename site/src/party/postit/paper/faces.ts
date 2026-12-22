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
  | { k: "blank" };

export const sameFace = (a: Face, b: Face) =>
  a.k === b.k && (a.k === "word" && b.k === "word" ? a.t.zh === b.t.zh && a.t.en === b.t.en : a.k === "digit" && b.k === "digit" ? a.n === b.n : a.k === "raise" && b.k === "raise" ? a.big === b.big : true);

/** A little drawing in the same pen: someone with the phone up on their forehead. */
function raiseDoodle(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = 0.07;
  // the face
  ctx.beginPath();
  ctx.moveTo(-0.62, 0.02);
  ctx.bezierCurveTo(-0.66, 0.62, -0.36, 0.98, 0.01, 0.98);
  ctx.bezierCurveTo(0.4, 0.98, 0.67, 0.6, 0.62, 0.0);
  ctx.stroke();
  for (const x of [-0.25, 0.25]) {
    ctx.beginPath();
    ctx.arc(x, 0.36, 0.055, 0, 7);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-0.17, 0.6);
  ctx.quadraticCurveTo(0, 0.78, 0.18, 0.59);
  ctx.stroke();
  // the phone, and what it says
  ctx.save();
  ctx.rotate(-0.05);
  ctx.beginPath();
  ctx.roundRect(-0.72, -0.72, 1.44, 0.82, 0.15);
  ctx.stroke();
  ctx.restore();
  line(ctx, "?", 0, -0.32, 0.6);
  // hands
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 0.98, 0.66);
    ctx.quadraticCurveTo(sx * 1.12, 0.2, sx * 0.78, -0.18);
    ctx.stroke();
  }
  // up it goes
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 1.16, -0.38);
    ctx.lineTo(sx * 1.2, -0.92);
    ctx.moveTo(sx * 1.2 - 0.14, -0.76);
    ctx.lineTo(sx * 1.2, -0.94);
    ctx.lineTo(sx * 1.2 + 0.15, -0.77);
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
    else if (face.k === "raise") {
      const big = fit(ctx, pieces(face.big.replaceAll("｜", ""), face.big), { w: tall ? box.w : box.w * 0.52, h: h * (tall ? 0.2 : 0.42) }, w * 0.2, 2);
      const small = fit(ctx, pieces(face.small.replaceAll("｜", ""), face.small), { w: tall ? box.w * 0.92 : box.w * 0.5, h: h * (tall ? 0.09 : 0.2) }, big.size * 0.5, 2);
      const d = tall ? Math.min(w * 0.27, h * 0.17) : h * 0.27;
      raiseDoodle(ctx, tall ? w / 2 : w * 0.25, tall ? h * 0.36 : h * 0.5, d);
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
