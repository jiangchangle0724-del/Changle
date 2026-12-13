import { describe, expect, it } from "vitest";
import { SLUG_RE } from "../src/engine/ids";
import { suggestSlug } from "../src/engine/slug";

describe("suggestSlug", () => {
  it("joins Latin words and digits, including in mixed names", () => {
    expect(suggestSlug("  Café & Bakes  24! ", "bakery")).toBe("cafe-bakes-24");
    expect(suggestSlug("小林的Weekend 烘焙 Studio", "bakery")).toBe("weekend-studio");
  });

  it("uses the kind and a repeatable code for Chinese names", () => {
    const slug = suggestSlug("周末烘焙", "bakery");
    expect(slug).toMatch(/^bakery-[a-z0-9]{4}$/);
    expect(suggestSlug("周末烘焙", "bakery")).toBe(slug);
    expect(suggestSlug("周三烘焙", "bakery")).not.toBe(slug);
  });

  it("keeps short and cut-off links valid, including when links are taken", () => {
    for (const name of ["A", "99", "𠮷", "x".repeat(29) + " bakes", "Weekend ".repeat(12)]) {
      const slug = suggestSlug(name, "bakery");
      const taken = new Set([slug]);
      taken.add(suggestSlug(name, "bakery", taken));
      expect(taken.size).toBe(2);
      const next = suggestSlug(name, "bakery", taken);
      expect(taken.has(next)).toBe(false);
      for (const link of [...taken, next]) {
        expect(link).toMatch(SLUG_RE);
        expect(link.length).toBeGreaterThanOrEqual(3);
        expect(link.length).toBeLessThanOrEqual(30);
      }
    }
  });
});
