// Pictures of the goods. A merchant's phone makes three copies of each picture (src/client/ui/photos.ts):
// one to look at, at most 1200 px across, a medium one for cards and tiles (at most 800 px, T61), and a
// small square one for the list. It sends them at once (POST /tuan/api/my/shops/<slug>/photos; an older
// page sends two), and they're kept in KV (binding PHOTOS) under the large copy's fingerprint. The same
// name is the same bytes for good: a picture sent twice is kept once, and phones and Cloudflare's cache
// may keep it for a year. D1's `photos` says which there are, whose, and which have a medium copy
// (src/server/store.ts). Served at /tuan/img/<id>, /tuan/img/<id>/m and /tuan/img/<id>/s.

import { tooFast } from "../../../../site/worker/guard";

/** The most each copy may weigh, and a whole upload with its wrapping. */
export const PHOTO_MAX = 450_000;
export const MEDIUM_MAX = 140_000;
export const THUMB_MAX = 60_000;
export const UPLOAD_MAX = PHOTO_MAX + MEDIUM_MAX + THUMB_MAX + 6_000;

/** Which copy: the large one, the medium one (cards and tiles) or the small square. */
export type PhotoSize = "l" | "m" | "s";

export type PhotoType = "image/jpeg" | "image/webp";

const ascii = (bytes: Uint8Array, from: number, to: number): string => String.fromCharCode(...bytes.subarray(from, to));

/** What a picture is by its first bytes, whatever it's called: JPEG or WebP (what a phone's canvas makes), nothing else. */
export function photoType(bytes: Uint8Array): PhotoType | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** A picture's name: the first 128 bits of its large copy's SHA-256, in hex. */
export async function photoId(large: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", large));
  return Array.from(digest.subarray(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const photoKey = (id: string, size: boolean | PhotoSize): string => `p/${id}${size === true || size === "s" ? "/s" : size === "m" ? "/m" : ""}`;

/** A request's body, unless it's longer than `max` (read no further than that). */
export async function readCapped(req: Request, max: number): Promise<Uint8Array | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const whole = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.length;
  }
  return whole;
}

/** The copies a phone sent as a form (`large`, `small`, and `medium` from a page since T61), each checked for what it is and how big: null if they won't do. */
export async function copiesOf(req: Request): Promise<{ large: Uint8Array; small: Uint8Array; types: [PhotoType, PhotoType]; medium?: { bytes: Uint8Array; type: PhotoType } } | null> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return null;
  const sent = await readCapped(req, UPLOAD_MAX);
  if (!sent) return null;
  let form: FormData;
  try {
    form = await new Response(sent, { headers: { "content-type": type } }).formData();
  } catch {
    return null;
  }
  const [large, small, medium] = [form.get("large"), form.get("small"), form.get("medium")];
  if (!(large instanceof File) || !(small instanceof File) || large.size > PHOTO_MAX || small.size > THUMB_MAX) return null;
  if (medium !== null && (!(medium instanceof File) || medium.size > MEDIUM_MAX)) return null;
  const copies = { large: new Uint8Array(await large.arrayBuffer()), small: new Uint8Array(await small.arrayBuffer()) };
  const types = [photoType(copies.large), photoType(copies.small)];
  if (!types[0] || !types[1]) return null;
  if (!(medium instanceof File)) return { ...copies, types: [types[0], types[1]] };
  const bytes = new Uint8Array(await medium.arrayBuffer());
  const kind = photoType(bytes);
  return kind ? { ...copies, types: [types[0], types[1]], medium: { bytes, type: kind } } : null;
}

/** A medium copy sent on its own (the owner's 补上): what it is by its first bytes, if it's one, at most MEDIUM_MAX and smaller than the large copy. */
export function mediumFits(bytes: Uint8Array | null, large: number): PhotoType | null {
  if (!bytes || !bytes.length || bytes.length > MEDIUM_MAX || bytes.length >= large) return null;
  return photoType(bytes);
}

/** A picture as a phone asks for it: from Cloudflare's cache when it's there, else from KV (and into the cache; `may`: so often for one network).
 * A medium copy that isn't there yet (a picture from before T61, until the owner's 补上) is answered with the large
 * copy's bytes, kept by nobody for long, so the real one takes over once it exists. */
export async function servePhoto(req: Request, env: Env, ctx: ExecutionContext | undefined, id: string, size: boolean | PhotoSize, may: () => Promise<boolean> = async () => true): Promise<Response> {
  const cache = caches.default;
  // (by its address alone: whatever is asked after it, it's the same picture)
  const { origin, pathname } = new URL(req.url);
  const key = new Request(origin + pathname);
  const hit = await cache.match(key);
  if (hit) return hit;
  if (!(await may())) return tooFast();
  let found = await env.PHOTOS.getWithMetadata<{ type?: string }>(photoKey(id, size), "arrayBuffer");
  const stand = size === "m" && !found.value;
  if (stand) found = await env.PHOTOS.getWithMetadata<{ type?: string }>(photoKey(id, false), "arrayBuffer");
  if (!found.value) return new Response("not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  const res = new Response(found.value, {
    headers: {
      "content-type": found.metadata?.type === "image/webp" ? "image/webp" : "image/jpeg",
      // the same name is the same bytes for good (the large copy standing in for a medium one: five minutes)
      "cache-control": stand ? "public, max-age=300" : "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "same-site",
    },
  });
  if (stand) return res;
  const kept = cache.put(key, res.clone());
  if (ctx) ctx.waitUntil(kept);
  else await kept;
  return res;
}

export const issuePhotoKey = (id: string, small: boolean): string => `issue/${id}${small ? "/s" : ""}`;
/** 定制 (T83): what someone wants made, and what the two of them send each other on it. Only they see these (worker.ts customPicture). */
export const customPhotoKey = (id: string, small: boolean): string => `custom/${id}${small ? "/s" : ""}`;
/** 留言里的图 (T162): what a buyer and the shop send each other on an order, for the two of them alone (worker.ts talkPicture). */
export const talkPhotoKey = (id: string, small: boolean): string => `talk/${id}${small ? "/s" : ""}`;
/** …and these are over with. (What one day's round can't get to goes by itself.) */
export async function dropTalkPhotos(env: Env, ids: readonly string[]): Promise<void> {
  await Promise.all(ids.slice(0, 100).flatMap((id) => [env.PHOTOS.delete(talkPhotoKey(id, false)), env.PHOTOS.delete(talkPhotoKey(id, true))]));
}
/** Called only after checking the order and its submitted problem. Bypass the public cache even for legacy pictures. */
export const serveIssuePhoto = (env: Env, id: string, small: boolean, legacy: boolean): Promise<Response> => servePrivate(env, (legacy ? photoKey : issuePhotoKey)(id, small));

/** A picture only some may see, once it's known that this one may: kept by nothing on the way. */
export async function servePrivate(env: Env, key: string): Promise<Response> {
  const found = await env.PHOTOS.getWithMetadata<{ type?: string }>(key, "arrayBuffer");
  return new Response(found.value, {
    status: found.value ? 200 : 404,
    headers: {
      "cache-control": "private, no-store",
      "content-type": found.metadata?.type === "image/webp" ? "image/webp" : "image/jpeg",
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "same-origin",
    },
  });
}
