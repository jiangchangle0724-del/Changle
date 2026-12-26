// A merchant starts a group buy and changes one, on a phone, against the real Worker with a
// stand-in for the rooms server (tests/rooms): from nothing; from the last one; one that has
// orders; what the page says when something is wrong; a form half written and come back to; and
// a small phone.
import { expect, test, type Page } from "@playwright/test";
import { toField, vancouverClock } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { TAIL_HEADER, type Made, type MyOfferDoc } from "../../src/api.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc, sampleBook } from "../sample.ts";
import { as, catchCopies, copied, DAY, fits, offerOf, order, ORDER_URL, phone, putAway, sheets, shopOnly, start, storeOf, unfold, WECHAT, whole, taught } from "./help.ts";

const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const done = (page: Page) => page.locator(".sheet").getByRole("button", { name: "确定" });
const row = (page: Page, text: string) => page.locator(".row-btn", { hasText: text });
const ID = /\/tuan\/my\/t\/([a-z0-9]{8})$/;
/** 开团三步: a new group buy is written a step at a time: on to the next, or to one by its name. */
const nextStep = (page: Page) => page.locator(".dock").getByRole("button", { name: "下一步" }).click();
const toStep = (page: Page, name: "商品" | "时间和取货" | "发布") => page.getByRole("list", { name: "开团三步" }).getByRole("button", { name }).click();
/** Put a new one up from its last step; its page opens on sending it to the group chats, which is closed here. */
async function putUp(page: Page) {
  await toStep(page, "发布");
  await page.locator(".dock").getByRole("button", { name: "照常发布" }).click();
  await expect(page).toHaveURL(ID);
  await expect(page.getByRole("dialog")).toContainText("开团了！发到群里吧");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.afterEach(putAway);

test("保存，再加一个 and inline pickup shorten the first group buy with two photos", async ({ browser, request }, info) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  // Count the same presses as the flow audit, including focus and opening the photo picker.
  await page.addInitScript(() => {
    addEventListener("pointerdown", () => sessionStorage.taps = String(Number(sessionStorage.taps || 0) + 1), true);
  });
  await page.goto(`/tuan/my?shop=${slug}`);
  await page.locator(".page-desk", { hasText: name }).getByRole("link", { name: "周末卖一批" }).click();
  await field(page, "title").click();
  await field(page, "title").fill("周末饺子团");
  await page.getByRole("button", { name: "加商品", exact: true }).click();
  const another = page.getByRole("button", { name: "保存，再加一个" });
  for (const [good, price, photo] of [["韭菜饺子", "8", "dumplings-chive"], ["葱油饼", "4", "scallion-pancake"]]) {
    await expect(field(page, "item-name")).toBeFocused();
    await expect(field(page, "item-name")).toHaveValue("");
    await expect(field(page, "item-price")).toHaveValue("");
    await expect(page.locator(".sheet img.photo-preview")).toHaveCount(0);
    await field(page, "item-name").fill(good);
    await field(page, "item-price").click();
    await field(page, "item-price").fill(price);
    const chooser = page.waitForEvent("filechooser");
    await field(page, "item-photo").locator("..").click();
    await (await chooser).setFiles(`demo/photos/${photo}.jpg`);
    await expect(page.locator(".sheet img.photo-preview")).toHaveAttribute("src", /^\/tuan\/img\//, { timeout: 30_000 });
    if (good === "韭菜饺子") {
      await another.click();
      await expect(page.locator(".toast")).toHaveText("加好了：韭菜饺子");
      await expect(field(page, "item-name")).toBeFocused();
      await fits(page, "the next good");
      await info.attach("item-next", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
    } else await done(page).click();
    await expect(row(page, good).locator("img.row-photo")).toBeVisible();
  }
  await nextStep(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await field(page, "point-name").click();
  await field(page, "point-name").fill("温哥华西区");
  await field(page, "point-address").click();
  await field(page, "point-address").fill("社区中心门口");
  await fits(page, "first pickup point inline");
  await nextStep(page);
  await expect(page.locator(".row-btn").first()).toContainText("商品 2 样");
  await expect(page.locator(".row-btn").nth(1)).toContainText("自提点 1 个");
  await page.locator(".dock").getByRole("button", { name: "照常发布" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "复制链接" }).click();
  await expect.poll(() => copied(page)).toBe(page.url().replace("/my/t/", "/t/"));
  expect(await page.evaluate(() => Number(sessionStorage.taps))).toBe(15);
  const made = await offerOf(request, ID.exec(page.url())![1]);
  expect(made.items.map((item) => [item.name, item.price])).toEqual([["韭菜饺子", 800], ["葱油饼", 400]]);
  expect(made.points).toMatchObject([{ name: "温哥华西区", address: "社区中心门口" }]);
});

// (T138)
test("a soap maker's first good starts by the piece, the price typed holds from one way to another, and a place says its area", async ({ browser, request }) => {
  const slug = `soap-${Math.random().toString(36).slice(2, 8)}`;
  expect((await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "小王手工皂", kind: "handmade", members: ["leader@example.com"] } })).ok()).toBe(true);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${slug}`);
  await page.getByRole("button", { name: /每天都卖/ }).click();
  await page.getByRole("button", { name: "加商品", exact: true }).click();
  const sheet = page.locator(".sheet");
  const way = (name: string) => sheet.getByRole("button", { name, exact: true });
  await expect(way("个")).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.getByText("每个多少钱？")).toBeVisible();
  await field(page, "item-name").fill("燕麦羊奶皂");
  await field(page, "item-price").fill("9");
  await way("其他").click();
  await expect(field(page, "item-unit")).toHaveValue("box");
  await expect(field(page, "item-price")).toHaveValue("9");
  await field(page, "item-unit").selectOption("bag");
  await expect(field(page, "item-price")).toHaveValue("9");
  // (by weight it's another price)
  await way("重量").click();
  await expect(field(page, "item-price")).toHaveValue("");
  await way("个").click();
  await field(page, "item-price").fill("9");
  await fits(page, "a soap maker's first good");
  await done(page).click();
  await expect(row(page, "燕麦羊奶皂")).toContainText("$9.00 / 个");
  // where it's picked up says which area, until one is picked by hand
  await field(page, "point-name").fill("本拿比 Metrotown");
  await expect(field(page, "point-area")).toHaveValue("burnaby");
  await field(page, "point-name").fill("Metrotown 或列治文");
  await field(page, "point-area").selectOption("richmond");
  await field(page, "point-name").fill("本拿比 Metrotown 或列治文");
  await expect(field(page, "point-area")).toHaveValue("richmond");
});

test("a group buy nobody named is called by its goods and the day it closes, and so is the next one started from it", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await expect(field(page, "title")).toHaveAttribute("placeholder", "比如：本周大米团 · 周五到货");
  for (const name of ["红烧狮子头", "梅菜扣肉"]) {
    await page.getByRole("button", { name: "加商品", exact: true }).click();
    await field(page, "item-name").fill(name);
    await field(page, "item-price").fill("16");
    await done(page).click();
  }
  // (it closes a week from now)
  const [, month, day] = vancouverClock(Date.now() + 7 * DAY).slice(0, 10).split("-").map(Number);
  const called = `红烧狮子头等 2 样 · ${month}月${day}日截单`;
  await expect(field(page, "title")).toHaveAttribute("placeholder", called);
  await nextStep(page);
  await field(page, "point-name").fill("列治文 Brighouse");
  await nextStep(page);
  await expect(page.locator(".row-btn").first()).toContainText(called);
  await putUp(page);
  await expect(page.locator("h1").first()).toHaveText(called);
  // …and one started from it, a week on
  const id = ID.exec(page.url())![1];
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await expect(row(page, "红烧狮子头")).toBeVisible();
  await expect(field(page, "title")).toHaveValue("");
  await expect(field(page, "title")).toHaveAttribute("placeholder", /^红烧狮子头等 2 样 · \d+月\d+日截单$/);
});

test("the next good keeps the section and selling unit, editing offers no save-and-add", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("大米");
  await page.getByRole("button", { name: "其他", exact: true }).click();
  await unfold(page, "份量、分类、更多照片");
  await field(page, "item-section").fill("米面");
  await field(page, "item-unit").selectOption("bag");
  await field(page, "item-price").fill("8");
  await field(page, "item-stock").fill("40");
  const another = page.getByRole("button", { name: "保存，再加一个" });
  await another.click();
  await expect(field(page, "item-section")).toHaveValue("米面");
  await expect(field(page, "item-unit")).toHaveValue("bag");
  await expect(field(page, "item-stock")).toHaveValue("");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await row(page, "大米").click();
  await expect(another).toHaveCount(0);
});

test("a delivery-only group buy can clear its first pickup point, further points use a sheet", async ({ browser, request }) => {
  const { slug, id } = await start(request, { points: [] });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await nextStep(page);
  await field(page, "point-name").fill("温哥华西区");
  await page.getByRole("button", { name: "加自提点" }).click();
  await expect(field(page, "point-name")).toBeFocused();
  await field(page, "point-name").fill("本拿比工作室");
  await done(page).click();
  await expect(row(page, "温哥华西区")).toBeVisible();
  await row(page, "本拿比工作室").click();
  await page.locator(".sheet").getByRole("button", { name: "删掉" }).click();
  await expect(field(page, "point-name")).toHaveValue("温哥华西区");
  await field(page, "point-name").fill("");
  await field(page, "point-address").fill("社区中心门口");
  await nextStep(page);
  await expect(field(page, "point-name")).toHaveAttribute("aria-invalid", "true");
  await field(page, "point-address").fill("");
  await nextStep(page);
  // (no pickup point: only the areas are counted)
  await expect(page.locator(".row-btn").nth(1)).toContainText("送货区 3 个");
  await expect(page.locator(".row-btn").nth(1)).not.toContainText("自提点");
  await page.locator(".dock").getByRole("button", { name: "开始接单" }).click();
  await expect(page).toHaveURL(ID);
  expect((await offerOf(request, ID.exec(page.url())![1])).points).toEqual([]);
});

test("a merchant starts a group buy from nothing, and buyers see it as it was written", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto("/tuan/my");
  const shop = page.locator(".page-desk", { hasText: name });
  await shop.locator(".tabbar-tab", { hasText: "商品" }).click();
  // (nothing yet: the same ways to sell as on 今天)
  await shop.getByRole("link", { name: "周末卖一批" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/new/${slug}$`));
  await expect(page.locator(".hero h1")).toHaveText("开一个团");
  await expect(page.locator(".shop-name")).toHaveText(name);
  // nothing on it yet: adding something is what the page asks for
  await expect(page.locator(".btn-primary")).toHaveText(["加商品"]);
  // nothing to start from: this shop has had no group buy
  await expect(page.getByRole("button", { name: /照上一团/ })).toHaveCount(0);

  // three steps, the first lit; what's missing is said, one thing at a time, before the next step
  const steps = page.getByRole("list", { name: "开团三步" });
  await expect(steps.getByRole("button")).toHaveText(["1商品", "2时间和取货", "3发布"]);
  await expect(steps.getByRole("button", { name: "商品" })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("button", { name: "开始接单" }), "not before the last step").toHaveCount(0);
  await fits(page, "a new group buy's first step");
  await nextStep(page);
  await expect(page.locator(".problem")).toHaveText("至少要有一样商品。");
  await field(page, "title").fill("本周大米团 · 周五到货");
  await unfold(page, "说明");
  await field(page, "note").fill("周三晚上截单，周五送货或自提。");

  // an item sold by the bag: a name and a price are needed, and the price has to be money
  await page.getByRole("button", { name: "加商品" }).click();
  await expect(page.locator(".sheet h2")).toHaveText("加商品");
  await expect(field(page, "item-name")).toBeFocused();
  await done(page).click();
  await expect(page.locator(".sheet .problem")).toHaveText(["这里要写。", "写成 12 或 12.50 这样。"]);
  await field(page, "item-name").fill("五常大米 10kg");
  await page.getByRole("button", { name: "其他", exact: true }).click();
  await field(page, "item-unit").selectOption("bag");
  await field(page, "item-price").fill("三十八");
  await expect(page.locator(".sheet .problem")).toHaveText("写成 12 或 12.50 这样。");
  await field(page, "item-price").fill("38");
  await field(page, "item-detail").fill("当季新米");
  await field(page, "item-stock").fill("40");
  // (what few goods need is a row each, saying what it's for until something is set in it)
  await expect(page.locator(".sheet .fold > summary .hint")).toHaveText(["不写也能卖", "同一样有几种的，比如大小、口味", "原价、限时特价、买几送几", "几样东西一起卖", "每人最多买多少，整箱进的货"]);
  await unfold(page, "份量、分类、更多照片");
  await field(page, "item-section").fill("米面");
  await unfold(page, "限购、整箱、税");
  await field(page, "item-perbuyer").fill("2.5");
  await expect(page.locator(".sheet .problem")).toHaveText("要写整数。");
  await field(page, "item-perbuyer").fill("3");
  await field(page, "item-allergens").fill("无");
  await done(page).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(row(page, "五常大米 10kg")).toContainText("$38.00 / 袋 · 米面 · 还有 40 袋");

  // one sold by weight: by the half pound, no less than a pound; amounts go in its steps
  await page.getByRole("button", { name: "加商品" }).click();
  await expect(field(page, "item-section"), "the section last used is offered again").toHaveValue("米面");
  await field(page, "item-name").fill("手切羊肉片");
  await expect(field(page, "item-least")).toHaveCount(0);
  await page.getByRole("button", { name: "重量", exact: true }).click();
  await field(page, "item-price").fill("16.99");
  await unfold(page, "份量、分类、更多照片");
  await unfold(page, "限购、整箱、税");
  await expect(page.getByText("买家选重量，看到的是预估金额；称重以后在订单里填实际重量。")).toBeVisible();
  await expect(field(page, "item-step")).toHaveValue("500");
  await field(page, "item-least").fill("1");
  await field(page, "item-section").fill("蛋肉");
  // it comes by the case: a case holds whole half pounds, more than one
  await field(page, "item-case").fill("0.5");
  await expect(page.locator(".sheet .problem")).toHaveText("一箱要比一次能买的最小量多。");
  await field(page, "item-case").fill("30");
  await field(page, "item-stock").fill("1.3");
  await expect(page.locator(".sheet .problem")).toHaveText("要是 0.5 的整数倍。");
  await field(page, "item-stock").fill("");
  await done(page).click();
  await expect(row(page, "手切羊肉片")).toContainText("$16.99 / lb · 蛋肉 · 一箱 30");

  // the second: when it closes, and where the goods are picked up or brought; the phone's back
  // button is a step back, the page's address the same
  await nextStep(page);
  await expect(steps.getByRole("button", { name: "时间和取货" })).toHaveAttribute("aria-current", "step");
  await expect(steps.getByRole("button", { name: "商品" })).toHaveAttribute("data-done", "");
  await page.goBack();
  await expect(steps.getByRole("button", { name: "商品" })).toHaveAttribute("aria-current", "step");
  await expect(page).toHaveURL(new RegExp(`/tuan/my/new/${slug}$`));
  await nextStep(page);
  await expect(steps.getByRole("button", { name: "时间和取货" })).toHaveAttribute("aria-current", "step");
  await nextStep(page);
  await expect(page.locator(".problem")).toHaveText("至少要有一个自提点或者送货区。");
  await field(page, "point-name").fill("温哥华西区");
  await field(page, "point-address").fill("下单后发具体门牌");
  await field(page, "point-hours").fill("周五 4–7pm");
  await expect(page.locator(".sheet")).toHaveCount(0);
  // a delivery area: a fee, and free from so much
  await page.getByRole("button", { name: "加送货区" }).click();
  await expect(field(page, "rule-free"), "free delivery means something only where there's a fee").toHaveCount(0);
  await done(page).click();
  await expect(page.locator(".sheet .problem")).toHaveText("这里要写。");
  await field(page, "rule-label").fill("列治文");
  await field(page, "rule-fee").fill("5");
  await field(page, "rule-free").fill("68");
  await field(page, "rule-hours").fill("每天 6–9pm");
  await done(page).click();
  await expect(row(page, "列治文")).toContainText("运费 $5.00 · 满 $68.00 免运费 · 每天 6–9pm");
  // (a sheet over a step: back closes the sheet, and the step stays)
  await page.getByRole("button", { name: "加自提点" }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(steps.getByRole("button", { name: "时间和取货" })).toHaveAttribute("aria-current", "step");

  // a form this long isn't lost to a phone call: what was typed is still here after the page is opened again
  await page.reload();
  await expect(page.getByText("上次没填完的还在。")).toBeVisible();
  await expect(field(page, "title")).toHaveValue("本周大米团 · 周五到货");
  await expect(page.locator(".row-btn")).toHaveCount(2);
  await toStep(page, "时间和取货");
  await expect(field(page, "point-name")).toHaveValue("温哥华西区");
  await expect(field(page, "point-address")).toHaveValue("下单后发具体门牌");
  await expect(field(page, "point-hours")).toHaveValue("周五 4–7pm");
  await expect(row(page, "列治文")).toBeVisible();

  // a closing time that has passed is no closing time; left alone it's a week from now, at eight in the evening in Vancouver
  const closes = await field(page, "closes").inputValue();
  expect(closes).toMatch(/T20:00$/);
  await field(page, "closes").fill(toField(Date.now() - DAY));
  await nextStep(page);
  await expect(page.locator(".problem")).toHaveText("截单时间要在现在以后、90 天以内。");
  await field(page, "closes").fill(closes);
  await nextStep(page);

  // the last: one look at what it comes to, each line back to its step; what's optional folded away
  await expect(steps.getByRole("button", { name: "发布" })).toHaveAttribute("aria-current", "step");
  await expect(page.locator(".row-btn").first()).toContainText("本周大米团 · 周五到货商品 2 样");
  await expect(page.locator(".row-btn").nth(1)).toContainText("截单自提点 1 个 · 送货区 1 个");
  await expect(field(page, "roster")).toBeHidden();
  await page.getByText("更多设置（选填）：满减、优惠码、接龙名单").click();
  await field(page, "roster").selectOption("anon");
  await fits(page, "a new group buy's last step");
  await page.locator(".dock").getByRole("button", { name: "开始接单" }).click();
  await expect(page).toHaveURL(ID);
  const id = ID.exec(page.url())![1];
  // up: its page opens on sending it to the group chats, the text, the poster and the link
  const sendOn = page.getByRole("dialog");
  await expect(sendOn).toContainText("开团了！发到群里吧");
  await expect(sendOn.getByRole("button")).toContainText(["复制到微信群", "生成海报", "复制链接"]);
  await fits(page, "a group buy just put up, to send on");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".hero h1")).toHaveText("本周大米团 · 周五到货");
  await expect(page.locator(".state")).toContainText("接单中");
  await expect(page.locator(".state")).toContainText("20:00");

  // as a buyer gets it
  const made = await offerOf(request, id);
  expect(made.offer).toMatchObject({ title: "本周大米团 · 周五到货", note: "周三晚上截单，周五送货或自提。", state: "open", roster: "anon" });
  expect(vancouverClock(made.offer.closesAt).replace(" ", "T")).toBe(closes);
  expect(made.items.map(({ id: _id, ...item }) => item)).toEqual([
    { section: "米面", name: "五常大米 10kg", variant: "", detail: "当季新米", photo: null, photos: [], price: 3800, compareAt: null, sale: null, multi: null, unit: "bag", step: 1000, least: 1000, left: 40_000, perBuyer: 3000, case: null, held: null, allergens: "无", ordered: 0 },
    { section: "蛋肉", name: "手切羊肉片", variant: "", detail: "", photo: null, photos: [], price: 1699, compareAt: null, sale: null, multi: null, unit: "lb", step: 500, least: 1000, left: null, perBuyer: null, case: 30_000, held: 0, allergens: "", ordered: 0 },
  ]);
  expect(made.points.map(({ id: _id, ...point }) => point)).toEqual([{ name: "温哥华西区", area: "vancouver-west", address: "下单后发具体门牌", hours: "周五 4–7pm" }]);
  expect(made.rules.map(({ id: _id, ...rule }) => rule)).toEqual([{ kind: "area", label: "列治文", min: 0, fee: 500, freeFrom: 6800, hours: "每天 6–9pm" }]);
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator(".item")).toHaveCount(2);
  await expect(page.locator(".tab")).toHaveText(["米面", "蛋肉"]);

  // it went: the form starts empty again, and now there is a last one to start from
  await page.goto(`/tuan/my/new/${slug}`);
  await expect(field(page, "title")).toHaveValue("");
  await expect(page.getByText("上次没填完的还在。")).toHaveCount(0);
  await page.getByRole("button", { name: "照上一团「本周大米团 · 周五到货」来" }).click();
  await expect(field(page, "title")).toHaveValue("本周大米团 · 周五到货");
  await expect(page.locator(".row-btn")).toHaveCount(2);
  // …and what was begun can be thrown away
  await page.reload();
  await page.getByRole("button", { name: "清空重来" }).click();
  await expect(field(page, "title")).toHaveValue("");
  await expect(page.locator(".row-btn")).toHaveCount(0);
});

test("the next one starts from the last: a week on, a few words changed, kept as a draft, then opened", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const before = await offerOf(request, id);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("link", { name: "再开一团" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/new/${slug}$`));
  await expect(field(page, "title")).toHaveValue("本周大米团 · 周五到货");
  await expect(page.locator(".row-btn")).toHaveCount(5);
  // the same day of the week and time of day, the first that is ahead
  await toStep(page, "时间和取货");
  await expect(field(page, "closes")).toHaveValue(toField(before.offer.closesAt + 7 * DAY));
  await toStep(page, "发布");
  await expect(page.locator(".row-btn").nth(1)).toContainText("自提点 3 个 · 送货区 3 个");
  await toStep(page, "商品");

  await field(page, "title").fill("下周大米团 · 周五到货");
  // a price goes up, one thing isn't sold this time, and the lamb moves to the top
  await row(page, "五常大米 10kg").click();
  await expect(page.locator(".sheet h2")).toHaveText("改商品");
  await expect(field(page, "item-price")).toHaveValue("38");
  await expect(field(page, "item-stock")).toHaveValue("40");
  await field(page, "item-price").fill("39.5");
  await done(page).click();
  await row(page, "东北珍珠米").click();
  await page.locator(".sheet").getByRole("button", { name: "删掉" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(row(page, "东北珍珠米")).toHaveCount(0);
  await row(page, "手切羊肉片").click();
  await expect(page.getByRole("button", { name: "重量", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(field(page, "item-least"), "no less than a pound, as it was").toHaveValue("1");
  await expect(page.locator(".sheet .fold > summary", { hasText: "限购、整箱、税" })).toContainText("最少 1 lb");
  await expect(page.locator(".sheet").getByRole("button", { name: "下移" })).toBeDisabled();
  for (let n = 0; n < 3; n++) await page.locator(".sheet").getByRole("button", { name: "上移" }).click();
  await expect(page.locator(".sheet").getByRole("button", { name: "上移" })).toBeDisabled();
  await done(page).click();
  await expect(page.locator(".row-btn strong").first()).toHaveText("手切羊肉片");
  // delivery to Burnaby stops
  await toStep(page, "时间和取货");
  await page.locator(".row-btn", { hasText: "本拿比" }).last().click();
  await expect(page.locator(".sheet h2")).toHaveText("改送货区");
  await expect(field(page, "rule-min")).toHaveValue("98");
  await page.locator(".sheet").getByRole("button", { name: "删掉" }).click();
  await toStep(page, "发布");
  await expect(page.locator(".row-btn").first()).toContainText("商品 4 样");
  await expect(page.locator(".row-btn").nth(1)).toContainText("自提点 3 个 · 送货区 2 个");

  // kept as a draft: its merchant's alone
  await page.getByRole("button", { name: "存成草稿，先不接单" }).click();
  await expect(page).toHaveURL(ID);
  const next = ID.exec(page.url())![1];
  expect(next).not.toBe(id);
  await expect(page.locator(".state")).toContainText("草稿");
  expect((await request.get(`/tuan/api/offers/${next}`)).status()).toBe(404);

  // changed once more, and opened from the same page
  await page.getByRole("link", { name: "改这个团" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${next}/edit$`));
  await expect(page.locator(".hero h1")).toHaveText("改这个团");
  await expect(field(page, "title")).toHaveValue("下周大米团 · 周五到货");
  await unfold(page, "说明");
  await field(page, "note").fill("下周三晚上截单。");
  await page.getByRole("button", { name: "开始接单" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${next}$`));
  await expect(page.locator(".state")).toContainText("接单中");
  const made = await offerOf(request, next);
  expect(made.offer).toMatchObject({ title: "下周大米团 · 周五到货", note: "下周三晚上截单。", state: "open" });
  expect(made.offer.closesAt).toBe(Math.floor((before.offer.closesAt + 7 * DAY) / 60_000) * 60_000);
  expect(made.items.map((item) => [item.name, item.price, item.unit, item.least])).toEqual([["手切羊肉片", 1699, "lb", 1000], ["五常大米 10kg", 3950, "bag", 1000], ["黄小米 2lb", 880, "pack", 1000], ["土鸡蛋 30 枚", 1350, "box", 1000]]);
  expect(made.items.find((item) => item.name.startsWith("黄小米"))?.perBuyer).toBe(2000);
  expect(made.rules.map((rule) => rule.label)).toEqual(["温哥华（Downtown 除外）", "列治文"]);
  // the one it came from is as it was
  expect((await offerOf(request, id)).items.map((item) => item.name)).toEqual(before.items.map((item) => item.name));
});

test("changing one that has orders: what an order names can change but not go, and a page that's behind says so", async ({ browser, request }) => {
  const { id } = await start(request);
  const placed = await order(request, id, { name: "王阿姨", phone: "604-555-0134" }, [["五常大米", 2000]]);
  const page = await phone(browser, { session: SESSION.leader });
  const behind = await phone(browser, { session: SESSION.leader });
  await behind.goto(`/tuan/my/t/${id}/edit`);
  await expect(field(behind, "title")).toHaveValue("本周大米团 · 周五到货");

  await page.goto(`/tuan/my/t/${id}/edit`);
  await expect(page.locator(".hero h1")).toHaveText("改这个团");
  await expect(page.getByRole("button", { name: "开始接单" })).toHaveCount(0);
  // the rice is in an order: it stays, sold the way it was; what's asked for is what's there now (T126), the two ordered off it
  await row(page, "五常大米 10kg").click();
  await expect(page.getByText("已经有人下单了：不能删，「怎么卖」也不能改。不想再卖，就勾上「先不卖」。")).toBeVisible();
  await expect(field(page, "item-unit"), "nothing to choose there").toHaveCount(0);
  await expect(page.locator(".sheet").getByRole("button", { name: "删掉" })).toHaveCount(0);
  await expect(field(page, "item-stock")).toHaveValue("38");
  await expect(page.locator(".sheet")).toContainText("已经卖出 2 袋，不用算进来");
  await field(page, "item-stock").fill("1.5");
  await expect(page.locator(".sheet .problem")).toHaveText("要写整数。");
  await done(page).click();
  await expect(page.locator(".sheet"), "it isn't kept while something is wrong").toHaveCount(1);
  // 先不卖: none of it now, so buyers see it sold out
  await page.locator(".sheet label.choice", { hasText: "先不卖" }).click();
  await expect(field(page, "item-stock")).toHaveValue("0");
  await field(page, "item-price").fill("39.99");
  await done(page).click();
  // what nobody ordered can go; so can a pickup point no order names, but not the one that order goes to
  await row(page, "东北珍珠米").click();
  await page.locator(".sheet").getByRole("button", { name: "删掉" }).click();
  await unfold(page, "取货和送货");
  await row(page, "温哥华西区").click();
  await expect(page.getByText("已经有订单用到这里：不能删，字可以改。")).toBeVisible();
  await expect(page.locator(".sheet").getByRole("button", { name: "删掉" })).toHaveCount(0);
  await field(page, "point-hours").fill("周六 4–7pm");
  await done(page).click();
  await row(page, "大学区").click();
  await page.locator(".sheet").getByRole("button", { name: "删掉" }).click();
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("走地鸡 一只");
  await field(page, "item-price").fill("26");
  await unfold(page, "份量、分类、更多照片");
  await field(page, "item-section").fill("蛋肉");
  await done(page).click();
  await field(page, "title").fill("本周大米团 · 改到周六到货");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  await expect(page.locator(".hero h1")).toHaveText("本周大米团 · 改到周六到货");

  const now = await offerOf(request, id);
  expect(now.offer.title).toBe("本周大米团 · 改到周六到货");
  expect(now.items.map((item) => [item.name, item.price, item.left])).toEqual([["五常大米 10kg", 3999, 0], ["黄小米 2lb", 880, null], ["土鸡蛋 30 枚", 1350, 10_000], ["手切羊肉片", 1699, null], ["走地鸡 一只", 2600, null]]);
  expect(now.points.map((point) => [point.name, point.hours])).toEqual([["温哥华西区", "周六 4–7pm"], ["本拿比", "周六 11am–1pm"]]);
  // the order is as it was placed: the price then, and still at its pickup point
  const mine = await sheets(request, id);
  expect(mine.orders.map((one) => [one.code, one.goods, one.lines[0].price, one.pickupId === now.points[0].id])).toEqual([[placed.order.code, 7600, 3800, true]]);
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator(".item", { hasText: "五常大米 10kg" })).toContainText("卖完了");

  // the page opened before all that is behind: it says so, and nothing of it is kept
  await unfold(behind, "说明");
  await field(behind, "note").fill("我这边还是老样子");
  await behind.getByRole("button", { name: "保存" }).click();
  await expect(behind.locator(".problem")).toContainText(/其他设备已修改.*团名.*价格.*库存/);
  expect((await offerOf(request, id)).offer.note).toBe(now.offer.note);

  // someone who doesn't run the shop is told so, here as on every merchant's page
  const other = await phone(browser, { session: SESSION.visitor });
  await other.goto(`/tuan/my/t/${id}/edit`);
  await expect(other.locator(".empty p")).toHaveText("这个账号没有权限看这一页。");
  await other.goto("/tuan/my/new/no-such-shop");
  await expect(other.locator(".empty p")).toHaveText("这个账号没有这家店。");
  await expect(other.locator('[name="title"]')).toHaveCount(0);
  const out = await phone(browser);
  await out.goto(`/tuan/my/t/${id}/edit`);
  await expect(out.locator(".panel-title")).toHaveText("商家请先登录");
});

test("changes to one that's up: saved from under the thumb, kept on the phone until they are, and going away with some asks first", async ({ browser, request }) => {
  const { id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  const edit = `/tuan/my/t/${id}/edit`;
  const [was, now] = ["本周大米团 · 周五到货", "本周大米团 · 周六到货"];
  const bar = page.locator(".dock");
  const back = page.locator(".bar a");
  const leave = page.getByRole("dialog", { name: "改的还没保存" });
  await page.goto(edit);
  await expect(field(page, "title")).toHaveValue(was);
  await expect(bar).toHaveCount(0);
  await field(page, "title").fill(now);
  await expect(bar.getByRole("button")).toHaveText(["不要了", "保存"]);
  await fits(page, "a group buy with a change to save");
  await bar.getByRole("button", { name: "不要了" }).click();
  await expect(field(page, "title")).toHaveValue(was);
  await expect(bar).toHaveCount(0);
  // closed with a change not saved: it's here when the page is opened again
  await field(page, "title").fill(now);
  await page.reload();
  await expect(page.getByText("上次改的还没保存，接着改就行。")).toBeVisible();
  await expect(field(page, "title")).toHaveValue(now);
  // the way back asks; staying changes nothing
  await back.click();
  await expect(leave).toBeVisible();
  await fits(page, "going away with a change not saved");
  await page.keyboard.press("Escape");
  await expect(leave).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${edit}$`));
  await back.click();
  await leave.getByRole("button", { name: "不保存，离开" }).click();
  await expect(page).toHaveURL(ID);
  expect((await offerOf(request, id)).offer.title).toBe(was);
  await page.goto(edit);
  await expect(field(page, "title")).toHaveValue(was);
  await expect(bar).toHaveCount(0);
  // or it's saved on the way
  await field(page, "title").fill(now);
  await back.click();
  await leave.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page).toHaveURL(ID);
  await expect(page.locator(".hero h1")).toHaveText(now);
  expect((await offerOf(request, id)).offer.title).toBe(now);
});

test("先不卖: a good taken off sale with one tap, sold out to its buyers, and put back with another", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader });
  const edit = `/tuan/my/t/${id}/edit`;
  const off = page.locator(".sheet label.choice", { hasText: "先不卖" });
  const stock = field(page, "item-stock");
  await page.goto(edit);
  await row(page, "土鸡蛋 30 枚").click();
  await expect(stock).toHaveValue("10");
  await off.click();
  await expect(stock).toHaveValue("0");
  await off.click();
  await expect(stock, "as it was").toHaveValue("10");
  await off.click();
  await done(page).click();
  await page.locator(".dock").getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(ID);
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".item", { hasText: "土鸡蛋 30 枚" })).toContainText("卖完了");
  await page.goto(edit);
  await row(page, "土鸡蛋 30 枚").click();
  await expect(off.locator("input")).toBeChecked();
  await off.click();
  await expect(stock, "no limit, until one is written").toHaveValue("");
  await done(page).click();
  await page.locator(".dock").getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(ID);
  expect((await offerOf(request, id)).items.find((item) => item.name === "土鸡蛋 30 枚")?.left).toBeNull();
});

test("an item's photo: picked on the phone, made small there, sent, and buyers see it, large when tapped", async ({ browser, request }) => {
  const { id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await row(page, "五常大米 10kg").click();
  await expect(page.locator(".sheet .photo-empty")).toBeVisible();
  await field(page, "item-photo").setInputFiles({ name: "rice.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") });
  const preview = page.locator(".sheet img.photo-preview");
  await expect(preview).toHaveAttribute("src", /^\/tuan\/img\/[0-9a-f]{32}\/s$/);
  const photo = /([0-9a-f]{32})/.exec((await preview.getAttribute("src")) ?? "")?.[1] ?? "";
  await expect(page.locator(".sheet").getByRole("button", { name: "不要照片" })).toBeVisible();
  await done(page).click();
  await expect(row(page, "五常大米 10kg").locator("img.row-photo")).toHaveAttribute("src", `/tuan/img/${photo}/s`);
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(ID);
  expect((await offerOf(request, id)).items.map((item) => item.photo)).toEqual([photo, null, null, null, null]);

  // a buyer: the small one in the list, the large one when tapped, and the way into the cart from there
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  const thumb = buyer.locator(".item", { hasText: "五常大米 10kg" }).locator("img.item-photo");
  await expect(thumb).toHaveAttribute("src", `/tuan/img/${photo}/s`);
  await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  // the others have none, as on a menu: their way into the cart stands on its own
  const plain = buyer.locator(".item", { hasText: "东北珍珠米" });
  await expect(plain.locator("img")).toHaveCount(0);
  await expect(plain).not.toHaveClass(/item-pic/);
  await buyer.getByRole("button", { name: "看大图：五常大米 10kg" }).click();
  const look = buyer.getByRole("dialog", { name: "五常大米 10kg" });
  await expect(look.locator("img.look-photo")).toHaveAttribute("src", `/tuan/img/${photo}`);
  await expect.poll(() => look.locator("img.look-photo").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await look.getByRole("button", { name: "加入 · $38.00" }).click();
  await expect(look.locator(".step-n")).toHaveText("1");
  await look.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await expect(buyer.locator(".dock .dock-count")).toHaveText("2 件");
  await buyer.keyboard.press("Escape");
  await expect(buyer.locator(".sheet")).toHaveCount(0);

  // taken off again
  await page.goto(`/tuan/my/t/${id}/edit`);
  await row(page, "五常大米 10kg").click();
  await page.locator(".sheet").getByRole("button", { name: "不要照片" }).click();
  await expect(page.locator(".sheet .photo-empty")).toBeVisible();
  await done(page).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(ID);
  expect((await offerOf(request, id)).items[0].photo).toBeNull();
});

test("on a small phone, and in English: the editor fits, and everything to tap is big enough", async ({ browser, request }) => {
  const { id, slug } = await start(request, { title: "本周大米团 · 周五到货 · 冷冻肉和米面粮油一起团" });
  const page = await phone(browser, { viewport: { width: 320, height: 568 }, session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await expect(page.getByRole("button", { name: /照上一团/ })).toBeVisible();
  await fits(page, "an empty group buy, with the last one to start from");
  await page.goto(`/tuan/my/t/${id}/edit`);
  await expect(page.locator(".row-btn")).toHaveCount(11);
  // (nothing to save until something changes)
  await expect(page.getByRole("button", { name: "保存" })).toHaveCount(0);
  await fits(page, "a group buy being changed");
  await unfold(page, "取货和送货");
  await fits(page, "a group buy being changed, where it's picked up open");
  await row(page, "手切羊肉片").click();
  await expect(page.locator(".sheet")).toBeVisible();
  await fits(page, "an item sold by weight");
  await page.getByRole("button", { name: "关闭" }).click();
  await row(page, "温哥华西区").click();
  await fits(page, "a pickup point");
  await page.getByRole("button", { name: "关闭" }).click();
  await row(page, "列治文").click();
  await fits(page, "a delivery area");
  await page.getByRole("button", { name: "关闭" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);

  // the phone's back button closes a sheet, and leaves the page where it was
  await row(page, "列治文").click();
  await expect(page.locator(".sheet")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}/edit$`));

  // in English
  await page.evaluate(() => localStorage.setItem("tuan.lang", "en"));
  await page.reload();
  await expect(page.locator(".hero h1")).toHaveText("Change this group buy");
  await expect(page.locator(".fold > summary", { hasText: "Pickup and delivery" })).toContainText("Pickup 温哥华西区, 大学区, 本拿比 · Delivery ");
  await unfold(page, "Pickup and delivery");
  await expect(row(page, "列治文")).toContainText("$5.00 delivery · free from $68.00 · 每天 6–9pm");
  await expect(row(page, "温哥华（Downtown 除外）")).toContainText("from $98.00 · free delivery · 周五 6–9pm");
  await fits(page, "a group buy being changed, in English");
  await row(page, "手切羊肉片").click();
  await expect(page.locator(".sheet h2")).toHaveText("Change the item");
  await expect(page.getByRole("button", { name: "Weight", exact: true })).toHaveAttribute("aria-pressed", "true");
  await unfold(page, "Limits, cases, taxes");
  await expect(page.getByText("Least per order (lb)")).toBeVisible();
  await fits(page, "an item sold by weight, in English");
});

test("a shop lists its own goods to order any day: started from its card, no name, closing time or list to give; buyers find them on its page and order", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto("/tuan/my");
  const shop = page.locator(".page-desk", { hasText: name });
  // A new shop starts with selling. Design and poster tools are under 店铺.
  const setup = shop.locator(".setup");
  await expect(setup.locator(".setup-count")).toHaveText("做好 1/4");
  await expect(setup.getByRole("progressbar", { name: "开店准备" })).toHaveAttribute("aria-valuenow", "1");
  await expect(setup.getByRole("link", { name: "周末卖一批" })).toHaveAttribute("href", `/tuan/my/new/${slug}`);
  await shop.locator(".tabbar-tab", { hasText: "店铺" }).click();
  await expect(shop.getByRole("link", { name: "装修店铺" })).toHaveAttribute("href", `/tuan/my/s/${slug}`);
  await shop.getByRole("button", { name: "店铺海报" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await shop.locator(".tabbar-tab", { hasText: "今天" }).click();
  await setup.getByRole("button", { name: "每天都卖" }).click();
  await expect(page).toHaveURL(/\/tuan\/my\/t\/[a-z0-9]{8}\/edit$/);
  await expect(page.locator(".hero h1")).toHaveText("店里的商品");
  await expect(field(page, "title")).toHaveCount(0);
  await expect(field(page, "closes")).toHaveCount(0);
  await expect(field(page, "roster")).toHaveCount(0);
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("薰衣草手工皂");
  await field(page, "item-price").fill("12");
  await done(page).click();
  await field(page, "point-name").fill("本拿比工作室");
  await field(page, "point-hours").fill("周六 11am–3pm");
  await page.getByRole("button", { name: "开始接单" }).click();
  // on sale, and said so (T108): its link to send, its page to look at, and back to 今天, where the orders come
  await expect(page.getByRole("heading", { name: "商品已上架" })).toBeVisible();
  await expect(page.locator(".setup-step strong")).toHaveText(["复制店铺链接", "用顾客的眼睛看看", "回到今天"]);
  await fits(page, "its goods just went on sale");
  await page.getByRole("link", { name: "回到今天" }).click();
  await shop.locator(".wb-lists a").first().click();
  await expect(page).toHaveURL(ID);
  await expect(page.locator(".hero h1")).toHaveText("店里的商品");
  await expect(page.locator(".state")).toHaveText("随时下单");
  // paused rather than closed, and nothing to start again from
  await expect(page.getByRole("button", { name: "暂停接单" })).toBeVisible();
  await expect(page.getByRole("link", { name: "再开一团" })).toHaveCount(0);
  // one step done, and they're on sale; under 商品, the way to change them in place of the way to list them
  await page.goto("/tuan/my");
  await expect(setup.locator(".setup-count")).toHaveText("做好 2/4");
  await expect(setup.locator(".setup-step[data-done]")).toHaveText(["上架商品（做好了）", "写上怎么收款、怎么找你（做好了）"]);
  await expect(shop.locator(".wb-lists li").first()).toContainText("店里的商品");
  await shop.locator(".tabbar-tab", { hasText: "商品" }).click();
  await expect(shop.getByRole("link", { name: /^加商品、改商品/ })).toHaveAttribute("href", /\/tuan\/my\/t\/[a-z0-9]{8}\/edit$/);
  await expect(shop.getByRole("button", { name: /^上架商品/ })).toHaveCount(0);

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".shop-part-title").first()).toHaveText("店里的商品");
  await buyer.locator(".goods .good", { hasText: "薰衣草手工皂" }).click();
  // its own page (that it can be had any day needs no line of its own); added there, it's in the cart along the bottom
  await expect(buyer).toHaveURL(/\/tuan\/t\/[a-z0-9]{8}\/[a-z0-9]+$/);
  await expect(buyer.locator(".detail-name")).toHaveText("薰衣草手工皂");
  await expect(buyer.locator(".detail-info .slip")).toBeVisible();
  await expect(buyer.locator(".state")).toHaveCount(0);
  await buyer.locator(".dock").getByRole("button", { name: /^加入/ }).click();
  await expect(buyer.locator(".dock-count")).toHaveText("1 件");
  await fits(buyer, "a shop's own good");
});

test("on a shop's page its goods go into the cart from their tiles and the cart goes to checkout; its merchant's sheets count what's still to hand over", async ({ browser, request, baseURL }) => {
  const { slug, name } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  const rice = buyer.locator(".good-cell", { hasText: "五常大米 10kg" });
  await rice.getByRole("button", { name: "加一袋 五常大米 10kg" }).click();
  await expect(rice.locator(".step-n")).toHaveText("1");
  await rice.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await expect(rice.locator(".step-n")).toHaveText("2");
  await expect(buyer.locator(".dock-count")).toHaveText("2 件");
  await expect(buyer.locator(".dock-total")).toHaveText("$76.00");
  // sold by weight: its + asks how much right there (choose.spec.ts), and its own page is a tap further
  await buyer.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  await expect(buyer.getByRole("dialog", { name: "手切羊肉片" }).getByRole("link", { name: "看详情" })).toHaveAttribute("href", `/tuan/t/${id}/${(await offerOf(request, id)).items.find((item) => item.name === "手切羊肉片")?.id}`);
  await buyer.keyboard.press("Escape");
  await fits(buyer, "a shop's page with a cart");
  // checkout; back from it is the shop, the cart as it was (T141)
  await buyer.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await expect(buyer.locator(".bar-brand")).toHaveText("确认订单");
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${id}$`));
  await buyer.goBack();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/s/${slug}$`));
  await expect(buyer.locator(".dock-count")).toHaveText("2 件");
  // taken out again, the cart bar goes
  await rice.getByRole("button", { name: "减少 五常大米 10kg" }).click();
  await rice.getByRole("button", { name: "减少 五常大米 10kg" }).click();
  await expect(rice.getByRole("button", { name: "加一袋 五常大米 10kg" })).toBeVisible();
  await expect(buyer.locator(".dock")).toHaveCount(0);

  // the merchant: two orders, one handed over; the orders open on the one still to hand over, and the sheets count only it
  const first = (await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 2000]])).order.code;
  await order(request, id, { name: "李先生", phone: "604 555 0102" }, [["土鸡蛋 30 枚", 1000]]);
  expect((await request.post(`/tuan/api/my/orders/${first}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  const merchant = await phone(browser, { session: SESSION.leader });
  await catchCopies(merchant);
  await merchant.goto(`/tuan/my/t/${id}`);
  await expect(merchant.locator(".filters .tab[aria-pressed=true]")).toHaveText("未取货 1");
  await expect(merchant.locator(".orders > li")).toHaveCount(1);
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await merchant.getByRole("button", { name: "备货单" }).click();
  await expect(merchant.getByText("还没交出去的 1 单")).toBeVisible();
  await expect(merchant.locator(".sheet-table tbody tr")).toHaveCount(1);
  await expect(merchant.locator(".sheet-table tbody tr")).toContainText("土鸡蛋 30 枚");
  // its group-chat text: by its name, any day, no closing time
  await merchant.getByRole("button", { name: "复制商品文案" }).click();
  expect(((await copied(merchant)) ?? "").split("\n").slice(0, 6)).toEqual(["五常大米 10kg · $38/袋", "随时下单", "3 个取货点，点链接选", `${baseURL}/tuan/s/${slug}`, "", `【${name}】店里的商品`]);
  // its poster is its shop's
  await merchant.getByRole("button", { name: "生成海报" }).click();
  await expect(merchant.locator("img.poster-img")).toBeVisible({ timeout: 15_000 });
  await expect(merchant.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", `${name} 海报.jpg`);
  await merchant.keyboard.press("Escape");
  // everything handed over: nothing to get ready
  await request.post(`/tuan/api/my/orders/${(await sheets(request, id)).orders.find((one) => one.pickedAt === null)?.code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } });
  await merchant.reload();
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await merchant.getByRole("button", { name: "备货单" }).click();
  await expect(merchant.getByText("订单都交出去了，没有要备的货。")).toBeVisible();
});

test("a shop's page reads like a delivery app's store: how its goods reach you under its name, its goods by part with its best sellers first, and a row of the parts that follows the scroll", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  // (enough goods for its best sellers to have a shelf, and for its own search)
  const id = await storeOf(request, slug, 8);
  // two orders with the rice and the eggs in them make them its best sellers; a cancelled one doesn't count
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000], ["土鸡蛋 30 枚", 1000]]);
  await order(request, id, { name: "李先生", phone: "604 555 0102" }, [["土鸡蛋 30 枚", 1000], ["五常大米 10kg", 2000]]);
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  // how they get to the buyer, before the goods; all of it in a sheet
  await expect(buyer.locator(".shop-head .slip-where")).toHaveText(/另有 2 处\s· 也送货$/);
  await buyer.locator(".shop-head .slip").click();
  await expect(buyer.locator(".sheet h2")).toHaveText("怎么拿");
  await expect(buyer.locator(".sheet .places li")).toHaveCount(6);
  await expect(buyer.locator(".sheet")).toContainText("满 $68.00 免运费");
  await buyer.keyboard.press("Escape");
  await expect(buyer.locator(".sheet")).toHaveCount(0);
  // its parts, its best sellers first, in a row
  await expect(buyer.locator(".tabs-line .tab")).toHaveText(["热卖", "米面", "蛋肉", "小料"]);
  // (each part under its name; the first is right under it in the row already: read, not seen, T140)
  await expect(buyer.locator(".shelf h3")).toHaveText(["热卖", "米面", "蛋肉", "小料"]);
  await expect(buyer.locator(".shelf-title")).toHaveText(["米面", "蛋肉", "小料"]);
  await expect(buyer.locator(".shelf").first().locator(".good-name")).toHaveText(["五常大米 10kg", "土鸡蛋 30 枚"]);
  await expect(buyer.locator(".shelf").nth(2).locator(".good-name")).toHaveText(["土鸡蛋 30 枚", "手切羊肉片"]);
  // tapped, a part comes up under the row, which lights it; past its name, a slim bar says which shop this is
  await buyer.locator(".tabs-line .tab", { hasText: "蛋肉" }).click();
  await expect(buyer.locator(".tabs-line .tab", { hasText: "蛋肉" })).toHaveAttribute("aria-current", "true");
  await expect(buyer.locator(".mini")).toHaveClass(/mini-on/);
  await expect(buyer.locator(".mini-title")).toHaveText(name);
  const row = await buyer.locator(".tabs-line").boundingBox();
  const title = await buyer.locator(".shelf-title", { hasText: "蛋肉" }).boundingBox();
  // (its top at the row's hairline, give or take a pixel's rounding: its words sit lower, under its padding)
  expect(title!.y, "the part's title shows under the row, not behind it").toBeGreaterThanOrEqual(row!.y + row!.height - 2);
  await fits(buyer, "a shop's page by its parts");
  // the same good in two places is the same good: added from its best sellers, its own part counts it too
  await buyer.locator(".shelf").first().getByRole("button", { name: "加一盒 土鸡蛋 30 枚" }).click();
  await expect(buyer.locator(".shelf").nth(2).locator(".good-cell", { hasText: "土鸡蛋 30 枚" }).locator(".step-n")).toHaveText("1");
  await expect(buyer.locator(".dock-count")).toHaveText("1 件");
  // its own search: by a name or a part of its list, on one shelf; nothing found says so
  const find = buyer.getByRole("searchbox", { name: "在店里搜商品" });
  await find.fill("米");
  await expect(buyer.locator(".shelf")).toHaveCount(1);
  await expect(buyer.locator(".shelf .good-name")).toHaveText(["五常大米 10kg", "东北珍珠米 15lb", "黄小米 2lb"]);
  await expect(buyer.getByText("搜到 3 样")).toBeVisible();
  await expect(buyer.locator(".tabs-line")).toHaveCount(0);
  await find.fill("蛋肉");
  await expect(buyer.locator(".shelf .good-name")).toHaveText(["土鸡蛋 30 枚", "手切羊肉片"]);
  await find.fill("榴莲");
  await expect(buyer.getByText("没找到，换个词试试")).toBeVisible();
  await find.fill("");
  await expect(buyer.locator(".tabs-line .tab")).toHaveText(["热卖", "米面", "蛋肉", "小料"]);
});

test("keeping a shop: a heart on its card in 商家 and on its page, the kept ones in a row near the top there; its card says how its goods reach you", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  await storeOf(request, slug);
  const buyer = await phone(browser);
  await buyer.goto("/tuan/shops");
  const card = buyer.locator(".store-cell", { has: buyer.locator(".store-name", { hasText: name }) });
  await expect(card.locator(".store-when")).toHaveText("3 处自提 · 也送货");
  await expect(buyer.locator("#shops-kept")).toHaveCount(0);
  const heart = card.getByRole("button", { name: `收藏 ${name}` });
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await expect(buyer.locator(".kept-card .kept-name")).toHaveText([name]);
  await expect(buyer.locator(".kept-card")).toHaveAttribute("href", `/tuan/s/${slug}`);
  await fits(buyer, "商家 with a kept shop");
  // kept on this phone: still there when it comes back, and on the shop's own page
  await buyer.reload();
  await expect(buyer.locator(".kept-card .kept-name")).toHaveText([name]);
  await buyer.locator(".kept-card").click();
  const own = buyer.locator(".shop-title").getByRole("button", { name: `收藏 ${name}` });
  await expect(own).toHaveAttribute("aria-pressed", "true");
  // let go there, it leaves the row
  await own.click();
  await expect(own).toHaveAttribute("aria-pressed", "false");
  await buyer.goto("/tuan/shops");
  await expect(buyer.locator(".store-name", { hasText: name })).toBeVisible();
  await expect(buyer.locator("#shops-kept")).toHaveCount(0);
});

test("a good's price before: the merchant writes it, buyers see it struck through with what they save, checkout adds up the saving; an order handed over goes again from its page", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await row(page, "五常大米 10kg").click();
  await unfold(page, "优惠");
  await field(page, "item-compare").fill("30");
  await expect(page.locator(".sheet .problem")).toHaveText("原价要比现价高");
  await done(page).click();
  await expect(page.locator(".sheet"), "it isn't kept while something is wrong").toHaveCount(1);
  await field(page, "item-compare").fill("45");
  await done(page).click();
  await expect(row(page, "五常大米 10kg")).toContainText("原价 $45.00");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  // buyers: struck through beside the price, said as what it was, and what they save
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  const rice = buyer.locator(".item", { hasText: "五常大米 10kg" });
  await expect(rice.locator(".was")).toHaveText("原价 $45.00");
  await expect(rice.locator(".item-tag-deal")).toHaveText("省 $7.00");
  await expect(buyer.locator(".item", { hasText: "东北珍珠米" }).locator(".was")).toHaveCount(0);
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".good-cell", { hasText: "五常大米 10kg" }).locator(".was")).toHaveText("原价 $45.00");
  await fits(buyer, "a shop's page with a price before");
  // checkout says what the prices before save
  await buyer.locator(".good-cell", { hasText: "五常大米 10kg" }).getByRole("button", { name: "加一袋 五常大米 10kg" }).click();
  await buyer.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await expect(buyer.locator(".sums-saved")).toHaveText(/比原价省了\s*−\$7\.00/);

  // an order handed over: its page puts the same goods back in the cart and goes to checkout
  const placed = (await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 2000]])).order.code;
  expect((await request.post(`/tuan/api/my/orders/${placed}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  const again = await phone(browser);
  await again.goto(`/tuan/o/${placed}`);
  await again.fill('input[name="tail"]', "0101");
  await again.locator('button[type="submit"]').click();
  await again.getByRole("button", { name: "再来一单" }).click();
  await expect(again).toHaveURL(new RegExp(`/tuan/t/${id}$`));
  await expect(again.locator(".bar-brand")).toHaveText("确认订单");
  await expect(again.locator(".sum-lines li")).toHaveText([/五常大米 10kg\s*×\s2\s*\$76\.00/]);
  await expect(again.locator(".sums-saved")).toHaveText(/−\$14\.00/);
});

test("限时特价: the merchant gives a good a sale price for a while; buyers see it with the price struck through and the time left, and the page reads the price again once it's over", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await row(page, "五常大米 10kg").click();
  await unfold(page, "优惠");
  await expect(field(page, "item-sale-from"), "its times wait for a sale price").toHaveCount(0);
  await field(page, "item-sale").fill("40");
  // (typed, its start and end are filled in: from now, for a day)
  await expect(field(page, "item-sale-from")).toHaveValue(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  await expect(page.locator(".sheet .problem")).toHaveText("特价要比现价低");
  await field(page, "item-sale").fill("29.80");
  await done(page).click();
  await expect(row(page, "五常大米 10kg")).toContainText("限时 $29.80");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

  // buyers: the sale's price, the price struck through, the time left; on its page, to the second
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  const tile = buyer.locator(".good-cell", { hasText: "五常大米 10kg" });
  await expect(tile.locator(".good-price")).toContainText("$29.80");
  await expect(tile.locator(".was")).toHaveText("原价 $38.00");
  // (no picture for it to sit on: under its price)
  await expect(tile.locator(".item-tag-sale")).toHaveText(/^7\.8 折 · 剩 /);
  await fits(buyer, "a shop's page with a good on sale");
  await tile.locator("a.good").click();
  await expect(buyer.locator(".sale-band")).toHaveText(/限时特价\s*距结束 23:5\d:\d\d/);
  await expect(buyer.locator(".detail-price")).toContainText("$29.80");
  await fits(buyer, "a good's page on sale");
  await buyer.locator(".dock").getByRole("button", { name: "加入 · $29.80" }).click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.locator(".sums-saved")).toHaveText(/比原价省了\s*−\$8\.20/);

  // a sale a few seconds from its end: once it's over, the group buy's page reads the price again
  const auth = as(SESSION.leader);
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: auth })).json()) as MyOfferDoc;
  const strip = <T extends { used?: boolean; sold?: number }>({ used, sold, ...rest }: T) => rest;
  const now = Date.now();
  const items = doc.items.map((item) => strip(item.name.startsWith("东北珍珠米") ? { ...item, sale: { price: 1990, from: now - 60_000, until: now + 4000 } } : item));
  const body = { revision: doc.revision, title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items, points: doc.points.map(strip), rules: doc.rules.map(strip), deals: doc.deals };
  expect((await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: auth, data: body })).ok()).toBe(true);
  const late = await phone(browser);
  await late.goto(`/tuan/t/${id}`);
  const pearl = late.locator(".item", { hasText: "东北珍珠米" });
  await expect(pearl.locator(".item-price strong")).toHaveText("$19.90");
  await expect(pearl.locator(".item-tag-sale")).toHaveCount(1);
  await expect(pearl.locator(".item-price strong")).toHaveText("$22.50", { timeout: 12_000 });
  await expect(pearl.locator(".item-tag-sale")).toHaveCount(0);
  await expect(pearl.locator(".was")).toHaveCount(0);
});

test("限时特价 on home: what's on sale now in a row near the top, the next to end counting down beside it; one that ends leaves the row", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const id = await storeOf(request, slug);
  // the rice on sale for an hour, the pearl rice for a few seconds
  const auth = as(SESSION.leader);
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: auth })).json()) as MyOfferDoc;
  const strip = <T extends { used?: boolean; sold?: number }>({ used, sold, ...rest }: T) => rest;
  const now = Date.now();
  const sale = (item: MyOfferDoc["items"][number]) => (item.name.startsWith("五常大米") ? { price: 2980, from: now - 60_000, until: now + 3_600_000 } : item.name.startsWith("东北珍珠米") ? { price: 1990, from: now - 60_000, until: now + 9000 } : null);
  const items = doc.items.map((item) => strip({ ...item, sale: sale(item) }));
  const body = { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items, points: doc.points.map(strip), rules: doc.rules.map(strip), deals: doc.deals };
  expect((await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: auth, data: body })).ok()).toBe(true);

  const buyer = await phone(browser);
  await buyer.goto("/tuan/");
  const deals = buyer.locator("section[aria-labelledby='home-sales']");
  await expect(deals.locator(".home-title")).toHaveText("限时特价");
  await expect(deals.locator(".sale-clock")).toHaveText(/^最快 \d\d:\d\d:\d\d 结束$/);
  const ours = deals.locator(".good-cell").filter({ hasText: name });
  const rice = ours.filter({ hasText: "五常大米 10kg" });
  await expect(rice.locator(".good-price")).toContainText("$29.80");
  await expect(rice.locator(".was")).toHaveText("原价 $38.00");
  await expect(rice.locator(".good-tag-sale")).toHaveText(/^7\.8 折 · 剩 /);
  await expect(ours.filter({ hasText: "东北珍珠米" })).toHaveCount(1);
  await fits(buyer, "home with 限时特价");
  // the pearl rice's sale over: gone from the row, the rice still there
  await expect(ours.filter({ hasText: "东北珍珠米" })).toHaveCount(0, { timeout: 15_000 });
  await expect(rice).toHaveCount(1);
  // a tap: its page, the sale counting down
  await rice.locator("a.good").click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${id}/`));
  await expect(buyer.locator(".sale-band")).toHaveText(/限时特价\s*距结束 00:5\d:\d\d/);
});

test("多件优惠: the merchant makes every second box of eggs half price; buyers see it on the good, the cart says how many more and then what it saves, and checkout and the order list it", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await row(page, "土鸡蛋 30 枚").click();
  await unfold(page, "优惠");
  await field(page, "item-multi").selectOption({ label: "第二件半价" });
  await done(page).click();
  await expect(row(page, "土鸡蛋 30 枚")).toContainText("第二件半价");
  // (a good by the pound has none to set)
  await row(page, "手切羊肉片").click();
  await expect(page.getByRole("radio", { name: "磅 lb" })).toBeChecked();
  await expect(field(page, "item-multi")).toHaveCount(0);
  await done(page).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

  // buyers: the deal on its tile, on its page, and on its row
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  const tile = buyer.locator(".good-cell", { hasText: "土鸡蛋 30 枚" });
  await expect(tile.locator(".good-note")).toHaveText("第二件半价");
  await tile.locator("a.good").click();
  await expect(buyer.locator(".detail-price .item-tag-deal")).toHaveText("第二件半价");
  await buyer.goto(`/tuan/t/${id}`);
  const eggs = buyer.locator(".item", { hasText: "土鸡蛋 30 枚" });
  await expect(eggs.locator(".item-tag-deal")).toHaveText("第二件半价");
  await eggs.getByRole("button", { name: "加一份 土鸡蛋 30 枚" }).click();
  // the cart: one more for it; then what it saves, and the total after it
  const dock = buyer.locator(".dock");
  await dock.locator(".dock-cart").click();
  const cart = buyer.getByRole("dialog", { name: "购物车" });
  await expect(cart.locator(".cart-multi")).toHaveText("再加 1 件 · 第二件半价");
  await fits(buyer, "a cart one short of a 多件优惠");
  await cart.getByRole("button", { name: "增加 土鸡蛋 30 枚" }).click();
  await expect(cart.locator(".cart-multi-got")).toHaveText("第二件半价 · 省 $6.75");
  await expect(cart.locator(".cart-line .cart-amount")).toHaveText("$27.00");
  await expect(cart.getByRole("button", { name: /去结算/ })).toHaveText("去结算 · $20.25");
  await cart.getByRole("button", { name: /去结算/ }).click();
  // checkout lists it among what comes off, and the order keeps it
  await expect(buyer.locator(".sums-saved")).toHaveText(/第二件半价（土鸡蛋 30 枚）\s*−\$6\.75/);
  await expect(buyer.locator(".sums-total dd")).toHaveText("$20.25");
  await buyer.locator(".choice").first().click();
  await buyer.locator('[name="name"]').fill("王阿姨");
  await buyer.locator('[name="phone"]').fill("604-555-0166");
  await buyer.getByRole("button", { name: "提交订单 · $20.25" }).click();
  await expect(buyer).toHaveURL(ORDER_URL);
  await expect(buyer.locator(".sums-saved")).toHaveText(/第二件半价（土鸡蛋 30 枚）\s*−\$6\.75/);
});

test("a good's pictures: the merchant adds more after its first; buyers swipe through them in its details, which one of how many on the corner", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader });
  // (three pictures, each its own: a color drawn on the phone)
  const picture = async (color: string) =>
    Buffer.from(
      await page.evaluate((fill) => {
        const canvas = document.createElement("canvas");
        canvas.width = 600;
        canvas.height = 400;
        const pen = canvas.getContext("2d")!;
        pen.fillStyle = fill;
        pen.fillRect(0, 0, 600, 400);
        return canvas.toDataURL("image/png").split(",")[1];
      }, color),
      "base64",
    );
  await page.goto(`/tuan/my/t/${id}/edit`);
  await row(page, "五常大米 10kg").click();
  await expect(field(page, "item-more-photo"), "more pictures come after a first").toHaveCount(0);
  await field(page, "item-photo").setInputFiles({ name: "red.png", mimeType: "image/png", buffer: await picture("#d33") });
  await expect(page.locator(".sheet .photo-preview")).toHaveAttribute("src", /\/tuan\/img\//);
  await field(page, "item-more-photo").setInputFiles({ name: "green.png", mimeType: "image/png", buffer: await picture("#3a3") });
  await expect(page.locator(".sheet .album-pic")).toHaveCount(1);
  await field(page, "item-more-photo").setInputFiles({ name: "blue.png", mimeType: "image/png", buffer: await picture("#33d") });
  await expect(page.locator(".sheet .album-pic")).toHaveCount(2);
  await done(page).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  // buyers: its details swipe through all three
  const rice = (await offerOf(request, id)).items.find((item) => item.name === "五常大米 10kg")!;
  expect(rice.photos).toHaveLength(2);
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}?item=${rice.id}`);
  await expect(buyer.locator(".sheet .gallery-slide")).toHaveCount(3);
  await expect(buyer.locator(".sheet .gallery-count")).toHaveText("1/3");
  await expect(buyer.locator(".sheet .gallery-slide .look-photo").nth(1)).toHaveAttribute("alt", "五常大米 10kg，第 2 张，共 3 张");
  await buyer.locator(".sheet .gallery-track").evaluate((track) => track.scrollTo({ left: track.clientWidth, behavior: "instant" }));
  await expect(buyer.locator(".sheet .gallery-count")).toHaveText("2/3");
  await fits(buyer, "a good's details with three pictures");
});

test("a good's own page: its price, options and what buyers say; added there it's in its shop's cart, and its link can be sent on", async ({ browser, request, baseURL }) => {
  const { slug, name } = await shopOnly(request);
  // a shop's own goods, a necklace in two lengths first
  const made = await request.post(`/tuan/api/my/shops/${slug}/store`, { headers: as(SESSION.leader), data: {} });
  const { id } = (await made.json()) as Made;
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as MyOfferDoc;
  const sample = offerDoc(Date.now() + DAY);
  const items = [{ section: "首饰", name: "淡水珍珠项链", variant: "40cm", detail: "手工串珠\n每条附收纳袋", price: 5800, compareAt: 6800, unit: "each" }, { section: "首饰", name: "淡水珍珠项链", variant: "45cm", price: 6200, unit: "each" }, ...sample.items];
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { ...sample, items, title: doc.offer.title, open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  const [short, long] = (await offerOf(request, id)).items;
  // what a buyer who had the long one said
  const placed = await order(request, id, { name: "王小美", phone: "604 555 0101" }, [], { lines: [{ itemId: long.id, qty: 1000 }] });
  await request.post(`/tuan/api/my/orders/${placed.order.code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } });
  const said = await request.post(`/tuan/api/orders/${placed.order.code}/review`, { headers: { [TAIL_HEADER]: "0101" }, data: { stars: 5, words: "长度刚好" } });
  expect(said.ok(), await said.text()).toBe(true);

  const buyer = await phone(browser);
  await catchCopies(buyer);
  // (a phone that can't share by itself: its link is copied)
  await buyer.addInitScript(() => Object.defineProperty(navigator, "share", { configurable: true, value: undefined }));
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.locator(".goods .good", { hasText: "淡水珍珠项链" }).click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${id}/${short.id}$`));
  await expect(buyer).toHaveTitle(`淡水珍珠项链 · 40cm · ${name} · 温村好物`);
  await expect(buyer.locator(".detail-name")).toHaveText("淡水珍珠项链");
  await expect(buyer.locator(".detail-price strong")).toHaveText("$58.00");
  await expect(buyer.locator(".detail-price .was")).toHaveText("原价 $68.00");
  await expect(buyer.locator(".detail-info .offer-note")).toContainText("每条附收纳袋");
  await expect(buyer.locator(".detail-by")).toContainText(name);
  await expect(buyer.locator(".detail-meta .rating")).toHaveText("1 条评价");
  await expect(buyer.locator("#good-reviews .review-words")).toHaveText("长度刚好");
  // the other length: chosen, its price, and the address follows it
  await buyer.getByRole("radio", { name: "45cm" }).click();
  await expect(buyer.locator(".detail-price strong")).toHaveText("$62.00");
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${id}/${long.id}$`));
  // into the cart from the bar along the bottom; then its amount changes here
  await buyer.locator(".dock").getByRole("button", { name: "加入 · $62.00" }).click();
  await expect(buyer.locator(".dock-count")).toHaveText("1 件");
  await buyer.locator(".detail-buy").getByRole("button", { name: "增加 淡水珍珠项链 · 45cm" }).click();
  await expect(buyer.locator(".dock-total")).toHaveText("$124.00");
  // the rest of the shop's goods along the foot, each to its own page
  const eggs = (await offerOf(request, id)).items.find((item) => item.name === "土鸡蛋 30 枚")!;
  await expect(buyer.locator(".detail-more .good", { hasText: "土鸡蛋 30 枚" })).toHaveAttribute("href", `/tuan/t/${id}/${eggs.id}`);
  // its link, to send on
  await buyer.getByRole("button", { name: "分享" }).click();
  await buyer.getByRole("dialog", { name: "分享给朋友" }).getByRole("button", { name: "复制链接" }).click();
  expect(await copied(buyer)).toBe(`${baseURL}/tuan/t/${id}/${long.id}`);
  await buyer.keyboard.press("Escape");
  await expect(buyer.locator(".sheet")).toHaveCount(0);
  await fits(buyer, "a good's own page");
  // checkout from here; back is the good again
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.locator(".bar-brand")).toHaveText("确认订单");
  await buyer.goBack();
  await expect(buyer.locator(".detail-name")).toHaveText("淡水珍珠项链");
  // the shop's page has the same cart
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".dock-count")).toHaveText("2 件");
  // a good that's gone: where to look instead
  await buyer.goto(`/tuan/t/${id}/zzzzzzzzzz`);
  await expect(buyer.locator("h1")).toHaveText("这样商品没有了");
  await expect(buyer.getByRole("link", { name: "去店里看看" })).toHaveAttribute("href", `/tuan/s/${slug}`);
});

test("prices and stock together: the merchant changes them in one list, what's wrong is said, and the group buy keeps them", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 2000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await page.getByRole("button", { name: "一起改价钱和库存" }).click();
  await expect(page.locator(".sheet .bulk-row")).toHaveCount(5);
  await field(page, "bulk-price-0").fill("36");
  await expect(field(page, "bulk-stock-0"), "forty there were, and two ordered").toHaveValue("38");
  await field(page, "bulk-stock-0").fill("1.5");
  await field(page, "bulk-price-3").fill("12.5");
  await done(page).click();
  await expect(page.locator(".sheet .problem")).toHaveText("要写整数。");
  await field(page, "bulk-stock-0").fill("30");
  await fits(page, "every price and stock in one list");
  await done(page).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(row(page, "五常大米 10kg")).toContainText("$36.00");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  const items = (await offerOf(request, id)).items;
  expect(items.map((item) => [item.name, item.price])).toEqual([["五常大米 10kg", 3600], ["东北珍珠米 15lb", 2250], ["黄小米 2lb", 880], ["土鸡蛋 30 枚", 1250], ["手切羊肉片", 1699]]);
  // (30 there now, whatever's been ordered)
  expect(items[0].left).toBe(30_000);
});

test("everything up or down together: by so many percent, one part of the shop by another, one typed by hand left as it is", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await page.getByRole("button", { name: "一起改价钱和库存" }).click();
  const [sheet, prices] = [page.locator(".sheet"), page.locator('[name^="bulk-price-"]')];
  const now = () => prices.evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
  const before = await now();
  expect(before).toEqual(["38", "22.50", "8.80", "9.50", "16.99"]);
  const by = (name: string) => sheet.getByRole("button", { name, exact: true });
  await by("+5%").click();
  expect(await now()).toEqual(["40", "23.50", "9.20", "10", "17.99"]);
  await expect(sheet.locator(".bulk-row").first()).toContainText("原来 $38.00");
  await fits(page, "every price up together");
  expect((await new AxeBuilder({ page }).include(".sheet").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((one) => one.id)).toEqual([]);
  // the same again puts them back; one's own number, down; what's typed by hand stays
  await by("+5%").click();
  expect(await now()).toEqual(before);
  await field(page, "bulk-price-0").fill("39");
  await by("自己填").click();
  await field(page, "raise-own").fill("-7");
  expect(await now()).toEqual(["39", "21", "8.20", "8.75", "15.99"]);
  // one part of the shop by another
  await field(page, "raise-part").selectOption({ index: 1 });
  await by("+10%").click();
  const mixed = await now();
  expect(mixed[0]).toBe("39");
  expect(mixed.slice(1)).not.toEqual(["21", "8.20", "8.75", "15.99"]);
  await done(page).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  expect((await offerOf(request, id)).items.map((item) => item.price)).toEqual(mixed.map((price) => Math.round(Number(price) * 100)));
});

test("goods kept on a phone: a heart on a good's page, 我的 lists them as they are now, cheaper ones said so, gone ones cleared", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const items = (await offerOf(request, id)).items;
  const rice = items.find((item) => item.name === "五常大米 10kg")!;
  const eggs = items.find((item) => item.name === "土鸡蛋 30 枚")!;
  const buyer = await phone(browser);
  for (const good of [rice, eggs]) {
    await buyer.goto(`/tuan/t/${id}/${good.id}`);
    const heart = buyer.getByRole("button", { name: `收藏这样商品：${good.name}` });
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
  }
  await buyer.goto("/tuan/me");
  const kept = buyer.locator("section[aria-labelledby='me-goods']");
  await expect(kept.locator(".good-name")).toHaveText(["土鸡蛋 30 枚", "五常大米 10kg"]);
  // 收藏提醒: told when one costs less, goes on sale or is back (an iPhone, once the app is on its home screen)
  await expect(kept.locator(".me-notify-line")).toHaveText("降价、特价或补货时通知你");
  await kept.getByRole("button", { name: "收藏提醒" }).click();
  await taught(buyer);
  // the merchant: the rice cheaper, the eggs taken off
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as MyOfferDoc;
  const goods = doc.items.filter((item) => item.id !== eggs.id).map(({ used: _used, sold: _sold, ...item }) => (item.id === rice.id ? { ...item, price: 3200 } : item));
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items: goods, points: doc.points.map(({ used: _used, ...point }) => point), rules: doc.rules.map(({ used: _used, ...rule }) => rule), deals: doc.deals } });
  expect(saved.ok(), await saved.text()).toBe(true);
  await buyer.reload();
  await expect(kept.locator(".good-name")).toHaveText(["五常大米 10kg"]);
  await expect(kept.locator(".good-note")).toHaveText("比收藏时便宜 $6.00");
  await expect(kept.locator(".hint")).toContainText("有 1 样收藏的商品已经下架了。");
  await fits(buyer, "我的 with kept goods");
  await kept.getByRole("button", { name: "清掉" }).click();
  await expect(kept.locator(".hint")).toHaveCount(0);
  // its own page says so too; let go there, it's gone from 我的
  await kept.locator(".good").click();
  await expect(buyer.locator(".detail-info .save-nudge")).toHaveText("比收藏时便宜 $6.00");
  await buyer.getByRole("button", { name: "收藏这样商品：五常大米 10kg" }).click();
  await buyer.goto("/tuan/me");
  await expect(kept).toHaveCount(0);
});

test("补货和上新: 我的 says what's new at a shop kept (its goods put up this week, its new group buys) and a kept good back in stock", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const items = (await offerOf(request, id)).items;
  const eggs = items.find((item) => item.name === "土鸡蛋 30 枚")!;
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.getByRole("button", { name: `收藏 ${name}` }).click();
  await buyer.goto(`/tuan/t/${id}/${eggs.id}`);
  await buyer.getByRole("button", { name: `收藏这样商品：${eggs.name}` }).click();

  // the merchant: the eggs run out
  const auth = as(SESSION.leader);
  const save = async (stock: number) => {
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: auth })).json()) as MyOfferDoc;
    const goods = doc.items.map(({ used: _used, sold: _sold, ...item }) => (item.id === eggs.id ? { ...item, stock } : item));
    const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: auth, data: { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items: goods, points: doc.points.map(({ used: _used, ...point }) => point), rules: doc.rules.map(({ used: _used, ...rule }) => rule), deals: doc.deals } });
    expect(saved.ok(), await saved.text()).toBe(true);
  };
  await save(0);
  await buyer.goto("/tuan/me");
  const kept = buyer.locator("section[aria-labelledby='me-goods']");
  await expect(kept.locator(".good-out")).toHaveCount(1);
  await expect(kept.locator(".item-tag-back")).toHaveCount(0);
  // …and come back: 到货了, in green
  await save(10_000);
  await buyer.reload();
  await expect(kept.locator(".item-tag-back")).toHaveText("到货了");

  // the shop kept: its goods put up this week, in a row under its name
  const news = buyer.locator("section[aria-labelledby='me-news']");
  await expect(news.locator(".home-title")).toHaveText("收藏的店上新了");
  const card = news.locator(".news-shop");
  await expect(card.locator(".news-who strong")).toHaveText(name);
  await expect(card.locator(".news-who .hint")).toHaveText(`上新 ${items.length} 样`);
  await expect(card.locator(".good-name").first()).toBeVisible();
  await fits(buyer, "我的 with what's new");
  // 上新提醒 under the shops kept: told when one starts a group buy or adds something (an iPhone, once the app is on its home screen)
  const shops = buyer.locator("section[aria-labelledby='me-kept']");
  await expect(shops.locator(".me-notify-line")).toHaveText("开新团或上新时通知你");
  await shops.getByRole("button", { name: "上新提醒" }).click();
  await taught(buyer);
  await card.locator(".news-head").click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/s/${slug}$`));
});

test("满减 and codes: the merchant sets them in the editor; buyers see the 满减, use a code at checkout, and their order says what came off", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}/edit`);
  // a 满减: what comes off has to be less than what it needs
  await unfold(merchant, "满减和优惠码");
  await merchant.getByRole("button", { name: "加一档满减" }).click();
  await field(merchant, "spend-min").fill("50");
  await field(merchant, "spend-off").fill("50");
  await done(merchant).click();
  await expect(merchant.locator(".sheet .problem")).toHaveText("减的钱要比满的钱少。");
  await field(merchant, "spend-off").fill("5");
  await done(merchant).click();
  await expect(row(merchant, "满 $50.00 减 $5.00")).toBeVisible();
  // a code: a tenth off, once a phone number
  await merchant.getByRole("button", { name: "加一个优惠码" }).click();
  await field(merchant, "code").fill("new10");
  await field(merchant, "code-by").selectOption("share");
  await field(merchant, "code-percent").fill("10");
  await merchant.locator(".sheet label.choice-tick", { hasText: "每个电话号码只能用一次" }).click();
  await fits(merchant, "a code in the editor");
  await done(merchant).click();
  await expect(row(merchant, "NEW10")).toContainText("9 折 · 已用 0 次 · 每个号码一次");
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

  // a buyer: the 满减 on the page, and in the cart what it gets and what a little more would
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".hero .perk-deal strong")).toHaveText("满 $50 减 $5");
  await buyer.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
  // (on the bar as well, while the goods are being picked)
  await expect(buyer.locator(".dock-goal")).toHaveText("再买 $12 减 $5");
  await buyer.locator(".dock-cart").click();
  await expect(buyer.locator(".sheet .save-nudge")).toHaveText("再买 $12.00 减 $5.00");
  // 凑单: the goods that fill it, the nearest above first; one tap and it's in
  const fill = buyer.locator(".sheet .fill");
  await expect(fill.locator(".fill-title")).toHaveText("凑单推荐");
  await expect(fill.locator(".fill-name").first()).toHaveText("土鸡蛋 30 枚");
  await expect(fill.locator(".fill-price").first()).toHaveText("$13.50 / 盒");
  await fits(buyer, "the cart with 凑单");
  await fill.getByRole("button", { name: "加一份 土鸡蛋 30 枚" }).click();
  await expect(buyer.locator(".sheet .save-nudge")).toHaveText("已减 $5.00");
  await expect(fill).toHaveCount(0);
  await buyer.locator(".sheet").getByRole("button", { name: "减少 土鸡蛋 30 枚" }).click();
  await buyer.locator(".sheet").getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await expect(buyer.locator(".sheet .save-nudge")).toHaveText("已减 $5.00");
  await buyer.locator(".sheet").getByRole("button", { name: "去结算 · $71.00" }).click();
  // checkout: a wrong code said so, then the code, and what each takes off
  await buyer.locator(".choice", { hasText: "温哥华西区" }).click();
  await field(buyer, "name").fill("王小美");
  await field(buyer, "phone").fill("604 555 0101");
  await field(buyer, "code").fill("nope");
  await buyer.getByRole("button", { name: "使用", exact: true }).click();
  await expect(buyer.locator(".save-code + .problem")).toHaveText("没有这个优惠码，看看是不是打错了");
  await field(buyer, "code").fill("new10");
  await field(buyer, "code").press("Enter");
  await expect(buyer.locator(".save-code .item-tag")).toHaveText("NEW10 · 9 折");
  await expect(buyer.locator(".sums .sums-saved")).toHaveText(["满减（满 $50.00 减 $5.00）−$5.00", "优惠码 NEW10（9 折）−$7.60"]);
  await expect(buyer.locator(".sums-total dd")).toHaveText("$63.40");
  await fits(buyer, "checkout with a code");
  await buyer.getByRole("button", { name: "提交订单 · $63.40" }).click();
  await expect(buyer).toHaveURL(ORDER_URL);
  await expect(buyer.locator(".sums .sums-saved")).toHaveText(["满减（满 $50.00 减 $5.00）−$5.00", "优惠码 NEW10（9 折）−$7.60"]);
  await expect(buyer.locator(".sums-total").first()).toContainText("$63.40");

  // once a phone number: the same number can't have it again
  await buyer.goto(`/tuan/t/${id}`);
  await buyer.getByRole("button", { name: "加一份 土鸡蛋 30 枚" }).click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await field(buyer, "code").fill("NEW10");
  await buyer.getByRole("button", { name: "使用", exact: true }).click();
  await expect(buyer.locator(".save-code + .problem")).toHaveText("这个电话号码已经用过这个优惠码了");

  // the merchant: what came off in the sums, and the code's use
  const sums = ((await (await request.get(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader) })).json()) as { summary: { off: number } }).summary;
  expect(sums.off).toBe(1260);
  await merchant.goto(`/tuan/my/t/${id}/edit`);
  await expect(row(merchant, "NEW10")).toContainText("已用 1 次");
});

test("coupons: a code the merchant shows is claimed with a tap on the shop's page, used at checkout by itself once the goods reach it, then used up on this phone", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}/edit`);
  await unfold(merchant, "满减和优惠码");
  await merchant.getByRole("button", { name: "加一个优惠码" }).click();
  await field(merchant, "code").fill("shop5");
  await field(merchant, "code-off").fill("5");
  await field(merchant, "code-min").fill("30");
  await merchant.locator(".sheet label.choice-tick", { hasText: "在团页上公开" }).click();
  await done(merchant).click();
  await expect(row(merchant, "SHOP5")).toContainText("公开领券");
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

  // a buyer claims it on the shop's page
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  const ticket = buyer.locator(".coupon");
  await expect(ticket.locator(".coupon-off")).toHaveText("$5");
  await expect(ticket.locator(".coupon-terms")).toHaveText("满 $30 可用");
  await ticket.getByRole("button", { name: "领取优惠券：减 $5 · 满 $30 可用" }).click();
  await expect(ticket.getByRole("button")).toHaveText("已领");
  await fits(buyer, "a coupon claimed");
  // claimed there, it's claimed on the goods' page too
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".hero .coupon-take")).toHaveText("已领");
  // checkout: under its minimum, nothing; back for more, used by itself
  await buyer.getByRole("button", { name: "加一份 土鸡蛋 30 枚" }).click();
  // the cart says how much more the coupon needs, and what would fill it (凑单)
  await buyer.locator(".dock-cart").click();
  await expect(buyer.locator(".sheet .fill .save-nudge")).toHaveText("再买 $16.50 就能用减 $5.00 的券");
  await expect(buyer.locator(".sheet .fill-name").first()).toHaveText("手切羊肉片");
  await buyer.locator(".sheet").getByRole("button", { name: "关闭" }).click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.locator(".save-code .item-tag")).toHaveCount(0);
  await buyer.getByRole("button", { name: "返回" }).click();
  await buyer.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.locator(".save-code .item-tag")).toHaveText("SHOP5 · 减 $5.00");
  await expect(buyer.getByText("已自动用上你领的券")).toBeVisible();
  await expect(buyer.locator(".sums-total dd")).toHaveText("$46.50");
  await buyer.locator(".choice", { hasText: "温哥华西区" }).click();
  await field(buyer, "name").fill("王小美");
  await field(buyer, "phone").fill("604 555 0101");
  await buyer.getByRole("button", { name: "提交订单 · $46.50" }).click();
  await expect(buyer).toHaveURL(ORDER_URL);
  await expect(buyer.locator(".sums .sums-saved")).toHaveText(["优惠码 SHOP5（减 $5.00）−$5.00"]);
  // used up on this phone: to claim again
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".coupon-take")).toHaveText("领取");
});

test("为你推荐, first on home: goods of the shops here for everybody; from this phone's orders and the shops it kept, what it may like first, each saying why", async ({ browser, request }) => {
  const at = await start(request);
  const { slug, name } = await shopOnly(request);
  const id = await storeOf(request, slug);
  // (its goods with a picture: only those stand on home for a phone that remembers nothing)
  const jpeg = { name: "rice.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const picture = ((await (await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers: as(SESSION.leader), multipart: { large: jpeg, small: jpeg } })).json()) as { id: string }).id;
  const { offer, points, rules, items } = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as MyOfferDoc;
  const pictured = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { ...offerDoc(Date.now() + DAY), title: offer.title, points, rules, items: items.map((item) => ({ ...item, photo: picture })), open: true } });
  expect(pictured.ok(), await pictured.text()).toBe(true);
  const buyer = await phone(browser);
  // a phone that remembers nothing: goods of the shops here, over the kinds and the days (T113), with no why
  await buyer.goto("/tuan/");
  await expect(buyer.locator(".home-title").first()).toHaveText("为你推荐");
  const row = buyer.locator("section[aria-labelledby='home-for-you']");
  await expect(row.locator(".good-shop", { hasText: name }).first()).toBeVisible();
  await expect(row.locator(".good-shop").filter({ hasText: " · " })).toHaveCount(0);
  expect((await buyer.locator(".home-pick").boundingBox())!.y).toBeGreaterThan((await row.boundingBox())!.y + 200);
  // (where to pick it up, picked under it, leaves it as it is)
  const was = await row.locator(".good-name").allTextContents();
  await buyer.getByRole("button", { name: "任何区域" }).click();
  await buyer.getByRole("dialog").locator(".row-btn").nth(1).click();
  await expect(buyer.getByRole("dialog")).toHaveCount(0);
  await expect(buyer.getByRole("button", { name: "任何区域" })).toHaveCount(0);
  expect(await row.locator(".good-name").allTextContents()).toEqual(was);
  await buyer.evaluate(() => localStorage.removeItem("tuan.pickup"));
  // an order from this phone (as the order page remembers it), and a shop kept with its heart
  const placed = (await order(request, at.id, { name: "王小美", phone: "604 555 0131" }, [["五常大米 10kg", 1000]])).order;
  await buyer.evaluate((mine) => localStorage.setItem("tuan.orders", JSON.stringify([mine])), { code: placed.code, tail: "0131", offerId: at.id, title: "本周大米团", shop: "大米团（测试）", at: Date.now() });
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.getByRole("button", { name: `收藏 ${name}` }).click();
  await buyer.goto("/tuan/");
  const liked = buyer.locator("section[aria-labelledby='home-for-you']");
  await expect(liked.locator(".home-title")).toHaveText("为你推荐");
  // the rice bought before first; then the new goods at the shops it knows, four a shop
  await expect(liked.locator(".good-name").first()).toHaveText("五常大米 10kg");
  await expect(liked.locator(".good-shop").first()).toHaveText("大米团（测试） · 你买过");
  await expect(liked.locator(".good-shop").filter({ hasText: `${name} · 新品` })).toHaveCount(4);
  await fits(buyer, "home with 为你推荐");
  // a tap: the good's page
  await liked.locator("a.good").first().click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${at.id}/`));
});

test("我的券: the coupons claimed on this phone, each to use where it's from; one that can't be used any more says why, and is cleared", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const id = await storeOf(request, slug);
  // two coupons shown on the shop's page: $5 off $30, and $3 off anything, for one order only
  const auth = as(SESSION.leader);
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: auth })).json()) as MyOfferDoc;
  const strip = <T extends { used?: boolean; sold?: number }>({ used, sold, ...rest }: T) => rest;
  const deals = [
    { kind: "code", code: "SHOP5", off: 500, percent: 0, min: 3000, uses: null, once: false, shown: true },
    { kind: "code", code: "ONE3", off: 300, percent: 0, min: 0, uses: 1, once: false, shown: true },
  ];
  const body = { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items: doc.items.map(strip), points: doc.points.map(strip), rules: doc.rules.map(strip), deals };
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: auth, data: body });
  expect(saved.ok(), await saved.text()).toBe(true);

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.getByRole("button", { name: "领取优惠券：减 $5 · 满 $30 可用" }).click();
  await buyer.getByRole("button", { name: "领取优惠券：减 $3 · 无门槛" }).click();
  // nothing claimed yet on another phone: no 我的券 there
  const other = await phone(browser);
  await other.goto("/tuan/me");
  await expect(other.locator("#me-orders")).toBeVisible();
  await expect(other.locator("#me-coupons")).toHaveCount(0);
  // the $3 one used up by someone else's order
  await order(request, id, { name: "李先生", phone: "604-555-0188" }, [["土鸡蛋", 1000]], { code: "ONE3" });

  await buyer.goto("/tuan/me");
  const wallet = buyer.locator("section[aria-labelledby='me-coupons']");
  await expect(wallet.locator(".home-title")).toHaveText("我的券1");
  const tickets = wallet.locator(".coupon");
  await expect(tickets).toHaveCount(2);
  await expect(tickets.nth(0).locator(".coupon-off")).toHaveText("$5");
  await expect(tickets.nth(0).locator(".coupon-where")).toHaveText(name);
  await expect(tickets.nth(1)).toHaveClass(/coupon-gone/);
  await expect(tickets.nth(1).locator(".coupon-take")).toHaveText("已抢光");
  await fits(buyer, "我的 with its coupons");
  // the one that can't be used: cleared
  await expect(wallet.locator(".hint")).toContainText("有 1 张券已经用不了了。");
  await wallet.getByRole("button", { name: "清掉" }).click();
  await expect(tickets).toHaveCount(1);
  await expect(wallet.locator(".hint")).toHaveCount(0);
  // used where it's from: the shop's page, claimed there
  await wallet.getByRole("link", { name: `去使用优惠券：减 $5 · 满 $30 可用，${name}` }).click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/s/${slug}$`));
  await expect(buyer.locator(".coupon", { hasText: "$5" }).locator(".coupon-take")).toHaveText("已领");
});

test("the app's four places along the bottom: home, 商家, the carts on this phone, and 我的 with its orders, kept shops and reviews", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const buyer = await phone(browser);
  // something in the cart, the shop kept
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.locator(".good-cell", { hasText: "五常大米 10kg" }).first().getByRole("button", { name: "加一袋 五常大米 10kg" }).click();
  await buyer.locator(".shop-title").getByRole("button", { name: `收藏 ${name}` }).click();
  // (a shop's page has its cart bar at the bottom, not the tabs)
  await expect(buyer.locator(".tabbar")).toHaveCount(0);
  await buyer.goto("/tuan/");
  const tabs = buyer.locator(".tabbar");
  await expect(tabs.getByRole("link")).toHaveText(["首页", "商家", /购物车/, "我的"]);
  await expect(tabs.getByRole("link", { name: "首页" })).toHaveAttribute("aria-current", "page");
  await expect(tabs.locator(".tabbar-badge")).toHaveText("1");
  await fits(buyer, "home with its tabs");

  // the carts: what each holds and comes to, the way to checkout, and to empty it
  await tabs.getByRole("link", { name: /^购物车/ }).click();
  await expect(buyer).toHaveURL(/\/tuan\/cart$/);
  await expect(buyer.locator(".me-cart")).toHaveCount(1);
  await expect(buyer.locator(".me-cart")).toContainText(name);
  // (each line with its picture, its price and how many, changed right there: T79)
  const line = buyer.locator(".me-cart .cart-line", { hasText: "五常大米 10kg" });
  await expect(line.locator(".step-n")).toHaveText("1");
  await expect(line.locator(".cart-amount")).toHaveText("$38.00");
  await line.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await expect(line.locator(".cart-amount")).toHaveText("$76.00");
  await line.getByRole("button", { name: "减少 五常大米 10kg" }).click();
  await expect(line.locator(".cart-amount")).toHaveText("$38.00");
  await fits(buyer, "the carts");
  await buyer.locator(".me-cart").getByRole("link", { name: "去结算" }).click();
  await expect(buyer.locator(".bar-brand")).toHaveText("确认订单");
  await buyer.goto("/tuan/cart");
  await buyer.locator(".me-cart").getByRole("button", { name: "清空" }).click();
  await expect(buyer.getByText("购物车是空的。")).toBeVisible();
  // emptied by mistake: back as it was; then emptied for good
  await buyer.locator(".toast").getByRole("button", { name: "撤销" }).click();
  await expect(line.locator(".step-n")).toHaveText("1");
  await buyer.locator(".me-cart").getByRole("button", { name: "清空" }).click();
  await expect(buyer.getByText("购物车是空的。")).toBeVisible();
  await expect(buyer.locator(".tabbar-badge")).toHaveCount(0);

  // 我的: an order remembered on this phone, where it stands; in hands, to review; then the review
  const code = (await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]])).order.code;
  // (as its page remembers it once opened with its last four)
  await buyer.evaluate((mine) => localStorage.setItem("tuan.orders", JSON.stringify([mine])), { code, tail: "0101", offerId: id, title: "店里的商品", shop: name, at: Date.now() });
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket", { hasText: code })).toContainText("等商家确认");
  // an order under way: a bell to be told of them all as they move (an iPhone, once the app is on its home screen)
  const orders = buyer.locator("section[aria-labelledby='me-orders']");
  await expect(orders.locator(".me-notify-line")).toHaveText("订单有变化时，手机锁着也通知你");
  await orders.locator(".me-notify").getByRole("button", { name: "订单通知" }).click();
  await taught(buyer);
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  await buyer.reload();
  // (none under way: no bell for the orders)
  await expect(orders.locator(".me-notify")).toHaveCount(0);
  // in the list of the ones before, to review
  await expect(buyer.locator(".mine-ticket")).toHaveCount(0);
  await expect(buyer.locator(".me-past > li")).toHaveCount(1);
  await expect(buyer.locator(".me-past .me-order", { hasText: code })).toContainText("待评价");
  await expect(buyer.locator(".kept-name")).toHaveText([name]);
  await fits(buyer, "我的");
  await buyer.getByRole("link", { name: "去评价" }).click();
  await buyer.getByRole("radio", { name: "5 星" }).check();
  await buyer.getByRole("button", { name: "发表评价" }).click();
  await expect(buyer.getByRole("heading", { name: "谢谢你的评价" })).toBeVisible();
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".me-order", { hasText: code }).first()).toContainText("已完成");
  await expect(buyer.locator("#me-reviews")).toBeVisible();
  await expect(buyer.locator(".me-orders").last().locator(".stars")).toHaveAttribute("aria-label", "5 星");
});

test("a good in a few kinds: the merchant writes one option, then the next from it; buyers see one good, choose and add", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await field(page, "title").fill("手作项链");
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("淡水珍珠项链");
  await field(page, "item-price").fill("58");
  await unfold(page, "款式");
  // the next kind needs this one to have an option first
  await page.getByRole("button", { name: "再加一种规格" }).click();
  await expect(page.locator(".sheet .problem")).toHaveText("先给这一种写个规格，比如 40cm。");
  await field(page, "item-variant").fill("40cm");
  await page.getByRole("button", { name: "再加一种规格" }).click();
  // the next one is written from it, all but its option
  await expect(field(page, "item-variant")).toHaveValue("");
  await expect(field(page, "item-variant")).toBeFocused();
  await expect(field(page, "item-name")).toHaveValue("淡水珍珠项链");
  await expect(field(page, "item-price")).toHaveValue("58");
  await field(page, "item-variant").fill("45cm");
  await field(page, "item-price").fill("62");
  await done(page).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator(".row-btn")).toHaveCount(2);
  await expect(row(page, "淡水珍珠项链 · 40cm")).toContainText("$58.00");
  await expect(row(page, "淡水珍珠项链 · 45cm")).toContainText("$62.00");
  await nextStep(page);
  await field(page, "point-name").fill("本拿比工作室");
  await putUp(page);
  const id = ID.exec(page.url())?.[1] ?? "";

  // a buyer: one good, its kinds to choose from, the cart naming the one chosen
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  const good = buyer.locator(".item", { hasText: "淡水珍珠项链" });
  await expect(good).toHaveCount(1);
  await expect(good.getByRole("radio")).toHaveText(["40cm", "45cm"]);
  await expect(good.getByRole("radio", { name: "40cm" })).toHaveAttribute("aria-checked", "true");
  await good.getByRole("radio", { name: "45cm" }).click();
  await expect(good.locator(".item-price strong")).toHaveText("$62.00");
  await good.getByRole("button", { name: "加一份 淡水珍珠项链 · 45cm" }).click();
  await expect(good.getByRole("radio", { name: "45cm 1" })).toBeVisible();
  await fits(buyer, "a good's kinds");
  await buyer.locator(".dock-cart").click();
  await expect(buyer.locator(".cart-name")).toHaveText(["淡水珍珠项链 · 45cm"]);
});

test("sending by post: the merchant adds a way of posting; a buyer picks it and gives a whole address; the order goes by post, and its tracking number reaches the buyer", async ({ browser, request, baseURL }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await field(page, "title").fill("手作项链 · 可邮寄");
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("淡水珍珠项链");
  await field(page, "item-price").fill("58");
  await done(page).click();
  await nextStep(page);
  await field(page, "point-name").fill("本拿比工作室");
  // a way of posting: its own words, the same parts as an area
  await page.getByRole("button", { name: "加邮寄方式" }).click();
  await expect(page.locator(".sheet h2")).toHaveText("加邮寄方式");
  await field(page, "rule-label").fill("全加拿大");
  await field(page, "rule-fee").fill("15");
  await field(page, "rule-hours").fill("下单后 3 天内寄出");
  await done(page).click();
  await expect(row(page, "邮寄 · 全加拿大")).toContainText("$15.00");
  await putUp(page);
  const id = ID.exec(page.url())?.[1] ?? "";

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".slip-where")).toHaveText(/\s· 可邮寄$/);
  await buyer.getByRole("button", { name: "加一份 淡水珍珠项链" }).click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await buyer.getByRole("button", { name: "邮寄" }).click();
  // the only way of posting is chosen already; a mailing address needs its postal code
  await expect(buyer.locator(".choice input")).toBeChecked();
  await expect(buyer.locator(".sums div")).toHaveText(["商品$58.00", "邮费$15.00", "合计$73.00"]);
  await buyer.fill('input[name="name"]', "Amy");
  await buyer.fill('input[name="phone"]', "403-555-0123");
  await buyer.fill('textarea[name="address"]', "1200 Main St, Calgary AB");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer.locator(".problem")).toHaveText(["请把邮编写上，比如 V5K 0A1"]);
  await buyer.fill('textarea[name="address"]', "1200 Main St, Calgary AB T2P 1J9");
  await buyer.getByRole("button", { name: "提交订单 · $73.00" }).click();
  await expect(buyer).toHaveURL(/\/tuan\/o\/[2-9A-HJKMNP-Z]{6}$/);
  await expect(buyer.getByRole("heading", { name: "邮寄 · 全加拿大" })).toBeVisible();
  await fits(buyer, "an order sent by post");

  // the merchant: an order sent by post; its tracking number written marks it sent
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  const card = page.locator(".orders > li").first();
  await expect(card.getByRole("heading", { name: "邮寄 · 全加拿大" })).toBeVisible();
  await expect(card.getByRole("button", { name: "先寄出，稍后收款" })).toBeVisible();
  await card.getByRole("button", { name: "填快递单号" }).click();
  await expect(page.getByRole("dialog", { name: "Amy 的快递单号" })).toBeVisible();
  await page.fill('input[name="track"]', "加拿大邮政 7012 3456 7890 1234");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(card.getByText("快递单号：加拿大邮政 7012 3456 7890 1234")).toBeVisible();
  await expect(card.getByText("已寄出", { exact: true })).toBeVisible();
  // a note to send its buyer
  await card.getByRole("button", { name: "复制寄出通知" }).click();
  const code = /\/tuan\/o\/([2-9A-HJKMNP-Z]{6})$/.exec(buyer.url())?.[1] ?? "";
  expect(await copied(page)).toBe(`【${name}】你的订单 ${code} 已寄出，快递单号：加拿大邮政 7012 3456 7890 1234\n订单页：${baseURL}/tuan/o/${code}`);
  await fits(page, "an order with its tracking number");
  await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "分拣单" }).click();
  await expect(page.getByRole("heading", { name: "邮寄 · 全加拿大" })).toBeVisible();

  // the buyer sees it on their order's page, to copy
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "快递单号" })).toBeVisible();
  await expect(buyer.getByText("加拿大邮政 7012 3456 7890 1234")).toBeVisible();
  await expect(buyer.getByRole("button", { name: "复制单号" })).toBeVisible();
});

test("定时开团: the merchant sets a time for a group buy to open; buyers see it's coming with its goods and prices and can't order yet; it opens by itself at its time, or when the merchant opens it early", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const lead = as(SESSION.leader);
  const made = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: lead, data: { ...offerDoc(Date.now() + DAY), title: "周六草莓团", open: false } });
  expect(made.status(), await made.text()).toBe(201);
  const { id } = (await made.json()) as Made;

  // the editor: a tick turns the time on (tomorrow at ten, or the next hour when it closes before that)
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}/edit`);
  await expect(field(page, "opens")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "开始接单" })).toBeVisible();
  await page.locator("label.choice", { hasText: "定时开团" }).click();
  await expect(field(page, "opens")).toHaveValue(/^\d{4}-\d{2}-\d{2}T\d{2}:00$/);
  // a time past its closing is said in words
  await field(page, "opens").fill(toField(Date.now() + 2 * DAY));
  await page.getByRole("button", { name: "发布预告，到点开团" }).click();
  await expect(page.locator(".problem")).toHaveText("开团时间要在现在以后、截单时间之前。");
  const opensAt = Math.ceil((Date.now() + 2 * 3_600_000) / 60_000) * 60_000;
  await field(page, "opens").fill(toField(opensAt));
  await fits(page, "the editor with an opening time");
  await page.getByRole("button", { name: "发布预告，到点开团" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  expect((await offerOf(request, id)).offer).toMatchObject({ state: "soon", opensAt });

  // its merchant's page: about to open, when, that it opens by itself, and the way to open it now
  const clock = vancouverClock(opensAt).slice(11);
  await expect(page.locator(".hero .state")).toHaveText(new RegExp(`^即将开团 · .* ${clock} 开团$`));
  await expect(page.locator(".hero")).toContainText("到点自己开团。买家现在能看到商品和价格，还不能下单。");
  await expect(page.getByRole("button", { name: "现在就开团" })).toBeVisible();
  await fits(page, "a merchant's group buy about to open");
  // (the text for a group chat says when it opens, above when it closes)
  await page.getByRole("button", { name: "复制接龙文案" }).click();
  const message = ((await copied(page)) ?? "").split("\n");
  expect(message).toContain("【" + (await offerOf(request, id)).shop.name + "】周六草莓团");
  expect(message.slice(1, 3)).toEqual([expect.stringMatching(new RegExp(`^开团：.* ${clock}（到点才能下单，可以先点链接设提醒）$`)), expect.stringMatching(/前下单$/)]);
  await page.goto("/tuan/my");
  await expect(page.locator(".wb-lists li", { hasText: "周六草莓团" })).toContainText(`${clock} 开团`);

  // a buyer: when it opens and how long that is, the goods and prices, nothing to add, the two ways to be reminded
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".opening-when")).toHaveText(new RegExp(` ${clock} 开团$`));
  await expect(buyer.locator(".opening-left")).toHaveText(/^还有 (1 小时 \d+ 分钟|2 小时)$/);
  await expect(buyer.locator(".opening-line")).toHaveText("还没开始接单，可以先看看商品和价格。到点这一页会自己打开。");
  await expect(buyer.locator(".item", { hasText: "五常大米 10kg" }).locator(".item-price")).toContainText("$38.00");
  await expect(buyer.locator(".item")).toHaveCount(5);
  await expect(buyer.locator(".add")).toHaveCount(0);
  await expect(buyer.locator(".dock")).toHaveCount(0);
  await expect(buyer.getByRole("link", { name: "加到日历" })).toHaveAttribute("href", `/tuan/api/offers/${id}/opens.ics?lang=zh`);
  // (the bell: an iPhone is told once the app is on its home screen, and this one's in Safari)
  const remind = buyer.getByRole("button", { name: "开团提醒我" });
  await expect(remind).toHaveAttribute("aria-pressed", "false");
  await remind.click();
  await taught(buyer);
  await fits(buyer, "a group buy about to open");
  // a good's own sheet has nothing to add either
  await buyer.locator(".item", { hasText: "五常大米 10kg" }).locator(".item-open").click();
  await expect(buyer.locator(".sheet")).toBeVisible();
  await expect(buyer.locator(".sheet").getByRole("button", { name: /加入/ })).toHaveCount(0);
  // its shop's page lists it as coming, and the calendar file is the opening
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".buy", { hasText: "周六草莓团" }).locator(".buy-soon")).toHaveText(new RegExp(` ${clock} 开团$`));
  const file = await request.get(`/tuan/api/offers/${id}/opens.ics?lang=zh`);
  expect(file.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  expect(await file.text()).toContain(`DTSTART:${new Date(opensAt).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`);

  // inside WeChat, which can do neither: how to get a reminder, in words
  const wechat = await phone(browser, { userAgent: WECHAT });
  await wechat.goto(`/tuan/t/${id}`);
  await expect(wechat.locator(".opening-when")).toBeVisible();
  await expect(wechat.locator(".opening-acts")).toHaveCount(0);
  await expect(wechat.locator(".opening-line")).toHaveText(/tap ··· at the top right and choose Open in Browser\.$|点右上角的「…」，选「在浏览器打开」。$/);

  // the merchant opens it now: asked first, then it takes orders
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "现在就开团" }).click();
  await expect(page.locator(".sheet")).toContainText("现在开始接单");
  await fits(page, "asking whether to open it now");
  await page.locator(".sheet").getByRole("button", { name: "开团", exact: true }).click();
  await expect(page.locator(".hero .state")).toHaveText(/^接单中 · /);
  await expect(page.getByRole("button", { name: "现在就开团" })).toHaveCount(0);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".opening")).toHaveCount(0);
  await expect(buyer.locator(".add").first()).toBeVisible();
  // once open, its editor says when it opened and no longer offers the time
  await page.goto(`/tuan/my/t/${id}/edit`);
  await expect(page.getByText(/^已经在 .* 开团。$/)).toBeVisible();
  await expect(page.locator("label.choice", { hasText: "定时开团" })).toHaveCount(0);

  // one a few seconds from its time: the page counts down by the second, then opens by itself and says so
  const next = await start(request, { opensAt: Date.now() + 6000, title: "马上开的团" });
  const waiting = await phone(browser);
  await waiting.goto(next.url);
  await expect(waiting.locator(".opening-left")).toHaveText(/^还有 0:0\d$/);
  await expect(waiting.locator(".add")).toHaveCount(0);
  await expect(waiting.locator(".add").first()).toBeVisible({ timeout: 15_000 });
  await expect(waiting.locator(".opening")).toHaveCount(0);
  await expect(waiting.locator(".toast")).toHaveText("开团了，可以下单了。");
  await expect(waiting.locator(".hero .state")).toHaveText(/^截单 /);
});

test("定时开团 on home: a group buy put up ahead is a ticket after those open now, and says when it opens", async ({ browser, request }) => {
  // (home shows the soonest to open first, only so many: this one opens before the others these tests put up)
  const opensAt = Math.ceil((Date.now() + 20 * 60_000) / 60_000) * 60_000;
  const at = await start(request, { opensAt, title: `周六草莓团 ${Math.random().toString(36).slice(2, 7)}` });
  const title = (await offerOf(request, at.id)).offer.title;
  const buyer = await phone(browser);
  await buyer.goto("/tuan/");
  const card = buyer.locator(".deck > li", { hasText: title });
  await expect(card.locator(".badge").first()).toHaveText("即将开团");
  await expect(card.locator(".stub-fact").first()).toHaveText(new RegExp(`^开团.+ ${vancouverClock(opensAt).slice(11)}$`));
  // (none of a real shop's that's open now comes after it; 示例店's come last, open or not)
  expect(await buyer.locator(".deck > li:not(:has(.demo-chip))").evaluateAll((all) => all.map((one) => one.textContent!.includes("即将开团")).join())).toMatch(/^(false,)*(true,?)+$/);
  await card.scrollIntoViewIfNeeded();
  await fits(buyer, "home with a group buy about to open");
  await card.locator("a").click();
  await expect(buyer).toHaveURL(new RegExp(`${at.url}$`));
  await expect(buyer.locator(".opening")).toBeVisible();
});

test("再开一团 keeps edits across reload and offers the earlier local draft", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await field(page, "title").fill("苹果团");
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("苹果");
  await field(page, "item-price").fill("5");
  await done(page).click();
  await expect(row(page, "苹果")).toBeVisible();
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("link", { name: "再开一团" }).click();
  await expect(field(page, "title")).toHaveValue("本周大米团 · 周五到货");
  await field(page, "title").fill("下周大米团");
  await page.reload();
  await expect(field(page, "title")).toHaveValue("下周大米团");
  await expect(page.getByText(/你还有一个没写完的团「苹果团」/)).toBeVisible();
  await page.getByRole("button", { name: "换回那个" }).click();
  await expect(field(page, "title")).toHaveValue("苹果团");
  await expect(row(page, "苹果")).toBeVisible();
  await expect(page.locator(".row-btn")).toHaveCount(1);
});

test("开团三步 locks the steps and fields until the save finishes", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await toStep(page, "发布");
  await page.locator(".wiz-more summary").click();
  const roster = field(page, "roster");
  const before = await roster.inputValue();
  const url = `**/my/shops/${slug}/offers`;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route(url, async (route) => {
    await hold;
    await route.continue();
  });
  const saving = page.waitForRequest(url);
  await page.locator(".dock").getByRole("button", { name: "开始接单" }).click();
  await saving;
  try {
    const goods = page.locator(".wiz-step").first();
    await expect(goods).toBeDisabled();
    await goods.click({ force: true });
    await page.goBack();
    await expect(page.locator(".wiz-step").last()).toHaveAttribute("aria-current", "step");
    await expect(page.locator(".dock button").first()).toBeDisabled();
    await roster.focus();
    await page.keyboard.type(before === "names" ? "不" : "显");
    await expect(roster).not.toBeFocused();
    await expect(roster).toHaveValue(before);
  } finally {
    release();
  }
  await expect(page).toHaveURL(ID);
});

test("a roster choice alone survives reloading a new group buy", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await toStep(page, "发布");
  await page.locator(".wiz-more summary").click();
  await field(page, "roster").selectOption("anon");
  await page.reload();
  await toStep(page, "发布");
  await page.locator(".wiz-more summary").click();
  await expect(field(page, "roster")).toHaveValue("anon");
});

test("grams priced per 100 g keep their step and minimum after saving", async ({ browser, request }, info) => {
  const { id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  const edit = `/tuan/my/t/${id}/edit`;
  await page.goto(edit);
  await page.getByRole("button", { name: "加商品" }).click();
  await field(page, "item-name").fill("茉莉花茶");
  await page.getByRole("button", { name: "重量", exact: true }).click();
  await unfold(page, "限购、整箱、税");
  await expect(page.getByRole("radio", { name: "磅 lb" })).toBeChecked();
  await field(page, "item-least").fill("1");
  const grams = page.getByRole("radio", { name: /克 g/ });
  await grams.check();
  await expect(field(page, "item-least")).toHaveValue("");
  await expect(field(page, "item-step").locator("option:checked")).toHaveText("100 g");
  await expect(page.getByText("每 100 克多少钱？")).toBeVisible();
  await field(page, "item-price").fill("4.50");
  await field(page, "item-step").selectOption({ label: "50 g" });
  await field(page, "item-least").fill("100");
  await done(page).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(ID);
  await page.goto(edit);
  await row(page, "茉莉花茶").click();
  await expect(grams).toBeChecked();
  await expect(field(page, "item-step").locator("option:checked")).toHaveText("50 g");
  await expect(field(page, "item-least")).toHaveValue("100");
  await page.locator(".sell-modes").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await fits(page, "grams in the item sheet");
  await info.attach("grams-editor", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
});

test("a shop's album: several photos picked at once go in one after another; more than there's room for, as many as fit, and it says so", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  // (each its own: a color drawn on the phone)
  const picture = async (color: string) => ({
    name: `${color.slice(1)}.png`,
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate((fill) => {
        const canvas = document.createElement("canvas");
        canvas.width = 600;
        canvas.height = 400;
        const pen = canvas.getContext("2d")!;
        pen.fillStyle = fill;
        pen.fillRect(0, 0, 600, 400);
        return canvas.toDataURL("image/png").split(",")[1];
      }, color),
      "base64",
    ),
  });
  await page.goto(`/tuan/my/s/${slug}`);
  const add = page.locator('input[name="gallery-photo"]');
  await expect(add).toHaveAttribute("multiple", "");
  await add.setInputFiles([await picture("#c33"), await picture("#3c3"), await picture("#33c")]);
  await expect(page.locator(".album-pic")).toHaveCount(3);
  const more = [];
  for (const color of ["#cc3", "#c3c", "#3cc", "#933", "#393", "#339", "#993", "#939"]) more.push(await picture(color));
  await add.setInputFiles(more);
  await expect(page.locator(".album-pic")).toHaveCount(9);
  await expect(page.getByText("最多 9 张，多选的 2 张没有加。")).toBeVisible();
  await fits(page, "a shop's album, full");
});

async function addItemPhoto(page: Page) {
  await field(page, "item-photo").setInputFiles("demo/photos/dumplings-chive.jpg");
  const preview = page.locator(".sheet img.photo-preview");
  await expect(preview).toHaveAttribute("src", /^\/tuan\/img\/[a-f0-9]{32}\/s$/, { timeout: 30_000 });
  return (await preview.getAttribute("src"))!.split("/")[3];
}

test("看图写介绍 stays hidden even with a photo when the shop home has AI off", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: "加商品" }).click();
  await addItemPhoto(page);
  await expect(page.getByText("看图写介绍")).toHaveCount(0);
});

test("看图写介绍 fills blanks, offers a replacement and keeps edits when busy", async ({ browser, request, browserName }, info) => {
  // (once page.route is on, Playwright's WebKit sends a picture's upload without its body; uploads in WebKit are covered by the photo tests above)
  test.skip(browserName === "webkit", "Playwright's WebKit drops an upload's body while page.route is on");
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 390, height: 844 } });
  await page.route("**/tuan/api/my", async (route) => {
    const response = await whole(route);
    await route.fulfill({ response, json: { ...await response.json(), ai: true } });
  });
  const answer = { name: "韭菜猪肉水饺 Pork & Chive Dumplings", detail: "韭菜猪肉馅，煮熟后蘸醋吃。", section: "饺子" };
  const replacement = { ...answer, name: "手包韭菜水饺 Chive Dumplings" };
  const calls: unknown[] = [];
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/tuan/api/my/shops/${slug}/ai/item`, async (route) => {
    calls.push(route.request().postDataJSON());
    if (calls.length === 1) await hold;
    if (calls.length === 3) await route.fulfill({ status: 429, json: { error: "busy" } });
    else await route.fulfill({ json: calls.length === 1 ? answer : replacement });
  });

  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: "加商品" }).click();
  const write = page.getByRole("button", { name: "看图写介绍" });
  const name = field(page, "item-name");
  const detail = field(page, "item-detail");
  const section = field(page, "item-section");
  await unfold(page, "份量、分类、更多照片");
  await expect(write).toHaveCount(0);
  const photo = await addItemPhoto(page);
  await write.click();
  try {
    await expect(write).toBeDisabled();
    await expect(write).toHaveAttribute("aria-busy", "true");
    await expect(name).toBeEditable();
    await expect(detail).toBeEditable();
  } finally {
    release();
  }
  await page.getByRole("button", { name: "只填空白" }).click();
  await expect(name).toHaveValue(answer.name);
  await expect(detail).toHaveValue(answer.detail);
  await expect(section).toHaveValue(answer.section);
  await expect(page.getByText("AI 写的，发布前看一眼")).toBeVisible();
  expect(calls[0]).toMatchObject({ photo, lang: "zh" });
  await fits(page, "看图写介绍");
  await write.evaluate(button => button.scrollIntoView({ block: "center", behavior: "instant" }));
  await info.attach("ai-item", { body: await page.screenshot({ scale: "css", path: process.env.T24_SCREENSHOT }), contentType: "image/png" });

  await name.fill("手包饺子");
  await section.fill("手工面食");
  await detail.fill("现包现冻。");
  await write.click();
  await expect(page.getByText(replacement.name, { exact: true })).toBeVisible();
  expect(calls[1]).toEqual({ photo, note: "手包饺子", lang: "zh" });
  await expect(name).toHaveValue("手包饺子");
  await expect(detail).toHaveValue("现包现冻。");
  await expect(section).toHaveValue("手工面食");
  const use = page.getByRole("button", { name: "用这句" });
  await expect(use).toHaveCount(3);
  await use.first().click();
  await expect(name).toHaveValue(replacement.name);
  await expect(detail).toHaveValue("现包现冻。");

  await write.click();
  await expect(page.getByText("暂时写不了，可自己填")).toBeVisible();
  await expect(name).toHaveValue(replacement.name);
  await expect(detail).toHaveValue("现包现冻。");
  await expect(section).toHaveValue("手工面食");
});

test.describe("T42 · pickup areas", () => {
  test("an unset point keeps the area chosen by its merchant", async ({ browser, request }) => {
    const { id } = await start(request);
    const page = await phone(browser, { session: SESSION.leader });
    const edit = `/tuan/my/t/${id}/edit`;
    await page.goto(edit);
    await unfold(page, "取货和送货");
    await row(page, "大学区").click();
    const area = page.getByRole("combobox", { name: "自提区域" });
    await expect(area).toHaveValue("");
    await area.selectOption({ label: "本拿比" });
    await done(page).click();
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page).toHaveURL(ID);
    await page.goto(edit);
    await unfold(page, "取货和送货");
    await row(page, "大学区").click();
    await expect(area).toHaveValue("burnaby");
  });
});

test.describe("T44 · two editors", () => {
  test("reapplying a title leaves the other phone's price and sold quantity intact", async ({ browser }) => {
    // A private document for this pair of phones. The Worker contract is tested in api.test.ts.
    const now = Date.now();
    const book = sampleBook(now);
    const auth = { session: "test-session-t44-mint-0000" };
    const one = await phone(browser, auth);
    const two = await phone(browser, auth);
    const unused = <T,>(part: T) => ({ ...part, used: false });
    const doc: MyOfferDoc = {
      ...book, now, uses: {}, revision: 0,
      items: [unused({ ...book.items[0], name: "薄荷叶", price: 400 }), unused(book.items[1])],
      points: book.points.map((point) => ({ ...unused(point), door: "" })), rules: book.rules.map(unused),
    };
    const edit = `/tuan/my/t/${book.offer.id}/edit`;
    for (const page of [one, two]) {
      await page.route(`**/api/my/offers/${book.offer.id}/doc`, async (route) => {
        if (route.request().method() === "POST") {
          const body = route.request().postDataJSON();
          if (body.revision !== doc.revision) return route.fulfill({ status: 409, json: { error: "busy", current: doc, changes: ["items.price"] } });
          expect(body.items[0]).not.toHaveProperty("sold");
          doc.revision++;
          doc.offer.title = body.title;
          doc.items[0].price = body.items[0].price;
          if (doc.revision === 1) doc.items[0].sold = 1000;
        }
        await route.fulfill({ json: doc });
      });
      await page.goto(edit);
      await expect(field(page, "title")).toHaveValue(book.offer.title);
    }
    await field(two, "title").fill("薄荷新团");
    await one.getByRole("button", { name: "一起改价钱和库存" }).click();
    await field(one, "bulk-price-0").fill("6");
    await done(one).click();
    await one.getByRole("button", { name: "保存", exact: true }).click();
    await expect(one).toHaveURL(ID);
    await two.getByRole("button", { name: "保存", exact: true }).click();
    await expect(two.getByRole("alert")).toContainText("价");
    await two.getByRole("button", { name: "只应用我的修改" }).click();
    await expect(two).toHaveURL(ID);
    expect(doc.offer.title).toBe("薄荷新团");
    expect(doc.items[0]).toMatchObject({ price: 600, sold: 1000 });
  });
});

test.describe("T43 first listing", () => {
  for (const state of ["draft", "no pickup or delivery", "no price", "ready"]) {
    test(`shelf with ${state}`, async ({ browser }) => {
      const page = await phone(browser, { session: "test-session-t43-shelf-only" });
      const now = Date.now();
      const book = sampleBook(now);
      const offer = { ...book.offer, kind: "store", orderable: state === "ready", status: state === "draft" ? "draft" : "open", orders: 0, fresh: 0, total: 0 };
      const shop = { ...book.shop, slug: "shelf-test", rights: ["page", "goods"], role: "full", offers: [offer], firstAt: null, pulse: { days: [], week: { sales: 0, orders: 0 }, todo: { confirm: 0, pay: 0, hand: 0 }, best: [], low: [], next: [] } };
      const me = { name: "小米", email: "shelf@example.test", owner: false };
      await page.route("**/api/my", route => route.fulfill({ json: { now, me, shops: [shop] } }));
      await page.goto("/tuan/my");
      const setup = page.locator(".setup");
      await expect(setup.locator(".setup-count")).toHaveText(state === "ready" ? "做好 2/4" : "做好 1/4");
      if (state !== "ready") await expect(setup.getByRole("link", { name: "每天都卖" })).toHaveAttribute("href", `/tuan/my/t/${offer.id}/edit`);
    });
  }
});

test.describe("T29 B2 bulk units", () => {
  test("stock and price round trip through both sheets in each item's unit", async ({ browser, request }) => {
    const items = ["g", "kg", "lb", "oz", "each", "bag"].map((unit) => ({ name: `样品-${unit}`, unit, price: 125 }));
    const { id } = await start(request, { items });
    const page = await phone(browser, { session: SESSION.leader });
    const edit = `/tuan/my/t/${id}/edit`;
    const bulk = page.getByRole("button", { name: "一起改价钱和库存" });
    await page.goto(edit);
    await bulk.click();
    for (let i = 0; i < 5; i++) {
      await field(page, `bulk-stock-${i}`).fill("600");
      await field(page, `bulk-price-${i}`).fill("2.50");
    }
    await done(page).click();
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page).toHaveURL(ID);
    const saved = (await offerOf(request, id)).items;
    expect(saved.map((item) => item.left)).toEqual([6000, 600000, 600000, 600000, 600000, null]);
    expect(saved.map((item) => item.price)).toEqual([250, 250, 250, 250, 250, 125]);
    await page.goto(edit);
    await bulk.click();
    await expect(field(page, "bulk-price-0")).toHaveAccessibleName(/每 100 克/);
    await expect(field(page, "bulk-stock-0")).toHaveAccessibleName(/克/);
    for (const i of items.keys()) await expect(field(page, `bulk-stock-${i}`)).toHaveValue(i === 5 ? "" : "600");
    await done(page).click();
    for (const [i, item] of items.entries()) {
      await row(page, item.name).click();
      await expect(field(page, "item-stock")).toHaveValue(i === 5 ? "" : "600");
      await done(page).click();
    }
    await page.evaluate(() => localStorage.setItem("tuan.lang", "en"));
    await page.reload();
    await page.getByRole("button", { name: "Change prices and stock together" }).click();
    for (const [i, { unit }] of items.entries()) {
      await expect(field(page, `bulk-price-${i}`)).toHaveAccessibleName(`Price (per ${unit === "g" ? "100 g" : unit})`);
      await expect(field(page, `bulk-stock-${i}`)).toHaveAccessibleName(`There now (${unit})`);
    }
  });
});
