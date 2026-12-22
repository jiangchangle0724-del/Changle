import { API } from "../../config";
import { api, ApiError } from "../../lib/api";
import { PHOTO_BYTES, type ReadTag } from "../../shared/priceTag";
import type { Read } from "../PackCompare";

type Status = { on: boolean; left: number | null };
type Reply = { tags: ReadTag[]; left: number | null } | { off: string };

/** Long enough to read the small print of a tag at arm's length, small enough for a shop's reception. */
const LONG_SIDE = 1600;

/** A copy of the site on this computer has to ask for a test server before it may spend anything (as for the recap's line). */
const elsewhere = () => ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URL(API).hostname === "rooms.changle.ca";

/** Whether photos can be read now, and how many are left today (null: no limit, or not known). */
export async function photosLeft(signal: AbortSignal): Promise<Status | null> {
  if (elsewhere()) return null;
  try {
    const s = await api<Status>("/ai/status", { signal });
    return typeof s?.on === "boolean" ? s : null;
  } catch {
    return null;
  }
}

async function decode(photo: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(photo, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(photo);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      return im;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/** The photo as it is sent: smaller, a JPEG, and without what a camera writes beside it (where, when, which phone). */
async function shrink(photo: Blob): Promise<Blob> {
  const pic = await decode(photo);
  const w = "naturalWidth" in pic ? pic.naturalWidth : pic.width;
  const h = "naturalHeight" in pic ? pic.naturalHeight : pic.height;
  const k = Math.min(1, LONG_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * k));
  canvas.height = Math.max(1, Math.round(h * k));
  canvas.getContext("2d")!.drawImage(pic, 0, 0, canvas.width, canvas.height);
  if ("close" in pic) pic.close();
  for (const quality of [0.8, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= PHOTO_BYTES) return blob;
  }
  throw new Error("size");
}

/** 拍价签: the tags on a photo, read by the server (worker/aiTag.ts), and how many photos are left today. */
export async function readPhoto(photo: Blob): Promise<Read & { left?: number | null }> {
  if (elsewhere()) return { off: "off" };
  const stop = new AbortController();
  const timer = window.setTimeout(() => stop.abort(), 22_000);
  try {
    const small = await shrink(photo);
    const r = await api<Reply>("/ai/tag", { raw: small, type: "image/jpeg", signal: stop.signal });
    if ("tags" in r) return r.tags.length ? { packs: r.tags, left: r.left } : { off: "none" };
    if (r.off === "none") return { off: "none" };
    if (r.off === "limit") return { off: "limit", left: 0 };
    return { off: r.off === "timeout" ? "slow" : "off" };
  } catch (e) {
    // the network, or it took too long; the server refusing it is something else
    return { off: e instanceof ApiError ? "off" : "slow" };
  } finally {
    window.clearTimeout(timer);
  }
}
