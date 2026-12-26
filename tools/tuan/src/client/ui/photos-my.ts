// What a merchant's pages need besides sending a picture (photos.ts): why one didn't go, a glance of one on its way, and
// 帮你提亮 (T178, src/engine/tone.ts): one of the goods taken in the dark is sent lighter, and as it was taken at a tap.
import type { Framing } from "../../engine/framing";
import { toned, toneOf } from "../../engine/tone";
import { ApiFail } from "../api";
import { t } from "../i18n";
import { canvasOf, sendPhoto } from "./photos";

/** What went wrong sending a picture, in words. */
export function photoProblem(e: unknown): string {
  const code = e instanceof ApiFail ? e.code : e instanceof Error && e.message === "big" ? "big" : "failed";
  return t(code === "limit" ? "editPhotoLimit" : code === "network" ? "netDown" : code === "big" ? "editPhotoBig" : code === "signin" || code === "down" ? "signInStale" : "editPhotoErr");
}

/** A small square of a picture just picked, to show while it's sent. */
export async function glance(file: File): Promise<string | null> {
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

/** A picture made as light as it should be; or, dark on purpose or light enough, left as it is: false. */
function lighten(canvas: HTMLCanvasElement): boolean {
  const small = canvasOf(canvas, 64, false);
  const tone = toneOf(small.getContext("2d")!.getImageData(0, 0, small.width, small.height).data);
  if (!tone) return false;
  const pen = canvas.getContext("2d")!;
  const all = pen.getImageData(0, 0, canvas.width, canvas.height);
  toned(all.data, tone);
  pen.putImageData(all, 0, 0);
  return true;
}

/** The pictures of the goods sent since this page was opened, by their names on the server: the file each came from, whether it was made lighter, and the other of the two once that's been sent as well; `framed`: how somebody had it in 调照片 (Retouch.tsx). */
export interface Sent {
  file: Blob;
  lit: boolean;
  other?: string;
  framed?: { framing: Framing; light: number };
}
const sent = new Map<string, Sent>();
export const sentAs = (id: string): Sent | undefined => sent.get(id);
/** Send a picture of the goods, lighter if it's dark: its name on the server. */
export async function sendGood(slug: string, file: Blob): Promise<string> {
  let lit = false;
  const id = await sendPhoto(slug, file, (large) => void (lit = lighten(large)));
  if (!sent.has(id)) sent.set(id, { file, lit });
  return id;
}
/** The same picture as it was taken, or lighter again. */
export async function otherOf(slug: string, id: string): Promise<string> {
  const was = sent.get(id)!;
  if (!was.other) {
    was.other = was.lit ? await sendPhoto(slug, was.file) : await sendGood(slug, was.file);
    sent.set(was.other, { file: was.file, lit: !was.lit, other: id });
  }
  return was.other;
}
/** Send a picture as somebody has it in 调照片, and remember from what, to go on from there. */
export async function sendFramed(slug: string, drawn: HTMLCanvasElement, file: Blob, framed: NonNullable<Sent["framed"]>): Promise<string> {
  const id = await sendPhoto(slug, drawn);
  sent.set(id, { file, lit: false, framed });
  return id;
}
