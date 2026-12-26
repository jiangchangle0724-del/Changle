import { describe, expect, it } from "vitest";
import { TITLE_MAX } from "../src/engine/offer";
import { vancouverTime } from "../src/engine/time";
import { autoTitle, isAutoTitle } from "../src/engine/title";

const closes = vancouverTime("2026-12-31", 20);
describe("autoTitle", () => {
  it("one good, several, one with options, and the day it closes", () => {
    expect(autoTitle(["红烧狮子头"], closes, "zh")).toBe("红烧狮子头 · 12月31日截单");
    expect(autoTitle(["红烧狮子头", "梅菜扣肉", "手工水饺"], closes, "zh")).toBe("红烧狮子头等 3 样 · 12月31日截单");
    expect(autoTitle(["手工水饺", "手工水饺 ", "手工水饺"], closes, "zh")).toBe("手工水饺 · 12月31日截单");
    expect(autoTitle(["Meatballs", "Dumplings"], closes, "en")).toBe("Meatballs and 1 more · order by Dec 31");
    expect(autoTitle(["Meatballs"], null, "en")).toBe("Meatballs");
    expect(autoTitle([], closes, "zh")).toBe("");
    expect(autoTitle([" "], closes, "zh")).toBe("");
  });
  it("fits a title, however long the first good's name", () => {
    for (const lang of ["zh", "en"] as const) expect(autoTitle(["很".repeat(60), "b", "c"], closes, lang).length).toBeLessThanOrEqual(TITLE_MAX);
    expect(autoTitle(["👨‍👩‍👧‍👦".repeat(20)], closes, "zh")).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
  });
  it("is known again, in either language, and somebody's own words aren't taken for one", () => {
    const goods = ["红烧狮子头", "梅菜扣肉"];
    expect(isAutoTitle("红烧狮子头等 2 样 · 12月31日截单", goods, closes)).toBe(true);
    expect(isAutoTitle("红烧狮子头 and 1 more · order by Dec 31", goods, closes)).toBe(true);
    expect(isAutoTitle("周末狮子头 · 周六取", goods, closes)).toBe(false);
    expect(isAutoTitle("", [], closes)).toBe(true);
  });
});
