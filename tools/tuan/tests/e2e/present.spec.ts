import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, offerOf, ORDER_URL, phone, putAway, sheets, start, still, typeWho } from "./help.ts";

test.afterEach(putAway);

// 送礼物 (T158): an order for somebody else. By a link: wrapped at checkout, unwrapped by whoever it's for, who says when and
// where and never sees what it cost; only then is there an order, its giver's to pay. Or with when and where said by its giver.
// The shop reads whose it is and what goes on the card. Made-up people only.

const NET = { "cf-connecting-ip": "198.51.100.99" };
const GIFT_URL = /\/tuan\/g\/[a-z0-9]{20}$/;
const RICE = "五常大米 10kg";

const clean = async (page: Page, where: string) => {
  await still(page);
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`), where).toEqual([]);
};
/** At checkout with two bags of rice picked. */
async function checkout(page: Page, request: APIRequestContext, id: string): Promise<void> {
  const { items } = await offerOf(request, id);
  await page.goto(`/tuan/t/${id}`);
  await page.evaluate(([key, cart]) => localStorage.setItem(key, cart), [`tuan.cart.${id}`, JSON.stringify({ [items.find((one) => one.name === RICE)!.id]: 2000 })]);
  await page.goto(`/tuan/t/${id}?go=checkout`);
  await page.locator("form.page").waitFor();
}
/** Wrapped for 妈妈 by 王小明: its giver's page, and its address. */
async function wrapped(page: Page, request: APIRequestContext, id: string): Promise<string> {
  await checkout(page, request, id);
  await page.getByRole("checkbox", { name: "送给别人" }).check();
  await page.locator('input[name="gift-to"]').fill("妈妈");
  await page.getByRole("button", { name: "生日快乐！" }).click();
  await typeWho(page, "王小明", "6045550166");
  await page.getByRole("button", { name: "包好，拿链接" }).click();
  await expect(page).toHaveURL(GIFT_URL);
  await expect(page.getByRole("heading", { level: 1, name: "包好了" })).toBeVisible();
  return page.url();
}
const unwrap = async (page: Page) => {
  await page.getByRole("button", { name: "点一下拆开" }).click();
  await expect(page.getByRole("heading", { name: "里面是" })).toBeVisible();
};

test("by its link: wrapped, unwrapped with no price in sight, taken for delivery, its giver's to pay, and the shop reads whose it is", async ({ browser, request }) => {
  test.slow();
  const { id } = await start(request);
  const giver = await phone(browser, { extraHTTPHeaders: NET });
  await catchCopies(giver);
  await checkout(giver, request, id);
  await expect(giver.getByText("写张卡片，发个链接让 TA 自己拆")).toBeVisible();
  await giver.getByRole("checkbox", { name: "送给别人" }).check();

  // who it's for is asked; when and where isn't: that's theirs to say
  await giver.getByRole("button", { name: "包好，拿链接" }).click();
  await expect(giver.getByText("写一下送给谁")).toBeVisible();
  await expect(giver.getByText("怎么拿", { exact: true })).toHaveCount(0);
  await giver.locator('input[name="gift-to"]').fill("妈妈");
  await giver.getByRole("button", { name: "生日快乐！" }).click();
  await expect(giver.locator('textarea[name="gift-card"]')).toHaveValue("生日快乐！");
  await giver.getByRole("radio", { name: "紫色" }).check();
  await typeWho(giver, "王小明", "6045550166");
  await fits(giver, "checkout, a gift");
  await clean(giver, "checkout, a gift");
  await giver.getByRole("button", { name: "包好，拿链接" }).click();
  await expect(giver).toHaveURL(GIFT_URL);
  await expect(giver.getByRole("heading", { level: 1, name: "包好了" })).toBeVisible();
  await expect(giver.getByText("还没打开")).toBeVisible();
  await fits(giver, "its giver's page");
  await clean(giver, "its giver's page");
  expect((await sheets(request, id)).orders).toEqual([]);

  // the link to send, with who it's from; and what they'll see, looked at first
  const link = giver.url();
  await giver.getByRole("button", { name: "复制链接" }).click();
  await expect.poll(() => copied(giver)).toBe(`王小明送你一份礼物，点开拆：\n${link}`);
  await giver.getByRole("button", { name: "看看 TA 会看到什么" }).click();
  await unwrap(giver);
  await expect(giver.getByRole("button", { name: "收下" })).toHaveCount(0);
  await giver.getByRole("button", { name: "回去" }).click();
  await expect(giver.getByText("还没打开")).toBeVisible();

  // whoever it's for: wrapped until they tap it, and nowhere what it cost
  const mom = await phone(browser, { extraHTTPHeaders: NET });
  await mom.goto(link);
  await expect(mom.getByRole("heading", { level: 1, name: "王小明送你一份礼物" })).toBeVisible();
  await expect(mom.getByText(RICE)).toHaveCount(0);
  await clean(mom, "still wrapped");
  await unwrap(mom);
  await expect(mom.locator(".gift-note")).toContainText("生日快乐！");
  await expect(mom.locator(".gift-list")).toContainText(RICE);
  await expect(mom.locator("#app")).not.toContainText("$");
  await fits(mom, "unwrapped");
  await clean(mom, "unwrapped");
  await mom.getByRole("button", { name: "收下" }).click();
  await expect(mom.getByText("写一下称呼").or(mom.locator('input[name="name"][aria-invalid="true"]')).first()).toBeVisible();
  await mom.getByRole("button", { name: "送货", exact: true }).click();
  await mom.getByRole("radio", { name: /列治文/ }).check();
  await mom.locator('textarea[name="address"]').fill("100 Example St, Richmond");
  await mom.locator('input[name="name"]').fill("王妈妈");
  await mom.locator('input[name="phone"]').fill("778 555 0123");
  await mom.locator('textarea[name="note"]').fill("放门口就好");
  await mom.getByRole("button", { name: "收下" }).click();
  await expect(mom.getByRole("heading", { level: 1, name: "是你的了" })).toBeVisible();
  await expect(mom.locator(".ticket")).toContainText("100 Example St, Richmond");
  await expect(mom.locator("#app")).not.toContainText("$");
  await clean(mom, "theirs");
  await mom.reload();
  await expect(mom.getByRole("heading", { level: 1, name: "是你的了" })).toBeVisible();

  // anybody else with the link: it's gone, unless it's them on another phone
  const other = await phone(browser, { extraHTTPHeaders: NET });
  await other.goto(link);
  await expect(other.getByRole("heading", { level: 1, name: "这份礼物已经收下了" })).toBeVisible();
  await expect(other.locator("#app")).not.toContainText("Example St");
  await other.locator('input[name="tail"]').fill("9999");
  await other.getByRole("button", { name: "看我的礼物" }).click();
  await expect(other.getByRole("alert")).toHaveText("后四位不对。");
  await clean(other, "somebody else's");
  await other.locator('input[name="tail"]').fill("0123");
  await other.getByRole("button", { name: "看我的礼物" }).click();
  await expect(other.locator(".ticket")).toContainText("100 Example St, Richmond");

  // its giver: it's an order now, theirs to pay, delivery and all; the address and the number stay with the shop
  await giver.reload();
  await expect(giver.getByRole("heading", { level: 1, name: "妈妈收下了" })).toBeVisible();
  await giver.getByRole("link", { name: "看订单，去付款" }).click();
  await expect(giver).toHaveURL(ORDER_URL);
  await expect(giver.locator(".gift-for")).toContainText("王妈妈收下了，时间地点是 TA 自己选的。");
  await expect(giver.locator("#app")).toContainText("$76.00");
  await expect(giver.locator("#app")).not.toContainText("Example St");
  await expect(giver.locator("#app")).not.toContainText("0123");
  await clean(giver, "its giver's order");

  // the shop: who it's for, how to reach them, what they asked, the card, and no price in the bag
  const { orders } = await sheets(request, id);
  expect(orders).toMatchObject([{ name: "王小明", phone: "6045550166", how: "delivery", address: "100 Example St, Richmond", fee: 0, goods: 7600, to: { name: "王妈妈", phone: "7785550123", words: "生日快乐！", took: true, note: "放门口就好" } }]);
  const shop = await phone(browser, { session: SESSION.leader, extraHTTPHeaders: NET });
  await shop.goto(`/tuan/my/t/${id}?order=${orders[0].code}`);
  const card = shop.locator(".gift-order");
  await expect(card).toContainText("礼物，送给王妈妈");
  await expect(card).toContainText("卡片写：生日快乐！");
  await expect(card).toContainText("放门口就好");
  await expect(card.getByRole("link", { name: /778-555-0123/ })).toHaveAttribute("href", "tel:+17785550123");
  await fits(shop, "a gift, as its shop reads it");
  await clean(shop, "a gift, as its shop reads it");
});

test("with when and where said by its giver: an order at once, in English on a small phone", async ({ browser, request }) => {
  const { id } = await start(request);
  const page = await phone(browser, { locale: "en-CA", viewport: { width: 320, height: 640 }, extraHTTPHeaders: NET });
  await checkout(page, request, id);
  await page.getByRole("checkbox", { name: "It's a gift" }).check();
  await page.locator('input[name="gift-to"]').fill("Grandma");
  // (nobody is sent anywhere else from a card)
  await page.locator('textarea[name="gift-card"]').fill("See www.example.com");
  await page.getByRole("button", { name: "I'll choose" }).click();
  await expect(page.getByRole("heading", { name: "How they'll get it" })).toBeVisible();
  await page.locator('input[name="gift-phone"]').fill("778 555 0142");
  await page.locator(".checkout-part", { has: page.getByRole("heading", { name: "How they'll get it" }) }).getByRole("radio").first().click();
  await page.locator('input[name="name"]').fill("Tom");
  await page.locator('input[name="phone"]').fill("6045550167");
  const place = page.getByRole("button", { name: /^Place order/ });
  await place.click();
  await expect(page.getByText("No links in the name or on the card")).toBeVisible();
  await page.locator('textarea[name="gift-card"]').fill("Happy New Year, Grandma!");
  await fits(page, "checkout, a gift with its place picked");
  await place.click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".gift-for")).toContainText("A gift for Grandma");
  await expect(page.locator(".gift-for")).toContainText("Happy New Year, Grandma!");
  await fits(page, "its order");
  await clean(page, "its order");
  expect((await sheets(request, id)).orders).toMatchObject([{ name: "Tom", how: "pickup", to: { name: "Grandma", phone: "7785550142", words: "Happy New Year, Grandma!", took: false } }]);
});

test("taken back before anybody has it: its link opens nothing, and nothing was ordered", async ({ browser, request }) => {
  const { id } = await start(request);
  const giver = await phone(browser, { extraHTTPHeaders: NET });
  const link = await wrapped(giver, request, id);
  // (on 我的 while it waits)
  await giver.goto("/tuan/me");
  const waiting = giver.locator(`a[href$="${new URL(link).pathname}"]`);
  await expect(waiting).toContainText("送给妈妈");
  await expect(waiting).toContainText("等 TA 拆");
  await fits(giver, "我的, with a gift waiting");
  await waiting.click();
  await giver.getByRole("button", { name: "收回礼物" }).click();
  await giver.getByRole("dialog").getByRole("button", { name: "收回礼物" }).click();
  await expect(giver.getByRole("heading", { level: 1, name: "已经收回了" })).toBeVisible();
  const mom = await phone(browser, { extraHTTPHeaders: NET });
  await mom.goto(link);
  await expect(mom.getByRole("heading", { level: 1, name: "王小明把这份礼物收回去了" })).toBeVisible();
  await expect(mom.getByRole("button", { name: "点一下拆开" })).toHaveCount(0);
  await clean(mom, "taken back");
  expect((await sheets(request, id)).orders).toEqual([]);
  await giver.goto("/tuan/me");
  await expect(giver.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(giver.getByText("送给妈妈")).toHaveCount(0);
});
