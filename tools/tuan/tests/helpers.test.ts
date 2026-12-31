// 店员账号 (src/engine/helpers.ts): the rules alone. No database, no network.
import { describe, expect, it } from "vitest";
import { orderDetails, CLERK, HELPERS_MAX, MANAGER, RIGHTS, given, readRights, rightForMove, helperShut } from "../src/engine/helpers";
import { readEmail } from "../src/engine/shop";

describe("helper rights", () => {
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
});

describe("只能给自己有的 (T173)", () => {
  it("whoever has them all gives and takes any", () => {
    expect(given(RIGHTS, CLERK)).toEqual(CLERK);
    expect(given(RIGHTS, ["talk", "goods"], MANAGER)).toEqual(["goods", "talk"]);
    expect(given(RIGHTS, [], MANAGER)).toEqual([]);
  });

  it("a helper gives what they have, and nothing else, whatever is asked", () => {
    expect(given(["handle", "people"], MANAGER)).toEqual(["handle", "people"]);
    expect(given(["people"], CLERK)).toEqual([]);
    expect(given(["handle", "people"], ["customers", "numbers"])).toEqual([]);
  });

  it("what they haven't got stays as it was: they don't take it either", () => {
    expect(given(["handle", "people"], [], ["handle", "customers", "people"])).toEqual(["customers"]);
    expect(given(["handle", "people"], ["handle", "numbers"], ["customers"])).toEqual(["handle", "customers"]);
  });

  it("no way of giving, however often and through whomever, gets anybody a right the givers together haven't got", () => {
    // (every pair of helpers, each giving the other all there is, over and over)
    const sets = Array.from({ length: 2 ** RIGHTS.length }, (_, bits) => RIGHTS.filter((_, at) => bits & (1 << at)));
    for (const one of sets.filter((_, at) => at % 7 === 0))
      for (const two of sets.filter((_, at) => at % 5 === 0)) {
        let [mine, theirs] = [one, two];
        for (let turn = 0; turn < 3; turn++) [mine, theirs] = [given(theirs, RIGHTS, mine), given(mine, RIGHTS, theirs)];
        for (const right of [...mine, ...theirs]) expect(one.includes(right) || two.includes(right)).toBe(true);
      }
  });
});

describe("T41 customer details", () => {
  const buyer = { name: "Test Plum", phone: "6045550107", wechat: "plum_test", address: "7 Test Lane" };
  for (const way of ["pickup", "area", "post", "unknown"] as const) {
    it(`keeps only the details needed for ${way}`, () => {
      const how = way === "pickup" ? "pickup" : "delivery";
      const order = { ...buyer, how } as const;
      const kind = way === "unknown" ? undefined : way === "pickup" ? "area" : way;
      expect(orderDetails(order, "full", [], kind)).toEqual(buyer);
      expect(orderDetails(order, "helper", ["customers"], kind)).toEqual(buyer);
      for (const rights of [[], ["handle"]] as const) {
        expect(orderDetails(order, "helper", rights, kind)).toEqual(
          way === "area" ? { phone: buyer.phone, address: buyer.address } : { tail: "0107" },
        );
      }
    });
  }
});

describe("a shop's helpers", () => {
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
