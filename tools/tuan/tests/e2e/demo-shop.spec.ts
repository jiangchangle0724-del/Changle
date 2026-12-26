import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { Made, OfferPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, ORDER_URL, phone, putAway, sheets, word } from "./help.ts";

test.afterEach(putAway);

// 示例店 (T72): anyone may order at an example shop (only a demo, said at checkout and on the order), and look at
// its back office, read only, where a visitor's order shows in part and the shop's samples in full. Made-up data only.

async function exampleShop(request: APIRequestContext): Promise<{ id: string; slug: string }> {
  const slug = `demo-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo: true, name: "示例小厨（测试）", contact: "微信 demo-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const offer = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  expect(offer.status(), await offer.text()).toBe(201);
  return { id: ((await offer.json()) as Made).id, slug };
}

// (orders here come from a network of their own: the day's cap per network is shared by the whole run)
const NET = { "cf-connecting-ip": "198.51.100.72" };

const add = (page: Page, name: string) => page.getByRole("button", { name: `加一份 ${name}` }).click();

test("a visitor orders at an example shop, told it's a demo, then sees the order as the shop does, and can't change it", async ({ browser, request }) => {
  const { id, slug } = await exampleShop(request);
  // the shop's own sample, placed by one of its people
  const offer = (await (await request.get(`/tuan/api/offers/${id}`)).json()) as OfferPage;
  const sample = await request.post(`/tuan/api/offers/${id}/orders`, {
    headers: { ...as(SESSION.leader), ...NET },
    data: { key: `${word()}${word()}${word()}`, name: "王小明", phone: "604-555-0177", how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: offer.items[0].id, qty: 1000 }], note: "少放点葱" },
  });
  expect(sample.status(), await sample.text()).toBe(201);

  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(`/tuan/t/${id}`);
  const banner = page.locator(".demo-banner");
  await expect(banner).toContainText("下单只是演示");
  await expect(banner.getByRole("link", { name: "看商家后台" })).toHaveAttribute("href", `/tuan/my?look=${slug}`);
  await add(page, "五常大米 10kg");
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  await expect(page.locator(".demo-note")).toContainText("604-555-0100");
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await page.fill('input[name="name"]', "林小姐");
  await page.fill('input[name="phone"]', "604 555 0142");
  await page.locator('form.page button[type="submit"]').click();

  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".demo-banner")).toContainText("示例订单");
  // (nobody is told of it: no reminders to ask for, no 售后, no review)
  await expect(page.getByRole("button", { name: /提醒我|通知我/ })).toHaveCount(0);
  const code = (await page.locator(".ticket .code").innerText()).trim();

  // as the shop sees it: the visitor's order in part, the sample in full, and above it what this is
  await page.locator(".demo-banner").getByRole("link", { name: "看商家那边" }).click();
  await expect(page).toHaveURL(`/tuan/my/t/${id}`);
  await expect(page.locator(".look-bar")).toContainText("只能看，不能改");
  const mine = page.locator(`#order-${code}`);
  await expect(mine).toContainText("林**");
  await expect(mine).not.toContainText("林小姐");
  // (not one digit of the number: its last four and the code open the order itself)
  await expect(mine.getByRole("link", { name: /•••-•••-••••$/ })).toBeVisible();
  expect(await page.content()).not.toContain("0142");
  await expect(page.locator("li.order", { hasText: "王小明" })).toHaveCount(1);

  // a change isn't made, and says why
  await mine.getByRole("button", { name: "确认" }).first().click();
  await expect(page.getByText("示例后台只能看，不能改", { exact: false }).first()).toBeVisible();
  expect((await sheets(request, id)).orders.find((one) => one.code === code)?.status).toBe("new");

  // its report has the months before, made up of its samples, and says so (T145)
  await page.goto(`/tuan/my/s/${slug}/report`);
  await expect(page.getByText("示例店的数字是编的")).toBeVisible();
  await expect(page.locator(".rep-top")).toContainText("比前一段多");
  await expect(page.locator(".rep-goods li")).not.toHaveCount(0);

  // back to the shop: this tab's back office is its own again
  await page.locator(".look-bar").getByRole("link", { name: "回到示例店" }).click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  expect(await page.evaluate(() => sessionStorage.getItem("tuan.look"))).toBeNull();
});

test("the example back office's home: its shop and group buy, in English too; another shop's pages aren't there", async ({ browser, request }) => {
  const { id, slug } = await exampleShop(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(`/tuan/my?look=${slug}`);
  await expect(page).toHaveURL("/tuan/my");
  await expect(page.locator(".look-bar")).toBeVisible();
  await expect(page.locator(`a[href="/tuan/my/t/${id}"]`).first()).toBeVisible();
  await page.evaluate(() => localStorage.setItem("tuan.lang", "en"));
  await page.reload();
  await expect(page.locator(".look-bar")).toContainText("nothing changes");
  // (nobody is signed in here: no account line, no sound or alerts, no application to open a shop; that's in the bar)
  await expect(page.getByText("Signed in as")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Sound|Phone alerts/ })).toHaveCount(0);
  await expect(page.locator(".look-bar").getByRole("link", { name: "Open a shop" })).toHaveAttribute("href", "/tuan/sell");
  // the look stays in this tab only, and only on back office pages
  const other = await phone(browser);
  await other.goto("/tuan/my");
  await expect(other.locator(".look-bar")).toHaveCount(0);
});
