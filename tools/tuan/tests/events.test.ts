import { env } from "cloudflare:workers";
import { ensureSchema } from "../src/server/schema";
import { saveEvents } from "../src/server/store";
import { vancouverTime } from "../src/engine/time";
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

describe("T32 search words", () => {
  it("keeps one tidy word per device and Vancouver day, excluding private input", async () => {
    await ensureSchema(env.DB);
    const midnight = vancouverTime("2026-05-02", 0);
    const send = (at: number, device: string, q: string) =>
      saveEvents(env.DB, at, device, "session", "zh", "home", null,
        readEvents([{ kind: "search", page: "home", q, n: 0, helped: 3 }])!);
    await send(midnight - 1, "blue", "  Ｍoon   pie ");
    await send(midnight - 1, "blue", "moon pie");
    await send(midnight, "blue", "moon pie");
    await send(midnight, "green", "moon pie");
    await send(midnight, "green", "moon@example.invalid");
    expect((await env.DB.prepare("SELECT day, device, q FROM search_words ORDER BY day, device").all()).results).toEqual([
      { day: "2026-05-01", device: "blue", q: "moon pie" },
      { day: "2026-05-02", device: "blue", q: "moon pie" },
      { day: "2026-05-02", device: "green", q: "moon pie" },
    ]);
  });
});

describe("T47 · batch order", () => {
  it("persists each position even when all timestamps match", async () => {
    await ensureSchema(env.DB);
    await saveEvents(env.DB, 123, "batch", "one", "zh", "home", null,
      readEvents(["add", "view", "checkout"].map(kind => ({ kind, page: "buy", offer: "abcdefgh" })))!);
    expect((await env.DB.prepare("SELECT kind, batch_pos FROM events WHERE device='batch' ORDER BY batch_pos").all()).results)
      .toEqual([{ kind: "add", batch_pos: 0 }, { kind: "view", batch_pos: 1 }, { kind: "checkout", batch_pos: 2 }]);
  });
});

describe("T30 search privacy", () => {
  const event = { kind: "search", page: "home", n: 0 };
  it.each(["604-555-0101", "(604) 555 0101", "茶 １２．［３］４", "V6B 1A1", "v6b1a1", "米＠", "http://test", "www.demo", "tea.ca", "bread.com", "测试路 P3N8WD", "ｐ３ｎ８ｗｄ"])("counts %s without its words", q => {
    expect(readEvents([{ ...event, q }])).toEqual([event]);
  });
  it.each(["CHEESE", "BUTTER", "牛奶 2.5%", "tea 123"])("keeps %s", q => {
    expect(readEvents([{ ...event, q }])).toEqual([{ ...event, q: q.toLowerCase() }]);
  });
});
