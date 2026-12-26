// 把接龙搬过来 (T120, src/client/ui/PasteSheet.tsx): the list a merchant has in a group chat, pasted whole, is a shelf of
// goods with their prices, their options and their photos, to look over and put in the shop; and the same list pasted
// again next week changes only the prices that changed. What's read out of what: tests/paste.test.ts.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, offerOf, phone, pictures, putAway, shopOnly, start } from "./help.ts";

test.afterEach(putAway);
const merchant = { session: SESSION.leader };
const headers = as(SESSION.leader);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const LIST = `【周末小厨房】周六自取🥟
1️⃣ 手工猪肉白菜水饺（50个/袋）$22
2️⃣ 梅菜扣肉 $18/份
3️⃣ 红烧狮子头 4个 原价$20 特价$16
4️⃣ 巴斯克芝士蛋糕 6寸$36 8寸$48
满$60免费送货
接龙：
1. 小美 水饺x2 $44`;

test("a new shop's whole shelf from one paste: looked over, its photos picked at once, and kept as a draft", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  // nothing to go on with yet; words with no price are no goods
  await expect(button(page, "先把接龙贴进来")).toBeDisabled();
  await field(page, "paste").fill("大家好，这周的菜单晚点发");
  await expect(sheet.getByText("没认出商品", { exact: false })).toBeVisible();
  await field(page, "paste").fill(LIST);
  await expect(sheet.getByRole("status")).toHaveText("认出 4 样");
  await fits(page, "the list, pasted");
  await button(page, "看看这 4 样").click();

  // every good in a row: a name, a price, how it's sold; sizes under their one name; other people's orders are nowhere
  await expect(sheet.locator(".paste-row")).toHaveCount(4);
  await expect(field(page, "paste-name-0")).toHaveValue("手工猪肉白菜水饺");
  await expect(field(page, "paste-unit-0")).toHaveValue("bag");
  await expect(sheet.locator(".paste-row").nth(2)).toContainText("4 个 · 原价 $20");
  await expect(field(page, "paste-option-3-1")).toHaveValue("8寸");
  await expect(field(page, "paste-price-3-1")).toHaveValue("48");
  await expect(sheet).not.toContainText("小美");
  // what else it says is offered with a tick; the line that's neither is there to read
  await expect(sheet.locator(".choice")).toHaveText(["团名：周末小厨房", "送货：大温地区满 $60.00 起送 · 免运费"]);
  await sheet.getByText("没放进来的 1 行").click();
  await expect(sheet.getByText("【周末小厨房】周六自取🥟")).toBeVisible();
  await fits(page, "the goods read out of it");
  const found = await new AxeBuilder({ page }).include(".sheet").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);

  // photos: one each from the top; two change places with a tap on each
  await field(page, "paste-photos").setInputFiles(pictures(3));
  await expect(sheet.locator(".paste-pic img[src*='/img/']")).toHaveCount(3);
  const pic = (n: number) => sheet.locator(".paste-row").nth(n).locator(".paste-pic img").getAttribute("src");
  const [first, , third] = [await pic(0), await pic(1), await pic(2)];
  await button(page, "手工猪肉白菜水饺的照片").click();
  await expect(sheet.getByText("点另一样，两张照片就对调")).toBeVisible();
  await button(page, "照片换到红烧狮子头").click();
  await expect.poll(() => pic(0)).toBe(third);
  expect(await pic(2)).toBe(first);

  // one left out, one put right: a price that isn't one is said, and none goes in till it is
  await button(page, "不放梅菜扣肉").click();
  await field(page, "paste-price-0-0").fill("二十");
  await button(page, "加上这 3 样").click();
  await expect(sheet.getByRole("alert")).toHaveText("有一样的价钱不对");
  await expect(field(page, "paste-price-0-0")).toBeFocused();
  await field(page, "paste-price-0-0").fill("23.5");
  await button(page, "加上这 3 样").click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("加好了 3 样，时间地点也填了，再看一眼就能保存")).toBeVisible();
  await expect(page.locator(".mine li")).toHaveText([/手工猪肉白菜水饺\$23\.50/, /红烧狮子头\$16\.00/, /巴斯克芝士蛋糕 · 6寸\$36\.00/, /巴斯克芝士蛋糕 · 8寸\$48\.00/]);
});

// (T160) most home kitchens have their menu as a picture: the phone takes the words off it, names in one column, prices in the other
test("a menu that's a picture: how its words get here, two columns matched up, and nothing put on the wrong name", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByText("菜单是张图片？").click();
  await expect(sheet.getByText("选「提取文字」", { exact: false })).toBeVisible();
  await expect(sheet.getByText("点「全选」", { exact: false })).toBeVisible();
  await fits(page, "how a picture's words get here");
  // a price short: which one can't be told, so none is used
  await field(page, "paste").fill("红烧肉\n糖醋排骨\n清蒸鲈鱼\n$18\n$16");
  await expect(sheet.getByRole("status")).toHaveText(/^3 行名字、2 个价钱，对不上/);
  await expect(button(page, "先把接龙贴进来")).toBeDisabled();
  await fits(page, "names and prices that don't match up");
  await field(page, "paste").fill("周末菜单\n红烧肉\n糖醋排骨\n清蒸鲈鱼\n$18\n$16\n$28");
  await expect(sheet.getByRole("status")).toHaveText("认出 3 样");
  await button(page, "看看这 3 样").click();
  for (const [at, [name, price]] of [["红烧肉", "18"], ["糖醋排骨", "16"], ["清蒸鲈鱼", "28"]].entries()) {
    await expect(field(page, `paste-name-${at}`)).toHaveValue(name);
    await expect(field(page, `paste-price-${at}-0`)).toHaveValue(price);
  }
});

test("a list with its name in brackets names the group buy; when it closes and where it's had go with it, and no line is left over", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 390, height: 844 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  await field(page, "paste").fill("【周末家常菜】周六自提🥟\n1. 手工水饺 50个/袋 $22\n2. 糯米鸡 2个/份 $12\n周五晚8点截单，周六下午2-5点本拿比Metrotown自提");
  await button(page, "看看这 2 样").click();
  await expect(sheet.locator(".choice")).toHaveText(["团名：周末家常菜", /周五 20:00 截单/, /本拿比Metrotown.*周六下午2-5点/]);
  await expect(sheet.locator(".paste-left")).toHaveCount(0);
  await button(page, "加上这 2 样").click();
  await expect(page.locator(".toast")).toHaveText("加好了 2 样，时间地点也填了，再看一眼就能保存");
  // what was said of one step goes with it; the last one says what there is, and nothing of what there isn't
  const next = page.locator(".dock").getByRole("button", { name: "下一步" });
  await next.click();
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 1500 });
  await next.click();
  await expect(page.locator(".row-btn").first()).toContainText("周末家常菜");
  await expect(page.locator(".row-btn").nth(1).locator(".hint")).toHaveText("自提点 1 个");
  await fits(page, "a pasted group buy, looked over");
});

test("the sheet closed by a slip is as it was when it's opened again", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await field(page, "paste").fill(LIST);
  await button(page, "看看这 4 样").click();
  await field(page, "paste-price-1-0").fill("19");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await expect(page.getByRole("dialog").locator('[name="paste-price-1-0"]')).toHaveValue("19");
  // …and the text it came from is there to change
  await button(page, "改文字").click();
  await expect(field(page, "paste")).toHaveValue(LIST);
});

test("the same list next week: what's there already changes its price and nothing else, and the rest is as new", async ({ browser, request }) => {
  const until = Date.now() + 86_400_000;
  const { id } = await start(request, { items: [
    { name: "手工水饺", detail: "皮薄馅大", price: 2200, compareAt: 2600, stock: 30_000 },
    { name: "梅菜扣肉", price: 1800, sale: { price: 1600, from: Date.now(), until } },
    { name: "巴斯克", variant: "6寸", price: 3600 },
  ] });
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/t/${id}/edit`);
  await button(page, "贴一段接龙，一次加好几样").click();
  await field(page, "paste").fill("手工水饺 $24\n梅菜扣肉 $18\n巴斯克 6寸$38 8寸$50\n鸡汤 $14");
  await button(page, "看看这 4 样").click();
  const row = (n: number) => page.locator(".paste-row").nth(n);
  await expect(row(0)).toContainText("店里已经有了，价钱从 $22.00 改成 $24.00");
  // (the same price: nothing to do, unless it's asked for)
  await expect(row(1)).toHaveAttribute("data-off", "");
  await expect(row(1)).toContainText("店里已经有了");
  await button(page, "加上这 3 样").click();
  await expect(page.getByText("加了 2 样，改了 1 样的价钱，记得保存")).toBeVisible();
  await button(page, "保存").click();
  await expect.poll(async () => {
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as { items: { name: string; variant: string; price: number; compareAt: number | null; detail: string; stock: number | null; sale: unknown }[] };
    return doc.items.map((one) => [one.name, one.variant, one.price, one.compareAt, one.detail, one.stock, !!one.sale]);
  }).toEqual([
    ["手工水饺", "", 2400, 2600, "皮薄馅大", 30_000, false],
    ["梅菜扣肉", "", 1800, null, "", null, true],
    ["巴斯克", "6寸", 3800, null, "", null, false],
    // (another size stands by the one that was there)
    ["巴斯克", "8寸", 5000, null, "", null, false],
    ["鸡汤", "", 1400, null, "", null, false],
  ]);
});

test("a whole group buy from one list: its name, its goods, until when, where, and what bringing it costs, open in three taps", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  // (a day some way off, whatever today is; written as people write it)
  const day = new Date(Date.now() - 7 * 3_600_000 + 5 * 86_400_000);
  const [month, date] = [day.getUTCMonth() + 1, day.getUTCDate()];
  await field(page, "paste").fill(`【${name}】周末海鲜团
波士顿龙虾 $16.99/磅
斑点虾 限量20份 $35
${month}月${date}日晚8点截单
取货地点：列治文 Aberdeen 门口，周六下午2点到5点
运费$5，满$100免运，列治文/本拿比`);
  await button(page, "看看这 2 样").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator(".choice")).toHaveCount(4);
  // (the shop's own name needn't be said again in the title)
  await expect(sheet.locator(".choice").nth(0)).toHaveText("团名：周末海鲜团");
  await expect(sheet.locator(".choice").nth(1)).toContainText(`${month}月${date}日`);
  await expect(sheet.locator(".choice").nth(2)).toContainText("列治文 Aberdeen 门口周六下午2点到5点");
  await button(page, "加上这 2 样").click();
  await expect(field(page, "title")).toHaveValue("周末海鲜团");
  await button(page, "下一步").click();
  await expect(field(page, "closes")).toHaveValue(new RegExp(`-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}T20:00$`));
  await expect(field(page, "point-name")).toHaveValue("列治文 Aberdeen 门口");
  await expect(page.getByText("运费 $5.00 · 满 $100.00 免运费")).toBeVisible();
  await button(page, "下一步").click();
  await button(page, "开始接单").click();
  await expect(page).toHaveURL(/\/my\/t\//);
  const id = /\/my\/t\/([^/?]+)/.exec(page.url())![1];
  const { offer, items, points, rules } = await offerOf(request, id);
  expect([offer.title, items.map((one) => one.name), points.map((one) => [one.name, one.hours]), rules.map((one) => [one.label, one.fee, one.freeFrom])]).toEqual(["周末海鲜团", ["波士顿龙虾", "斑点虾"], [["列治文 Aberdeen 门口", "周六下午2点到5点"]], [["列治文、本拿比", 500, 10_000]]]);
});

test("a kitchen's street and number isn't put where everyone reads it", async ({ browser, request }) => {
  const { slug } = await start(request, {}, { kind: "kitchen" });
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await field(page, "paste").fill("水饺 $22\n取货：8181 Example Rd, Richmond 周六 14:00-17:00");
  await button(page, "看看这 1 样").click();
  await expect(page.locator(".paste-also .choice")).toContainText("门牌只告诉确认过的客人");
  await button(page, "加上这 1 样").click();
  await field(page, "title").fill("周末饺子");
  await button(page, "下一步").click();
  await expect(field(page, "point-name")).toHaveValue("列治文");
  await expect(field(page, "point-address")).toHaveValue("");
  await expect(field(page, "door")).toHaveValue("8181 Example Rd, Richmond");
});

test("先试试: on the 开店 page a pasted list is a shop to look at, before any sign-up; and it's there once there is one", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto("/tuan/sell");
  await field(page, "try").fill("今天休息");
  await expect(page.getByText("每样后面写上价钱，就认得出来")).toBeVisible();
  await field(page, "try").fill(LIST);
  const made = page.locator(".try-shop");
  await expect(made).toHaveAttribute("aria-label", "周末小厨房的样子，4 样商品");
  await expect(made.locator(".try-good")).toHaveCount(4);
  await expect(made.locator(".try-good").nth(2)).toContainText("红烧狮子头$16 / 份 · 4 个$20");
  await expect(made.locator(".try-good").nth(3)).toContainText("$36 起");
  await fits(page, "the shop it would make");
  // (T163: kinds at one price are at that price, and not from it)
  await field(page, "try").fill("凉皮 $9（微辣/特辣）\n奶茶：原味 $5，芋泥 $6");
  await expect(made.locator(".try-price")).toHaveText(["$9 / 份", "$5 起"]);
  await field(page, "try").fill(LIST);
  await expect(made.locator(".try-good")).toHaveCount(4);
  await page.locator(".try-made .btn-primary").click();
  await expect(page).toHaveURL(/\/my\/apply/);
  // …the shop is open: its first group buy starts with the list, once by itself
  await page.goto(`/tuan/my/new/${slug}`);
  await expect(page.getByRole("dialog").locator(".paste-row")).toHaveCount(4);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByRole("button", { name: /群里有现成的接龙/ })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await expect(page.locator(".paste-row")).toHaveCount(4);
  // added, it isn't kept any more
  await button(page, "加上这 4 样").click();
  expect(await page.evaluate(() => localStorage.getItem("tuan.list"))).toBeNull();
});

test("a tap before the sheet's script is here says it's on its way, and opens it when it has come", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  const way = page.getByRole("button", { name: /群里有现成的接龙/ });
  await expect(way).toBeVisible();
  // (whatever's asked for from now on takes its time)
  let go = () => {};
  const held = new Promise<void>((done) => void (go = done));
  await page.route("**/tuan/assets/*.js", async (route) => {
    await held;
    await route.continue();
  });
  await way.click();
  await expect(way).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  go();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(way).not.toHaveAttribute("aria-busy");
});
