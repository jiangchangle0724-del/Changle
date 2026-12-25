import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { Made } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, offerOf, order, phone, putAway, start, still } from "./help.ts";

test.afterEach(putAway);

// 每周都开 (T154): a group buy that comes round every week, and the way from an old one to the one that's on. (The timer that puts
// the next up is tests/rolls.test.ts's; here a merchant starts it from the last.) Made-up people only.

const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};
/** A day so many from now, as a title says it on Vancouver's clock: "12/27". */
const day = (days: number) => {
  const at = new Date(Date.now() + days * DAY - 7 * 3_600_000);
  return `${at.getUTCMonth() + 1}/${at.getUTCDate()}`;
};
/** The next one of `from`'s, as its merchant starts it (再开一团). */
async function after(request: APIRequestContext, slug: string, from: string, more: Record<string, unknown> = {}): Promise<string> {
  const made = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: { ...offerDoc(Date.now() + DAY), title: "大米团第 9 期", ...more, from } });
  expect(made.status(), await made.text()).toBe(201);
  return ((await made.json()) as Made).id;
}
const shut = (request: APIRequestContext, id: string) => expect.poll(async () => (await offerOf(request, id)).offer.state, { timeout: 20_000 }).toBe("closed");

test("a merchant has it come every week with a tap, says when the next one opens, leaves a week out, and stops it", async ({ browser, request }) => {
  const { id, slug } = await start(request, { title: `大米团第 8 期 · ${day(2)} 取` });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.locator(".act", { hasText: "每周都开" }).click();
  const next = page.locator(".week-next");
  await expect(next.locator("strong")).toHaveText(`大米团第 9 期 · ${day(9)} 取`);
  await expect(next).toContainText("这一团截单就开");
  await expect(page.locator(".toast")).toContainText("以后每周都开");
  await expect(page.locator(".act", { hasText: "每周都开" })).toHaveCount(0);
  await clean(page, "#app");
  await fits(page, "a group buy that comes every week");
  await page.getByRole("button", { name: "下周歇一次" }).click();
  await expect(next.locator("strong")).toHaveText(`大米团第 9 期 · ${day(16)} 取`);
  await page.getByRole("button", { name: "下周照开" }).click();
  await expect(next.locator("strong")).toHaveText(`大米团第 9 期 · ${day(9)} 取`);

  // when the next one takes orders, in the editor, with what it'll be
  await page.locator(".act", { hasText: "改这个团" }).click();
  await expect(page.locator('input[name="weekly"]')).toBeChecked();
  await page.locator('select[name="weekly-day"]').selectOption({ label: "周一" });
  await expect(page.locator('input[name="weekly-hour"]')).toHaveValue("10:00");
  await expect(page.locator(".week-next")).toContainText(/周一 10:00 开/);
  await clean(page, "#app");
  await fits(page, "the editor's every week");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  await expect(next).toContainText(/周一 10:00 开/);
  // the shop's list says so, and buyers see it by the closing time
  await page.goto(`/tuan/my/goods?shop=${slug}`);
  await expect(page.locator(".wb-lists li", { hasText: "大米团第 8 期" })).toContainText("每周都开");
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".state")).toContainText("每周都开");
  // the next one started by hand is every week's too
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await page.getByRole("button", { name: "下一步" }).click();
  await expect(page.locator('input[name="weekly"]')).toBeChecked();
  await page.getByRole("button", { name: "下一步" }).click();
  await expect(page.locator(".row-btn", { hasText: "截单" })).toContainText("每周都开");

  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "不再每周开" }).click();
  await expect(next).toHaveCount(0);
  await expect(page.locator(".act", { hasText: "每周都开" })).toBeVisible();
});

for (const lang of ["zh", "en"] as const) {
  const zh = lang === "zh";
  test(`${lang} · an old one's page leads to the one that's on, and the same is ordered again there`, async ({ browser, request }) => {
    const { id, slug } = await start(request, { title: "大米团第 8 期", closesAt: Date.now() + 9_000 });
    const { order: placed } = await order(request, id, { name: "王小美", phone: "6045550191" }, [["土鸡蛋", 2000], ["五常大米", 1000]]);
    for (const move of [{ do: "confirm" }, { do: "picked", on: true }]) expect((await request.post(`/tuan/api/my/orders/${placed.code}`, { headers: as(SESSION.leader), data: move })).ok()).toBe(true);
    // (this week's has the same goods, one of them dearer)
    const sample = offerDoc(0);
    const newer = await after(request, slug, id, { items: sample.items.map((one) => (one.name.startsWith("五常大米") ? { ...one, price: 3900 } : one)) });
    await shut(request, id);

    const page = await phone(browser, zh ? {} : { viewport: { width: 320, height: 640 } });
    await page.addInitScript((value) => localStorage.setItem("tuan.lang", value), lang);
    await page.goto(`/tuan/t/${id}`);
    const on = page.locator(".next-one");
    await expect(on.locator("strong")).toHaveText(zh ? "下一团开着" : "The next one is open");
    await clean(page, ".hero");
    await fits(page, "a closed one with a next");
    await on.click();
    await expect(page).toHaveURL(new RegExp(`/tuan/t/${newer}$`));
    await expect(page.locator(".next-one")).toHaveCount(0);

    await page.goto(`/tuan/o/${placed.code}`);
    await page.fill('input[name="tail"]', "0191");
    await page.getByRole("button", { name: zh ? "打开" : "Open", exact: true }).click();
    await page.getByRole("button", { name: zh ? "再来一单" : "Order again" }).click();
    await expect(page).toHaveURL(new RegExp(`/tuan/t/${newer}`));
    const sheet = page.locator(".sheet");
    await expect(sheet).toContainText("$13.50");
    await expect(sheet).toContainText("$39.00");
    await sheet.locator(".btn-primary").click();
    await expect(page.locator('input[name="name"], .who-card').first()).toBeVisible();
    // (2 boxes of eggs and a bag of rice, at this week's prices)
    await expect(page.locator(".dock")).toContainText("$66.00");
  });
}

test("one whose orders nobody has looked at says that the next waits; buyers hear that there'll be one", async ({ browser, request }) => {
  const { id } = await start(request, { closesAt: Date.now() + 5_000, weekly: { opens: null } });
  await order(request, id, { name: "李雷", phone: "6045550192" }, [["黄小米", 1000]]);
  await shut(request, id);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}`);
  await expect(shop.locator(".wb-owed")).toContainText("下一团在等你");
  await clean(shop, "#app");
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".opening")).toContainText("每周都开，下一团马上就来");
  await fits(buyer, "a closed one whose next is coming");
  // (somebody looks: it's only a matter of minutes)
  await shop.getByRole("button", { name: /确认/ }).first().click();
  await shop.getByRole("button", { name: "确认这 1 单" }).click();
  await expect(shop.locator(".wb-owed")).toHaveCount(0);
});
