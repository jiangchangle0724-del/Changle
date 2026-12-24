// T53 · Merchant regressions from the phone audit. Each test gets a fresh shop.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, offerOf, order, phone, putAway, shopOnly, start, word } from "./help.ts";

test.afterEach(putAway);

async function customers(request: APIRequestContext) {
  const { slug, id } = await start(request);
  for (const [i, name] of ["Pebble", "Pine", "Iris"].entries()) {
    await order(request, id, { name, phone: `604555017${i}` }, [["五常大米", 1000]]);
  }
  return slug;
}

test("M02 · removing the last VIP clears the filter and restores everyone", async ({ browser, request }) => {
  const slug = await customers(request);
  const tagged = await request.post(`/tuan/api/my/shops/${slug}/customers`, {
    headers: as(SESSION.leader), data: { phone: "6045550170", note: "", tags: ["VIP"] },
  });
  expect(tagged.ok(), await tagged.text()).toBe(true);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/customers`);
  await page.getByRole("button", { name: "VIP · 1" }).click();
  await expect(page.locator(".customer-who strong")).toHaveText(["Pebble"]);
  await page.getByRole("button", { name: "Pebble 的备注和标签" }).click();
  await page.getByRole("button", { name: "去掉标签 VIP" }).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("存好了。")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".customer")).toHaveCount(3);
  await page.getByRole("searchbox").fill("Pine");
  await expect(page.locator(".customer-who strong")).toHaveText(["Pine"]);
});

test("M03 · a slow save leaves the next note and tag ready to save", async ({ browser, request }) => {
  const slug = await customers(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/customers`);
  await page.getByRole("button", { name: "Pebble 的备注和标签" }).click();
  const note = page.locator('textarea[name="note"]');
  const save = page.getByRole("button", { name: "保存" });
  await note.fill("红色");
  // Hold the first response until the merchant has edited both fields.
  await page.route(`**/my/shops/${slug}/customers`, async (route) => {
    const response = await route.fetch();
    await note.fill("绿色");
    await page.getByRole("button", { name: "+ VIP" }).click();
    await route.fulfill({ response });
  }, { times: 1 });
  await save.click();
  await expect(page.locator(".cust-note")).toHaveText("红色");
  await expect(note).toHaveValue("绿色");
  await expect(page.getByRole("button", { name: "去掉标签 VIP" })).toBeVisible();
  await save.click();
  await expect(page.locator(".cust-note")).toHaveText("绿色");
  await expect(page.locator(".customer .cust-tag")).toHaveText("VIP");
});

test("M04 · coupon preview and sending agree on shop offers and use singular counts", async ({ browser, request }) => {
  const slug = await customers(request);
  const page = await phone(browser, { session: SESSION.leader, locale: "en-CA" });
  await page.goto(`/tuan/my/s/${slug}/customers`);
  await page.locator(".customer", { hasText: "Pebble" }).locator(".cust-pick").click();
  await page.getByRole("button", { name: "Send them a coupon" }).click();
  const sheet = page.getByRole("dialog");
  const send = sheet.getByRole("button", { name: /^Send to/ });
  await expect(send).toBeEnabled();
  await expect(send).toHaveText("Send to 1 buyer");
  await expect(sheet.getByText(/shop's offers/)).toHaveCount(2);
  await expect(sheet).not.toContainText("order notices");
  await send.click();
  await expect(sheet.locator(".gift-sent")).toContainText("1 buyer will");
  await expect(sheet).toContainText("2 more sendings today");
  await sheet.locator('[name="gift-off"]').fill("6");
  await send.click();
  await expect(sheet).toContainText("1 more sending today");
});

test("M07 · grams in the item sheet and on the list match even with pricing per 100 g", async ({ browser, request }) => {
  const { id } = await start(request, { items: [{ name: "蓝莓", unit: "g", price: 465, step: 500, stock: 5000, case: 2500 }] });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  const row = page.locator(".row-btn", { hasText: "蓝莓" });
  await row.click();
  await expect(page.locator('[name="item-stock"]')).toHaveValue("500");
  await expect(page.locator('[name="item-case"]')).toHaveValue("250");
  await page.getByRole("button", { name: "确定" }).click();
  await expect(row).toContainText("还有 500 g · 一箱 250 g");
});

test("M08 · a bulk price cut ends the invalid sale and leaves a valid one intact", async ({ browser, request }) => {
  const now = Date.now();
  const items = ["青苹果", "红苹果"].map((name) => ({
    name, unit: "each", price: 1000, sale: { price: 800, from: now - 60_000, until: now + DAY },
  }));
  const { id } = await start(request, { items });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  const row = page.locator(".row-btn", { hasText: "青苹果" });
  await expect(row).toContainText("限时 $8.00");
  await page.getByRole("button", { name: "一起改价钱和库存" }).click();
  await page.locator('[name="bulk-price-0"]').fill("6");
  await page.getByRole("button", { name: "确定" }).click();
  await expect(row).toContainText("$6.00");
  await expect(row).not.toContainText("限时");
  await expect(page.locator(".row-btn", { hasText: "红苹果" })).toContainText("限时 $8.00");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  expect((await offerOf(request, id)).items[0]).toMatchObject({ price: 600, sale: null });
});

test("M09 · clearing the only field removes the local draft", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  const title = page.locator('input[name="title"]');
  await title.fill("周末水果团");
  await page.reload();
  await expect(title).toHaveValue("周末水果团");
  await title.clear();
  await page.reload();
  await expect(title).toHaveValue("");
  await expect(page.getByText("上次没填完的还在。")).toHaveCount(0);
});

// Let the Worker commit, then lose the first response on the way back to the phone.
async function loseReply(page: Page, path: string) {
  const keys: string[] = [];
  const replies: unknown[] = [];
  await page.route(`**/my/shops/${path}`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    keys.push(route.request().postDataJSON().key);
    const response = await route.fetch();
    expect(response.ok(), await response.text()).toBe(true);
    replies.push(await response.json());
    if (replies.length === 1) return route.abort();
    await route.fulfill({ response });
  });
  return () => {
    expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(keys).toEqual([keys[0], keys[0]]);
    expect(replies[1]).toEqual(replies[0]);
  };
}

test("M01 · retrying a lost coupon reply costs one sending", async ({ browser, request }) => {
  const slug = await customers(request);
  const page = await phone(browser, { session: SESSION.leader, locale: "en-CA" });
  const check = await loseReply(page, `${slug}/gifts`);
  await page.goto(`/tuan/my/s/${slug}/customers`);
  await page.locator(".customer", { hasText: "Pine" }).locator(".cust-pick").click();
  await page.getByRole("button", { name: "Send them a coupon" }).click();
  const send = page.getByRole("button", { name: "Send to 1 buyer" });
  await send.click();
  await expect(page.getByRole("dialog").locator(".problem")).toContainText("Can't connect");
  await send.click();
  await expect(page.locator(".gift-sent")).toBeVisible();
  await expect(page.locator(".gift-batches li")).toHaveCount(1);
  check();
});

test("M05 · the merchant retries the same group after a lost reply", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  const check = await loseReply(page, `${slug}/offers`);
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await page.locator('[name="title"]').fill("松塔周五团");
  await page.locator(".wiz-step").last().click();
  const open = page.locator(".dock").getByRole("button", { name: "开始接单" });
  await open.click();
  await expect(page.locator(".toast")).toContainText("连不上");
  await open.click();
  await expect(page).toHaveURL(/\/my\/t\/[a-z0-9]{8}$/);
  check();
});

test("M05 · the owner retries just the group after a lost import reply", async ({ browser }) => {
  const slug = `pine-${word()}`;
  const page = await phone(browser, { session: SESSION.owner });
  const check = await loseReply(page, `${slug}/offers`);
  await page.goto("/tuan/my/owner");
  const panel = page.locator(".panel", { hasText: "建店或改店" });
  await panel.getByText("自己填：建店、改店、开团").click();
  const shop = { name: "松塔铺", slug };
  await panel.locator('input[type="file"]').setInputFiles({
    name: "pine.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ shop, offer: offerDoc(Date.now() + DAY) })),
  });
  await panel.getByRole("button", { name: "建店并开团" }).click();
  await panel.getByRole("button", { name: /仅重试开团/ }).click();
  await expect(panel.getByText("开好了。")).toBeVisible();
  check();
});

test("M06 · saving a tagline from an older tab preserves the newly posted notice", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}`);
  await page.getByText("店铺资料", { exact: true }).click();
  const path = `/tuan/api/my/shops/${slug}`;
  const headers = as(SESSION.leader);
  const notice = { text: "明天休息", until: null };
  expect((await request.post(path, { headers, data: { name, notice } })).ok()).toBe(true);
  await page.locator('[name="tagline"]').fill("松塔出炉");
  await page.locator('.dock [type="submit"]').click();
  await expect(page.locator(".toast")).toContainText("存好了。");
  expect(await (await request.get(path, { headers })).json()).toMatchObject({ notice, shop: { tagline: "松塔出炉" } });
});
