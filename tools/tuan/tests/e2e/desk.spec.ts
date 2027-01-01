// 商家后台 · 订单 (T81, src/client/ui/MyOrders.tsx): every group buy's orders on one list, each with the
// one thing it needs next as its one button; and an example shop's, which can be tried and sends nothing.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, order, phone, putAway, sheets, start, storeOf, word } from "./help.ts";

test.afterEach(putAway);

const who = (name: string, tail: string) => ({ name, phone: `604 555 ${tail}` });
const card = (page: Page, name: string) => page.locator(".wb-order", { hasText: name });
const group = (page: Page, title: string) => page.locator(".wb-group").filter({ has: page.locator(".wb-part-title", { hasText: title }) });
const toConfirm = (page: Page) => group(page, "待确认");
const view = (page: Page, text: string) => page.locator(".wb-view", { hasText: text });
const at = async (page: Page, slug: string, show = "") => {
  await page.goto(`/tuan/my/orders?shop=${slug}${show && `&show=${show}`}`);
  await expect(page.locator(".wb-title h1")).toHaveText("订单");
};

test("one button a card: confirmed, paid for, handed over; a payment is taken back from its toast, and the last one done says all caught up", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const placed = await order(request, id, who("小枫", "0131"), [["黄小米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await at(page, slug);
  await expect(group(page, "待确认").locator(".wb-order")).toHaveCount(1);
  await expect(card(page, "小枫")).toContainText("$8.80");
  await card(page, "小枫").getByRole("button", { name: "确认：小枫" }).click();
  await expect(page.locator(".toast")).toContainText("小枫的单确认了");
  // (it folds away from 待确认, and comes to its new place)
  await expect(group(page, "待确认")).toHaveCount(0);
  await expect(group(page, "待收款").locator(".wb-order")).toHaveCount(1);
  const now = async () => (await sheets(request, id)).orders.find((one) => one.code === placed.order.code)!;
  expect((await now()).status).toBe("confirmed");

  await card(page, "小枫").getByRole("button", { name: "收到 $8.80：小枫" }).click();
  await expect(page.locator(".toast")).toContainText("收到小枫的 $8.80");
  await expect.poll(async () => (await now()).paidAt).not.toBeNull();
  await page.locator(".toast").getByRole("button", { name: "撤回" }).click();
  await expect.poll(async () => (await now()).paidAt).toBeNull();
  await expect(group(page, "待收款").locator(".wb-order")).toHaveCount(1);

  // paid as they pick it up: both at once, from what's to be handed over
  await view(page, "待交货").click();
  await expect(page).toHaveURL(/show=hand/);
  await card(page, "小枫").getByRole("button", { name: "收 $8.80 并交货：小枫" }).click();
  await expect.poll(async () => { const one = await now(); return one.paidAt !== null && one.pickedAt !== null; }).toBe(true);
  await view(page, "要处理").click();
  await expect(page.locator(".wb-done h2")).toHaveText("都处理好了");
  await view(page, "全部").click();
  await expect(card(page, "小枫").locator(".chip-good")).toHaveText(["已收款", "已交货"]);
});

test("all of them confirmed at once, asked first; found by a name, a number's last four or what's in it; from every group buy", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const store = await storeOf(request, slug);
  await order(request, id, who("小林", "0141"), [["黄小米", 1000]]);
  await order(request, id, who("小周", "0142"), [["东北珍珠米", 1000]]);
  await order(request, store, who("小吴", "0143"), [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await at(page, slug, "confirm");
  await expect(page.locator(".wb-order")).toHaveCount(3);
  await page.getByRole("button", { name: "全部确认" }).click();
  await page.getByRole("button", { name: "确认全部 3 单？" }).click();
  await expect(page.locator(".toast")).toContainText("确认了 3 单");
  await expect(page.locator(".wb-order")).toHaveCount(0);
  for (const one of [id, store]) expect((await sheets(request, one)).orders.every((each) => each.status === "confirmed")).toBe(true);

  const find = page.getByRole("searchbox");
  await find.fill("小周");
  await expect(page.locator(".wb-order")).toHaveCount(1);
  await find.fill("0143");
  await expect(card(page, "小吴")).toContainText("五常大米");
  await expect(page.locator(".wb-order")).toHaveCount(1);
  await find.fill("黄小米");
  await expect(card(page, "小林")).toBeVisible();
  await find.fill("没有这个人");
  await expect(page.getByText("没找到。")).toBeVisible();
});

test("a card opens its order in its group buy, and going back finds the list where it was", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  for (let n = 0; n < 9; n++) await order(request, id, who(`客人${"甲乙丙丁戊己庚辛壬"[n]}`, `015${n}`), [["黄小米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await at(page, slug);
  await expect(page.locator(".wb-order")).toHaveCount(9);
  const last = page.locator(".wb-order").nth(7);
  await last.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(200);
  const name = await last.locator(".wb-order-who").textContent();
  await last.locator(".wb-order-main").click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}\\?order=`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name!);
  await page.locator(".bar-back").click();
  await expect(page).toHaveURL(/\/tuan\/my\/orders/);
  await expect(page.locator(".wb-order")).toHaveCount(9);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before - 40);
});

/** An example shop with a group buy and two orders on it. */
async function example(request: APIRequestContext): Promise<{ slug: string; id: string }> {
  const slug = `demo-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo: true, name: "示例小厨（测试）", contact: "微信 demo-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const opened = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  const { id } = (await opened.json()) as { id: string };
  await order(request, id, who("小林", "0171"), [["黄小米", 1000]]);
  await order(request, id, who("小周", "0172"), [["五常大米", 1000]]);
  return { slug, id };
}

test("a move still on its way as the page is left, on a slow line: come back to, the list has it once it has arrived", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await order(request, id, who("小枫", "0131"), [["黄小米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await at(page, slug);
  // (the answer to it comes once the test says so)
  let arrive = () => {};
  const wait = new Promise<void>((done) => (arrive = done));
  await page.route(/\/tuan\/api\/my\/orders\/[A-Z0-9]+$/, async (route) => (await wait, route.continue()));
  await card(page, "小枫").getByRole("button", { name: "确认：小枫" }).click();
  const place = (where: string) => page.locator(`.tabbar a[href^="/tuan/my/${where}"]`);
  await place("goods").click();
  await expect(page.locator(".wb-title h1")).toHaveText("商品");
  // (read again meanwhile: it isn't confirmed yet)
  await Promise.all([page.waitForResponse((res) => new URL(res.url()).pathname === `/tuan/api/my/shops/${slug}/orders`), place("orders").click()]);
  await expect(toConfirm(page).locator(".wb-order")).toHaveCount(1);
  arrive();
  // (long before the minute after which the page would look by itself)
  await expect(group(page, "待收款").locator(".wb-order")).toHaveCount(1, { timeout: 10_000 });
  await expect(toConfirm(page)).toHaveCount(0);
});

test("a link to a shop this phone hasn't heard of yet, one just opened: it's waited for, and no other shop's orders stand in its place", async ({ browser, request }) => {
  const { slug: first } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${first}`);
  await expect(page.locator(".wb-name")).toBeVisible();
  // (what the back office said is kept on this phone: the next shop isn't in it)
  const { id, slug } = await start(request);
  await order(request, id, who("小枫", "0139"), [["黄小米", 1000]]);
  let letGo = () => {};
  const held = new Promise<void>((done) => (letGo = done));
  await page.route(/\/tuan\/api\/my$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(page.locator(".wb-title h1")).toHaveText("订单");
  await page.waitForTimeout(600);
  await expect(page.getByRole("button", { name: "记一单" })).toHaveCount(0);
  letGo();
  await page.getByRole("button", { name: "记一单" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "有接龙？整段贴进来" })).toBeVisible();
  await expect(card(page, "小枫")).toHaveCount(1);
  // a shop that isn't this account's: what it does have, once that's known
  await page.unroute(/\/tuan\/api\/my$/);
  await page.goto("/tuan/my/orders?shop=nobodys-shop");
  await expect(page.locator(".wb-name")).toBeVisible();
});

test("a long list is drawn a part at a time: all of it counted, more as its end comes near, as long as it was when gone back to; and the customers", async ({ browser, request }) => {
  test.slow();
  const { id, slug } = await start(request);
  const names = Array.from({ length: 46 }, (_, n) => `客人${String(n + 1).padStart(2, "0")}`);
  for (const [n, name] of names.entries()) await order(request, id, who(name, String(3000 + n)), [["黄小米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await at(page, slug, "all");
  const cards = page.locator(".wb-order");
  await expect(cards).toHaveCount(40);
  await expect(page.locator(".wb-part-n")).toHaveText("46");
  // (the newest are at the top: the first who ordered is past what's drawn, and found all the same)
  await page.getByRole("searchbox").fill("客人01");
  await expect(cards).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await expect(cards).toHaveCount(40);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(cards).toHaveCount(46);
  await card(page, "客人01").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const top = async () => Math.round((await card(page, "客人01").boundingBox())!.y);
  const was = await top();
  await card(page, "客人01").locator(".wb-order-main").click();
  await expect(page).toHaveURL(/\/tuan\/my\/t\//);
  await page.goBack();
  await expect(cards).toHaveCount(46);
  await expect.poll(async () => Math.abs((await top()) - was)).toBeLessThan(3);

  await page.goto(`/tuan/my/s/${slug}/customers`);
  await expect(page.locator(".customer")).toHaveCount(40);
  // (all of them, not only the ones drawn)
  await page.getByRole("button", { name: "全选" }).click();
  await expect(page.locator(".cust-picked")).toContainText("46");
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator(".customer")).toHaveCount(46);
});

test("an example shop's orders can be tried by anyone: nothing of it is sent", async ({ browser, request }) => {
  const { slug: rice } = await start(request);
  const { slug, id } = await example(request);
  const page = await phone(browser);
  const sent: string[] = [];
  page.on("request", (one) => void (one.method() === "POST" && one.url().includes("/tuan/api/my/") && sent.push(one.url())));
  await page.goto(`/tuan/my/orders?look=${slug}`);
  await expect(page.locator(".look-bar")).toBeVisible();
  await expect(toConfirm(page).locator(".wb-order")).toHaveCount(2);
  await toConfirm(page).locator("button.wb-order-act").first().click();
  await expect(page.locator(".toast")).toContainText("的单确认了");
  await expect(toConfirm(page).locator(".wb-order")).toHaveCount(1);
  expect(sent).toEqual([]);
  expect((await sheets(request, id)).orders.map((one) => one.status)).toEqual(["new", "new"]);
  // …and only that shop's
  expect((await request.get(`/tuan/api/my/shops/${rice}/orders`, { headers: as(`tuan-look--${slug}`) })).status()).toBe(403);
  // 今天 starts with what waits; a shop of one's own comes after it
  await page.goto("/tuan/my");
  await expect(page.locator(".wb-todo")).toBeVisible();
  expect(await page.locator(".wb-todo").evaluate((tiles) => tiles.compareDocumentPosition(document.querySelector('a[href$="/my/apply"].btn')!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
});

test("in English, a visitor reads an example shop's words translated, and its own people what they wrote", async ({ browser, request }) => {
  const { slug } = await example(request);
  for (const [text, said] of [["示例小厨（测试）", "Example Kitchen"], ["黄小米 2lb", "Golden millet 2 lb"]]) expect((await request.post(`/tuan/api/my/shops/${slug}/words`, { headers: as(SESSION.leader), data: { text, said } })).ok()).toBe(true);
  const visitor = await phone(browser, { locale: "en-CA" });
  await visitor.goto(`/tuan/my/orders?look=${slug}`);
  await expect(visitor.locator(".wb-name")).toHaveText("Example Kitchen");
  await expect(card(visitor, "小**").filter({ hasText: "Golden millet 2 lb" })).toHaveCount(1);
  const leader = await phone(browser, { locale: "en-CA", session: SESSION.leader });
  await leader.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(leader.locator(".wb-name")).toHaveText("示例小厨（测试）");
  await expect(card(leader, "小林")).toContainText("黄小米 2lb");
});

test("on a computer the places stand down the side and a place's parts beside each other; a window made narrow is a phone's again", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  for (const n of [1, 2]) await order(request, id, who(`小林${n}`, `015${n}`), [["黄小米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 1280, height: 800 }, hasTouch: false });
  const box = async (what: string, nth = 0) => (await page.locator(what).nth(nth).boundingBox())!;
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".wb-cols > .wb-col")).toHaveCount(2);
  const [rail, first, second] = [await box(".tabbar"), await box(".wb-col"), await box(".wb-col", 1)];
  expect(rail.x + rail.width).toBeLessThan(first.x);
  expect(first.x + first.width).toBeLessThan(second.x);
  // (it stays in sight however far down)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator(".tabbar")).toBeInViewport({ ratio: 1 });
  // the orders two in a row; every place in reach, and whole
  await page.getByRole("link", { name: /^订单/ }).first().click();
  await expect(page.locator(".wb-group", { hasText: "待确认" }).locator(".wb-order")).toHaveCount(2);
  const [left, right] = [await box(".wb-order"), await box(".wb-order", 1)];
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(left.x + left.width).toBeLessThan(right.x);
  for (const path of ["", "/orders", "/goods", "/shop"]) {
    await page.goto(`/tuan/my${path}?shop=${slug}`);
    await expect(page.locator(".tabbar-tab[aria-current]")).toBeVisible();
    await fits(page, `wide my${path}`);
  }
  await page.goto(`/tuan/my?shop=${slug}`);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator(".wb-cols")).toHaveCount(0);
  const bar = await box(".tabbar");
  expect(Math.round(bar.y + bar.height)).toBe(800);
});

test("a window made narrow just as a page is being drawn is a phone's too", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader, hasTouch: false });
  // (wide till someone listens for its width, narrow from then on, with nothing more said of it)
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const list = real(query);
      if (!query.startsWith("(min-width")) return list;
      let heard = false;
      return {
        get matches() {
          return heard ? list.matches : true;
        },
        addEventListener: () => void (heard = true),
        removeEventListener: () => undefined,
      } as unknown as MediaQueryList;
    };
  });
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".tabbar-tab[aria-current]")).toBeVisible();
  await expect(page.locator(".wb-cols")).toHaveCount(0);
});

test("on a computer the places stay at the side of every other page of it too, its parts beside each other; made narrow, what's typed stays", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  for (const n of [1, 2]) await order(request, id, who(`小林${n}`, `016${n}`), [["黄小米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 1280, height: 800 }, hasTouch: false });
  const rail = page.locator(".my-rail");
  const here = rail.locator(".tabbar-tab[aria-current]");
  // each page under the place it's part of, its heading beside the places, nothing past the edges
  for (const [path, place] of [["/pay", "店铺"], ["/report", "店铺"], ["/customers", "店铺"], ["/words", "店铺"], ["/booking", "店铺"], ["/codes", "店铺"], ["/custom", "店铺"], ["", "店铺"], ["/customs", "订单"]]) {
    await page.goto(`/tuan/my/s/${slug}${path}`);
    await expect(here).toContainText(place);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".loading, .skeleton")).toHaveCount(0);
    const [side, title] = [(await rail.boundingBox())!, (await page.locator("h1").boundingBox())!];
    expect(side.x + side.width, path).toBeLessThan(title.x);
    await fits(page, `wide my/s${path}`);
  }
  // from one of the places to a page of it, the places haven't moved
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  const was = (await page.locator(".tabbar").boundingBox())!;
  await page.goto(`/tuan/my/t/${id}`);
  await expect(here).toContainText("订单");
  await expect(page.locator(".order")).toHaveCount(2);
  const now = (await rail.locator(".tabbar").boundingBox())!;
  expect([Math.round(now.x), Math.round(now.y)]).toEqual([Math.round(was.x), Math.round(was.y)]);
  const [left, right] = [(await page.locator(".order").nth(0).boundingBox())!, (await page.locator(".order").nth(1).boundingBox())!];
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(left.x + left.width).toBeLessThan(right.x);
  await fits(page, "wide, a group buy's orders");
  // changing one: the goods, and beside them the rest; the save at the foot, as wide as the page
  await page.goto(`/tuan/my/t/${id}/edit`);
  await expect(here).toContainText("商品");
  const [goods, rows] = [(await page.locator(".row-btn").first().boundingBox())!, (await page.locator(".folds").first().boundingBox())!];
  expect(goods.x + goods.width).toBeLessThan(rows.x);
  await page.locator('[name="title"]').fill("改到周六到货");
  await expect(page.locator(".dock")).toBeInViewport({ ratio: 1 });
  await fits(page, "wide, a group buy being changed");
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(rail).toHaveCount(0);
  await expect(page.locator('[name="title"]')).toHaveValue("改到周六到货");
  // (along the bottom edge again, once it has come up)
  await expect.poll(async () => { const dock = (await page.locator(".dock").boundingBox())!; return Math.round(dock.y + dock.height); }).toBe(800);
  await fits(page, "a phone's again");
});

test("装修店铺 on a computer has the shop's own page beside it, wearing what's picked and typed before it's saved: it goes where that shows, and is only looked at", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 1280, height: 800 }, hasTouch: false });
  const sent: string[] = [];
  page.on("request", (one) => void (one.method() !== "GET" && sent.push(one.url())));
  await page.goto(`/tuan/my/s/${slug}`);
  const mirror = page.frameLocator(".mirror iframe");
  const name = mirror.locator(".shop-head h1");
  const was = await page.locator('[name="shopname"]').inputValue();
  await expect(name).toHaveText(was);
  await expect(page.locator(".preview")).toBeHidden();
  await fits(page, "wide, a shop's settings");
  // a look and a color: all over it
  await page.getByText("美食大图", { exact: true }).click();
  await page.locator('[name="color"][value="jade"]').check({ force: true });
  await expect(mirror.locator(".shop-page.theme-bold")).toHaveCount(1);
  // its words: at the top; its hours: down where they are, though they come after its goods
  await page.locator("#lookWords > summary").click();
  await page.locator('[name="shopname"]').fill("小林的店");
  await page.locator('[name="tagline"]').fill("今天的米还热着");
  await expect(name).toHaveText("小林的店");
  await expect(mirror.locator(".shop-tagline")).toHaveText("今天的米还热着");
  const hours = mirror.locator('[data-part="hours"]');
  await expect(hours).toHaveCount(0);
  await page.locator('[name="hours"]').scrollIntoViewIfNeeded();
  const still = await page.evaluate(() => scrollY);
  await page.locator('[name="hours"]').fill("周二到周日 10am–6pm");
  await expect(hours).toContainText("周二到周日 10am–6pm");
  await expect(hours).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(still);
  await page.locator('[name="phone"]').fill("604 555 0177");
  await expect(name).toBeInViewport();
  // nothing in it can be tapped, and none of this has gone anywhere
  const keep = (await mirror.locator(".shop-title button").last().boundingBox())!;
  await page.mouse.click(keep.x + keep.width / 2, keep.y + keep.height / 2);
  await expect(mirror.locator("body")).toHaveJSProperty("inert", true);
  await expect(mirror.locator(".shop-title button").last()).toHaveAttribute("aria-pressed", "false");
  expect(sent).toEqual([]);
  // no room for it: its settings alone, what's typed still in them
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator(".mirror")).toHaveCount(0);
  await expect(page.locator('[name="tagline"]')).toHaveValue("今天的米还热着");
  await fits(page, "a shop's settings with no room for its page");
  await page.locator("#shopFront > summary").click();
  await expect(page.locator(".preview")).toBeVisible();
});

for (const lang of ["zh-CN", "en-CA"]) {
  test(`what's behind 店铺 fits a small phone (${lang})`, async ({ browser, request }) => {
    const { id, slug } = await start(request);
    await order(request, id, who("Bartholomew Featherstonehaugh", "0163"), [["五常大米", 2000], ["土鸡蛋", 1000]]);
    const page = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 640 }, locale: lang });
    for (const path of ["/pay", "/report", "/customers", "/words", "/booking", "/custom", ""]) {
      await page.goto(`/tuan/my/s/${slug}${path}`);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator(".loading, .skeleton")).toHaveCount(0);
      await fits(page, `${lang} my/s${path}`);
    }
    await page.goto(`/tuan/my/t/${id}`);
    await expect(page.locator(".order").first()).toBeVisible();
    await fits(page, `${lang} my/t`);
  });
  test(`every place of the back office fits a small phone (${lang})`, async ({ browser, request }) => {
    const { id, slug } = await start(request);
    await order(request, id, who("Bartholomew Featherstonehaugh", "0161"), [["五常大米", 2000], ["土鸡蛋", 1000]]);
    await order(request, id, who("小林", "0162"), [["手切羊肉片", 1500]]);
    const page = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 640 }, locale: lang });
    for (const path of ["", "/orders", "/orders?show=hand", "/orders?show=all", "/goods", "/shop"]) {
      await page.goto(`/tuan/my${path}${path.includes("?") ? "&" : "?"}shop=${slug}`);
      await expect(page.locator(".tabbar-tab[aria-current]")).toBeVisible();
      await expect(page.locator(".wb-title h1")).toBeVisible();
      await fits(page, `${lang} my${path}`);
    }
  });
}
