// 定制 (T83; src/client/ui/Custom.tsx, CustomDesk.tsx, CustomSetup.tsx): a cake asked for with a picture, priced, agreed,
// made and handed over between two phones; the two of them writing to each other; a shop setting it up from one tap; an
// example shop answering by itself; and all of it on a small phone.
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import type { CustomPlan } from "../../src/engine/custom.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, catchCopies, copied, fits, openDay, phone, putAway, start, word } from "./help.ts";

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
async function askFor(browser: Browser, slug: string, name = "小林", { net, picks = [/^8 寸/] }: { net?: Record<string, string>; picks?: RegExp[] } = {}): Promise<{ page: Page; code: string }> {
  const page = await phone(browser, net && { extraHTTPHeaders: net });
  await page.goto(`/tuan/s/${slug}/custom`);
  for (const pick of picks) await page.getByRole("button", { name: pick }).click();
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
  await shop.locator(".wb-row", { hasText: "定制单" }).click();
  await expect(shop).toHaveURL("/tuan/my/orders?of=made");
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
  // (T110) where to come for it, and the day on the phone's calendar
  await expect(buyer.getByRole("link", { name: "怎么去" })).toHaveAttribute("href", /query=123%20Example%20St%2C%20Burnaby$/);
  await expect(buyer.getByRole("link", { name: "加到日历" })).toHaveAttribute("href", /pickup\.ics\?day=\d{4}-\d{2}-\d{2}&how=pickup/);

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
  await (await openDay(sheet, 8)).click();
  await sheet.getByRole("button", { name: /^发出报价/ }).click();
  await expect(stage(shop)).toHaveText("等客人点头");
  await second.reload();
  await expect(second.locator(".made-newday")).toContainText("你要的那天不行，店家可以");
});

test("priced again after its deposit is in, what they paid counts; called off, it's to go back, and both of them see that (T205)", async ({ browser, request }) => {
  const slug = await bakery(request);
  const { page: buyer, code } = await askFor(browser, slug);
  const does = async (body: object) => expect((await request.post(`/tuan/api/my/customs/${code}`, { headers: as(SESSION.leader), data: body })).ok(), JSON.stringify(body)).toBe(true);
  await does({ do: "quote", price: 8800, deposit: 4400, words: "", days: 3 });
  await does({ do: "agree", price: 8800 });
  await does({ do: "deposit", on: true });
  await does({ do: "quote", price: 12_000, deposit: 6000, words: "加大到 10 寸", days: 3 });
  await buyer.reload();
  await expect(buyer.locator(".made-quote-facts")).toContainText("先付订金 $16.00");
  await expect(buyer.locator(".made-quote-facts")).toContainText("你付过的 $44.00 算在里面");
  await does({ do: "agree", price: 12_000 });
  await buyer.reload();
  await expect(buyer.locator(".made-pay li")).toHaveText(["订金 $16.00，现在付给店家", "剩下 $60.00，拿的时候付"]);

  // the shop: what's in, and what's to go; then it calls it off
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/s/${slug}/customs/${code}`);
  await expect(shop.locator("section", { has: shop.getByRole("heading", { name: "钱" }) })).toContainText("收过 $44.00 · 还差 $76.00");
  await shop.getByRole("button", { name: "取消这单" }).click();
  await shop.getByRole("dialog").getByRole("button", { name: "取消这单" }).click();
  await expect(shop.locator(".wb-owes")).toContainText("收过 $44.00，要退给对方");
  await fits(shop, "a custom order called off with its deposit in");
  await buyer.reload();
  await expect(buyer.locator(".stage")).toContainText("你付过的 $44.00，店家会退给你。");
  // …on its list till it's given back: asked twice, since they're told
  await shop.goto(`/tuan/my/s/${slug}/customs`);
  await expect(shop.locator(".wb-group", { hasText: "有钱要退" }).locator(".wb-order")).toContainText("要退 $44");
  await shop.locator(".wb-group .wb-order-main").first().click();
  await shop.getByRole("button", { name: "退好了" }).click();
  await shop.getByRole("button", { name: "真的退了？" }).click();
  await expect(shop.getByText("退给对方 $44.00 了")).toBeVisible();
  await buyer.reload();
  await expect(buyer.locator(".stage")).toContainText("店家说已经退给你了");
  await shop.goto(`/tuan/my/s/${slug}/customs`);
  await expect(shop.locator(".wb-group", { hasText: "有钱要退" })).toHaveCount(0);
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
  // the first save is the moment it opens (T108): what to do next, its link first
  const opened = shop.getByRole("dialog", { name: "开始接定制了" });
  await expect(opened.locator(".setup-step strong")).toHaveText(["把定制的链接发出去", "看客人的页面", "看定制单"]);
  await expect(opened.getByRole("link", { name: /看客人的页面/ })).toHaveAttribute("href", `/tuan/s/${slug}/custom`);
  await fits(shop, "定制 just opened");
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  // (a shop with goods to sell: a door one line high, the picture on it)
  await expect(buyer.locator(".made-door")).toContainText("$58 起");
  await buyer.locator(".made-door").click();
  await expect(buyer.getByRole("button", { name: /^草莓/ })).toBeVisible();
  await expect(buyer.locator(".made-like-pic")).toHaveCount(1);
});

test("a cake maker's first day (T108): every way to sell to get ready while they wait, and 定制 set up; open, somebody asks: said on 今天, counted over 订单, a tap away", async ({ browser, request, browserName }) => {
  const session = browserName === "webkit" ? SESSION.cakeAskWebkit : SESSION.cakeAskChromium;
  const slug = `cloud-${word()}`;
  const net = { "cf-connecting-ip": "198.51.100.92" };
  const page = await phone(browser, { session, extraHTTPHeaders: net });
  await catchCopies(page);
  await page.goto("/tuan/my/apply");
  await page.getByRole("button", { name: "烘焙甜点" }).click();
  await page.fill('[name="shopname"]', "云朵蛋糕");
  await page.fill('[name="slug"]', slug);
  await page.getByRole("button", { name: "下一步" }).click();
  await page.locator("label.apply-declare").click();
  await page.getByRole("button", { name: "提交申请" }).click();
  await page.getByRole("link", { name: "先把店准备好" }).click();

  // while it waits: the four ways, what a cake shop likely sells by first
  await expect(page).toHaveURL(/\/tuan\/my$/);
  const ways = page.locator(".wb-way strong");
  await expect(ways).toHaveText(["每天都卖", "接定制", "周末卖一批", "接预约"]);
  await fits(page, "a cake shop waiting to be let in");
  // its shelf can be filled now: nobody sees it yet
  await page.getByRole("button", { name: "每天都卖" }).click();
  await expect(page.locator(".hero h1")).toHaveText("店里的商品");
  await page.goBack();
  await expect(page.getByRole("link", { name: "每天都卖" })).toHaveAttribute("href", /\/tuan\/my\/t\/[a-z0-9]{8}\/edit$/);
  await page.getByRole("link", { name: "接定制" }).click();
  await expect(page.locator(".kind-tile").first()).toHaveText("蛋糕甜品");
  await page.locator(".kind-tile").first().click();
  await page.getByRole("button", { name: "开始接定制" }).click();
  const ready = page.getByRole("dialog", { name: "定制设好了" });
  await expect(ready).toContainText("一开门，客人马上就能来问。");
  await ready.getByRole("link", { name: "回到今天" }).click();
  await expect(page.locator('.wb-way[data-way="custom"]')).toContainText("设好了，开门后就能接");
  expect((await request.get(`/tuan/api/shops/${slug}/custom`)).status(), "nobody can ask yet").toBe(404);

  // let in: the first step is done, and the next one is to send its link
  const { applications } = (await (await request.get("/tuan/api/my", { headers: as(SESSION.owner) })).json()) as { applications: { shop: { slug: string }; revision: string }[] };
  const mine = applications.find((one) => one.shop.slug === slug)!;
  const answered = await request.post(`/tuan/api/admin/applications/${slug}`, { headers: as(SESSION.owner), data: { do: "accept", revision: mine.revision } });
  expect(answered.status(), await answered.text()).toBe(200);
  await page.clock.install();
  await page.goto("/tuan/my");
  await expect(page.locator(".setup-count")).toHaveText("做好 1/4");
  // before anything's sent out, how it's paid and reached (T109): a few taps, the e-Transfer's address already there
  await page.locator(".setup-step[data-next]", { hasText: "写上怎么收款、怎么找你" }).click();
  const tell = page.getByRole("dialog", { name: "写上怎么收款、怎么找你" });
  await expect(tell.getByRole("button", { name: "保存" })).toBeDisabled();
  await tell.getByRole("button", { name: "e-Transfer" }).click();
  await expect(tell.locator('[name="pay-email"]')).toHaveValue(/@example\.com$/);
  await tell.getByRole("button", { name: "现金" }).click();
  await tell.locator('[name="wechat"]').fill("cloud-cake-test");
  await fits(page, "how it's paid and reached");
  await tell.getByRole("button", { name: "保存" }).click();
  await expect(tell).toHaveCount(0);
  await expect(page.locator(".setup-count")).toHaveText("做好 2/4");
  const { shop } = (await (await request.get(`/tuan/api/shops/${slug}`)).json()) as { shop: { pays: { ways: string[] }; look: { wechat: string } } };
  expect([shop.pays.ways, shop.look.wechat]).toEqual([["cash", "etransfer"], "cloud-cake-test"]);
  await page.getByRole("button", { name: "把定制的链接发出去" }).click();
  await expect(page.locator(".setup-step[data-next]")).toContainText("复制好了");
  expect(await copied(page)).toMatch(new RegExp(`/tuan/s/${slug}/custom$`));
  const door = page.locator(".wb-row", { hasText: "定制单" });
  await expect(door).toContainText("还没有人问");
  await fits(page, "a cake shop's first day");

  // somebody asks while 今天 is open: it comes up by itself, and the toast leads to it
  await askFor(browser, slug, "小林", { net, picks: [/^8 寸/, /^草莓/] });
  await page.clock.fastForward(60_000);
  await expect(toast(page)).toContainText("定制那边有新消息");
  await expect(door).toContainText("1 个等你回");
  await expect(page.locator(".tabbar-tab", { hasText: "订单" }).locator(".tabbar-badge")).toHaveText("1");
  await expect(page.locator(".setup-count")).toHaveText("做好 3/4");
  await toast(page).getByRole("button", { name: "去看看" }).click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/customs`);
  await expect(page.locator(".wb-order-card, .made-card").first()).toContainText("小林");
  // …and under 订单, whose only list it is; 今天's door leads there too
  await page.goto("/tuan/my/orders");
  await expect(page.locator(".wb-order-card").first()).toContainText("小林");
  await expect(page.locator(".seg, .wb-find")).toHaveCount(0);
  await expect(page.locator(".tabbar-tab", { hasText: "订单" })).toHaveAttribute("aria-current", "page");
  await fits(page, "订单 of a shop that makes to order");
  // 商品: what's on is a tile, what it hasn't tried a line under them
  await page.goto("/tuan/my/goods");
  await expect(page.locator('.wb-way[data-way="custom"]')).toContainText("正在接，点这里改");
  await expect(page.locator(".wb-ways-more a")).toHaveText(["接预约"]);
  await fits(page, "商品, with three ways on");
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
