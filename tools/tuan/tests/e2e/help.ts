// What the phone-in-a-browser tests share: a shop and a group buy made through the API (as the
// owner's panel and a merchant's own pages do), the merchant's own view of it, a phone of its own
// (a browser context: its own storage), and catching what a page copies.
import { expect, type APIRequestContext, type APIResponse, type Browser, type BrowserContext, type Page, type Route, type Locator } from "@playwright/test";
import type { Made, MyOfferDoc, MyOfferPage, OfferPage, OrderPage } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";

export const DAY = 86_400_000;
/** WeChat's browser on an iPhone that is set to English (WeChat says its own language at the end). */
export const WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003200) NetType/WIFI Language/en";
export const ORDER_URL = /\/tuan\/o\/[2-9A-HJKMNP-Z]{6}$/;
export const as = (session: string) => ({ authorization: `Bearer ${session}` });
export const word = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z]/g, "x");

/**
 * What an address answers, all of it, for a test that changes it on the way: a merchant's page that looks again asks
 * only whether anything has changed since (T104, src/client/api.ts `lookAgain`), and is told no more than that.
 */
export function whole(route: Route): Promise<APIResponse> {
  const { "x-since": _, ...headers } = route.request().headers();
  return route.fetch({ headers });
}

/** A shop of its own and a group buy in it, open for a day: tests/sample.ts, with `more` on top (`of`: on top of the shop's own). The leader's account runs the shop. */
export async function start(request: APIRequestContext, more: Record<string, unknown> = {}, of: Record<string, unknown> = {}): Promise<{ id: string; url: string; slug: string }> {
  const slug = `rice-${word()}`;
  const shop = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "大米团（测试）", about: "每周一团，周五到货。", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com\n备注里写订单号", members: ["leader@example.com"], ...of } });
  expect(shop.status(), await shop.text()).toBe(200);
  const made = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: { ...offerDoc(Date.now() + DAY), ...more } });
  expect(made.status(), await made.text()).toBe(201);
  const { id } = (await made.json()) as Made;
  return { id, url: `/tuan/t/${id}`, slug };
}

/** A shop with no group buy in it yet, run by the leader's account. Both engines use one database: each run's shop has a name of its own. */
export async function shopOnly(request: APIRequestContext): Promise<{ slug: string; name: string }> {
  const slug = `new-${word()}`;
  const name = `新开的小店 ${slug.slice(4)}`;
  const shop = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, contact: "微信 new-shop", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(shop.status(), await shop.text()).toBe(200);
  return { slug, name };
}

/** A shop of this kind whose own goods, each with a picture, are called these (`more`: on top of each, by its place; `of`: on top of the list's own). Run by the leader's account. */
export async function shopOf(request: APIRequestContext, kind: string, names: string[], more: Record<number, Record<string, unknown>> = {}, of: Record<string, unknown> = {}): Promise<{ slug: string; name: string; id: string }> {
  const slug = `shops-${word()}`;
  const name = `好好小店 ${slug.slice(6)}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, kind, contact: "微信 shops-test", pay: "现金", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const headers = as(SESSION.leader);
  const jpeg = { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const photo = ((await (await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: jpeg, small: jpeg } })).json()) as { id: string }).id;
  const { id } = (await (await request.post(`/tuan/api/my/shops/${slug}/store`, { headers, data: {} })).json()) as Made;
  const { offer } = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: { ...offerDoc(Date.now() + DAY), title: offer.title, items: names.map((one, at) => ({ name: one, price: 1200, unit: "each", photo, ...more[at] })), ...of, open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  return { slug, name, id };
}
/** Pictures that differ, as a phone's album has them: small squares, each of its own color. */
export const pictures = (n: number) =>
  Array.from({ length: n }, (_, at) => {
    const side = 16;
    const dots = Buffer.alloc(side * side * 3, Buffer.from([40 + at * 70, 200 - at * 60, 120]));
    const head = Buffer.alloc(54);
    head.write("BM");
    head.writeUInt32LE(54 + dots.length, 2);
    head.writeUInt32LE(54, 10);
    head.writeUInt32LE(40, 14);
    head.writeInt32LE(side, 18);
    head.writeInt32LE(side, 22);
    head.writeUInt16LE(1, 26);
    head.writeUInt16LE(24, 28);
    return { name: `${at}.bmp`, mimeType: "image/bmp", buffer: Buffer.concat([head, dots]) };
  });
/** Everything the merchant sees of a group buy. */
export const sheets = async (request: APIRequestContext, id: string) => (await (await request.get(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader) })).json()) as MyOfferPage;

/** A shop's own goods, to order any day, started and opened with the sample's goods (and so many more, 小料 1, 小料 2…: a big enough list has its best sellers and its own search): their group buy's id. */
export async function storeOf(request: APIRequestContext, slug: string, more = 0, /** what some of its goods have besides, by name */ also: Record<string, object> = {}): Promise<string> {
  const made = await request.post(`/tuan/api/my/shops/${slug}/store`, { headers: as(SESSION.leader), data: {} });
  expect(made.ok(), await made.text()).toBe(true);
  const { id } = (await made.json()) as Made;
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as MyOfferDoc;
  const sample = offerDoc(Date.now() + DAY);
  const extra = Array.from({ length: more }, (_, n) => ({ section: "小料", name: `小料 ${n + 1}`, price: 300, unit: "each" as const }));
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { ...sample, items: [...sample.items, ...extra].map((one) => ({ ...one, ...also[one.name] })), title: doc.offer.title, open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  return id;
}

/** The group buy as anyone sees it. */
export const offerOf = async (request: APIRequestContext, id: string) => (await (await request.get(`/tuan/api/offers/${id}`)).json()) as OfferPage;

/** Each of these orders comes from a network of its own: one may place 300 in a day, and the whole run places more. */
let networks = 0;
/** An order sent straight to the API, as a phone would: `lines` are [the start of an item's name, amount]. Picked up at the first point unless `more` says otherwise. */
export async function order(request: APIRequestContext, id: string, who: { name: string; phone: string }, lines: [string, number][], more: Record<string, unknown> = {}): Promise<OrderPage> {
  const offer = await offerOf(request, id);
  const item = (name: string) => offer.items.find((one) => one.name.startsWith(name))!.id;
  const sent = await request.post(`/tuan/api/offers/${id}/orders`, { headers: { "cf-connecting-ip": `198.51.101.${1 + (networks++ % 250)}` }, data: { key: `${word()}${word()}${word()}`, ...who, how: "pickup", pickupId: offer.points[0].id, lines: lines.map(([name, qty]) => ({ itemId: item(name), qty })), ...more } });
  expect(sent.status(), await sent.text()).toBe(201);
  return (await sent.json()) as OrderPage;
}

const phones: BrowserContext[] = [];
/** Put away the phones a test used (each spec does, after every test): one browser serves the whole run, and it shouldn't end it holding dozens. */
export async function putAway(): Promise<void> {
  for (const context of phones.splice(0)) await context.close();
}

/** A page of the site's, stood in for: it takes part in the pages' slide, as the site's do. */
export const ELSEWHERE = "<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover'><style>@view-transition{navigation:auto}</style><h1>elsewhere</h1>";

/**
 * A phone of its own. `session`: signed in at changle.ca with that account (the site keeps the sign-in
 * in the phone's storage). `shut`: the front page asks for a sign-in; `first`: an order does (the rooms server's word on it).
 */
export async function phone(browser: Browser, options: Parameters<Browser["newContext"]>[0] & { session?: string; shut?: boolean; first?: boolean } = {}): Promise<Page> {
  const { session, shut = false, first = false, ...rest } = options;
  const context = await browser.newContext(rest);
  phones.push(context);
  // (answered in the page and not with `route`: once that is on, Playwright's WebKit sends a picture's upload without its body)
  await context.addInitScript(([tuan, order]) => {
    const ask = window.fetch;
    window.fetch = (what, how) => (String(what) === "https://rooms.changle.ca/api/doors" ? Promise.resolve(Response.json({ tuan, order })) : ask.call(window, what, how));
  }, [shut, first]);
  // (what `turned` asks for)
  await context.addInitScript(() => {
    const turns: string[] = [];
    Reflect.set(window, "turns", turns);
    new MutationObserver(() => document.documentElement.dataset.flip && turns.push(document.documentElement.dataset.flip)).observe(document, { subtree: true, attributeFilter: ["data-flip"] });
  });
  if (session) await context.addInitScript((token) => localStorage.setItem("changle.session", token), session);
  return context.newPage();
}

/** The page turned this way ("push", "pop", "tab") since this was last asked. Heard as it happens: a turn is over before a slow machine looks. */
export async function turned(page: Page, how: "push" | "pop" | "tab"): Promise<void> {
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "turns") as string[])).toContain(how);
  await page.evaluate(() => void (Reflect.get(window, "turns") as string[]).splice(0));
}

/** Keep what this page copies where the test can read it. (Reading the real clipboard needs a permission only Chromium can grant.) */
export const catchCopies = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => void ((window as unknown as { copied: string }).copied = text) } });
  });
export const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied?: string }).copied);

/**
 * Everything moving on the page, at its end (cards rising in, a stepper popping): what's measured or
 * read is what stays on the screen. Ended, not waited for: a browser may hold back the motion of
 * what's off the screen until it scrolls into sight (WebKit), and a check reading the page then reads
 * it halfway.
 */
export async function still(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // (what ends may set off something else, and a page may still be drawing: again, until two frames go by with nothing new)
    for (let quiet = 0, tries = 0; quiet < 2 && tries < 120; tries++) {
      // (a page being turned, src/client/nav.ts: the next one is drawn, and rises in, only once the last one is taken down)
      let moved = document.documentElement.hasAttribute("data-flip");
      for (const motion of document.getAnimations()) {
        // (motion in time only: what follows the scroll has no end to go to, nor what goes round for ever)
        if (motion.timeline !== document.timeline || motion.playState === "finished") continue;
        try {
          if (motion.effect?.getComputedTiming().endTime === Infinity) continue;
          motion.finish();
          moved = true;
        } catch {
          // (no end after all)
        }
      }
      quiet = moved ? 0 : quiet + 1;
      await new Promise((done) => requestAnimationFrame(() => done(undefined)));
    }
  });
}

/** 放到手机桌面 (T116): a bell on an iPhone still in Safari opened how to put the app on its home screen; read, it's put away again. */
export async function taught(page: Page): Promise<void> {
  const guide = page.getByRole("dialog", { name: "放到手机桌面" });
  await expect(guide.locator(".put-why")).toContainText("iPhone 要先放到桌面，才能通知你");
  await guide.getByRole("button", { name: "关闭" }).click();
  // (gone down all the way: a merchant's page doesn't look for new orders under a sheet)
  await expect(page.locator(".sheet")).toHaveCount(0);
}

/**
 * The `n`th day still open in a calendar (src/client/ui/Calendar.tsx, a month at a time), counted from the first it shows:
 * on in the next month when this one hasn't that many left. (Near a month's end it hasn't: these tests run every day.)
 */
export async function openDay(root: Page | Locator, n: number): Promise<Locator> {
  const open = root.locator('.cal-day[data-state="open"]');
  await expect(open.first()).toBeVisible();
  const left = await open.count();
  if (left > n) return open.nth(n);
  await root.getByRole("button", { name: /^(?:下个月|The next month)$/ }).click();
  return open.nth(n - left);
}

/**
 * One more or one less of a good, on its picture (T240, src/client/ui/PicStepper.tsx): how many are in the cart
 * folds to a number once the page is scrolled on, and a tap on that opens it again. `what` is the button's word,
 * with the good's name: 增加 大米.
 */
export async function step(within: Page | Locator, what: string): Promise<void> {
  const name = what.slice(what.indexOf(" ") + 1);
  const button = within.getByRole("button", { name: what, exact: true });
  const folded = within.getByRole("button", { name: new RegExp(`(改数量 |Change how many: )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
  await expect(async () => {
    if (await folded.count()) await folded.first().click({ timeout: 2000 });
    await button.first().click({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
}

/**
 * On from 结算前再看看 (T249, src/client/ui/Extra.tsx), which 去结算 comes by once a cart where the shop has two more goods with
 * pictures to show. Whether it has may hang on the day of the week, where some are had on some days only: then checkout is there.
 */
export async function passExtra(page: Page): Promise<void> {
  const on = page.locator(".extra-goods + .dock .btn-primary");
  await on.or(page.locator("form.page")).first().waitFor();
  if (await on.count()) await on.click();
}

/** A part of the editor folded to a row (T95, src/client/ui/Editor.tsx), opened by its name. */
export async function unfold(page: Page, name: string): Promise<void> {
  const fold = page.locator("details.fold").filter({ has: page.locator("summary strong", { hasText: new RegExp(`^${name}$`) }) });
  if (!(await fold.evaluate((one) => (one as HTMLDetailsElement).open))) await fold.locator("summary").click();
}

/**
 * Every button, link and field in sight is at least 44 by 44 (a choice's whole row counts for its
 * radio or its tick box), and nothing reaches past the screen's edges (but what scrolls sideways inside
 * its own strip: the section chips, this phone's orders on home, home's finds once there are more
 * than a few, demo shops, the cart's 凑单, checkout's days to book, on a shop's page its chips, its
 * first shelf, its latest reviews and its next times to book, a hall's day across its tables, the
 * views of a merchant's orders, what a shop made before, the lines ready to send on an order, and those ready for a gift's card).
 */
export async function fits(page: Page, where: string): Promise<void> {
  // (sizes are measured when nothing is still moving: a stepper popping in is smaller for a moment)
  await still(page);
  // (the phone's own width: on a phone, innerWidth grows with a page that's too wide)
  const screen = page.viewportSize()!.width;
  const found = await page.evaluate((screen) => {
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 20)}"`;
    const small: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("a, button, input, textarea, select")) {
      const target = el.matches('input[type="radio"], input[type="checkbox"]') ? (el.closest("label") ?? el) : el;
      const box = target.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      // (a box nobody sees, on a form: there's nothing to tap)
      if (el.tabIndex < 0 && el.closest('[aria-hidden="true"]')) continue;
      if (box.width < 43.5 || box.height < 43.5) small.push(`${name(el)} ${Math.round(box.width)}×${Math.round(box.height)}`);
    }
    const wide: string[] = [];
    // (what slides under a finger, and the road a van goes along: each cuts off what's past its own edge)
    const strips = ".tabs, .again, .goods-row, .goods-large, .stores-row, .gallery-track, .coupons, .fill-row, .slot-days, .shop-chips, .reviews-row, .deck-row, .when-days, .book-next-times, .timeline, .wb-views, .made-shots, .made-like-row, .talk-lines, .gift-lines, .road-way, .pick-goods";
    for (const el of document.querySelectorAll("#app *")) {
      if (el.closest(strips) && !el.matches(strips)) continue;
      const box = el.getBoundingClientRect();
      if (box.left < -0.5 || box.right > screen + 0.5) wide.push(`${name(el)} ${Math.round(box.left)}…${Math.round(box.right)}`);
    }
    return { small, wide, page: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - screen };
  }, screen);
  expect(found.small, `${where}: too small to tap`).toEqual([]);
  expect(found.wide, `${where}: past the screen's edge`).toEqual([]);
  expect(found.page, `${where}: the page is wider than the screen`).toBeLessThanOrEqual(0);
}

/** Who's ordering, typed at checkout: a phone that ordered before shows them as a card, opened first to change. */
export async function typeWho(page: Page, name: string, phone: string): Promise<void> {
  await page.locator("form.page").waitFor();
  const card = page.locator(".who-card");
  if (await card.isVisible()) await card.getByRole("button", { name: "改称呼和电话" }).click();
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="phone"]', phone);
}
