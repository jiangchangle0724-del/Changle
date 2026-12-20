import { env } from "cloudflare:workers";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { GrowthPage } from "../src/api";
import { vancouverTime } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

async function call(path: string, body?: unknown, session: string = SESSION.leader) {
  const headers = { "content-type": "application/json", "cf-connecting-ip": "192.0.2.68", authorization: `Bearer ${session}` };
  const response = await worker.fetch(new Request("https://example.test/tuan/api" + path, {
    method: body === undefined ? "GET" : "POST", headers, body: JSON.stringify(body),
  }), env);
  return { status: response.status, data: await response.json() };
}

const path = "/my/shops/fig-basket/ai-bulk";
const send = (event: string, item?: string, slug = "fig-basket") =>
  call(`/my/shops/${slug}/ai-bulk`, { event, item });
const asked = (ask: boolean) => ({ status: 200, data: { ask } });
const growth = async (by: string) =>
  (await call("/owner/growth?by=" + by, undefined, SESSION.owner)).data as GrowthPage;

beforeAll(async () => {
  for (const [slug, name] of [["fig-basket", "Fig Basket"], ["pear-basket", "Pear Basket"], ["demo-basket", "Demo Basket"]]) {
    expect((await call("/admin/shops", { slug, name, demo: slug === "demo-basket", members: ["leader@example.com"] }, SESSION.owner)).status).toBe(200);
  }
  expect((await call("/my/shops/fig-basket/helpers", { do: "add", email: "helper@example.com", rights: ["goods"] })).status).toBe(200);
});
// This Workers test file shares a local D1 across cases.
beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM ai_bulk_daily"),
    env.DB.prepare("UPDATE shops SET ai_drafts = 0, ai_last_item = NULL, ai_bulk_shown = 0, ai_bulk = NULL, ai_bulk_at = NULL"),
  ]);
});
afterEach(() => { vi.restoreAllMocks(); });

describe("T68.1 · one question per shop", () => {
  it("requires actual full membership, including for site staff, and excludes demos", async () => {
    const body = { event: "used", item: "fig" };
    expect((await call(path, body, SESSION.helper)).status).toBe(403);
    expect((await call(path, body, SESSION.visitor)).status).toBe(404);
    expect((await call(path, body, SESSION.owner)).status).toBe(404);
    expect((await call("/my/shops/missing/ai-bulk", body)).status).toBe(404);
    expect((await send("unknown")).status).toBe(400);
    expect((await send("used")).status).toBe(400);
    expect(await send("used", "fig", "demo-basket")).toEqual(asked(false));
    expect(await send("used", "pear", "demo-basket")).toEqual(asked(false));
    for (const event of ["shown", "yes", "saved"]) {
      expect(await send(event, undefined, "demo-basket")).toEqual(asked(false));
    }
    expect(await env.DB.prepare("SELECT count(*) FROM ai_bulk_daily").first("count(*)")).toBe(0);
  });

  it("counts a changed item once, even across phones, and never asks again after showing", async () => {
    expect(await send("used", "fig")).toEqual(asked(false));
    expect(await send("shown")).toEqual(asked(false));
    expect(await send("yes")).toEqual(asked(false));
    expect(await send("used", "fig")).toEqual(asked(false));
    const race = await Promise.all([send("used", "pear"), send("used", "plum")]);
    expect(race).toContainEqual(asked(true));
    expect(race).toContainEqual(asked(false));
    await Promise.all([send("shown"), send("shown")]);
    expect(await send("used", "peach")).toEqual(asked(false));
    await send("no");
    await send("yes");
    expect(await env.DB.prepare("SELECT ai_drafts, ai_bulk FROM shops WHERE slug = 'fig-basket'").first()).toEqual({ ai_drafts: 2, ai_bulk: "no" });
    expect(await env.DB.prepare("SELECT shown, yes, no, used FROM ai_bulk_daily").first()).toEqual({ shown: 1, yes: 0, no: 1, used: 4 });
  });
});

describe("T68.2 · Vancouver totals and owner growth", () => {
  it("keeps only totals by day, with first yes names in the matching week or month", async () => {
    const monday = vancouverTime("2026-12-14", 0);
    const clock = vi.spyOn(Date, "now").mockReturnValue(monday - 1);
    for (const slug of ["fig-basket", "pear-basket"]) {
      await send("used", "plum", slug);
      await send("used", "pear", slug);
      await send("shown", undefined, slug);
      await send(slug === "fig-basket" ? "yes" : "no", undefined, slug);
    }
    clock.mockReturnValue(monday);
    await send("no");
    await send("shown");
    await send("used", "fig");
    await send("saved");
    const first = { shown: 2, yes: 1, no: 1, used: 4, saved: 0 };
    const second = { shown: 0, yes: 0, no: 0, used: 1, saved: 1 };
    expect((await env.DB.prepare("SELECT * FROM ai_bulk_daily ORDER BY day").all()).results).toEqual([
      { day: "2026-12-13", ...first }, { day: "2026-12-14", ...second },
    ]);
    expect(await env.DB.prepare("SELECT ai_bulk_at FROM shops WHERE slug = 'fig-basket'").first("ai_bulk_at")).toBe(monday - 1);
    expect((await growth("week")).aiBulk.slice(-2)).toEqual([{ ...first, shops: ["Fig Basket"] }, { ...second, shops: [] }]);
    expect((await growth("month")).aiBulk.at(-1)).toEqual({ ...first, used: 5, saved: 1, shops: ["Fig Basket"] });
    expect((await call("/owner/growth")).status).toBe(403);
  });
});

describe("T68.3 · separate from free drafting", () => {
  it("works with the allowance exhausted and does not consume drafts or contact a service", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    await env.DB.prepare("INSERT INTO ai_uses SELECT ?, id, 40 FROM shops WHERE slug = 'fig-basket'").bind("2026-12-14").run();
    vi.spyOn(Date, "now").mockReturnValue(vancouverTime("2026-12-14", 12));
    await send("used", "pear");
    expect(await send("used", "fig")).toEqual(asked(true));
    await send("shown");
    await send("yes");
    await send("saved");
    expect(await env.DB.prepare("SELECT sum(n) FROM ai_uses").first("sum(n)")).toBe(40);
    expect(fetch).not.toHaveBeenCalled();
  });
});
