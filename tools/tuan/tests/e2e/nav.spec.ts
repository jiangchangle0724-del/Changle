import { expect, test, type Page } from "@playwright/test";
import { ORDER_URL, phone, putAway, shopOnly, start, storeOf, typeWho } from "./help.ts";

test.afterEach(putAway);

const home = "/tuan/";
const visit = async (page: Page, path = home) => {
  await page.goto(path);
  await page.evaluate(() => Reflect.set(window, "firstDocument", true));
};
const sameDocument = (page: Page) => page.evaluate(() => Reflect.has(window, "firstDocument"));
const settled = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-flip");
const tab = (page: Page, where: string) => page.locator(`.tabbar a[href="/tuan/${where}"]`);

for (const locale of ["zh-CN", "en-CA"]) {
  test(`home, shop, good and back twice in the same document, one view each (${locale})`, async ({ browser, request }) => {
    const { slug, name } = await shopOnly(request);
    const store = await storeOf(request, slug);
    const page = await phone(browser, { locale });
    const views: string[] = [];
    await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    await page.route("**/tuan/api/e", route => {
      for (const event of route.request().postDataJSON().events) if (event.kind === "view") views.push(event.page);
      return route.fulfill({ status: 204 });
    });
    await visit(page);
    const shop = `/tuan/s/${slug}`;
    const link = page.locator(`a.store[href="${shop}"]`).last();
    await link.evaluate(el => el.scrollIntoView({ block: "center" }));
    const y = await page.evaluate(() => scrollY);
    expect(y).toBeGreaterThan(2);
    await link.click();
    await expect(page).toHaveURL(shop);
    expect(await sameDocument(page)).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("data-flip", "push");
    await expect(page.locator("h1")).toHaveText(name);
    await expect(page).toHaveTitle(new RegExp(name));
    await settled(page);
    const tile = page.locator(`a.good[href^="/tuan/t/${store}/"]`).first();
    const good = (await tile.getAttribute("href"))!;
    await tile.click();
    await expect(page).toHaveURL(good);
    await expect(page.locator(".page-good h1")).toBeVisible();
    await settled(page);
    await page.goBack();
    await expect(page).toHaveURL(shop);
    await expect(page.locator("html")).toHaveAttribute("data-flip", "pop");
    await expect(page.locator("h1")).toHaveText(name);
    await settled(page);
    await page.goBack();
    await expect(page).toHaveURL(home);
    await expect(page.locator("h1")).toHaveText(locale === "zh-CN" ? "大温小店的好东西" : "Good things from small shops nearby");
    await settled(page);
    expect(await sameDocument(page)).toBe(true);
    expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThanOrEqual(2);
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
    await expect.poll(() => views).toEqual(["home", "shop", "good", "shop", "home"]);
    await tab(page, "").click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await tab(page, "cart").click();
    await expect(page.locator("html")).toHaveAttribute("data-flip", "tab");
    await expect(page.locator("h1")).toHaveText(locale === "zh-CN" ? "购物车" : "Cart");
    expect(await sameDocument(page)).toBe(true);
  });

  test(`a completed pointer-down read feeds the first shop render just once (${locale})`, async ({ browser, request }) => {
    const { slug, name } = await shopOnly(request);
    const page = await phone(browser, { locale });
    await visit(page);
    const path = `/tuan/s/${slug}`;
    const link = page.locator(`a.store[href="${path}"]`).last();
    let reads = 0;
    page.on("request", r => { if (r.url().endsWith("/api/shops/" + slug)) reads++; });
    const ready = page.waitForResponse(r => r.url().endsWith("/api/shops/" + slug), { timeout: 5000 });
    await link.dispatchEvent("pointerdown", { button: 0 });
    await (await ready).finished();
    await expect(page).toHaveURL(home);
    await link.evaluate(el => { el.click(); el.click(); });
    await expect(page.locator("h1")).toHaveText(name);
    await settled(page);
    expect(reads).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(home);
    expect(await sameDocument(page)).toBe(true);
  });
}

test("reduced motion fades without any sliding or scaling", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { reducedMotion: "reduce" });
  await visit(page);
  await page.locator(`a.store[href="/tuan/s/${slug}"]`).last().click();
  await expect(page.locator("html")).toHaveAttribute("data-flip", "fade");
  await page.waitForFunction(() => document.getAnimations().some(a => a instanceof CSSAnimation && a.animationName === "fade"));
  expect(await page.evaluate(() => document.getAnimations().some(a =>
    a.effect instanceof KeyframeEffect && a.effect.getKeyframes().some(frame => frame.transform && frame.transform !== "none")))).toBe(false);
});

for (const outside of ["my", "sell"]) {
  test(`leaving for ${outside} loads its own document`, async ({ browser }) => {
    const page = await phone(browser);
    await visit(page);
    const path = "/tuan/" + outside;
    await page.locator(`a[href="${path}"]`).first().click();
    await expect(page).toHaveURL(path);
    expect(await sameDocument(page)).toBe(false);
  });
}

test("placing an order pushes ?new=1 once, Back returns to the goods and stops order reads", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser);
  await visit(page, url);
  const addresses: string[] = [];
  page.on("framenavigated", frame => { if (frame === page.mainFrame()) addresses.push(frame.url()); });
  await page.locator(".items button.add").first().click();
  await page.locator(".dock .btn-primary").click();
  await page.locator(".choice").first().click();
  await typeWho(page, "Test Buyer", "6045550181");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  const code = (await page.locator("h1 .code").innerText()).trim();
  expect(addresses.filter(a => a.endsWith("/o/" + code + "?new=1"))).toHaveLength(1);
  expect(await sameDocument(page)).toBe(true);
  await settled(page);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(page.locator(".items")).toBeVisible();
  await settled(page);
  let reads = 0;
  page.on("request", r => { if (r.url().endsWith("/api/orders/" + code)) reads++; });
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
  });
  await page.waitForTimeout(3000);
  expect(reads).toBe(0);
});
