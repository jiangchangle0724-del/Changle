// The 开店 page's films (src/server/media.ts): a piece at a time, as a phone asks; the page itself
// (its title, picture and line for a link sent on, and search engines) is tested in api.test.ts.
import { describe, expect, it } from "vitest";
import { rangeOf, serveMedia } from "../src/server/media";

describe("a piece of a film", () => {
  it("reads the piece asked for: from and to, from to the end, the last so many; whole for none or several", () => {
    expect(rangeOf(null, 1000)).toBeNull();
    expect(rangeOf("bytes=0-1", 1000)).toEqual({ start: 0, end: 1 });
    expect(rangeOf("bytes=500-", 1000)).toEqual({ start: 500, end: 999 });
    expect(rangeOf("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(rangeOf("bytes=-5000", 1000)).toEqual({ start: 0, end: 999 });
    // (past the end: to the end)
    expect(rangeOf("bytes=900-5000", 1000)).toEqual({ start: 900, end: 999 });
    // what the file hasn't got
    expect(rangeOf("bytes=1000-", 1000)).toBe("none");
    expect(rangeOf("bytes=5-2", 1000)).toBe("none");
    expect(rangeOf("bytes=-0", 1000)).toBe("none");
    // more than one piece, or written wrong: the whole of it
    expect(rangeOf("bytes=0-1,5-9", 1000)).toBeNull();
    expect(rangeOf("bytes=-", 1000)).toBeNull();
    expect(rangeOf("items=0-1", 1000)).toBeNull();
  });

  const bytes = new Uint8Array(1000).map((_, at) => at % 251);
  const files = { fetch: async (asked: URL | Request | string) => (String(asked).endsWith("/first-zh-ABCD1234.mp4") ? new Response(bytes, { headers: { "content-type": "video/mp4" } }) : new Response("not found", { status: 404 })) } as unknown as Fetcher;
  const url = new URL("https://changle.ca/tuan/assets/media/first-zh-ABCD1234.mp4");
  const ask = (headers: Record<string, string> = {}, method = "GET") => serveMedia(new Request(url, { method, headers }), files, url);

  it("answers a piece with 206 and where it lies in the whole, the whole with 200, and says it takes pieces and keeps a year", async () => {
    const piece = await ask({ range: "bytes=0-1" });
    expect(piece.status).toBe(206);
    expect(piece.headers.get("content-range")).toBe("bytes 0-1/1000");
    expect(piece.headers.get("content-length")).toBe("2");
    expect(piece.headers.get("content-type")).toBe("video/mp4");
    expect([...new Uint8Array(await piece.arrayBuffer())]).toEqual([0, 1]);
    const tail = await ask({ range: "bytes=998-" });
    expect([...new Uint8Array(await tail.arrayBuffer())]).toEqual([998 % 251, 999 % 251]);
    const whole = await ask();
    expect(whole.status).toBe(200);
    expect(whole.headers.get("accept-ranges")).toBe("bytes");
    expect(whole.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect((await whole.arrayBuffer()).byteLength).toBe(1000);
    // a head: the same, with nothing in it
    const head = await ask({ range: "bytes=0-9" }, "HEAD");
    expect([head.status, head.headers.get("content-length"), (await head.arrayBuffer()).byteLength]).toEqual([206, "10", 0]);
  });

  it("says when the piece isn't there, the film isn't there, or it's asked for in a way it isn't read", async () => {
    const past = await ask({ range: "bytes=1000-1001" });
    expect([past.status, past.headers.get("content-range")]).toEqual([416, "bytes */1000"]);
    const other = new URL("https://changle.ca/tuan/assets/media/none-ABCD1234.mp4");
    expect((await serveMedia(new Request(other), files, other)).status).toBe(404);
    expect((await ask({}, "POST")).status).toBe(405);
  });
});
