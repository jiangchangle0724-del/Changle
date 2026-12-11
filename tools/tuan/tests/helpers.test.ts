// 店员账号 (src/engine/helpers.ts): the rules alone. No database, no network.
import { describe, expect, it } from "vitest";
import { HELPERS_MAX, helperMay, helperShut } from "../src/engine/helpers";
import { readEmail } from "../src/engine/shop";

describe("a shop's helpers", () => {
  it("may confirm an order, mark it paid and handed over, weigh it and give its tracking number; nothing else", () => {
    for (const move of ["confirm", "paid", "picked", "weigh", "track"]) expect(helperMay(move)).toBe(true);
    for (const move of ["cancel", "refund", "", undefined, null, 1, { do: "confirm" }]) expect(helperMay(move)).toBe(false);
  });

  it("are added by an account's email, as accounts keep it", () => {
    expect(readEmail("  Chen.Li@Example.COM ")).toBe("chen.li@example.com");
    for (const bad of ["", "chen", "chen@", "@example.com", "chen@example", "chen li@example.com", 7, null, undefined]) expect(readEmail(bad)).toBeNull();
  });

  it("can't be an account that runs the shop already, and a shop has only so many", () => {
    const full = ["leader@example.com"];
    expect(helperShut("leader@example.com", full, [])).toBe("helper");
    expect(helperShut("chen@example.com", full, [])).toBeNull();
    const ten = Array.from({ length: HELPERS_MAX }, (_, n) => `h${n}@example.com`);
    expect(helperShut("chen@example.com", full, ten)).toBe("helpers");
    // (one that's a helper already: nothing to refuse, nothing changes)
    expect(helperShut("h3@example.com", full, ten)).toBeNull();
    expect(helperShut("chen@example.com", full, ten.slice(1))).toBeNull();
  });
});
