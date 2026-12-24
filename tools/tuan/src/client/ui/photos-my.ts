// What a merchant's pages need besides sending a picture (photos.ts): why one didn't go, and a glance of one on its way.
import { ApiFail } from "../api";
import { t } from "../i18n";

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
