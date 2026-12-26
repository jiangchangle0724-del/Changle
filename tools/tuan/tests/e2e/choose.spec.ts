// 在原地选 (T133): the + of a good with options, or sold by the pound, asks which one and how much in a sheet over the list it
// stands in, on home and on a shop's page, and the list is where it was after. Made-up shops only.
import { expect, test, type Page } from "@playwright/test";
import { fits, phone, putAway, shopOf, still, word } from "./help.ts";

test.afterEach(putAway);
const tile = (page: Page, name: string) => page.locator(".home-all .good-cell, .shop-part .good-cell", { hasText: name });
const badge = (page: Page) => page.locator(".tabbar .tabbar-badge");
const y = (page: Page) => page.evaluate(() => scrollY);

for (const width of [320, 390])
  test(`an option chosen over the list at ${width}: what each costs, a sold-out one not to be had, and the tile, the cart and the shop's page count it`, async ({ browser, request }) => {
    const w = word();
    const { slug } = await shopOf(request, "salon", [`甲油 ${w}`, `香皂 ${w}`, `香皂 ${w}`, `香皂 ${w}`], { 1: { variant: "玫瑰" }, 2: { variant: "薄荷", price: 1450 }, 3: { variant: "茉莉", stock: 0 } });
    const page = await phone(browser, { viewport: { width, height: 800 } });
    await page.goto("/tuan/?kind=salon");
    const soap = tile(page, `香皂 ${w}`);
    await soap.scrollIntoViewIfNeeded();
    await still(page);
    const at = await y(page);
    const ask = soap.getByRole("button", { name: `选规格：香皂 ${w}` });
    await ask.click();
    const sheet = page.getByRole("dialog", { name: `香皂 ${w}` });
    const option = (name: RegExp) => sheet.getByRole("radio", { name });
    await expect(sheet.getByRole("radio")).toHaveText(["玫瑰$12", "薄荷$14.50", "茉莉$12"]);
    await expect(option(/玫瑰/)).toBeChecked();
    await fits(page, "an option chosen over home");
    await option(/茉莉/).click();
    await expect(sheet.getByRole("button", { name: "卖完了" })).toBeDisabled();
    await expect(sheet.locator(".stepper")).toHaveCount(0);
    await option(/薄荷/).click();
    await sheet.getByRole("button", { name: `增加 香皂 ${w} · 薄荷` }).click();
    await sheet.getByRole("button", { name: "加入 · $29.00" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(ask).toHaveText("2");
    await expect(badge(page)).toHaveText("1");
    await expect(page).toHaveURL("/tuan/?kind=salon");
    expect(await y(page)).toBe(at);
    // (asked again: the one that's in the cart, and how many of it)
    await ask.click();
    await expect(option(/薄荷/)).toBeChecked();
    await expect(sheet.getByRole("button", { name: "更新 · $29.00" })).toBeVisible();
    await option(/玫瑰/).click();
    await sheet.getByRole("button", { name: "加入 · $12.00" }).click();
    await expect(ask).toHaveText("3");
    await expect(badge(page)).toHaveText("2");

    // the shop's page has both in its cart, and asks the same way
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".dock-total")).toHaveText("$41.00");
    await ask.click();
    await option(/薄荷/).click();
    await sheet.getByRole("button", { name: "不要了" }).click();
    await expect(ask).toHaveText("1");
    await expect(page.locator(".dock-total")).toHaveText("$12.00");
    await fits(page, "a shop's page after");
  });

test("by the pound: how much of it, what that comes to about, and how much on its tile", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", [`散装 ${w}`], { 0: { unit: "lb" } });
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto("/tuan/?kind=salon");
  const ask = tile(page, `散装 ${w}`).getByRole("button", { name: `选重量：散装 ${w}` });
  await ask.click();
  const sheet = page.getByRole("dialog", { name: `散装 ${w}` });
  await sheet.getByRole("button", { name: "2 lb", exact: true }).click();
  await sheet.getByRole("button", { name: `增加 散装 ${w}` }).click();
  await sheet.getByRole("button", { name: "加入 · 预估 $30.00" }).click();
  await expect(ask).toHaveText("2.5 lb");
  await expect(badge(page)).toHaveText("1");
});

test("the phone's back button closes it; from a link in it, back is the list where it was, and once more the page before", async ({ browser, request }) => {
  const w = word();
  const { id } = await shopOf(request, "salon", [`香皂 ${w}`, `香皂 ${w}`], { 0: { variant: "玫瑰" }, 1: { variant: "薄荷" } });
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto("/tuan/shops");
  await page.goto("/tuan/?kind=salon");
  const ask = tile(page, `香皂 ${w}`).getByRole("button", { name: `选规格：香皂 ${w}` });
  await ask.scrollIntoViewIfNeeded();
  await still(page);
  const [at, home] = [await y(page), page.url()];
  await ask.click();
  const sheet = page.getByRole("dialog", { name: `香皂 ${w}` });
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  expect(page.url()).toBe(home);
  await ask.click();
  await sheet.getByRole("radio", { name: "薄荷" }).click();
  await sheet.getByRole("link", { name: "看详情" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${id}/`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`香皂 ${w}`);
  // (the option that was on show)
  await expect(page.getByRole("radio", { name: "薄荷" })).toBeChecked();
  await page.goBack();
  await expect(ask).toBeVisible();
  await expect(sheet).toHaveCount(0);
  await still(page);
  expect(page.url()).toBe(home);
  expect(Math.abs((await y(page)) - at)).toBeLessThanOrEqual(1);
  await page.goBack();
  await expect(page).toHaveURL("/tuan/shops");
});

test("where the sheet can't be fetched, the good's own page asks", async ({ browser, request }) => {
  const w = word();
  const { slug, id } = await shopOf(request, "salon", [`香皂 ${w}`, `香皂 ${w}`], { 0: { variant: "玫瑰" }, 1: { variant: "薄荷" } });
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  // (all a shop's page and a good's come with is here before the way is closed: the sheet's is fetched a moment later)
  await page.goto(`/tuan/s/${slug}`);
  await page.locator("a.good").first().click();
  await expect(page.locator(".detail-name")).toContainText(`香皂 ${w}`);
  await page.route(/\/tuan\/assets\/[^/]+\.js/, (route) => route.abort());
  await page.goBack();
  await tile(page, `香皂 ${w}`).getByRole("button", { name: `选规格：香皂 ${w}` }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${id}/`));
  await expect(page.getByRole("radio", { name: "薄荷" })).toBeVisible();
});
