/**
 * The pictures of 两清's 怎么用 (changle.ca/split/guide, src/split/Manual.tsx). Each is a piece of the real page with a
 * made-up table on it, in both languages, so what the page shows is what a phone shows. Run it again when one of these
 * screens changes:
 *
 *   npm run build && npx vite preview --port 4173     (in a window of its own)
 *   npx tsx scripts/split_manual_shots.ts --base http://127.0.0.1:4173
 *
 * It writes public/art/split-manual/<name>-<lang>-<hash>.webp, takes away the ones it replaces, and src/split/manualShots.ts:
 * how large each is, and where on it to tap. `--only a,b` takes just those; `--look <folder>` puts them there and changes
 * nothing. Nothing reaches a server: this script answers for 两清's and for the site's (`answer`).
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Locator, type Page } from "playwright";
import { accept, type Sent } from "../src/split/changes";
import type { Expense, Ledger } from "../src/split/core";
import { addExpense, startLedger } from "../src/split/ops";
import { qrPath } from "../src/split/invite";
import { say, type Word } from "../src/split/words";

type Lang = "zh" | "en";
const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
/** where the site built on this machine answers; the pages think they are at changle.ca, so that is what a link on a picture says */
const local = flag("--base") ?? "http://127.0.0.1:4173";
const base = "https://changle.ca";
const only = flag("--only")?.split(",");
const look = flag("--look");
const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const folder = look ?? join(site, "public/art/split-manual");
mkdirSync(folder, { recursive: true });

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** a Saturday evening: every picture is taken at the same moment */
const NOW = new Date(2027, 0, 9, 21, 30).getTime();
const SCALE = 2;
const [WIDTH, HEIGHT] = [390, 844];

// ---------- the made-up tables ----------
const NAMES = {
  zh: { me: "小北", a: "阿杰", b: "小美", c: "老王", d: "Kevin", bThen: "美美" },
  en: { me: "Noah", a: "Leo", b: "Emma", c: "Mia", d: "Kevin", bThen: "Ema" },
};
const NOTES = {
  zh: { now: "跨年大餐", then: "生日聚餐", hotpot: "火锅", taxi: "打车", ktv: "唱歌", drinks: "饮料", dinner: "晚饭", dish1: "烤鸭", dish2: "清蒸鱼", dish3: "春卷", dish4: "炒面", home: "合租", rent: "房租", net: "网费", trip: "周末滑雪", gas: "加油", room: "民宿", pass: "雪票", lunch: "午饭", deposit: "退押金" },
  en: { now: "New Year dinner", then: "Birthday dinner", hotpot: "Hotpot", taxi: "Taxi", ktv: "Karaoke", drinks: "Drinks", dinner: "Dinner", dish1: "Roast duck", dish2: "Steamed fish", dish3: "Spring rolls", dish4: "Fried noodles", home: "Our flat", rent: "Rent", net: "Internet", trip: "Ski weekend", gas: "Gas", room: "Cabin", pass: "Lift passes", lunch: "Lunch", deposit: "Deposit back" },
};
const [NOW_ID, THEN_ID, MEAL_ID, HOME_ID, TRIP_ID] = ["guideNewYearDinner0001", "guideBirthdayDinner001", "guideNewYearDishes0001", "guideOurFlat0000000001", "guideSkiWeekend0000001"];
const KEY = "g".repeat(43);
const OWN = "h".repeat(43);

function tables(lang: Lang): { now: Ledger; then: Ledger; /** one with a receipt's lines on it */ meal: Ledger; /** a flat whose rent is due again */ home: Ledger; /** one with a list long enough to search */ trip: Ledger } {
  const [n, w] = [NAMES[lang], NOTES[lang]];
  const all = ["me", "a", "b", "c", "d"];
  const spent = (l: Ledger, id: string, at: number, payer: string, amount: number, note: string, category: Expense["category"], more: Partial<Expense> = {}) =>
    addExpense(l, { id, at, payer, amount, note, category, split: { how: "equal", among: l.members.map((m) => m.id) }, ...more } as Parameters<typeof addExpense>[1]);
  let now = startLedger(NOW_ID, w.now, "CAD", all.map((id) => ({ id, name: n[id as "me"] })));
  now = spent(now, "hotpot", NOW - 27 * HOUR, "me", 26_000, w.hotpot, "food", { tip: 4_000 } as Partial<Expense>);
  now = spent(now, "taxi", NOW - 25 * HOUR, "a", 4_500, w.taxi, "transport");
  now = spent(now, "ktv", NOW - 24 * HOUR, "a", 12_000, w.ktv, "fun");
  now = spent(now, "drinks", NOW - 2 * HOUR, "b", 6_000, w.drinks, "food");
  let then = startLedger(THEN_ID, w.then, "CAD", [{ id: "me", name: n.me }, { id: "a", name: n.a }, { id: "b", name: n.bThen }]);
  then = spent(then, "dinner", NOW - 9 * DAY, "me", 9_000, w.dinner, "food");
  let meal = startLedger(MEAL_ID, w.now, "CAD", now.members);
  const dish = (id: string, name: string, amount: number, by?: Record<string, number>) => ({ id, name, amount, ...(by ? { by } : {}) });
  const items = [dish("i1", w.dish1, 2_800, { me: 1, a: 1 }), dish("i2", w.dish2, 1_600, { b: 1 }), dish("i3", w.dish3, 900), dish("i4", w.dish4, 1_200, { c: 1, d: 1 })];
  meal = spent(meal, "dinner", NOW - 3 * HOUR, "me", 6_500, w.dinner, "food", { items } as Partial<Expense>);
  let home = startLedger(HOME_ID, w.home, "CAD", now.members.slice(0, 3));
  home = spent(home, "rent", NOW - 31 * DAY, "me", 240_000, w.rent, "lodging");
  home = spent(home, "net", NOW - 12 * DAY, "a", 7_500, w.net, "other");
  let trip = startLedger(TRIP_ID, w.trip, "CAD", now.members);
  trip = spent(trip, "room", NOW - 50 * HOUR, "me", 42_000, w.room, "lodging");
  trip = spent(trip, "pass", NOW - 34 * HOUR, "a", 54_500, w.pass, "fun");
  trip = spent(trip, "gas1", NOW - 33 * HOUR, "b", 6_200, w.gas, "transport");
  trip = spent(trip, "lunch", NOW - 30 * HOUR, "c", 9_800, w.lunch, "food");
  trip = spent(trip, "hotpot", NOW - 26 * HOUR, "a", 18_600, w.hotpot, "food");
  trip = spent(trip, "gas2", NOW - 5 * HOUR, "b", 5_400, w.gas, "transport");
  return { now, then, meal, home, trip };
}

// ---------- a server and a site for them ----------
type Room = { seq: number; ledger: Ledger; seen: Map<string, boolean>; log: { seq: number; at: number; sent: Sent }[] };
const user = (lang: Lang) => ({ id: "guideuser1", name: NAMES[lang].me, city: "", gender: "", bio: "", av: 0, ac: 2, handle: "noah", since: 0, email: "noah@example.com", phone: "", admin: false, member: { tier: "gift", until: null, since: 0 } });

async function phone(lang: Lang, { signedIn = true, ledgers = [] as Ledger[], unknown = false, /** this phone started them */ starter = false, /** the server has these, and the phone doesn't hold them */ elsewhere = [] as Ledger[] } = {}): Promise<{ page: Page; close: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, locale: lang === "zh" ? "zh-CN" : "en-CA", timezoneId: "America/Vancouver", reducedMotion: "reduce", serviceWorkers: "block", userAgent: "changle-split-guide/1.0 (Linux; Android 14) Chrome Mobile" });
  const rooms = new Map<string, Room>([...ledgers, ...elsewhere].map((ledger) => [ledger.id, { seq: 1, ledger, seen: new Map(), log: [] }]));
  let people = ledgers.flatMap((l) => l.members.filter((m) => m.id === "a" || m.id === "b").map((m) => ({ ledger: l.id, member: m.id, name: m.name, email: `${(lang === "zh" ? { a: "ajie", b: "xiaomei" } : { a: "leo", b: "emma" })[m.id as "a" | "b"]}@example.com` })));
  let auto: unknown = { days: null, skip: [], marks: {} };
  await ctx.clock.install({ time: NOW });
  await ctx.route(`${base}/**`, async (r) => {
    const u = new URL(r.request().url());
    const got = await fetch(local + u.pathname + u.search);
    await r.fulfill({ status: got.status, contentType: got.headers.get("content-type") ?? undefined, body: Buffer.from(await got.arrayBuffer()) });
  });
  await ctx.route("**/{cdn-cgi/rum,beacon.min.js}*", (r) => r.abort());
  await ctx.route("https://open.er-api.com/**", (r) => r.fulfill({ json: { result: "success", rates: { CAD: 1, USD: 0.72, CNY: 5.2, JPY: 110, HKD: 5.6, EUR: 0.66, GBP: 0.57, KRW: 990 } } }));
  await ctx.route((u) => u.pathname.startsWith("/api/") || u.pathname.startsWith("/split/api/"), async (r) => {
    const q = r.request();
    const u = new URL(q.url());
    const cors = { "access-control-allow-origin": new URL(base).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "*" };
    const json = (x: unknown, status = 200) => r.fulfill({ status, headers: cors, json: x });
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    if (!u.pathname.startsWith("/split/api/")) {
      if (u.pathname === "/api/me") return signedIn ? json({ user: user(lang) }) : json({ error: "signin" }, 401);
      if (u.pathname === "/api/fx") return json({ rates: { CAD: 1, USD: 0.72, CNY: 5.2, JPY: 110, HKD: 5.6, EUR: 0.66, GBP: 0.57, KRW: 990 }, at: NOW - HOUR, source: "guide" });
      if (u.pathname === "/api/status") return json({ paused: false });
      if (u.pathname === "/api/copy") return json({ zh: {}, en: {} });
      if (u.pathname === "/api/friends") return json({ friends: [], incoming: [], outgoing: [], blocked: [] });
      return u.pathname === "/api/auth/restore" ? r.fulfill({ status: 204, headers: cors }) : json({ ok: true });
    }
    const p = u.pathname.slice("/split/api".length);
    if (p === "/me/people") {
      if (q.method() === "PUT") people = [...((q.postDataJSON() as { people?: typeof people })?.people ?? []), ...people];
      return json({ people, on: true });
    }
    if (p.startsWith("/me/ledgers")) return json(q.method() === "GET" ? { ledgers: ledgers.map((l) => ({ id: l.id, key: KEY, ...(starter ? { owner: OWN } : {}), ...(unknown ? {} : { me: "me" }), name: l.name, at: NOW })) } : { ok: true });
    if (p.startsWith("/me/")) return json({ invitations: [], ok: true });
    if (p === "/ledgers" && q.method() === "POST") {
      const made = q.postDataJSON() as { id: string; name: string; currency: string; members: Ledger["members"] };
      const ledger = startLedger(made.id, made.name, made.currency, made.members);
      rooms.set(made.id, { seq: 1, ledger, seen: new Map(), log: [] });
      return json({ seq: 1, ledger });
    }
    const [, id, what] = /^\/ledgers\/([^/]+)(?:\/(\w+))?/.exec(p) ?? [];
    const room = rooms.get(id ?? "");
    if (!room) return json({ error: "notfound" }, 404);
    if (what === "changes") {
      const took = (q.postDataJSON() as { changes: Sent[] }).changes.map((sent) => {
        const got = accept(room.ledger, room.seen, sent);
        room.ledger = got.ledger;
        if (got.took === "new") room.log.push({ seq: ++room.seq, at: sent.at, sent });
        return got.took;
      });
      return json({ seq: room.seq, ledger: room.ledger, took });
    }
    if (what === "auto") {
      if (q.method() === "PUT") auto = { marks: {}, ...(q.postDataJSON() as object) };
      return json(auto);
    }
    if (what === "thank") return json({ thanks: {} });
    if (what === "mail") return json({ from: null, want: [], left: [] });
    if (what) return json({ ok: true });
    return json(u.searchParams.has("since") ? { seq: room.seq, changes: room.log.filter((l) => l.seq > Number(u.searchParams.get("since"))) } : { seq: room.seq, ledger: room.ledger });
  });
  await ctx.routeWebSocket(
    (u) => u.pathname.includes("/api/"),
    (ws) => {
      const room = rooms.get(/\/ledgers\/([^/]+)\/live/.exec(ws.url())?.[1] ?? "");
      if (room) ws.send(JSON.stringify({ t: "ledger", seq: room.seq, ledger: room.ledger }));
      ws.onMessage((m) => m === "ping" && ws.send("pong"));
    },
  );
  // (a phone hands things on to its own apps, and the buttons for that are on its screens)
  await ctx.addInitScript(() => {
    for (const [name, value] of [["share", () => Promise.resolve()], ["canShare", () => true]] as const) Object.defineProperty(navigator, name, { configurable: true, value });
  });
  await ctx.addInitScript(
    ([held, settings, session, user]) => {
      if (localStorage.getItem("changle.split.v2")) return;
      if (held) localStorage.setItem("changle.split.v2", held);
      localStorage.setItem("lazysusan.settings.v1", settings);
      localStorage.setItem("changle.split.swipeHint", "1");
      localStorage.setItem("changle.split.pushed", "1");
      if (session) {
        localStorage.setItem("changle.session", session);
        localStorage.setItem("changle.me", user);
      }
    },
    [ledgers.length ? JSON.stringify({ held: ledgers.map((l) => ({ key: KEY, ...(starter ? { owner: OWN } : {}), made: true, seq: 1, server: l, waiting: [], lost: [], ...(signedIn ? { acct: user(lang).id } : {}) })), me: unknown ? {} : Object.fromEntries(ledgers.map((l) => [l.id, "me"])) }) : "", JSON.stringify({ lang }), signedIn ? "guide-made-up-session" : "", JSON.stringify(user(lang))] as const,
  );
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => console.log(`  (the page: ${e.message})`));
  return { page, close: () => ctx.close() };
}

// ---------- taking one ----------
type Mark = [x: number, y: number, w: number, h: number];
type Shot = { file: string; w: number; h: number; marks: Mark[] };
const shots: Record<string, Partial<Record<Lang, Shot>>> = {};
const keep = (name: string) => !only || only.includes(name);
const failed: string[] = [];

/**
 * A piece of the page: what is round `of` (all of it, `pad` more on every side, as far as the phone is wide), with what to tap.
 * `top`, `bottom`: only so much of it, from its top or its foot.
 */
async function take(page: Page, lang: Lang, name: string, of: Locator[], marks: Locator[] = [], { pad = 0, top = 0, bottom = 0, whole = true } = {}) {
  if (!keep(name)) return;
  await page.waitForTimeout(500);
  const boxes = (await Promise.all(of.map((l) => l.first().boundingBox()))).filter((b) => b !== null);
  if (!boxes.length) throw new Error(`${name}: nothing to take a picture of`);
  let [y0, y1] = [Math.min(...boxes.map((b) => b.y)) - pad, Math.max(...boxes.map((b) => b.y + b.height)) + pad];
  if (top) y1 = Math.min(y1, y0 + top);
  if (bottom) y0 = Math.max(y0, y1 - bottom);
  [y0, y1] = [Math.max(0, Math.round(y0)), Math.min(HEIGHT, Math.round(y1))];
  const [x0, x1] = whole ? [0, WIDTH] : [Math.max(0, Math.round(Math.min(...boxes.map((b) => b.x)) - pad)), Math.min(WIDTH, Math.round(Math.max(...boxes.map((b) => b.x + b.width)) + pad))];
  const clip = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  const png = await page.screenshot({ clip });
  const at: Mark[] = [];
  for (const m of marks) {
    const b = await m.first().boundingBox();
    if (!b) throw new Error(`${name}: nothing to mark`);
    const part = (n: number, of: number) => Math.round((n / of) * 1000) / 10;
    at.push([part(b.x - x0, clip.width), part(b.y - y0, clip.height), part(b.width, clip.width), part(b.height, clip.height)]);
  }
  // (a browser makes the webp: there is nothing else to install)
  const webp = Buffer.from(
    (
      (await press.evaluate(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement("canvas");
        [c.width, c.height] = [img.width, img.height];
        c.getContext("2d")!.drawImage(img, 0, 0);
        return c.toDataURL("image/webp", 0.82);
      }, `data:image/png;base64,${png.toString("base64")}`)) as string
    ).split(",")[1],
    "base64",
  );
  const file = `${name}-${lang}-${createHash("sha256").update(webp).digest("hex").slice(0, 8)}.webp`;
  writeFileSync(join(folder, file), webp);
  (shots[name] ??= {})[lang] = { file, w: clip.width, h: clip.height, marks: at };
  console.log(`${file} ${clip.width}x${clip.height} ${Math.round(webp.length / 1024)} KB`);
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const press = await (await browser.newContext()).newPage();

for (const lang of ["zh", "en"] as const) {
  const t = (k: Word, blanks?: Record<string, string | number>) => say(lang, k, blanks);
  const [n, w] = [NAMES[lang], NOTES[lang]];
  const { now, then, meal, home, trip } = tables(lang);
  const dialog = (p: Page) => p.locator("dialog[open]").last();
  const by = (p: Page | Locator, k: Word, blanks?: Record<string, string | number>) => p.getByRole("button", { name: t(k, blanks), exact: true });
  const shut = async (p: Page) => {
    await p.keyboard.press("Escape");
    await p.waitForFunction(`!document.querySelector("dialog[open]")`);
    await p.waitForTimeout(200);
  };
  const open = async (p: Page, id = NOW_ID, view: "expenses" | "settle" = "expenses") => {
    await p.goto(`${base}/split/${id}`);
    await p.locator(".split-dock").first().waitFor();
    if (view === "settle") {
      await p.getByRole("tab", { name: t("settle") }).click();
      await p.locator("#split-settle svg.split-graph").waitFor();
    }
    await p.waitForTimeout(700);
  };

  /** one after the other on a phone of their own; one that can't be taken is said, and the rest go on */
  const scene = async (names: string[], how: Parameters<typeof phone>[1], go: (p: Page) => Promise<void>) => {
    if (!names.some(keep)) return;
    const { page, close } = await phone(lang, how);
    await go(page).catch((e) => {
      failed.push(`${names.join(", ")} (${lang}): ${`${e}`.split("\n").slice(0, 3).join(" ")}`);
      return page.screenshot({ path: join(look ?? "/tmp", `failed-${names[0]}-${lang}.png`) });
    });
    await close();
  };
  const spare = (p: Page) => p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  // ----- starting one, and friends coming in -----
  await scene(["start", "invite"], { signedIn: false }, async (p) => {
    await p.goto(`${base}/split`);
    await by(p, "start").click();
    const d = dialog(p);
    await d.locator("input").first().fill(w.now);
    const mine = d.locator("#split-who-me");
    if (!(await mine.count())) await d.locator(".split-party-me button").click();
    await mine.fill(n.me);
    for (const who of [n.a, n.b, n.c]) {
      await d.locator("#split-who-else").fill(who);
      await by(d, "add").click();
    }
    await spare(p);
    await take(p, lang, "start", [d], [by(d, "startIt")], { bottom: 545 });
    await by(d, "startIt").click();
    await p.locator("dialog[open] .split-invite-all svg[role=img]").waitFor();
    // (the code on the picture leads to 两清, not to a made-up ledger)
    const code = qrPath(`${base}/split?from=qr`)!;
    await p.evaluate(({ size, d }) => {
      const svg = document.querySelector("dialog[open] .split-invite-all svg[role=img]")!;
      svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
      svg.querySelector("path")!.setAttribute("d", d);
    }, code);
    await take(p, lang, "invite", [dialog(p).locator(".split-invite-all > :first-child")], [], { pad: 8 });
  });
  await scene(["who"], { ledgers: [now], unknown: true }, async (p) => {
    await p.goto(`${base}/split/${NOW_ID}`);
    await p.locator(".split-who .split-people").waitFor();
    await take(p, lang, "who", [p.locator(".split-who header"), p.locator(".split-who .split-people")], [p.locator(".split-who .split-person").nth(1)], { pad: 12 });
  });

  await scene(["people"], { ledgers: [now] }, async (p) => {
    await open(p);
    await p.locator(".split-seats-all").click();
    const d = dialog(p);
    await d.locator(".split-roll-row").first().waitFor();
    await d.locator("#split-add-person").fill(lang === "zh" ? "小林" : "Olivia");
    await spare(p);
    await take(p, lang, "people", [d], [by(d, "add"), d.locator(".split-roll-row").nth(2).locator(".ui-button-icon")], { top: 545 });
  });
  await scene(["again"], { ledgers: [now] }, async (p) => {
    await p.goto(`${base}/split`);
    await by(p, "start").first().click();
    const d = dialog(p);
    await d.locator("input").first().fill(w.trip);
    const last = d.getByRole("button", { name: t("sameTable") });
    await last.waitFor();
    await spare(p);
    await take(p, lang, "again", [d], [last], { bottom: 560 });
  });

  // ----- putting something down -----
  const typed = async (p: Page, digits: string) => {
    for (const c of digits) await p.locator(".split-keys").getByRole("button", { name: c, exact: true }).click();
  };
  await scene(["ways", "add", "split", "payers", "abroad"], { ledgers: [now, then] }, async (p) => {
    await open(p);
    await take(p, lang, "ways", [p.locator(".split-page > .split-dock")], [p.locator(".split-dock-way", { hasText: t("wayReceipt") })], { bottom: 92 });
    await by(p, "addExpense").click();
    await typed(p, "186");
    await take(p, lang, "add", [p.locator(".split-add")], [p.locator(".split-heads .split-head").first(), p.locator(".split-heads .split-head").last()], { top: 410 });
    await p.locator(".split-heads .split-head").last().click();
    await dialog(p).getByRole("radio", { name: t("shares") }).click();
    await dialog(p).getByRole("button", { name: t("oneMore", { who: n.a }) }).click();
    await take(p, lang, "split", [dialog(p)], [dialog(p).getByRole("radio", { name: t("shares") })], { top: 420 });
    await shut(p);
    await p.locator(".split-heads .split-head").first().click();
    await dialog(p).getByRole("radio", { name: t("paySeveral") }).click();
    const fields = dialog(p).locator("input");
    await fields.nth(0).fill("100");
    await fields.nth(1).fill("86");
    await spare(p);
    await take(p, lang, "payers", [dialog(p)], [dialog(p).getByRole("radio", { name: t("paySeveral") })], { top: 420 });
    await shut(p);
    await p.locator(".split-add button", { hasText: lang === "zh" ? "加元" : "CAD" }).first().click();
    await take(p, lang, "abroad", [dialog(p)]);
  });
  await scene(["refund"], { ledgers: [now] }, async (p) => {
    await open(p);
    await by(p, "addExpense").click();
    await typed(p, "50");
    await p.locator(".split-add button", { hasText: t("details") }).first().click();
    const d = dialog(p);
    await d.locator("input").first().fill(w.deposit);
    await spare(p);
    await d.locator(".split-more").click();
    const toggle = d.getByRole("button", { name: t("refundToggle") });
    await toggle.click();
    await toggle.scrollIntoViewIfNeeded();
    await take(p, lang, "refund", [d], [toggle], { bottom: 430 });
  });
  await scene(["monthly"], { ledgers: [home] }, async (p) => {
    await open(p, HOME_ID);
    await take(p, lang, "monthly", [p.locator(".split-settle-nudge"), p.locator("#split-list .split-row").first()], [by(p, "monthlyAdd")], { pad: 5 });
  });
  await scene(["search"], { ledgers: [trip] }, async (p) => {
    await open(p, TRIP_ID);
    await by(p, "search").click();
    const field = p.locator(".split-search input");
    await field.fill(w.gas);
    await p.waitForTimeout(400);
    await spare(p);
    await take(p, lang, "search", [p.locator(".split-search"), p.locator("#split-list .split-row").last()], [p.locator(".split-search")], { pad: 7 });
  });
  await scene(["say"], { ledgers: [now] }, async (p) => {
    await open(p);
    await p.locator(".split-dock-way", { hasText: t("waySentence") }).click();
    const d = dialog(p);
    await d.locator("textarea").fill(lang === "zh" ? `火鸡 180 我买的，红酒 60 ${n.a}带的` : `Turkey 180 by me, wine 60 by ${n.a}`);
    await p.waitForTimeout(400);
    await take(p, lang, "say", [d], [d.locator(".ui-sheet-footer .ui-button-primary")]);
  });
  await scene(["claim"], { ledgers: [meal] }, async (p) => {
    await open(p, MEAL_ID);
    await p.locator("#split-list .split-row", { hasText: w.dinner }).first().click();
    await p.waitForTimeout(400);
    await take(p, lang, "claim", [dialog(p)], [dialog(p).locator(".split-claim-tap").nth(1)], { top: 530 });
  });
  await scene(["slide"], { ledgers: [now] }, async (p) => {
    await open(p);
    const row = p.locator("#split-list .split-rows > li", { hasText: w.drinks }).first();
    await row.scrollIntoViewIfNeeded();
    const box = (await row.boundingBox())!;
    const cdp = await p.context().newCDPSession(p);
    const touch = (type: string, x?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: box.y + box.height / 2 }] } as never);
    await touch("touchStart", 330);
    for (let x = 320; x >= 150; x -= 10) {
      await touch("touchMove", x);
      await p.waitForTimeout(16);
    }
    await touch("touchEnd");
    await take(p, lang, "slide", [p.locator("#split-list .split-rows > li").first(), p.locator("#split-list .split-rows > li").nth(2)], [], { pad: 6 });
  });

  // ----- settling -----
  await scene(["settle", "hub"], { ledgers: [now], starter: true }, async (p) => {
    await open(p, NOW_ID, "settle");
    const picture = p.locator("#split-settle svg.split-graph");
    const ways = p.getByRole("radiogroup", { name: t("settleWay") });
    await take(p, lang, "settle", [picture, ways], [], { pad: 10 });
    await ways.getByRole("radio", { name: t("wayHub") }).click();
    await p.waitForTimeout(600);
    await take(p, lang, "hub", [picture, p.locator(".split-hub")], [ways.getByRole("radio", { name: t("wayHub") }), p.locator(".split-hub-keep .ui-switch > i")], { pad: 10 });
  });
  await scene(["statement"], { ledgers: [now] }, async (p) => {
    await open(p);
    await p.locator(".split-seat").first().click();
    await take(p, lang, "statement", [dialog(p)], [], { top: 545 });
  });
  await scene(["paid"], { ledgers: [now] }, async (p) => {
    await open(p, NOW_ID, "settle");
    const list = p.locator("#split-settle .split-due");
    await list.first().locator("button.split-due-ring").click();
    await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector(".ui-toast")?.remove());
    await list.first().evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await take(p, lang, "paid", [list.first(), list.nth(2)], [list.nth(1).locator("button.split-due-ring")], { pad: 6 });
  });
  await scene(["cover"], { ledgers: [now] }, async (p) => {
    await open(p);
    await p.locator(".split-seats-head .ui-button").click();
    for (const who of [n.b, n.d]) await dialog(p).locator(".split-pick", { hasText: who }).first().click();
    await take(p, lang, "cover", [dialog(p)], [dialog(p).locator(".split-picks")]);
  });
  await scene(["transfer", "adjust"], { ledgers: [now] }, async (p) => {
    await open(p, NOW_ID, "settle");
    await p.locator("#split-settle .split-due .split-row", { hasText: n.c }).first().click();
    await take(p, lang, "transfer", [dialog(p).locator(".ui-sheet-handle"), by(dialog(p), "cover")], [by(dialog(p), "adjust"), by(dialog(p), "cover")], { pad: 20 });
    await by(dialog(p), "adjust").click();
    await typed(p, "20");
    await take(p, lang, "adjust", [dialog(p)], [dialog(p).getByRole("radiogroup", { name: t("adjustHow") })], { top: 545 });
  });
  await scene(["poster", "look"], { ledgers: [now] }, async (p) => {
    await open(p, NOW_ID, "settle");
    // (on a lower screen: the picture's head and the buttons under it, on one that isn't too long)
    await p.setViewportSize({ width: WIDTH, height: 600 });
    await by(p, "sendPicture").click();
    await p.waitForTimeout(1800);
    await take(p, lang, "poster", [dialog(p)], [by(dialog(p), "pictureShare")]);
    await shut(p);
    await p.setViewportSize({ width: WIDTH, height: HEIGHT });
    await p.locator(".split-view-button").click();
    await p.waitForTimeout(800);
    await take(p, lang, "look", [dialog(p)], [by(dialog(p), "sendViewLink")]);
  });
  // (and on the phone of somebody it was sent to, who has said who they are)
  const without = addExpense(now, { id: "brunch", at: NOW - HOUR, payer: "a", amount: 5_200, note: w.lunch, category: "food", split: { how: "equal", among: ["me", "a"] } } as Parameters<typeof addExpense>[1]);
  await scene(["looked"], { signedIn: false, elsewhere: [without] }, async (p) => {
    await p.goto(`${base}/split/${NOW_ID}#v=${KEY}`);
    await dialog(p).locator(".split-looks-one", { hasText: n.c }).click();
    await p.waitForFunction(`!document.querySelector("dialog[open]")`);
    await p.waitForTimeout(400);
    await take(p, lang, "looked", [p.locator(".split-viewing-line"), p.locator("#split-list .split-row").nth(1)], [p.locator(".split-viewing-as")], { pad: 6 });
  });
  await scene(["worked"], { signedIn: false, elsewhere: [now] }, async (p) => {
    await p.goto(`${base}/split/${NOW_ID}#v=${KEY}`);
    await dialog(p).locator(".split-looks-one", { hasText: n.c }).click();
    await p.waitForFunction(`!document.querySelector("dialog[open]")`);
    await p.getByRole("tab", { name: t("settle") }).click();
    await p.locator("#split-settle .split-rows .split-row").first().click();
    await p.waitForTimeout(600);
    const sum = dialog(p).locator(".split-worked");
    await sum.evaluate((el) => el.scrollIntoView({ block: "end" }));
    await take(p, lang, "worked", [sum], [], { pad: 16 });
  });

  // ----- what the last one left -----
  await scene(["import", "part"], { ledgers: [now, then] }, async (p) => {
    await open(p);
    await p.locator(".split-import-button").click();
    await dialog(p).locator(".split-same").waitFor();
    await p.waitForTimeout(600);
    await take(p, lang, "import", [dialog(p)], [dialog(p).locator(".split-same-answers > button").first()]);
    await dialog(p).locator(".split-same-answers > button").first().click();
    await dialog(p).locator(".ui-sheet-footer .ui-button-primary").click();
    await p.waitForFunction(`!document.querySelector("dialog[open]")`);
    await p.waitForTimeout(600);
    await p.locator("#split-list .split-row", { hasText: w.then }).first().click();
    await take(p, lang, "part", [dialog(p)], [dialog(p).locator(".split-pick-ring").first()], { top: 330 });
  });

  // ----- asking, thanking, interest -----
  await scene(["remind"], { ledgers: [now] }, async (p) => {
    await open(p, NOW_ID, "settle");
    await p.locator("#split-settle .split-due .split-row", { hasText: n.c }).first().click();
    await p.waitForTimeout(400);
    const send = by(dialog(p), "remindShare", { who: n.c });
    const mail = by(dialog(p), "remindMail");
    await take(p, lang, "remind", [dialog(p).locator(".split-figure"), mail], [send], { pad: 14 });
  });
  // (each opened from its line under the list, as it is in the steps)
  await scene(["everyone", "auto", "mails", "late"], { ledgers: [now] }, async (p) => {
    await open(p, NOW_ID, "settle");
    for (const [name, line, tap, how] of [
      ["everyone", ".split-all-row", ".ui-sheet-footer .ui-button-primary", {}],
      ["auto", ".split-auto-row", ".split-stepper", { top: 545 }],
      ["mails", ".split-mails-row", ".split-mails-switch", { top: 545 }],
      ["late", "button.split-late", ".split-stepper", {}],
    ] as const) {
      if (!keep(name)) continue;
      const row = p.locator(line).first();
      await row.scrollIntoViewIfNeeded();
      await row.click();
      await p.waitForTimeout(700);
      await take(p, lang, name, [dialog(p)], [dialog(p).locator(tap).first()], how);
      await shut(p);
    }
  });
  await scene(["person"], { ledgers: [now] }, async (p) => {
    await open(p);
    await p.locator(".split-seat").first().click();
    await by(dialog(p), "personEdit").click();
    const pay = dialog(p).locator(".split-person-pay-field input");
    await pay.fill(lang === "zh" ? "xiaobei@example.com" : "noah@example.com");
    await spare(p);
    await take(p, lang, "person", [dialog(p).locator(".split-person-edit")], [pay], { pad: 12 });
  });
  await scene(["menu", "world"], { ledgers: [now] }, async (p) => {
    await open(p);
    await by(p, "more").click();
    await take(p, lang, "menu", [dialog(p)], [], { top: 620 });
    await dialog(p).getByRole("button", { name: new RegExp(t("worldPick")) }).click();
    await p.waitForTimeout(600);
    await take(p, lang, "world", [dialog(p)], [], { top: 470 });
  });
  await scene(["review"], { ledgers: [now] }, async (p) => {
    await open(p);
    await by(p, "more").click();
    await dialog(p).getByRole("button", { name: new RegExp(t("reviewTitle" as Word)) }).click();
    await p.waitForTimeout(1200);
    await take(p, lang, "review", [p.locator(".split-page").last()], [], { top: 545 });
  });
}

await browser.close();
if (!look) {
  const file = join(site, "src/split/manualShots.ts");
  const was = only ? (JSON.parse(/SHOTS = (\{[\s\S]*\}) as/.exec(readFileSync(file, "utf8"))?.[1] ?? "{}") as typeof shots) : {};
  const all = { ...was, ...shots };
  const used = new Set(Object.values(all).flatMap((s) => Object.values(s).map((x) => x.file)));
  for (const f of readdirSync(folder)) if (f.endsWith(".webp") && !used.has(f)) rmSync(join(folder, f));
  writeFileSync(
    file,
    `/** Written by scripts/split_manual_shots.ts: the pictures of 怎么用, how large each is, and where on it to tap (x, y, width and height, in hundredths of it). */\nexport type Shot = { file: string; w: number; h: number; marks: [number, number, number, number][] };\nexport const SHOTS = ${JSON.stringify(all, null, 1)} as Record<string, Record<"zh" | "en", Shot>>;\n`,
  );
}
if (failed.length) {
  console.log(`\nnot taken:\n${failed.join("\n")}`);
  process.exit(1);
}
