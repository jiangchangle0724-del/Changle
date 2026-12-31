import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, order, phone, putAway, start, still } from "./help.ts";

test.afterEach(putAway);

// 告诉温村好物 (T201): a buyer tells the site that something's wrong with a shop; its owner reads it, stops the shop and puts it back.
// Made-up shops and people. The rules and the server: tests/reports.test.ts.

const NET = { "cf-connecting-ip": "198.51.100.103" };
const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};

test("from a shop's page and a good's to the site's owner, who stops the shop, puts it back, and is done with it", async ({ browser, request }) => {
  const { id, slug, url } = await start(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(`/tuan/s/${slug}`);
  await page.getByRole("button", { name: "这家店有问题？告诉温村好物" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("告诉温村好物");
  const send = sheet.getByRole("button", { name: "发给温村好物" });
  await send.click();
  await expect(sheet.getByRole("alert")).toHaveText("先选哪里不对。");
  // (in their own words, it has to say something)
  await sheet.locator(".choice", { hasText: "别的" }).click();
  await send.click();
  await expect(sheet.getByRole("alert")).toHaveText("写一句是怎么回事。");
  await sheet.locator(".choice", { hasText: "付了钱，拿不到东西" }).click();
  await sheet.getByLabel("说说是怎么回事（选填）").fill("付了定金就不回了。");
  await sheet.getByLabel("怎么联系你（选填）").fill("604 555 0100");
  await fits(page, "telling the site of a shop");
  await clean(page, ".sheet");
  await send.click();
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("收到了，谢谢你");
  await sheet.getByRole("button", { name: "关闭" }).click();
  // a good of it
  const { items } = await (await request.get(`/tuan/api/offers/${id}`)).json();
  await page.goto(`/tuan/t/${id}/${items.find((one: { name: string }) => one.name.startsWith("东北珍珠米")).id}`);
  await page.getByRole("button", { name: "这样东西有问题？告诉温村好物" }).click();
  await sheet.locator(".choice", { hasText: "照片或文字是别人的" }).click();
  await send.click();
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("收到了，谢谢你");

  const owner = await phone(browser, { session: SESSION.owner });
  await owner.goto("/tuan/my/owner");
  const told = owner.locator(".panel", { has: owner.locator("#reports-title") });
  const [good, shop] = [told.locator("li", { hasText: "照片或文字是别人的" }).first(), told.locator("li", { hasText: "付了定金就不回了。" }).first()];
  await expect(good.getByRole("link")).toHaveText(/大米团（测试） · 东北珍珠米/);
  await expect(shop).toContainText("联系他：604 555 0100");
  await fits(owner, "what buyers told of shops");
  await clean(owner, ".panel:has(#reports-title)");
  // stopped, asked twice; its own people are told, and nobody can order
  await shop.getByRole("button", { name: "先停掉这家店" }).click();
  await shop.getByRole("button", { name: "真的停掉？顾客就下不了单了" }).click();
  await expect(shop).toContainText("停着");
  await page.goto(url);
  await expect(page.getByText("这家店现在不接单。").first()).toBeVisible();
  const leader = await phone(browser, { session: SESSION.leader });
  await leader.goto(`/tuan/my?shop=${slug}`);
  await expect(leader.getByRole("status").filter({ hasText: "温村好物先把这家店停了" })).toContainText("写信到 jiangchangle0724@gmail.com");
  await fits(leader, "a shop that's been stopped");
  await shop.getByRole("button", { name: "让它重新开张" }).click();
  await expect(shop.getByRole("button", { name: "先停掉这家店" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "加一份 五常大米 10kg" })).toBeVisible();
  await shop.getByRole("button", { name: "处理好了" }).click();
  await expect(told.getByText("付了定金就不回了。")).toHaveCount(0);
  await good.getByRole("button", { name: "处理好了" }).click();
  expect((await (await request.get(`/tuan/api/offers/${id}`)).json()).offer.state).toBe("open");
});

test("a problem with an order nobody at the shop has answered in two days may be told to the site", async ({ browser, request }) => {
  const { id } = await start(request);
  const { order: mine } = await order(request, id, { name: "王小美", phone: "604 555 0186" }, [["五常大米", 1000], ["土鸡蛋", 1000]]);
  for (const move of [{ do: "confirm" }, { do: "picked", on: true }]) expect((await request.post(`/tuan/api/my/orders/${mine.code}`, { headers: as(SESSION.leader), data: move })).ok()).toBe(true);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  // (two days on, as the page is told it: the problem was sent three days ago)
  let days = 0;
  await page.route(`**/tuan/api/orders/${mine.code}*`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch();
    const body = await res.json();
    if (body.issue) body.issue.at -= days * 86_400_000;
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(`/tuan/o/${mine.code}`);
  await page.fill('input[name="tail"]', "0186");
  await page.getByRole("button", { name: "打开" }).click();
  await page.getByRole("button", { name: "这一单有问题？" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator(".choice", { hasText: "少了东西" }).click();
  await sheet.getByRole("button", { name: "告诉商家" }).click();
  await expect(sheet).toHaveCount(0);
  const door = page.getByRole("button", { name: "店家两天没回？告诉温村好物" });
  await expect(door).toHaveCount(0);
  days = 3;
  await page.reload();
  await door.click();
  // what it's about is picked already
  await expect(sheet.getByRole("radio", { name: "订单有问题，店家一直不回" })).toBeChecked();
  await sheet.getByRole("button", { name: "发给温村好物" }).click();
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("收到了，谢谢你");
  const { reports } = await (await request.get("/tuan/api/owner/reports", { headers: as(SESSION.owner) })).json();
  expect(reports.find((one: { order: string }) => one.order === mine.code)).toMatchObject({ why: "silent" });
});
