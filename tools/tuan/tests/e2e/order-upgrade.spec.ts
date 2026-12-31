import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { encode } from "uqr";
import { qrPath, QR_OPTIONS } from "../../src/client/ui/qr";
import { SESSION } from "../accounts";
import { JPEG_BASE64 } from "../photo";
import { as, catchCopies, copied, fits, offerOf, order, ORDER_URL, phone, putAway, start, storeOf, typeWho } from "./help";

const headers = as(SESSION.leader);
const buy = (request: APIRequestContext, id: string, more = {}) =>
  order(request, id, { name: "小禾", phone: "6045550159" }, [["五常大米", 1000]], more);
async function change(request: APIRequestContext, path: string, data: object) {
  const res = await request.post("/tuan/api/my/" + path, { headers, data });
  expect(res.ok(), await res.text()).toBe(true);
  return res.json();
}
async function open(page: Page, code: string) {
  await page.goto("/tuan/o/" + code + "?new=1");
  await page.locator('[name="tail"]').fill("0159");
  await page.locator("form button[type=submit]").click();
  await expect(page.locator(".stage-title")).toBeVisible();
}
async function fitsExactly(page: Page) {
  await fits(page, page.url());
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
}
async function above(first: Locator, second: Locator) {
  const a = await first.boundingBox();
  const b = await second.boundingBox();
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y + 1);
}
test.afterEach(putAway);

for (const width of [390, 320]) for (const lang of ["zh", "en"]) {
  test.describe(`T59 ${width} ${lang}`, () => {
    const zh = lang === "zh";
    test.use({ viewport: { width, height: width === 390 ? 844 : 568 } });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem("tuan.lang", value), lang);
    });

    test("07 pickup first, confirmation and arrival agree with Me", async ({ page, request, baseURL }) => {
      const { id } = await start(request, {
        points: [{ name: "Star", address: "Blue gate" }],
        slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 660, to: 690, length: 30, cap: 5, lead: 0, ahead: 3 },
      });
      const slot = (await offerOf(request, id)).slots!.at(-1)!.slots[0].at;
      const { order: { code } } = await buy(request, id, { slot });
      await open(page, code);
      const qr = page.locator(".qr");
      await expect(qr.locator("path")).toHaveAttribute("d", qrPath(encode(`${baseURL}/tuan/my/t/${id}?pick=${code}`, QR_OPTIONS).data));
      await fitsExactly(page);
      if (width === 320) {
        const jump = page.getByRole("button", { name: zh ? "看取货码" : "Show pickup code" });
        await expect(jump).toBeInViewport({ ratio: 1 });
        await jump.click();
        await expect(page.getByRole("heading", { name: zh ? "取货时出示" : "Show at pickup" })).toBeFocused();
      }
      await expect(qr).toBeInViewport({ ratio: 1 });
      expect((await qr.boundingBox())!.width).toBeGreaterThanOrEqual(216);
      // its ticket: when and where over the tear, the code under it
      await expect(page.locator(".ticket-foot")).toContainText(code);
      await expect(page.locator(".order-time")).toHaveText(zh ? "11:00–11:30" : "11–11:30 am");
      await above(page.getByText(/Blue gate/), qr);
      await above(page.locator(".order-time"), qr);
      await above(qr, page.locator(".pay-how"));
      await expect(page.locator(".stage-title")).toHaveText(zh ? "等商家确认" : "Waiting for the shop");
      await change(request, "orders/" + code, { do: "confirm" });
      for (const ready of [false, true]) {
        if (ready) await change(request, "offers/" + id, { do: "arrived", note: "Gate B" });
        const state = ready ? (zh ? "可以取货了" : "Ready for pickup") : (zh ? "已确认，等到货" : "Confirmed. Waiting for items");
        await page.goto("/tuan/me");
        await expect(page.locator(".mine-ticket .chip")).toHaveText(state);
        await expect(page.locator(".mine-ticket")).toContainText(zh ? "11:00–11:30 · Star" : "11–11:30 am · Star");
        await fitsExactly(page);
        await page.locator(".mine-ticket").click();
        await expect(page.locator(".stage-title")).toHaveText(state);
        await expect(page.locator(".here-btn")).toHaveCount(ready ? 1 : 0);
        if (width === 390) await expect(qr).toBeInViewport({ ratio: 1 });
      }
      await expect(page.locator(".ticket .here-btn")).toBeVisible();
      await above(qr, page.locator(".here-btn"));
      await above(page.locator(".here-btn"), page.locator(".pay-how"));
      await page.locator(".here-btn").click();
      await expect(page.locator(".here-done")).toBeVisible();
      await fitsExactly(page);
    });

    test("04 conditional transfer memo, exact amount and copy", async ({ page, request }) => {
      await catchCopies(page);
      for (const pay of ["Cash at pickup", "Transfer to test@example.com", "Cash or transfer"]) {
        const { id, slug } = await start(request);
        await change(request, "shops/" + slug, { changed: ["pay"], pay });
        const { order: { code } } = await buy(request, id);
        await change(request, "orders/" + code, { do: "confirm" });
        await open(page, code);
        await expect(page.locator(".stage-line")).toHaveText(zh ? "商家已确认，按店家说明付款" : "Confirmed. Follow the shop's payment instructions");
        await expect(page.locator(".pay-how")).toContainText(pay);
        await expect(page.locator(".receipt-end")).toHaveText("$38.00");
        const memo = page.getByText(zh ? "如果转账，请备注订单号" : "For transfers, include your order number");
        await above(page.locator(".pay-how"), memo);
        await above(page.locator(".receipt-end"), memo);
        await fitsExactly(page);
        await page.getByRole("button", { name: zh ? "复制订单号" : "Copy order number" }).click();
        expect(await copied(page)).toBe(code);
        await expect(page.getByText(zh ? "复制好了" : "Copied", { exact: true })).toHaveCount(1);
      }
    });

    test("05 complete reward terms, store and group invitations", async ({ page, request }) => {
      const { slug, id } = await start(request);
      const store = await storeOf(request, slug);
      await change(request, "shops/" + slug, { changed: ["invite"], invite: { off: 500, min: 3000, days: 14 } });
      await page.goto("/tuan/s/" + slug);
      const perk = page.locator(".shop-head .perk-stamp");
      await expect(perk).toContainText("$5");
      await expect(perk).toContainText(zh ? "满 $30 可用" : "Use on $30+");
      await fitsExactly(page);
      for (const offer of [store, id]) {
        const { order: { code } } = await buy(request, offer);
        await open(page, code);
        const invite = page.locator(".invite");
        await expect(invite.locator("h2")).toHaveText(offer === store
          ? (zh ? "邀请朋友逛这家店" : "Invite a friend to this shop")
          : (zh ? "邀请朋友参团" : "Invite a friend to this group buy"));
        await expect(invite).toContainText(zh ? "领券后 14 天内有效" : "Valid for 14 days after issue");
        await expect(invite.locator(".invite-reward")).toContainText("$5");
        await fitsExactly(page);
        if (width === 390) await expect(page.locator(".qr")).toBeInViewport({ ratio: 1 });
      }
    });

    test("06 the second option persists, orders take priority, last heart clears", async ({ page, request }) => {
      const { id, url } = await start(request, { items: [
        { name: "杏饼", variant: "小盒", unit: "box", price: 650 },
        { name: "杏饼", variant: "大盒", unit: "box", price: 1200 },
      ] });
      const { items } = await offerOf(request, id);
      await page.goto(url + "/" + items[0].id);
      await page.getByRole("radio", { name: "大盒" }).click();
      await page.locator(".detail-acts .keep[aria-pressed]").click();
      await page.goto("/tuan/me");
      const first = page.locator(".home-block h2").first();
      const title = zh ? "收藏的商品 · 1" : "Saved items · 1";
      await expect(first).toHaveText(title);
      await page.reload();
      await expect(first).toHaveText(title);
      await expect(page.locator(".good-name")).toHaveText("杏饼 · 大盒");
      await expect(page.locator(".good-price")).toContainText("$12.00");
      await expect(page.locator(".good-price")).toBeInViewport({ ratio: 1 });
      await expect(page.getByText(zh ? "只存在这台手机上" : "Saved on this device", { exact: true })).toBeVisible();
      await above(page.locator(".good"), page.locator(".install"));
      await fitsExactly(page);
      const { order: { code } } = await order(request, id, { name: "小禾", phone: "6045550159" }, [["杏饼", 1000]]);
      await open(page, code);
      await page.goto("/tuan/me");
      await expect(first).toHaveId("me-orders");
      await expect(page.locator(".mine-ticket")).toContainText(code);
      await page.locator('[aria-labelledby="me-goods"] .keep').click();
      await expect(page.locator("#me-goods")).toHaveCount(0);
      await page.reload();
      await expect(page.locator("#me-orders")).toBeVisible();
      await expect(page.locator("#me-goods")).toHaveCount(0);
    });

    test("14 review before sharing, retain draft and photo on failure, reopen", async ({ page, request }) => {
      const { id } = await start(request);
      const { order: { code } } = await buy(request, id);
      await open(page, code);
      await expect(page.locator(".star-pick")).toHaveCount(0);
      await change(request, "orders/" + code, { do: "picked", on: true });
      await page.reload();
      await expect(page.locator(".stage-title")).toHaveText(zh ? "已交付" : "Picked up");
      await expect(page.locator(".qr")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: zh ? "这一单怎么样？" : "How was your order?" })).toBeVisible();
      await expect(page.getByRole("radio")).toHaveCount(5);
      await expect(page.locator(".star-pick").last()).toBeInViewport({ ratio: 1 });
      await fitsExactly(page);
      await page.getByRole("radio").first().check();
      const post = page.getByRole("button", { name: zh ? "发表评价" : "Post review" });
      if (width === 390) {
        await page.locator('[name="words"]').fill("Crumb");
        await page.locator('[name="photo"]').setInputFiles({ name: "biscuit.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") });
        await expect(page.locator(".album-pic")).toHaveCount(1);
        await page.route("**/orders/*/review", route => route.abort(), { times: 1 });
        await post.click();
        await expect(page.locator("form [role=alert]")).toBeVisible();
        await expect(page.locator('[name="words"]')).toHaveValue("Crumb");
        await expect(page.locator(".album-pic")).toHaveCount(1);
        await expect(page.getByRole("radio").first()).toBeChecked();
      }
      await post.click();
      const thanks = page.getByRole("heading", { name: zh ? "谢谢你的评价" : "Thanks for your review" });
      await expect(thanks).toBeVisible();
      await page.reload();
      // (a reload stays where the page was; from its top, the thanks are on the first screen)
      await expect(thanks).toBeVisible();
      await page.evaluate(() => scrollTo(0, 0));
      await expect(thanks).toBeInViewport();
      await above(thanks, page.getByRole("button", { name: zh ? "再来一单" : "Order again" }));
      await above(thanks, page.locator(".invite"));
      await expect(page.getByRole("button", { name: zh ? "这一单有问题？" : "Problem with this order?" })).toBeVisible();
      await expect(page.locator("body")).not.toContainText(/团已截单，或者|group buy has closed, or/);
      // stamped; what it came to folded to a line, what was in it still there
      await expect(page.locator(".ticket-stamp")).toContainText(zh ? "已取货" : "Picked up");
      const paid = page.locator(".receipt-record");
      await expect(paid).toHaveCount(1);
      await expect(paid.locator("summary")).toContainText("$38.00");
      await paid.locator("summary").click();
      await expect(paid.locator(".pay-how")).toBeVisible();
      await expect(page.locator(".sum-lines")).toContainText("五常大米");
      await fitsExactly(page);
    });
  });
}

test("07 cancelled, delivered and mailed orders have no pickup controls", async ({ request, page }) => {
  const { id } = await start(request, { rules: [{ label: "River" }, { kind: "post", label: "BC" }] });
  const cancelled = await buy(request, id);
  await change(request, "orders/" + cancelled.order.code, { do: "cancel" });
  const { rules } = await offerOf(request, id);
  expect(rules).toHaveLength(2);
  for (const receipt of [cancelled, ...await Promise.all(rules.map(rule => buy(request, id, {
    how: "delivery", pickupId: undefined, ruleId: rule.id, address: "9 Fiction St, Victoria BC V8W 1A1",
  })))]) {
    await open(page, receipt.order.code);
    await expect(page.locator(".qr, .here-btn")).toHaveCount(0);
    await fitsExactly(page);
  }
});

test("07 a cached receipt still draws the same QR offline", async ({ browser, browserName, request }) => {
  test.skip(browserName !== "chromium", "Playwright WebKit cannot reload offline");
  const { id } = await start(request);
  const { order: { code } } = await buy(request, id);
  const page = await phone(browser, { serviceWorkers: "allow" });
  await page.goto("/tuan/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await open(page, code);
  const path = page.locator(".qr path");
  const drawing = await path.getAttribute("d");
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator(".live[data-kept]")).toBeVisible();
  await expect(path).toHaveAttribute("d", drawing!);
});

test("05 another phone earns one coupon on handover, before any review", async ({ page, browser, request }) => {
  const { id, slug } = await start(request);
  await change(request, "shops/" + slug, { changed: ["invite"], invite: { off: 525, min: 0, days: 7 } });
  const { order: { code } } = await buy(request, id);
  await catchCopies(page);
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined, configurable: true }));
  await open(page, code);
  await expect(page.locator(".invite-reward")).toHaveText("朋友首单拿到货，你得 $5.25 券");
  await page.getByRole("button", { name: "发给朋友" }).click();
  await page.getByRole("dialog", { name: "分享给朋友" }).getByRole("button", { name: "复制链接" }).click();
  const friend = await phone(browser);
  await friend.goto((await copied(page))!);
  await expect(friend.locator(".invite-from")).toContainText("小*");
  await friend.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
  await friend.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await friend.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(friend, "小松", "6045550160");
  await friend.locator('form.page button[type="submit"]').click();
  await expect(friend).toHaveURL(ORDER_URL);
  const other = friend.url().split("/").at(-1)!;
  const gifts = async () => (await (await request.post("/tuan/api/orders/mine", { data: { orders: [{ code, tail: "0159" }] } })).json()).gifts;
  expect(await gifts()).toHaveLength(0);
  await change(request, "orders/" + other, { do: "picked", on: true });
  expect(await gifts()).toHaveLength(1);
  await friend.reload();
  await friend.getByRole("radio").first().check();
  await friend.getByRole("button", { name: "发表评价" }).click();
  await expect(friend.locator(".review")).toBeVisible();
  expect(await gifts()).toHaveLength(1);
});

test("06 removing a saved row keeps the next price and keyboard focus", async ({ page, request }) => {
  const { id, url } = await start(request);
  const { items } = await offerOf(request, id);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.evaluate(({ id, items }) => {
    localStorage.setItem("tuan.goods", JSON.stringify(items.map(item => ({
      offerId: id, itemId: item.id, name: item.name, price: item.price + 150, photo: null, unit: item.unit, at: Date.now(),
    }))));
  }, { id, items: items.slice(0, 2) });
  await page.goto("/tuan/me");
  const rows = page.locator(".saved-row");
  await expect(rows.first().locator(".good-note")).toContainText("$1.50");
  await rows.first().locator(".keep").press("Enter");
  await expect(rows).toHaveCount(1);
  await expect(rows.locator(".keep")).toBeFocused();
  await expect(rows.locator(".good-name")).toHaveText(items[1].name);
  await expect(rows.locator(".good-price")).toContainText("$22.50");
  await expect(rows.locator(".good-note")).toContainText("$1.50");
});
