// The merchant's pages on a phone, against the real Worker with a stand-in for the rooms server
// (tests/rooms): who gets in, asking to open a shop and the owner's answer, a merchant's home, a
// group buy's orders with the merchant's marks
// (confirmed, paid, handed over, weighed, cancelled), the two sheets adding up to a hand count,
// closing and opening a group buy, and the owner's panel that sets a shop up and starts a group
// buy by hand or from a file. A phone that is signed in has the session the site would have left
// in its storage.
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { encode } from "uqr";
import { QR_OPTIONS, qrPath } from "../../src/client/ui/qr.ts";
import { expect, test } from "@playwright/test";
import { vancouverClock } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc, sampleBook } from "../sample.ts";
import { as, catchCopies, copied, DAY, fits, offerOf, order, phone, putAway, shopOnly, start, still, storeOf, WECHAT, whole, word, taught } from "./help.ts";

test.afterEach(putAway);

/** Three friends' orders, as in the plan's bar for this stage: counted goods, something by weight, pickup at two points and one delivery. */
async function threeOrders(request: Parameters<typeof start>[0], id: string) {
  const offer = await offerOf(request, id);
  const wang = await order(request, id, { name: "王阿姨", phone: "604-555-0134" }, [["五常大米", 2000], ["土鸡蛋", 1000]]);
  const leo = await order(request, id, { name: "Leo", phone: "778 555 0199" }, [["五常大米", 1000], ["东北珍珠米", 1000], ["黄小米", 2000]], { how: "delivery", pickupId: undefined, ruleId: offer.rules.find((rule) => rule.label === "列治文")!.id, address: "8888 No. 3 Rd, Richmond", note: "到了打电话" });
  const chen = await order(request, id, { name: "陈太", phone: "+1 (236) 555-0111" }, [["土鸡蛋", 2000], ["手切羊肉片", 1500]], { pickupId: offer.points[1].id });
  return { offer, wang, leo, chen };
}

test("who gets in: signed out, a sign-in that's no good, an account with no shop, and a merchant", async ({ browser, request }) => {
  const { id } = await start(request);
  await order(request, id, { name: "王阿姨", phone: "604-555-0134" }, [["五常大米", 1000]]);
  await order(request, id, { name: "Leo", phone: "778 555 0199" }, [["土鸡蛋", 2000]]);

  // nobody signed in on this phone: signing in is right here (or at the site)
  const page = await phone(browser);
  const first = await page.goto("/tuan/my");
  expect(first?.status()).toBe(200);
  await expect(page).toHaveTitle("商家后台 · 温村好物");
  await expect(page.locator(".panel-title")).toHaveText("商家请先登录");
  await expect(page.getByRole("link", { name: "也可以去 changle.ca 登录" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("textbox", { name: "邮箱" })).toBeVisible();
  await expect(page.getByRole("link", { name: /还没有店？/ })).toHaveAttribute("href", "/tuan/my/apply");
  await expect(page.locator(".wb-lists, .tabbar")).toHaveCount(0);
  // the group buy's own orders page says the same, and nothing of the group buy
  await page.goto(`/tuan/my/t/${id}`);
  await expect(page.locator(".panel-title")).toHaveText("商家请先登录");
  await expect(page.getByText("本周大米团")).toHaveCount(0);

  // back from signing in at the site: the page looks again by itself
  await page.goto("/tuan/my");
  await page.evaluate((token) => {
    localStorage.setItem("changle.session", token);
    document.dispatchEvent(new Event("visibilitychange"));
  }, SESSION.leader);
  await expect(page.locator(".wb-title h1")).toHaveText("今天");
  const mine = page.locator(`a[href="/tuan/my/t/${id}"]`);
  await expect(mine).toContainText("本周大米团 · 周五到货");
  await expect(mine).toContainText("截单");
  await expect(mine).toContainText("2 单 · 应收 $65.00 · 2 单待确认");
  await expect(page.locator("form.stack"), "the owner's panel is the owner's").toHaveCount(0);
  await mine.click();
  await expect(page.locator(".hero h1")).toHaveText("本周大米团 · 周五到货");
  await expect(page.locator(".order")).toHaveCount(2);

  // a sign-in the site no longer knows
  const stale = await phone(browser, { session: SESSION.nobody });
  await stale.goto("/tuan/my");
  await expect(stale.locator(".problem")).toHaveText("登录过期了，请重新登录。");
  await expect(stale.getByRole("link", { name: "也可以去 changle.ca 登录" })).toBeVisible();
  await expect(stale.getByRole("button", { name: "发验证码" })).toBeVisible();

  // an account that runs nothing: it may ask for a shop
  const visitor = await phone(browser, { session: SESSION.visitor });
  await visitor.goto("/tuan/my");
  await expect(visitor.getByRole("heading", { name: "开一家自己的小店" })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "开始申请" })).toHaveAttribute("href", "/tuan/my/apply");
  await visitor.goto(`/tuan/my/t/${id}`);
  await expect(visitor.getByText("这个账号没有权限看这一页。")).toBeVisible();
  await expect(visitor.locator(".order")).toHaveCount(0);
  await visitor.getByRole("link", { name: "商家后台" }).click();
  await expect(visitor).toHaveURL(/\/tuan\/my$/);
  await visitor.goto("/tuan/my/t/zzzz9999");
  await expect(visitor.getByText("没有这个团。")).toBeVisible();

  // the account service can't answer: said so, with a way to try again
  const down = await phone(browser, { session: SESSION.down });
  await down.goto("/tuan/my");
  await expect(down.getByText("账号服务暂时连不上，稍后再试。")).toBeVisible();
  await expect(down.getByRole("button", { name: "再试一次" })).toBeVisible();
});

test("a group buy's orders: confirm, paid, weigh, cancel, and the sheets match a hand count", async ({ browser, request }) => {
  const { id } = await start(request);
  const { offer, leo } = await threeOrders(request, id);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(`/tuan/my/t/${id}`);
  await expect(page).toHaveTitle("本周大米团 · 周五到货 · 商家后台 · 温村好物");
  await page.getByRole("button", { name: "更多工具" }).click();
  const stats = page.locator(".stats dd");
  const due = page.locator(".stats + .hint");
  await expect(stats).toHaveText(["3", "3", "0/3", "0/3"]);
  // 89.50 + 78.10 + (27.00 + 1.5 lb of lamb at 16.99: 25.49)
  await expect(due).toHaveText("应收（预估） $220.09 · 已收款 $0.00 · 待称重 1");
  await expect(page.locator(".order .order-who strong")).toHaveText(["王阿姨", "Leo", "陈太"]);
  const card = (name: string) => page.locator(".order", { hasText: name });

  // everything about an order a merchant needs, the buyer's number and address included
  await expect(card("Leo").getByRole("link", { name: "打电话给 Leo" })).toHaveAccessibleName("打电话给 Leo，778-555-0199");
  await expect(card("Leo").getByRole("link", { name: "打电话给 Leo" })).toHaveAttribute("href", "tel:+17785550199");
  await expect(card("Leo").getByRole("heading", { name: "送货 · 列治文" })).toBeVisible();
  await expect(card("Leo").getByText("8888 No. 3 Rd, Richmond")).toBeVisible();
  await expect(card("Leo").getByText("备注：到了打电话")).toBeVisible();
  await card("Leo").getByRole("button", { name: "复制地址" }).click();
  expect(await copied(page)).toBe("8888 No. 3 Rd, Richmond");
  await expect(card("陈太").getByRole("link", { name: "打电话给 陈太" })).toHaveAccessibleName("打电话给 陈太，+1 236-555-0111");
  await expect(card("王阿姨").locator(".order-due")).toHaveText("$89.50");
  await expect(card("陈太").locator(".order-due")).toHaveText("≈ $52.49");

  // confirm, and mark paid
  await expect(card("王阿姨").locator(".chip")).toHaveText("待确认");
  await card("王阿姨").getByRole("button", { name: "确认" }).click();
  await expect(card("王阿姨").locator(".chip")).toHaveText("已确认");
  await expect(card("王阿姨").getByRole("button", { name: "确认" })).toHaveCount(0);
  await card("王阿姨").getByRole("button", { name: "记为已收 $89.50" }).click();
  await expect(card("王阿姨").getByText("已收款", { exact: true })).toBeVisible();
  await expect(stats).toHaveText(["3", "2", "1/3", "0/3"]);
  await expect(due).toHaveText("应收（预估） $220.09 · 已收款 $89.50 · 待称重 1");

  // by what's still to do, and by where it goes
  await page.getByRole("button", { name: "新单 2" }).click();
  await expect(page.locator(".order .order-who strong")).toHaveText(["Leo", "陈太"]);
  await page.getByRole("button", { name: "未收款 2" }).click();
  await expect(page.locator(".order")).toHaveCount(2);
  await page.getByRole("button", { name: "全部 3" }).click();
  await page.locator('select[name="place"]').selectOption(`delivery:${offer.rules.find((rule) => rule.label === "列治文")!.id}`);
  await expect(page.locator(".order .order-who strong")).toHaveText(["Leo"]);
  await page.getByRole("button", { name: "未取货 3" }).click();
  await expect(page.locator(".order")).toHaveCount(1);
  await page.locator('select[name="place"]').selectOption("");
  await page.getByRole("button", { name: "全部 3" }).click();
  await expect(page.locator(".order")).toHaveCount(3);

  // the scale: what isn't a weight is said so; what is, settles the order's amount
  await card("陈太").getByRole("button", { name: "称重" }).click();
  const scale = page.getByRole("dialog", { name: "称重：陈太" });
  await scale.locator("input").fill("两磅");
  await expect(scale.locator(".problem")).toHaveText("请填 0 到 999 之间的数字，最多三位小数。");
  await expect(scale.getByRole("button", { name: "保存" })).toBeDisabled();
  await scale.locator("input").fill("1.62");
  await expect(scale.getByText("$27.52")).toBeVisible();
  await scale.getByRole("button", { name: "保存" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(card("陈太").locator(".order-due")).toHaveText("$54.52");
  await card("陈太").getByRole("button", { name: "更多", exact: true }).click();
  await expect(card("陈太").locator(".sum-lines li").last()).toHaveText(/手切羊肉片\s*× 1\.5 lb · 实称 1\.62 lb\s*\$27\.52/);
  await expect(card("陈太").locator(".sums-total")).toHaveText("应收$54.52");
  await expect(due).toHaveText("应收 $222.12 · 已收款 $89.50");

  // cancel: asked first; then it's out of the count and the sheets, and the buyer's page says so
  await card("Leo").getByRole("button", { name: "更多", exact: true }).click();
  await card("Leo").getByRole("button", { name: "取消订单" }).click();
  const ask = page.getByRole("dialog", { name: "取消 Leo 的订单？" });
  await ask.getByRole("button", { name: "先不取消" }).click();
  await expect(page.locator(".order")).toHaveCount(3);
  await card("Leo").getByRole("button", { name: "取消订单" }).click();
  await ask.getByRole("button", { name: "取消订单" }).click();
  await expect(page.locator(".order .order-who strong")).toHaveText(["王阿姨", "陈太"]);
  await expect(stats).toHaveText(["2", "1", "1/2", "0/2"]);
  await expect(due).toHaveText("应收 $144.02 · 已收款 $89.50");
  await page.getByRole("button", { name: "已取消 1" }).click();
  await expect(card("Leo").locator(".chip")).toHaveText("已取消");
  await expect(card("Leo").getByRole("button")).toHaveCount(3); // copy address, 留言 (T144) and More
  await card("Leo").getByRole("button", { name: "更多", exact: true }).click();
  await expect(card("Leo").getByRole("button", { name: "订单动态" })).toBeVisible();
  const theirs = await request.get(`/tuan/api/orders/${leo.order.code}`, { headers: { "x-tail": "0199" } });
  expect(((await theirs.json()) as typeof leo).order.status).toBe("cancelled");

  // what to get ready: every item added up, by hand: rice 2, eggs 1 + 2, lamb 1.5 lb
  await page.getByRole("button", { name: "备货单" }).click();
  await expect(page.locator(".sheet-table tbody tr")).toHaveText([/五常大米 10kg\s*2 袋\s*1\s*\$76\.00/, /土鸡蛋 30 枚\s*3 盒\s*2\s*\$40\.50/, /手切羊肉片\s*1\.5 lb\s*实称 1\.62 lb\s*1\s*\$25\.49/]);
  await expect(page.locator(".sheet-table + .sums div")).toHaveText(["商品（按下单量）$141.99", "应收$144.02"]);
  await page.getByRole("button", { name: "复制这张表" }).click();
  expect(await copied(page)).toBe(["本周大米团 · 周五到货", "备货单 · 2 单", "", "五常大米 10kg × 2 袋", "土鸡蛋 30 枚 × 3 盒", "手切羊肉片 × 1.5 lb（实称 1.62 lb）", "", "商品（按下单量） $141.99", "应收 $144.02"].join("\n"));

  // what goes where: each pickup point's own total, then who gets what
  await page.getByRole("button", { name: "分拣单" }).click();
  await expect(page.locator(".panel .panel-title")).toHaveText("自提 · 温哥华西区");
  const west = page.locator(".panel", { hasText: "温哥华西区" });
  await expect(west.locator(".sum-lines li")).toHaveText(["五常大米 10kg2 袋", "土鸡蛋 30 枚1 盒"]);
  await expect(west.locator(".who li")).toHaveText([/#1\s*装好了\s*王阿姨\s*···· 0134\s*五常大米 10kg ×2 袋\s*土鸡蛋 30 枚 ×1 盒/]);
  await expect(west.getByText("1 单 · $89.50")).toBeVisible();
  await page.getByRole("button", { name: "复制这张表" }).click();
  expect(await copied(page)).toBe(
    [
      "本周大米团 · 周五到货",
      "分拣单 · 1 单",
      "",
      "【自提 · 温哥华西区】1 单",
      "五常大米 10kg × 2 袋",
      "土鸡蛋 30 枚 × 1 盒",
      "",
      "1. 王阿姨 0134：五常大米 10kg × 2 袋、土鸡蛋 30 枚 × 1 盒",
    ].join("\n"),
  );
  await page.getByRole("button", { name: "大学区 1" }).click();
  await expect(page.locator(".panel .panel-title")).toHaveText("自提 · 大学区");
  await page.getByRole("button", { name: "复制这张表" }).click();
  expect(await copied(page)).toBe(
    [
      "本周大米团 · 周五到货",
      "分拣单 · 1 单",
      "",
      "【自提 · 大学区】1 单",
      "土鸡蛋 30 枚 × 2 盒",
      "手切羊肉片 × 1.5 lb（实称 1.62 lb）",
      "",
      "3. 陈太 0111：土鸡蛋 30 枚 × 2 盒、手切羊肉片 × 1.5 lb（实称 1.62 lb）",
    ].join("\n"),
  );

  // a reload shows the same: nothing was only on the screen
  await page.reload();
  await page.getByRole("button", { name: "更多工具" }).click();
  await expect(stats).toHaveText(["2", "1", "1/2", "0/2"]);
  await expect(due).toHaveText("应收 $144.02 · 已收款 $89.50");
  expect(errors).toEqual([]);
});

test("the link to share, closing a group buy and opening it again, and a draft", async ({ browser, request, baseURL }) => {
  const { id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  await expect(page.locator(".state")).toContainText("接单中");
  await expect(page.getByText("还没有订单。把开团链接发到群里。")).toBeVisible();
  await page.getByRole("button", { name: "复制链接" }).click();
  expect(await copied(page)).toBe(`${baseURL}/tuan/t/${id}`);

  // closed at once, no question first; a few seconds to take it back
  await page.getByRole("button", { name: "现在截单" }).click();
  await expect(page.locator(".state")).toContainText("已截单");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("已截单，买家不能再下单了");
  await page.locator(".toast").getByRole("button", { name: "撤回" }).click();
  await expect(page.locator(".state")).toContainText("接单中");
  expect((await offerOf(request, id)).offer.state).toBe("open");
  await page.getByRole("button", { name: "现在截单" }).click();
  await expect(page.locator(".state")).toContainText("已截单");
  expect((await offerOf(request, id)).offer.state).toBe("closed");
  await page.getByRole("button", { name: "重新接单" }).click();
  await expect(page.locator(".state")).toContainText("接单中");
  expect((await offerOf(request, id)).offer.state).toBe("open");
  await page.getByRole("link", { name: "看开团页" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${id}$`));
  await expect(page.locator(".item")).toHaveCount(5);

  // a draft is the merchant's alone until it's opened
  const draft = await start(request, { open: false });
  await page.goto(`/tuan/my/t/${draft.id}`);
  await expect(page.locator(".state")).toContainText("草稿");
  await expect(page.getByRole("button", { name: "复制链接" })).toHaveCount(0);
  expect((await request.get(`/tuan/api/offers/${draft.id}`)).status()).toBe(404);
  await page.getByRole("button", { name: "开始接单" }).click();
  await expect(page.locator(".state")).toContainText("接单中");
  expect((await offerOf(request, draft.id)).offer.state).toBe("open");
});

test("收款对账: editing or clearing the paste cancels the pending ring", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const { order: lin } = await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.clock.install();
  await page.goto(`/tuan/my/s/${slug}/pay`);
  const paste = page.locator('[name="paste"]');
  await paste.click();
  await page.evaluate(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.body.dataset.notes = String(Number(document.body.dataset.notes ?? 0) + 1);
      start.call(this, when);
    };
  });
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  for (const action of ["edit", "clear", "keep"]) {
    await paste.fill(`E-TRANSFER RECEIVED $38.00 ${lin.code}`);
    await page.getByRole("button", { name: "对一对" }).click();
    await expect(page.locator(".pay-row input")).toBeChecked();
    if (action === "edit") await paste.fill("changed");
    if (action === "clear") await page.getByRole("button", { name: "再贴一批" }).click();
    await page.clock.runFor(600);
    expect(await page.locator("body").getAttribute("data-notes")).toBe(action === "keep" ? "3" : null);
  }
});

test("收款对账: a buyer increasing the order after matching leaves it unpaid", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const who = { name: "小林", phone: "604-555-0188" };
  const { order: lin, point } = await order(request, id, who, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/pay`);
  await page.locator('[name="paste"]').fill(`E-TRANSFER RECEIVED $38.00 ${lin.code}`);
  await page.getByRole("button", { name: "对一对" }).click();
  await expect(page.locator(".pay-row input")).toBeChecked();
  const url = `/tuan/api/orders/${lin.code}`;
  const headers = { "x-tail": lin.tail };
  const edit = await request.post(url, { headers, data: {
    ...who, key: word() + word() + word(), how: "pickup", pickupId: point!.id,
    lines: [{ itemId: lin.lines[0].itemId, qty: 2000 }],
  } });
  expect((await edit.json()).order.goods).toBe(7600);
  await page.getByRole("button", { name: /标记已收款/ }).click();
  await expect(page.locator(".pay-row")).toContainText(/金额变了，再核一下.*\$38\.00.*\$76\.00/);
  await expect(page.getByText("1 单变了，没有标")).toBeVisible();
  expect((await (await request.get(url, { headers })).json()).order.paid).toBe(false);
});

test("收款对账: the bank's emails pasted on the phone are matched to orders by code and amount, the sure ones ticked, and marked paid together", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const lin = (await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]])).order;
  const leo = (await order(request, id, { name: "Leo Chen", phone: "604-555-0177" }, [["五常大米", 2000]])).order;
  const mail = (amount: string, from: string, ref: string, message: string | null) =>
    [`INTERAC e-Transfer: You've received $${amount} from ${from} and it has been automatically deposited.`, "Hi Maple Kitchen,", "", "Funds Deposited!", `$${amount}`, "", ...(message ? ["Message:", message, ""] : []), `Reference Number: ${ref}`, `Sent From: ${from}`, `Amount: $${amount}`, ""].join("\n");
  const pasted = [mail("38.00", "LIN XIAO", "C1AxPq7mNd2k", `${lin.code.toLowerCase()} 谢谢`), mail("76.00", "LEO CHEN", "C1AyTr5kLm9w", null), mail("12.00", "SAM WU", "C1AzQq3kLm2p", null)].join("\n");

  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/shop?shop=${slug}`);
  await merchant.getByRole("link", { name: /^收款对账/ }).click();
  await expect(merchant).toHaveURL(`/tuan/my/s/${slug}/pay`);
  await expect(merchant.locator(".hero h1")).toHaveText("收款对账");
  await expect(merchant.locator(".hero .shop-name")).toHaveText("大米团（测试）");
  await merchant.locator('textarea[name="paste"]').fill(pasted);
  await merchant.getByRole("button", { name: "对一对" }).click();
  await expect(merchant.locator(".pay-counts")).toHaveText(/对上 1 笔\s*要看一眼 1 笔\s*没对上 1 笔/);
  const rows = merchant.locator(".pay-row");
  await expect(rows).toHaveCount(3);
  // by its code and amount: ticked already; by amount and name: to check, not ticked
  await expect(rows.nth(0)).toContainText("LIN XIAO 付了 $38.00");
  await expect(rows.nth(0).getByRole("checkbox", { name: `标记第 ${lin.seq} 单 小林 已收款` })).toBeChecked();
  // (对上收款: the ones that agree tick themselves one by one; the ones to check don't)
  await expect(rows.nth(0).locator(".pay-pop")).toHaveAttribute("style", /--n:\s*0/);
  await expect(rows.nth(1).locator(".pay-pop")).toHaveCount(0);
  await expect(rows.nth(1).locator(".pay-why")).toHaveText("没写订单号，按金额和名字对上");
  const leoBox = rows.nth(1).getByRole("checkbox", { name: `标记第 ${leo.seq} 单 Leo Chen 已收款` });
  await expect(leoBox).not.toBeChecked();
  await expect(rows.nth(2).locator(".pay-why")).toHaveText("没有金额对得上的订单");
  await fits(merchant, "payments matched to orders");
  // other words pasted: what was read from the old ones goes, ticks with it, until matched again
  await merchant.locator('textarea[name="paste"]').fill(`${pasted}\n`);
  await expect(rows).toHaveCount(0);
  await expect(merchant.getByRole("button", { name: /标记已收款/ })).toHaveCount(0);
  await merchant.getByRole("button", { name: "对一对" }).click();
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).getByRole("checkbox", { name: `标记第 ${lin.seq} 单 小林 已收款` })).toBeChecked();
  await leoBox.check();
  await merchant.getByRole("button", { name: "标记已收款（2 单）" }).click();
  await expect(merchant.locator(".toast")).toHaveText("已标记 2 单已收款");
  await expect(merchant.locator(".pay-counts")).toHaveText(/标好 2 单\s*没对上 1 笔/);
  await expect(rows.nth(0).locator(".pay-why")).toHaveText("这单已经标过收款");
  await expect(rows.nth(1).locator(".pay-why")).toHaveText("这单已经标过收款");
  await expect(merchant.getByRole("button", { name: /标记已收款/ })).toHaveCount(0);
  const page = await (await request.get(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader) })).json();
  expect(page.orders.filter((one: { code: string; paidAt: number | null }) => [lin.code, leo.code].includes(one.code) && one.paidAt !== null)).toHaveLength(2);
});

test("卖出第一单: a new shop's first order is cheered once on its merchant's home, on the phone that saw it waiting, with its poster to send to the group chats", async ({ browser, request }, info) => {
  // (an account of its own for each browser, running this one shop: the leader's runs every test's)
  const who = info.project.name === "webkit" ? SESSION.firstWebkit : SESSION.firstChromium;
  const slug = `first-${word()}`;
  const name = `第一单小店 ${slug.slice(6)}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, contact: "微信 first-shop", pay: "e-Transfer: pay@example.com", members: [`${info.project.name === "webkit" ? "firstwebkit" : "firstchromium"}@example.com`] } });
  expect(made.status(), await made.text()).toBe(200);
  // (a script's browser cheers nothing: this phone says it's no script's)
  const human = () => Object.defineProperty(navigator, "webdriver", { get: () => false });
  // a group buy, waiting for its first order on its merchant's home
  const offer = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(who), data: offerDoc(Date.now() + DAY) });
  expect(offer.status(), await offer.text()).toBe(201);
  const { id } = (await offer.json()) as { id: string };
  const merchant = await phone(browser, { session: who });
  await merchant.addInitScript(human);
  await merchant.clock.install();
  await merchant.goto("/tuan/my");
  await expect(merchant.locator(".wb-name")).toHaveText(name);
  await expect(merchant.getByRole("dialog")).toHaveCount(0);

  // the first order, found by the home looking again by itself a minute on: cheered, and the
  // toast for a new order kept off its buttons (it says the same)
  await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);
  await expect.poll(async () => ((await (await request.get("/tuan/api/my", { headers: as(who) })).json()) as { shops: { firstAt: number | null }[] }).shops[0].firstAt).not.toBeNull();
  await merchant.clock.fastForward(60_000);
  const cheer = merchant.getByRole("dialog");
  await expect(cheer).toContainText("开张大吉");
  await expect(cheer.locator(".cheer-big")).toHaveText("卖出第一单啦！");
  await expect(cheer.locator(".cheer-line")).toHaveText(`「${name}」收到了第一单。把好消息发到群里，下一单来得更快。`);
  // (gone as it comes, not when its own time is up: it would sit over the words)
  await expect(merchant.locator(".toast")).toHaveCount(0, { timeout: 1500 });
  await fits(merchant, "a shop's first sale, cheered");
  // the thing to do next: its poster, for the group chats
  await cheer.getByRole("button", { name: "发到群里" }).click();
  await expect(merchant.getByRole("dialog")).toContainText("分享海报");
  await merchant.keyboard.press("Escape");
  await expect(merchant.getByRole("dialog")).toHaveCount(0);
  // once: not again on this phone, nor on one that never saw it waiting
  await merchant.reload();
  await expect(merchant.locator(".wb-name")).toHaveText(name);
  await expect(merchant.getByRole("dialog")).toHaveCount(0);
  const other = await phone(browser, { session: who });
  await other.addInitScript(human);
  await other.goto("/tuan/my");
  await expect(other.locator(".wb-name")).toHaveText(name);
  await expect(other.getByRole("dialog")).toHaveCount(0);
});

test("我到了: at the pickup point the buyer taps once, and the shop's list puts their order on top with how long they've waited and how to find them", async ({ browser, request }) => {
  const { id } = await start(request);
  const first = await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);
  const placed = await order(request, id, { name: "小周", phone: "604-555-0177" }, [["五常大米", 1000]]);
  const code = placed.order.code;
  // no button while the goods aren't in
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${code}`);
  await buyer.fill('input[name="tail"]', "0177");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".stage-title")).toBeVisible();
  await expect(buyer.getByRole("button", { name: "我到了" })).toHaveCount(0);
  expect((await request.post(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader), data: { do: "arrived", note: "" } })).status()).toBe(200);
  await buyer.reload();
  await buyer.locator('input[name="here-note"]').fill("白色车，停在门口");
  await fits(buyer, "an order at its pickup point");
  await buyer.getByRole("button", { name: "我到了" }).click();
  const said = buyer.locator(".here-done");
  await expect(said.locator("strong")).toHaveText("已告诉店家");
  await expect(said).toContainText("刚刚");
  await expect(said.getByRole("button", { name: "再提醒一次" })).toBeDisabled();

  // the shop's list: that order first, ringed in green, how long and the line
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}`);
  const top = merchant.locator(".orders > li").first();
  await expect(top).toHaveId(`order-${code}`);
  await expect(top).toHaveClass(/order-waiting/);
  await expect(top.locator(".order-here")).toHaveText("刚到");
  await expect(top.locator(".order-here-note")).toHaveText("白色车，停在门口");
  await fits(merchant, "a buyer waiting at the pickup point");
  // its timeline says so
  await top.getByRole("button", { name: "更多", exact: true }).click();
  await top.getByRole("button", { name: "订单动态" }).click();
  await expect(merchant.getByRole("dialog")).toContainText("顾客到了取货点：白色车，停在门口");
  await merchant.keyboard.press("Escape");

  await buyer.reload();
  await expect(said.locator("strong")).toHaveText("店家看到了");

  // handed over: back in its place, and the buyer's button is gone
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).status()).toBe(200);
  await merchant.reload();
  await expect(merchant.locator(".orders > li").first()).toHaveId(`order-${first.order.code}`);
  await expect(merchant.locator(".order-waiting")).toHaveCount(0);
  await buyer.reload();
  await expect(buyer.locator(".stage-title")).toBeVisible();
  await expect(buyer.getByRole("button", { name: "我到了" })).toHaveCount(0);
  await expect(buyer.locator(".here-done")).toHaveCount(0);
  await expect(buyer.locator(".stage-title")).toHaveText("已交付");
});

test("销售报表: the total counts up against the stretch before, a bar a stretch to tap, the goods that sold, and both as spreadsheets", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);
  await order(request, id, { name: "小周", phone: "604-555-0177" }, [["五常大米", 2000]]);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my?shop=${slug}`);
  await merchant.locator(".wb-sales").click();
  await expect(merchant).toHaveURL(`/tuan/my/s/${slug}/report`);
  await expect(merchant.locator(".hero h1")).toHaveText("销售报表");
  await expect(merchant.locator(".hero .shop-name")).toHaveText("大米团（测试）");
  await expect(merchant.getByRole("button", { name: "按周" })).toHaveAttribute("aria-pressed", "true");
  await expect(merchant.locator(".rep-total")).toHaveText("$114.00");
  await expect(merchant.locator(".rep-change")).toHaveText("前一段还没有生意");
  await expect(merchant.locator(".rep-nums")).toContainText("2订单");
  await expect(merchant.locator(".rep-nums")).toContainText("$57.00客单价");
  await expect(merchant.locator(".rep-bar")).toHaveCount(12);
  await expect(merchant.locator(".rep-caption")).toContainText("$114.00");
  await fits(merchant, "a shop's sales by week");
  // a tap on the first bar names its stretch
  const bars = merchant.locator(".rep-bars");
  const box = (await bars.boundingBox())!;
  await bars.click({ position: { x: 2, y: box.height - 2 } });
  await expect(merchant.locator(".rep-bar").first()).toHaveClass(/rep-bar-on/);
  await expect(merchant.locator(".rep-caption")).toContainText("$0.00");
  // by month, by day
  await merchant.getByRole("button", { name: "按月" }).click();
  await expect(merchant.locator(".rep-bar")).toHaveCount(12);
  await expect(merchant.locator(".field-label").first()).toHaveText("近 12 个月");
  await merchant.getByRole("button", { name: "按天" }).click();
  await expect(merchant.locator(".rep-bar")).toHaveCount(30);
  await expect(merchant.locator(".rep-goods li")).toHaveCount(1);
  await expect(merchant.locator(".rep-goods li")).toContainText("卖出 3 袋 · 2 单");
  const [file] = await Promise.all([merchant.waitForEvent("download"), merchant.getByRole("button", { name: "导出商品销量" }).click()]);
  // (some browsers save spaces in a file's name as underscores)
  expect(file.suggestedFilename()).toMatch(/^商品销量[ _]\d{4}-\d{2}-\d{2}\.csv$/);
  const text = await readFile(await file.path(), "utf8");
  expect(text).toMatch(/^\uFEFF商品,单位,卖出,单数,金额\r\n五常大米[^,]*,袋,3,2,114\.00\r\n$/);
  const [sales] = await Promise.all([merchant.waitForEvent("download"), merchant.getByRole("button", { name: "导出每一段的销售" }).click()]);
  expect((await readFile(await sales.path(), "utf8")).split("\r\n")).toHaveLength(32);
});

test("the goods are in: the merchant says so with a line, buyers see it on the group buy and on their order, and it can be taken back", async ({ browser, request, baseURL }) => {
  const { id, url } = await start(request);
  const placed = await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);
  const merchant = await phone(browser, { session: SESSION.leader });
  await catchCopies(merchant);
  await merchant.goto(`/tuan/my/t/${id}`);
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await merchant.getByRole("button", { name: "货到了", exact: true }).click();
  const sheet = merchant.getByRole("dialog", { name: "告诉买家货到了" });
  await sheet.locator('textarea[name="arrived-note"]').fill("周六下午 2 点以后，到各自的自提点取");
  await sheet.getByRole("button", { name: "告诉买家" }).click();
  await expect(merchant.locator(".sheet")).toHaveCount(0);
  const said = merchant.locator(".arrived");
  await expect(said.locator("strong")).toHaveText(/^已告诉买家货到了 · /);
  await expect(said.locator(".arrived-note")).toHaveText("周六下午 2 点以后，到各自的自提点取");
  await expect(merchant.getByRole("button", { name: "货到了", exact: true })).toHaveCount(0);
  await said.getByRole("button", { name: "复制群通知" }).click();
  expect(await copied(merchant)).toBe(`【大米团（测试）】本周大米团 · 周五到货\n货到了！\n周六下午 2 点以后，到各自的自提点取\n开团页：${baseURL}/tuan/t/${id}`);

  // a buyer: on the group buy's page, and on their order's, opened from another phone
  const buyer = await phone(browser);
  await buyer.goto(url);
  await expect(buyer.locator(".arrived strong")).toHaveText("货到了");
  await expect(buyer.locator(".arrived .arrived-note")).toHaveText("周六下午 2 点以后，到各自的自提点取");
  await buyer.goto(`/tuan/o/${placed.order.code}`);
  await buyer.fill('input[name="tail"]', "0188");
  await buyer.getByRole("button", { name: "打开" }).click();
  // (said once, at the top: where the order is, then where and when, in the merchant's words)
  await expect(buyer.locator(".stage-title")).toHaveText("可以取货了");
  await expect(buyer.locator(".ticket-note")).toContainText(/周六下午 2 点以后，到各自的自提点取$/);
  await expect(buyer.locator(".arrived")).toHaveCount(0);
  await fits(buyer, "an order whose goods are in");

  // changed, then taken back
  await said.getByRole("button", { name: "改说明" }).click();
  await expect(sheet.locator('textarea[name="arrived-note"]')).toHaveValue("周六下午 2 点以后，到各自的自提点取");
  await sheet.locator('textarea[name="arrived-note"]').fill("周日上午 10 点以后");
  await sheet.getByRole("button", { name: "告诉买家" }).click();
  await expect(said.locator(".arrived-note")).toHaveText("周日上午 10 点以后");
  await said.getByRole("button", { name: "撤回" }).click();
  await expect(merchant.locator(".arrived")).toHaveCount(0);
  await expect(merchant.getByRole("button", { name: "货到了", exact: true })).toBeVisible();
  await buyer.goto(url);
  await expect(buyer.locator(".hero h1")).toHaveText("本周大米团 · 周五到货");
  await expect(buyer.locator(".arrived")).toHaveCount(0);
});

test("picking up: the buyer's pickup code opens their order on the merchant's page, to hand it over; an order is found by its phone's last digits too", async ({ browser, request, baseURL }) => {
  const { id } = await start(request);
  const placed = await order(request, id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);
  await order(request, id, { name: "老张", phone: "778-555-0123" }, [["土鸡蛋", 1000]]);
  // the buyer's order page: a QR code of the order's place on the merchant's page
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${placed.order.code}`);
  await buyer.fill('input[name="tail"]', "0188");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".ticket .code")).toHaveText(placed.order.code);
  const link = `${baseURL}/tuan/my/t/${id}?pick=${placed.order.code}`;
  await expect(buyer.getByRole("img", { name: "取货码" }).locator("svg path")).toHaveAttribute("d", qrPath(encode(link, QR_OPTIONS).data));
  await fits(buyer, "an order with its pickup code");

  // the merchant scans it: the page opens on that order, and the address forgets it
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(link.slice(baseURL!.length));
  const sheet = merchant.getByRole("dialog", { name: "取货核销" });
  await expect(sheet.locator('input[name="pick"]')).toHaveValue(placed.order.code);
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  await sheet.getByRole("button", { name: "更多", exact: true }).click();
  await expect(sheet.locator(".order")).toHaveCount(1);
  await expect(sheet.locator(".order")).toContainText("小林");
  await sheet.getByRole("button", { name: "先交货，稍后收款" }).click();
  await expect(sheet.getByText("已取货", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "关闭" }).click();
  await expect(merchant.locator(".sheet")).toHaveCount(0);
  await merchant.reload();
  await expect(merchant.locator(".sheet")).toHaveCount(0);

  // by the phone's last four digits, and nothing for a number that isn't there
  await merchant.getByRole("button", { name: "查取货码" }).click();
  await sheet.locator('input[name="pick"]').fill("0123");
  await sheet.getByRole("button", { name: "更多", exact: true }).click();
  await expect(sheet.locator(".order")).toHaveCount(1);
  await expect(sheet.locator(".order")).toContainText("老张");
  await sheet.locator('input[name="pick"]').fill("9999");
  await expect(sheet.locator(".order")).toHaveCount(0);
  await expect(sheet.getByText("没有找到这一单。")).toBeVisible();

  // handed over: the buyer's page (this phone remembers the order now) has no code to show
  await buyer.reload();
  await expect(buyer.locator(".ticket .code")).toHaveText(placed.order.code);
  await expect(buyer.locator(".qr")).toHaveCount(0);
});

test("signing in right on the merchant's page: a code by email, a wrong one, then in; an email with no account yet signs up right there", async ({ browser, request }) => {
  const { id } = await start(request);
  const page = await phone(browser);
  // the site's own sign-in (site/worker/hub.ts), as it answers: the code is said, as a test server does
  const asked: { path: string; body: Record<string, string> }[] = [];
  await page.route("**/api/auth/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() as Record<string, string>;
    asked.push({ path, body });
    if (path === "/api/auth/code") return body.email.includes("@") ? route.fulfill({ json: { sent: true, dev: "" } }) : route.fulfill({ status: 400, json: { error: "email" } });
    if (body.code !== "424242") return route.fulfill({ status: 400, json: { error: "wrong" } });
    return body.email === "leader@example.com" ? route.fulfill({ json: { token: SESSION.leader, user: { id: "uleader1" } } }) : route.fulfill({ json: { ticket: "t".repeat(32), email: body.email } });
  });
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("textbox", { name: "邮箱" }).fill("leader@example.com");
  await page.getByRole("button", { name: "发验证码" }).click();
  await expect(page.getByText("验证码发到 leader@example.com 了")).toBeVisible();
  expect(asked[0]).toEqual({ path: "/api/auth/code", body: { email: "leader@example.com", lang: "zh" } });
  await expect(page.getByRole("button", { name: /秒后可以再发/ })).toBeDisabled();
  await page.getByRole("textbox", { name: "验证码" }).fill("111111");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("验证码不对。");
  await page.getByRole("textbox", { name: "验证码" }).fill("424242");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  // in: the page it was on, and the session kept where the site keeps it
  await expect(page.locator(".hero h1")).toHaveText("本周大米团 · 周五到货");
  expect(await page.evaluate(() => localStorage.getItem("changle.session"))).toBe(SESSION.leader);

  // an email that has no account yet: made right here, with what the site's sign-up needs, then in
  const other = await phone(browser);
  const signedUp: Record<string, unknown>[] = [];
  await other.route("**/api/auth/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() as Record<string, unknown>;
    if (path === "/api/auth/code") return route.fulfill({ json: { sent: true } });
    if (path === "/api/auth/verify") return route.fulfill({ json: { ticket: "t".repeat(32), email: body.email } });
    signedUp.push(body);
    if (String(body.phone).replace(/\D/g, "").length < 7) return route.fulfill({ status: 400, json: { error: "phone" } });
    return route.fulfill({ json: { token: SESSION.visitor, user: { id: "uvisitor" } } });
  });
  await other.goto("/tuan/my");
  await other.getByRole("textbox", { name: "邮箱" }).fill("new@example.com");
  await other.getByRole("button", { name: "发验证码" }).click();
  await other.getByRole("textbox", { name: "验证码" }).fill("123456");
  await other.getByRole("button", { name: "登录", exact: true }).click();
  await expect(other.getByText("new@example.com 还没有 changle.ca 账号。填这几项就注册好了，接着往下走。")).toBeVisible();
  await fits(other, "signing up, no account yet");
  // each of what it needs, said where it's missing
  await other.getByRole("button", { name: "注册，接着往下走" }).click();
  await expect(other.getByRole("alert")).toHaveText("写上你的名字。");
  await other.getByRole("textbox", { name: "你的名字" }).fill("小周");
  await other.getByRole("textbox", { name: "手机号" }).fill("604");
  await other.getByRole("textbox", { name: "所在城市" }).fill("Richmond");
  await other.getByRole("radio", { name: "不想说" }).check();
  await other.getByRole("button", { name: "注册，接着往下走" }).click();
  await expect(other.getByRole("alert")).toHaveText("需要年满 19 岁。");
  await other.getByText("我已年满 19 岁").click();
  await other.getByRole("button", { name: "注册，接着往下走" }).click();
  await expect(other.getByRole("alert")).toHaveText("手机号不对。");
  await other.getByRole("textbox", { name: "手机号" }).fill("604 555 0177");
  await other.getByRole("button", { name: "注册，接着往下走" }).click();
  // in: the site's sign-up got its ticket and what was typed, and the session is kept where the site keeps it
  await expect.poll(() => other.evaluate(() => localStorage.getItem("changle.session"))).toBe(SESSION.visitor);
  expect(signedUp.at(-1)).toMatchObject({ ticket: "t".repeat(32), name: "小周", phone: "604 555 0177", city: "Richmond", gender: "private", adult: true, bio: "" });
  expect(signedUp.at(-1)?.ac).toEqual(expect.any(Number));
});

test("sending a group buy on: the 接龙 text for a group chat, and a poster with a code to scan", async ({ browser, request, baseURL }) => {
  const { id } = await start(request);
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 2000], ["手切羊肉片", 1500]]);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "复制接龙文案" }).click();
  const text = (await copied(page)) ?? "";
  expect(text.split("\n").slice(0, 6)).toEqual(["五常大米 10kg · $38/袋", expect.stringMatching(/^\d+月\d+日 周. \d\d:\d\d 前下单$/), "3 个取货点，点链接选", `${baseURL}/tuan/t/${id}`, "", "【大米团（测试）】本周大米团 · 周五到货"]);
  expect(text).toContain("· 手切羊肉片 $16.99/磅（1 磅起）");
  expect(text).toContain("接龙（1 单）\n1. 王小美 五常大米 10kg×2、手切羊肉片 1.5 磅");
  expect(text).not.toMatch(/604/);

  // the poster: drawn on the phone, as large as a phone screen's picture, and saved from a button outside WeChat
  await page.getByRole("button", { name: "生成海报" }).click();
  const sheet = page.getByRole("dialog", { name: "分享海报" });
  const poster = sheet.locator("img.poster-img");
  await expect(poster).toBeVisible({ timeout: 15_000 });
  expect(await poster.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1080, 1440]);
  await expect(sheet.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", "本周大米团 · 周五到货 海报.jpg");
  await expect(sheet.getByText("在手机上长按图片")).toBeVisible();
  await fits(page, "the poster");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);

  // in WeChat: no button that can't work there, only the long press
  const wechat = await phone(browser, { session: SESSION.leader, userAgent: WECHAT });
  await wechat.goto(`/tuan/my/t/${id}`);
  await wechat.getByRole("button", { name: "更多工具" }).click();
  await wechat.getByRole("button", { name: "生成海报" }).click();
  await expect(wechat.locator("img.poster-img")).toBeVisible({ timeout: 15_000 });
  await expect(wechat.getByRole("link", { name: "保存图片" })).toHaveCount(0);
});

test("发小红书: edit and copy a group buy's post, then make one for the shop", async ({ browser, request, baseURL }) => {
  const { id, slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "发小红书" }).click();
  const sheet = page.getByRole("dialog", { name: "发小红书" });
  const poster = sheet.locator("img.poster-img");
  await expect(poster).toBeVisible({ timeout: 15_000 });
  const title = sheet.getByRole("textbox", { name: /标题/ });
  const body = sheet.getByRole("textbox", { name: /正文/ });
  await expect(title).toHaveValue(/大米团/);
  expect(Array.from(await title.inputValue()).length).toBeLessThanOrEqual(20);
  const text = await body.inputValue();
  for (const word of ["五常大米", "温哥华", "本拿比", "#温村好物"]) expect(text).toContain(word);
  // (the shop's own address as words to type, once: searching 温村好物 found nothing, Steve 2026-12-13)
  expect(text).toContain(`浏览器打开 changle.ca/tuan/s/${slug} 就能下单`);
  expect(text.replace(`changle.ca/tuan/s/${slug}`, "")).not.toMatch(/下单后发具体门牌|温哥华西区|http|changle\.ca|rice-test|pay@example/);
  await fits(page, "a group buy's Xiaohongshu post");

  await sheet.getByRole("button", { name: "复制标题" }).click();
  expect(await copied(page)).toBe(await title.inputValue());
  await body.fill("周五一起取米吧！");
  await sheet.getByRole("button", { name: "复制正文" }).click();
  expect(await copied(page)).toBe("周五一起取米吧！");
  await sheet.getByRole("button", { name: "复制链接" }).click();
  expect(await copied(page)).toBe(`${baseURL}/tuan/t/${id}?from=xhs`);

  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("button", { name: "发小红书" }).click();
  await expect(poster).toBeVisible({ timeout: 15_000 });
  await expect(title).toHaveValue(/大米团（测试）/);
  await fits(page, "a shop's Xiaohongshu post");
});

test("sending a shop on: its card's tiles dress it, show it, copy its link and make its poster", async ({ browser, request, baseURL }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  const shop = page.locator(".wb-card");
  await expect(shop.locator(".acts > *")).toHaveCount(4);
  await expect(shop.getByRole("link", { name: "看店铺主页" })).toHaveAttribute("href", `/tuan/s/${slug}`);
  await fits(page, "a shop's tiles");
  await shop.getByRole("button", { name: "复制链接" }).click();
  expect(await copied(page)).toBe(`${baseURL}/tuan/s/${slug}`);
  await expect(shop.getByRole("button", { name: "复制好了" })).toBeVisible();

  // the poster: drawn on the phone, the shop's name on its file
  await shop.getByRole("button", { name: "店铺海报" }).click();
  const sheet = page.getByRole("dialog", { name: "分享海报" });
  const poster = sheet.locator("img.poster-img");
  await expect(poster).toBeVisible({ timeout: 15_000 });
  expect(await poster.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1080, 1440]);
  await expect(sheet.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", "大米团（测试） 海报.jpg");
  await fits(page, "the shop's poster");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("the owner sets a shop up and starts a group buy by hand", async ({ browser }) => {
  const page = await phone(browser, { session: SESSION.owner });
  await page.goto("/tuan/my/owner");
  await expect(page.locator(".wb-title h1")).toHaveText("站长");
  const panel = page.locator(".panel", { hasText: "建店或改店" });
  await panel.getByText("自己填：建店、改店、开团").click();
  const slug = `demo-${word()}`;

  // a shop
  await expect(panel.getByRole("button", { name: "保存店铺" })).toBeDisabled();
  await panel.locator('input[name="slug"]').fill("Not A Slug");
  await panel.locator('input[name="shopname"]').fill("演示小店");
  await panel.getByRole("button", { name: "保存店铺" }).click();
  await expect(panel.locator(".problem")).toHaveText("没成：slug");
  await panel.locator('input[name="slug"]').fill(slug);
  await panel.locator('textarea[name="contact"]').fill("微信 demo-shop");
  await panel.locator('textarea[name="pay"]').fill("e-Transfer: demo@example.com");
  await expect(panel.locator('textarea[name="members"]')).toHaveValue("owner@example.com");
  await panel.getByRole("button", { name: "保存店铺" }).click();
  await expect(panel.getByText("店铺保存好了。")).toBeVisible();
  // (the new shop is the newest: the one shown, with nothing on sale yet)
  await expect(page.locator(".wb-name")).toHaveText("演示小店");
  await expect(panel.locator('select[name="shop"]')).toHaveValue(slug);

  // a group buy: what isn't one is said so, in the server's own word
  await expect(panel.getByRole("button", { name: "开团" })).toBeDisabled();
  await panel.locator('textarea[name="doc"]').fill("{ not json");
  await panel.getByRole("button", { name: "开团" }).click();
  await expect(panel.locator(".problem")).toHaveText("这不是合法的 JSON。");
  await panel.getByRole("button", { name: "填入样例" }).click();
  const sample = JSON.parse(await panel.locator('textarea[name="doc"]').inputValue()) as { items: Record<string, unknown>[] };
  delete sample.items[1].price;
  await panel.locator('textarea[name="doc"]').fill(JSON.stringify(sample));
  await panel.getByRole("button", { name: "开团" }).click();
  await expect(panel.locator(".problem")).toHaveText("没成：item #2");

  // the sample as it is: it closes at eight in the evening, Vancouver time, a week from now
  await panel.getByRole("button", { name: "填入样例" }).click();
  await panel.getByRole("button", { name: "开团" }).click();
  await expect(panel.getByText("开好了。")).toBeVisible();
  const see = await panel.getByRole("link", { name: "看开团页" }).getAttribute("href");
  await page.locator(".tabbar-tab", { hasText: "商品" }).click();
  const rows = page.locator(".wb-lists li");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("测试团 · 样例");
  await expect(rows).toContainText("20:00");
  await page.goto(see!);
  await expect(page.locator(".hero h1")).toHaveText("测试团 · 样例");
  await expect(page.locator(".shop-name")).toHaveText("演示小店");
  await expect(page.locator(".item")).toHaveCount(4);
  await expect(page.locator(".state")).toContainText("20:00");
});

test("the owner fills the forms from a file: a shop and its group buy in one go", async ({ browser }) => {
  const page = await phone(browser, { session: SESSION.owner });
  await page.goto("/tuan/my/owner");
  const panel = page.locator(".panel", { hasText: "建店或改店" });
  await panel.getByText("自己填：建店、改店、开团").click();
  const pick = panel.locator('input[type="file"]');
  const both = panel.getByRole("button", { name: "建店并开团" });
  const slug = `file-${word()}`;
  const name = `文件小店 ${slug.slice(5)}`; // both engines use one database: each run's shop has a name of its own
  const rows = page.locator(".wb-lists li");
  const json = (data: unknown) => ({ name: "import.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  const read = (shopName: string, title: string) => `读到了：店铺「${shopName}」，团「${title}」，2 样商品，1 个自提点，0 个送货区。还没有提交，看一眼再点下面的按钮。`;

  // what isn't a document is said so, and fills nothing
  await pick.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not json at all") });
  await expect(panel.locator(".problem")).toHaveText("这不是合法的 JSON。");
  await pick.setInputFiles(json(["a", "list"]));
  await expect(panel.locator(".problem")).toHaveText("这不是合法的 JSON。");
  await pick.setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(400_001, 32) });
  await expect(panel.locator(".problem")).toHaveText("文件太大了。");
  await expect(both).toHaveCount(0);
  await expect(panel.locator('textarea[name="doc"]')).toHaveValue("");
  await expect(panel.locator('input[name="slug"]')).toHaveValue("");

  // a shop with its group buy: the forms are filled in, and nothing is sent yet
  const offer = {
    title: "文件里的团",
    roster: "names",
    items: [
      { section: "牛肉/Beef", name: "样例牛腩 ～3/LB", detail: "Sample brisket · 炖煮都行", price: 899, unit: "lb", step: 500, least: 1000, perBuyer: 20000 },
      { section: "火锅/HOTPOT", name: "样例肥牛卷 0.5/LB", price: 800, unit: "portion", perBuyer: 50000 },
    ],
    points: [{ name: "样例自提点", address: "下单后发地址", hours: "周五" }],
    rules: [],
  };
  const about = { slug, name, contact: "微信 file-shop", pay: "测试：不用付款" };
  const broken = { ...offer, items: [offer.items[0], { ...offer.items[1], price: undefined }] };
  await pick.setInputFiles(json({ shop: about, offer: broken }));
  await expect(panel.getByText(read(name, "文件里的团"))).toBeVisible();
  await expect(panel.locator('input[name="slug"]')).toHaveValue(slug);
  await expect(panel.locator('input[name="shopname"]')).toHaveValue(name);
  await expect(panel.locator('select[name="kind"]')).toHaveValue("leader");
  await expect(panel.locator('textarea[name="pay"]')).toHaveValue("测试：不用付款");
  await expect(panel.locator('textarea[name="members"]'), "run by the owner unless the file says who").toHaveValue("owner@example.com");
  await expect(page.locator(".wb-name", { hasText: name })).toHaveCount(0);

  // one button: the shop, then the group buy in it. What went in and what didn't is said where the button is, and the button stays
  await both.click();
  await expect(panel.getByText("店铺保存好了。")).toBeVisible();
  await expect(panel.locator(".problem")).toHaveText("没成：item #2");
  await expect(both).toBeEnabled();
  // (the shop is in, with nothing on sale in it)
  await expect(page.locator(".wb-name")).toHaveText(name);

  // the file put right, and saying when it closes: the field says so too, and that's what is sent
  const closesAt = Math.floor((Date.now() + 3 * DAY) / 60_000) * 60_000;
  await pick.setInputFiles(json({ shop: { ...about, kind: "farm", members: ["owner@example.com", "leader@example.com"] }, offer: { ...offer, closesAt } }));
  await expect(panel.getByText(read(name, "文件里的团"))).toBeVisible();
  await expect(panel.locator(".problem")).toHaveCount(0);
  await expect(panel.locator('select[name="kind"]')).toHaveValue("farm");
  await expect(panel.locator('textarea[name="members"]')).toHaveValue("owner@example.com\nleader@example.com");
  await expect(panel.locator('input[name="closes"]')).toHaveValue(vancouverClock(closesAt).replace(" ", "T"));
  await both.click();
  await expect(panel.getByText("店铺保存好了。")).toBeVisible();
  await expect(panel.getByText("开好了。")).toBeVisible();
  await expect(both, "it went in: there is nothing left to press twice").toHaveCount(0);
  const seen = await panel.getByRole("link", { name: "看开团页" }).getAttribute("href");
  await expect(page.locator(".wb-name")).toHaveText(name);
  await page.locator(".tabbar-tab", { hasText: "商品" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("文件里的团");
  await expect(rows).toContainText(vancouverClock(closesAt).slice(11));
  await page.goto(seen!);
  await expect(page.locator(".hero h1")).toHaveText("文件里的团");
  await expect(page.locator(".shop-name")).toHaveText(name);
  await expect(page.locator(".item")).toHaveCount(2);
  await expect(page.locator(".tab")).toHaveText(["牛肉/Beef", "火锅/HOTPOT"]);

  // a group buy alone fills only its document: the shop is chosen from the list
  await page.goto("/tuan/my/owner");
  await panel.getByText("自己填：建店、改店、开团").click();
  await pick.setInputFiles(json({ ...offer, title: "第二个团" }));
  await expect(panel.getByText(read("—", "第二个团"))).toBeVisible();
  await expect(both).toHaveCount(0);
  await expect(panel.locator('input[name="slug"]')).toHaveValue("");
  await panel.locator('select[name="shop"]').selectOption(slug);
  await panel.getByRole("button", { name: "开团", exact: true }).click();
  await expect(panel.getByText("开好了。")).toBeVisible();
  await page.locator(".tabbar-tab", { hasText: "商品" }).click();
  await expect(rows).toHaveCount(2);
});

test("店铺 to 装修店铺 and back keeps the document, scroll and shop, and saving doesn't shift the form", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  const tile = page.locator(`.wb-card a[href="/tuan/my/s/${slug}"]`);
  await expect(tile).toBeVisible();
  await still(page);
  const y = await tile.evaluate((link) => {
    Object.assign(window, { marker: "my shops" });
    link.scrollIntoView({ block: "center" });
    return scrollY;
  });
  expect(y).toBeGreaterThan(0);
  await tile.click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}`);
  const heading = page.locator("h1");
  await expect(heading).toHaveText("装修店铺");
  await expect(heading).toBeFocused();
  expect(await page.evaluate(() => [(window as Window & { marker?: string }).marker, performance.getEntriesByType("navigation").length, scrollY])).toEqual(["my shops", 1, 0]);
  await expect(page.locator('[name="shopname"]')).toHaveValue("大米团（测试）");

  await expect(page.locator("html[data-flip]")).toHaveCount(0);
  await page.goBack();
  await expect(heading).toHaveText("店铺");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);

  // Hold even the pointer-down request. Read the first frame after the old page unmounts.
  const url = `**/api/my/shops/${slug}`;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route(url, async (route) => {
    await hold;
    await route.continue();
  });
  const refresh = page.waitForResponse(url);
  await tile.evaluate((link) => {
    const changes = new MutationObserver(() => {
      if (link.isConnected) return;
      changes.disconnect();
      requestAnimationFrame(() => {
        Object.assign(window, { firstName: document.querySelector<HTMLInputElement>('[name="shopname"]')?.value ?? "" });
      });
    });
    changes.observe(document.body, { childList: true, subtree: true });
  });
  try {
    await tile.click();
    await expect(heading).toHaveText("装修店铺");
    await page.waitForFunction(() => "firstName" in window);
    expect(await page.evaluate(() => (window as Window & { firstName?: string }).firstName)).toBe("大米团（测试）");
  } finally {
    release();
  }
  await refresh;
  await expect(page.locator(".dock")).toHaveCount(0);
  await page.locator("label.pick", { hasText: "手作暖调" }).click();
  const save = page.getByRole("button", { name: "保存", exact: true });
  await save.scrollIntoViewIfNeeded();
  await still(page);
  const before = await page.locator(".preview").boundingBox();
  await save.click();
  await expect(page.locator(".toast")).toContainText("存好了。");
  await still(page);
  expect(await page.locator(".preview").boundingBox()).toEqual(before);
});

test("a shop's own page: the merchant says who they are, and buyers see it, with the group buys taking orders and the earlier ones", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("link", { name: "装修店铺", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/s/${slug}$`));
  await expect(page.locator('[name="shopname"]')).toHaveValue("大米团（测试）");
  await expect(page.locator('[name="contact"]')).toHaveValue("微信 rice-test");
  // a name is needed
  await page.locator("summary").getByText("店铺资料", { exact: true }).click();
  await page.locator('[name="shopname"]').fill(" ");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.locator(".toast")).toHaveText("这里要写。");
  await page.locator('[name="shopname"]').fill("大米团");
  await page.locator('[name="kind"]').selectOption("farm");
  await page.locator('[name="about"]').fill("每周一团，周五到货。\n米面粮油和冷冻肉。");
  await page.locator('[name="email"]').fill("rice@example.com");
  await page.locator("summary").getByText("收款和许可", { exact: true }).click();
  for (const way of ["现金", "e-Transfer", "刷卡"]) await page.locator("label.choice", { hasText: way }).click();
  await page.locator('[name="pay-email"]').fill("pay@example.com");
  await page.locator('[name="card-fee"]').fill("3");
  await page.locator('[name="pay"]').fill("转账时请备注订单号。");
  await page.getByRole("button", { name: "卫生局营业许可" }).click();
  await page.getByRole("button", { name: "FOODSAFE 食品安全证书" }).click();
  await page.locator('[name="permit"]').fill("卫生局 12345");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("填了许可，要勾上声明才能保存。")).toBeVisible();
  const vouch = page.locator("label.choice", { hasText: "我确认以上许可信息真实有效" });
  await vouch.click();
  await page.locator('[name="permit"]').fill("卫生局 12345；FOODSAFE 67890");
  await expect(page.locator('[name="vouch"]')).not.toBeChecked();
  await vouch.click();
  await fits(page, "the shop's payment and permit fields");
  // 每日小结: off until asked for; the whole row ticks it
  await expect(page.locator('[name="summary"]')).not.toBeChecked();
  await page.locator("summary").getByText("每日小结", { exact: true }).click();
  await page.locator(".choice", { hasText: "每日小结邮件" }).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("存好了。")).toBeVisible();
  await page.reload();
  await expect(page.locator('[name="shopname"]')).toHaveValue("大米团");
  await expect(page.locator('[name="summary"]')).toBeChecked();
  await expect(page.locator('[name="kind"]')).toHaveValue("farm");

  // a later group buy, and the first one closed
  const later = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: { authorization: `Bearer ${SESSION.leader}` }, data: { ...offerDoc(Date.now() + 3 * DAY), title: "下周的团" } });
  expect(later.status()).toBe(201);
  await request.post(`/tuan/api/my/offers/${id}`, { headers: { authorization: `Bearer ${SESSION.leader}` }, data: { do: "close" } });

  // a buyer, from the group buy's page: the shop's name leads to its own page
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${(await later.json()).id}`);
  await buyer.locator(".hero a.shop-name").click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/s/${slug}$`));
  await expect(buyer).toHaveTitle("大米团 · 温村好物");
  await expect(buyer.locator(".shop-head h1")).toHaveText("大米团");
  await expect(buyer.locator(".shop-head .shop-facts")).toContainText("农场");
  await expect(buyer.locator(".shop-about-text")).toHaveText("每周一团，周五到货。\n米面粮油和冷冻肉。");
  // the permit is on the first screen, a chip under its name; tapped, all of it, and whose word it is
  const permit = buyer.locator(".shop-chips .shop-chip").first();
  await expect(permit).toHaveText("卫生许可");
  await expect(permit).toBeInViewport();
  await permit.click();
  const permits = buyer.getByRole("dialog");
  await expect(permits.getByText("卫生局 12345；FOODSAFE 67890")).toBeVisible();
  await expect(permits.getByText(/卫生局营业许可.*FOODSAFE 食品安全证书/)).toBeVisible();
  await expect(permits.getByText("店家自己填写，温村好物没有核实。")).toBeVisible();
  await buyer.goBack();
  await expect(permits).toHaveCount(0);
  await expect(buyer.getByRole("link", { name: "发邮件" })).toHaveAttribute("href", "mailto:rice@example.com");
  for (const way of ["现金", "e-Transfer", "刷卡另收 3%"]) await expect(buyer.getByText(way, { exact: true })).toBeVisible();
  await expect(buyer.getByRole("button", { name: "复制收款邮箱" })).toBeVisible();
  await expect(buyer.getByText("转账时请备注订单号。")).toBeVisible();
  await fits(buyer, "the shop's permits and ways to pay");
  const taking = buyer.locator(".shop-part", { has: buyer.locator(".shop-part-title", { hasText: "正在团购" }) });
  await expect(taking.locator("li")).toHaveCount(1);
  await expect(taking.locator("li")).toContainText("下周的团");
  const earlier = buyer.locator(".shop-part", { has: buyer.locator(".shop-part-title", { hasText: "开过的团" }) });
  await expect(earlier.locator("li")).toHaveText([/本周大米团 · 周五到货\s*已截单/]);
  await taking.getByRole("link", { name: /下周的团/ }).click();
  await expect(buyer.locator(".hero h1")).toHaveText("下周的团");
  // and from the shop's panel at the foot of a group buy's page
  await buyer.getByRole("link", { name: "这家店的其他团" }).click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/s/${slug}$`));
  await buyer.goto("/tuan/s/no-such-shop");
  await expect(buyer.locator(".empty h1")).toHaveText("没有这家店");

  // only the shop's own people change it
  const other = await phone(browser, { session: SESSION.visitor });
  await other.goto(`/tuan/my/s/${slug}`);
  await expect(other.locator(".empty p")).toHaveText("这个账号没有这家店。");
  await expect(other.locator('[name="shopname"]')).toHaveCount(0);
});

test("dressing a shop: a style, a color, a type, a cover and logo, a line, the parts in order and an album; buyers see it, and home's card", async ({ browser, request }) => {
  const { slug } = await start(request);
  // (both engines use one database: this run's line has a word of its own)
  const line = `每周现做的手工皂 ${word()}`;
  const jpeg = { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}`);
  await expect(page.locator("h1")).toHaveText("装修店铺");
  await page.locator("label.pick", { hasText: "手作暖调" }).click();
  await page.getByRole("radio", { name: "翡翠" }).check();
  await page.locator("label.pick", { hasText: "典雅" }).click();
  // the preview follows along
  await expect(page.locator(".preview")).toHaveClass(/theme-warm/);
  await expect(page.locator(".preview")).toHaveClass(/font-serif/);
  await page.locator('input[name="cover"]').setInputFiles(jpeg);
  await expect(page.locator(".preview-cover img")).toBeVisible();
  await page.locator('input[name="logo"]').setInputFiles(jpeg);
  await expect(page.locator(".preview .shop-logo img")).toBeVisible();
  await page.locator("summary").getByText("店铺资料", { exact: true }).click();
  await page.locator('input[name="tagline"]').fill(line);
  await expect(page.locator(".preview-line")).toHaveText(line);
  // about first, and no group buys on it
  await page.locator("summary").getByText("门面", { exact: true }).click();
  await page.getByRole("button", { name: "把「关于我们」往上移" }).click();
  await page.locator("label.part-pick", { hasText: "正在团购" }).click();
  await page.locator('input[name="gallery-photo"]').setInputFiles(jpeg);
  await expect(page.locator(".album-pic")).toHaveCount(1);
  await page.locator("summary").getByText("店铺资料", { exact: true }).click();
  await page.locator('input[name="wechat"]').fill("soap_lab");
  await page.locator('select[name="kind"]').selectOption("care");
  await fits(page, "dressing a shop");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("存好了。")).toBeVisible();

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".shop-page")).toHaveClass(/theme-warm/);
  await expect(buyer.locator(".shop-page")).toHaveClass(/font-serif/);
  await expect(buyer.locator(".cover .cover-img")).toBeVisible();
  await expect(buyer.locator(".shop-head .shop-logo img")).toBeVisible();
  await expect(buyer.locator(".shop-tagline")).toHaveText(line);
  await expect(buyer.locator(".shop-facts")).toContainText("手工皂·护肤");
  // its parts in its order: about first, the group buys left out
  await expect(buyer.locator(".shop-part-title")).toHaveText(["关于我们", "相册", "联系和付款"]);
  await buyer.getByRole("button", { name: /的照片 1$/ }).click();
  await expect(buyer.getByRole("dialog").locator("img.look-photo")).toBeVisible();
  await buyer.keyboard.press("Escape");
  await expect(buyer.getByRole("button", { name: "微信 soap_lab" })).toBeVisible();
  await fits(buyer, "a dressed shop's page");
  // its card in 商家 wears its cover and logo
  await buyer.goto("/tuan/shops");
  const card = buyer.locator(".store-cell", { hasText: line });
  await expect(card.locator(".store-wide img")).toBeVisible();
  await expect(card.locator(".store-logo img")).toBeVisible();
});

test("an account without a shop asks for one, a step at a time; the owner sends it back with a word, then lets it in", async ({ browser, browserName }) => {
  // (both browsers share a database, and an account asks for one shop: each has an account of its own)
  const session = browserName === "webkit" ? SESSION.askerWebkit : SESSION.askerChromium;
  const email = browserName === "webkit" ? "askerwebkit@example.com" : "askerchromium@example.com";
  const slug = `ask-${word()}`;
  const name = `周三小厨房 ${slug.slice(4)}`;

  // the way in, on the merchant's home
  const asker = await phone(browser, { session });
  await asker.goto("/tuan/my");
  const intro = asker.locator(".apply-intro");
  await expect(intro.getByRole("heading", { name: "开一家自己的小店" })).toBeVisible();
  await expect(intro).toContainText("不抽成");
  await fits(asker, "the way in to asking for a shop");
  await intro.getByRole("link", { name: "开始申请" }).click();
  await expect(asker).toHaveURL(/\/tuan\/my\/apply$/);
  await expect(asker).toHaveTitle("申请开店 · 温村好物");
  const progress = asker.getByRole("progressbar", { name: "申请开店" });
  await expect(progress).toHaveAttribute("aria-valuenow", "1");

  // what it sells: one tap, and on
  await expect(asker.getByRole("heading", { name: "你的店做什么？" })).toBeVisible();
  await expect(asker.getByRole("button", { name: "下一步" }), "nothing chosen yet: the tap is the way on").toHaveCount(0);
  await fits(asker, "asking for a shop: what it sells");
  await asker.getByRole("button", { name: "私厨" }).click();

  // its name and link, with the card buyers will see drawn as it's typed
  await expect(asker.getByRole("heading", { name: "给店起个名字" })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "2");
  await asker.getByRole("button", { name: "下一步" }).click();
  await expect(asker.getByRole("alert")).toHaveText("这里要写。");
  await asker.locator('[name="shopname"]').fill(name);
  // (the Latin letters in a name give a link to start from)
  await expect(asker.locator('[name="slug"]')).toHaveValue(slug.slice(4));
  // typed in capitals: the link is lower case
  await asker.locator('[name="slug"]').fill(slug.toUpperCase());
  const card = asker.locator(".apply-card");
  await expect(card).toContainText(name);
  await expect(card).toContainText(`changle.ca/tuan/s/${slug}`);
  await fits(asker, "asking for a shop: its name and link");
  await asker.locator(".wiz-more summary").click();

  // how buyers reach it and pay: all of it can wait
  await expect(asker.locator(".wiz-more summary")).toContainText("客人怎么找你、怎么付钱？");
  await expect(asker.getByRole("button", { name: "跳过" })).toBeVisible();
  await asker.locator('[name="about"]').fill("每周三开团，周五取。");
  const fillContactAndPayment = async () => {
    await asker.locator('[name="wechat"]').fill("kitchen-1");
    await asker.locator('[name="phone"]').fill("604-555-0198");
    await asker.locator('[name="email"]').fill("shop@example.com");
    await asker.locator("label.choice", { hasText: "e-Transfer" }).click();
    await asker.locator('[name="pay-email"]').fill("kitchen@example.com");
    await asker.locator('[name="pay"]').fill("下单后一天内转账。");
  };
  await fillContactAndPayment();
  await expect(asker.getByRole("button", { name: "下一步" })).toBeVisible();
  // Only this account's shop details and step survive a reload.
  const draft = () => asker.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith("tuan.apply."));
    return key ? JSON.parse(localStorage.getItem(key)!) : null;
  });
  await expect.poll(draft).toMatchObject({ step: 2, name, reachOpen: true });
  for (const field of ["contact", "reach", "pay", "pays"]) expect(await draft()).not.toHaveProperty(field);
  await asker.reload();
  await expect(asker.locator(".wiz-more summary")).toContainText("客人怎么找你、怎么付钱？");
  for (const field of ["wechat", "phone", "email", "pay"]) await expect(asker.locator(`[name="${field}"]`)).toHaveValue("");
  await fillContactAndPayment();
  await asker.getByRole("button", { name: "下一步" }).click();

  // last: a word for the site's owner, and the declaration
  await expect(asker.getByRole("heading", { name: "最后一步" })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "3");
  await expect(card).toContainText(name);
  await asker.getByRole("button", { name: "卫生局营业许可" }).click();
  await asker.locator("label.choice", { hasText: "我确认以上许可信息真实有效" }).click();
  await asker.locator('[name="note"]').fill("在三个群里接龙");
  await fits(asker, "asking for a shop: the last step");
  await asker.getByRole("button", { name: "提交申请" }).click();
  await expect(asker.getByRole("alert")).toHaveText("请先勾选上面的确认。");
  // the whole row ticks the box
  await asker.getByText("我确认：我有所卖食品需要的许可", { exact: false }).click();
  await expect(asker.locator('[name="declared"]')).toBeChecked();
  await asker.getByRole("button", { name: "提交申请" }).click();
  await expect(asker.getByRole("heading", { name: "申请交上去了" })).toBeVisible();
  await expect(asker.getByText(`站长看过以后，结果会发到 ${email}。`)).toBeVisible();
  const ready = asker.getByRole("link", { name: "先把店准备好" });
  await expect(ready).toHaveAttribute("href", "/tuan/my");
  expect(await asker.evaluate(() => localStorage.getItem("tuan.apply")), "sent: nothing kept").toBeNull();
  expect(await draft()).toBeNull();
  await ready.click();

  // waiting for the owner: where it stands, and no page yet
  const panel = asker.locator(".page-desk", { hasText: name });
  await expect(panel.locator(".wb-title .chip")).toHaveText("待审核");
  await expect(panel.locator(".asked-track")).toContainText(`结果会发到 ${email}`);
  await expect(panel.getByRole("link", { name: "修改申请" })).toHaveAttribute("href", "/tuan/my/apply");
  await expect(panel.getByRole("link", { name: "看店铺主页" })).toHaveCount(0);
  // (T108: every way to sell, to get one ready meanwhile)
  await expect(panel.getByRole("link", { name: "周末卖一批" })).toHaveAttribute("href", `/tuan/my/new/${slug}`);
  await expect(panel.locator(".wb-way")).toHaveCount(4);
  // its goods put up now: said that they're ready, and nobody sees them yet
  await panel.getByRole("button", { name: "每天都卖" }).click();
  await asker.getByRole("button", { name: "加商品" }).click();
  await asker.locator('[name="item-name"]').fill("红烧牛肉");
  await asker.locator('[name="item-price"]').fill("18");
  await asker.locator(".sheet").getByRole("button", { name: "确定" }).click();
  await asker.locator('[name="point-name"]').fill("温西家门口");
  await asker.getByRole("button", { name: "放好，开门后就开卖" }).click();
  await expect(asker.getByRole("heading", { name: "商品放好了" })).toBeVisible();
  await fits(asker, "its goods ready, and waiting");
  await asker.getByRole("link", { name: "回到今天" }).click();
  await expect(panel.locator('.wb-way[data-way="shelf"]')).toContainText("放好了 1 样，点这里接着加");
  expect((await asker.goto(`/tuan/s/${slug}`))?.status()).toBe(404);
  await expect(asker.getByText("没有这家店")).toBeVisible();

  // the owner: the asking under 站长, and sent back with a word on what to change
  const owner = await phone(browser, { session: SESSION.owner });
  await owner.goto("/tuan/my");
  await owner.locator(".tabbar-tab", { hasText: "站长" }).click();
  const asking = owner.locator("article", { has: owner.getByRole("heading", { name }) });
  await expect(asking).toContainText(email);
  await expect(asking).toContainText("在三个群里接龙");
  await fits(owner, "the owner's list of applications");
  await asking.getByRole("button", { name: "请店主补资料", exact: true }).click();
  await asking.getByRole("button", { name: "请店主补资料", exact: true }).click();
  await expect(asking.getByRole("alert")).toHaveText("退回要写一句要改什么。");
  await asking.locator('[name="reply"]').fill("请写上许可号和发证的卫生局。");
  await asking.getByRole("button", { name: "请店主补资料", exact: true }).click();
  await expect(asking.getByText("已退回，等对方修改")).toBeVisible();

  // the merchant: told what to change, then the asking as it was sent, at its last step
  await asker.goto("/tuan/my");
  await expect(panel.locator(".wb-title .chip")).toHaveText("退回修改");
  await expect(panel.getByText("请写上许可号和发证的卫生局。")).toBeVisible();
  await panel.getByRole("link", { name: "去修改" }).click();
  await expect(asker.getByRole("heading", { name: "最后一步" })).toBeVisible();
  await expect(asker.getByText("请写上许可号和发证的卫生局。")).toBeVisible();
  await expect(card).toContainText(name);
  await expect(asker.locator('[name="note"]')).toHaveValue("在三个群里接龙");
  // its name, a step back, as it was sent
  await asker.getByRole("button", { name: "改店名" }).click();
  await expect(asker.locator('[name="shopname"]')).toHaveValue(name);
  await expect(asker.locator('[name="slug"]')).toHaveValue(slug);
  await expect(asker.locator('[name="wechat"]')).toHaveValue("kitchen-1");
  await expect(asker.locator('[name="email"]')).toHaveValue("shop@example.com");
  await expect(asker.locator('[name="pay-email"]')).toHaveValue("kitchen@example.com");
  await asker.getByRole("button", { name: "下一步" }).click();
  await expect(asker.getByRole("button", { name: "卫生局营业许可" })).toHaveAttribute("aria-pressed", "true");
  await asker.locator('[name="permit"]').fill("Vancouver Coastal Health FP-1234");
  await asker.locator("label.choice", { hasText: "我确认以上许可信息真实有效" }).click();
  await asker.getByText("我确认：我有所卖食品需要的许可", { exact: false }).click();
  await asker.getByRole("button", { name: "改好了，重新提交" }).click();
  await expect(asker.getByRole("heading", { name: "改好了，交上去了" })).toBeVisible();
  await asker.getByRole("link", { name: "商家后台" }).click();
  await expect(panel.locator(".wb-title .chip")).toHaveText("待审核");

  // Let in while this phone stays on the pending shop's home.
  await asker.evaluate(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
  });
  const cheer = () => asker.evaluate((slug) => localStorage.getItem("tuan.cheered." + slug), slug);
  expect(await cheer()).toBeNull();
  await owner.reload();
  await asking.getByRole("button", { name: "通过", exact: true }).click();
  await expect(asking.getByText("通过以后这家店马上开通，会发邮件告诉申请人。")).toBeVisible();
  await asking.getByRole("button", { name: "开通这家店" }).click();
  await expect(asking).toHaveCount(0);

  // open: its page is there, and under it the way in for the next merchant
  await asker.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(panel.locator(".wb-title .chip")).toHaveCount(0);
  await expect.poll(cheer).toBe("waiting");
  await panel.locator(".tabbar-tab", { hasText: "店铺" }).click();
  await panel.getByRole("link", { name: "看店铺主页" }).click();
  await expect(asker.locator(".shop-head h1")).toHaveText(name);
  // (what it put up while it waited is on sale from the first minute)
  await expect(asker.getByText("红烧牛肉").first()).toBeVisible();
  await asker.locator(".shop-chips .shop-chip").first().click();
  await expect(asker.getByRole("dialog").getByText("Vancouver Coastal Health FP-1234")).toBeVisible();
  await asker.goBack();
  await expect(asker.getByRole("link", { name: "想开一家自己的小店？温村好物不抽成" })).toHaveAttribute("href", "/tuan/sell");
  // …which an account that has a shop is told, and sent home from
  await asker.goto("/tuan/my/apply");
  await expect(asker.getByRole("heading", { name: "这个账号已经有店了。" })).toBeVisible();
});

test("asking for a shop signed out: signing in comes first, then every step, and it's sent", async ({ browser, browserName }) => {
  const session = browserName === "webkit" ? SESSION.asker6 : SESSION.asker5;
  const email = browserName === "webkit" ? "asker6@example.com" : "asker5@example.com";
  const slug = `out-${word()}`;
  const page = await phone(browser);
  // the site's own sign-in, as a test server answers it
  await page.route("**/api/auth/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() as Record<string, string>;
    if (path === "/api/auth/code") return route.fulfill({ json: { sent: true, dev: "" } });
    return body.code === "424242" && body.email === email ? route.fulfill({ json: { token: session, user: { id: "u" } } }) : route.fulfill({ status: 400, json: { error: "wrong" } });
  });
  await page.goto("/tuan/my");
  await page.getByRole("link", { name: /还没有店？/ }).click();
  // signing in comes first: no step to fill in before it
  await expect(page.getByRole("heading", { name: "先登录" })).toBeVisible();
  await expect(page.locator(".kind-tiles")).toHaveCount(0);
  await fits(page, "asking for a shop: signing in first");
  await page.getByRole("textbox", { name: "邮箱" }).fill(email);
  await page.getByRole("button", { name: "发验证码" }).click();
  await page.getByRole("textbox", { name: "验证码" }).fill("424242");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  // then the steps
  await page.getByRole("button", { name: "烘焙甜点" }).click();
  await page.locator('[name="shopname"]').fill("周末烘焙");
  await page.locator('[name="slug"]').fill(slug);
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByText("我确认：我有所卖食品需要的许可", { exact: false }).click();
  await page.getByRole("button", { name: "提交申请" }).click();
  await expect(page.getByRole("heading", { name: "申请交上去了" })).toBeVisible();
  await expect(page.getByText(`站长看过以后，结果会发到 ${email}。`)).toBeVisible();
  await page.getByRole("link", { name: "先把店准备好" }).click();
  await expect(page.locator(".wb-name")).toHaveText("周末烘焙");
  await expect(page.locator(".wb-title .chip")).toHaveText("待审核");
});

test("今天 opens a shop on what's waiting, a tile each, and how it's doing: today and the last seven days, a bar a day; what sells best is under 商品", async ({ browser, request }) => {
  const at = await start(request);
  const first = (await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000], ["土鸡蛋 30 枚", 1000]])).order.code;
  await order(request, at.id, { name: "李先生", phone: "604 555 0102" }, [["五常大米 10kg", 2000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${at.slug}`);
  const sales = page.locator(".wb-sales");
  await expect(sales.locator(".wb-sales-now")).toHaveText("今天卖了$127.502 单");
  await expect(sales.locator(".wb-sales-week")).toHaveText("近 7 天 $127.50 · 2 单 · 平均一单 $63.75");
  await expect(sales.locator(".wb-bar")).toHaveCount(7);
  await expect(sales.locator(".wb-bar").last()).toHaveClass(/wb-bar-today/);
  const tiles = page.locator(".wb-tile");
  await expect(tiles).toHaveText(["2待确认", "2待收款", "2待交货"]);
  await page.locator(".tabbar-tab", { hasText: "商品" }).click();
  await expect(page.locator(".wb-ranked li")).toHaveText([/^五常大米 10kg\s*2 单$/, /^土鸡蛋 30 枚\s*1 单$/]);
  await page.locator(".tabbar-tab", { hasText: "今天" }).click();
  // confirmed and paid: no longer waiting for that
  const move = (data: Record<string, unknown>) => request.post(`/tuan/api/my/orders/${first}`, { headers: as(SESSION.leader), data });
  const confirmed = await move({ do: "confirm" });
  expect(confirmed.ok()).toBe(true);
  expect((await move({ do: "paid", on: true, expectedRev: (await confirmed.json()).order.rev, expectedDue: 5150 })).ok()).toBe(true);
  await page.reload();
  await expect(tiles).toHaveText(["1待确认", "1待收款", "2待交货"]);
  // goods running low: three or fewer left
  const low = page.locator(".wb-row", { hasText: "土鸡蛋 30 枚" });
  await expect(low).toHaveCount(0);
  await order(request, at.id, { name: "张阿姨", phone: "778 555 0103" }, [["土鸡蛋 30 枚", 7000]]);
  await page.reload();
  await expect(low).toHaveText(/^土鸡蛋 30 枚\s*还剩 2 盒$/);
  await fits(page, "今天, with a shop's pulse");
});

test("the merchant finds an order by a name, a phone's digits or its code, and sees a buyer who's back again", async ({ browser, request }) => {
  const at = await start(request);
  const first = (await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]])).order.code;
  await order(request, at.id, { name: "李先生", phone: "604 555 0102" }, [["土鸡蛋 30 枚", 1000]]);
  await order(request, at.id, { name: "张阿姨", phone: "778 555 0103" }, [["土鸡蛋 30 枚", 1000]]);
  const again = (await order(request, at.id, { name: "王小美", phone: "(604) 555-0101" }, [["土鸡蛋 30 枚", 1000]])).order.code;
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${at.id}`);
  await expect(page.locator(".orders > li")).toHaveCount(4);
  // back again: the same phone, however it was typed, ordered here before
  await expect(page.locator(".order", { hasText: again }).locator(".order-again")).toHaveText("回头客 · 第 2 次");
  await expect(page.locator(".order", { hasText: first }).locator(".order-again")).toHaveCount(0);
  const find = page.getByRole("searchbox", { name: "搜名字、电话或订单号" });
  await find.fill("王小美");
  await expect(page.locator(".orders > li")).toHaveCount(2);
  await find.fill("0103");
  await expect(page.locator(".order-who strong")).toHaveText(["张阿姨"]);
  await find.fill(again.toLowerCase());
  await expect(page.locator(".order-who .hint")).toContainText([again]);
  await expect(page.locator(".orders > li")).toHaveCount(1);
  await find.fill("没有这个人");
  await expect(page.getByText("没有符合的订单。")).toBeVisible();
  await find.fill("");
  await expect(page.locator(".orders > li")).toHaveCount(4);
});

test("an order's page keeps itself up to date: the merchant confirms, takes the money, the goods come in, it's handed over; each is said and its step fills in", async ({ browser, request }) => {
  const at = await start(request);
  const code = (await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]])).order.code;
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${code}`);
  await buyer.fill('input[name="tail"]', "0101");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".stage-title")).toHaveText("等商家确认");
  await expect(buyer.locator(".live")).toHaveText("实时更新");
  await expect(buyer.locator(".track-done")).toHaveCount(1);
  // told on the phone as it moves: an iPhone, once the app is on its home screen (this one's in Safari)
  const notify = buyer.getByRole("button", { name: "通知我" });
  await expect(notify).toHaveAttribute("aria-pressed", "false");
  await notify.click();
  await taught(buyer);
  const merchant = (data: Record<string, unknown>) => request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data });
  // (the page asks again every 20 seconds, and as soon as it's looked at again: here, the latter)
  const lookAgain = () => buyer.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const confirmed = await merchant({ do: "confirm" });
  expect(confirmed.ok()).toBe(true);
  await lookAgain();
  await expect(buyer.locator(".stage-title")).toHaveText("已确认，等到货");
  await expect(buyer.locator(".stage-line")).toHaveText("商家已确认，按店家说明付款");
  await expect(buyer.locator(".toast")).toHaveText("商家确认了你的订单");
  await expect(buyer.locator(".track-step[data-new]")).toHaveCount(1);
  expect((await merchant({ do: "paid", on: true, expectedRev: (await confirmed.json()).order.rev, expectedDue: 3800 })).ok()).toBe(true);
  await lookAgain();
  await expect(buyer.locator(".stage-title")).toHaveText("已确认，等到货");
  await expect(buyer.locator(".stage-line")).toHaveText("已付款");
  await expect(buyer.locator(".toast")).toHaveText("商家收到了你的付款");
  expect((await request.post(`/tuan/api/my/offers/${at.id}`, { headers: as(SESSION.leader), data: { do: "arrived", note: "周六上午 10 点到 12 点" } })).ok()).toBe(true);
  await lookAgain();
  await expect(buyer.locator(".stage-title")).toHaveText("可以取货了");
  await expect(buyer.locator(".ticket-note")).toContainText(/周六上午 10 点到 12 点$/);
  await expect(buyer.locator(".toast")).toHaveText("到货了！");
  await fits(buyer, "an order's page, its goods in");
  expect((await merchant({ do: "picked", on: true })).ok()).toBe(true);
  await lookAgain();
  await expect(buyer.locator(".stage-title")).toHaveText("已交付");
  await expect(buyer.locator(".stage-line")).toHaveText("谢谢光顾。");
  await expect(buyer.locator(".ticket-stamp")).toContainText("已取货");
  // done: no more asking
  await expect(buyer.locator(".live")).toHaveCount(0);
});

test("new orders, said out loud: one placed while the merchant's page is open drops in ringed and a toast says so and takes you to it; out of sight, the tab's title counts them; the sound is the merchant's to turn off, on this phone", async ({ browser, request }) => {
  const at = await start(request);
  await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.clock.install();
  await merchant.goto(`/tuan/my/t/${at.id}`);
  await merchant.getByRole("button", { name: "更多工具" }).click();
  const sound = merchant.getByRole("button", { name: "提醒音" });
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  // with the phone locked too: an iPhone, once the app is on its home screen
  await merchant.getByRole("button", { name: "锁屏通知" }).click();
  await taught(merchant);
  await expect(merchant.locator(".ding-row .live")).toHaveText("新订单会自己出现");
  await expect(merchant.locator(".order")).toHaveCount(1);
  await expect(merchant.locator(".order[data-came]")).toHaveCount(0);

  // a buyer orders, and the page looks again by itself (every 30 seconds)
  const next = (await order(request, at.id, { name: "李明", phone: "604 555 0102" }, [["五常大米 10kg", 1000]])).order.code;
  await merchant.clock.fastForward(30_000);
  await expect(merchant.locator(".toast")).toContainText("来了一个新订单");
  await expect(merchant.locator(".order[data-came]")).toHaveCount(1);
  await expect(merchant.locator(`#order-${next}`)).toHaveAttribute("data-came", "");
  await merchant.locator(".toast").getByRole("button", { name: "去看看" }).click();
  await expect(merchant.locator(".toast")).toHaveCount(0);
  // confirmed: it isn't new any more, so it isn't ringed
  await merchant.locator(`#order-${next}`).getByRole("button", { name: "确认", exact: true }).click();
  await expect(merchant.locator(".order[data-came]")).toHaveCount(0);

  // out of sight: the tab's title counts what came in, until the page is looked at again
  const title = await merchant.title();
  const seen = (on: boolean) =>
    merchant.evaluate((on) => {
      Object.defineProperty(document, "hidden", { value: !on, configurable: true });
      Object.defineProperty(document, "visibilityState", { value: on ? "visible" : "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, on);
  await seen(false);
  await order(request, at.id, { name: "张华", phone: "604 555 0103" }, [["五常大米 10kg", 1000]]);
  await order(request, at.id, { name: "赵兰", phone: "604 555 0104" }, [["五常大米 10kg", 1000]]);
  await merchant.clock.fastForward(30_000);
  await expect(merchant).toHaveTitle(`(2) 新订单 · ${title}`);
  await seen(true);
  await expect(merchant).toHaveTitle(title);
  await expect(merchant.locator(".order[data-came]")).toHaveCount(2);

  // the sound off stays off on this phone
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await merchant.reload();
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await expect(merchant.getByRole("button", { name: "提醒音" })).toHaveAttribute("aria-pressed", "false");
});

test("new orders on the merchant's home: it looks again every minute, says how many came in, and rings the group buy they came to", async ({ browser, request }) => {
  const at = await start(request);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.clock.install();
  await merchant.goto("/tuan/my");
  await expect(merchant.locator(".ding-row")).toBeVisible();
  const row = merchant.locator(".wb-lists li").filter({ has: merchant.locator(`a[href$="/my/t/${at.id}"]`) });
  await expect(row).toBeVisible();
  await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  await order(request, at.id, { name: "李明", phone: "604 555 0102" }, [["五常大米 10kg", 1000]]);
  await merchant.clock.fastForward(60_000);
  await expect(merchant.locator(".toast")).toHaveText("来了 2 个新订单");
  await expect(row).toHaveAttribute("data-came", "");
  await fits(merchant, "the merchant's home, new orders come in");
});

test("a merchant who runs several shops sees one at a time, picked along the top with what waits in each; the pick stays on the phone, and ?shop= picks one", async ({ browser, request }) => {
  const older = await shopOnly(request);
  const made = await request.post(`/tuan/api/my/shops/${older.slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  expect(made.status(), await made.text()).toBe(201);
  const olderOffer = ((await made.json()) as { id: string }).id;
  const newer = await shopOnly(request);
  await order(request, olderOffer, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);

  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto("/tuan/my");
  const shown = merchant.locator(".wb-name");
  // the newest first, alone; that others have orders waiting is said beside its name
  await expect(shown).toHaveText(newer.name);
  await expect(merchant.locator(".wb-others")).toBeVisible();
  // the others behind it, each with what waits in it
  await merchant.locator(".wb-shop").click();
  const sheet = merchant.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: newer.name })).toHaveAttribute("aria-pressed", "true");
  const other = sheet.getByRole("button", { name: older.name });
  await expect(other).toContainText("1 单待确认");
  await fits(merchant, "another shop of several");
  await other.click();
  await expect(sheet).toHaveCount(0);
  await expect(shown).toHaveText(older.name);
  await expect(merchant.locator(".wb-tile").first()).toHaveText("1待确认");
  await fits(merchant, "the merchant's home, one of several shops");
  // on every place along the bottom, and kept on this phone
  await merchant.locator(".tabbar-tab", { hasText: "订单" }).click();
  await expect(shown).toHaveText(older.name);
  await expect(merchant.locator(".wb-order")).toHaveCount(1);
  await merchant.reload();
  await expect(shown).toHaveText(older.name);
  // a link can pick one: the address loses it once read
  await merchant.goto(`/tuan/my?shop=${newer.slug}`);
  await expect(shown).toHaveText(newer.name);
  await expect(merchant).toHaveURL(/\/tuan\/my$/);
});

test("what buyers say: a buyer reviews an order in their hands from its page; the shop's page shows it; the merchant answers from their home, and the buyer sees the answer", async ({ browser, request }) => {
  const at = await start(request);
  const code = (await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]])).order.code;
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${code}`);
  await buyer.fill('input[name="tail"]', "0101");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".track")).toBeVisible();
  // not in their hands yet: nothing to review
  await expect(buyer.getByRole("heading", { name: "这一单怎么样？" })).toHaveCount(0);
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "这一单怎么样？" })).toBeVisible();
  // (stars first: nothing to send, or to write, before some are picked)
  await expect(buyer.getByRole("button", { name: "发表评价" })).toHaveCount(0);
  await buyer.getByRole("radio", { name: "4 星" }).check();
  await buyer.locator('textarea[name="words"]').fill("米很香，下次还买");
  // a picture or two (评价带照片): each sent as it's picked, one taken back out
  // (two pictures that differ: the same one picked twice is one picture)
  const drawn = async (fill: string) =>
    Buffer.from(
      await buyer.evaluate(async (color) => {
        const canvas = new OffscreenCanvas(160, 120);
        const pen = canvas.getContext("2d");
        if (pen) {
          pen.fillStyle = color;
          pen.fillRect(0, 0, 160, 120);
        }
        let text = "";
        for (const byte of new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer())) text += String.fromCharCode(byte);
        return btoa(text);
      }, fill),
      "base64",
    );
  await buyer.locator('input[name="photo"]').setInputFiles({ name: "rice.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") });
  await expect(buyer.locator(".album-pic")).toHaveCount(1);
  await buyer.locator('input[name="photo"]').setInputFiles({ name: "bag.png", mimeType: "image/png", buffer: await drawn("#c84") });
  await expect(buyer.locator(".album-pic")).toHaveCount(2);
  await fits(buyer, "a review being written, with pictures");
  await buyer.getByRole("button", { name: "去掉第 2 张照片" }).click();
  await expect(buyer.locator(".album-pic")).toHaveCount(1);
  await buyer.getByRole("button", { name: "发表评价" }).click();
  await expect(buyer.getByRole("heading", { name: "谢谢你的评价" })).toBeVisible();
  await expect(buyer.locator(".star-picks")).toHaveCount(0);
  await expect(buyer.locator(".review .stars")).toHaveAttribute("aria-label", "4 星");
  await expect(buyer.locator(".review-words")).toHaveText("米很香，下次还买");
  await expect(buyer.locator(".review .review-photo")).toHaveCount(1);
  await fits(buyer, "an order's page with its review");
  // the shop's page: under its name, then the review, its buyer's name kept short
  await buyer.goto(`/tuan/s/${at.slug}`);
  await expect(buyer.locator(".shop-head .shop-stars")).toHaveText("1 条评价");
  await expect(buyer.locator("#reviews .review")).toHaveCount(1);
  await expect(buyer.locator("#reviews .review-name")).toHaveText("王*美");
  await expect(buyer.locator("#reviews .review")).toContainText("买了：五常大米 10kg");
  // (有用: not to one's own review; another phone can say it)
  await expect(buyer.locator("#reviews .helpful")).toHaveCount(0);
  const other = await phone(browser);
  await other.goto(`/tuan/s/${at.slug}`);
  // (its answer waited for: a reload doesn't cut it short)
  await Promise.all([other.waitForResponse((res) => res.url().endsWith("/helpful") && res.ok()), other.locator("#reviews .helpful").click()]);
  await expect(other.locator("#reviews .helpful")).toHaveAttribute("aria-pressed", "true");
  await expect(other.locator("#reviews .helpful")).toHaveText("有用 1");
  await other.reload();
  await expect(other.locator("#reviews .helpful")).toHaveAttribute("aria-pressed", "true");
  await expect(other.locator("#reviews .helpful")).toHaveText("有用 1");
  await buyer.reload();
  await expect(buyer.locator("#reviews .helpful-count")).toHaveText("1 人觉得有用");
  // its picture, small; tapped, large
  await buyer.locator("#reviews").getByRole("button", { name: "王*美 的第 1 张照片" }).click();
  await expect(buyer.locator(".sheet .look-photo")).toHaveAttribute("alt", "王*美 的第 1 张照片");
  await expect(buyer.locator(".sheet .look-photo")).toHaveJSProperty("complete", true);
  await fits(buyer, "a review's pictures, large");
  await buyer.keyboard.press("Escape");
  // the merchant answers from their home
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my?shop=${at.slug}`);
  await merchant.getByRole("link", { name: "评价 · 1 条待回复" }).click();
  await expect(merchant).toHaveURL("/tuan/my/shop");
  await expect(merchant.locator(".sheet .review-words")).toHaveText("米很香，下次还买");
  await merchant.locator('.sheet textarea[name="reply"]').fill("谢谢！下周还有新米");
  await merchant.locator(".sheet").getByRole("button", { name: "回复", exact: true }).click();
  await expect(merchant.locator(".sheet .review-reply")).toContainText("谢谢！下周还有新米");
  await expect(merchant.locator(".sheet").getByRole("button", { name: "改回复" })).toBeVisible();
  // (a merchant can't take a review down: only the site's owner)
  await expect(merchant.locator(".sheet").getByRole("button", { name: "隐藏" })).toHaveCount(0);
  await merchant.keyboard.press("Escape");
  await expect(merchant.getByRole("button", { name: "评价", exact: true })).toBeVisible();
  await expect(merchant.locator(".wb-card .rating")).toHaveText("1 条评价");
  await buyer.reload();
  await expect(buyer.locator("#reviews .review-reply")).toContainText("谢谢！下周还有新米");

  // 大家晒的图: the good's page has the picture in a row; tapped, large, with what they said
  const offer = (await (await request.get(`/tuan/api/offers/${at.id}`)).json()) as { items: { id: string; name: string }[] };
  const rice = offer.items.find((item) => item.name === "五常大米 10kg");
  await buyer.goto(`/tuan/t/${at.id}/${rice?.id}`);
  const shots = buyer.locator("section[aria-labelledby='good-shots']");
  await expect(shots.locator(".panel-title")).toHaveText("大家晒的图");
  await expect(shots.locator(".row-between .hint")).toHaveText("1 条带图评价");
  await shots.getByRole("button", { name: "王*美 的第 1 张照片" }).click();
  await expect(buyer.locator(".sheet .shot-said .review-words")).toHaveText("米很香，下次还买");
  await fits(buyer, "a good's buyer pictures, large");
  await buyer.keyboard.press("Escape");

  // three more reviews, without pictures: the shop's sheet of them all, or those with pictures only
  for (const [phone, words] of [["604 555 0102", "好吃"], ["604 555 0103", "很新鲜"], ["604 555 0104", "下次还买"]]) {
    const more = (await order(request, at.id, { name: "李明", phone }, [["土鸡蛋 30 枚", 1000]])).order.code;
    expect((await request.post(`/tuan/api/my/orders/${more}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
    expect((await request.post(`/tuan/api/orders/${more}/review`, { headers: { "x-tail": phone.slice(-4) }, data: { stars: 5, words } })).ok()).toBe(true);
  }
  await buyer.goto(`/tuan/s/${at.slug}`);
  await buyer.getByRole("button", { name: "看全部 4 条评价" }).click();
  const sheet = buyer.locator(".sheet");
  await expect(sheet.getByRole("button", { name: "全部 4" })).toHaveAttribute("aria-pressed", "true");
  await sheet.getByRole("button", { name: "有图 1" }).click();
  await expect(sheet.locator(".review")).toHaveCount(1);
  await expect(sheet.locator(".review-words")).toHaveText("米很香，下次还买");
  // back to all: the first three, then the rest
  await sheet.getByRole("button", { name: "全部 4" }).click();
  await expect(sheet.locator(".review")).toHaveCount(3);
  await sheet.getByRole("button", { name: "再看一些" }).click();
  await expect(sheet.locator(".review")).toHaveCount(4);
});

test("the orders download as a spreadsheet; in WeChat, which can't save files, the page says where to do it", async ({ browser, request }) => {
  const { id } = await start(request);
  await order(request, id, { name: "王阿姨", phone: "604-555-0134" }, [["五常大米", 2000], ["手切羊肉片", 1500]]);
  await order(request, id, { name: "=HYPERLINK(\"http://x\")", phone: "16045550177" }, [["土鸡蛋", 1000]], { note: "放门口, 谢谢" });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "导出表格" }).click()]);
  // (some browsers save spaces in a file's name as underscores)
  expect(file.suggestedFilename()).toMatch(/^本周大米团[ _]·[ _]周五到货[ _]订单[ _]\d{4}-\d{2}-\d{2}\.csv$/);
  const bytes = await readFile(await file.path());
  expect([...bytes.subarray(0, 3)], "it starts with the mark that tells Excel it's UTF-8").toEqual([0xef, 0xbb, 0xbf]);
  const rows = bytes.toString("utf8").slice(1).split("\r\n");
  expect(rows.pop(), "every row ends with CRLF").toBe("");
  expect(rows[0]).toBe("序号,订单号,状态,称呼,电话,微信,取货方式,自提点或送货区,地址,备注,商品,单位,单价,数量,实际重量,金额,运费,优惠,退回,应收,已收款,已取货或寄出,快递单号,下单时间,预约时间");
  expect(rows).toHaveLength(4);
  expect(rows[1]).toMatch(/^1,[2-9A-HJKMNP-Z]{6},待确认,王阿姨,604-555-0134,,自提,温哥华西区,,,五常大米 10kg,袋,38\.00,2,,76\.00,0\.00,,,101\.49,,,,\d{4}-\d{2}-\d{2} \d{2}:\d{2},$/);
  expect(rows[2]).toMatch(/^1,[2-9A-HJKMNP-Z]{6},待确认,王阿姨,,,,,,,手切羊肉片,磅,16\.99,1\.5,,25\.49,,,,,,,,,$/);
  // what a buyer typed never runs as a formula, and a comma stays inside its field
  expect(rows[3]).toMatch(/^2,[2-9A-HJKMNP-Z]{6},待确认,"'=HYPERLINK\(""http:\/\/x""\)",1-604-555-0177,,自提,温哥华西区,,"放门口, 谢谢",土鸡蛋 30 枚,盒,13\.50,1,,13\.50,0\.00,,,13\.50,,,/);

  // in English, the words are English
  await page.evaluate(() => localStorage.setItem("tuan.lang", "en"));
  await page.reload();
  await page.getByRole("button", { name: "More tools" }).click();
  const [english] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export to a spreadsheet" }).click()]);
  expect(english.suggestedFilename()).toMatch(/[ _]orders[ _]\d{4}-\d{2}-\d{2}\.csv$/);
  expect((await readFile(await english.path(), "utf8")).split("\r\n")[1]).toMatch(/^1,[2-9A-HJKMNP-Z]{6},To confirm,王阿姨,604-555-0134,,Pickup,温哥华西区,,,五常大米 10kg,bag,38\.00,/);

  // in WeChat: no file, but where to get it
  const wechat = await phone(browser, { session: SESSION.leader, userAgent: WECHAT });
  let saved = false;
  wechat.on("download", () => void (saved = true));
  await wechat.goto(`/tuan/my/t/${id}`);
  await wechat.getByRole("button", { name: "更多工具" }).click();
  await wechat.getByRole("button", { name: "导出表格" }).click();
  await expect(wechat.locator(".sheet h2")).toHaveText("到浏览器里导出");
  await expect(wechat.locator(".sheet")).toContainText("点右上角的「…」，选「在浏览器打开」");
  expect(saved).toBe(false);
  await wechat.goBack();
  await expect(wechat.locator(".sheet")).toHaveCount(0);
});

test("the merchant's pages come in a script of their own: a buyer never downloads it, and when it can't be fetched the page says so", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  const scripts: string[] = [];
  page.on("request", (sent) => {
    if (sent.url().endsWith(".js")) scripts.push(new URL(sent.url()).pathname);
  });
  const theirs = (name: string) => scripts.some((path) => new RegExp(`/tuan/assets/${name}-[A-Z0-9]+\\.js$`).test(path));
  // a buyer's pages: the group buy, an order, home
  await page.goto(url);
  await expect(page.locator(".item").first()).toBeVisible();
  await page.goto("/tuan/");
  await expect(page.locator(".hero h1")).toBeVisible();
  expect(theirs("app")).toBe(true);
  expect(theirs("my"), "a buyer's page never downloads the merchant's").toBe(false);
  // a merchant's page fetches it
  await page.goto("/tuan/my");
  await expect(page.locator(".wb-name")).toHaveText("大米团（测试）");
  expect(theirs("my")).toBe(true);
  // when it can't be fetched: said so, and trying again brings it
  // (nor by the address it's asked for a second time: src/client/again.ts)
  const script = /\/tuan\/assets\/my-[A-Z0-9]+\.js/;
  await page.route(script, (route) => route.abort());
  await page.reload();
  await expect(page.locator(".empty h1")).toHaveText("连不上，看看网络再试一次");
  await page.unroute(script);
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.locator(".wb-name")).toHaveText("大米团（测试）");
});

test("on a small phone: the merchant's pages fit, and everything to tap is big enough", async ({ browser, request }) => {
  const { id, slug } = await start(request, { title: "本周大米团 · 周五到货 · 冷冻肉和米面粮油一起团" });
  await threeOrders(request, id);
  const page = await phone(browser, { viewport: { width: 320, height: 568 }, session: SESSION.owner });

  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".wb-todo")).toBeVisible();
  await fits(page, "今天");
  await page.locator(".tabbar-tab", { hasText: "订单" }).click();
  await expect(page.locator(".wb-order").first()).toBeVisible();
  await fits(page, "订单");
  await page.locator(".tabbar-tab", { hasText: "商品" }).click();
  await expect(page.locator(".wb-ways")).toBeVisible();
  await fits(page, "商品");
  await page.locator(".tabbar-tab", { hasText: "店铺" }).click();
  await expect(page.locator(".wb-card")).toBeVisible();
  await fits(page, "店铺");
  await page.locator(".tabbar-tab", { hasText: "站长" }).click();
  await expect(page.locator("form.stack")).toHaveCount(2);
  await fits(page, "站长, with the owner's panel");
  await page.getByText("自己填：建店、改店、开团").click();
  await fits(page, "the owner's own forms");
  const file = { shop: { slug: "a-shop-with-a-long-address", name: "名字很长很长的一家测试小店 A Shop With A Long Name" }, offer: { title: "本周大米团 · 周五到货 · 冷冻肉和米面粮油一起团", items: [], points: [], rules: [] } };
  await page.locator('.panel input[type="file"]').setInputFiles({ name: "import.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await expect(page.getByRole("button", { name: "建店并开团" })).toBeVisible();
  await fits(page, "the owner's panel with a file read in");
  await page.goto(`/tuan/my/s/${slug}`);
  await page.locator("summary").getByText("店铺资料", { exact: true }).click();
  await expect(page.locator('[name="shopname"]')).toBeVisible();
  await fits(page, "what a shop says about itself");
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head h1")).toBeVisible();
  await fits(page, "a shop's own page");
  await page.goto(`/tuan/my/t/${id}`);
  await expect(page.locator(".order")).toHaveCount(3);
  await fits(page, "a group buy's orders");
  await page.locator(".order", { hasText: "陈太" }).getByRole("button", { name: "称重" }).click();
  await fits(page, "the scale");
  await page.getByRole("button", { name: "关闭" }).click();
  await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "备货单" }).click();
  await expect(page.locator(".sheet-table")).toBeVisible();
  await fits(page, "what to get ready");
  await page.getByRole("button", { name: "分拣单" }).click();
  await expect(page.locator(".who").first()).toBeVisible();
  await fits(page, "what goes where");

  const out = await phone(browser, { viewport: { width: 320, height: 568 } });
  await out.goto("/tuan/my");
  await expect(out.locator(".panel-title")).toHaveText("商家请先登录");
  await fits(out, "the sign-in prompt");
});

test("顾客名单: the merchant finds each customer once, sorts them, calls one, and sends the ones picked a coupon", async ({ browser, request }) => {
  const at = await start(request);
  await order(request, at.id, { name: "王阿姨", phone: "604 555 0151" }, [["五常大米 10kg", 1000]]);
  await order(request, at.id, { name: "李雷", phone: "604 555 0152" }, [["五常大米 10kg", 3000]]);
  await order(request, at.id, { name: "王小美", phone: "604 555 0151" }, [["五常大米 10kg", 1000]]);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/shop?shop=${at.slug}`);
  await merchant.getByRole("link", { name: "顾客名单" }).click();
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/s/${at.slug}/customers$`));
  await expect(merchant.locator(".hero h1")).toHaveText("顾客名单");
  await expect(merchant.getByText("共 2 位顾客 · 1 位回头客")).toBeVisible();
  // the latest first; each number once, by its latest name
  await expect(merchant.locator(".customer-who strong")).toHaveText(["王小美", "李雷"]);
  await expect(merchant.locator(".customer").first()).toContainText("回头客");
  await expect(merchant.locator(".customer").first()).toContainText("2 单 · $76.00");
  // the most spent first
  await merchant.getByRole("button", { name: "花得最多" }).click();
  await expect(merchant.locator(".customer-who strong")).toHaveText(["李雷", "王小美"]);
  // found by a number; called from the row
  await merchant.locator('input[name="find"]').fill("0151");
  await expect(merchant.locator(".customer-who strong")).toHaveText(["王小美"]);
  await expect(merchant.locator(".customer-call")).toHaveAttribute("href", "tel:+16045550151");
  await merchant.locator('input[name="find"]').fill("");
  // one picked: a coupon for just them
  await merchant.locator(".customer", { hasText: "李雷" }).locator(".cust-pick").click();
  await expect(merchant.getByRole("checkbox", { name: "选 李雷" })).toBeChecked();
  await expect(merchant.locator(".dock")).toContainText("已选 1 位");
  await fits(merchant, "the customer list, one picked");
  await merchant.getByRole("button", { name: "给他们发券" }).click();
  const sheet = merchant.locator(".sheet");
  await expect(sheet).toContainText("发给你选的 1 位顾客");
  await sheet.locator('input[name="gift-off"]').fill("5");
  await sheet.getByRole("button", { name: "发给 1 位顾客" }).click();
  await expect(sheet.locator(".gift-sent")).toBeVisible();
  await merchant.keyboard.press("Escape");
  await expect(merchant.locator(".customer", { hasText: "李雷" })).toContainText("有 1 张券没用");
  // its own address, opened again, is the same page
  const again = await merchant.reload();
  expect(again?.status()).toBe(200);
  await expect(merchant.locator(".customer")).toHaveCount(2);
});

test("顾客备注和标签: the merchant tags a customer and notes something; the list finds them by the tag, and their order card says it", async ({ browser, request }) => {
  const at = await start(request);
  await order(request, at.id, { name: "王阿姨", phone: "604 555 0161" }, [["五常大米 10kg", 1000]]);
  await order(request, at.id, { name: "李雷", phone: "604 555 0162" }, [["五常大米 10kg", 1000]]);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${at.slug}/customers`);
  await merchant.getByRole("button", { name: "王阿姨 的备注和标签" }).click();
  const sheet = merchant.locator(".sheet");
  await sheet.getByRole("button", { name: "+ 熟客" }).click();
  await sheet.locator('input[name="tag"]').fill("VIP");
  await sheet.getByRole("button", { name: "加上" }).click();
  await expect(sheet.getByRole("button", { name: "去掉标签 VIP" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "+ VIP" })).toHaveCount(0);
  await sheet.locator('textarea[name="note"]').fill("不要香菜，送到楼下");
  await fits(merchant, "a customer's note and tags");
  await sheet.getByRole("button", { name: "保存" }).click();
  await expect(sheet.getByText("存好了。")).toBeVisible();
  await merchant.keyboard.press("Escape");
  const row = merchant.locator(".customer", { hasText: "王阿姨" });
  await expect(row.locator(".cust-tag")).toHaveText(["熟客", "VIP"]);
  await expect(row.locator(".cust-note")).toHaveText("不要香菜，送到楼下");
  // the shop's tags, each to see who has it
  await merchant.getByRole("button", { name: "VIP · 1" }).click();
  await expect(merchant.locator(".customer-who strong")).toHaveText(["王阿姨"]);
  await merchant.getByRole("button", { name: "全部" }).click();
  await expect(merchant.locator(".customer")).toHaveCount(2);
  // on her order's card
  await merchant.goto(`/tuan/my/t/${at.id}`);
  const card = merchant.locator(".order", { has: merchant.locator(".order-who strong", { hasText: "王阿姨" }) });
  await expect(card.locator(".cust-tag")).toHaveText(["熟客", "VIP"]);
  await expect(card.locator(".cust-note")).toHaveText("不要香菜，送到楼下");
});

test("订单批量操作: the merchant picks several orders and confirms them, then picks all and hands them over, together", async ({ browser, request }) => {
  const at = await start(request);
  for (const [name, tail] of [["王阿姨", "61"], ["李雷", "62"], ["韩梅梅", "63"]]) await order(request, at.id, { name, phone: `604 555 01${tail}` }, [["五常大米 10kg", 1000]]);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${at.id}`);
  await expect(merchant.locator(".order-pick")).toHaveCount(0);
  await merchant.getByRole("button", { name: "批量处理" }).click();
  await merchant.locator(".order", { hasText: "王阿姨" }).locator(".order-pick").click();
  await merchant.locator(".order", { hasText: "李雷" }).locator(".order-pick").click();
  await expect(merchant.getByRole("checkbox", { name: "选第 1 单（王阿姨）" })).toBeChecked();
  await expect(merchant.locator(".bulk-dock")).toContainText("已选 2 单");
  await fits(merchant, "orders picked to move together");
  await merchant.locator(".bulk-dock").getByRole("button", { name: "确认" }).click();
  await expect(merchant.getByText("确认了 2 单")).toBeVisible();
  await expect(merchant.locator(".bulk-dock")).toContainText("还是这 2 单");
  await merchant.getByRole("button", { name: "全不选" }).click();
  await expect(merchant.locator(".order.order-ok")).toHaveCount(2);
  await expect(merchant.locator(".bulk-dock")).toHaveCount(0);
  // all of them, handed over
  await merchant.getByRole("button", { name: "选中符合条件的 3 单" }).click();
  await expect(merchant.locator(".bulk-dock")).toContainText("已选 3 单");
  await merchant.locator(".bulk-dock").getByRole("button", { name: "已取货" }).click();
  await expect(merchant.getByText("3 单标为已取货")).toBeVisible();
  const picked = await (await request.get(`/tuan/api/my/offers/${at.id}`, { headers: as(SESSION.leader) })).json();
  expect((picked as { orders: { pickedAt: number | null }[] }).orders.every((one) => one.pickedAt !== null)).toBe(true);
  // done: the boxes go
  await merchant.getByRole("button", { name: "完成" }).click();
  await expect(merchant.locator(".order-pick")).toHaveCount(0);
});

test("订单有问题: a buyer says what went wrong from the order's page; the merchant sees it on the order's card and answers with what was given back; the buyer sees the answer", async ({ browser, request }) => {
  const at = await start(request);
  const code = (await order(request, at.id, { name: "王小美", phone: "604 555 0171" }, [["五常大米 10kg", 2000], ["土鸡蛋", 1000]])).order.code;
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${code}`);
  await buyer.fill('input[name="tail"]', "0171");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".track")).toBeVisible();
  // not in her hands yet: nothing to raise
  await expect(buyer.getByRole("button", { name: "这一单有问题？" })).toHaveCount(0);
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  await buyer.reload();
  await buyer.getByRole("button", { name: "这一单有问题？" }).click();
  const sheet = buyer.getByRole("dialog");
  // nothing picked: it says so
  await sheet.getByRole("button", { name: "告诉商家" }).click();
  await expect(sheet.getByText("先选一下是什么问题。")).toBeVisible();
  await sheet.getByRole("radio", { name: "少了东西" }).check();
  await sheet.getByRole("checkbox", { name: "土鸡蛋 30 枚" }).check();
  await sheet.locator('textarea[name="issue-words"]').fill("少了一盒鸡蛋");
  await sheet.locator('input[name="photo"]').setInputFiles({ name: "box.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") });
  await expect(sheet.locator(".album-pic")).toHaveCount(1);
  await fits(buyer, "a problem being raised");
  await sheet.getByRole("button", { name: "告诉商家" }).click();
  await expect(buyer.getByText("收到了，已经告诉商家。")).toBeVisible();
  await expect(buyer.getByRole("heading", { name: "你反馈的问题" })).toBeVisible();
  await expect(buyer.getByText("等商家回复")).toBeVisible();
  await expect(buyer.getByRole("button", { name: "这一单有问题？" })).toHaveCount(0);
  // (waiting for its shop: the page keeps itself up to date again)
  await expect(buyer.locator(".live")).toHaveText("实时更新");
  await fits(buyer, "an order with its problem raised");

  // the merchant: home says an order has a problem; opened at it (as its notification does), the orders with one, its card saying what
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my?shop=${at.slug}`);
  await expect(merchant.locator(".wb-row", { hasText: "1 单有问题" })).toBeVisible();
  await merchant.goto(`/tuan/my/t/${at.id}?issue=${code}`);
  await expect(merchant.getByRole("button", { name: "有问题 1" })).toHaveAttribute("aria-pressed", "true");
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${at.id}$`));
  const card = merchant.locator(`#order-${code}`);
  await expect(card.getByText("顾客说有问题")).toBeVisible();
  await expect(card.locator(".issue")).toContainText("少了东西");
  await expect(card.locator(".issue")).toContainText("土鸡蛋 30 枚");
  await expect(card.locator(".issue")).toContainText("少了一盒鸡蛋");
  await expect(card.locator(".issue .review-photo")).toHaveCount(1);
  await card.getByRole("button", { name: "回复", exact: true }).click();
  const answer = merchant.getByRole("dialog");
  // more than the order came to isn't given back
  await answer.locator('input[name="issue-refund"]').fill("999");
  await answer.getByRole("button", { name: "保存并告诉顾客" }).click();
  await expect(answer.getByText(/金额不对/)).toBeVisible();
  await answer.locator('textarea[name="issue-reply"]').fill("不好意思，这盒的钱退给你");
  await answer.locator('input[name="issue-refund"]').fill("13.50");
  await answer.getByRole("checkbox", { name: "问题解决了" }).check();
  await fits(merchant, "a problem being answered");
  await answer.getByRole("button", { name: "保存并告诉顾客" }).click();
  await expect(merchant.getByText("保存了，顾客在订单页看得到。")).toBeVisible();
  // settled: every order again, its card saying so and what was given back
  await expect(merchant.getByRole("button", { name: /^全部/ })).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByText("问题已解决")).toBeVisible();
  await expect(card.getByText("记下退了 $13.50")).toBeVisible();
  await expect(card.getByRole("button", { name: "改回复" })).toBeVisible();
  // 退款入账: off the order's sum on its card at once (two bags and a box, less the box), and said with the page's sums
  await expect(card.locator(".order-due")).toHaveText("$76.00");
  await card.getByRole("button", { name: "更多", exact: true }).click();
  await expect(card.locator(".sums .sums-saved")).toContainText("已退回");
  await expect(card.locator(".sums .sums-saved")).toContainText("−$13.50");
  await expect(card.locator(".sums-total")).toContainText("$76.00");
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await expect(merchant.getByText("应收 $76.00 · 已收款 $0.00 · 已退回 $13.50")).toBeVisible();
  await merchant.goto(`/tuan/my?shop=${at.slug}`);
  await expect(merchant.locator(`a[href="/tuan/my/t/${at.id}"]`)).toContainText("1 单 · ");
  await expect(merchant.getByText("单有问题")).toHaveCount(0);

  // the buyer's page, still open, hears of the answer when it's looked at again (and every 20 seconds); then it rests
  await buyer.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(buyer.locator(".toast")).toHaveText("商家回复了你反馈的问题");
  await expect(buyer.locator(".chip", { hasText: "已解决" })).toBeVisible();
  await expect(buyer.locator(".live")).toHaveCount(0);
  await expect(buyer.getByText("不好意思，这盒的钱退给你")).toBeVisible();
  await expect(buyer.getByText("商家记下：退回 $13.50")).toBeVisible();
  // (退款入账: and in the order's own sums)
  await expect(buyer.locator(".sums .sums-saved", { hasText: "商家已退回" })).toContainText("−$13.50");
});

test("订单动态: an order's card opens its timeline: what its buyer and its shop's people did, in order, each with when", async ({ browser, request }) => {
  const at = await start(request);
  const code = (await order(request, at.id, { name: "王小美", phone: "604 555 0181" }, [["五常大米 10kg", 1000]])).order.code;
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${at.id}`);
  const card = merchant.locator(`#order-${code}`);
  await card.getByRole("button", { name: "确认", exact: true }).click();
  await expect(card.locator(".chip-good")).toBeVisible();
  await card.getByRole("button", { name: "记为已收 $38" }).click();
  await expect(card.getByText("已收款", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "更多", exact: true }).click();
  await card.getByRole("button", { name: "订单动态" }).click();
  const sheet = merchant.getByRole("dialog", { name: "第 1 单的动态（王小美）" });
  await expect(sheet.locator(".timeline-step")).toHaveCount(3);
  await expect(sheet.locator(".timeline-step").nth(0)).toContainText("顾客下单");
  await expect(sheet.locator(".timeline-step").nth(1)).toContainText("团长 确认了订单");
  await expect(sheet.locator(".timeline-step").nth(2)).toContainText("团长 标为已收款");
  // (the buyer's own steps are told from the shop's)
  await expect(sheet.locator('.timeline-step[data-who="buyer"]')).toHaveCount(1);
  await fits(merchant, "an order's timeline");
  await merchant.keyboard.press("Escape");
  await expect(merchant.locator(".sheet")).toHaveCount(0);
  // cancelled: its card still has the way in, and the timeline says who cancelled
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "cancel" } })).ok()).toBe(true);
  await merchant.reload();
  await merchant.getByRole("button", { name: /^已取消/ }).click();
  await card.getByRole("button", { name: "更多", exact: true }).click();
  await merchant.locator(`#order-${code}`).getByRole("button", { name: "订单动态" }).click();
  await expect(merchant.getByRole("dialog").locator(".timeline-step").last()).toContainText("团长 取消了订单");
});

test("店铺公告: the merchant hangs a notice from the shop's details; buyers see it at the top of the shop's page and of its group buy; taken down, it's gone", async ({ browser, request }) => {
  const at = await start(request);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${at.slug}`);
  await merchant.locator("summary").getByText("公告", { exact: true }).click();
  const hang = merchant.getByRole("checkbox", { name: /在店铺页顶上挂一条公告/ });
  await hang.check();
  // nothing said yet: it isn't saved, and says why
  await merchant.getByRole("button", { name: "保存", exact: true }).click();
  await expect(merchant.getByText("公告还没写好：写一句话，日期选今天或以后。")).toBeVisible();
  await merchant.locator('textarea[name="notice-text"]').fill("本周六休息\n周日照常接单");
  // (as buyers will see it, under the field)
  await expect(merchant.locator(".panel .announce")).toContainText("本周六休息");
  await expect(merchant.locator('input[name="notice-until"]')).toHaveAttribute("min", /^\d{4}-\d{2}-\d{2}$/);
  await fits(merchant, "a shop's notice being written");
  await merchant.getByRole("button", { name: "保存", exact: true }).click();
  await expect(merchant.getByText("存好了。")).toBeVisible();

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/s/${at.slug}`);
  await expect(buyer.getByRole("note", { name: "店铺公告" })).toContainText("本周六休息");
  await fits(buyer, "a shop's page with its notice");
  await buyer.goto(at.url);
  await expect(buyer.getByRole("note", { name: "店铺公告" })).toContainText("周日照常接单");
  await fits(buyer, "a group buy with its shop's notice");

  // read again, it's still hung; taken down, nobody sees it
  await merchant.reload();
  await expect(merchant.locator('textarea[name="notice-text"]')).toHaveValue("本周六休息\n周日照常接单");
  await merchant.locator("summary").getByText("公告", { exact: true }).click();
  await hang.uncheck();
  await merchant.getByRole("button", { name: "保存", exact: true }).click();
  await expect(merchant.getByText("存好了。")).toBeVisible();
  await buyer.reload();
  await expect(buyer.locator(".hero-offer h1")).toBeVisible();
  await expect(buyer.getByRole("note", { name: "店铺公告" })).toHaveCount(0);
});

test("店员权限: a manager can dress the shop but cannot start a group buy after that right is unticked", async ({ browser, request, browserName }) => {
  const session = browserName === "webkit" ? SESSION.helper2 : SESSION.helper;
  const email = browserName === "webkit" ? "helper2@example.com" : "helper@example.com";
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 390, height: 1120 } });
  await page.goto(`/tuan/my/s/${slug}`);
  await page.locator("summary").getByText("店员", { exact: true }).click();
  const panel = page.locator(".panel", { has: page.locator("#helpers-title") });
  await expect(panel.getByRole("radio", { name: /店员/ })).toBeChecked();
  await panel.getByRole("radio", { name: /经理/ }).check();
  await panel.locator('input[name="helper-email"]').fill(email);
  await panel.getByRole("button", { name: "加店员" }).click();
  const row = panel.locator(".helpers li", { hasText: email });
  await expect(row.locator(".chip")).toHaveText("经理");
  const edit = row.getByRole("button", { name: "权限" });
  await edit.click();
  const sheet = page.getByRole("dialog", { name: "权限" });
  await expect(sheet.locator("input:checked")).toHaveCount(8);
  await sheet.getByRole("button", { name: "店员" }).click();
  await expect(sheet.locator("input:checked")).toHaveCount(1);
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await edit.click();
  await expect(sheet.locator("input:checked")).toHaveCount(8);
  await sheet.locator("label", { hasText: "商品和开团" }).click();
  await expect(sheet.getByRole("checkbox", { name: /商品和开团/ })).not.toBeChecked();
  await fits(page, "helper rights");
  const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.filter((one) => one.impact === "serious" || one.impact === "critical")).toEqual([]);
  await test.info().attach("helper-rights", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
  await sheet.getByRole("button", { name: "保存权限" }).click();
  await expect(row.locator(".chip")).toHaveText("自定义");
  await expect(page.locator(".toast")).toHaveText("改好了");

  const helper = await phone(browser, { session });
  await helper.goto(`/tuan/my?shop=${slug}`);
  const shop = helper.locator(".page-desk", { hasText: name });
  await shop.locator(".tabbar-tab", { hasText: "店铺" }).click();
  await expect(shop.getByRole("link", { name: "装修店铺" })).toBeVisible();
  // (no 商品 without its right)
  await expect(shop.locator(".tabbar-tab")).toHaveText(["今天", "订单", "店铺"]);
  await fits(helper, "a helper with custom rights");
  await row.getByRole("button", { name: `移除 ${email}` }).click();
  await expect(row).toHaveCount(0);
});

test("只能给自己有的 (T173): a helper who manages the others gives what they have; the rest is grey and stays, and their own row has no 权限", async ({ browser, request, browserName }) => {
  const [mine, theirs] = browserName === "webkit" ? [2, 1] : [1, 2];
  const email = (which: number) => (which === 2 ? "helper2@example.com" : "helper@example.com");
  const { slug } = await shopOnly(request);
  const hire = (who: string, rights: string[]) => request.post(`/tuan/api/my/shops/${slug}/helpers`, { headers: as(SESSION.leader), data: { do: "add", email: who, rights } });
  expect((await hire(email(mine), ["handle", "people"])).status()).toBe(200);
  expect((await hire(email(theirs), ["customers"])).status()).toBe(200);

  const page = await phone(browser, { session: mine === 2 ? SESSION.helper2 : SESSION.helper, viewport: { width: 390, height: 1120 } });
  await page.goto(`/tuan/my/s/${slug}?helpers=1`);
  const panel = page.locator(".panel", { has: page.locator("#helpers-title") });
  const own = panel.locator(".helpers li", { hasText: email(mine) });
  const other = panel.locator(".helpers li", { hasText: email(theirs) });
  await expect(own).toContainText("这是你");
  await expect(own.getByRole("button", { name: "权限" })).toHaveCount(0);
  await expect(panel.getByRole("radio", { name: /经理/ })).toHaveCount(0);
  await expect(panel.getByRole("radio", { name: /你有的都给/ })).toBeVisible();
  await fits(page, "helpers, for a helper who manages them");

  await other.getByRole("button", { name: "权限" }).click();
  const sheet = page.getByRole("dialog", { name: "权限" });
  await expect(sheet).toContainText("灰色的你自己没有");
  await expect(sheet.locator("input:disabled")).toHaveCount(6);
  // 顾客资料 is the owner's gift: there, and not this helper's to take
  await expect(sheet.getByRole("checkbox", { name: /顾客资料/ })).toBeChecked();
  await sheet.locator("label", { hasText: "顾客资料" }).evaluate((label: HTMLElement) => label.click());
  await expect(sheet.getByRole("checkbox", { name: /顾客资料/ })).toBeChecked();
  await sheet.getByRole("button", { name: "你有的都给" }).click();
  await expect(sheet.locator("input:checked")).toHaveCount(3);
  await sheet.locator("label", { hasText: "管理店员" }).click();
  await expect(sheet.locator("input:checked")).toHaveCount(2);
  await fits(page, "a helper's rights, some of them not this one's to give");
  const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.filter((one) => one.impact === "serious" || one.impact === "critical")).toEqual([]);
  await test.info().attach("helper-rights-not-yours", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
  await sheet.getByRole("button", { name: "保存权限" }).click();
  await expect(page.locator(".toast")).toHaveText("改好了");
  await other.getByRole("button", { name: "权限" }).click();
  await expect(sheet.locator("input:checked")).toHaveCount(2);
  await expect(sheet.locator('input[name="handle"]')).toBeChecked();
});

test("店员账号: a shop's own people add a helper by their account's email; the helper sees the shop's orders and works on them, with nothing of what runs the shop; taken out, it's gone", async ({ browser, request, browserName }) => {
  // (each engine's helper is an account of its own: they share one database)
  const session = browserName === "webkit" ? SESSION.helper2 : SESSION.helper;
  const email = browserName === "webkit" ? "helper2@example.com" : "helper@example.com";
  const { slug, name } = await shopOnly(request);
  const made = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  expect(made.status(), await made.text()).toBe(201);
  const { id } = (await made.json()) as { id: string };
  await order(request, id, { name: "王阿姨", phone: "604 555 0134" }, [["五常大米 10kg", 2000]]);
  await order(request, id, { name: "Leo", phone: "778 555 0199" }, [["土鸡蛋", 1000]]);

  // the one who runs the shop: its helpers, under its details; what a helper sees of buyers said before the field
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}`);
  await page.locator("summary").getByText("店员", { exact: true }).click();
  const panel = page.locator(".panel", { has: page.getByRole("heading", { name: "店员", exact: true }) });
  await expect(panel.locator(".helpers-see")).toContainText("电话后四位");
  await expect(panel.locator(".helpers li")).toHaveCount(0);
  const add = panel.getByRole("button", { name: "加店员" });
  await expect(add).toBeDisabled();
  await panel.locator('input[name="helper-email"]').fill("not an email");
  await add.click();
  await expect(panel.locator(".problem")).toHaveText("这不像一个邮箱。");
  await panel.locator('input[name="helper-email"]').fill("leader@example.com");
  await add.click();
  await expect(panel.locator(".problem")).toHaveText("这个账号已经是这家店的店主。");
  await panel.locator('input[name="helper-email"]').fill(email.toUpperCase());
  await add.click();
  await expect(panel.locator(".helpers li")).toHaveText([new RegExp(`^${email.replace(/\./g, "\\.")}`)]);
  await expect(panel.locator('input[name="helper-email"]')).toHaveValue("");
  await expect(panel.locator(".problem")).toHaveCount(0);
  await panel.scrollIntoViewIfNeeded();
  await fits(page, "a shop's helpers");

  // the helper: the shop on their home as a helper's, what waits to be done, its group buy; none of what runs it
  const helper = await phone(browser, { session });
  await helper.goto(`/tuan/my?shop=${slug}`);
  const shop = helper.locator(".page-desk", { hasText: name });
  await expect(shop.locator(".chip")).toHaveText("店员");
  await expect(shop).toContainText("你是这家店的店员：可以看订单，确认、标记收款和交付。");
  await expect(shop.locator(".wb-tile")).toHaveText(["2待确认", "2待收款", "2待交货"]);
  await expect(shop.locator(".tabbar-tab > span:not([class])")).toHaveText(["今天", "订单"]);
  await expect(shop.locator(".wb-sales")).toHaveCount(0);
  await fits(helper, "a helper's home");
  // its orders without the buyers' names; 收款对账 too, since marking them paid is a helper's
  await shop.locator('.wb-tile[data-view="pay"]').click();
  await expect(shop.locator(".wb-order-who")).toHaveText(["···· 0134", "···· 0199"]);
  await expect(shop.locator("a.wb-owed")).toHaveAttribute("href", `/tuan/my/s/${slug}/pay`);
  await shop.locator(".tabbar-tab", { hasText: "今天" }).click();
  await shop.locator(".wb-lists a").click();
  await expect(helper).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

  // the group buy's orders: confirming and marking paid are theirs; cancelling, changing the group buy and the export aren't
  await helper.getByRole("button", { name: "更多工具" }).click();
  await expect(helper.locator(".hero")).toContainText("你是这家店的店员");
  const card = (who: string) => helper.locator(".order", { hasText: who });
  await expect(card("0134").getByRole("link")).toHaveCount(0);
  await card("0134").getByRole("button", { name: "确认" }).click();
  await expect(card("0134").locator(".chip").first()).toHaveText("已确认");
  await card("0134").getByRole("button", { name: "记为已收 $76" }).click();
  await expect(card("0134").getByText("已收款", { exact: true })).toBeVisible();
  await card("0134").getByRole("button", { name: "更多", exact: true }).click();
  await expect(helper.getByRole("button", { name: "取消订单" })).toHaveCount(0);
  for (const tile of ["改这个团", "再开一团", "导出表格", "现在截单", "货到了"]) await expect(helper.locator(".acts").getByText(tile, { exact: true })).toHaveCount(0);
  await expect(helper.locator(".acts").getByText("复制链接", { exact: true })).toBeVisible();
  await fits(helper, "a group buy's orders, as a helper");
  // (the pages that run the shop turn a helper away)
  await helper.goto(`/tuan/my/t/${id}/edit`);
  await expect(helper.locator('input[name="title"]')).toHaveCount(0);
  await helper.goto(`/tuan/my/s/${slug}`);
  await expect(helper.locator('input[name="helper-email"]')).toHaveCount(0);

  // what the helper did shows for the one who runs the shop, with the helper's name on it
  await page.goto(`/tuan/my/t/${id}`);
  await page.locator(".order", { hasText: "王阿姨" }).getByRole("button", { name: "更多", exact: true }).click();
  await page.locator(".order", { hasText: "王阿姨" }).getByRole("button", { name: "订单动态" }).click();
  await expect(page.locator(".sheet .timeline-step").filter({ hasText: "确认了订单" })).toContainText(`${browserName === "webkit" ? "小周" : "小陈"} 确认了订单`);
  await page.keyboard.press("Escape");

  // taken out: the shop is gone from the helper's home, and its orders are closed to them
  await page.goto(`/tuan/my/s/${slug}`);
  await page.locator("summary").getByText("店员", { exact: true }).click();
  await panel.getByRole("button", { name: `移除 ${email}` }).click();
  await expect(panel.locator(".helpers li")).toHaveCount(0);
  await helper.goto(`/tuan/my/t/${id}`);
  await expect(helper.locator(".order")).toHaveCount(0);
  const home = await request.get("/tuan/api/my", { headers: as(session) });
  expect(((await home.json()) as { shops: { slug: string }[] }).shops.some((one) => one.slug === slug)).toBe(false);
});

test("a new shop can share its poster from home or turn its listing back on", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const headers = as(SESSION.leader);
  const path = `/tuan/api/my/shops/${slug}`;
  const made = await request.post(`${path}/offers`, { headers, data: offerDoc(Date.now() + DAY) });
  expect(made.status(), await made.text()).toBe(201);

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".wb-name")).toHaveText(name);
  const strip = page.locator(".boost");
  await expect(strip.locator(".boost-tag")).toHaveText("新店");
  await expect(strip.getByText("「商家」里挂着「新店」，还有 30 天")).toBeVisible();
  await fits(page, "a new shop on home");
  await strip.getByRole("button", { name: "发海报" }).click();
  await expect(page.getByRole("dialog", { name: "分享海报" })).toBeVisible();

  const { shop } = await (await request.get(path, { headers })).json();
  const kept = await request.post(path, { headers, data: { ...shop, listed: false } });
  expect(kept.ok(), await kept.text()).toBe(true);
  await page.reload();
  await expect(strip.getByText("没有公开展示，顾客看不到「新店」")).toBeVisible();
  await expect(strip.getByRole("link", { name: "去打开" })).toHaveAttribute("href", `/tuan/my/s/${slug}`);
  await fits(page, "a new shop off home");
});

test("装修店铺 opens one section at a time and offers the saved shop from its toast", async ({ browser, request }, info) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}`);
  const sections = page.locator("details.shop-section");
  const current = page.locator("details.shop-section[open] > summary");
  await expect(sections).toHaveCount(7);
  await expect(current.locator("strong")).toHaveText("门面");
  const bar = page.locator(".dock");
  await expect(bar).toHaveCount(0);
  for (const title of ["收款和许可", "集点卡和邀请有礼", "公告", "每日小结", "店员", "店铺资料"]) {
    await sections.locator("summary").getByText(title, { exact: true }).click();
    await expect(current).toHaveCount(1);
    await expect(current.locator("strong")).toHaveText(title);
  }
  await expect(bar).toHaveCount(0);
  await page.locator('[name="tagline"]').fill("每周五取货，欢迎来选米");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(bar).toBeInViewport();
  await expect(bar).toHaveCSS("position", "fixed");
  await fits(page, "shop sections with save bar");
  await info.attach("shop-save", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
  await bar.getByRole("button", { name: "保存" }).click();
  await expect(bar).toHaveCount(0);
  await page.locator(".toast").getByRole("button", { name: "查看店铺" }).click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-tagline")).toHaveText("每周五取货，欢迎来选米");
});

test("周末烘焙 gets an editable link and can go straight to the declaration", async ({ browser }, info) => {
  const page = await phone(browser, { session: SESSION.visitor });
  await page.goto("/tuan/my/apply");
  await page.getByRole("button", { name: "烘焙甜点" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "3");
  const name = page.locator('[name="shopname"]');
  const slug = page.locator('[name="slug"]');
  await name.fill("周末烘焙");
  await expect(slug).toHaveValue(/^bakery-[a-z0-9]{4}$/);
  await expect(page.getByText("先帮你起了一个，可以改")).toBeVisible();
  await expect(page.locator('[name="email"]')).toBeHidden();
  await fits(page, "suggested link");
  await info.attach("apply-link", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
  await slug.fill("weekend-bakes");
  await name.fill("周末烘焙坊");
  await expect(slug).toHaveValue("weekend-bakes");
  await page.getByRole("button", { name: "下一步" }).click();
  await expect(page.locator('[name="note"]')).toBeVisible();
});

test("批量处理 keeps exactly the same orders through confirmation and payment until done", async ({ browser, request }) => {
  const { id } = await start(request);
  for (const [name, tail] of [["小林", "71"], ["小李", "72"], ["小白", "73"]]) {
    await order(request, id, { name, phone: `604 555 01${tail}` }, [["五常大米 10kg", 1000]]);
  }
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  const startBulk = page.getByRole("button", { name: "批量处理" });
  await startBulk.click();
  const dock = page.locator(".bulk-dock");
  for (const name of ["小林", "小李"]) await page.locator(".order", { hasText: name }).locator(".order-pick").click();
  for (const [action, message] of [["确认", "确认了 2 单"], ["已收款", "2 单标为已收款"]]) {
    await dock.getByRole("button", { name: action }).click();
    await expect(page.locator(".toast")).toContainText(message);
    await expect(dock).toContainText("还是这 2 单");
    for (const name of ["小林", "小李", "小白"]) {
      await expect(page.locator(".order", { hasText: name }).getByRole("checkbox")).toBeChecked({ checked: name !== "小白" });
    }
  }
  await fits(page, "continued selection");
  await dock.getByRole("button", { name: "已取货" }).click();
  await expect(page.locator(".toast")).toContainText("2 单标为已取货");
  await expect(dock).toHaveCount(0);
  await page.getByRole("button", { name: "选中符合条件的 3 单" }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await startBulk.click();
  await expect(dock).toHaveCount(0);
  await expect(page.locator(".order-pick input:checked")).toHaveCount(0);
});

test.describe("T45 mailing", () => {
  test("one save sends the parcel with tracking", async ({ browser, request }) => {
    const { id } = await start(request, { rules: [{ kind: "post", label: "邮寄", fee: 1500 }] });
    const offer = await offerOf(request, id);
    const { order: { code } } = await order(request, id, { name: "Test Parcel", phone: "6045550145" }, [["五常大米", 1000]], {
      how: "delivery", ruleId: offer.rules[0].id, address: "45 Fiction St, Victoria BC V8W 1A1",
    });
    const page = await phone(browser, { session: SESSION.leader });
    await page.goto(`/tuan/my/t/${id}`);
    const row = page.locator(`#order-${code}`);
    const writes: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.url().endsWith(`/my/orders/${code}`)) writes.push(req.postDataJSON().do);
    });
    await row.getByText("填快递单号").click();
    await page.locator('input[name="track"]').fill("TEST-45");
    await page.getByRole("dialog").getByText("保存", { exact: true }).click();
    await expect(row).toContainText("TEST-45");
    await expect(row.getByText("已寄出", { exact: true })).toBeVisible();
    expect(writes).toEqual(["track"]);
    await row.getByRole("button", { name: "已签收" }).click();
    await expect(row.getByRole("button", { name: "已签收" })).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("T34 – weighing and payment", () => {
  test("a changed paid estimate stays flagged on both screens until checked again", async ({ browser, request }) => {
    // Keep the shop's membership and all its orders private to this run. The owner can operate it without joining it.
    const slug = `scale-${word()}`;
    const headers = as(SESSION.owner);
    const shop = await request.post("/tuan/api/admin/shops", { headers, data: {
      slug, name: "虚构称重店", contact: "微信 scale-test", pay: "e-Transfer: scale@example.com", members: [`${slug}@example.com`],
    } });
    expect(shop.status(), await shop.text()).toBe(200);
    const offer = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers, data: offerDoc(Date.now() + DAY) });
    expect(offer.status(), await offer.text()).toBe(201);
    const { id } = await offer.json();
    const { order: sample } = await order(request, id, { name: "虚构称重买家", phone: "604-555-0138" }, [["手切羊肉片", 1500]]);
    const page = await phone(browser, { session: SESSION.owner });
    const match = async (amount: string) => {
      await page.goto(`/tuan/my/s/${slug}/pay`);
      await page.locator('[name="paste"]').fill(`Funds deposited! $${amount} ${sample.code}`);
      await page.getByRole("button", { name: "对一对" }).click();
      await expect(page.locator(".pay-row")).toBeVisible();
    };
    await match("25.49");
    await expect(page.locator(".pay-row input:checked")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /标记已收款/ })).toHaveCount(0);

    const orders = `/tuan/my/t/${id}`;
    await page.goto(orders);
    const card = page.locator(".order", { hasText: sample.name });
    const paid = card.getByRole("button", { name: /记为已收/ });
    // (what they had paid, what it comes to now, and what's still to come: T204)
    const changed = "收过 $25.49，现在 $27.52，还差 $2.03";
    const rest = card.getByRole("button", { name: "收到 $2.03" });
    await expect(card.locator(".order-due")).toHaveText("≈ $25.49");
    await expect(paid).toHaveCount(0);
    // Reproduce a previously paid estimate. The new pickup flow asks for weighing first.
    const { rev } = (await (await request.get("/tuan/api/my/offers/" + id, { headers })).json()).orders[0];
    const marked = await request.post("/tuan/api/my/orders/" + sample.code, { headers, data: { do: "paid", on: true, expectedRev: rev, expectedDue: 2549 } });
    expect(marked.ok()).toBe(true);
    await page.reload();
    await expect(card.getByText("已收款", { exact: true })).toBeVisible();
    await expect(card).not.toContainText("收过");

    await card.getByRole("button", { name: /^先?称重/ }).click();
    const scale = page.getByRole("dialog", { name: /称重/ });
    await scale.locator("input").fill("1.62");
    await scale.getByRole("button", { name: "保存" }).click();
    await expect(card.locator(".order-due")).toHaveText("$27.52");
    await expect(card).toContainText(changed);

    const buyer = await phone(browser);
    await buyer.goto(`/tuan/o/${sample.code}`);
    await buyer.fill('input[name="tail"]', "0138");
    await buyer.getByRole("button", { name: "打开" }).click();
    await expect(buyer.locator(".stage-line")).toHaveText("商家在核对金额");
    await expect(buyer.getByText("称过以后是 $27.52。你付过 $25.49，还差 $2.03，等商家核对。")).toBeVisible();
    await expect(buyer.locator("body")).not.toContainText(/待付款|请付款|按店家说明付款|如果转账/);
    await buyer.getByRole("button", { name: "English" }).click();
    await expect(buyer.locator(".stage-line")).toHaveText("The shop is checking the amount");
    await expect(buyer.locator("body")).not.toContainText(/payment instructions|For transfers/i);

    // (all of it once more isn't what's owed: said so, and left to be looked at)
    await match("27.52");
    await expect(page.locator(".pay-row")).toContainText(changed);
    await expect(page.locator(".pay-row input:checked")).toHaveCount(0);
    await page.goto(orders);
    await expect(card).toContainText(changed);
    await expect(rest).toBeVisible();
    // (the rest of it is: T211)
    await match("2.03");
    await expect(page.locator(".pay-row input:checked")).toHaveCount(1);
    await page.getByRole("button", { name: /标记已收款/ }).click();
    await expect(page.locator(".pay-match-done")).toHaveCount(1);
    await page.goto(orders);
    await expect(card.getByText("已收款", { exact: true })).toBeVisible();
    await expect(card).not.toContainText("收过");
    await match("27.52");
    await expect(page.locator(".pay-row")).toContainText("这单已经标过收款");
    await expect(page.locator(".pay-row")).not.toContainText("收过");
  });
});

test.describe("T43 first sale", () => {
  test("start a shelf, publish, copy a clean link and preview only as its merchant", async ({ browser }) => {
    // A private account and shop for this phone. No writes to the shared test database.
    const page = await phone(browser, { session: "test-session-t43-jam-shop" });
    await catchCopies(page);
    const now = Date.now();
    const book = sampleBook(now);
    const shop = { ...book.shop, slug: "jam-test", name: "果酱小屋", role: "full", rights: ["goods", "page"], since: now, listed: true, firstAt: null, pulse: { days: [], week: { sales: 0, orders: 0 }, todo: { confirm: 0, pay: 0, hand: 0 }, best: [], low: [], next: [] } };
    const offer = { ...book.offer, kind: "store", status: "draft", title: "店里的商品", opensAt: null, orders: 0, fresh: 0, total: 0 };
    const me = { name: "小莓", email: "jam@example.test", owner: false };
    await page.route("**/api/my", route => route.fulfill({ json: { now, me, shops: [{ ...shop, offers: offer.status === "open" ? [offer] : [] }] } }));
    await page.route("**/api/my/shops/jam-test/store", route => {
      expect(route.request().method()).toBe("POST");
      return route.fulfill({ json: { id: offer.id } });
    });
    await page.route(`**/api/my/offers/${offer.id}/doc`, route => {
      const saved = route.request().postDataJSON();
      if (saved?.open) offer.status = "open";
      return route.fulfill({ json: { now, shop, offer, items: saved?.items ?? [], points: saved?.points ?? [], rules: [], deals: [], uses: {} } });
    });
    const storefront = { shop, offers: [], reviews: { count: 0 }, now, store: { id: offer.id, goods: [{ ...book.items[0], name: "蓝莓酱", left: true, most: 10000 }], points: book.points, rules: [], deals: [], coupons: [] } };
    await page.context().route("**/api/shops/jam-test", route => route.fulfill({ json: storefront }));
    await page.goto("/tuan/my");
    const setup = page.locator(".setup");
    await expect(setup.getByRole("link", { name: "周末卖一批" })).toHaveAttribute("href", "/tuan/my/new/jam-test");
    await expect(setup).toContainText("开店和接单免费，不抽成");
    await setup.getByRole("button", { name: "每天都卖" }).click();
    await expect(page.locator(".hero h1")).toHaveText("店里的商品");
    await expect(page.locator('[name="closes"]')).toHaveCount(0);
    await page.getByRole("button", { name: "加商品" }).click();
    await page.locator('[name="item-name"]').fill("蓝莓酱");
    await page.locator('[name="item-price"]').fill("8");
    await page.locator(".sheet").getByRole("button", { name: "确定" }).click();
    await page.locator('[name="point-name"]').fill("果园门口");
    await page.getByRole("button", { name: "开始接单" }).click();
    await page.getByRole("button", { name: "复制店铺链接" }).click();
    expect(await copied(page)).toBe(new URL("/tuan/s/jam-test", page.url()).href);
    await page.getByRole("link", { name: "用顾客的眼睛看看" }).click();
    await expect(page.getByText("蓝莓酱")).toBeVisible();
    await expect(page.getByText("顾客视角预览")).toBeVisible();

    const buyer = await phone(browser, { session: "test-session-t43-other-shop" });
    await buyer.route("**/api/my", route => route.fulfill({ json: { now, me: { ...me, email: "other@example.test" }, shops: [{ ...shop, slug: "other-test" }] } }));
    await buyer.route("**/api/shops/jam-test", route => route.fulfill({ json: storefront }));
    await buyer.goto(page.url());
    await expect(buyer.getByText("蓝莓酱")).toBeVisible();
    await expect(buyer.getByText("顾客视角预览")).toHaveCount(0);
  });

  test("free to open and take orders in both languages", async ({ browser }) => {
    const page = await phone(browser);
    await page.goto("/tuan/sell");
    const money = page.locator(".sell-money");
    await expect(money).toContainText("开店和接单免费，不抽成");
    await expect(money).toContainText("不会自动扣款");
    await page.getByRole("button", { name: "English" }).click();
    await expect(money).toContainText("Opening a shop and taking orders are free");
    await expect(money).toContainText("no cut");
    await expect(money).toContainText("never charge you automatically");
  });
});

test.describe("T41 helper order details", () => {
  test("identifies pickups by number and tail and gives the driver the address", async ({ browser, request, browserName }) => {
    const { id, slug } = await start(request, { rules: [...offerDoc(Date.now() + DAY).rules, { kind: "post", label: "邮寄", fee: 1500 }] });
    const offer = await offerOf(request, id);
    const session = browserName === "webkit" ? SESSION.helper2 : SESSION.helper;
    const email = browserName === "webkit" ? "helper2@example.com" : "helper@example.com";
    const membership = (action: string) => request.post(`/tuan/api/my/shops/${slug}/helpers`, {
      headers: as(SESSION.leader), data: { do: action, email, rights: ["handle"] },
    });
    for (const tail of ["0104", "0105"]) {
      await order(request, id, { name: "Test Plum", phone: `604555${tail}` }, [["五常大米", 1000]]);
    }
    await order(request, id, { name: "Test Pear", phone: "6045550107" }, [["五常大米", 1000]], {
      how: "delivery", ruleId: offer.rules.find((rule) => rule.label === "列治文")!.id, address: "8 Test Lane",
    });
    await order(request, id, { name: "Test Mail", phone: "6045550106" }, [["五常大米", 1000]], {
      how: "delivery", ruleId: offer.rules.find((rule) => rule.kind === "post")!.id, address: "9 Fiction St, Victoria BC V8W 1A1",
    });
    expect((await membership("add")).ok()).toBe(true);
    try {
      const page = await phone(browser, { session });
      await catchCopies(page);
      await page.goto(`/tuan/my/t/${id}`);
      const cards = page.locator(".order");
      await expect(cards).toHaveCount(4);
      const hidden = /Test Plum|Test Pear|Test Mail|9 Fiction|604-555-010[456]/;
      await expect(page.locator("body")).not.toContainText(hidden);
      const pickup = cards.filter({ hasText: "0104" });
      await expect(pickup).toContainText("#1");
      await expect(pickup.locator('a[href^="tel:"]')).toHaveCount(0);
      await expect(cards.filter({ hasText: "8 Test Lane" }).getByRole("link", { name: /604-555-0107$/ })).toBeVisible();
      const find = page.locator('input[name="find"]');
      for (const term of ["Test Plum", "6045550104", "#1", "0104", "6045550107"]) {
        await find.fill(term);
        await expect(cards).toHaveCount(["Test Plum", "6045550104"].includes(term) ? 0 : 1);
      }
      await page.getByRole("button", { name: "更多工具" }).click();
      for (const tab of ["备货单", "分拣单"]) {
        await page.getByRole("button", { name: tab }).click();
        await page.getByRole("button", { name: "复制这张表" }).click();
        const text = await copied(page);
        expect(text).toContain(tab);
        expect(text).not.toMatch(hidden);
        if (tab === "分拣单") {
          expect(text).toContain("0104");
          expect(text).not.toMatch(/8 Test Lane|0106|0107/);
          await page.getByRole("button", { name: "送货 1" }).click();
          await page.getByRole("button", { name: "复制这张表" }).click();
          const delivery = await copied(page);
          expect(delivery).toContain("8 Test Lane");
          expect(delivery).toContain("604-555-0107");
          expect(delivery).not.toMatch(hidden);
          await page.getByRole("button", { name: "邮寄 1" }).click();
          await page.getByRole("button", { name: "复制这张表" }).click();
          const post = await copied(page);
          expect(post).toContain("0106");
          expect(post).not.toMatch(hidden);
          expect(post).not.toMatch(/undefined|\+0106|8 Test Lane/);
        }
      }
    } finally {
      expect((await membership("remove")).ok()).toBe(true);
    }
  });
});

test.describe("T46 · owner tasks", () => {
  test("counts above the reviews link to the oldest waiting shop", async ({ browser }, info) => {
    const page = await phone(browser, { session: SESSION.owner });
    // Other browser flows can leave applications waiting in this shared database.
    const [before] = await Promise.all([page.waitForResponse("**/tuan/api/owner/tasks"), page.goto("/tuan/my/owner")]);
    const { counts } = await before.json();
    const prefix = `t46-${info.project.name}`;
    const execute = (sql: string) => execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--persist-to", ".wrangler/e2e", "--command", sql]);
    try {
      execute([["a", "云朵花房", 2], ["b", "松林烘焙", 4]].map(([id, name, days]) => {
        const slug = prefix + id;
        const sent = Date.now() - Number(days) * DAY;
        return `INSERT INTO shops (id,slug,name,created_at) VALUES ('${slug}','${slug}','${name}',${sent});
          INSERT INTO applications (shop_id,email,declared,sent_at) VALUES ('${slug}','${slug}@example.com','yes',${sent});`;
      }).join("\n"));
      await page.reload();
      const tasks = page.getByRole("region", { name: "站长待办" });
      await expect(tasks.getByText(`待审核 ${counts.application + 2}`, { exact: true })).toBeVisible();
      await expect(tasks.getByText(`售后未回复 ${counts.issue}`, { exact: true })).toBeVisible();
      const oldest = tasks.getByRole("link").first();
      await expect(oldest).toContainText("松林烘焙");
      await expect(oldest).toContainText("4 天");
      await fits(page, "owner tasks");
      await oldest.click();
      await expect(page.locator("article:target .review-name")).toHaveText("松林烘焙");
      await expect(page.locator("article:target")).toBeInViewport();
    } finally {
      execute(`DELETE FROM applications WHERE shop_id IN ('${prefix}a','${prefix}b');
        DELETE FROM shops WHERE id IN ('${prefix}a','${prefix}b');`);
    }
  });
});

test.describe("T38 shop offers", () => {
  test("a failed withdrawal stays on and can be retried", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("tuan.orders", JSON.stringify([{ code: "ENZHWY", tail: "0138" }]));
      const sub = { options: { applicationServerKey: new Uint8Array([1]).buffer }, toJSON: () => ({ endpoint: "https://push.test/t38", keys: { auth: "a", p256dh: "b" } }) };
      const registration = { pushManager: { getSubscription: async () => sub } };
      Object.defineProperty(navigator, "userAgent", { value: "Test Android" });
      Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(registration), getRegistration: async () => registration, register: async () => registration } });
      Object.defineProperty(window, "Notification", { value: { permission: "granted", requestPermission: async () => "granted" } });
      Object.defineProperty(window, "PushManager", { value: {} });
    });
    await page.route("**/api/orders/mine", route => route.fulfill({ json: { stamps: [], gifts: [], orders: [{ code: "ENZHWY", shop: { slug: "t38", name: "测试米铺" }, title: "测试", status: "confirmed", how: "pickup", due: 100, pieces: 1, createdAt: Date.now() }] } }));
    await page.route("**/api/push", route => route.fulfill({ json: { key: "AQ" } }));
    let tries = 0;
    await page.route("**/api/orders/ENZHWY/promo", route => {
      const action = route.request().postDataJSON().do;
      if (action === "off" && ++tries === 1) return route.abort();
      return route.fulfill({ json: { on: action === "on" } });
    });
    await page.goto("/tuan/me");
    const toggle = page.getByRole("button", { name: "这家店的优惠" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(page.getByText("还没取消成功，再试一次")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(tries).toBe(2);
  });
});

test.describe("T31 – payment and shop guards", () => {
  test("only a settled transfer starts checked", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    const { order: sample } = await order(request, id, { name: "样例账号", phone: "604-555-0123" }, [["五常大米", 1000]]);
    const page = await phone(browser, { session: SESSION.leader });
    await page.goto(`/tuan/my/s/${slug}/pay`);
    for (const wording of ["E-TRANSFER SENT", "Your funds await!", "交易", "Funds deposited!"]) {
      await page.locator('[name="paste"]').fill(`${wording} $38.00 ${sample.code}`);
      await page.getByRole("button", { name: "对一对" }).click();
      await expect(page.locator(".pay-row input")).toBeChecked({ checked: wording === "Funds deposited!" });
    }
  });

  test("preview and cancel a rename, then send only that field once", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    const page = await phone(browser, { session: SESSION.owner });
    await page.goto("/tuan/my/owner");
    const sent: unknown[] = [];
    page.on("request", req => {
      if (req.url().endsWith("/api/admin/shops")) sent.push(req.postDataJSON());
    });
    await page.getByText("自己填：建店、改店、开团").click();
    await page.locator('[name="editShop"]').check();
    await page.locator('[name="slug"]').fill(slug);
    await page.locator('[name="change-name"]').check();
    await page.locator('[name="shopname"]').fill("样例新店");
    const save = page.getByRole("button", { name: "保存店铺" });
    const prompts: string[] = [];
    page.on("dialog", async dialog => {
      prompts.push(dialog.message());
      if (prompts.length === 1) await dialog.dismiss();
      else await dialog.accept();
    });
    await save.click();
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain(slug);
    expect(prompts[0]).toContain("样例新店");
    expect(sent).toEqual([]);
    await save.click();
    await expect(page.getByText("店铺保存好了。")).toBeVisible();
    expect(prompts).toHaveLength(2);
    expect(sent).toEqual([{ action: "update", slug, name: "样例新店" }]);
  });

  test("the green hint, automatic tick and sound agree for a pending transfer, its deposit and conflicting memo", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    const { order: sample } = await order(request, id, { name: "样例账号", phone: "604-555-0124" }, [["五常大米", 1000]]);
    const page = await phone(browser, { session: SESSION.leader });
    await page.clock.install();
    await page.goto(`/tuan/my/s/${slug}/pay`);
    const paste = page.locator('[name="paste"]');
    await paste.click();
    await page.evaluate(() => {
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (when) {
        document.body.dataset.notes = String(Number(document.body.dataset.notes ?? 0) + 1);
        start.call(this, when);
      };
    });
    await page.clock.pauseAt(new Date(Date.now() + 60_000));
    const pending = `Your funds await! $38.00 ${sample.code}`;
    const deposit = `Funds deposited! $38.00 ${sample.code}`;
    for (const [text, count] of [[pending, 0], [deposit + "\nMessage: refunded", 0], [pending + "\n" + deposit, 1]] as const) {
      await paste.fill(text);
      await page.getByRole("button", { name: "对一对" }).click();
      await page.clock.runFor(800);
      await expect(page.locator(".pay-row-sure")).toHaveCount(count);
      await expect(page.locator(".pay-why-ok")).toHaveCount(count);
      await expect(page.locator(".pay-counts .chip-good")).toHaveCount(count);
      await expect(page.locator(".pay-row input:checked")).toHaveCount(count);
      expect(Number(await page.locator("body").getAttribute("data-notes"))).toBe(count * 3);
    }
    await expect(page.locator(".pay-row").last().locator("input")).toBeChecked();
  });

  test("a code and amount alone offer an unchecked candidate for manual selection", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    const { order: sample } = await order(request, id, { name: "样例账号", phone: "604-555-0125" }, [["五常大米", 1000]]);
    const page = await phone(browser, { session: SESSION.leader });
    await page.goto(`/tuan/my/s/${slug}/pay`);
    await page.locator('[name="paste"]').fill(`${sample.code} $38.00`);
    await page.getByRole("button", { name: "对一对" }).click();
    const candidate = page.locator(".pay-row-look").getByRole("checkbox");
    await expect(candidate).toBeVisible();
    await expect(candidate).not.toBeChecked();
    await expect(page.locator(".pay-counts .chip-good")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /标记已收款/ })).toHaveCount(0);
    await candidate.check();
    await expect(candidate).toBeChecked();
    await expect(page.getByRole("button", { name: "标记已收款（1 单）" })).toBeEnabled();
  });
});

test("the owner sees whole-tool growth by week and month on a phone", async ({ browser, request }) => {
  const { id } = await start(request);
  await order(request, id, { name: "王阿姨", phone: "604-555-0134" }, [["五常大米", 1000]], { source: "poster" });
  const page = await phone(browser, { session: SESSION.owner });
  await page.goto("/tuan/my/owner");
  await page.getByRole("link", { name: "看增长" }).click();
  await expect(page.getByRole("heading", { name: "站长 · 增长" })).toBeVisible();
  await expect(page.locator(".rep-total")).toHaveText(/^[1-9]\d*$/);
  await expect(page.getByText("这 12 周", { exact: true })).toBeVisible();
  await expect(page.getByText("订单从哪来", { exact: true })).toBeVisible();
  await expect(page.getByText("扫海报", { exact: true })).toBeVisible();
  const funnel = page.locator("section.panel").filter({ has: page.getByRole("heading", { name: "开店", exact: true }) });
  for (const label of ["申请", "开了店", "卖出第一单"]) {
    await expect(funnel.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(funnel.getByText(/^这 12 周：申请 \d+ 家，开了 \d+ 家，卖出第一单 \d+ 家$/)).toBeVisible();
  await fits(page, "owner growth by week");
  await funnel.evaluate(panel => panel.scrollIntoView({ block: "center" }));
  await test.info().attach("开店", { body: await page.screenshot({ scale: "css", animations: "disabled" }), contentType: "image/png" });
  await page.getByRole("button", { name: "按月" }).click();
  await expect(page.getByText("这 12 个月", { exact: true })).toBeVisible();
  await expect(funnel.getByText(/^这 12 个月：申请/)).toBeVisible();
  await fits(page, "owner growth by month");
});

test("anonymous buyer activity fits the owner's growth page", async ({ browser, request }) => {
  const shop = "rice-house";
  for (let i = 0; i < 5; i++) {
    const events = [
      { kind: "view", page: "shop", shop },
      { kind: "view", page: "buy", shop },
      { kind: "add", page: "buy", shop },
      { kind: "checkout", page: "buy", shop },
      { kind: "order", page: "order", shop },
    ].slice(0, Math.max(2, 5 - i));
    const search = (q: string, helped: number) => ({ kind: "search", page: "home", q, n: 0, helped });
    const searches = [search("月芽糯米团", 3), search("云朵梨酥", 0)];
    if (i < 4) searches.push(search("星雾糖", 0));
    // …and each of them the 开店 page; the first, sent there by a friend, tries a list and taps the button (T184)
    const selling = [{ kind: "view", page: "sell" }, ...(i ? [] : [{ kind: "sell", page: "sell", what: "try" }, { kind: "sell", page: "sell", what: "open" }])];
    const res = await request.post("/tuan/api/e", {
      headers: { "user-agent": "Safari" },
      data: { device: "d_" + "abcde"[i].repeat(16), session: "s_abcdefghijklmnop", lang: "zh", source: i ? "home" : "friend", events: [...events, ...searches, ...selling] },
    });
    expect(res.status()).toBe(204);
  }
  const page = await phone(browser, { session: SESSION.owner, viewport: { width: 390, height: 844 } });
  await page.goto("/tuan/my/owner/growth");
  const panels = page.locator("[data-activity]");
  for (const name of ["从看到下单", "从哪来", "大家在搜什么", "最受关注的店"])
    await expect(panels.getByRole("heading", { name, exact: true })).toBeVisible();
  const list = (name: string) => panels.locator("div.stack").filter({ has: page.getByRole("heading", { name, exact: true }) });
  const helped = list("搜不准");
  const missing = list("没人卖");
  await expect(helped.getByRole("listitem")).toHaveText(["月芽糯米团5 台设备"]);
  await expect(missing.getByRole("listitem")).toHaveText(["云朵梨酥5 台设备"]);
  await expect(panels).not.toContainText("星雾糖");
  await expect(panels).toContainText(shop);
  const coming = page.locator("[data-coming]");
  await expect(coming.getByRole("heading")).toHaveText("谁在看开店页 · 近 30 天");
  await expect(coming.getByRole("row")).toHaveText(["从哪来看过试过点了开店", "一共511", "温村好物首页400", "朋友发的图和链接111"]);
  await fits(page, "owner activity");
  await test.info().attach("growth-390", { body: await page.screenshot({ scale: "css", animations: "disabled", fullPage: true }), contentType: "image/png" });
});

test.describe("T29 B23 merchant routes", () => {
  test("every merchant page opens directly and an unknown page returns 404", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    const page = await phone(browser, { session: SESSION.leader });
    const shop = `/s/${slug}`;
    for (const path of ["", "/orders", "/goods", "/shop", "/owner", "/apply", "/owner/growth", "/owner/weekly", `/t/${id}`, `/t/${id}/edit`, `/new/${slug}`, shop, shop + "/customers", shop + "/pay", shop + "/report"]) {
      expect.soft((await page.goto("/tuan/my" + path))?.status(), path).toBe(200);
      if (path.endsWith("/pay")) await expect(page).toHaveTitle(/收款对账/);
      if (path.endsWith("/report")) await expect(page).toHaveTitle(/销售报表/);
    }
    expect((await page.goto(`/tuan/my${shop}/unknown`))?.status()).toBe(404);
  });
});

test.describe("T29 B25 helper application", () => {
  test("a helper can apply once for a shop of their own", async ({ browser, request, browserName }) => {
    const { slug } = await shopOnly(request);
    const account = browserName === "webkit" ? "helpAskWebkit" : "helpAskChromium";
    const added = await request.post(`/tuan/api/my/shops/${slug}/helpers`, {
      headers: as(SESSION.leader), data: { do: "add", email: `${account.toLowerCase()}@example.com` },
    });
    expect(added.status()).toBe(200);
    const page = await phone(browser, { session: SESSION[account] });
    await page.goto("/tuan/my");
    const apply = page.getByRole("link", { name: "开始申请" });
    await apply.click({ timeout: 10000 });
    await page.getByRole("button", { name: "烘焙甜点" }).click();
    await page.locator('[name="shopname"]').fill("云朵测试饼屋");
    await page.locator('[name="slug"]').fill(`cloud-${word()}`);
    await page.getByRole("button", { name: "下一步" }).click();
    await page.getByText("我确认：我有所卖食品需要的许可").click();
    await page.getByRole("button", { name: "提交申请" }).click();
    await expect(page.getByRole("heading", { name: "申请交上去了" })).toBeVisible();
    await page.goto("/tuan/my");
    await expect(page.getByText("待审核", { exact: true })).toBeVisible();
    await expect(apply).toHaveCount(0);
  });
});

test("a saved shop's toast fades away before it leaves the page", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}`);
  await page.getByText("店铺资料", { exact: true }).click();
  await page.locator('[name="tagline"]').fill("每周五取货");
  await page.locator('.dock [type="submit"]').click();
  const toast = page.locator(".toast");
  await expect(toast).toContainText("存好了。");
  // Check every frame so even a short exit is observed.
  await page.waitForFunction(() => document.querySelector('.toast[data-leaving] .toast-act[tabindex="-1"]'), null, { timeout: 5000 });
  await expect(toast).toHaveCount(0, { timeout: 1000 });
});

test("a tapped fold rises while the initially open shop section holds still", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}`);
  const first = page.locator(".shop-section[open]");
  await expect(first).toBeVisible();
  await expect(first).not.toHaveAttribute("data-opened");
  expect(await first.locator(":scope > .stack").evaluate((el) => el.getAnimations().length)).toBe(0);

  const section = page.locator(".shop-section").filter({ hasText: "店铺资料" });
  await section.locator("summary").click();
  expect(await section.locator(":scope > .stack").evaluate((el) => el.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === "rise"))).toBe(true);
  await expect(section).toHaveAttribute("data-opened", "");
});

test("AI 写小红书: write, edit, restore the template and keep edits when busy", async ({ browser, request }, info) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.route("**/tuan/api/my", async route => {
    const response = await whole(route);
    await route.fulfill({ response, json: { ...await response.json(), ai: true } });
  });
  const post = {
    title: "周五一起取米吧",
    body: `邻居们，这周的大米团开啦！🍚\n每周一团，周五到货。\n\n浏览器打开 changle.ca/tuan/s/${slug} 就能下单\n\n#温哥华 #大米 #温村好物`,
  };
  const calls: unknown[] = [];
  await page.route(`**/tuan/api/my/shops/${slug}/ai/xhs`, async route => {
    calls.push(route.request().postDataJSON());
    await route.fulfill(calls.length === 1 ? { json: post } : { status: 429, json: { error: "busy" } });
  });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("button", { name: "发小红书" }).click();
  const sheet = page.getByRole("dialog", { name: "发小红书" });
  const title = sheet.getByRole("textbox", { name: /标题/ });
  const body = sheet.getByRole("textbox", { name: /正文/ });
  const write = sheet.getByRole("button", { name: "AI 写一篇" });
  const draft = { title: await title.inputValue(), body: await body.inputValue() };
  await write.click();
  await expect(title).toHaveValue(post.title);
  await expect(body).toHaveValue(post.body);
  expect(calls[0]).toMatchObject({ draft, input: { address: `changle.ca/tuan/s/${slug}` } });
  await expect(sheet.getByText(/AI 写的，发之前看一眼/)).toBeVisible();
  const again = sheet.getByRole("button", { name: "再写一篇" });
  await again.evaluate(button => {
    button.scrollIntoView({ block: "start" });
    button.closest(".sheet-body")!.scrollBy(0, -12);
  });
  await still(page);
  await info.attach("AI 写小红书", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
  await body.fill("编辑后的正文");
  await sheet.getByRole("button", { name: "复制正文" }).click();
  expect(await copied(page)).toBe("编辑后的正文");
  await again.click();
  await expect(sheet.getByText("今天用得太多了，明天再来")).toBeVisible();
  await expect(title).toHaveValue(post.title);
  await expect(body).toHaveValue("编辑后的正文");
  expect(calls[1]).toEqual(calls[0]);
  await sheet.getByRole("button", { name: "用回模板" }).click();
  await expect(title).toHaveValue(draft.title);
  await expect(body).toHaveValue(draft.body);
  await expect(write).toBeVisible();
  await expect(sheet.getByText(/AI 写的，发之前看一眼/)).toHaveCount(0);
});

test("AI 写小红书: no button when the merchant home has AI off", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("button", { name: "发小红书" }).click();
  const sheet = page.getByRole("dialog", { name: "发小红书" });
  await expect(sheet.getByRole("textbox", { name: /标题/ })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "AI 写一篇" })).toHaveCount(0);
});

test.describe("T33 常开店过了 500 单", () => {
  test("501 orders, confirm 201 in sequence and retry only a failed payment batch", async ({ browser, request }) => {
    const id = await storeOf(request, (await shopOnly(request)).slug);
    const seed = await order(request, id, { name: "测试买家", phone: "6045550100" }, [["五常大米", 1000]]);
    // Clone one synthetic order in Playwright's local D1 only. The page and bulk writes use the real Worker.
    const code = seed.order.code;
    const sql = `WITH RECURSIVE nums(i) AS (VALUES(2) UNION ALL SELECT i+1 FROM nums WHERE i < 501)
      INSERT INTO orders(code, offer_id, seq, client_key, name, phone, phone_key, how, pickup_id, goods, final, pieces, status, created_at, updated_at)
      SELECT '${code.slice(0, 2)}${code[2] === 'A' ? 'B' : 'A'}' || (2+i/64) || (2+i/8%8) || (2+i%8), offer_id, i, 'key'||i, name||i, phone, phone_key, how, pickup_id, goods, final, pieces,
        CASE WHEN i <= 201 THEN 'new' ELSE 'confirmed' END, created_at, updated_at FROM orders, nums WHERE code = '${code}';
      INSERT INTO order_items(order_code, item_id, pos, name, unit, price, qty)
      SELECT o.code, l.item_id, l.pos, l.name, l.unit, l.price, l.qty FROM orders o JOIN order_items l ON l.order_code = '${code}'
      WHERE o.offer_id = '${id}' AND o.seq > 1;`;
    execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--persist-to", ".wrangler/e2e", "--command", sql]);
    const page = await phone(browser, { session: SESSION.leader });
    const path = `/tuan/api/my/offers/${id}`;
    const calls: string[][] = [];
    await page.route(path + "/orders", async (route) => {
      calls.push(route.request().postDataJSON().codes);
      if (calls.length === 3) return route.fulfill({ status: 503, json: { error: "failed" } });
      await route.continue();
    });
    const response = page.waitForResponse((r) => r.url().endsWith(path));
    await page.goto(`/tuan/my/t/${id}`);
    const json = await response;
    console.log("501 orders, JSON bytes", (await json.body()).length, "encoded", (await json.request().sizes()).responseBodySize);
    await expect(page.getByText("显示 1–20，共 501 单")).toBeVisible();
    await expect(page.locator(".order")).toHaveCount(20);
    await page.getByRole("button", { name: "新单 201" }).click();
    await page.getByRole("button", { name: "批量处理" }).click();
    await page.getByRole("button", { name: "选中符合条件的 201 单" }).click();
    const dock = page.locator(".bulk-dock");
    await expect(dock).toContainText("已选 201 单");
    await dock.getByRole("button", { name: "确认" }).click();
    await expect(page.getByText("确认了 201 单", { exact: false })).toBeVisible();
    expect(calls.map((c) => c.length)).toEqual([200, 1]);
    expect(new Set(calls.flat()).size).toBe(201);
    await dock.getByRole("button", { name: "已收款" }).click();
    await expect(page.getByText(/1 单标为已收款.*跳过 0 单.*失败 200 单/)).toBeVisible();
    await page.getByRole("button", { name: "重试失败的 200 单" }).click();
    await expect(page.getByText("200 单标为已收款", { exact: false })).toBeVisible();
    expect(calls.slice(2)).toEqual([calls[0], calls[1], calls[0]]);
  });
});

test.describe("T30 shared phone", () => {
  test("only ordinary searches enter the address and recent list", async ({ browser, request }) => {
    await start(request);
    const page = await phone(browser);
    await page.goto("/tuan/");
    const box = page.getByRole("searchbox");
    await box.fill("CHEESE");
    await box.press("Enter");
    await expect(page).toHaveURL(/q=CHEESE/);
    await box.fill("６０４-５５５-０１０１");
    await box.press("Enter");
    await expect(page).not.toHaveURL(/q=/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("tuan.searches")!))).toEqual(["CHEESE"]);
  });

  test("a second applicant starts empty and signing out drops the draft", async ({ browser }) => {
    const page = await phone(browser);
    await page.goto("/tuan/");
    const change = async (token: string) => {
      await page.evaluate(value => value ? localStorage.setItem("changle.session", value) : localStorage.removeItem("changle.session"), token);
      await page.goto("/tuan/my/apply");
    };
    await change(SESSION.asker1);
    await page.getByRole("button", { name: "私厨" }).click();
    const name = page.locator('[name="shopname"]');
    await name.fill("虚构松饼店");
    await page.locator(".wiz-more summary").click();
    await page.locator('[name="wechat"]').fill("made-up-contact");
    await page.locator('[name="pay"]').fill("made-up-payment");
    await page.reload();
    await expect(name).toHaveValue("虚构松饼店");
    expect.soft(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("made-up-");
    await change(SESSION.asker2);
    await expect(page.getByRole("heading", { name: "你的店做什么？" })).toBeVisible();
    await page.getByRole("button", { name: "私厨" }).click();
    await expect(name).toHaveValue("");
    await name.fill("虚构果酱店");
    await page.locator(".wiz-more summary").click();
    await change("");
    await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).not.toContain("虚构果酱店");
    await change(SESSION.asker2);
    await expect(page.getByRole("heading", { name: "你的店做什么？" })).toBeVisible();
  });
});
