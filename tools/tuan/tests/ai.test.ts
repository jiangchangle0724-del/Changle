// The real Worker, with local D1, KV and the rooms stand-in. Only the Claude response is canned.
import { env } from "cloudflare:workers";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { vancouverTime } from "../src/engine/time";
import { photoId, photoKey } from "../src/server/photos";
import { keepPhoto, shopBySlug } from "../src/server/store";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { JPEG_BASE64 } from "./photo";
import { offerDoc } from "./sample";

const shop = "/my/shops/ai-rice";
const route = shop + "/ai/item";
const draft = { name: " 大米 Rice ", detail: " 煮粥。 ", section: " 米面 ", problem: " " };
const reply = (answer = draft) => Response.json({ content: [{ type: "text", text: JSON.stringify(answer) }] });
const stub = { ANTHROPIC_API_KEY: "stub" };
const send = vi.fn(async (_url: string, _init: RequestInit) => reply());
let id: string;
let photo: string;

async function call(path: string, body?: unknown, session: string = SESSION.leader, enabled = true) {
  const headers = new Headers({ "content-type": "application/json", "cf-connecting-ip": "203.0.113.15" });
  if (session) headers.set("authorization", `Bearer ${session}`);
  const req = new Request("https://changle.ca/tuan/api" + path, {
    method: body === undefined ? "GET" : "POST", headers, body: JSON.stringify(body),
  });
  const bindings = { ...env, ANTHROPIC_API_KEY: enabled ? stub.ANTHROPIC_API_KEY : undefined };
  const res = await worker.fetch(req, bindings);
  return { status: res.status, data: await res.json() };
}

beforeAll(async () => {
  for (const slug of ["ai-rice", "ai-other"]) {
    expect((await call("/admin/shops", { slug, name: "大米", kind: "farm", members: ["leader@example.com"] }, SESSION.owner)).status).toBe(200);
  }
  expect((await call(shop + "/offers", offerDoc(Date.now() + 86_400_000))).status).toBe(201);
  expect((await call(shop + "/helpers", { do: "add", email: "helper@example.com" })).status).toBe(200);
  id = (await shopBySlug(env.DB, "ai-rice"))!.id;
  const bytes = Uint8Array.from(atob(JPEG_BASE64), (c) => c.charCodeAt(0));
  photo = await photoId(bytes);
  await keepPhoto(env.DB, photo, id, bytes.length, Date.now());
  await env.PHOTOS.put(photoKey(photo, false), bytes, { metadata: { type: "image/jpeg" } });
});

beforeEach(() => {
  vi.stubGlobal("fetch", send.mockReset());
  vi.spyOn(Date, "now").mockReturnValue(vancouverTime("2026-12-13", 12));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AI 帮我写", () => {
  it("sends the large photo, note, shop kind and sections to Haiku and trims the result", async () => {
    expect(await call(route, { photo, lang: "zh", note: "五常" })).toEqual({
      status: 200, data: { name: "大米 Rice", detail: "煮粥。", section: "米面" },
    });
    expect(send).toHaveBeenCalledOnce();
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.method).toBe("POST");
    const headers = new Headers(init.headers);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("anthropic-version")).toBe("2026-10-21");
    expect(headers.get("x-api-key")).toBe(stub.ANTHROPIC_API_KEY);
    const sent = JSON.parse(String(init.body));
    const string = { type: "string" };
    expect(sent).toMatchObject({
      model: "claude-haiku-5-5", thinking: { type: "disabled" },
      output_config: { effort: "low", format: { type: "json_schema", schema: {
        type: "object", additionalProperties: false,
        properties: { name: string, detail: string, section: string, problem: string },
        required: expect.arrayContaining(["name", "detail", "section", "problem"]),
      } } },
    });
    const [user] = sent.messages;
    expect(user.role).toBe("user");
    expect(user.content).toContainEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: JPEG_BASE64 } });
    const text = user.content.find((block: { type: string }) => block.type === "text").text;
    for (const word of ["五常", "farm", "米面", "蛋肉"]) expect(text).toContain(word);
  });

  it("caps the fields, drops invented sections and refuses an unrecognizable picture", async () => {
    send.mockResolvedValueOnce(reply({ ...draft, name: "米".repeat(61), detail: "a".repeat(301), section: "其他" }));
    expect(await call(route, { photo, lang: "en" })).toEqual({
      status: 200, data: { name: "米".repeat(60), detail: "a".repeat(300), section: "" },
    });
    send.mockResolvedValueOnce(reply({ ...draft, problem: " No product " }));
    expect(await call(route, { photo, lang: "zh" })).toEqual({ status: 422, data: { error: "photo" } });
  });

  it("does not retry malformed answers or return them to the merchant", async () => {
    send.mockResolvedValueOnce(Response.json({ content: [{ type: "text", text: "not JSON" }] }));
    expect(await call(route, { photo, lang: "zh" })).toEqual({ status: 502, data: { error: "ai" } });
    expect(send).toHaveBeenCalledOnce();
  });

  it("advertises availability on the merchant home and checks sign-in, rights and photo ownership before sending", async () => {
    const body = { photo, lang: "zh" };
    expect((await call("/my", undefined, SESSION.leader, false)).data).toMatchObject({ ai: false });
    expect((await call("/my")).data).toMatchObject({ ai: true });
    expect(await call(route, body, SESSION.leader, false)).toEqual({ status: 503, data: { error: "off" } });
    expect((await call(route, body, "")).status).toBe(401);
    expect((await call(route, body, SESSION.helper)).status).toBe(403);
    expect((await call("/my/shops/ai-other/ai/item", body)).status).toBe(400);
    expect((await call(route, { ...body, note: "a".repeat(61) })).status).toBe(400);
    expect((await call(route, { ...body, lang: "fr" })).status).toBe(400);
    const missing = "0".repeat(32);
    await keepPhoto(env.DB, missing, id, 100, Date.now());
    expect((await call(route, { ...body, photo: missing })).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("counts a failed 40th call, blocks the 41st and resets at Vancouver midnight", async () => {
    const day = "2027-01-31";
    const clock = vi.mocked(Date.now).mockReturnValue(vancouverTime(day, 23, 59));
    await env.DB.prepare("INSERT INTO ai_uses (day, shop_id, n) VALUES (?, ?, 39)").bind(day, id).run();
    send.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const body = { photo, lang: "en" };
    expect(await call(route, body)).toEqual({ status: 502, data: { error: "ai" } });
    expect(await call(route, body)).toEqual({ status: 429, data: { error: "busy" } });
    expect(send).toHaveBeenCalledOnce();
    clock.mockReturnValue(vancouverTime("2027-02-01", 0));
    expect((await call(route, body)).status).toBe(200);
  });

  it("stops at 400 across shops and shows the owner only this month's total even after switch-off", async () => {
    const day = "2027-03-01";
    vi.mocked(Date.now).mockReturnValue(vancouverTime(day, 1));
    await env.DB.prepare("INSERT INTO ai_uses (day, shop_id, n) VALUES (?, ?, 3)").bind("2027-02-28", id).run();
    const growth = (enabled: boolean) => call("/owner/growth", undefined, SESSION.owner, enabled);
    expect((await growth(false)).data).toMatchObject({ aiUses: null });
    expect((await growth(true)).data).toMatchObject({ aiUses: 0 });
    await env.DB.batch(Array.from({ length: 10 }, (_, n) =>
      env.DB.prepare("INSERT INTO ai_uses (day, shop_id, n) VALUES (?, ?, ?)").bind(day, "other-" + n, n ? 40 : 39),
    ));
    const body = { photo, lang: "zh" };
    expect((await call(route, body)).status).toBe(200);
    // The same photo and prompt would be a cache hit, not a 401st generation.
    expect(await call(route, { ...body, note: "新米" })).toEqual({ status: 429, data: { error: "busy" } });
    expect(send).toHaveBeenCalledOnce();
    expect((await growth(false)).data).toMatchObject({ aiUses: 400 });
  });
});

import { XHS_BODY_MAX, XHS_GOODS, XHS_TAGS, XHS_TITLE_MAX } from "../src/engine/xhs";

describe("AI 写小红书", () => {
  const path = shop + "/ai/xhs";
  const input = {
    shop: "大米", kind: "farm", address: "changle.ca/tuan/s/ai-rice", line: "周五到货", title: null,
    goods: [{ name: "五常大米", price: "$12" }], when: null, pickup: ["本拿比"], delivery: [], posts: false,
  };
  const address = `浏览器打开 ${input.address} 就能下单`;
  const post = { input, draft: { title: "大米", body: `周五到货\n\n${address}\n\n#本拿比` } };
  const answer = { title: "周五取米", body: "本拿比自取", tags: ["米", "本拿比", "温村"] };
  const canned = (value: unknown) => Response.json({ content: [{ type: "text", text: JSON.stringify(value) }] });

  it("sends only the sheet facts and template to Haiku and cleans each line, title and tags", async () => {
    const tags = Array.from({ length: XHS_TAGS + 2 }, (_, i) => ` #标签${i} `);
    send.mockResolvedValueOnce(canned({
      title: "🍚".repeat(25), body: "周五 604-555-0100\n\n本拿比 https://example.org/abc\n微信: rice", tags,
    }));
    expect(await call(path, post)).toEqual({ status: 200, data: {
      title: "🍚".repeat(XHS_TITLE_MAX),
      body: `周五\n\n本拿比\n\n${address}\n\n${tags.slice(0, XHS_TAGS).map(t => t.trim()).join(" ")}`,
    } });
    const sent = JSON.parse(String(send.mock.calls[0][1].body));
    expect(sent.model).toBe("claude-haiku-5-5");
    expect(sent.messages).toEqual([{ role: "user", content: [{ type: "text", text: JSON.stringify(post) }] }]);
    expect(sent.output_config.format).toEqual({ type: "json_schema", schema: {
      type: "object", additionalProperties: false, required: ["title", "body", "tags"],
      properties: { title: { type: "string" }, body: { type: "string" }, tags: { type: "array", items: { type: "string" } } },
    } });
  });

  it("reserves room for exactly one address and the tags, even after a long paragraph", async () => {
    send.mockResolvedValueOnce(canned({ ...answer, body: "米".repeat(1100) + "\n" + address }));
    const { body } = (await call(path, post)).data as { body: string };
    expect([...body]).toHaveLength(XHS_BODY_MAX);
    expect(body.split(address)).toHaveLength(2);
    expect(body.endsWith(address + "\n\n#米 #本拿比 #温村")).toBe(true);
    send.mockResolvedValueOnce(canned({ ...answer, tags: [null] }));
    expect(await call(path, post)).toEqual({ status: 502, data: { error: "ai" } });
  });

  it("ends with the Chinese address line even when the sheet was in English", async () => {
    const english = { input, draft: { title: "Rice", body: `Fresh rice\n\nOpen ${input.address} in a browser to order\n\n#Burnaby` } };
    send.mockResolvedValueOnce(canned({ ...answer, body: `本拿比自取\nOpen ${input.address} in a browser to order` }));
    expect((await call(path, english)).data).toEqual({ title: answer.title, body: `本拿比自取\n\n${address}\n\n#米 #本拿比 #温村` });
  });

  it("requires sign-in, page rights, availability and bounded template data before sending", async () => {
    expect((await call(path, post, "")).status).toBe(401);
    expect((await call(path, post, SESSION.helper)).status).toBe(403);
    expect(await call(path, post, SESSION.leader, false)).toEqual({ status: 503, data: { error: "off" } });
    for (const bad of [
      { kind: "unknown" }, { line: "米".repeat(201) }, { title: false }, { posts: 1 }, { pickup: [null] },
      { delivery: Array(7).fill("西温") }, { goods: Array(XHS_GOODS + 1).fill(input.goods[0]) },
      { goods: [{ ...input.goods[0], photo: "extra" }] }, { extra: true },
    ]) expect((await call(path, { ...post, input: { ...input, ...bad } })).status).toBe(400);
    for (const bad of [{ title: "米".repeat(21) }, { body: "米".repeat(1001) }])
      expect((await call(path, { ...post, draft: { ...post.draft, ...bad } })).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("shares the shop's 40 daily calls with item suggestions", async () => {
    const day = "2027-04-01";
    vi.mocked(Date.now).mockReturnValue(vancouverTime(day, 12));
    await env.DB.prepare("INSERT INTO ai_uses (day, shop_id, n) VALUES (?, ?, 38)").bind(day, id).run();
    expect((await call(route, { photo, lang: "zh" })).status).toBe(200);
    send.mockResolvedValueOnce(canned(answer));
    expect((await call(path, post)).status).toBe(200);
    expect(await call(path, post)).toEqual({ status: 429, data: { error: "busy" } });
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("聪明搜索", () => {
  const empty = { status: 200, data: { terms: [], goods: [] } };
  const also = (q: string, enabled = true) => call("/search/also?q=" + encodeURIComponent(q), undefined, "", enabled);
  const cached = (q: string) => env.DB.prepare("SELECT terms FROM search_terms WHERE q = ?").bind(q).first<string>("terms");
  const answer = (terms: string[]) => Response.json({ content: [{ type: "text", text: JSON.stringify({ terms }) }] });

  it("sends only the normalized query to Haiku and caches six distinct short phrases", async () => {
    send.mockResolvedValueOnce(answer(["", "  ", "BEEF brisket", " 牛腩 ", "牛腩", "ＢＥＥＦ", "beef", "a".repeat(11) + "🥩!", "炖肉", "牛肉", "牛胸肉", "extra"]));
    await also("  Ｂeef   Brisket ");
    const sent = JSON.parse(String(send.mock.calls[0][1].body));
    expect(sent.model).toBe("claude-haiku-5-5");
    expect(sent.messages).toEqual([{ role: "user", content: [{ type: "text", text: "beef brisket" }] }]);
    expect(sent.output_config.format).toEqual({ type: "json_schema", schema: {
      type: "object", additionalProperties: false, required: ["terms"],
      properties: { terms: { type: "array", items: { type: "string" } } },
    } });
    expect(JSON.parse((await cached("beef brisket"))!)).toEqual(["牛腩", "beef", "a".repeat(11) + "🥩", "炖肉", "牛肉", "牛胸肉"]);
  });

  it("finds 韭菜水饺 once across phrases and refreshes goods even on a cache hit", async () => {
    const doc = { ...offerDoc(Date.now() + 86_400_000), items: [{ name: "韭菜水饺", price: 999, unit: "bag" }] };
    expect((await call(shop + "/offers", doc)).status).toBe(201);
    // (one that finds nothing isn't said)
    send.mockResolvedValueOnce(answer(["虾饺", "水饺", "韭菜"]));
    expect(await also("dumplings")).toMatchObject({
      status: 200, data: { terms: ["水饺", "韭菜"], goods: [{ name: "韭菜水饺", ordered: 0 }] },
    });
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE id = ?").bind(id).run();
    expect(await also("DUMPLINGS")).toEqual(empty);
    expect(send).toHaveBeenCalledOnce();
  });

  it("finds goods by their own words, not their shop's name", async () => {
    await env.DB.prepare("UPDATE shops SET listed = 1, name = '乐乐包子' WHERE id = ?").bind(id).run();
    const doc = { ...offerDoc(Date.now() + 86_400_000), items: [{ name: "韭菜水饺", price: 999, unit: "bag" }] };
    expect((await call(shop + "/offers", doc)).status).toBe(201);
    send.mockResolvedValueOnce(answer(["包子"]));
    expect(await also("steamed buns")).toEqual(empty);
    await env.DB.prepare("UPDATE shops SET name = '大米' WHERE id = ?").bind(id).run();
  });

  it("caches an empty answer for 30 days but retries failures", async () => {
    send.mockRejectedValueOnce(new Error("offline")).mockImplementation(() => Promise.resolve(answer([])));
    expect(await also("unknown")).toEqual(empty);
    expect(await cached("unknown")).toBeNull();
    expect(await also("unknown")).toEqual(empty);
    expect(await also("unknown")).toEqual(empty);
    expect(send).toHaveBeenCalledTimes(2);
    vi.mocked(Date.now).mockReturnValue(Date.now() + 30 * 86_400_000 + 1);
    expect(await also("unknown")).toEqual(empty);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("rejects short searches and stays silent when disabled", async () => {
    expect((await also(" 🥟 ")).status).toBe(400);
    expect(await also("disabled", false)).toEqual(empty);
    expect(send).not.toHaveBeenCalled();
    expect(await cached("disabled")).toBeNull();
  });

  it.each([20, 300])("serves cached phrases but never caches a miss over %i calls", async limit => {
    const day = limit === 20 ? "2027-04-01" : "2027-04-02";
    vi.mocked(Date.now).mockReturnValue(vancouverTime(day, 12));
    const q = "millet" + limit;
    const { networkOf } = await import("../src/server/gate");
    const network = await networkOf(new Request("https://changle.ca", { headers: { "cf-connecting-ip": "203.0.113.15" } }));
    const key = limit === 20 ? "ai-search:" + network : "ai-search";
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, ?)").bind(key, day, limit - 1).run();
    send.mockResolvedValueOnce(answer(["小米"]));
    await also(q);
    expect(await also("oats")).toEqual(empty);
    expect(await cached("oats")).toBeNull();
    await also(q);
    expect(send).toHaveBeenCalledOnce();
    expect(await cached(q)).toBe(JSON.stringify(["小米"]));
  });
});

describe("T30 personal searches", () => {
  it("ignores an existing match and neither sends nor caches a miss", async () => {
    const also = (q: string) => call("/search/also?q=" + encodeURIComponent(q), undefined, "");
    const empty = { status: 200, data: { terms: [], goods: [] } };
    await env.DB.prepare("INSERT INTO search_terms(q,terms,at) VALUES(?,?,?)").bind("p3n8wd", JSON.stringify(["大米"]), Date.now()).run();
    expect.soft(await also("Ｐ３Ｎ８ＷＤ")).toEqual(empty);
    send.mockResolvedValueOnce(Response.json({ content: [{ type: "text", text: '{"terms":["大米"]}' }] }));
    expect.soft(await also("604-555-0101")).toEqual(empty);
    expect.soft(send).not.toHaveBeenCalled();
    expect(await env.DB.prepare("SELECT terms FROM search_terms WHERE q='604-555-0101'").first()).toBeNull();
  });
});

describe("T64 · photo drafts", () => {
  it("refuses contact hints, foreign photos and unauthorized calls before sending", async () => {
    const body = { photo, lang: "en", note: "Paper stars" };
    expect((await call(route, body, SESSION.helper)).status).toBe(403);
    expect((await call(route, body, SESSION.leader, false)).status).toBe(503);
    expect((await call("/my/shops/ai-other/ai/item", body)).status).toBe(400);
    for (const note of ["star@example.test", "604-555-0178", "微信：starbox"]) {
      expect((await call(route, { ...body, note })).status).toBe(400);
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("shares identical requests within the shop, accepts only listing fields and expires the result", async () => {
    const body = { photo, lang: "zh", note: "折纸星" };
    const injected = { ...draft, name: "星 Star", price: 0, allergens: "none", pack: "100" };
    send.mockImplementation(async () => reply(injected));
    const results = await Promise.all([call(route, body), call(route, body)]);
    for (const result of results) expect(result).toEqual({ status: 200, data: { name: "星 Star", detail: "煮粥。", section: "米面" } });
    await call(route, body);
    expect(send).toHaveBeenCalledTimes(1);
    await call(route, { ...body, lang: "en" });
    await call(route, { ...body, note: "星星" });
    expect(send).toHaveBeenCalledTimes(3);
    vi.mocked(Date.now).mockReturnValue(Date.now() + 6 * 60_000);
    await call(route, body);
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("permits retry after an unrecognized photo or timeout", async () => {
    const body = { photo, lang: "zh", note: "纸灯" };
    send.mockResolvedValueOnce(reply({ ...draft, problem: "blurred" }));
    expect((await call(route, body)).status).toBe(422);
    send.mockRejectedValueOnce(new DOMException("timeout", "AbortError"));
    expect((await call(route, body)).status).toBe(502);
    expect((await call(route, body)).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it.each([39, 399])("admits only one concurrent new draft after %i uses", async used => {
    const day = used === 39 ? "2027-06-01" : "2027-06-03";
    vi.mocked(Date.now).mockReturnValue(vancouverTime(day, 23, 59));
    await env.DB.batch(Array.from({ length: used === 39 ? 1 : 10 }, (_, n) =>
      env.DB.prepare("INSERT INTO ai_uses (day, shop_id, n) VALUES (?, ?, ?)").bind(day, n ? "craft-" + n : used === 39 ? id : "craft", n ? 40 : 39)));
    const results = await Promise.all(["blue", "gold"].map(note => call(route, { photo, lang: "en", note })));
    expect(results.map(r => r.status).sort()).toEqual([200, 429]);
    expect(send).toHaveBeenCalledOnce();
    vi.mocked(Date.now).mockReturnValue(Date.now() + 60_000);
    expect((await call(route, { photo, lang: "en", note: "green" })).status).toBe(200);
  });
});

describe("T64 · cover ownership and request limits", () => {
  it("only offers a shop its own cover, with or without an AI key", async () => {
    const profile = { name: "纸风车", kind: "farm", pay: "Cash", look: { cover: photo } };
    expect((await call(shop, profile)).status).toBe(200);
    // A public cover might be shared. It does not give the second shop ownership.
    await call("/my/shops/ai-other", profile);
    const home = (await call("/my", undefined, SESSION.leader, false)).data as { shops: { slug: string; cover?: string }[] };
    expect(home.shops.find(one => one.slug === "ai-rice")?.cover).toBe(photo);
    expect(home.shops.find(one => one.slug === "ai-other")?.cover).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it("never reuses a cached draft once its picture is missing", async () => {
    const own = "a".repeat(32);
    await keepPhoto(env.DB, own, id, 100, Date.now());
    const key = photoKey(own, false);
    await env.PHOTOS.put(key, Uint8Array.from(atob(JPEG_BASE64), c => c.charCodeAt(0)));
    const body = { photo: own, lang: "en", note: "Paper boat" };
    expect((await call(route, body)).status).toBe(200);
    await env.PHOTOS.delete(key);
    expect((await call(route, body)).status).toBe(400);
    expect(send).toHaveBeenCalledOnce();
  });

  it("limits distinct requests in a burst, then lets the merchant retry", async () => {
    vi.mocked(Date.now).mockReturnValue(vancouverTime("2027-06-10", 11));
    const body = { photo, lang: "en" };
    for (let n = 0; n < 10; n++) expect((await call(route, { ...body, note: "Star " + n })).status).toBe(200);
    expect((await call(route, body)).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(10);
    vi.mocked(Date.now).mockReturnValue(Date.now() + 60_000);
    expect((await call(route, body)).status).toBe(200);
  });
});
