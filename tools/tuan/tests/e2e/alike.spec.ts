import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { order, phone, putAway, shopOf, start, still, word } from "./help.ts";

test.afterEach(putAway);

// 一样的字，不一样的写法 (T127, src/engine/alike.ts): what's typed finds things however either is written. The rules and the
// Worker's searches: tests/alike.test.ts. Here, what a phone looks through by itself. Made-up shops and people only.

/** How often a page has fetched the table of characters: the script with 麴 in it. */
const tables = (page: Page) => {
  const got = { n: 0 };
  page.on("response", async (one) => {
    if (one.request().resourceType() === "script" && /麴|\\u9eb4/i.test(await one.text().catch(() => ""))) got.n++;
  });
  return got;
};

test("typed in traditional characters, home finds the goods, the shop and the group buy written in simplified ones", async ({ browser, request }) => {
  const tag = word();
  await start(request, { title: `周末包饺子 ${tag}`, items: [{ name: `韭菜水饺 ${tag}`, price: 1280, unit: "bag" }, { name: `酸辣土豆丝 ${tag}`, price: 900, unit: "box" }] }, { name: `云朵小馆 ${tag}` });
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.route("**/tuan/api/search/also?*", (route) => route.fulfill({ json: { terms: [], goods: [] } }));
  const table = tables(page);
  await page.goto("/tuan/");
  await expect(page.locator(".home-all .good").first()).toBeVisible();
  await still(page);
  const search = page.getByRole("searchbox");
  const goods = page.locator("section[aria-labelledby='home-goods']");
  const shops = page.locator("section[aria-labelledby='home-found'] .kept-card");

  // English needs no table of characters
  await search.fill(tag);
  await expect(goods.locator(".good-cell")).toHaveCount(2);
  await expect(shops).toHaveCount(1);
  expect(table.n).toBe(0);

  // the shop and its group buy, by the shop's name
  await search.fill(`雲朵小館 ${tag}`);
  await expect(shops).toHaveCount(1);
  await expect(shops).toContainText(`云朵小馆 ${tag}`);
  await expect(page.locator("section[aria-labelledby='home-open'] .deck > li")).toHaveCount(1);
  await expect.poll(() => table.n).toBe(1);

  // a good, with what was found marked: its own name, or what it's called instead
  await search.fill(`韭菜 餃子 ${tag}`);
  await expect(goods.locator(".good-cell")).toHaveText([/韭菜水饺/]);
  await expect(goods.locator(".good-mark")).toHaveText([tag]);
  await search.fill("餃子");
  await expect(goods.locator(".good-cell", { hasText: tag }).locator(".good-mark")).toHaveText("水饺");
  await search.fill("馬鈴薯");
  await expect(goods.locator(".good-cell", { hasText: tag }).locator(".good-mark")).toHaveText("土豆");
  expect(table.n).toBe(1);
});

test("猪肉水饺 finds 手工猪肉白菜水饺, on home and in its shop, and nothing of it goes as the answer comes (T230)", async ({ browser, request }) => {
  const tag = word();
  const names = ["手工猪肉白菜水饺", "冬瓜薏米排骨汤", "散养土鸡蛋", ...Array.from({ length: 12 }, (_, n) => `家常小菜 ${n + 1} 号`)].map((name) => `${name} ${tag}`);
  const { slug } = await shopOf(request, "kitchen", names);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  let asked = 0;
  await page.route("**/tuan/api/search/also?*", (route) => (asked++, route.fulfill({ json: { terms: [], goods: [] } })));
  await page.goto("/tuan/");
  const goods = page.locator("section[aria-labelledby='home-goods'] .good-cell", { hasText: tag });
  for (const [typed, found] of [["猪肉水饺", "手工猪肉白菜水饺"], ["冬瓜排骨汤", "冬瓜薏米排骨汤"], ["散养鸡蛋", "散养土鸡蛋"]]) {
    await page.getByRole("searchbox").fill(typed);
    await expect(goods.filter({ hasText: found }).first(), typed).toBeVisible();
  }
  // (found here, it isn't Claude's to look for)
  expect(asked).toBe(0);
  await page.goto(`/tuan/s/${slug}`);
  await page.locator('input[name="find"]').fill("猪肉饺子");
  await expect(page.locator(".good-name")).toHaveText([/手工猪肉白菜水饺/]);
});

test("a merchant finds 陳小姐 by typing 陈", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await order(request, id, { name: "陳小姐", phone: "604-555-0171" }, [["五常大米", 1000]]);
  await order(request, id, { name: "王小美", phone: "604-555-0172" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/customers`);
  await expect(page.getByText("王小美")).toBeVisible();
  await page.getByRole("searchbox").fill("陈");
  await expect(page.getByText("王小美")).toHaveCount(0);
  await expect(page.getByText("陳小姐")).toBeVisible();
  // …and in a group buy's orders
  await page.goto(`/tuan/my/t/${id}`);
  await expect(page.getByText("王小美").first()).toBeVisible();
  await page.getByRole("searchbox").fill("陈");
  await expect(page.getByText("王小美")).toHaveCount(0);
  await expect(page.getByText("陳小姐").first()).toBeVisible();
});
