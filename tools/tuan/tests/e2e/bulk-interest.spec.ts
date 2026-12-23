import { expect, test, type Browser, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, shopOnly, whole } from "./help.ts";

test.afterEach(putAway);

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const question = /想一次写 10 件商品吗|Draft 10 listings at once/;
const bulk = "**/tuan/api/my/shops/*/ai-bulk";

async function watchServices(page: Page) {
  const unexpected: string[] = [];
  await page.route(/\/(pay|bill|checkout|stripe|subscri|e?mail|push|notify)/i, route => {
    unexpected.push(route.request().url());
    return route.abort();
  });
  return unexpected;
}

async function editor(browser: Browser, slug: string, width: number, en: boolean, session: string = SESSION.leader) {
  const page = await phone(browser, {
    session, viewport: { width, height: width === 320 ? 568 : 844 }, locale: en ? "en-CA" : "zh-CN",
    reducedMotion: width === 320 ? "reduce" : "no-preference",
  });
  await page.route("**/tuan/api/my", async route => {
    const response = await whole(route);
    const home = await response.json();
    home.shops.find((shop: { slug: string }) => shop.slug === slug).cover = "a".repeat(32);
    await route.fulfill({ response, json: { ...home, ai: true } });
  });
  let n = 0;
  await page.route("**/ai/item", route => route.fulfill({ json: { name: "Plum " + ++n, detail: "Local fruit", section: "Fruit" } }));
  await page.goto("/tuan/my/new/" + slug);
  return page;
}

async function preview(page: Page, en: boolean) {
  await button(page, en ? "Add an item" : "加商品").click();
  await button(page, en ? "Use shop cover" : "用店铺封面").click();
  await button(page, en ? "Draft from photo" : "看图写介绍").click();
  await expect(page.locator(".ai-review")).toBeVisible();
}

async function fill(page: Page, en: boolean, single = false) {
  await button(page, single ? (en ? "Use this" : "用这句") : (en ? "Fill blanks only" : "只填空白")).first().click();
}

async function draft(page: Page, en: boolean) {
  await preview(page, en);
  await fill(page, en);
}

async function save(page: Page, en: boolean) {
  await page.locator('[name="item-price"]').fill("6");
  await button(page, en ? "Done" : "确定").click();
  await expect(page.locator(".sheet")).toHaveCount(0);
}

function event(page: Page, name: string) {
  return page.waitForResponse(r => r.url().endsWith("/ai-bulk") && r.request().postDataJSON().event === name);
}

for (const en of [false, true]) for (const width of [320, 390]) {
  const yes = width === 320;
  test(`T68.1 · ${en ? "en" : "zh"} ${width} · ${yes ? "yes" : "no"} once across phones`, async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    const page = await editor(browser, slug, width, en);
    const unexpected = await watchServices(page);
    await preview(page, en);
    const [first] = await Promise.all([event(page, "used"), fill(page, en)]);
    expect(await first.json()).toEqual({ ask: false });
    await expect(page.getByText(question)).toHaveCount(0);
    await Promise.all([event(page, "saved"), save(page, en)]);
    await preview(page, en);
    const [shown] = await Promise.all([event(page, "shown"), fill(page, en, true)]);
    expect(shown.ok()).toBe(true);
    const card = page.locator(".ai-review");
    await expect(card.getByText(en ? "Draft 10 listings at once? CA$5/month proposed. Interest only, no charge." : "想一次写 10 件商品吗？预计每月 CA$5，只登记兴趣，不扣款")).toBeVisible();
    await fits(page, "bulk draft interest");
    const [answer] = await Promise.all([event(page, yes ? "yes" : "no"),
      button(page, yes ? (en ? "I'm interested" : "我有兴趣") : (en ? "Not now" : "先不用")).click()]);
    expect(answer.ok()).toBe(true);
    await expect(card.getByText(en ? "Noted" : "已记下")).toBeVisible();
    await expect(card.getByText(question)).toHaveCount(0);
    await save(page, en);
    expect(unexpected).toEqual([]);
    await page.reload();
    for (const device of [page, await editor(browser, slug, width, en)]) {
      await preview(device, en);
      const [again] = await Promise.all([event(device, "used"), fill(device, en)]);
      expect(await again.json()).toEqual({ ask: false });
      await expect(device.getByText(question)).toHaveCount(0);
    }
  });

  test(`T68.2 · ${en ? "en" : "zh"} ${width} · growth follows the selected period`, async ({ browser }) => {
    const page = await phone(browser, { session: SESSION.owner, viewport: { width, height: 760 }, locale: en ? "en-CA" : "zh-CN" });
    await page.route("**/owner/growth?by=*", async route => {
      const response = await route.fetch();
      const data = await response.json();
      data.aiBulk = data.growth.periods.map(() => ({ shown: 0, yes: 0, no: 0, used: 0, saved: 0, shops: [] }));
      Object.assign(data.aiBulk.at(-1), { shown: 4, yes: 1, no: 2, used: 14, saved: 11, shops: ["Plum Orchard"] });
      await route.fulfill({ response, json: data });
    });
    await page.goto("/tuan/my/owner/growth");
    const block = page.locator("section").filter({ has: page.getByRole("heading", { name: en ? "Bulk drafts · interest" : "一次写 10 件 · 意向" }) });
    await expect(block).toBeVisible();
    await expect(block.locator("strong")).toHaveText(["4", "1 / 4 · 25%", "2", "14", "11"]);
    await expect(block).toContainText("Plum Orchard");
    await fits(page, "bulk draft growth");
    await page.locator(".rep-bars").click({ position: { x: 5, y: 5 } });
    await expect(block).not.toContainText("Plum Orchard");
    await expect(block).not.toContainText("25%");
  });
}

test("T68.1 · editing the same local item after reload does not count twice", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await editor(browser, slug, 390, false);
  await preview(page, false);
  const [first] = await Promise.all([event(page, "used"), fill(page, false)]);
  await save(page, false);
  await page.reload();
  await page.locator(".row-btn", { hasText: "Plum 1" }).click();
  await button(page, "看图写介绍").click();
  const [again] = await Promise.all([event(page, "used"), fill(page, false, true)]);
  expect(again.request().postDataJSON().item).toBe(first.request().postDataJSON().item);
  expect(await again.json()).toEqual({ ask: false });
  await expect(page.getByText(question)).toHaveCount(0);
});

test("T68.1 · even a helper with goods access never gets the question", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const added = await request.post(`/tuan/api/my/shops/${slug}/helpers`, {
    headers: as(SESSION.leader), data: { do: "add", email: "helper@example.com", rights: ["goods"] },
  });
  expect(added.ok()).toBe(true);
  const page = await editor(browser, slug, 390, false, SESSION.helper);
  for (let i = 0; i < 2; i++) {
    await preview(page, false);
    const [response] = await Promise.all([event(page, "used"), fill(page, false)]);
    expect(response.status()).toBe(403);
    await expect(page.getByText(question)).toHaveCount(0);
    await save(page, false);
  }
});

test("T68.3 · no billing or messaging and saving does not wait for a failing route", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await editor(browser, slug, 320, false);
  const unexpected = await watchServices(page);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const events: string[] = [];
  await page.route(bulk, async route => {
    events.push(route.request().postDataJSON().event);
    if (events.length === 1) await held;
    await route.fulfill({ status: 503, json: { error: "down" } });
  });
  try {
    await draft(page, false);
    await save(page, false);
    await expect(page.locator(".row-btn", { hasText: "Plum 1" })).toBeVisible();
    await expect.poll(() => events).toContain("used");
  } finally {
    release();
  }
  await draft(page, false);
  await save(page, false);
  await expect(page.locator(".row-btn", { hasText: "Plum 2" })).toBeVisible();
  await expect.poll(() => events.filter(e => e === "saved")).toHaveLength(2);
  expect(unexpected).toEqual([]);
});

test("T68.3 · a rejected save or an undone fill does not count a manual item", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await editor(browser, slug, 390, false);
  const events: string[] = [];
  page.on("request", r => {
    if (r.url().endsWith("/ai-bulk")) events.push(r.postDataJSON().event);
  });
  await draft(page, false);
  await button(page, "确定").click();
  await expect(page.locator('[name="item-price"]')).toHaveAttribute("aria-invalid", "true");
  await button(page, "撤销填入").click();
  await page.locator('[name="item-name"]').fill("Handwritten");
  await save(page, false);
  await expect(page.locator(".row-btn", { hasText: "Handwritten" })).toBeVisible();
  await preview(page, false);
  expect(events).toEqual(["used"]);
});
