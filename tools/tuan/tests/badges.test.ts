// 勋章 (T75; src/engine/badges.ts): what earns each level, for a shop and for a buyer.
import { describe, expect, it } from "vitest";
import { badgeScore, buyerBadges, healthOf, shopBadges, type ShopFacts } from "../src/engine/badges";

const none: ShopFacts = { health: 0, sales: 0, orders: 0, visits: 0, made: 0, books: false, makes: false, goods: 0, pictured: 0, stars: null, reviews: 0, usual: null, answered: 0, regulars: 0, days: 0 };
const level = (facts: Partial<ShopFacts>, id: string) => shopBadges({ ...none, ...facts }).find((badge) => badge.id === id)!;

describe("卫生许可", () => {
  it("is registered with a health permit and its number, and checked while its statement is the one checked", () => {
    expect(healthOf(undefined, "", null)).toBe(0);
    expect(healthOf({ kinds: ["business"], at: 5 }, "BL-1", null)).toBe(0);
    expect(healthOf({ kinds: ["health"], at: 5 }, " ", null)).toBe(0);
    expect(healthOf({ kinds: ["health", "foodsafe"], at: 5 }, "VCH 12345", null)).toBe(1);
    expect(healthOf({ kinds: ["foodsafe"], at: 5 }, "FS-9", 5)).toBe(2);
    // (details changed after the check: a new statement, not the one checked)
    expect(healthOf({ kinds: ["health"], at: 9 }, "VCH 54321", 5)).toBe(1);
  });
});

describe("a shop's badges", () => {
  it("start at nothing, each with the way to its first level", () => {
    const badges = shopBadges(none);
    expect(badges.map((badge) => badge.id)).toEqual(["health", "sales", "orders", "goods", "photos", "stars", "quick", "regulars", "years"]);
    expect(badges.every((badge) => badge.level === 0)).toBe(true);
    expect(level({}, "sales").next).toEqual({ need: 100_000, have: 0 });
    expect(badgeScore(badges)).toBe(0);
  });

  it("go up by what was handed over, listed and said", () => {
    expect(level({ sales: 99_999 }, "sales").level).toBe(0);
    expect(level({ sales: 100_000 }, "sales")).toEqual({ id: "sales", level: 1, top: 4, next: { need: 500_000, have: 100_000 } });
    expect(level({ sales: 9_000_000 }, "sales")).toMatchObject({ level: 4, next: null });
    expect(level({ orders: 1 }, "orders").level).toBe(1);
    expect(level({ goods: 10 }, "goods").level).toBe(1);
    expect(level({ regulars: 50 }, "regulars").level).toBe(2);
    expect(level({ days: 365 }, "years").level).toBe(2);
  });

  it("图文俱全: every good listed with a picture, enough of them", () => {
    expect(level({ goods: 5, pictured: 5 }, "photos").level).toBe(1);
    expect(level({ goods: 6, pictured: 5 }, "photos")).toMatchObject({ level: 0, next: { need: 6, have: 5 } });
    expect(level({ goods: 3, pictured: 3 }, "photos")).toMatchObject({ level: 0, next: { need: 5, have: 3 } });
    expect(level({ goods: 20, pictured: 20 }, "photos").level).toBe(2);
  });

  it("好评: high enough stars from enough reviews; too low, no way on but better stars", () => {
    expect(level({ stars: 4.8, reviews: 10 }, "stars").level).toBe(1);
    expect(level({ stars: 4.9, reviews: 9 }, "stars")).toMatchObject({ level: 0, next: { need: 10, have: 9 } });
    expect(level({ stars: 4.7, reviews: 60 }, "stars")).toMatchObject({ level: 0, next: null });
    expect(level({ stars: null, reviews: 2 }, "stars").next).toEqual({ need: 10, have: 2 });
  });

  it("回得快: soon enough, from ten answers on; for a shop that has orders or bookings to answer", () => {
    expect(level({ usual: 5, answered: 9 }, "quick")).toEqual({ id: "quick", level: 0, top: 3, next: { need: 10, have: 9 } });
    expect(level({ usual: 60, answered: 10 }, "quick")).toEqual({ id: "quick", level: 1, top: 3, next: null });
    expect(level({ usual: 25, answered: 20 }, "quick").level).toBe(2);
    expect(level({ usual: 3, answered: 20 }, "quick").level).toBe(3);
    expect(level({ usual: 61, answered: 20 }, "quick")).toMatchObject({ level: 0, next: null });
    const has = (facts: Partial<ShopFacts>) => shopBadges({ ...none, ...facts }).some((badge) => badge.id === "quick");
    expect([has({}), has({ books: true }), has({ books: true, answered: 1 }), has({ makes: true })]).toEqual([true, false, true, false]);
  });

  it("are the ones it can earn: goods for a shop that sells, visits for one that takes bookings, custom orders for one that makes them", () => {
    const ids = (facts: Partial<ShopFacts>) => shopBadges({ ...none, ...facts }).map((badge) => badge.id).filter((id) => ["orders", "visits", "made", "goods", "photos"].includes(id));
    // (one just opened, with nothing yet: it has its goods ahead of it)
    expect(ids({})).toEqual(["orders", "goods", "photos"]);
    expect(ids({ books: true })).toEqual(["visits"]);
    expect(ids({ books: true, goods: 3 })).toEqual(["orders", "visits", "goods", "photos"]);
    expect(ids({ makes: true })).toEqual(["made"]);
    // (what it has done stays with it, after it stops)
    expect(ids({ orders: 4, visits: 2, made: 1 })).toEqual(["orders", "visits", "made", "goods", "photos"]);
    expect(level({ books: true, visits: 100 }, "visits")).toEqual({ id: "visits", level: 2, top: 4, next: { need: 500, have: 100 } });
    expect(level({ makes: true, made: 1 }, "made")).toMatchObject({ level: 1, next: { need: 10, have: 1 } });
  });

  it("count every level for home's order", () => {
    expect(badgeScore(shopBadges({ ...none, health: 2, orders: 60, goods: 12 }))).toBe(2 + 2 + 1);
  });
});

describe("a buyer's badges", () => {
  it("count orders, shops, reviews, pictures, friends and new shops tried", () => {
    const badges = buyerBadges({ orders: 5, shops: 3, reviews: 1, pictures: 0, invites: 1, early: 1 });
    expect(Object.fromEntries(badges.map((badge) => [badge.id, badge.level]))).toEqual({ orders: 2, shops: 1, reviews: 1, pictures: 0, invites: 1, early: 1 });
    expect(badges.find((badge) => badge.id === "pictures")!.next).toEqual({ need: 1, have: 0 });
  });
});
