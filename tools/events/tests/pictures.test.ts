// An event's picture, lighter where its host makes smaller ones (src/pictures.ts). The addresses are
// the published list's on 10 December 2026.
import { describe, expect, it } from "vitest";
import evergreen from "./fixtures/tribe/evergreen-2026-11-29.json?raw";
import { esc } from "../src/labels";
import { imgSrc, lighter } from "../src/pictures";
import { SOURCE_BY_ID } from "../src/sources";
import { fromVan } from "../src/time";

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

  it("any other picture as it is", () => {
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
    expect(imgSrc("https://img.example/a&b.jpg", esc)).toBe('src="https://img.example/a&#38;b.jpg"');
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
