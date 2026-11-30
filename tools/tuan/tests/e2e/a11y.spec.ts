// Every main screen, buyer's and merchant's, read by axe (the same checker and rules as the site's,
// site/tests/visual): nothing serious or critical (contrast, names, labels, roles), in either browser.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, DAY, order, phone, start, still, storeOf } from "./help.ts";

/** What axe finds serious or critical on the page once nothing is moving (a card rising in is faint for a moment), one line each. */
async function serious(page: Page): Promise<string[]> {
  await still(page);
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return found.violations.filter((one) => one.impact === "serious" || one.impact === "critical").flatMap((one) => one.nodes.map((node) => `${one.id}: ${node.target.join(" ")} — ${node.html.slice(0, 80)}`));
}

test("a buyer's screens: home, a shop, a group buy, a good's details and kinds, the cart, checkout and an order", async ({ browser, request }) => {
  const at = await start(request);
  const id = await storeOf(request, at.slug);
  const buyer = await phone(browser);
  const scan = async (where: string) => expect(await serious(buyer), where).toEqual([]);

  await buyer.goto("/tuan/");
  // (the cards come once the page's data does, and rise in: the scan waits for both)
  await expect(buyer.locator("ul.deck > li").first()).toBeVisible();
  await scan("home");
  await buyer.goto(`/tuan/s/${at.slug}`);
  await expect(buyer.locator(".shop-head")).toBeVisible();
  await buyer.locator(".good-buy button.add").first().click();
  await expect(buyer.locator(".dock")).toBeVisible();
  await scan("a shop's page, with a cart");
  await buyer.goto(`/tuan/t/${at.id}`);
  await expect(buyer.locator(".items").first()).toBeVisible();
  await scan("a group buy");
  await buyer.locator(".item-open").first().click();
  await expect(buyer.locator(".sheet")).toBeVisible();
  await scan("a good's details");
  await buyer.keyboard.press("Escape");
  await buyer.locator(".item .add").first().click();
  await buyer.locator(".dock-cart").click();
  await expect(buyer.locator(".sheet")).toBeVisible();
  await scan("the cart");
  await buyer.keyboard.press("Escape");
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.locator("form.page")).toBeVisible();
  await scan("checkout");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer.locator(".problem").first()).toBeVisible();
  await scan("checkout, with what's missing said");

  // a good in a few kinds, one sold out
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as { offer: { title: string }; items: object[]; points: object[]; rules: object[] };
  const kinds = [{ name: "淡水珍珠项链", variant: "40cm", price: 5800, unit: "each" }, { name: "淡水珍珠项链", variant: "50cm", price: 6600, unit: "each", stock: 0 }];
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { title: doc.offer.title, note: "", closesAt: Date.now() + DAY, roster: "off", items: kinds, points: doc.points.map(({ used: _used, ...point }: { used?: boolean }) => point), rules: doc.rules.map(({ used: _used, ...rule }: { used?: boolean }) => rule), open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".opts")).toBeVisible();
  await scan("a good's kinds");

  // an order, opened with the phone's last four
  const placed = await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  await buyer.goto(`/tuan/o/${placed.order.code}`);
  await buyer.fill('input[name="tail"]', "0101");
  await scan("an order, asking for the phone's last four");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".track")).toBeVisible();
  await scan("an order");
});

test("a merchant's screens: their home, a group buy's orders and sheets, the editor, dressing a shop", async ({ browser, request }) => {
  const at = await start(request);
  await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  const scan = async (where: string) => expect(await serious(page), where).toEqual([]);

  await page.goto("/tuan/my");
  await expect(page.locator(".panel").first()).toBeVisible();
  await scan("the merchant's home");
  await page.goto(`/tuan/my/t/${at.id}`);
  await expect(page.locator(".stats")).toBeVisible();
  await scan("a group buy's orders");
  await page.getByRole("button", { name: "备货单" }).click();
  await scan("its sheet of goods");
  await page.getByRole("button", { name: "分拣单" }).click();
  await scan("its sheet of places");
  await page.goto(`/tuan/my/new/${at.slug}`);
  await expect(page.locator('input[name="title"]')).toBeVisible();
  await scan("the editor");
  await page.getByRole("button", { name: "加商品" }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await scan("a good's sheet in the editor");
  await page.goto(`/tuan/my/s/${at.slug}`);
  await expect(page.locator(".panel").first()).toBeVisible();
  await scan("dressing a shop");
});
