// 套餐的照片 (T182): a 套餐 seldom has a photo of its own, and the things in it have theirs. One made of those, on this phone:
// two beside each other, a large one and two, or two by two. Asked for in the editor (Editor.tsx), which fetches this then.
import { boxes, fill, look, picture } from "./brush";
import { sendPhoto } from "./photos";

const SIDE = 1200;
const GAP = 16;

/** Made and sent: its name on the server. `photos`: what's in it, first to last. */
export async function sendMosaic(slug: string, photos: readonly string[]): Promise<string> {
  const images = (await Promise.all(photos.slice(0, 4).map(picture))).filter((one) => one !== null);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx || images.length < 2) throw new Error("mosaic");
  ctx.fillStyle = look().paper;
  ctx.fillRect(0, 0, SIDE, SIDE);
  boxes(images.length, [0, 0, SIDE, SIDE], GAP).forEach((box, n) => fill(ctx, images[n], ...box));
  return sendPhoto(slug, canvas);
}
