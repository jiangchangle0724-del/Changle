import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { MyOfferDoc } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, shopOf, still } from "./help.ts";

test.afterEach(putAway);

// 最近看过 (T177): the goods whose pages a phone opened, on 我的, as they stand now; cleared at a tap. What's remembered: tests/seen-goods.test.ts. Made-up data only.

test("the goods looked at are on 我的, the latest first, as they stand now", async ({ browser, request }) => {
  const shop = await shopOf(request, "bakery", ["牛奶吐司", "可颂", "曲奇", "曲奇"], { 2: { variant: "原味" }, 3: { variant: "抹茶", price: 1400 } });
  const headers = as(SESSION.leader);
  const page = await phone(browser, { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: test.info().project.name !== "webkit" });
  await page.goto("/tuan/me");
  await expect(page.locator(".me-none")).toBeVisible();
  await expect(page.locator("#me-seen")).toHaveCount(0);

  await page.goto(`/tuan/s/${shop.slug}`);
  for (const name of ["牛奶吐司", "可颂", "曲奇"]) {
    await page.locator("a.good", { hasText: name }).first().click();
    await expect(page.locator(".detail-name")).toHaveText(name);
    // (another of its options looked at: it's still one good)
    if (name === "曲奇") await page.getByText("抹茶", { exact: true }).click();
    if (name === "曲奇") await expect(page.locator(".detail-price")).toContainText("14");
    await page.goBack();
    await page.locator(".shop-page").waitFor();
  }
  // the shop sells the toast for a dollar less from now on, and has no more croissants
  const { offer, items } = (await (await request.get(`/tuan/api/my/offers/${shop.id}/doc`, { headers })).json()) as MyOfferDoc;
  expect(items.length).toBe(4);
  const doc = (await (await request.get(`/tuan/api/my/offers/${shop.id}/doc`, { headers })).json()) as Record<string, unknown>;
  const changed = await request.post(`/tuan/api/my/offers/${shop.id}/doc`, { headers, data: { ...doc, title: offer.title, items: items.map((one) => (one.name === "牛奶吐司" ? { ...one, price: 1100 } : one.name === "可颂" ? { ...one, stock: 0 } : one)), open: true } });
  expect(changed.ok(), await changed.text()).toBe(true);

  await page.goto("/tuan/me");
  const row = page.locator("section", { has: page.locator("#me-seen") }).last();
  const tiles = row.locator(".goods-seen > li");
  await expect(tiles).toHaveCount(3);
  await expect(tiles.nth(0)).toContainText("曲奇");
  await expect(tiles.nth(0)).toContainText("抹茶");
  await expect(tiles.nth(1)).toContainText("卖完了");
  await expect(tiles.nth(2)).toContainText("比上次看便宜 $1.00");
  await expect(tiles.nth(2)).toContainText(shop.name);
  await still(page);
  await fits(page, "我的 with goods looked at");
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${one.id}: ${one.nodes[0].html}`)).toEqual([]);

  // cleared, and put back at a tap: the word on it stands clear of the places along the foot
  await row.getByRole("button", { name: "清除" }).click();
  await expect(page.locator("#me-seen")).toHaveCount(0);
  const toast = page.locator(".toast");
  await expect(toast).toContainText("清空了");
  await still(page);
  const [said, bar] = [(await toast.boundingBox())!, (await page.locator(".tabbar").boundingBox())!];
  expect(said.y + said.height).toBeLessThan(bar.y);
  await toast.getByRole("button", { name: "撤销" }).click();
  await expect(tiles).toHaveCount(3);

  // one of them is a tap away, and as it's looked at again it comes first
  await tiles.nth(2).locator("a").click();
  await expect(page.locator(".detail-name")).toHaveText("牛奶吐司");
  await page.goto("/tuan/me");
  await expect(tiles.nth(0)).toContainText("牛奶吐司");
  await expect(tiles.nth(0)).not.toContainText("比上次看");
  // kept, it's among the goods kept, and not here as well
  await tiles.nth(0).locator("a").click();
  await page.locator(".detail-acts .keep").click();
  await page.goto("/tuan/me");
  await expect(page.locator(".saved-list")).toContainText("牛奶吐司");
  await expect(tiles).toHaveCount(2);
  await expect(row).not.toContainText("牛奶吐司");

  // cleared for good
  await row.getByRole("button", { name: "清除" }).click();
  await expect(page.locator("#me-seen")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".saved-list")).toContainText("牛奶吐司");
  await expect(page.locator("#me-seen")).toHaveCount(0);
});
