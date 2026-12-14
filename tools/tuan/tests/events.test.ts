import { describe, expect, it } from "vitest";
import { readEvents } from "../src/engine/events";

it("keeps only known events and their fields, with no order code or contact details", () => {
  expect(readEvents([
    null, { kind: "unknown", page: "home" }, { kind: "view", page: "secret" },
    { kind: "search", page: "home", q: "  米 6045550101 604-555-0111 a@example.org  ", n: 0, phone: "604" },
    { kind: "order", page: "order", code: "ABCD23", n: 3999, q: "hidden", what: "hidden" },
    { kind: "share", page: "good", what: "poster" },
  ])).toEqual([
    { kind: "search", page: "home", n: 0 },
    { kind: "order", page: "order", n: 3000 },
    { kind: "share", page: "good", what: "poster" },
  ]);
  expect(readEvents([{ kind: "search", page: "home", q: "12345" + "茶".repeat(50) }])?.[0].q).toBeUndefined();
  expect(readEvents([{ kind: "search", page: "home", q: "茶".repeat(50) }])?.[0].q).toBe("茶".repeat(40));
});

it("accepts one to twenty events", () => {
  const view = { kind: "view", page: "home" };
  expect(readEvents(view)).toBeNull();
  expect(readEvents([])).toBeNull();
  expect(readEvents(Array(20).fill(view))).toHaveLength(20);
  expect(readEvents(Array(21).fill(view))).toBeNull();
});

describe("T30 search privacy", () => {
  const event = { kind: "search", page: "home", n: 0 };
  it.each(["604-555-0101", "(604) 555 0101", "茶 １２．［３］４", "V6B 1A1", "v6b1a1", "米＠", "http://test", "www.demo", "tea.ca", "bread.com", "测试路 P3N8WD", "ｐ３ｎ８ｗｄ"])("counts %s without its words", q => {
    expect(readEvents([{ ...event, q }])).toEqual([event]);
  });
  it.each(["CHEESE", "BUTTER", "牛奶 2.5%", "tea 123"])("keeps %s", q => {
    expect(readEvents([{ ...event, q }])).toEqual([{ ...event, q }]);
  });
});
