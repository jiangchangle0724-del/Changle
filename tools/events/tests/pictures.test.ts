// An event's picture, lighter where its host makes smaller ones (src/pictures.ts). The addresses are
// the published list's on 10 December 2026.
import { describe, expect, it } from "vitest";
import evergreen from "./fixtures/tribe/evergreen-2026-11-29.json?raw";
import { esc } from "../src/labels";
import { imgSrc, lighter, PIC_PATH, picKey, smallerPicture, throughUs } from "../src/pictures";
import { SOURCE_BY_ID } from "../src/sources";
import { fromVan } from "../src/time";
import type { PublicEvent, Published } from "../src/types";

describe("a lighter picture", () => {
  it("Showpass: the same picture from its thumbnails' host, fit in 800 x 800, a JPEG", () => {
    expect(lighter("https://doavub8d2uzrx.cloudfront.net/media/images/events/showpass-events/img-banner/de1c12cc-e41.png")).toBe(
      "https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/media/images/events/showpass-events/img-banner/de1c12cc-e41.png",
    );
    expect(lighter("https://doavub8d2uzrx.cloudfront.net/media/images/events/twisted-events/images/738ae54a-6ab.jpg")).toBe(
      "https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/media/images/events/twisted-events/images/738ae54a-6ab.jpg",
    );
  });

  it("Squarespace: its own 750-wide size; one already asked for at a size is left", () => {
    const poster = "https://images.squarespace-cdn.com/content/v1/612098deb3151f3c2ad5c985/1792781032630-TGJCNFV32EVM3ZAMY9N6/fb1920x1080.png";
    expect(lighter(poster)).toBe(`${poster}?format=750w`);
    expect(lighter(`${poster}?format=1500w`)).toBe(`${poster}?format=1500w`);
  });

  it("no other host's own smaller one", () => {
    for (const url of [
      "https://s1.ticketm.net/dam/a/9be/9186d401-bd6e-4a81-ac5c-21d8fcd4a9be_RETINA_PORTRAIT_16_9.jpg",
      "https://vpl.bibliocommons.com/events/uploads/images/full/eff07b154cdc2cd37d36c27cfe3acdaa/storytimes.png",
      "https://images.viff.org/uploads/2026/10/Naza.jpg?resize=600%2C337&gravity",
      "https://doavub8d2uzrx.cloudfront.net.evil.example/media/x.png",
      "https://example.com/doavub8d2uzrx.cloudfront.net/media/x.png",
    ])
      expect(lighter(url)).toBe(url);
  });

  it("in an <img>: the lighter one, and the picture itself to fall back on; one address when there's no lighter", () => {
    // light as it comes, or not another site's over https: as it is
    expect(imgSrc("https://s1.ticketm.net/dam/a/1/x&y_RETINA_PORTRAIT_16_9.jpg", esc)).toBe('src="https://s1.ticketm.net/dam/a/1/x&#38;y_RETINA_PORTRAIT_16_9.jpg"');
    expect(imgSrc("https://changle.ca/go/poster/abc123def", esc)).toBe('src="https://changle.ca/go/poster/abc123def"');
    // another site's with no smaller one of its own: ours (12 December 2026)
    expect(imgSrc("https://img.example/a&b.jpg", esc)).toBe(`src="/go/pic/${picKey("https://img.example/a&b.jpg")}" data-full="https://img.example/a&#38;b.jpg"`);
    expect(imgSrc("https://doavub8d2uzrx.cloudfront.net/media/a.png", esc)).toBe(
      'src="https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/media/a.png" data-full="https://doavub8d2uzrx.cloudfront.net/media/a.png"',
    );
  });
});

describe("The Events Calendar sites' pictures", () => {
  it("are taken at WordPress's 768-wide size when the site lists its sizes (Evergreen's uploads run to 4.4 MB)", async () => {
    const w = { runId: "2026-11-29", fromMs: fromVan("2026-11-29"), toMs: fromVan("2026-12-13") };
    const { events } = await SOURCE_BY_ID.evergreen.parse(evergreen, 0, w);
    const drawing = events.find((e) => e.title === "Life Drawing Artist Sessions 2026")!;
    expect(drawing.imageUrl).toBe("https://evergreenarts.ca/wp-content/uploads/2026/04/Life-Drawing-Artist-Sessions-small-image_KvcE1gD2-1-768x512.tmp");
    // one uploaded smaller than that (284 x 178) has no such size: as uploaded
    expect(events.find((e) => e.title === "2026 CYO Holiday Concert")!.imageUrl).toMatch(/2026-CYO-Holiday-Concert-small-image_4TUe6j48-1\.tmp$/);
    expect(events.filter((e) => /-768x\d+\.\w+$/.test(e.imageUrl ?? "")).length).toBeGreaterThan(15);
  });
});

describe("a picture made smaller here (/go/pic/<name>)", () => {
  const poster = "https://yourlibrary.bibliocommons.com/events/uploads/images/full/0a1b2c3d/winter-reading.png";
  const event = (id: string, imageUrl: string | null) => ({ id, title: id, imageUrl }) as unknown as PublicEvent;
  const pub = { runId: "2026-12-12", events: [event("a", poster), event("b", poster), event("c", "https://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg"), event("d", null)] } as unknown as Published;
  type Asked = { url: string; init: RequestInit<RequestInitCfProperties> | undefined };
  const answering = (make: () => Response, asked: Asked[] = []) =>
    (async (url: string, init?: RequestInit<RequestInitCfProperties>) => {
      asked.push({ url, init });
      return make();
    }) as unknown as typeof fetch;
  const resized = () => new Response("webp bytes", { headers: { "content-type": "image/webp", "cf-resized": "internal=ok/m q=0 n=412 c=75 v=2026.12.1" } });

  it("is for another site's picture that has no smaller one of its own and isn't light already", () => {
    expect(throughUs(poster)).toBe(true);
    expect(throughUs("https://pne.ca/wp-content/uploads/2026/11/winter-fair.png?v=2")).toBe(true);
    for (const url of [
      "https://doavub8d2uzrx.cloudfront.net/media/a.png", // Showpass makes its own
      "https://images.squarespace-cdn.com/content/v1/6/a.png", // Squarespace too
      "https://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg", // 40 KB as it comes
      "https://images.viff.org/uploads/2026/10/Naza.jpg?resize=600%2C337&gravity",
      "https://changle.ca/go/poster/abc123def", // ours already
      "http://img.example/a.jpg", // the page doesn't show one not over https
      "https://img.example/logo.svg",
      "https://img.example/logo.SVG?v=3",
      "data:image/png;base64,AAAA",
      "/go/poster/abc123def",
    ])
      expect(throughUs(url), url).toBe(false);
  });

  it("has a name from its address: the same every day, a different one for another picture, one the route takes", () => {
    expect(picKey(poster)).toBe(picKey(poster));
    expect(picKey(poster)).not.toBe(picKey(`${poster}?v=2`));
    const names = new Set<string>();
    for (let i = 0; i < 5000; i++) names.add(picKey(`https://vpl.bibliocommons.com/events/uploads/images/full/${i}/storytimes.png`));
    expect(names.size).toBe(5000);
    for (const name of names) expect(PIC_PATH.test(`/go/pic/${name}`), name).toBe(true);
    expect(PIC_PATH.exec(`/go/pic/${picKey(poster)}`)?.[1]).toBe(picKey(poster));
    for (const path of ["/go/pic/", "/go/pic/a", "/go/pic/ABC123", "/go/pic/abc/def", "/go/pic/abcdefghijklmno"]) expect(PIC_PATH.test(path), path).toBe(false);
  });

  it("asks Cloudflare for it 800 wide as a WebP and passes that on, kept a week", async () => {
    const asked: Asked[] = [];
    const res = await smallerPicture(pub, picKey(poster), null, answering(resized, asked));
    expect([res.status, res.headers.get("content-type"), res.headers.get("cache-control"), res.headers.get("x-content-type-options")]).toEqual([200, "image/webp", "public, max-age=604800", "nosniff"]);
    expect(await res.text()).toBe("webp bytes");
    expect(asked.map((a) => a.url)).toEqual([poster]);
    expect(asked[0].init?.cf?.image).toEqual({ width: 800, fit: "scale-down", format: "webp", quality: 80, anim: false, metadata: "none" });
  });

  it("only a picture on the list that the pages ask for here", async () => {
    const asked: Asked[] = [];
    const f = answering(resized, asked);
    for (const name of [picKey("https://img.example/anything.png"), picKey("https://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg"), "zz"]) {
      const res = await smallerPicture(pub, name, null, f);
      expect([res.status, res.headers.get("x-go-pic")]).toEqual([404, "unlisted"]);
    }
    expect((await smallerPicture(null, picKey(poster), null, f)).status).toBe(404);
    expect(asked).toEqual([]);
  });

  it("nothing when it isn't resized: resizing off (the picture as it came), an error of the resizer's, the source's refusal, a page", async () => {
    const why = async (make: () => Response) => {
      const res = await smallerPicture(pub, picKey(poster), null, answering(make));
      return [res.status, res.headers.get("x-go-pic"), res.headers.get("cache-control")];
    };
    expect(await why(() => new Response("the png as uploaded", { headers: { "content-type": "image/png" } }))).toEqual([404, "resizing off", "public, max-age=300"]);
    expect(await why(() => new Response("png", { headers: { "content-type": "image/png", "cf-resized": "err=9422" } }))).toEqual([404, "not resized", "public, max-age=300"]);
    expect(await why(() => new Response("no", { status: 403, headers: { "cf-resized": "err=9408" } }))).toEqual([404, "source 403", "public, max-age=300"]);
    expect(await why(() => new Response("<html>", { headers: { "content-type": "text/html", "cf-resized": "internal=ok/- q=0 n=5 c=5" } }))).toEqual([404, "not a picture", "public, max-age=300"]);
    const down = (async () => {
      throw new Error("unreachable");
    }) as unknown as typeof fetch;
    expect((await smallerPicture(pub, picKey(poster), null, down)).headers.get("x-go-pic")).toBe("source unreached");
  });

  it("never for the resizer's own request (no loop)", async () => {
    const asked: Asked[] = [];
    const res = await smallerPicture(pub, picKey(poster), "2.0 image-resizing-proxy", answering(resized, asked));
    expect([res.status, res.headers.get("x-go-pic")]).toEqual([404, "loop"]);
    expect(asked).toEqual([]);
  });
});
