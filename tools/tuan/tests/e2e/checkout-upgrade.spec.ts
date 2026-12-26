import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, offerOf, order, ORDER_URL, sheets, start, storeOf } from "./help.ts";

// Use whole future days so neither midnight nor the booking cutoff can split the first row.
const today = new Date(vancouverDay(Date.now())).getUTCDay();
const slots = { days: [2, 3, 4].map(n => (today + n) % 7), from: 660, to: 720, length: 30, cap: 1, lead: 0, ahead: 5 };
const buyer = { name: "Test Fern", phone: "6045550164" };
const headers = as(SESSION.leader);
const cart = (page: Page, id: string) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}"), "tuan.cart." + id);

/** What it took to draw the page: the scripts of the others come once the phone has nothing else to do. Pictures aren't counted. */
const weighs = (page: Page) =>
  page.evaluate(() => {
    const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    // (not the pictures; nor the letters of the numbers, which on one run are asked for just before the page says it's loaded and on the next just after)
    const files = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter(e => e.startTime < visit.loadEventStart && !/\/tuan\/(?:img|assets\/fonts)\//.test(e.name));
    return [visit, ...files].reduce((sum, e) => sum + e.transferSize, 0);
  });

async function seed(page: Page, id: string, item: string, remembered = false) {
  await page.addInitScript(({ id, item, me }) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("tuan.cart." + id, JSON.stringify({ [item]: 1000 }));
    if (me) localStorage.setItem("tuan.me", JSON.stringify(me));
  }, { id, item, me: remembered ? buyer : null });
}

for (const width of [320, 390]) {
  test(`01 · pickup → unchosen time → contact at ${width}`, async ({ page, request }) => {
    const { id, url } = await start(request, { slots });
    const { items, slots: days } = await offerOf(request, id);
    const small = width === 320;
    if (!small) await order(request, id, buyer, [[items[0].name, 1000]], { slot: days![0].slots[0].at });
    await page.setViewportSize({ width, height: small ? 568 : 844 });
    await page.emulateMedia({ reducedMotion: small ? "reduce" : "no-preference" });
    await seed(page, id, items[0].id, !small);
    await page.goto(url + "?go=checkout");
    if (small) await page.locator("form .bar-lang").click();
    // Read the very next frame, before a polling assertion could hide a jump.
    const frame = await page.locator('[name="pickup"]').last().evaluate((input: HTMLInputElement) => new Promise(resolve => {
      input.click();
      requestAnimationFrame(() => {
        const first = document.querySelector(".slot:enabled")!;
        const dock = document.querySelector(".dock")!.getBoundingClientRect().top;
        const whole = (el: Element) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= dock && r.left >= 0 && r.right <= innerWidth;
        };
        resolve({
          heading: whole(document.querySelector("#slot-title")!),
          row: whole(document.querySelector(".slot")!) && whole(first),
          focused: document.activeElement === first,
          chosen: !!document.querySelector('.slot[aria-pressed="true"]'),
        });
      });
    }));
    expect(frame).toEqual({ heading: true, row: true, focused: true, chosen: false });
    await expect(page.locator("#slot-title")).toHaveText(small ? "Choose a pickup time" : "选取货时间");
    await page.keyboard.press("Enter");
    await expect(page.locator(small ? ".checkout-name" : ".who-card")).toBeFocused();
    if (small) {
      await page.keyboard.type("Fern");
      await expect(page.locator(".checkout-name")).toHaveValue("Fern");
    }
    await page.locator(".choices button").click();
    await page.locator(".choice").first().click();
    await expect(page.locator(".slot:enabled").first()).toBeFocused();
    await fits(page, "pickup");
  });
}

test("01 · a full day explains how to continue and an unscheduled offer still goes to name", async ({ page, request }) => {
  for (const scheduled of [false, true]) {
    // (two times a day: with one, a day that's full says so on its own button, menu-days.spec.ts)
    const { id, url } = await start(request, scheduled ? { slots: { ...slots, to: slots.from + 2 * slots.length } } : {});
    const { items, slots: days } = await offerOf(request, id);
    for (const { at } of days?.[0].slots ?? []) await order(request, id, buyer, [[items[0].name, 1000]], { slot: at });
    await page.goto(url);
    await page.getByRole("button", { name: "加一份 " + items[0].name }).click();
    await page.locator(".dock .btn-primary").click();
    await page.locator(".choice").first().click();
    if (!scheduled) {
      await expect(page.locator(".checkout-name")).toBeFocused();
      continue;
    }
    await expect(page.getByText("这天约满了，换一天")).toBeVisible();
    await page.locator(".bar-lang").click();
    await expect(page.getByText("Fully booked. Pick another day")).toBeVisible();
    await page.locator(".slot-day").nth(1).click();
    await expect(page.locator(".slot:enabled")).toHaveCount(2);
    await expect(page.getByText("Fully booked. Pick another day")).toHaveCount(0);
  }
});

async function repeat(page: Page, request: APIRequestContext, sold = false) {
  const { slug } = await start(request);
  const id = await storeOf(request, slug);
  const path = `/tuan/api/my/offers/${id}/doc`;
  const doc = offerDoc(Date.now() + DAY);
  const { offer } = await offerOf(request, id);
  const items = [{ name: "Moon bun", unit: "bag", price: 1200 }, { name: "Sun bun", unit: "bag", price: 500, stock: 1000 }];
  const save = async (price: number) => {
    items[0].price = price;
    const saved = await request.post(path, { headers, data: { ...doc, title: offer.title, items, open: true, slots, rules: [] } });
    expect(saved.ok(), await saved.text()).toBe(true);
  };
  await save(1200);
  const current = await offerOf(request, id);
  current.points.forEach(({ id }, i) => Object.assign(doc.points[i], { id }));
  current.items.forEach(({ id }, i) => Object.assign(items[i], { id }));
  const old = await order(request, id, buyer, current.items.slice(0, sold ? 2 : 1).map(item => [item.name, 1000]), { slot: current.slots![1].slots[0].at });
  const { code, tail } = old.order;
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers, data: { do: "picked", on: true } })).ok()).toBe(true);
  await page.addInitScript(({ me, code, tail }) => {
    localStorage.setItem("tuan.me", JSON.stringify(me));
    localStorage.setItem("tuan.orders", JSON.stringify([{ code, tail }]));
  }, { me: { ...buyer, pickup: current.points[0].name }, code, tail });
  await page.goto("/tuan/o/" + code);
  await page.getByRole("button", { name: "再来一单" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await cart(page, id)).toEqual({});
  return { id, code, save, items: current.items };
}

test("10 · four taps from receipt to a different order, with no intermediate list or automatic submit", async ({ page, request }) => {
  const { id, code } = await repeat(page, request);
  const add = page.getByRole("dialog").locator(".btn-primary");
  await expect(add).toHaveText("加入并去结算 · $12.00");
  await add.click();
  await expect(page.locator(".slot:enabled").first()).toBeFocused();
  await expect(page.getByRole("button", { name: "撤销" })).toBeVisible();
  await page.locator(".slot:enabled").first().click();
  await expect(page.locator(".who-card")).toBeFocused();
  expect((await sheets(request, id)).orders).toHaveLength(1);
  await page.locator('form [type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  expect(page.url()).not.toContain(code);
  expect((await sheets(request, id)).orders).toHaveLength(2);
});

test("10 · cart changed in a second tab, two subtotals, explicit combine and undo", async ({ page, request }) => {
  const { id, items } = await repeat(page, request);
  const other = await page.context().newPage();
  await other.goto("/tuan/t/" + id);
  await other.getByRole("button", { name: "加一份 Sun bun" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator(".btn-primary").click();
  await expect(dialog.locator("dd")).toHaveText(["$5.00", "$12.00"]);
  const before = { [items[1].id]: 1000 };
  expect(await cart(page, id)).toEqual(before);
  await dialog.getByRole("button", { name: "合并" }).click();
  await expect(page.locator("form .sums-total")).toContainText("$17.00");
  await page.getByRole("button", { name: "撤销" }).click();
  expect(await cart(page, id)).toEqual(before);
  await expect(page.locator(".dock-total")).toHaveText("$5.00");
});

test("10 · sold-out line stays out, price changes before confirmation and a real 409 before placement", async ({ page, request }) => {
  const { id, items, save } = await repeat(page, request, true);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("没货了");
  await save(1300);
  await dialog.locator(".btn-primary").click();
  await expect(dialog.getByRole("alert")).toHaveText("价格变了，请再看一眼");
  expect(await cart(page, id)).toEqual({});
  await dialog.locator(".btn-primary").click();
  await expect(dialog).toBeHidden();
  expect(await cart(page, id)).toEqual({ [items[0].id]: 1000 });
  await page.locator(".slot:enabled").first().click();
  await save(1400);
  const response = page.waitForResponse("**/offers/" + id + "/orders");
  await page.locator('form [type="submit"]').click();
  expect((await response).status()).toBe(409);
  await expect(page.getByRole("alert")).toContainText("$14.00");
  expect((await sheets(request, id)).orders).toHaveLength(1);
  await page.getByRole("button", { name: "确认下单 · $14.00" }).dblclick();
  await expect(page).toHaveURL(ORDER_URL);
  expect((await sheets(request, id)).orders).toHaveLength(2);
});

test("11 · cold checkout and refresh skip the catalog, including its pictures and history duplicates", async ({ page, request, browserName }) => {
  const { id, slug, url } = await start(request);
  const jpeg = { name: "bun.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const photo = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: jpeg, small: jpeg } });
  expect(photo.ok()).toBe(true);
  const doc = offerDoc(Date.now() + DAY);
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, {
    headers, data: { ...doc, items: [{ ...doc.items[0], photo: (await photo.json()).id }, doc.items[1]], open: true },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  const { items } = await offerOf(request, id);
  await seed(page, id, items[1].id);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector(".page-offer")) document.documentElement.dataset.catalog = "mounted";
    }).observe(document, { subtree: true, childList: true });
  });
  const pictures: string[] = [];
  page.on("request", req => { if (req.url().includes("/tuan/img/")) pictures.push(req.url()); });
  await page.goto(url + "?go=checkout");
  await expect(page.locator("form .sums-total")).toContainText("$22.50");
  await page.waitForLoadState("networkidle");
  // (what it takes to draw it: the other pages' scripts come after that, once the phone has nothing else to do)
  const bytes = await weighs(page);
  if (browserName === "chromium") {
    console.log("Direct checkout transfer (bytes)", bytes);
    expect(bytes).toBeGreaterThan(0);
  }
  // (bound on GitHub alone: another machine's wrangler sends the same files larger)
  if (browserName === "chromium" && process.env.GITHUB_ACTIONS) {
    // (146, not 140, since checkout is a script beside the goods' own, T189: nobody opens it on a phone that has neither,
    // and what everybody opens from a link, the goods, got ten lighter. Its own bound is below.)
    expect(bytes).toBeLessThan(146 * 1024);
  }
  expect(pictures).toEqual([]);
  await expect(page.locator("html")).not.toHaveAttribute("data-catalog", "mounted");
  await page.reload();
  await expect(page.locator("form .sums-total")).toContainText("$22.50");
  expect(pictures).toEqual([]);
  await page.goBack();
  await expect(page.locator(".page-offer")).toBeVisible();
  await expect.poll(() => pictures.length).toBeGreaterThan(0);

  // The in-app link also warms data on pointer-down. It must not warm the cover.
  await page.goto("/tuan/cart");
  await page.getByRole("link", { name: "去结算" }).waitFor();
  pictures.length = 0;
  await page.getByRole("link", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  expect(pictures).toEqual([]);
  // (and back from it is the carts at once: no list of the goods nobody asked for between, T141)
  await page.reload();
  await expect(page.locator("form.page")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/tuan/cart");
  await expect(page.getByRole("link", { name: "去结算" })).toBeVisible();
});

test("11 · waiting, empty, browse, Buy now, then edit the placed order", async ({ page, request }) => {
  const { id, url } = await start(request);
  const { items } = await offerOf(request, id);
  await page.route("**" + url + "?go=checkout", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('id="boot"', 'id="no-boot"') });
  });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/offers/" + id, async route => {
    await gate;
    await route.continue();
  });
  await page.goto(url + "?go=checkout");
  try {
    await expect(page.locator(".bar-brand")).toHaveText("确认订单");
    await expect(page.locator('[aria-busy="true"] .panel')).toHaveCount(2);
    await expect(page.locator(".page-offer")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByText("购物车还是空的")).toBeVisible();
  await page.locator(".bar-lang").click();
  await expect(page.getByText("Your cart is empty")).toBeVisible();
  await page.getByRole("button", { name: "Browse goods" }).click();
  await expect(page.locator(".page-offer")).toBeVisible();
  await page.locator(".bar-lang").first().click();
  await page.goto(url + "/" + items[0].id);
  await page.getByRole("button", { name: "立即购买" }).click();
  await expect(page.locator("form .sums-total")).toContainText("$38.00");
  await page.locator(".choice").first().click();
  await page.fill('[name="name"]', buyer.name);
  await page.fill('[name="phone"]', buyer.phone);
  await page.locator('form [type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  const receipt = page.url();
  await page.getByRole("link", { name: "改订单" }).click();
  await page.getByRole("button", { name: "增加 " + items[0].name }).click();
  await page.locator(".dock .btn-primary").click();
  await expect(page.locator("form .sums-total")).toContainText("$76.00");
  await page.locator('form [type="submit"]').click();
  await expect(page).toHaveURL(receipt);
  expect((await sheets(request, id)).orders).toHaveLength(1);
});

test("12 · a group buy comes without its checkout, which is there once the cart has something; with no network for it, it can be asked for again", async ({ page, request, browserName }) => {
  const { url } = await start(request);
  // (a phone that saves data isn't sent the other pages ahead)
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  const scripts: string[] = [];
  page.on("request", (req) => req.resourceType() === "script" && scripts.push(req.url()));
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  const bytes = await weighs(page);
  if (browserName === "chromium") {
    console.log("Group buy transfer (bytes)", bytes);
    expect(bytes).toBeGreaterThan(0);
    if (process.env.GITHUB_ACTIONS) expect(bytes).toBeLessThan(134 * 1024);
  }
  const first = scripts.length;
  const script = /\/tuan\/assets\/[^/]+\.js/;
  const failed = new Set<string>();
  await page.route(script, (route) => {
    failed.add(route.request().url());
    return route.abort();
  });
  await page.getByRole("button", { name: /^加一份 五常大米/ }).click();
  await expect.poll(() => scripts.length).toBeGreaterThan(first);
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator(".bar-brand")).toHaveText("确认订单");
  await expect(page.getByText("连不上，看看网络再试一次")).toBeVisible();
  await page.unroute(script);
  // (most browsers go on saying no to an address that failed, network or none, and ask nobody: so this one does. Safari asks again)
  if (browserName === "chromium") await page.route((url) => failed.has(url.href), (route) => route.abort());
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.locator("form .sums-total")).toContainText("$38.00");
});
