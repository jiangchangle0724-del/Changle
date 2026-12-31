// Vancouver time. B.C. has kept daylight time all year since 8 March 2026 (UTC-7, "Pacific time"):
// the clocks did not go back on 1 November 2026. Times come from the time-zone database, never a
// fixed offset, so the last change (2 November 2025) still reads right too.
import { describe, expect, it } from "vitest";
import { bookedAllDay, addDays, fromVan, nightsEnd, vanIso, vanParts, windowOf } from "../src/time";

describe("Vancouver time", () => {
  it("writes an instant with the offset in force that day", () => {
    expect(vanIso(Date.parse("2026-10-31T19:00:00Z"))).toBe("2026-10-31T12:00:00-07:00");
    expect(vanIso(Date.parse("2026-11-02T03:30:00Z"))).toBe("2026-11-01T20:30:00-07:00");
    expect(vanIso(Date.parse("2026-01-15T20:00:00Z"))).toBe("2026-01-15T12:00:00-08:00");
  });
  it("reads wall-clock time, before and after B.C. stopped changing the clocks", () => {
    expect(fromVan("2026-11-01T10:15")).toBe(Date.parse("2026-11-01T17:15:00Z"));
    expect(fromVan("2026-12-20T10:15")).toBe(Date.parse("2026-12-20T17:15:00Z"));
    expect(fromVan("2025-12-20T10:15")).toBe(Date.parse("2025-12-20T18:15:00Z"));
    // 01:30 happened twice on 2 November 2025: the first one (still summer time)
    expect(fromVan("2025-11-02T01:30")).toBe(Date.parse("2025-11-02T08:30:00Z"));
  });
  it("one of 13:00 and 14:00 UTC is 06:00 in Vancouver, whatever the rules", () => {
    for (const day of ["2025-07-01", "2025-12-01", "2026-11-02", "2027-01-15"]) {
      const hours = [13, 14].map((h) => vanParts(Date.parse(`${day}T${h}:00:00Z`)).hour);
      expect(hours.filter((h) => h === 6)).toHaveLength(1);
    }
  });
  it("a run's window is its day and the 13 after, in local time", () => {
    const w = windowOf("2026-10-31");
    expect(w.to).toBe("2026-11-13");
    expect(w.fromMs).toBe(Date.parse("2026-10-31T07:00:00Z"));
    expect(w.toMs).toBe(Date.parse("2026-11-14T07:00:00Z"));
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("a place booked from morning till night", () => {
  it("is a day, not hours (the PNE's Goldeneyes, 12 January 2027)", () => {
    const booked = (start: string, end: string | null, allDay = false) => bookedAllDay({ start, end, allDay });
    expect(booked("2027-01-12T07:00:00-07:00", "2027-01-12T22:00:00-07:00")).toBe(true);
    // their other games; a plunge open all day; a sale from nine; a run of days; days without hours
    for (const [a, b, c] of [
      ["2027-01-05T19:30:00-07:00", "2027-01-05T22:30:00-07:00"],
      ["2027-01-01T08:45:00-07:00", "2027-01-01T22:00:00-07:00"],
      ["2027-01-09T09:00:00-07:00", "2027-01-09T16:00:00-07:00"],
      ["2027-01-08T07:00:00-07:00", "2027-01-10T19:00:00-07:00"],
      ["2027-01-12", "2027-01-12", true],
      ["2027-01-12T07:00:00-07:00", null],
    ] as [string, string | null, boolean?][])
      expect(booked(a, b, c)).toBe(false);
  });
});

describe("an end that can't be the night's", () => {
  const end = (start: string, to: string | null, category: string | null = null, allDay = false) => nightsEnd({ start, end: to, allDay, category });
  it("a month typed wrong is the morning after; a club's night a day long has no end said", () => {
    expect(end("2026-12-31T21:30:00-07:00", "2027-01-31T00:30:00-07:00")).toBe("2027-01-01T00:30:00-07:00");
    expect(end("2026-12-26T22:00:00-07:00", "2026-12-27T23:00:00-07:00", "nightlife")).toBeNull();
  });
  it("a show's end typed a day late is the same evening's", () => {
    expect(end("2027-01-07T19:30:00-07:00", "2027-01-08T20:45:00-07:00", "shows")).toBe("2027-01-07T20:45:00-07:00");
    expect(end("2027-01-07T20:00:00-07:00", "2027-01-08T23:30:00-07:00", "concerts")).toBe("2027-01-07T23:30:00-07:00");
  });
  it("the rest stays: a night, a night of lights for weeks, a weekend's fair, days without hours", () => {
    for (const [a, b, c, d] of [
      ["2026-12-18T18:00:00-07:00", "2026-12-19T21:00:00-07:00", "festivals", false],
      ["2026-12-18T19:00:00-07:00", "2026-12-19T19:00:00-07:00", "shows", false],
      ["2026-12-18T14:00:00-07:00", "2026-12-19T16:00:00-07:00", "shows", false],
      ["2026-12-18T19:00:00-07:00", "2026-12-20T21:00:00-07:00", "shows", false],
      ["2026-12-31T23:00:00-07:00", "2027-01-01T08:00:00-07:00", "nightlife", false],
      ["2026-11-08T17:45:00-07:00", "2026-12-31T21:15:00-07:00", "arts", false],
      ["2026-12-18T18:00:00-07:00", "2026-12-20T16:00:00-07:00", "festivals", false],
      ["2026-12-11", "2026-12-31", "festivals", true],
      ["2026-12-11T19:00:00-07:00", null, "concerts", false],
    ] as [string, string | null, string, boolean][])
      expect(end(a, b, c, d)).toBe(b);
  });
});
