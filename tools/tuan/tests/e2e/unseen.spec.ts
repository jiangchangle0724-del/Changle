// What's pasted has things in it nobody sees (T226, src/engine/text.ts asSeen): a mark on either side of a phone number out of
// an iPhone's contacts, a space of no width after a name out of a chat. Each is read as what it looks like. Made-up people.
import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, order, phone, putAway, shopOf, shopOnly, start } from "./help.ts";

test.afterEach(putAway);

test("the last four asked for, and a whole number pasted out of the contacts: the order opens", async ({ browser, request }) => {
  const at = await start(request);
  const code = (await order(request, at.id, { name: "王小美", phone: "604 555 0123" }, [["五常大米 10kg", 1000]])).order.code;
  const page = await phone(browser);
  await page.goto(`/tuan/o/${code}`);
  const tail = page.locator('input[name="tail"]');
  // (more than four typed: no more go in)
  await tail.pressSequentially("60455");
  await expect(tail).toHaveValue("6045");
  await tail.fill("\u202d+1 (604) 555-0123\u202c");
  await expect(tail).toHaveValue("0123");
  await page.getByRole("button", { name: "打开" }).click();
  await expect(page.locator(".ticket .code")).toHaveText(code);
});

test("a good's name pasted into a search, its unseen end with it: it's found, at its shop and on home", async ({ browser, request }) => {
  const { slug } = await shopOf(request, "kitchen", ["冬瓜排骨汤", "腊味糯米鸡", "梅菜扣肉", "红烧狮子头", "清炒时蔬", "酸辣土豆丝", "蒜蓉空心菜", "麻婆豆腐", "番茄炒蛋", ...Array.from({ length: 12 }, (_, n) => `家常小菜 ${n + 1} 号`)]);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await page.locator('input[name="find"]').first().fill("腊味糯米鸡\u200b");
  await expect(page.locator(".good-name", { hasText: "腊味糯米鸡" }).first()).toBeVisible();
  await expect(page.locator(".good-name", { hasText: "番茄炒蛋" })).toHaveCount(0);
  const found = (await (await request.get(`/tuan/api/search?q=${encodeURIComponent("\u202d腊味糯米鸡\u202c")}`)).json()) as { goods: { name: string }[] };
  expect(found.goods.map((good) => good.name)).toContain("腊味糯米鸡");
});

test("somebody to help, by an email copied out of a chat: they're let in", async ({ browser, browserName, request }) => {
  const [session, email] = browserName === "webkit" ? [SESSION.helper2, "helper2@example.com"] : [SESSION.helper, "helper@example.com"];
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 390, height: 1120 } });
  await page.goto(`/tuan/my/s/${slug}`);
  await page.locator("summary").getByText("店员", { exact: true }).click();
  const panel = page.locator(".panel", { has: page.locator("#helpers-title") });
  await panel.locator('input[name="helper-email"]').fill(`\u2068${email}\u2069\u200b`);
  await panel.getByRole("button", { name: "加店员" }).click();
  await expect(panel.locator(".helpers li", { hasText: email })).toBeVisible();
  const theirs = async () => JSON.stringify(await (await request.get("/tuan/api/my", { headers: as(session) })).json());
  expect(await theirs()).toContain(slug);
  const off = await request.post(`/tuan/api/my/shops/${slug}/helpers`, { headers: as(SESSION.leader), data: { do: "remove", email } });
  expect(off.ok(), await off.text()).toBe(true);
  expect(await theirs()).not.toContain(slug);
});
