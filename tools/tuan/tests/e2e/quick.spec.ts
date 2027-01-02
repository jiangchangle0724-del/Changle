// A good's tile on home has a + (T130): into the cart from where it stands. What's added flies to 购物车 along the bottom,
// which counts it; the shop's page and the cart have it (one that needs choosing first: choose.spec.ts). Made-up shops only.
import { expect, test, type Page } from "@playwright/test";
import { fits, phone, putAway, shopOf, start, step, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);
const tile = (page: Page, name: string) => page.locator(".home-all .good-cell", { hasText: name });
/** …brought in by going down to it: the list has one of each shop's in turn, a page at a time, so how far down a shop's second is hangs on how many shops the tests before this have made. */
const comeTo = (page: Page, name: string) =>
  expect(async () => {
    if (!(await tile(page, name).count())) await page.locator(".home-all .good-cell").last().scrollIntoViewIfNeeded();
    await expect(tile(page, name)).toHaveCount(1, { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
const badge = (page: Page) => page.locator(".tabbar .tabbar-badge");

for (const width of [320, 390])
  test(`into the cart from home's tiles at ${width}: counted at once, there on the shop's page and in the cart, taken out again`, async ({ browser, request }) => {
    const w = word();
    const one = await shopOf(request, "salon", [`甲油 ${w}`, `护手霜 ${w}`]);
    const two = await shopOf(request, "salon", [`发圈 ${w}`]);
    const page = await phone(browser, { viewport: { width, height: 800 } });
    await page.goto("/tuan/?kind=salon");
    const polish = tile(page, `甲油 ${w}`);
    await polish.scrollIntoViewIfNeeded();
    await still(page);
    // the + stands on the picture's lower corner, whatever browser draws it (its circle is 4 px inside what a finger taps, T240)
    const [pic, add] = [(await polish.locator(".good-pic").boundingBox())!, (await polish.getByRole("button", { name: `加一份 甲油 ${w}` }).boundingBox())!];
    expect(Math.abs(pic.x + pic.width - (add.x + add.width) - 4)).toBeLessThanOrEqual(1);
    expect(Math.abs(pic.y + pic.height - (add.y + add.height) - 4)).toBeLessThanOrEqual(1);
    await expect(badge(page)).toHaveCount(0);

    await polish.getByRole("button", { name: `加一份 甲油 ${w}` }).click();
    await expect(page).toHaveURL("/tuan/?kind=salon");
    await expect(polish.locator(".pic-n")).toHaveText("1");
    await expect(badge(page)).toHaveText("1");
    await step(polish, `增加 甲油 ${w}`);
    await expect(polish.locator(".pic-n")).toHaveText("2");
    // (how many different goods, not how many of each)
    await expect(badge(page)).toHaveText("1");
    await tile(page, `发圈 ${w}`).getByRole("button", { name: `加一份 发圈 ${w}` }).click();
    await expect(page.locator(".tabbar").getByRole("link", { name: /^购物车\s*，里面有 2 样$/ })).toBeVisible();
    await fits(page, "home, with goods added");

    // the shop's page has it in its cart
    await page.goto(`/tuan/s/${one.slug}`);
    await expect(page.locator(".dock-cart")).toContainText("2 件");
    await expect(page.locator(".dock-cart")).toContainText("$24.00");
    // the cart has one card a shop; what's taken out there is out on home
    await page.goto("/tuan/?kind=salon");
    await page.locator(".tabbar").getByRole("link", { name: /^购物车/ }).click();
    await expect(page.locator(".me-cart")).toHaveCount(2);
    await page.locator(".me-cart", { hasText: two.name }).getByRole("button", { name: "清空" }).click();
    await expect(badge(page)).toHaveText("1");
    await page.goBack();
    await expect(tile(page, `发圈 ${w}`).getByRole("button", { name: `加一份 发圈 ${w}` })).toBeVisible();
    await expect(polish.locator(".pic-n")).toHaveText("2");
    await step(polish, `减少 甲油 ${w}`);
    await step(polish, `减少 甲油 ${w}`);
    await expect(polish.getByRole("button", { name: `加一份 甲油 ${w}` })).toBeVisible();
    await expect(badge(page)).toHaveCount(0);
  });

test("only so many as there are; the only option there is needs no choosing; a sold-out one has no +", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", [`限量 ${w}`, `香包 ${w}`, `没了 ${w}`], { 0: { stock: 2000 }, 1: { variant: "小号" }, 2: { stock: 0 } });
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto("/tuan/?kind=salon");
  const few = tile(page, `限量 ${w}`);
  await few.getByRole("button", { name: `加一份 限量 ${w}` }).click();
  await step(few, `增加 限量 ${w}`);
  await expect(few.locator(".pic-n")).toHaveText("2");
  await expect(few.getByRole("button", { name: `增加 限量 ${w}` })).toBeDisabled();
  const lone = tile(page, `香包 ${w}`);
  await comeTo(page, `香包 ${w}`);
  await expect(lone.locator(".good-name")).toHaveText(`香包 ${w} · 小号`);
  await lone.getByRole("button", { name: `加一份 香包 ${w} · 小号` }).click();
  await expect(lone.locator(".pic-n")).toHaveText("1");
  await expect(badge(page)).toHaveText("2");
  // (sold out: found by a search, with nothing to tap)
  await page.goto("/tuan/");
  await page.getByRole("searchbox").fill(`没了 ${w}`);
  const gone = page.locator("section[aria-labelledby='home-goods'] .good-cell");
  await expect(gone).toHaveCount(1);
  await expect(gone.locator(".add, .pic-step")).toHaveCount(0);
});

test("what's added flies to 购物车: along the bottom on a phone, in the header on a computer; with reduced motion it's just there", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", [`甲油 ${w}`, `护手霜 ${w}`]);
  for (const [options, place] of [[{ viewport: { width: 390, height: 844 } }, ".tabbar"], [{ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }, ".bar-places"]] as const) {
    const page = await phone(browser, options);
    await page.goto("/tuan/?kind=salon");
    const good = tile(page, `甲油 ${w}`);
    await good.scrollIntoViewIfNeeded();
    await still(page);
    // (where it's bound for, read as it sets off: a slow machine draws few of its frames)
    await page.evaluate(() =>
      new MutationObserver(() => {
        const across = document.querySelector(".fly");
        if (!across) return;
        const [x, y] = [across, across.firstElementChild!].map((el) => Number((/translate[XY]\(([-\d.]+)px\)/.exec(String((el.getAnimations()[0].effect as KeyframeEffect).getKeyframes().at(-1)!.transform)) ?? [])[1]));
        Reflect.set(window, "bound", { x, y, half: across.getBoundingClientRect().width / 2 });
      }).observe(document.body, { childList: true }),
    );
    await good.getByRole("button", { name: `加一份 甲油 ${w}` }).click();
    await expect.poll(() => page.evaluate(() => !!Reflect.get(window, "bound"))).toBe(true);
    await expect(page.locator(".fly")).toHaveCount(0);
    const bound = await page.evaluate(() => Reflect.get(window, "bound") as { x: number; y: number; half: number });
    const icon = (await page.locator(`${place} [data-cart]`).boundingBox())!;
    expect(Math.abs(bound.x + bound.half - (icon.x + icon.width / 2)), place).toBeLessThanOrEqual(1);
    expect(Math.abs(bound.y + bound.half - (icon.y + icon.height / 2)), place).toBeLessThanOrEqual(1);
  }
  const calm = await phone(browser, { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await calm.goto("/tuan/?kind=salon");
  await tile(calm, `甲油 ${w}`).getByRole("button", { name: `加一份 甲油 ${w}` }).click();
  await expect(badge(calm)).toHaveText("1");
  await expect(calm.locator(".fly")).toHaveCount(0);
});

test("a search's goods and 为你推荐 have it too, and in another tab the count follows", async ({ browser, request }) => {
  const { slug } = await start(request);
  await storeOf(request, slug);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  const other = await page.context().newPage();
  await other.goto("/tuan/me");
  await page.goto("/tuan/");
  // (what's on the page already is looked through at once, and the server's answer takes its place a moment later: a tap just
  // as it does would be on neither, which no finger is quick enough for)
  const answered = page.waitForResponse(/\/tuan\/api\/search\?/);
  await page.getByRole("searchbox").fill("五常大米");
  await answered;
  await expect(page.getByRole("heading", { name: /^找到的商品/ })).toBeVisible();
  await still(page);
  const found = page.locator("section[aria-labelledby='home-goods'] .good-cell").first();
  await found.getByRole("button", { name: /^加一袋 五常大米/ }).click();
  await expect(badge(page)).toHaveText("1");
  await expect(badge(other)).toHaveText("1");
  await other.close();
});

test("a tap the moment it's drawn is heard: + on a tile, and English", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", [`甲油 ${w}`]);
  const page = await phone(browser);
  // taps as the thing comes onto the page, before the browser has shown it: what a quick finger does to a slow phone
  await page.addInitScript((name) => {
    const done = new Set<string>();
    new MutationObserver(() => {
      for (const what of [`[aria-label="${name}"]`, ".bar-lang"]) {
        const it = done.has(what) ? null : document.querySelector<HTMLElement>(what);
        if (it && (what !== ".bar-lang" || location.hash === "#words")) (done.add(what), it.click());
      }
    }).observe(document, { subtree: true, childList: true });
  }, `加一份 甲油 ${w}`);
  await page.goto("/tuan/?kind=salon");
  await expect(tile(page, `甲油 ${w}`).locator(".pic-n")).toHaveText("1");
  await expect(badge(page)).toHaveText("1");
  await page.goto("/tuan/shops#words");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shops");
});
