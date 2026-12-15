import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { HomePage, MyHome } from "../src/api";
import { DECLARATION } from "../src/engine/apply";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

async function api(path: string, data?: object, token: string = SESSION.owner) {
  const response = await worker.fetch(new Request("https://changle.ca/tuan/api" + path, {
    method: data ? "POST" : "GET",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", "cf-connecting-ip": "192.0.2.54" },
    body: JSON.stringify(data),
  }), env);
  return { status: response.status, data: await response.json() };
}

const create = (slug: string, extra = {}) =>
  api("/admin/shops", { slug, name: slug, members: ["example@example.test"], ...extra });

describe("T54 owner API", () => {
  it("A01 updates exactly the 40-character address and rejects an overlong one", async () => {
    const short = "z".repeat(32);
    const slug = short + "-central";
    for (const id of [short, slug]) expect((await create(id)).status).toBe(200);
    const edit = (slug: string) => api("/admin/shops", { action: "update", slug, about: "Central only" });
    expect((await edit(slug)).status).toBe(200);
    expect((await edit(slug + "x")).status).toBe(400);
    expect((await api("/shops/" + short)).data).toMatchObject({ shop: { about: "" } });
    expect((await api("/shops/" + slug)).data).toMatchObject({ shop: { about: "Central only" } });
  });

  it("A02 refuses an unseen revision, including a change through shop settings", async () => {
    const slug = "spring-orchard";
    const apply = (name: string) => api("/my/apply", { slug, name, note: name, declared: DECLARATION }, SESSION.asker1);
    const revision = async () => {
      const home = (await api("/my")).data as MyHome;
      const row = home.applications!.find(a => a.shop.slug === slug)!;
      return "revision" in row ? row.revision : undefined;
    };
    const approve = (revision?: unknown) => api("/admin/applications/" + slug, { do: "accept", revision });
    expect((await apply("Spring Farm")).status).toBe(201);
    const first = await revision();
    expect((await apply("Summer Bread")).status).toBe(200);
    expect((await approve(first)).status).toBe(409);
    expect((await approve()).status).toBe(409);
    const second = await revision();
    expect(second).not.toEqual(first);
    expect((await api("/my/shops/" + slug, { name: "Autumn Bread" }, SESSION.asker1)).status).toBe(200);
    expect((await approve(second)).status).toBe(409);
    expect((await api("/shops/" + slug)).status).toBe(404);
    expect((await approve(await revision())).status).toBe(200);
    expect((await api("/shops/" + slug)).data).toMatchObject({ shop: { name: "Autumn Bread" } });
  });

  it("A03 keeps a paused example paused even after starting a group buy", async () => {
    const slug = "paused-pastries";
    expect((await create(slug, { demo: true, status: "paused" })).status).toBe(200);
    const made = await api("/my/shops/" + slug + "/offers", offerDoc(Date.now() + 86400000));
    expect(made.status).toBe(201);
    const { id } = made.data as { id: string };
    expect((await api("/offers/" + id)).data).toMatchObject({ shop: { demo: true }, offer: { state: "paused" } });
  });

  it("A04 excludes examples from the weekly feed only, including upcoming buys and new shops", async () => {
    const now = Date.now();
    for (const slug of ["demo-rolls", "real-rolls"]) {
      expect((await create(slug, { demo: slug === "demo-rolls" })).status).toBe(200);
      for (const opensAt of [undefined, now + 3600000]) {
        const made = await api("/my/shops/" + slug + "/offers", { ...offerDoc(now + 86400000), opensAt });
        expect(made.status).toBe(201);
      }
    }
    const home = (await api("/home")).data as HomePage;
    expect(home.offers.filter(o => o.demo)).toHaveLength(2);
    const weekly = (await api("/home?weekly=1")).data as HomePage;
    expect(weekly.offers.map(o => o.shop.slug)).toEqual(["real-rolls", "real-rolls"]);
    expect(weekly.shops.some(s => s.demo)).toBe(false);
  });
});
