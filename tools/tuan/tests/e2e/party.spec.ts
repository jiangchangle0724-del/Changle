import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, offerOf, ORDER_URL, phone, putAway, sheets, start, still, storeOf, typeWho } from "./help.ts";

test.afterEach(putAway);

// 一起点 (T169): one order several people fill. Whoever starts it sends a link; each picks their own on their own phone; the
// one who started it checks everybody out, and it says what each one's share comes to. The shop packs it by person. Made-up
// people only.

const NET = { "cf-connecting-ip": "198.51.100.100" };
const PARTY_URL = /\/tuan\/p\/[a-z0-9]{16}$/;
const [RICE, PEARL, MILLET, EGGS] = ["五常大米 10kg", "东北珍珠米 15lb", "黄小米 2lb", "土鸡蛋 30 枚"];

const clean = async (page: Page, where: string) => {
  await still(page);
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`), where).toEqual([]);
};
const looks = async (page: Page, where: string) => {
  await fits(page, where);
  await clean(page, where);
};
const add = (page: Page, name: string) => page.getByRole("button", { name: `加一份 ${name}`, exact: true }).click();
/** Whose, with what they picked, down the list of it. */
const parts = (page: Page) => page.locator(".party-parts > li").evaluateAll((all) => all.map((li) => `${li.querySelector(".party-name")!.childNodes[0].textContent}: ${[...li.querySelectorAll(".sum-what > span:last-child")].map((one) => one.childNodes[0].textContent!.trim() + one.querySelector(".hint")!.textContent!.replace(/\D/g, "")).join(" ")}`));

/** 小王 starts one with what's in their cart, and its link. */
async function begin(page: Page, url: string, names: string[]): Promise<string> {
  await page.goto(url);
  for (const name of names) await add(page, name);
  await page.locator(".dock-cart").click();
  await page.getByRole("link", { name: /叫朋友一起点/ }).click();
  await page.getByLabel("大家怎么叫你").fill("小王");
  await page.getByRole("button", { name: "开始，喊朋友来" }).click();
  await expect(page).toHaveURL(PARTY_URL);
  await page.getByRole("dialog", { name: "分享给朋友" }).getByRole("button", { name: "关闭" }).click();
  return page.url();
}
/** Somebody comes by its link, picks these and puts them in. */
async function join(page: Page, link: string, called: string, names: string[]): Promise<void> {
  await page.goto(link);
  await page.getByRole("link", { name: "选我的" }).click();
  for (const name of names) await add(page, name);
  await page.locator(".dock").getByRole("button", { name: "放进去" }).click();
  const asked = page.getByRole("dialog", { name: "大家怎么叫你" });
  await asked.getByRole("textbox").fill(called);
  await asked.getByRole("button", { name: "放进去" }).click();
  await expect(page).toHaveURL(link);
}

test("three people, one order: everybody picks their own, one checks out, each share is worked out, and the shop packs it by person", async ({ browser, request }) => {
  test.slow();
  const { id, url, slug } = await start(request);
  const host = await phone(browser, { extraHTTPHeaders: NET });
  await catchCopies(host);
  await host.goto(url);
  await add(host, RICE);
  await add(host, PEARL);
  await host.locator(".dock-cart").click();
  const door = host.getByRole("link", { name: /叫朋友一起点/ });
  await expect(door).toContainText("一份运费，一个人取，每人多少自动算好");
  await looks(host, "the cart, with the way in");
  await door.click();

  // starting it asks for one thing: a name friends know
  await expect(host.getByRole("heading", { level: 1, name: "几个人，一个单" })).toBeVisible();
  await expect(host.getByText("你购物车里的 2 件会先放进去。")).toBeVisible();
  await host.getByRole("button", { name: "开始，喊朋友来" }).click();
  await expect(host.getByRole("alert")).toHaveText("写个大家认得的名字，别带网址");
  await looks(host, "starting one");
  await host.getByLabel("大家怎么叫你").fill("小王");
  await host.getByRole("button", { name: "开始，喊朋友来" }).click();
  await expect(host).toHaveURL(PARTY_URL);
  const link = host.url();
  // what to send comes up by itself
  const send = host.getByRole("dialog", { name: "分享给朋友" });
  await expect(send.locator(".poster-img")).toBeVisible();
  await send.getByRole("button", { name: "复制链接" }).click();
  await expect.poll(() => copied(host)).toBe(link);
  await send.getByRole("button", { name: "关闭" }).click();
  await expect(host.getByRole("heading", { level: 1, name: "你喊的一起点" })).toBeVisible();
  expect(await parts(host)).toEqual([`你: ${RICE}1 ${PEARL}1`]);
  await looks(host, "just its host");
  // (the cart went in with it)
  expect(await host.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), `tuan.cart.${id}`)).toEqual({});

  // a friend: who asks, what's in it so far, and the same goods to pick from
  const li = await phone(browser, { extraHTTPHeaders: NET });
  await li.goto(link);
  await expect(li.getByRole("heading", { level: 1, name: "小王喊你一起点" })).toBeVisible();
  await looks(li, "somebody with the link");
  await li.getByRole("link", { name: "选我的" }).click();
  await expect(li.locator(".party-into")).toHaveText(/放进小王的单/);
  await add(li, PEARL);
  await add(li, MILLET);
  await looks(li, "picking");
  await li.locator(".dock").getByRole("button", { name: "放进去" }).click();
  const asked = li.getByRole("dialog", { name: "大家怎么叫你" });
  await clean(li, "their name");
  await asked.getByRole("textbox").fill("小李");
  await asked.getByRole("button", { name: "放进去" }).click();
  await expect(li).toHaveURL(link);
  await expect(li.getByRole("heading", { level: 1, name: "和小王一起点" })).toBeVisible();
  expect(await parts(li)).toEqual([`你: ${PEARL}1 ${MILLET}1`, `小王: ${RICE}1 ${PEARL}1`]);
  await looks(li, "in it");

  // the host sees them come, without doing anything
  await expect(host.locator(".toast")).toContainText("小李放进来了");
  const amy = await phone(browser, { extraHTTPHeaders: NET });
  await join(amy, link, "Amy", [EGGS]);
  await expect.poll(() => parts(host)).toEqual([`你: ${RICE}1 ${PEARL}1`, `小李: ${PEARL}1 ${MILLET}1`, `Amy: ${EGGS}1`]);
  await expect(host.locator(".dock")).toContainText("3 个人 · 5 件");
  await expect(host.locator(".dock")).toContainText("$105.30");
  await looks(host, "three in it");

  // changed, and put in again
  await li.getByRole("link", { name: "改一改" }).click();
  await li.getByRole("button", { name: `减少 ${MILLET}` }).click();
  await li.locator(".dock").getByRole("button", { name: "放进去" }).click();
  await expect(li).toHaveURL(link);
  await expect.poll(() => parts(li)).toEqual([`你: ${PEARL}1`, `小王: ${RICE}1 ${PEARL}1`, `Amy: ${EGGS}1`]);

  // its host checks everybody out, brought to one door
  await host.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await expect(host.getByText("你、小李、Amy 点的，一起结")).toBeVisible();
  await expect(host.getByRole("checkbox", { name: "送给别人" })).toHaveCount(0);
  await host.getByRole("button", { name: "送货", exact: true }).click();
  await host.getByRole("radio", { name: /列治文/ }).click();
  await host.locator('textarea[name="address"]').fill("100 Example St, Richmond");
  await typeWho(host, "王小明", "6045550188");
  // (free there from $68: together they come to more than that, and none of them alone does)
  await expect(host.locator('button[type="submit"]')).toHaveText("提交订单 · $96.50");
  await looks(host, "its checkout");
  await host.locator('button[type="submit"]').click();
  await expect(host).toHaveURL(ORDER_URL);

  // on its order, the way to who owes what
  await host.getByRole("link", { name: /3 个人一起点的/ }).click();
  await expect(host.getByRole("heading", { level: 1, name: "下单了" })).toBeVisible();
  const bill = host.locator(".party-bill > li");
  await expect(bill).toHaveCount(3);
  expect(await bill.locator("summary").evaluateAll((all) => all.map((one) => one.textContent!.replace(/\s+/g, " ").trim()))).toEqual(["王你自己的$60.50", "李小李$22.50", "AAmy$13.50"]);
  await bill.nth(1).locator("summary").click();
  await looks(host, "who owes what");
  await host.getByRole("button", { name: "收到了，小李的钱" }).click();
  await expect(host.getByRole("button", { name: "收到了，小李的钱" })).toHaveAttribute("aria-pressed", "true");
  await host.getByRole("button", { name: "复制账单，发到群里" }).click();
  await expect.poll(() => copied(host)).toContain(`小李 $22.50（${PEARL}×1）`);

  // the others hear it's been ordered, and what they owe; nothing of where it goes but the area
  await expect(li.getByRole("heading", { level: 1, name: "小王下单了" })).toBeVisible();
  await expect(li.locator(".party-owe")).toContainText("你给小王");
  await expect(li.locator(".party-owe")).toContainText("$22.50");
  await expect(li.locator("#app")).not.toContainText("Example St");
  await expect(li.locator("#app")).not.toContainText("王小明");
  await looks(li, "what they owe");
  await amy.goto("/tuan/cart");
  await expect(amy.locator(".mine-ticket")).toContainText("小王喊的");
  await expect(amy.locator(".mine-ticket")).toContainText("$13.50");
  await looks(amy, "in the cart's tab");

  // the shop: one order, and whose bag each thing goes in
  const { orders } = await sheets(request, id);
  expect(orders).toHaveLength(1);
  const shop = await phone(browser, { session: SESSION.leader, extraHTTPHeaders: NET });
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(shop.locator(".wb-order")).toContainText("3 个人一起点：小王、小李、Amy");
  await clean(shop, "the shop's list");
  await shop.locator("a.wb-order-main").click();
  await expect(shop.locator(".bags-order")).toContainText("3 个人一起点的，分开装");
  await expect(shop.locator(".bags-order")).toContainText(`小王：${RICE}、${PEARL}`);
  await expect(shop.locator(".bags-order")).toContainText(`Amy：${EGGS}`);
  await fits(shop, "its card");
  await clean(shop, "its card");
});

test("somebody puts something in while its host is checking out: it's on the page, and nothing's ordered that the host hasn't seen", async ({ browser, request }) => {
  test.slow();
  const { id, url } = await start(request);
  const host = await phone(browser, { extraHTTPHeaders: NET });
  const link = await begin(host, url, [RICE]);
  await host.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await host.getByRole("radio", { name: /大学区/ }).click();
  await typeWho(host, "王小明", "6045550189");
  await expect(host.locator('button[type="submit"]')).toHaveText("提交订单 · $38.00");
  const li = await phone(browser, { extraHTTPHeaders: NET });
  await join(li, link, "小李", [PEARL]);
  // (it comes by itself, what was typed still there)
  await expect(host.locator('button[type="submit"]')).toHaveText("提交订单 · $60.50");
  await expect(host.locator('input[name="name"]')).toHaveValue("王小明");
  // …or it hasn't yet as the button's pressed: the server has it, and what changed is said first
  await host.route("**/tuan/api/parties/**", (route) => route.abort());
  await li.getByRole("link", { name: "改一改" }).click();
  await add(li, EGGS);
  await li.locator(".dock").getByRole("button", { name: "放进去" }).click();
  await expect(li).toHaveURL(link);
  await host.locator('button[type="submit"]').click();
  await expect(host.getByText("价钱或取货有变，请再看一眼")).toBeVisible();
  await expect(host.locator('button[type="submit"]')).toHaveText("确认下单 · $74.00");
  await host.unroute("**/tuan/api/parties/**");
  await host.locator('button[type="submit"]').click();
  await expect(host).toHaveURL(ORDER_URL);
  expect((await sheets(request, id)).orders.map((order) => order.lines.map(({ name, qty }) => `${name}${qty / 1000}`))).toEqual([[`${RICE}1`, `${PEARL}1`, `${EGGS}1`]]);
});

test("what somebody picked goes in and they're back at the table, on a phone that's slow to step back", async ({ browser, request }) => {
  const { url } = await start(request);
  const host = await phone(browser, { extraHTTPHeaders: NET });
  const link = await begin(host, url, [RICE]);
  const li = await phone(browser, { extraHTTPHeaders: NET });
  // (as an iPhone does: a step back takes its time, and another asked for meanwhile is the same one)
  await li.addInitScript(() => {
    const step = history.go.bind(history);
    let under = false;
    history.go = (by?: number) => {
      if (under) return;
      under = true;
      addEventListener("popstate", () => (under = false), { once: true });
      setTimeout(() => step(by), 300);
    };
    history.back = () => history.go(-1);
  });
  await join(li, link, "小李", [MILLET]);
  await expect(li.getByRole("heading", { level: 1, name: "和小王一起点" })).toBeVisible();
});

test("too late for it, more than there is, called off: each is said, and nobody loses what they picked", async ({ browser, request }) => {
  test.slow();
  const { id, url } = await start(request);
  const host = await phone(browser, { extraHTTPHeaders: NET });
  const link = await begin(host, url, [RICE, MILLET]);
  // at most two of the millet in one order, and one's in it already
  const li = await phone(browser, { extraHTTPHeaders: NET });
  await li.goto(link);
  await li.getByRole("link", { name: "选我的" }).click();
  await add(li, MILLET);
  await li.getByRole("button", { name: `增加 ${MILLET}` }).click();
  await li.locator(".dock").getByRole("button", { name: "放进去" }).click();
  await li.getByRole("dialog", { name: "大家怎么叫你" }).getByRole("textbox").fill("小李");
  await li.getByRole("dialog", { name: "大家怎么叫你" }).getByRole("button", { name: "放进去" }).click();
  await expect(li.locator(".toast")).toContainText("一单只能有这么多");
  await expect(li.locator(".dock")).toContainText("1 件");
  // (their name's been said)
  await li.locator(".dock").getByRole("button", { name: "放进去" }).click();
  await expect(li).toHaveURL(link);

  // its host takes somebody's out
  await expect.poll(() => parts(host)).toEqual([`你: ${RICE}1 ${MILLET}1`, `小李: ${MILLET}1`]);
  await host.getByRole("button", { name: "把小李点的拿掉？" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "拿掉" }).click();
  await expect.poll(() => parts(host)).toEqual([`你: ${RICE}1 ${MILLET}1`]);

  // somebody is still picking as it's ordered
  const amy = await phone(browser, { extraHTTPHeaders: NET });
  await amy.goto(link);
  await amy.getByRole("link", { name: "选我的" }).click();
  await add(amy, EGGS);
  await host.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await host.getByRole("radio", { name: /大学区/ }).click();
  await typeWho(host, "王小明", "6045550190");
  await host.locator('button[type="submit"]').click();
  await expect(host).toHaveURL(ORDER_URL);
  await amy.locator(".dock").getByRole("button", { name: "放进去" }).click();
  await amy.getByRole("dialog", { name: "大家怎么叫你" }).getByRole("textbox").fill("Amy");
  await amy.getByRole("dialog", { name: "大家怎么叫你" }).getByRole("button", { name: "放进去" }).click();
  await expect(amy).toHaveURL(link);
  await expect(amy.locator(".toast")).toContainText("刚刚已经下单了，你选的没赶上");
  await expect(amy.getByText("这一单里没有你点的。")).toBeVisible();
  await looks(amy, "too late");
  await amy.getByRole("link", { name: "自己下一单" }).click();
  await expect(amy.locator(".dock")).toContainText("1 件");
  await expect(amy.getByRole("button", { name: `减少 ${EGGS}` })).toBeVisible();

  // another, called off: what its host picked is in their cart again, and the others are told
  const next = await begin(host, url, [PEARL]);
  await li.goto(next);
  await host.getByRole("button", { name: "不点了，结束" }).click();
  await clean(host, "calling it off");
  await host.getByRole("dialog").getByRole("button", { name: "不点了，结束" }).click();
  await expect(host.getByRole("heading", { level: 1, name: "这次一起点结束了" })).toBeVisible();
  await looks(host, "called off");
  const { items } = await offerOf(request, id);
  expect(await host.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), `tuan.cart.${id}`)).toEqual({ [items.find((one) => one.name === PEARL)!.id]: 1000 });
  await expect(li.getByRole("heading", { level: 1, name: "这次一起点结束了" })).toBeVisible();
});

test("a link that's nobody's says so; at an example shop two made-up friends are at the table; in English, on a small phone", async ({ browser, request }) => {
  const page = await phone(browser, { extraHTTPHeaders: NET, viewport: { width: 320, height: 640 }, locale: "en-CA" });
  await page.goto("/tuan/p/23456789abcdefgh");
  await expect(page.getByRole("heading", { level: 1, name: "There's no such shared order" })).toBeVisible();
  const { slug } = await start(request, {}, { demo: true });
  const store = await storeOf(request, slug);
  await page.goto(`/tuan/p/new/${store}`);
  await expect(page.getByRole("heading", { level: 1, name: "One order for all of you" })).toBeVisible();
  await looks(page, "starting one, in English");
  await page.getByLabel("What friends call you").fill("Wang");
  await page.getByRole("button", { name: "Start and invite friends" }).click();
  await expect(page).toHaveURL(PARTY_URL);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your shared order" })).toBeVisible();
  await expect(page.locator(".party-seat")).toHaveCount(4);
  await expect(page.getByText("Example shop: the other two are made up, to show how this works.")).toBeVisible();
  await looks(page, "at an example shop, in English");
  await expect(page).not.toHaveURL(ORDER_URL);
});
