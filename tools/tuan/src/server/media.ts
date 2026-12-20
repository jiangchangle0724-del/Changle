// The 开店 page's films (/tuan/assets/media/, put there by scripts/build.mjs with a hash in each
// name). A phone plays a film by asking for it a piece at a time (an iPhone won't play one it
// can't ask for so), and plain files only ever answer whole: so the Worker reads the file and
// answers the piece asked for. The names never change for other contents: a year, no questions asked.

export const MEDIA_HEADERS: Record<string, string> = {
  "accept-ranges": "bytes",
  "cache-control": "public, max-age=31536000, immutable",
  "x-content-type-options": "nosniff",
};

/** A request's `Range: bytes=…` as the first and last byte asked for in a file of `size`; null to answer
    whole (no range, or more than one piece, or one written wrong); "none" when it asks for bytes the file hasn't got. */
export function rangeOf(header: string | null, size: number): { start: number; end: number } | null | "none" {
  if (!header) return null;
  const asked = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!asked || (asked[1] === "" && asked[2] === "")) return null;
  if (asked[1] === "") {
    // the last so many bytes
    const last = Number(asked[2]);
    if (last === 0) return "none";
    return { start: Math.max(0, size - last), end: size - 1 };
  }
  const start = Number(asked[1]);
  const end = asked[2] === "" ? size - 1 : Math.min(Number(asked[2]), size - 1);
  if (start >= size || end < start) return "none";
  return { start, end };
}

export async function serveMedia(req: Request, assets: Fetcher, url: URL): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  const file = await assets.fetch(new URL(url.pathname, url));
  if (!file.ok) return new Response("not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const body = await file.arrayBuffer();
  const size = body.byteLength;
  const headers = new Headers(MEDIA_HEADERS);
  headers.set("content-type", file.headers.get("content-type") ?? (url.pathname.endsWith(".mp4") ? "video/mp4" : "application/octet-stream"));
  const range = rangeOf(req.headers.get("range"), size);
  if (range === "none") {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range === null) {
    headers.set("content-length", String(size));
    return new Response(req.method === "HEAD" ? null : body, { status: 200, headers });
  }
  headers.set("content-range", `bytes ${range.start}-${range.end}/${size}`);
  headers.set("content-length", String(range.end - range.start + 1));
  return new Response(req.method === "HEAD" ? null : body.slice(range.start, range.end + 1), { status: 206, headers });
}
