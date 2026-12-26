// A picture, as a phone makes it ready to send (src/server/photos.ts keeps it): a merchant's of the
// goods, or a buyer's for a review (评价带照片). Three copies drawn on a canvas: one to look at (at most 1200 px across), a
// medium one for cards and tiles (at most 800 px, the whole picture, T61) and a small square one for the list (240 px), as
// WebP where the phone can write it and JPEG where it can't, made smaller until each fits. What the camera wrote about where the picture was taken doesn't come along: the
// canvas keeps only the picture.
import { uploadPhoto } from "../api";

const LARGE = 1200;
const MEDIUM = 800;
const SMALL = 240;
/** What the server takes (src/server/photos.ts), with room to spare. */
const LARGE_MAX = 440_000;
const MEDIUM_MAX = 136_000;
const SMALL_MAX = 58_000;

/** The picture, drawn `size` across at most: all of it, or the middle square of it. */
export function canvasOf(picture: ImageBitmap | HTMLImageElement | HTMLCanvasElement, size: number, square: boolean): HTMLCanvasElement {
  const side = Math.min(picture.width, picture.height);
  const [sx, sy, sw, sh] = square ? [(picture.width - side) / 2, (picture.height - side) / 2, side, side] : [0, 0, picture.width, picture.height];
  const scale = Math.min(1, size / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("canvas");
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** On white: a JPEG can't be seen through, and what could be would come out black (a logo, a good cut out of its picture, sent from an iPhone). */
function onWhite(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const flat = document.createElement("canvas");
  [flat.width, flat.height] = [canvas.width, canvas.height];
  const pen = flat.getContext("2d")!;
  pen.fillStyle = "white";
  pen.fillRect(0, 0, flat.width, flat.height);
  pen.drawImage(canvas, 0, 0);
  return flat;
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> => new Promise((done) => canvas.toBlob(done, type, quality));

/** The canvas as a file no bigger than `max`: WebP if this phone writes it, else JPEG, less finely each time it's too big. */
async function fileOf(canvas: HTMLCanvasElement, max: number): Promise<Blob> {
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    for (const type of ["image/webp", "image/jpeg"]) {
      const blob = await blobOf(type === "image/jpeg" ? onWhite(canvas) : canvas, type, quality);
      // (a phone that can't write WebP hands back a PNG instead: try JPEG)
      if (blob && blob.type === type) {
        if (blob.size <= max) return blob;
        break;
      }
    }
  }
  throw new Error("big");
}

/** A picture from the phone made ready: its three copies. `touch`: what's done to the large one first, for the others to be drawn from it (a merchant's made lighter: photos-my.ts). */
export async function readyPhoto(file: Blob | HTMLCanvasElement, touch?: (large: HTMLCanvasElement) => void): Promise<{ large: Blob; medium: Blob; small: Blob }> {
  const picture = file instanceof Blob ? await createImageBitmap(file) : file;
  try {
    const large = canvasOf(picture, LARGE, false);
    touch?.(large);
    const from = touch ? large : picture;
    return {
      large: await fileOf(large, LARGE_MAX),
      medium: await fileOf(canvasOf(from, MEDIUM, false), MEDIUM_MAX),
      small: await fileOf(canvasOf(from, SMALL, true), SMALL_MAX),
    };
  } finally {
    if ("close" in picture) picture.close();
  }
}

/** A medium copy of a picture already kept (the owner's 补上, T61): drawn from its large copy as an upload would draw it. */
export async function mediumOf(large: Blob): Promise<Blob> {
  const picture = await createImageBitmap(large);
  try {
    return await fileOf(canvasOf(picture, MEDIUM, false), Math.min(MEDIUM_MAX, large.size - 1));
  } finally {
    picture.close();
  }
}

/** A small square of a picture just picked, to show while it's sent. */
export async function glance(file: Blob): Promise<string | null> {
  try {
    const picture = await createImageBitmap(file);
    const side = Math.min(picture.width, picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 144;
    canvas.getContext("2d")!.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, 144, 144);
    picture.close();
    return canvas.toDataURL("image/jpeg", 0.7);
  } catch {
    return null;
  }
}

/** How long a picture's shorter side is; 0 for one that can't be drawn. */
export async function sideOf(file: Blob): Promise<number> {
  try {
    const picture = await createImageBitmap(file);
    const side = Math.min(picture.width, picture.height);
    picture.close();
    return side;
  } catch {
    return 0;
  }
}

/** Make a picture of the goods ready, send it, and say its name on the server. */
export async function sendPhoto(slug: string, file: Blob | HTMLCanvasElement, touch?: (large: HTMLCanvasElement) => void): Promise<string> {
  const { large, medium, small } = await readyPhoto(file, touch);
  return (await uploadPhoto(slug, large, small, medium)).id;
}
