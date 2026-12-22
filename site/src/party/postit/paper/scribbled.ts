import { path, PEN, unpack, type Stroke } from "../scribble";
import { INK } from "./marker";

/** Strokes (scribble.ts) on a sheet w across: the same marker as the lettering. */
export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], w: number) {
  const k = w / 1000;
  ctx.save();
  ctx.scale(k, k);
  ctx.strokeStyle = INK;
  ctx.lineWidth = PEN;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of strokes) ctx.stroke(new Path2D(path(s)));
  ctx.restore();
}
export const drawInk = (ctx: CanvasRenderingContext2D, ink: string, w: number) => drawStrokes(ctx, unpack(ink), w);
