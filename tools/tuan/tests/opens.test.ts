// 定时开团 (src/engine/opens.ts): the rules alone. No database, no network.
import { describe, expect, it } from "vitest";
import { planEdit, type Used } from "../src/engine/edit";
import { readOffer } from "../src/engine/offer";
import { isSoon, opensAfterEdit, opensAhead, opensForNew, opensIcs, OPENS_EARLY_MS } from "../src/engine/opens";
import { isOpen, takeOrder } from "../src/engine/order";
import { opensMessage, shopNewsMessage } from "../src/engine/push";
import { momentText } from "../src/engine/slots";
import { vancouverTime } from "../src/engine/time";
import type { OfferBook } from "../src/engine/types";
import { offerPage, stateOf } from "../src/engine/view";
import { offerDoc, sampleBook } from "./sample";

const NOW = vancouverTime("2026-12-10", 12);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The sample group buy (it closes a day from NOW), put up to open so long from NOW. */
const book = (opensIn: number | null, more: Partial<OfferBook["offer"]> = {}): OfferBook => {
  const b = sampleBook(NOW);
  return { ...b, offer: { ...b.offer, opensAt: opensIn === null ? null : NOW + opensIn, ...more } };
};
const order = { name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: "west", lines: [{ itemId: "rice", qty: 1000 }] };
const NO_USE: Used = { items: new Set(), points: new Set(), rules: new Set() };

describe("a group buy put up ahead", () => {
  it("is soon until its time, then open, with nothing to run in between: the clock alone says which", () => {
    const b = book(2 * HOUR);
    expect([isSoon(b.offer, NOW), isOpen(b, NOW), stateOf(b, NOW)]).toEqual([true, false, "soon"]);
    expect([isSoon(b.offer, NOW + 2 * HOUR - 1), stateOf(b, NOW + 2 * HOUR - 1)]).toEqual([true, "soon"]);
    expect([isSoon(b.offer, NOW + 2 * HOUR), isOpen(b, NOW + 2 * HOUR), stateOf(b, NOW + 2 * HOUR)]).toEqual([false, true, "open"]);
    expect(stateOf(b, NOW + DAY)).toBe("closed");
    // one with no opening time is as before
    expect([isSoon(book(null).offer, NOW), stateOf(book(null), NOW)]).toEqual([false, "open"]);
    expect(stateOf(sampleBook(NOW), NOW)).toBe("open");
  });

  it("isn't soon when it was closed by hand, is a draft, or its shop isn't taking orders", () => {
    expect([isSoon(book(HOUR, { status: "closed" }).offer, NOW), stateOf(book(HOUR, { status: "closed" }), NOW)]).toEqual([false, "closed"]);
    expect(isSoon(book(HOUR, { status: "draft" }).offer, NOW)).toBe(false);
    const paused = book(HOUR);
    paused.shop = { ...paused.shop, status: "paused" };
    expect(stateOf(paused, NOW)).toBe("paused");
  });

  it("takes no order before its time, and takes one from it", () => {
    const b = book(HOUR);
    expect(takeOrder(order, b, NOW)).toMatchObject({ ok: false, error: "closed" });
    expect(takeOrder(order, b, NOW + HOUR - 1)).toMatchObject({ ok: false, error: "closed" });
    expect(takeOrder(order, b, NOW + HOUR).ok).toBe(true);
  });

  it("shows its goods and prices, and its opening time only while that's ahead", () => {
    const b = book(HOUR);
    const soon = offerPage(b, [], NOW);
    expect(soon.offer).toMatchObject({ state: "soon", opensAt: NOW + HOUR, closesAt: NOW + DAY });
    expect(soon.items.map((item) => item.price)).toEqual([3800, 2250, 880, 1350, 1699]);
    expect(offerPage(b, [], NOW + HOUR).offer).toMatchObject({ state: "open", opensAt: null });
    expect([opensAhead(b.offer, NOW), opensAhead(b.offer, NOW + HOUR), opensAhead(book(null).offer, NOW)]).toEqual([NOW + HOUR, null, null]);
  });
});

describe("the opening time a merchant sends", () => {
  const doc = (more: Record<string, unknown>) => readOffer({ ...offerDoc(NOW + DAY), ...more }, NOW);

  it("is none, or a whole moment before the closing time", () => {
    expect(doc({})).toMatchObject({ ok: true, offer: { opensAt: null } });
    expect(doc({ opensAt: null })).toMatchObject({ ok: true, offer: { opensAt: null } });
    expect(doc({ opensAt: NOW + HOUR })).toMatchObject({ ok: true, offer: { opensAt: NOW + HOUR } });
    // (one already past is read: it just means open)
    expect(doc({ opensAt: NOW - HOUR })).toMatchObject({ ok: true, offer: { opensAt: NOW - HOUR } });
    for (const bad of [NOW + DAY, NOW + 2 * DAY, -1, 1.5, "tomorrow", true]) expect(doc({ opensAt: bad })).toEqual({ ok: false, error: "opens" });
  });

  it("is kept for a new group buy only while it's ahead", () => {
    expect([opensForNew(null, NOW), opensForNew(NOW + 1, NOW), opensForNew(NOW, NOW), opensForNew(NOW - HOUR, NOW)]).toEqual([null, NOW + 1, null, null]);
  });

  it("can change until it comes: another time, or none (which opens it now, and is kept as now so its phones still hear)", () => {
    const soon = { status: "open" as const, opensAt: NOW + HOUR };
    expect(opensAfterEdit(soon, NOW + 3 * HOUR, NOW)).toBe(NOW + 3 * HOUR);
    expect(opensAfterEdit(soon, NOW + HOUR, NOW)).toBe(NOW + HOUR);
    expect(opensAfterEdit(soon, null, NOW)).toBe(NOW);
    expect(opensAfterEdit(soon, NOW - HOUR, NOW)).toBe(NOW);
    // closed by hand before its time: the same
    expect(opensAfterEdit({ status: "closed", opensAt: NOW + HOUR }, null, NOW)).toBe(NOW);
  });

  it("stays as it was once the group buy has opened, whatever is sent", () => {
    for (const was of [{ status: "open" as const, opensAt: null }, { status: "open" as const, opensAt: NOW - HOUR }, { status: "open" as const, opensAt: NOW }, { status: "closed" as const, opensAt: NOW - HOUR }, { status: "open" as const }]) {
      for (const sent of [null, NOW + HOUR, NOW - 2 * HOUR]) expect(opensAfterEdit(was, sent, NOW)).toBe(was.opensAt ?? null);
    }
  });

  it("is a draft's to set as it likes: a time ahead, or none", () => {
    for (const opensAt of [null, NOW + HOUR, NOW - HOUR]) {
      const draft = { status: "draft" as const, opensAt };
      expect([opensAfterEdit(draft, NOW + 2 * HOUR, NOW), opensAfterEdit(draft, null, NOW), opensAfterEdit(draft, NOW - 1, NOW)]).toEqual([NOW + 2 * HOUR, null, null]);
    }
  });

  it("goes through a change to the group buy by those rules", () => {
    const parts = (b: OfferBook) => ({ title: b.offer.title, note: "", closesAt: b.offer.closesAt, roster: "names", items: b.items.map(({ sold: _sold, ...item }) => item), points: b.points, rules: b.rules, deals: [] });
    const soon = book(HOUR);
    expect(planEdit(soon, NO_USE, { ...parts(soon), opensAt: NOW + 2 * HOUR }, NOW)).toMatchObject({ ok: true, edit: { opensAt: NOW + 2 * HOUR } });
    expect(planEdit(soon, NO_USE, { ...parts(soon), opensAt: null }, NOW)).toMatchObject({ ok: true, edit: { opensAt: NOW } });
    expect(planEdit(soon, NO_USE, { ...parts(soon), opensAt: soon.offer.closesAt }, NOW)).toEqual({ ok: false, error: "opens" });
    const opened = book(-HOUR);
    expect(planEdit(opened, NO_USE, { ...parts(opened), opensAt: NOW + 2 * HOUR }, NOW)).toMatchObject({ ok: true, edit: { opensAt: NOW - HOUR } });
    const atOnce = book(null);
    expect(planEdit(atOnce, NO_USE, { ...parts(atOnce), opensAt: NOW + 2 * HOUR }, NOW)).toMatchObject({ ok: true, edit: { opensAt: null } });
  });
});

describe("what a phone is told", () => {
  const offer = { id: "aaaa2222", title: "周六草莓团", opensAt: vancouverTime("2026-12-12", 10), closesAt: vancouverTime("2026-12-13", 20) };

  it("says a moment with its day on Vancouver's clock", () => {
    expect(momentText(offer.opensAt, "zh")).toBe("12月12日 周六 10:00");
    expect(momentText(offer.opensAt, "en")).toBe("Sat Dec 12, 10:00");
  });

  it("that it opened, with its shop and when it closes; or, from the run just before, when it opens", () => {
    expect(opensMessage("zh", offer, "大米团", offer.opensAt)).toEqual({ t: "开团了：周六草莓团", b: "大米团 · 截单 12月13日 周日 20:00", u: "/tuan/t/aaaa2222", g: "opens-aaaa2222" });
    expect(opensMessage("en", offer, "大米团", offer.opensAt + 60_000)).toEqual({ t: "Open now: 周六草莓团", b: "大米团 · closes Sun Dec 13, 20:00", u: "/tuan/t/aaaa2222", g: "opens-aaaa2222" });
    expect(opensMessage("zh", offer, "大米团", offer.opensAt - OPENS_EARLY_MS).t).toBe("10:00 开团：周六草莓团");
    expect(opensMessage("en", offer, "大米团", offer.opensAt - 1).t).toBe("Opens at 10:00: 周六草莓团");
  });

  it("of a group buy a kept shop put up ahead: that it's coming, and when it opens", () => {
    const news = { slug: "rice", name: "大米团", offers: [{ id: "aaaa2222", title: "周六草莓团", opensAt: offer.opensAt }], goods: [] };
    expect(shopNewsMessage("zh", news)).toEqual({ t: "你收藏的店有新团预告", b: "大米团 · 周六草莓团 · 12月12日 周六 10:00 开团", u: "/tuan/t/aaaa2222", g: "shop-rice" });
    expect(shopNewsMessage("en", news)).toMatchObject({ t: "A shop you kept has a group buy coming", b: "大米团 · 周六草莓团 · opens Sat Dec 12, 10:00" });
    // one taking orders already is said as before
    expect(shopNewsMessage("zh", { ...news, offers: [{ id: "aaaa2222", title: "周六草莓团", opensAt: null }] }).t).toBe("你收藏的店开新团了");
    expect(shopNewsMessage("zh", { ...news, offers: [{ id: "aaaa2222", title: "周六草莓团" }] }).t).toBe("你收藏的店开新团了");
  });
});

describe("加到日历", () => {
  const event = { id: "aaaa2222", title: "周六草莓团", shop: "大米团（测试）", opensAt: Date.UTC(2026, 11, 12, 17, 0), closesAt: Date.UTC(2026, 11, 14, 3, 0), url: "https://changle.ca/tuan/t/aaaa2222" };
  const unfolded = (file: string) => file.replace(/\r\n /g, "").split("\r\n");

  it("is one event at the opening, half an hour long, named for the group buy and its shop, with its page and an alert five minutes before", () => {
    const file = opensIcs(event, "zh", Date.UTC(2026, 11, 10, 20, 0));
    expect(unfolded(file)).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//changle.ca//Van Finds//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      "UID:opens-aaaa2222@changle.ca",
      "DTSTAMP:20261210T200000Z",
      "DTSTART:20261212T170000Z",
      "DTEND:20261212T173000Z",
      "SUMMARY:开团：周六草莓团（大米团（测试））",
      "DESCRIPTION:到点就能下单：https://changle.ca/tuan/t/aaaa2222",
      "URL:https://changle.ca/tuan/t/aaaa2222",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:开团：周六草莓团（大米团（测试））",
      "TRIGGER:-PT5M",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
    expect(unfolded(opensIcs(event, "en", 0))).toContain("SUMMARY:Opens: 周六草莓团 (大米团（测试）)");
  });

  it("ends when the group buy closes, if that's within the half hour", () => {
    const short = unfolded(opensIcs({ ...event, closesAt: event.opensAt + 10 * 60_000 }, "zh", 0));
    expect(short).toContain("DTEND:20261212T171000Z");
  });

  it("keeps each line within 75 bytes, never cutting a character in two, and escapes what a calendar reads as its own", () => {
    const long = { ...event, title: "超长的团名，有逗号, 分号; 反斜杠\\ 和\n换行" + "很长".repeat(40) };
    const file = opensIcs(long, "zh", 0);
    const bytes = (line: string) => new TextEncoder().encode(line).length;
    for (const line of file.split("\r\n")) expect(bytes(line)).toBeLessThanOrEqual(75);
    expect(file.includes("�")).toBe(false);
    const summary = unfolded(file).find((line) => line.startsWith("SUMMARY:"))!;
    expect(summary).toBe(`SUMMARY:开团：超长的团名，有逗号\\, 分号\\; 反斜杠\\\\ 和\\n换行${"很长".repeat(40)}（大米团（测试））`);
  });
});
