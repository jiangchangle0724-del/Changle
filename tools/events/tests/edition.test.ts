// The published list as the pages read it (src/edition.ts): made when it's published, one a language,
// and the pages the same from it as from the list itself.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { editionOf, editionText, editionTimes, keepEdition, PICS_KEY, readEdition } from "../src/edition";
import { deckFile, renderEventPage, renderPage } from "../src/hub";
import { LIVE_KEY } from "../src/publish";
import type { Published } from "../src/types";
import type { Deck } from "../src/view/ev";
import worker from "../src/worker";
import { ev } from "./made";

const now = Date.parse("2026-12-23T18:30:00-07:00");
const events = [
  { id: "rio-theatre:1", title: "Tokyo Godfathers", titleZh: "东京教父", start: "2026-12-23T19:15:00-07:00", sourceName: "Rio Theatre", imageUrl: "https://riotheatre.ca/a.jpg" },
  { id: "fox-cabaret:2", title: "NEW YEAR'S EVE AT THE FOX", titleZh: null, start: "2026-12-31T21:00:00-07:00", sourceName: "Fox Cabaret" },
  { id: "surrey-library:3", title: "Craft 'N' Yarn", titleZh: null, start: "2026-12-22T18:00:00-07:00", end: "2026-12-22T20:30:00-07:00", sourceName: "Surrey Libraries" },
].map(ev);
const pub: Published = { runId: "2026-12-23", generatedAt: "2026-12-23T13:31:00.000Z", from: "2026-12-23", to: "2027-01-05", count: events.length, events };

const ask = async (path: string) => {
  const res = await worker.fetch(new Request(`https://changle.ca${path}`) as Request<unknown, IncomingRequestCfProperties>, env);
  return { status: res.status, text: await res.text() };
};

describe("the list's editions", () => {
  beforeEach(async () => {
    for (const key of [LIVE_KEY, "events:zh", "events:en", PICS_KEY]) await env.CACHE.delete(key);
  });

  it("one a language: each event as the pages show it, whose it is, and the sources by the names people use", () => {
    const zh = editionOf(pub, "zh");
    expect(zh).toMatchObject({ at: pub.generatedAt, runId: pub.runId, from: pub.from, to: pub.to, count: 3, sources: ["Rio 影剧院", "Fox Cabaret", "素里公共图书馆"] });
    expect(zh.evs[0]).toMatchObject({ t: "东京教父", o: "Tokyo Godfathers", n: "Rio 影剧院" });
    // a name its organizer shouted, said quietly; the library's marked as one
    expect(editionOf(pub, "en").evs.map((e) => [e.t, e.lib])).toEqual([["Tokyo Godfathers", undefined], ["New Year's Eve at the Fox", undefined], ["Craft 'N' Yarn", 1]]);
    // somebody else's at a library is with the libraries' own; Library Square is a pub
    const at = (venue: string) => editionOf({ ...pub, events: [{ ...events[0], id: "eventbrite:4", venue }] }, "en").evs[0].lib;
    expect([at("Surrey Libraries - Semiahmoo Branch"), at("New Westminster Public Library"), at("Library Square Pub"), at("Rio Theatre")]).toEqual([1, 1, undefined, undefined]);
  });

  it("the pages come out the same from it as from the list", () => {
    for (const lang of ["zh", "en"] as const) {
      for (const query of ["", "day=2026-12-31", "day=weekend", "q=tokyo"]) expect(renderPage(editionOf(pub, lang), new URLSearchParams(query), lang, now)).toBe(renderPage(pub, new URLSearchParams(query), lang, now));
      const slug = editionOf(pub, lang).evs[1].s;
      expect(renderEventPage(editionOf(pub, lang), slug, lang, now)).toEqual(renderEventPage(pub, slug, lang, now));
    }
  });

  it("kept beside the list, and served: the page, the phone's file with the weather put in front, the pictures' names", async () => {
    await keepEdition(env, "zh", JSON.stringify(pub));
    await keepEdition(env, "en", JSON.stringify(pub));
    // (the list itself isn't there: nothing a reader asks for needs it)
    expect(await readEdition(env, "zh")).toEqual(editionOf(pub, "zh"));
    const file = JSON.parse(deckFile((await editionText(env, "en"))!, { fetchedAt: "", days: { "2026-12-24": { kind: "rain", lo: 3, hi: 7 } } } as never)) as Deck;
    expect(file).toMatchObject({ at: pub.generatedAt, from: pub.from, to: pub.to, days: { "2026-12-24": { k: "rain", lo: 3, hi: 7 } } });
    expect(file.evs).toHaveLength(3);
    const deck = await ask("/go/api/deck?lang=en");
    expect(deck.status).toBe(200);
    expect((JSON.parse(deck.text) as Deck).evs).toEqual(editionOf(pub, "en").evs);
    expect((await ask("/go/?lang=zh")).text).toContain("玩什么");
    expect(Object.values((await env.CACHE.get<Record<string, string>>(PICS_KEY, "json"))!)).toEqual(["https://riotheatre.ca/a.jpg"]);
    // which list each is of, for the daily check (src/health.ts)
    expect(await editionTimes(env)).toEqual({ zh: pub.generatedAt, en: pub.generatedAt });
  });

  it("before there is one (a list published before there were editions), made from the list; before there's a list, not ready", async () => {
    expect((await ask("/go/api/deck?lang=zh")).status).toBe(503);
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    const deck = await ask("/go/api/deck?lang=zh");
    expect(deck.status).toBe(200);
    expect((JSON.parse(deck.text) as Deck).evs).toEqual(editionOf(pub, "zh").evs);
  });
});
