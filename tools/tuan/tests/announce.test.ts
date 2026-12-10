// 店铺公告 (src/engine/announce.ts): a notice as it's sent, as it's kept, and whether it hangs now.
import { describe, expect, it } from "vitest";
import { ANNOUNCE_MAX, announcedNow, announcementIn, readAnnouncement } from "../src/engine/announce";
import { vancouverTime } from "../src/engine/time";

// noon on 10 December 2026, Vancouver's
const NOW = vancouverTime("2026-12-10", 12);

describe("店铺公告", () => {
  it("a notice says something, tidily, and may have a last day from today to a year on", () => {
    expect(readAnnouncement({ text: "  本周六休息 \n\n\n 周日照常 ", until: "2026-12-13" }, NOW)).toEqual({ text: "本周六休息\n\n周日照常", until: "2026-12-13" });
    expect(readAnnouncement({ text: "车厘子到了" }, NOW)).toEqual({ text: "车厘子到了", until: null });
    expect(readAnnouncement({ text: "车厘子到了", until: "" }, NOW)).toEqual({ text: "车厘子到了", until: null });
    expect(readAnnouncement({ text: "今天截单", until: "2026-12-10" }, NOW)).toEqual({ text: "今天截单", until: "2026-12-10" });
    expect(readAnnouncement({ text: "字".repeat(ANNOUNCE_MAX + 20) }, NOW)).toMatchObject({ text: "字".repeat(ANNOUNCE_MAX) });
    // none: taken down
    for (const none of [null, undefined, ""]) expect(readAnnouncement(none, NOW)).toBeNull();
    for (const bad of [[], "休息", { text: "  " }, { until: "2026-12-13" }, { text: "休息", until: "2026-12-09" }, { text: "休息", until: "2028-01-01" }, { text: "休息", until: "2026-02-30" }, { text: "休息", until: "12/13" }, { text: "休息", until: 20261213 }])
      expect(readAnnouncement(bad, NOW), JSON.stringify(bad)).toBe("bad");
  });

  it("as it's kept: what it says and its last day, whenever that was; nothing from what isn't one", () => {
    expect(announcementIn('{"text":"本周六休息","until":"2026-01-03"}')).toEqual({ text: "本周六休息", until: "2026-01-03" });
    expect(announcementIn('{"text":"本周六休息","until":null}')).toEqual({ text: "本周六休息", until: null });
    expect(announcementIn('{"text":"本周六休息","until":"soon"}')).toEqual({ text: "本周六休息", until: null });
    for (const none of ["", null, "not json", '{"text":""}', "null", "[]"]) expect(announcementIn(none)).toBeNull();
  });

  it("it hangs through its last day in Vancouver, and no longer", () => {
    const notice = { text: "本周六休息", until: "2026-12-12" };
    expect(announcedNow(notice, vancouverTime("2026-12-10", 9))).toEqual(notice);
    expect(announcedNow(notice, vancouverTime("2026-12-12", 23, 59))).toEqual(notice);
    expect(announcedNow(notice, vancouverTime("2026-12-13", 0, 1))).toBeNull();
    expect(announcedNow({ text: "车厘子到了", until: null }, vancouverTime("2030-01-01", 0))).toEqual({ text: "车厘子到了", until: null });
    expect(announcedNow(null, NOW)).toBeNull();
    expect(announcedNow(undefined, NOW)).toBeNull();
  });
});
