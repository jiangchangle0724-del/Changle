// 休息几天 (T112): a shop says once which days it's away, from 今天 around the holidays or from 店铺 any day; its goods, its
// bookings and its tickets say so, and it's open again at a tap. Made-up people only; the days are counted from today.
import { expect, test, type APIRequestContext } from "@playwright/test";
import type { AwayPage } from "../../src/api.ts";
import { dayAfter, vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, offerOf, order, phone, putAway, shopOnly, storeOf } from "./help.ts";

test.afterEach(putAway);

const day = (n: number) => dayAfter(vancouverDay(Date.now()), n);
const said = (of: string) => `${Number(of.slice(5, 7))}月${Number(of.slice(8))}日`;
const away = async (request: APIRequestContext, slug: string) => ((await (await request.get(`/tuan/api/my/shops/${slug}/away`, { headers: as(SESSION.leader) })).json()) as AwayPage).away;

test("set from 店铺: how customers will read it, what still stands; its page and its list say so, nothing goes in the cart; open again at a tap", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  // an order from before, with no time of its own
  const { code } = (await order(request, id, { name: "王小美", phone: "604 555 0131" }, [["五常大米 10kg", 1000]])).order;
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".good-more, .stepper-more, .good-buy").first()).toBeVisible();
  await expect(buyer.locator(".rests")).toHaveCount(0);

  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/shop?shop=${slug}`);
  await shop.getByRole("button", { name: "休息几天" }).click();
  const sheet = shop.getByRole("dialog", { name: "休息几天" });
  await expect(sheet).toContainText("这几天客人不能取货，过了自动恢复。");
  await expect(sheet.getByRole("button", { name: "明天" })).toHaveAttribute("aria-pressed", "true");
  await sheet.getByRole("button", { name: "今天" }).click();
  await sheet.locator('input[name="away-until"]').fill(day(3));
  await sheet.locator('input[name="away-say"]').fill("回家过节，下周见");
  await expect(sheet.locator(".rests")).toContainText(`休息中，${said(day(4))}`);
  await expect(sheet.locator(".rests")).toContainText("回家过节，下周见");
  await expect(sheet).toContainText("还有 1 单没取、也没约时间");
  await fits(shop, "the days off, being set");
  // (a last day before the first: the first is the last, never the other way round)
  await sheet.locator('input[name="away-from"]').fill(day(5));
  await expect(sheet.locator('input[name="away-until"]')).toHaveValue(day(5));
  await sheet.locator('input[name="away-from"]').fill(day(0));
  await sheet.locator('input[name="away-until"]').fill(day(3));
  await sheet.getByRole("button", { name: "休息 4 天" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(shop.locator(".toast")).toContainText("自动恢复");
  await expect(shop.getByRole("button", { name: /^休息中，/ })).toBeVisible();
  expect(await away(request, slug)).toEqual({ from: day(0), until: day(3), say: "回家过节，下周见" });

  // its page, its list, and the ticket from before
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".rests")).toContainText("休息中，");
  await expect(buyer.locator(".rests")).toContainText("回家过节，下周见");
  await expect(buyer.locator(".good-buy")).toHaveCount(0);
  await fits(buyer, "a shop that's away");
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".rests")).toContainText("店家回来就恢复接单");
  await fits(buyer, "its goods, while it's away");
  await buyer.goto(`/tuan/o/${code}`);
  await buyer.fill('input[name="tail"]', "0131");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".rests")).toContainText("休息中，");

  // 今天 says so too, and opens it again
  await shop.goto(`/tuan/my?shop=${slug}`);
  await expect(shop.locator(".rests-mine")).toContainText("休息中，");
  await expect(shop.locator(".wb-list", { hasText: "店里的商品" })).toContainText("休息中，");
  await fits(shop, "今天, away");
  await shop.locator(".rests-mine").getByRole("button", { name: "改" }).click();
  await shop.getByRole("dialog", { name: "休息几天" }).getByRole("button", { name: "现在就开门" }).click();
  await expect(shop.locator(".toast")).toContainText("好了，照常营业");
  await expect(shop.locator(".rests-mine")).toHaveCount(0);
  expect(await away(request, slug)).toBeNull();
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".good-buy").first()).toBeVisible();
  await expect(buyer.locator(".rests")).toHaveCount(0);
});

test("a holiday near: 今天 asks once, with the days chosen; days still to come leave the shop open till then (both languages)", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const shop = await phone(browser, { session: SESSION.leader });
  // (the page's own clock, four days before Christmas; the server's is left alone, so nothing's saved here)
  const eve = new Date(`${day(0).slice(0, 4)}-12-20T20:00:00Z`);
  await shop.clock.setFixedTime(eve);
  await shop.route(`**/tuan/api/my`, async (route) => {
    const answer = await route.fetch({ headers: { ...route.request().headers(), "x-since": "" } });
    const page = await answer.json();
    await route.fulfill({ response: answer, json: { ...page, now: eve.getTime() } });
  });
  await shop.goto(`/tuan/my?shop=${slug}`);
  const asks = shop.locator(".rests", { hasText: "圣诞要休息吗？" });
  await expect(asks).toBeVisible();
  await fits(shop, "今天, asking about Christmas");
  await asks.getByRole("button", { name: "照常开" }).click();
  await expect(asks).toHaveCount(0);
  // (not asked again, and not about the next holiday straight after)
  await shop.reload();
  await expect(shop.locator(".wb-list").first()).toBeVisible();
  await expect(shop.locator(".rests")).toHaveCount(0);

  // days to come: said from now, and it takes orders till then
  const set = await request.post(`/tuan/api/my/shops/${slug}/away`, { headers: as(SESSION.leader), data: { from: day(2), until: day(4), say: "" } });
  expect(set.ok(), await set.text()).toBe(true);
  expect((await offerOf(request, id)).offer.state).toBe("open");
  const buyer = await phone(browser, { locale: "en-CA", viewport: { width: 320, height: 640 } });
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".rests")).toContainText(/^Away \w+ \d+ to (\w+ )?\d+Back \w+ \w+ \d+$/);
  await expect(buyer.locator(".good-buy").first()).toBeVisible();
  await fits(buyer, "days off to come, in English at 320");
});
