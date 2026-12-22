// 定制 (T83; src/client/ui/Custom.tsx, CustomDesk.tsx, CustomSetup.tsx): a cake asked for with a picture, priced, agreed,
// made and handed over between two phones; the two of them writing to each other; a shop setting it up from one tap; an
// example shop answering by itself; and all of it on a small phone.
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import type { CustomPlan } from "../../src/engine/custom.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, catchCopies, copied, fits, phone, putAway, start, word } from "./help.ts";

test.afterEach(putAway);

const PLAN: CustomPlan = {
  on: true,
  kinds: [
    {
      id: "cake",
      name: "定制蛋糕",
      note: "图案可以照着你的图来做",
      from: 6800,
      photos: [],
      asks: [
        { id: "size", kind: "one", name: "尺寸", must: true, choices: [{ name: "6 寸", add: 0 }, { name: "8 寸", add: 2000 }, { name: "10 寸", add: 4500 }] },
        { id: "extra", kind: "many", name: "加点什么", must: false, choices: [{ name: "金箔", add: 500 }, { name: "鲜花", add: 1200 }] },
        { id: "says", kind: "text", name: "蛋糕上写什么", must: false, choices: [] },
      ],
    },
    { id: "cookie", name: "定制饼干", note: "", from: null, photos: [], asks: [] },
  ],
  lead: 3,
  ahead: 60,
  week: Array.from({ length: 7 }, () => true),
  shut: [],
  most: 0,
  deposit: 50,
  pickup: true,
  delivery: true,
  address: "123 Example St, Burnaby",
  note: "取货前一天会联系你",
};
const picture = { name: "bear.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };

/** A shop that makes cakes to order. */
async function bakery(request: APIRequestContext, more: Partial<CustomPlan> = {}, demo = false): Promise<string> {
  const slug = `cake-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "云朵烘焙", kind: "bakery", contact: "微信 cloud-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/custom`, { headers: as(SESSION.leader), data: { ...PLAN, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}
const stage = (page: Page) => page.locator(".stage-title");
const toast = (page: Page) => page.locator(".toast");
/** Two weeks on: past the days that are too close, and in reach of the calendar's next month at most. */
async function pickDay(page: Page): Promise<void> {
  const open = page.locator('.cal-day[data-state="open"]');
  if ((await open.count()) < 5) await page.getByRole("button", { name: /下个月|The next month/ }).click();
  await open.nth(3).click();
  await expect(open.nth(3)).toHaveAttribute("aria-pressed", "true");
}
async function askFor(browser: Browser, slug: string, name = "小林"): Promise<{ page: Page; code: string }> {
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}/custom`);
  await page.getByRole("button", { name: /^8 寸/ }).click();
  await page.locator('textarea[name="words"]').fill("一只小兔子，粉色的");
  await pickDay(page);
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="phone"]').fill("604 555 0131");
  await page.getByRole("button", { name: "发给店家报价" }).click();
  await expect(stage(page)).toHaveText("等店家报价");
  return { page, code: /\/tuan\/c\/([A-Z0-9]+)/.exec(page.url())![1] };
}

test("a cake, from what someone has in mind to their hands: asked with a picture, priced, agreed, made, handed over", async ({ browser, request }) => {
  const slug = await bakery(request);
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator("#made-title")).toHaveText("定制");
  await expect(buyer.locator(".book-has")).toContainText("定制蛋糕");
  await buyer.getByRole("link", { name: "说说我想要的" }).click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/s/${slug}/custom$`));

  // sent with nothing on it: each thing missing is said, and the first is scrolled to
  await buyer.getByRole("button", { name: "发给店家报价" }).click();
  await expect(buyer.getByText("写一句，或者发张图，店家才知道你要什么。")).toBeVisible();
  await expect(buyer.getByText("「尺寸」还没答")).toBeVisible();
  await expect(buyer.getByText("选一天", { exact: true })).toBeVisible();

  await buyer.locator('input[name="look"]').setInputFiles([picture, picture]);
  await expect(buyer.locator(".album-pic")).toHaveCount(2);
  await buyer.locator(".album-out").last().click();
  await expect(buyer.locator(".album-pic")).toHaveCount(1);
  await buyer.locator('textarea[name="words"]').fill("一只小兔子，粉色的");
  // what it comes to at least, as choices are made
  await expect(buyer.locator(".dock-when")).toContainText("大概 $68 起");
  await buyer.getByRole("button", { name: /^8 寸/ }).click();
  await buyer.getByRole("button", { name: /^鲜花/ }).click();
  await expect(buyer.locator(".dock-when")).toContainText("大概 $100 起");
  await buyer.getByRole("textbox", { name: "蛋糕上写什么" }).fill("生日快乐");
  await pickDay(buyer);
  await buyer.locator('input[name="name"]').fill("小林");
  await buyer.locator('input[name="phone"]').fill("604 555 0131");
  await buyer.getByRole("button", { name: "发给店家报价" }).click();
  await expect(stage(buyer)).toHaveText("等店家报价");
  await expect(buyer.locator(".made-wanted")).toContainText("一只小兔子，粉色的");
  await expect(buyer.locator(".made-wanted")).toContainText("生日快乐");
  await expect(buyer.locator(".made-wanted .review-photo img")).toHaveCount(1);
  await expect(buyer.locator(".made-wanted .review-photo img")).toHaveJSProperty("complete", true);

  // the shop's home says someone waits; its list has the card, and one button on it
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my?shop=${slug}`);
  await shop.locator(`a[href="/tuan/my/s/${slug}/customs"]`).first().click();
  const card = shop.locator(".wb-order", { hasText: "小林" });
  await expect(card).toContainText("8 寸");
  await card.getByRole("link", { name: "报价" }).click();
  const sheet = shop.getByRole("dialog");
  // (its own prices to start from: 68 + 20 + 12)
  await expect(sheet.locator('input[name="price"]')).toHaveValue("100");
  await sheet.locator('input[name="price"]').fill("98");
  await expect(sheet.getByRole("button", { name: /^50%/ })).toHaveAttribute("aria-pressed", "true");
  await sheet.locator('textarea[name="quote-words"]').fill("可以做，兔子用翻糖");
  await sheet.getByRole("button", { name: "发出报价 $98.00" }).click();
  await expect(stage(shop)).toHaveText("等客人点头");
  await expect(shop.locator(".made-tell")).toContainText("报价发出去了");

  // …and whoever asked sees it by coming back to the page, says yes, and how to pay
  await buyer.reload();
  await expect(stage(buyer)).toHaveText("店家报价了");
  const quote = buyer.locator(".made-quote");
  await expect(quote).toContainText("$98.00");
  await expect(quote).toContainText("先付订金 $49.00");
  await expect(quote).toContainText("可以做，兔子用翻糖");
  await quote.getByRole("button", { name: "就这么做" }).click();
  await buyer.getByRole("dialog").getByRole("button", { name: "就这么做" }).click();
  await expect(stage(buyer)).toHaveText("说定了");
  await expect(buyer.locator(".made-pay")).toContainText("订金 $49.00，现在付给店家");
  await expect(buyer.getByText("pay@example.com").first()).toBeVisible();

  await shop.reload();
  await expect(stage(shop)).toHaveText("说定了，可以做了");
  await shop.getByText("订金 $49.00 收到了").click();
  await expect(shop.getByText("还差 $49.00")).toBeVisible();
  await shop.getByRole("button", { name: "开始做" }).click();
  await expect(stage(shop)).toHaveText("正在做");
  await shop.getByRole("button", { name: "做好了" }).click();
  await expect(stage(shop)).toHaveText("做好了，等着交");
  await buyer.reload();
  await expect(stage(buyer)).toHaveText("做好了");
  await expect(buyer.locator(".ticket-foot canvas, .ticket-foot svg").first()).toBeVisible();
  await shop.getByRole("button", { name: "收 $49，交给客人" }).click();
  await expect(stage(shop)).toHaveText("交给客人了");
  await buyer.reload();
  await expect(stage(buyer)).toHaveText("拿到了");
  // 我的 keeps only what's still going
  await buyer.goto("/tuan/me");
  await expect(buyer.locator("#my-customs")).toHaveCount(0);
});

test("the two of them write to each other, with pictures nobody else can open; one still waiting is on 我的, and can be called off", async ({ browser, request }) => {
  const slug = await bakery(request);
  const { page: buyer, code } = await askFor(browser, slug);
  await buyer.locator('input[name="talk-photo"]').setInputFiles(picture);
  await expect(buyer.locator(".talk-pics li")).toHaveCount(1);
  await buyer.locator('textarea[name="talk"]').fill("耳朵想要长一点");
  await buyer.getByRole("button", { name: "发送" }).click();
  await expect(buyer.locator(".talk-mine .talk-words")).toHaveText("耳朵想要长一点");
  await expect(buyer.locator(".talk-mine img")).toHaveCount(1);
  await expect(buyer.locator('textarea[name="talk"]')).toHaveValue("");

  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/s/${slug}/customs/${code}`);
  await expect(shop.locator(".talk-note .talk-words")).toHaveText("耳朵想要长一点");
  await shop.locator('textarea[name="talk"]').fill("没问题，给你看看草图");
  await shop.getByRole("button", { name: "发送" }).click();
  await expect(shop.locator(".talk-mine .talk-words")).toHaveText("没问题，给你看看草图");

  await buyer.goto("/tuan/me");
  const ticket = buyer.locator(".mine-ticket", { hasText: "定制蛋糕" });
  await expect(ticket).toContainText("等报价");
  await expect(ticket).toContainText("有新消息");
  await ticket.click();
  await expect(buyer.locator(".talk-words")).toHaveText(["耳朵想要长一点", "没问题，给你看看草图"]);
  // another phone needs the last four
  const other = await phone(browser);
  await other.goto(`/tuan/c/${code}`);
  await other.locator('input[name="tail"]').fill("9999");
  await other.getByRole("button", { name: "打开" }).click();
  await expect(other.getByText("单号或者后四位不对。")).toBeVisible();
  await other.locator('input[name="tail"]').fill("0131");
  await other.getByRole("button", { name: "打开" }).click();
  await expect(stage(other)).toHaveText("等店家报价");

  await buyer.getByRole("button", { name: "不做了" }).click();
  await buyer.getByRole("dialog").getByRole("button", { name: "不做了" }).click();
  await expect(stage(buyer)).toHaveText("取消了");
  await shop.reload();
  await expect(stage(shop)).toHaveText("客人不做了");
});

test("a shop can't make one, or offers another day with its price", async ({ browser, request }) => {
  const slug = await bakery(request);
  const { page: first, code } = await askFor(browser, slug);
  const { page: second, code: later } = await askFor(browser, slug, "小周");
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/s/${slug}/customs/${code}`);
  await shop.getByRole("button", { name: "做不了" }).click();
  await shop.getByRole("dialog").getByRole("button", { name: "那天已经满了" }).click();
  await shop.getByRole("dialog").getByRole("button", { name: "做不了", exact: true }).click();
  await expect(stage(shop)).toHaveText("你说这单做不了");
  await first.reload();
  await expect(stage(first)).toHaveText("这次做不了");
  await expect(first.locator(".stage")).toContainText("那天已经满了");
  await expect(first.getByRole("link", { name: "再定制一个" })).toBeVisible();

  await shop.goto(`/tuan/my/s/${slug}/customs/${later}?quote=1`);
  const sheet = shop.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await expect(shop).toHaveURL(new RegExp(`/customs/${later}$`));
  await sheet.getByRole("button", { name: "换一天" }).click();
  await sheet.locator('.cal-day[data-state="open"]').nth(8).click();
  await sheet.getByRole("button", { name: /^发出报价/ }).click();
  await expect(stage(shop)).toHaveText("等客人点头");
  await second.reload();
  await expect(second.locator(".made-newday")).toContainText("你要的那天不行，店家可以");
});

test("a shop sets it up from one tap: what a cake shop asks is written already, it adds its prices and opens; its page offers it at once", async ({ browser, request }) => {
  const { slug } = await start(request);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/shop?shop=${slug}`);
  await shop.getByRole("link", { name: /定制/ }).click();
  await expect(shop.locator("h1")).toHaveText("你能定制什么？");
  await shop.getByRole("button", { name: "蛋糕甜品" }).click();
  await shop.locator(".board-row", { hasText: "定制蛋糕" }).click();
  const sheet = shop.getByRole("dialog");
  await sheet.locator('input[name="from"], input[inputmode="decimal"]').first().fill("58");
  await sheet.locator('input[name="kind-photo"]').setInputFiles(picture);
  await expect(sheet.locator('.made-pics [aria-pressed="true"]')).toHaveCount(1);
  await sheet.getByRole("button", { name: "好了" }).click();
  await expect(shop.locator(".board-row", { hasText: "定制蛋糕" })).toContainText("$58 起");
  await shop.getByRole("button", { name: "开始接定制" }).click();
  await expect(toast(shop)).toBeVisible();
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  // (a shop with goods to sell: a door one line high, the picture on it)
  await expect(buyer.locator(".made-door")).toContainText("$58 起");
  await buyer.locator(".made-door").click();
  await expect(buyer.getByRole("button", { name: /^草莓/ })).toBeVisible();
  await expect(buyer.locator(".made-like-pic")).toHaveCount(1);
});

test("记一单: one agreed on WeChat is written down with its picture, on the list by its day; whoever it's for follows it with the number they left", async ({ browser, request }) => {
  const slug = await bakery(request);
  const shop = await phone(browser, { session: SESSION.leader });
  await catchCopies(shop);
  await shop.goto(`/tuan/my/s/${slug}/customs`);
  await shop.getByRole("button", { name: "记一单" }).click();
  const sheet = shop.getByRole("dialog");
  const save = sheet.getByRole("button", { name: "记下来" });
  // (what's missing is said beside it, and nothing is written)
  await save.click();
  for (const missing of ["写个名字，好认", "选一天", "价格写数字，比如 88"]) await expect(sheet.locator(".problem", { hasText: missing })).toBeVisible();
  await sheet.locator('input[name="who"]').fill("妮妮妈妈");
  await sheet.locator('.cal-day[data-state="open"]').first().click();
  await sheet.locator('input[name="price"]').fill("168");
  // (its usual half to start with)
  await sheet.getByRole("button", { name: "收了订金" }).click();
  await expect(sheet.locator('input[name="deposit"]')).toHaveValue("84");
  await sheet.locator('input[name="deposit"]').fill("50");
  await sheet.locator('textarea[name="words"]').fill("8 寸，草莓夹心");
  await sheet.locator('input[name="look"]').setInputFiles(picture);
  await expect(sheet.locator(".album-pic")).toHaveCount(1);
  await sheet.locator('input[name="phone"]').fill("604 555 0177");
  await save.click();
  await expect(sheet).toHaveCount(0);
  await expect(toast(shop)).toContainText("记下了");
  const card = shop.locator(".wb-order", { hasText: "妮妮妈妈" });
  await expect(card).toContainText("还差 $118");
  await expect(shop.locator(".wb-group", { hasText: "今天" }).locator(".wb-order")).toHaveCount(1);
  await card.locator(".wb-order-main").click();
  await expect(stage(shop)).toHaveText("说定了，可以做了");
  await expect(shop.locator(".made-big .review-photo img")).toHaveCount(1);
  await shop.getByRole("button", { name: "复制给客人看的链接" }).click();
  const link = await copied(shop);
  expect(link).toMatch(/\/tuan\/c\/[A-Z0-9]+$/);
  const theirs = await phone(browser);
  await theirs.goto(new URL(link!).pathname);
  await theirs.locator('input[name="tail"]').fill("0177");
  await theirs.locator('input[name="tail"]').press("Enter");
  await expect(stage(theirs)).toHaveText("说定了");
  await expect(theirs.locator("#app")).toContainText("草莓夹心");
  // it's among what came in this week
  await shop.goto(`/tuan/my?shop=${slug}`);
  await expect(shop.locator(".wb-sales")).toContainText("$168.00");
});

test("an example shop answers a visitor by itself, and its back office can be played with", async ({ browser, request }) => {
  const slug = await bakery(request, {}, true);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}/custom`);
  await page.getByRole("button", { name: /^6 寸/ }).click();
  await page.locator('textarea[name="words"]').fill("一只小兔子");
  await pickDay(page);
  await page.getByRole("button", { name: "帮我填一个" }).click();
  await page.getByRole("button", { name: "发给店家报价" }).click();
  await expect(stage(page)).toHaveText("等店家报价");
  // (some seconds after, while they look)
  await expect(stage(page)).toHaveText("店家报价了", { timeout: 20_000 });
  await expect(page.locator(".made-quote")).toContainText("$68.00");

  const sent: string[] = [];
  page.on("request", (one) => void (one.method() === "POST" && one.url().includes("/tuan/api/my/") && sent.push(one.url())));
  await page.locator(".demo-banner").getByRole("link", { name: "看店家那边" }).click();
  await expect(page.locator(".look-bar")).toBeVisible();
  // someone else's words aren't shown; the made-up ones are there to try
  await expect(page.locator("#app")).not.toContainText("一只小兔子");
  await page.locator(".wb-order", { hasText: "小林" }).getByRole("link", { name: "报价" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^发出报价/ }).click();
  await expect(stage(page)).toHaveText("等客人点头");
  await page.locator(".bar-back").click();
  await expect(page.locator(".wb-group", { hasText: "等客人点头" }).locator(".wb-order", { hasText: "小林" })).toBeVisible();
  // one may be written down too, on this phone alone
  await page.getByRole("button", { name: "记一单" }).click();
  await page.getByRole("dialog").locator('input[name="who"]').fill("我自己");
  await page.getByRole("dialog").locator('.cal-day[data-state="open"]').first().click();
  await page.getByRole("dialog").locator('input[name="price"]').fill("66");
  await page.getByRole("dialog").getByRole("button", { name: "记下来" }).click();
  await page.locator(".wb-order", { hasText: "我自己" }).locator(".wb-order-main").click();
  await expect(stage(page)).toHaveText("说定了，可以做了");
  expect(sent).toEqual([]);
});

for (const [lang, send] of [["zh-CN", "发给店家报价"], ["en-CA", "Ask for a price"]]) {
  test(`every page of it fits a small phone (${lang})`, async ({ browser, request }) => {
    const slug = await bakery(request);
    const buyer = await phone(browser, { viewport: { width: 320, height: 640 }, locale: lang });
    await buyer.goto(`/tuan/s/${slug}`);
    await fits(buyer, `${lang}: the shop's page`);
    await buyer.goto(`/tuan/s/${slug}/custom`);
    await buyer.locator('input[name="look"]').setInputFiles(picture);
    await expect(buyer.locator(".album-pic")).toHaveCount(1);
    await fits(buyer, `${lang}: asking`);
    await buyer.locator(".made-pick").nth(1).click();
    await pickDay(buyer);
    await buyer.locator('input[name="name"]').fill("Bartholomew Featherstonehaugh");
    await buyer.locator('input[name="phone"]').fill("604 555 0131");
    await buyer.getByRole("button", { name: send }).click();
    await expect(buyer).toHaveURL(/\/tuan\/c\/[A-Z0-9]+$/);
    await expect(stage(buyer)).toBeVisible();
    const code = /\/tuan\/c\/([A-Z0-9]+)/.exec(buyer.url())![1];
    await fits(buyer, `${lang}: its ticket`);
    const shop = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 640 }, locale: lang });
    for (const path of ["customs", `customs/${code}`, "custom"]) {
      await shop.goto(`/tuan/my/s/${slug}/${path}`);
      await expect(shop.locator("h1")).toBeVisible();
      await fits(shop, `${lang}: ${path}`);
    }
    await shop.goto(`/tuan/my/s/${slug}/customs/${code}?quote=1`);
    await expect(shop.getByRole("dialog")).toBeVisible();
    await shop.getByRole("dialog").locator('.link-btn[aria-expanded="false"]').click();
    await fits(shop, `${lang}: naming a price`);
    await shop.getByRole("dialog").locator('button[type="submit"], .sheet-foot .btn-primary').click();
    await expect(shop.getByRole("dialog")).toHaveCount(0);
    await fits(shop, `${lang}: priced`);
    await buyer.reload();
    await expect(buyer.locator(".made-quote")).toBeVisible();
    await fits(buyer, `${lang}: the price`);
    await shop.goto(`/tuan/my/s/${slug}/customs`);
    await shop.locator(".wb-title .btn").click();
    await shop.getByRole("dialog").locator(".made-pick").nth(3).click();
    await shop.getByRole("dialog").locator(".sheet-foot .btn-primary").click();
    await expect(shop.getByRole("dialog").locator(".problem").first()).toBeVisible();
    await fits(shop, `${lang}: writing one down`);
  });
}
