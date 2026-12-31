/**
 * Real Hub routes, in-memory SQLite, and only a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mock } from "node:test";

const table = { heat: 2, family: false, theme: "同学聚会", players: 6 };
const cards = Array.from({ length: 10 }, (_, i) => ({
  kind: i % 2 ? "truth" : "dare", zh: `题目第${i}张`, en: `Card number ${i}`,
}));
// 10 + 30 + 10 + 50 = 100 micro USD.
const usage = { input_tokens: 100, cache_read_input_tokens: 300, cache_creation_input_tokens: 80, output_tokens: 100 };
const answer = (batch: unknown = cards, name = "deal_cards") =>
  Response.json({ content: [{ type: "tool_use", name, input: { cards: batch } }], usage });
const requests: Request[] = [];
let respond: (request: Request) => Promise<Response> = async () => answer();
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  requests.push(req);
  return respond(req);
};

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const db = new DatabaseSync(":memory:");
let ready: Promise<unknown>;
const ctx = {
  storage: {
    sql: {
      exec(query: string, ...args: SQLInputValue[]) {
        if (!args.length && /;\s*\S/.test(query)) return db.exec(query);
        const rows = db.prepare(query).all(...args).map((row) => ({ ...row }));
        return { one: () => rows[0], toArray: () => rows, [Symbol.iterator]: () => rows[Symbol.iterator]() };
      },
    },
    getAlarm: async () => null,
  },
  blockConcurrencyWhile: (f: () => Promise<unknown>) => (ready = f()),
  getWebSockets: () => [],
};
const env = {
  DEV_SHOW_CODES: "1", MASTER_EMAIL: "owner@example.test", ADMIN_EMAILS: "helper@example.test",
  ANTHROPIC_API_KEY: "", AI_MONTHLY_CAP_USD: undefined as string | undefined,
};
const hub = new Hub(ctx as never, env);
await ready!;
const phone = "guest-test-phone";
const rows = (query: string) => db.prepare(query).all().map((r) => ({ ...r }));
const uses = () => rows("SELECT * FROM uses ORDER BY tool, uid");
const spend = () => rows("SELECT * FROM ai_spend ORDER BY month");
const request = (path: string, body?: unknown, token = "", device = phone) =>
  hub.call({ method: body === undefined ? "GET" : "POST", path, body, token, device, ip: "192.0.2.1" });
async function json(path: string, body?: unknown, token?: string, device?: string) {
  const result = await request(path, body, token, device);
  assert.equal(result.status, 200, path);
  return result.json as Record<string, unknown>;
}
const deal = (device = phone, token = "", body: unknown = table) => json("/ai/cards", body, token, device);
const status = (device = phone, token = "") => json("/ai/status", undefined, token, device);
async function join(name: string) {
  const email = name + "@example.test";
  const auth = (path: string, body: unknown) => json(path, body, "", name + "-test-phone");
  const { dev } = await auth("/auth/code", { email, lang: "en" });
  const { ticket } = await auth("/auth/verify", { email, code: dev });
  const { token } = await auth("/auth/signup", {
    ticket, name, phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", adult: true, agree: true,
  });
  return String(token);
}

const clock = Date.now;
let now = Date.parse("2026-07-01T06:59:00Z"); // June 30 in Vancouver
Date.now = () => now;
try {
  assert.deepEqual(await status(), { on: false, left: 3 });
  assert.deepEqual(await deal(), { off: "key" });
  env.ANTHROPIC_API_KEY = "fetch-stub";
  assert.equal((await request("/ai/cards", table, "", "")).status, 401);
  assert.equal(requests.length, 0);
  assert.deepEqual(uses(), []);
  assert.deepEqual(spend(), []);
  console.log("ok   No key or no identity means no request, cost or use.");

  assert.deepEqual(await status(), { on: true, left: 3 });
  assert.deepEqual(await deal(phone, "", { ...table, names: ["Test Player"] }), { cards, left: 2 });
  const first = requests[0];
  assert.equal(first.url, "https://api.anthropic.com/v1/messages");
  assert.equal(first.method, "POST");
  assert.equal(first.headers.get("x-api-key"), env.ANTHROPIC_API_KEY);
  assert.equal(first.headers.get("anthropic-version"), "2023-06-01");
  assert.equal(first.headers.get("content-type"), "application/json");
  const sent = await first.json();
  assert.equal(sent.model, "claude-haiku-5-5");
  assert.equal(sent.max_tokens, 1500);
  const spec = readFileSync(new URL("../../docs/codex-tasks/design/grow-C6-ai-host.md", import.meta.url), "utf8");
  const system = spec.replaceAll("\r\n", "\n").split("```\n")[1].trimEnd();
  assert.deepEqual(sent.system, [{ type: "text", text: system, cache_control: { type: "ephemeral" } }]);
  assert.deepEqual(sent.tool_choice, { type: "tool", name: "deal_cards" });
  assert.equal(sent.tools.length, 1);
  assert.equal(sent.tools[0].name, "deal_cards");
  const schema = sent.tools[0].input_schema.properties.cards;
  assert.deepEqual([schema.type, schema.minItems, schema.maxItems], ["array", 10, 10]);
  assert.deepEqual(schema.items.required.sort(), ["en", "kind", "zh"]);
  assert.deepEqual(schema.items.properties.kind.enum.sort(), ["dare", "truth"]);
  assert.deepEqual(sent.messages, [{ role: "user", content: JSON.stringify(table) }]);
  assert.doesNotMatch(JSON.stringify(sent), /Test Player|guest-test-phone/);
  assert.deepEqual(spend(), [{ month: "2026-06", micro_usd: 100 }]);
  console.log("ok   Exact cached prompt, forced ten-card tool, only table settings, all four token rates.");

  for (const left of [1, 0]) assert.deepEqual(await deal(), { cards, left });
  assert.deepEqual(await status(), { on: true, left: 0 });
  assert.equal((await deal()).off, "limit");
  assert.deepEqual(uses(), [{ uid: "dev:" + phone, tool: "ai@2026-06-30", n: 3 }]);
  env.AI_MONTHLY_CAP_USD = "0.0003";
  assert.equal((await status("second-test-phone")).on, false);
  assert.deepEqual(await deal("second-test-phone"), { off: "cap" });
  env.AI_MONTHLY_CAP_USD = "0.0002";
  assert.deepEqual(await deal("second-test-phone"), { off: "cap" });
  assert.equal(requests.length, 3);
  assert.deepEqual(spend(), [{ month: "2026-06", micro_usd: 300 }]);
  now += 60_000;
  assert.deepEqual(await status(), { on: true, left: 3 });
  env.AI_MONTHLY_CAP_USD = undefined;
  for (const left of [2, 1]) assert.deepEqual(await deal(), { cards, left });
  const last = await Promise.all([deal(), deal()]);
  assert.equal(last.filter((r) => r.cards).length, 1);
  assert.equal((await status()).left, 0);
  assert.equal(requests.length, 6);
  assert.equal(uses()[1].n, 3);
  console.log("ok   Three uses per phone, even in parallel. Local midnight resets both day and month.");

  const helper = await join("helper");
  const owner = await join("owner");
  const member = await join("member");
  assert.equal((await request("/admin/ai")).status, 401);
  assert.equal((await request("/admin/ai", undefined, helper)).status, 403);
  const report = () => json("/admin/ai", undefined, owner);
  assert.equal((await report()).uses, 3);
  assert.equal((await report()).capUsd, 20);
  assert.deepEqual(await deal(phone, helper), { cards, left: 2 });
  assert.equal((await status("second-test-phone", helper)).left, 2);
  assert.equal((await status()).left, 0);
  await json("/admin/members", { email: "member@example.test", months: 1 }, owner);
  const before = uses();
  for (const token of [member, owner]) {
    assert.deepEqual(await status(phone, token), { on: true, left: null });
    for (let i = 0; i < 4; i++) assert.deepEqual(await deal(phone, token), { cards, left: null });
  }
  assert.deepEqual(uses(), before);
  assert.equal((await report()).uses, 12);
  console.log("ok   Account shares uses across phones. Member and owner count only in the anonymous daily total.");

  const guest = "second-test-phone";
  const bill = Number((await report()).microUsd);
  const sentBefore = requests.length;
  for (const extra of [{ heat: 0 }, { family: "false" }, { theme: "题".repeat(41) }, { players: ["Test Player"] }]) {
    assert.equal((await request("/ai/cards", { ...table, ...extra }, "", guest)).status, 400);
  }
  assert.equal(requests.length, sentBefore);

  // An earlier table can still fail. A temporary reservation is not a month-long outage.
  env.AI_MONTHLY_CAP_USD = String((bill + 1) / 1_000_000);
  respond = async () => new Response(null, { status: 503 });
  const parallel = await Promise.all([deal(guest), deal("third-test-phone")]);
  assert.deepEqual(parallel, [{ off: "error" }, { off: "error" }]);
  assert.equal(requests.length, sentBefore + 1);
  assert.equal((await status(guest)).on, true);
  env.AI_MONTHLY_CAP_USD = "";
  console.log("ok   Invalid input never leaves the hub. Concurrent calls near the cap can retry after a failure.");

  const invalid = [
    () => answer(cards, "other_tool"),
    () => answer(cards.slice(0, 4)),
    () => answer(cards.map((c) => ({ ...c, kind: "other" }))),
    () => answer(cards.map((c) => ({ ...c, en: "x".repeat(141) }))),
    () => answer(cards.map((c) => ({ ...c, zh: "题".repeat(61) }))),
    () => answer(cards.map((c) => ({ ...c, en: "no" }))),
    () => answer(cards.map((c) => ({ ...c, zh: "短" }))),
    () => answer(cards.map((c) => ({ ...c, en: "A GUN" }))),
    () => answer(cards.map((c) => ({ ...c, zh: "谈论毒品" }))),
    () => answer(cards.map((c) => ({ ...c, en: "About sex" }))),
    () => answer(cards.map((c) => ({ ...c, zh: "谈论自残" }))),
  ];
  for (const respondWith of invalid) {
    respond = async () => respondWith();
    assert.deepEqual(await deal(guest), { off: "error" });
  }
  assert.equal((await report()).microUsd, bill + invalid.length * 100);
  respond = async () => Response.json({ content: [{ type: "text", text: "No tool." }] });
  assert.deepEqual(await deal(guest), { off: "error" });
  respond = async () => new Response(null, { status: 503 });
  assert.deepEqual(await deal(guest), { off: "error" });
  respond = async () => { throw new Error("offline"); };
  assert.deepEqual(await deal(guest), { off: "error" });
  assert.deepEqual(uses(), before);
  console.log("ok   Bad tool, count, kind, length, content, HTTP and network failures never take a use. Usage still bills.");

  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let started!: (signal: AbortSignal) => void;
    const pending = new Promise<AbortSignal>((resolve) => { started = resolve; });
    respond = (req) => new Promise((_, reject) => {
      req.signal.addEventListener("abort", () => reject(req.signal.reason), { once: true });
      started(req.signal);
    });
    const waiting = deal(guest);
    const signal = await Promise.race([pending, waiting]);
    assert.ok(signal instanceof AbortSignal, "No request to abort");
    mock.timers.tick(7999);
    assert.equal(signal.aborted, false);
    mock.timers.tick(1);
    assert.equal(signal.aborted, true);
    assert.deepEqual(await waiting, { off: "timeout" });
    assert.deepEqual(uses(), before);
  } finally {
    mock.timers.reset();
  }
  console.log("ok   Eight-second abort leaves the free use intact.");

  respond = async () => answer([
    ...cards.slice(0, 5),
    { ...cards[5], en: "A beer" }, { ...cards[6], zh: "喝酒" },
    { ...cards[7], en: "Your first date" }, { ...cards[8], zh: "第一次约会" }, null,
  ]);
  assert.deepEqual(await deal(guest, "", { ...table, family: true, heat: 3 }), { cards: cards.slice(0, 5), left: 2 });
  const family = await requests.at(-1)!.json();
  assert.deepEqual(JSON.parse(family.messages[0].content), { ...table, family: true, heat: 1 });
  assert.equal((await report()).uses, 13);
  console.log("ok   Family forces mild heat and drops alcohol and dating in either language. Five valid cards suffice.");

  const flag = { zh: "有问题的题目", en: "A reported card" };
  assert.equal((await request("/ai/flag", flag, "", "")).status, 401);
  for (const field of ["zh", "en"]) assert.equal((await request("/ai/flag", { ...flag, [field]: "x".repeat(201) })).status, 400);
  await json("/ai/flag", flag, helper);
  assert.deepEqual(rows("SELECT * FROM ai_flags"), [{ at: now, ...flag }]);
  for (let i = 1; i < 20; i++) await json("/ai/flag", flag);
  assert.equal((await request("/ai/flag", flag, owner)).status, 429);
  await json("/ai/flag", flag, "", guest);
  now += 86_400_000;
  await json("/ai/flag", flag);
  for (let i = 0; i < 50; i++) {
    db.prepare("INSERT INTO ai_flags (at, zh, en) VALUES (?, ?, ?)").run(++now, flag.zh, "Flag " + i);
  }
  const admin = await report();
  assert.equal(admin.uses, 0);
  assert.equal(admin.microUsd, spend()[1].micro_usd);
  assert.deepEqual(admin.flags, rows("SELECT * FROM ai_flags ORDER BY at DESC LIMIT 50"));
  console.log("ok   Anonymous reports, 20 per phone per day, latest 50 for owner only.");
} finally {
  Date.now = clock;
  globalThis.fetch = original;
  db.close();
}

// The visual job already has Chromium and uploads test-results/. Serve only the built site
// and fake replies, including the same cards as above. No preview server or live APIs.
if (process.argv.includes("--screenshots")) {
  const { chromium, expect } = await import("@playwright/test");
  const { existsSync } = await import("node:fs");
  const { resolve, sep } = await import("node:path");
  const browser = await chromium.launch();
  try {
    for (const lang of ["zh", "en"]) {
      const zh = lang === "zh";
      const origin = "https://table.invalid";
      const play = "/g/truth-or-dare/play";
      const dist = resolve("dist");
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
        locale: zh ? "zh-CN" : "en-CA", serviceWorkers: "block", reducedMotion: "reduce",
      });
      // null: a member's, without limit; 0: anyone else's (docs/membership.md)
      let left: number | null = null;
      await page.routeWebSocket("**/*", (ws) => ws.close());
      await page.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const path = url.pathname;
        if (path.startsWith("/api/")) {
          const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true" };
          if (path === "/api/ai/status") return route.fulfill({ headers, json: { on: true, left } });
          if (path === "/api/ai/cards") return route.fulfill({ headers, json: { cards, left } });
          return route.fulfill({ headers, json: path === "/api/status" ? { paused: false } : {} });
        }
        const file = resolve(dist, path === play ? "index.html" : "." + decodeURIComponent(path));
        // (a dancer on a card is 一起跳's picture, /party/covers: another Worker's, and not in dist)
        if (url.origin === origin && file.startsWith(dist + sep)) return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
        return route.abort();
      });
      await page.addInitScript((lang) => {
        const players = ["小夏", "Milo", "蓝莓", "Jo", "桃子"].map((name, i) => ({ name, id: "p" + i }));
        localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, players, sound: false, music: false }));
        sessionStorage.setItem("changle.entered", "1");
        sessionStorage.setItem("changle.hint.rotate.seen", "1");
        sessionStorage.setItem("changle.hint.toolbar.seen", "1");
      }, lang);
      await page.goto(origin + play);
      // (the line above the main button opens what this game can be set to: 加题 is in there, the AI's side of it first)
      const name = zh ? "加题" : "Add cards";
      const sheet = page.getByRole("dialog", { name });
      // (a tap in the first moments of a new screen doesn't count, so a slow machine tries again)
      const show = () => expect(async () => {
        const way = page.locator(".set-more", { hasText: name });
        if (!(await way.isVisible())) await page.locator(".td-setup").click({ timeout: 2000 });
        await way.click({ timeout: 2000 });
        await expect(sheet).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 30_000 });
      await show();
      await expect(sheet.getByRole("tab", { name: zh ? "AI 出题" : "AI cards" })).toHaveAttribute("aria-selected", "true");
      await sheet.getByRole("textbox").fill(zh ? "同学聚会" : "Class reunion");
      await sheet.getByRole("button", { name: zh ? "出 10 张" : "Write 10 cards" }).click();
      await expect(sheet).toBeHidden();
      await show();
      await expect(sheet).toContainText(zh ? "会员不限次" : "Unlimited for members");
      const picture = async (path: string, what: string) => {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path, animations: "disabled", caret: "hide" });
        console.log("ok  ", path, "390x844", what);
      };
      await picture(`test-results/ai-${lang}.png`, "after a member's simulated deal");
      // anyone who isn't a member: their own cards first; the AI's half says whose it is, and the way in
      left = 0;
      const asked = page.waitForResponse((r) => r.url().endsWith("/api/ai/status"));
      await page.goto(origin + play);
      await asked;
      await show();
      await expect(sheet.getByRole("tab", { name: zh ? "自己写" : "Write your own" })).toHaveAttribute("aria-selected", "true");
      await sheet.getByRole("tab", { name: zh ? "AI 出题" : "AI cards" }).click();
      await expect(sheet.getByRole("link", { name: zh ? "看看会员" : "See membership" })).toHaveAttribute("href", "/member");
      await expect(sheet.getByRole("button", { name: zh ? "出 10 张" : "Write 10 cards" })).toHaveCount(0);
      await picture(`test-results/ai-members-${lang}.png`, "for someone who isn't a member");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
