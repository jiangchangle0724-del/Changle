import { describe, expect, it } from "vitest";
import { PERMITS, PERMIT_GROUPS, permitChoices, readPermitKinds, readPermits, type Permits } from "../src/engine/permits";

describe("许可和证书", () => {
  it("lists each known kind once in group order and refuses unknown kinds", () => {
    expect(Object.values(PERMIT_GROUPS).flat()).toEqual(PERMITS);
    expect(readPermitKinds([...PERMITS].reverse().concat("health"))).toEqual(PERMITS);
    expect(readPermitKinds([])).toEqual([]);
    for (const kinds of [null, "health", ["health", "unknown"], [1]]) expect(readPermitKinds(kinds)).toBeNull();
  });

  it("keeps the original time until the kinds or numbers change and clears it on removal", () => {
    const permits: Permits = { kinds: ["health", "foodsafe"], at: 100 };
    const old = { permits, permit: "123" };
    expect(readPermits(["foodsafe", "health", "health"], "123", old, false, 200)).toEqual(permits);
    expect(readPermits(undefined, "456", old, "true", 200)).toBe("vouch");
    expect(readPermits(["health"], "123", old, false, 200)).toBe("vouch");
    expect(readPermits([], "123", old, true, 200)).toEqual({ kinds: [], at: 200 });
    expect(readPermits([], "", old, false, 200)).toEqual({ kinds: [], at: 0 });
  });
});

describe("T63 04 permits by shop", () => {
  it("keeps selections visible and counts only the remaining permits", () => {
    const { food, farm } = PERMIT_GROUPS;
    for (const [kind, first] of [["kitchen", food], ["bakery", food], ["farm", farm], ["other", ["business", "cosmetic", "other"]]] as const) {
      const chosen = ["health", "bees", "business"] as const;
      const { visible, more } = permitChoices(kind, chosen);
      expect(visible.slice(0, first.length)).toEqual(first);
      expect(visible).toEqual(expect.arrayContaining([...chosen]));
      expect([...visible, ...more].sort()).toEqual([...PERMITS].sort());
    }
    expect(permitChoices("kitchen", []).more).toHaveLength(9);
    expect(permitChoices("kitchen", PERMITS).more).toHaveLength(0);
  });

  it("asks a hall and a salon about their own first, and has the rest behind (T106)", () => {
    expect(permitChoices("play", []).visible).toEqual(["business", "liquor", "health", "other"]);
    expect(permitChoices("salon", []).visible).toEqual(["business", "personal", "other"]);
    expect(permitChoices("handmade", []).visible).toEqual(["business", "cosmetic", "other"]);
    for (const kind of ["play", "salon", "handmade"] as const) {
      const { visible, more } = permitChoices(kind, []);
      expect([...visible, ...more].sort()).toEqual([...PERMITS].sort());
    }
  });
});
