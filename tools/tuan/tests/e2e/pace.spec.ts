// 一般多久确认 (T188): a shop that has answered five is known by how soon it does, at checkout and to whoever waits: until about
// when, and once that's past, that it's taking longer. The rule and what counts: tests/answers.test.ts, tests/pace.test.ts.
import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, DAY, fits, order, phone, putAway, start, typeWho } from "./help.ts";

test.afterEach(putAway);
const headers = as(SESSION.leader);

test("what a shop's answers come to is said before an order and while it waits, and its badge comes of it", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const placed: string[] = [];
  for (let n = 0; n < 10; n++) placed.push((await order(request, id, { name: `客人${n}`, phone: `604 555 02${String(n).padStart(2, "0")}` }, [["东北珍珠米", 1000]])).order.code);
  expect((await request.post(`/tuan/api/my/offers/${id}/orders`, { headers, data: { do: "confirm", codes: placed } })).ok()).toBe(true);

  const buyer = await phone(browser, { viewport: { width: 320, height: 720 } });
  await buyer.goto(`/tuan/t/${id}`);
  await buyer.getByRole("button", { name: "加一份 东北珍珠米 15lb" }).click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.getByText("现在不用付钱。一般 10 分钟内确认，然后按商家写的方式付款。截单前、付款前，可以自己改、自己取消。")).toBeVisible();
  await buyer.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(buyer, "王小美", "604 555 0188");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer.locator(".stage-title")).toHaveText("等商家确认");
  await expect(buyer.locator(".stage-line")).toHaveText(/^一般 10 分钟内确认，大约 .*\d{2}:\d{2} 前。确认以后，这里会自己更新。$/);
  await fits(buyer, "an order that waits, at 320 px");
  const mine = new URL(buyer.url()).pathname;

  // a day on (by the server too: the page goes by the time an answer says), still nothing: it says so, and never at night that it's late
  await buyer.clock.setFixedTime(Date.now() + DAY);
  await buyer.route("**/tuan/api/**", async (route) => {
    const got = await route.fetch();
    const said = (await got.json().catch(() => null)) as { now?: number } | null;
    await route.fulfill(said?.now ? { response: got, json: { ...said, now: said.now + DAY } } : { response: got });
  });
  await buyer.goto(mine);
  await expect(buyer.locator(".stage-line")).toHaveText("比平时久了一点，可以联系店家问问。确认以后，这里会自己更新。");
  expect((await request.post(`/tuan/api/my/orders/${mine.split("/").pop()}`, { headers, data: { do: "confirm" } })).ok()).toBe(true);
  await buyer.reload();
  await expect(buyer.locator(".stage-line")).not.toContainText("比平时");

  // 回得快, among its badges: on its page, and in its own people's wall with what each level asks
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.locator(".shop-chip", { hasText: "枚勋章" }).click();
  await expect(buyer.locator(".badge-name")).toContainText(["10 分钟内确认"]);
  const merchant = await phone(browser, { session: SESSION.leader, locale: "en-CA", viewport: { width: 320, height: 720 } });
  await merchant.goto(`/tuan/my?shop=${slug}`);
  await merchant.locator(".tabbar-tab", { hasText: "Shop" }).last().click();
  await merchant.locator(".badge-chip").click();
  await merchant.locator(".badge-cell", { hasText: "Answers within 10 minutes" }).click();
  await expect(merchant.locator(".badge-step-on")).toHaveCount(3);
  await expect(merchant.getByText(/two in three confirmed within this time/)).toBeVisible();
});
