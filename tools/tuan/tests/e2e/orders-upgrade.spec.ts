import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import type { CheckedPayment } from "../../src/api";
import { SESSION } from "../accounts";
import { as, catchCopies, copied, fits, order, sheets, start } from "./help";

const button = (root: Page | Locator, name: string) => root.getByRole("button", { name, exact: true });
const screens = [
  { width: 320, height: 568, lang: "en" },
  { width: 390, height: 844, lang: "zh" },
  { width: 320, height: 568, lang: "zh" },
  { width: 390, height: 844, lang: "en" },
];
const shop = {
  title: "周末早市",
  points: [{ name: "松果站", hours: "9–10", address: "Private lane" }, { name: "白桦站", hours: "10–11" }],
  items: [{ name: "香菇饺子", price: 1200, unit: "box" }, { name: "葱油饼", price: 600, unit: "bag" }],
};
const buy = (request: APIRequestContext, id: string, phone = "6045550133", more = {}) =>
  order(request, id, { name: "雪团", phone }, [["香菇饺子", 1000], ["葱油饼", 1000]], more);

async function screen(page: Page, { width, height, lang }: typeof screens[number], session: string = SESSION.leader) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(([token, language]) => {
    localStorage.setItem("changle.session", token);
    localStorage.setItem("tuan.lang", language);
  }, [session, lang]);
}

// Clone a local order for large groups. Keep a mutable server copy so a later read can
// introduce a late order, a revision conflict or a completed batch.
async function group(page: Page, request: APIRequestContext, n: number, readOnly = false) {
  const { id } = await start(request, shop);
  await buy(request, id);
  const data = await sheets(request, id);
  const seed = data.orders[0];
  const make = (i: number) => {
    const point = data.points[i >= 32 && i < 64 ? 1 : 0];
    return { ...seed, point, pickupId: point.id, seq: i + 1, code: "ABC" + [64, 8, 1].map(k => 2 + Math.floor(i / k) % 8).join("") };
  };
  const orders = Array.from({ length: n }, (_, i) => make(i));
  const calls: { do: string; codes: string[]; rows: CheckedPayment[] }[] = [];
  const path = "/tuan/api/my/offers/" + id;
  await page.route(path, route => route.fulfill({ json: { ...data, orders, ...(readOnly && { role: "helper", rights: [] }) } }));
  await page.route(path + "/orders", route => {
    const body = route.request().postDataJSON();
    calls.push(body);
    if (n === 500 && calls.length === 2) return route.fulfill({ status: 503, json: { error: "failed" } });
    for (const row of orders) if (body.codes.includes(row.code)) row.status = "confirmed";
    return route.fulfill({ json: { done: body.codes.length, passed: 0 } });
  });
  await page.goto("/tuan/my/t/" + id);
  return { orders, calls, make };
}

test.describe("T65 06", () => {
  for (const [i, n] of [80, 201, 500, 80].entries()) {
    test(`two taps for ${n} at ${screens[i].width} ${screens[i].lang}`, async ({ page, request }) => {
      await screen(page, screens[i]);
      const en = screens[i].lang === "en";
      const { orders, calls, make } = await group(page, request, n);
      const dock = page.locator(".bulk-dock");
      await expect(page.locator(".order").first()).toBeInViewport();
      await expect(button(page, en ? "More tools" : "更多工具")).toBeVisible();
      await expect(button(page, en ? "Find pickup code" : "查取货码")).toBeVisible();
      await button(page, en ? n + " to confirm" : "待确认 " + n).click();
      await expect(dock).toContainText(en ? `All stops · ${n} orders` : `全部地点 · ${n} 单`);
      await expect(page.locator(".order button.btn-primary")).toHaveCount(0);
      expect(calls).toHaveLength(0);
      const changed = i === 0;
      if (changed) {
        orders[0].rev++;
        orders.push(make(n));
        await button(page, en ? "Refresh" : "刷新").click();
        await expect(page.getByText("Showing 1–20 of 81")).toBeVisible();
        await expect(page.locator(".order")).toHaveCount(20);
      }
      await button(dock, en ? `Confirm ${n} orders` : `确认这 ${n} 单`).click();
      if (n === 500) {
        await expect(dock).toContainText("已确认 300 单，200 单要再看");
        await button(dock, "重试失败的 200 单").click();
        await expect(dock).toContainText("已确认 500 单");
        expect(calls[3]).toEqual(calls[1]);
      } else {
        await expect(dock).toContainText(n === 201 ? "已确认 201 单" : changed ? "79 confirmed, 1 to review" : "80 confirmed");
      }
      expect(calls.map(call => call.codes.length)).toEqual(n === 80 ? [changed ? 79 : 80] : n === 201 ? [200, 1] : [200, 200, 100, 200]);
      expect(calls.every(call => call.do === "confirm")).toBe(true);
      const expected = orders.slice(changed ? 1 : 0, n);
      expect(calls.slice(0, 3).flatMap(c => c.codes)).toEqual(expected.map(o => o.code));
      expect(calls.slice(0, 3).flatMap(c => c.rows)).toEqual(expected.map(o => ({ code: o.code, expectedRev: o.rev, expectedDue: 1800 })));
    });
  }

  test("changing stop, search or status clears the preview", async ({ page, request }) => {
    await screen(page, screens[1]);
    await group(page, request, 80);
    const dock = page.locator(".bulk-dock");
    await button(page, "待确认 80").click();
    await page.locator("select[name=place]").selectOption({ index: 2 });
    await expect(dock).toHaveCount(0);
    await button(page, "待确认 32").click();
    await expect(dock).toContainText("白桦站 · 32 单");
    await page.getByRole("searchbox").fill("#33");
    await expect(dock).toHaveCount(0);
    await button(page, "待确认 1").click();
    await expect(dock).toContainText("白桦站 · #33 · 1 单");
    await button(page, "未收款 80").click();
    await expect(dock).toHaveCount(0);
  });

  test("read-only helpers cannot prepare or submit a batch", async ({ page, request }) => {
    await screen(page, screens[1]);
    await group(page, request, 2, true);
    await expect(button(page, "更多工具")).toBeVisible();
    for (const action of ["查取货码", "待确认 2", "批量处理", "确认"]) await expect(button(page, action)).toHaveCount(0);
  });
});

test.describe("T65 07", () => {
  for (const size of screens) {
    test(`cash, handover and repeat scan · ${size.lang} ${size.width}`, async ({ page, request }) => {
      await screen(page, size);
      const en = size.lang === "en";
      const { id } = await start(request, shop);
      const { order: one } = await buy(request, id);
      const url = `/tuan/my/t/${id}?pick=${one.code}`;
      const dialog = page.getByRole("dialog");
      const writes: string[] = [];
      page.on("request", req => {
        if (req.method() === "POST" && req.url().endsWith("/orders/" + one.code)) writes.push(req.postDataJSON().do);
      });
      await page.goto(url);
      await expect(dialog).toContainText(en ? "#1 · 松果站 · Ends in 0133" : "#1 · 松果站 · 尾号 0133");
      for (const text of ["香菇饺子", "葱油饼"]) await expect(dialog.getByText(text, { exact: false }).first()).toBeInViewport();
      const pay = button(dialog, en ? "Mark $18 paid" : "记为已收 $18");
      await fits(page, "cash pickup");
      await expect(pay).toBeInViewport({ ratio: 1 });
      await expect(dialog.locator(".sums-total")).toBeInViewport({ ratio: 1 });
      await pay.click();
      await expect(dialog).toContainText(en ? "$18 paid" : "已收 $18");
      expect((await sheets(request, id)).summary).toMatchObject({ paid: 1, picked: 0 });
      // Paid on another visit, only the handover remains.
      await page.goto(url);
      await expect(pay).toHaveCount(0);
      const hand = button(dialog, en ? "Hand over" : "交给顾客");
      await hand.click();
      await expect(hand).toHaveCount(0);
      await page.goto(url);
      await expect(button(dialog, en ? "Next customer" : "下一位")).toBeVisible();
      await expect(hand).toHaveCount(0);
      expect(writes).toEqual(["paid", "picked"]);
      expect((await sheets(request, id)).summary).toMatchObject({ paid: 1, picked: 1 });
    });
  }

  test("a helper chooses between matching tails and can hand over with the balance outstanding", async ({ page, request }) => {
    const { id, slug } = await start(request, shop);
    await buy(request, id);
    await buy(request, id, "7785550133");
    const added = await request.post(`/tuan/api/my/shops/${slug}/helpers`, {
      headers: as(SESSION.leader), data: { do: "add", email: "helper@example.com", rights: ["handle"] },
    });
    expect(added.ok()).toBe(true);
    await screen(page, screens[2], SESSION.helper);
    await page.goto("/tuan/my/t/" + id);
    await button(page, "查取货码").click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("[name=pick]").fill("0133");
    await expect(dialog).not.toContainText(/雪团|(?:604|778)\D*555|已收|先交货/);
    await dialog.getByRole("button", { name: /#2 · 松果站/ }).click();
    await button(dialog, "先交货，稍后收款").click();
    await expect(dialog.getByText("已取货", { exact: true })).toBeVisible();
    await expect(button(dialog, "记为已收 $18")).toBeVisible();
    await button(dialog, "更多").click();
    await expect(dialog).not.toContainText(/雪团|604-555|778-555/);
    const data = await sheets(request, id);
    expect(data.summary).toMatchObject({ picked: 1, paid: 0, total: 3600 });
    expect(data.orders[0].pickedAt).toBeNull();
  });

  test("a changed price needs review before a new payment", async ({ page, request }) => {
    await screen(page, screens[1]);
    const { id } = await start(request);
    const { order: one } = await order(request, id, { name: "小松", phone: "6045550102" }, [["手切羊肉片", 1000]]);
    await page.goto(`/tuan/my/t/${id}?pick=${one.code}`);
    const dialog = page.getByRole("dialog").first();
    await button(dialog, "先称重").click();
    await page.getByPlaceholder("lb", { exact: true }).fill("1");
    await button(page, "保存").click();
    const pay = button(dialog, "记为已收 $16.99");
    await expect(pay).toBeVisible();
    const result = await request.post("/tuan/api/my/orders/" + one.code, {
      headers: as(SESSION.leader), data: { do: "weigh", lines: [{ itemId: one.lines[0].itemId, actual: 2000 }] },
    });
    expect(result.ok()).toBe(true);
    await pay.click();
    await expect(dialog.getByRole("alert")).toContainText("$16.99 → $33.98");
    await expect(button(dialog, "记为已收 $33.98")).toBeVisible();
    expect((await sheets(request, id)).summary.paid).toBe(0);
  });

  test("22 equal amounts give a reason and no checkboxes", async ({ page, request }) => {
    await screen(page, screens[1]);
    const { id, slug } = await start(request);
    const orders = Array.from({ length: 22 }, (_, i) => ({
      seq: i + 1, code: "BCH" + (222 + i), name: i ? "Maple" : "Pine", rev: 1, title: "测试", offerId: id,
      due: 2400, state: "unpaid", unweighed: false, amountChanged: false, createdAt: Date.now(),
    }));
    await page.route(`**/my/shops/${slug}/payments`, route => route.fulfill({ json: { name: "Test", now: Date.now(), orders } }));
    await page.goto(`/tuan/my/s/${slug}/pay`);
    await page.locator("[name=paste]").fill("INTERAC e-Transfer: You've received $24.00 from Pine and it has been deposited.");
    await button(page, "对一对").click();
    await expect(page.locator(".pay-list")).toContainText("22 单同价，请核对订单号");
    await expect(page.getByRole("checkbox")).toHaveCount(0);
  });
});

test.describe("T65 09", () => {
  for (const size of screens) {
    test(`preview equals the clipboard · ${size.lang} ${size.width}`, async ({ page, request, baseURL }) => {
      await screen(page, size);
      const { id } = await start(request, { ...shop, points: shop.points.slice(0, 1), note: "Private note" });
      const en = size.lang === "en";
      await catchCopies(page);
      await page.goto(`/tuan/my/t/${id}?new`);
      const dialog = page.getByRole("dialog");
      const preview = dialog.locator("textarea[readonly]");
      await expect(preview).toBeVisible();
      const text = await preview.inputValue();
      expect(text.split("\n")[0]).toBe(en ? "香菇饺子 · $12/box" : "香菇饺子 · $12/盒");
      expect(text.split("\n")[1]).toContain(en ? "Order by" : "前下单");
      expect(text).toContain(`松果站 · 9–10\n${baseURL}/tuan/t/${id}`);
      expect(text).not.toMatch(/Private|接龙|Orders so far|example.com|604555/);
      expect(await copied(page)).toBeUndefined();
      await fits(page, "WeChat preview");
      await button(dialog, en ? "Copy for WeChat" : "复制到微信群").click();
      await expect(dialog).toContainText(en ? "Copied. Paste in your group." : "复制好了，去群里粘贴");
      expect(await copied(page)).toBe(text);
    });
  }
});

test.describe("T65 · additional order checks", () => {
  test("06 · after real confirmation, a mixed selection retains only outstanding actions", async ({ page, request }) => {
    await screen(page, screens[1]);
    const { id } = await start(request, shop);
    const { order: one } = await buy(request, id);
    await buy(request, id, "6045550144");
    await page.goto("/tuan/my/t/" + id);
    await page.getByRole("searchbox").fill("#1");
    await button(page, "待确认 1").click();
    await button(page, "确认这 1 单").click();
    await expect(page.locator(".bulk-dock")).toContainText("已确认 1 单");
    await button(page, "完成").click();
    await expect(page.getByRole("button", { name: /^待确认/ })).toHaveCount(0);
    await page.getByRole("searchbox").clear();
    await button(page, "批量处理").click();
    await button(page, "选中符合条件的 2 单").click();
    const dock = page.locator(".bulk-dock");
    await button(dock, "确认").click();
    await expect(button(dock, "确认")).toHaveCount(0);
    const data = await sheets(request, id);
    expect(data.orders.map(row => row.status)).toEqual(["confirmed", "confirmed"]);
    expect(data.orders[0].code).toBe(one.code);
    expect(data.summary).toMatchObject({ paid: 0, picked: 0 });
  });

  test("07 · local and mailed orders have distinct actions and receipts", async ({ page, request }) => {
    await screen(page, screens[1]);
    const { id } = await start(request, { ...shop, rules: [{ label: "云朵区" }, { label: "省内", kind: "post" }] });
    const { rules } = await sheets(request, id);
    for (const rule of rules) {
      const post = rule.kind === "post";
      const { order: one } = await buy(request, id, post ? "6045550102" : "6045550101", {
        how: "delivery", pickupId: undefined, ruleId: rule.id, address: "42 Test Lane, Test BC V8W 1A1",
      });
      await page.goto(`/tuan/my/t/${id}?pick=${one.code}`);
      const dialog = page.getByRole("dialog");
      await button(dialog, "记为已收 $18").click();
      await button(dialog, post ? "标记已寄出" : "标记已送达").click();
      await expect(dialog.getByText(post ? "已寄出" : "已送达", { exact: true })).toBeVisible();
      await button(dialog, "下一位").click();
      await expect(dialog.locator("[name=pick]")).toHaveValue("");
    }
  });

  test("09 · denied clipboard leaves the whole message selectable", async ({ page, request }) => {
    await screen(page, screens[0]);
    const { id } = await start(request, shop);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw Error("denied"); } } });
      document.execCommand = () => false;
    });
    await page.goto(`/tuan/my/t/${id}?new`);
    const field = page.getByRole("dialog").locator("textarea");
    await button(page, "Copy for WeChat").click();
    await expect(page.getByRole("alert")).toContainText("Couldn't copy");
    expect(await field.evaluate((el: HTMLTextAreaElement) => el.selectionStart === 0 && el.selectionEnd === el.value.length)).toBe(true);
  });
});
