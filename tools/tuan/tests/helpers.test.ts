// 店员账号 (src/engine/helpers.ts): the rules alone. No database, no network.
import { describe, expect, it } from "vitest";
import { HELPERS_MAX, readRights, rightForMove, helperShut } from "../src/engine/helpers";
import { readEmail } from "../src/engine/shop";

describe("a shop's helpers", () => {
  it("keeps known rights once in order, including an empty selection", () => {
    expect(readRights(["people", "unknown", "goods", "people", "handle"])).toEqual(["handle", "goods", "people"]);
    expect(readRights([])).toEqual([]);
    for (const bad of ["handle", null, undefined, {}, ["handle", 1], [null]]) expect(readRights(bad)).toBeNull();
  });

  it("separates handling orders from cancelling and rejects unknown moves", () => {
    for (const move of ["confirm", "paid", "picked", "weigh", "track"]) expect(rightForMove(move)).toBe("handle");
    expect(rightForMove("cancel")).toBe("cancel");
    for (const move of ["refund", "", "toString"]) expect(rightForMove(move)).toBeNull();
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
