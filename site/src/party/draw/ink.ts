import { INK_ERASER } from "../../shared/protocol";
import { trace } from "./neon/curve";

/**
 * One line of a drawing on a square board `size` px across, drawn flat (你画我猜: the online plate, the
 * replays, and the board itself on a phone that can't light the wall): points are 0..1 of the board,
 * `w` a fraction of its width. The line runs smoothly through the middle of each pair of points
 * (neon/curve.ts), so a quick curve stays a curve; a single point is a dot. An eraser line takes ink
 * off instead.
 */
export function drawLine(ctx: CanvasRenderingContext2D, p: readonly number[], c: string, w: number, size: number) {
  if (p.length < 2) return;
  ctx.save();
  if (c === INK_ERASER) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000";
  } else ctx.strokeStyle = c;
  ctx.lineWidth = Math.max(1, w * size);
  along(ctx, p, size);
  ctx.stroke();
  ctx.restore();
}

function along(ctx: CanvasRenderingContext2D, p: readonly number[], size: number) {
  const v = trace(p);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(v[0] * size, v[1] * size);
  if (v.length === 2) ctx.lineTo(v[0] * size + 0.1, v[1] * size);
  for (let i = 2; i < v.length; i += 2) ctx.lineTo(v[i] * size, v[i + 1] * size);
}

/**
 * A whole drawing as neon, without the light board: each line glows in its own color round a white
 * middle. For the replays, and for a phone that can't light the wall.
 */
export function paintLines(ctx: CanvasRenderingContext2D, lines: readonly { c: string; w: number; p: readonly number[] }[], size: number) {
  // (a shadow's blur is in the canvas's own pixels, whatever the scale)
  const k = ctx.getTransform?.().a || 1;
  for (const l of lines) {
    if (l.p.length < 2) continue;
    if (l.c === INK_ERASER) {
      drawLine(ctx, l.p, l.c, l.w, size);
      continue;
    }
    const w = Math.max(1.4, l.w * size);
    ctx.save();
    along(ctx, l.p, size);
    ctx.shadowColor = l.c;
    ctx.shadowBlur = (5 + w * 1.6) * k;
    ctx.strokeStyle = l.c;
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = w * 0.62;
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = w * 0.3;
    ctx.stroke();
    ctx.restore();
  }
}

/** The eraser is wider than the pen it replaces: twice the brush, as wide as the board allows. */
export const eraserWidth = (brush: number) => Math.min(0.06, brush * 2);
