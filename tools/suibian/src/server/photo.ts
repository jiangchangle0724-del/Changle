// The result poster's photos (src/client/poster.ts).
/**
 * A place's Google photo, passed through this site so the result poster can draw it on a canvas and
 * still be saved (a canvas only keeps pictures from its own site). Only Google's photo host, only
 * photos (jpeg, png, webp, gif, avif), at most 5 MB, kept a day.
 */
export async function placePhoto(u: string | null, get: typeof fetch = fetch): Promise<Response> {
  let src: URL;
  try {
    src = new URL(u ?? "");
  } catch {
    return new Response(null, { status: 400 });
  }
  if (src.protocol !== "https:" || !/(^|\.)googleusercontent\.com$/.test(src.hostname)) return new Response(null, { status: 400 });
  const res = await get(src.toString(), { cf: { cacheTtl: 86_400, cacheEverything: true }, signal: AbortSignal.timeout(10_000) } as RequestInit).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  if (!res?.ok || !/^image\/(jpeg|png|webp|gif|avif)\b/.test(type)) return new Response(null, { status: 502 });
  if (Number(res.headers.get("content-length") ?? 0) > 5_000_000) return new Response(null, { status: 413 });
  return new Response(res.body, { headers: { "content-type": type, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
}
