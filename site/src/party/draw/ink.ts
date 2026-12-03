import { INK_ERASER } from "../../shared/protocol";

/**
 * One line of a drawing on a square board `size` px across (你画我猜: the one-phone plate, the
 * online plate, the replays): points are 0..1 of the board, `w` a fraction of its width. The line
 * runs smoothly through the middle of each pair of points, so a quick curve stays a curve; a single
 * point is a dot. An eraser line takes ink off instead.
 */
export function drawLine(ctx: CanvasRenderingContext2D, p: readonly number[], c: string, w: number, size: number) {
  if (p.length < 2) return;
  const n = p.length >> 1;
  ctx.save();
  if (c === INK_ERASER) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000";
  } else ctx.strokeStyle = c;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1, w * size);
  ctx.beginPath();
  ctx.moveTo(p[0] * size, p[1] * size);
  if (n === 1) ctx.lineTo(p[0] * size + 0.1, p[1] * size);
  else if (n === 2) ctx.lineTo(p[2] * size, p[3] * size);
  else {
    for (let i = 1; i < n - 1; i++) {
      const x = p[2 * i] * size;
      const y = p[2 * i + 1] * size;
      const nx = p[2 * i + 2] * size;
      const ny = p[2 * i + 3] * size;
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    ctx.lineTo(p[2 * n - 2] * size, p[2 * n - 1] * size);
  }
  ctx.stroke();
  ctx.restore();
}

/** The eraser is wider than the pen it replaces: twice the brush, as wide as the board allows. */
export const eraserWidth = (brush: number) => Math.min(0.06, brush * 2);
