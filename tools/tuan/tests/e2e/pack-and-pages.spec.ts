import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, order, phone, putAway, sheets, shopOnly, start, still, word } from "./help.ts";

test.afterEach(putAway);

test.describe("T67 #10 · packing a stop", () => {
  const open = async (page: Page, en = false) => {
    await page.getByRole("button", { name: en ? "More tools" : "更多工具" }).click();
    await page.getByRole("button", { name: en ? "What goes where" : "分拣单" }).click();
  };
  const tick = (page: Page, seq: number, en = false) =>
    page.getByRole("button", { name: (en ? "Packed" : "装好了") + " #" + seq, exact: true });

  test("Saturday · totals, copy, check, undo and next bag on both phone sizes", async ({ browser, request }) => {
    const { id } = await start(request, {
      items: [
        { name: "饺子", variant: "白菜", price: 1200, unit: "box" },
        { name: "饺子", variant: "香菇", price: 1200, unit: "box" },
        { name: "葱油饼", price: 600, unit: "bag" },
      ],
      points: [
        { name: "松果站", address: "1 Pine Lane", hours: "9–10" },
        { name: "白桦站", address: "2 Birch Lane", hours: "10–11" },
      ],
      rules: [{ label: "云朵区", fee: 300, hours: "11–12" }],
    });
    // Clone one local order so the 80 bags don't consume the suite's daily order allowance.
    await order(request, id, { name: "松子", phone: "6045550101" }, [["饺子", 1000]]);
    const before = await sheets(request, id);
    const { points, rules, items } = before;
    const orders = Array.from({ length: 80 }, (_, i) => {
      const seq = i + 1;
      const item = items[i % 2];
      const line = (good: typeof item, qty: number) => ({
        itemId: good.id, name: [good.name, good.variant].filter(Boolean).join(" · "), price: good.price, unit: good.unit, qty, actual: null,
      });
      const lines = [line(item, seq % 2 ? 1000 : 2000)];
      if (seq % 3 === 0) lines.push(line(items[2], 1000));
      const point = seq <= 32 ? points[0] : points[1];
      const fee = seq > 64 ? 300 : 0;
      const goods = lines.reduce((sum, l) => sum + l.qty * l.price / 1000, 0);
      return {
        ...before.orders[0], code: "BAG" + [64, 8, 1].map(k => 2 + Math.floor(seq / k) % 8).join(""),
        seq, name: "松子" + seq, phone: "6045550" + (100 + seq), lines, goods, fee, final: goods + fee, note: seq === 65 ? "分开装" : "",
        ...(seq > 64 ? { how: "delivery", point: null, pickupId: null, rule: rules[0], ruleId: rules[0].id, address: seq + " Cloud Lane" }
          : { point, pickupId: point.id }),
      };
    });
    for (const en of [false, true]) for (const width of [390, 320]) {
      const page = await phone(browser, { session: SESSION.leader, locale: en ? "en-CA" : "zh-CN", viewport: { width, height: width === 320 ? 568 : 844 } });
      await catchCopies(page);
      await page.route("/tuan/api/my/offers/" + id, route => route.fulfill({ json: { ...before, orders } }));
      await page.goto(`/tuan/my/t/${id}`);
      await open(page, en);
      const stop = async (name: string) => {
        if (width === 320) {
          await expect(page.getByRole("combobox")).toHaveCount(1);
          await page.getByRole("combobox").selectOption({ label: name });
        } else await page.getByRole("button", { name, exact: true }).click();
      };
      const copy = page.getByRole("button", { name: en ? "Copy this sheet" : "复制这张表" });
      await expect(page.getByText(en ? "This device only" : "只记在这台设备")).toBeVisible();
      await stop("松果站 32");
      await expect(page.locator(".who li")).toHaveCount(32);
      await expect(page.getByText(en ? "48 boxes · 10 bags" : "48 盒 · 10 袋")).toBeVisible();
      await expect(page.locator(".who")).not.toContainText("Pine Lane");
      await copy.click();
      expect(await copied(page)).toContain("松果站");
      expect(await copied(page)).not.toMatch(/白桦站|云朵区|Lane|604|松子33/);
      await stop("白桦站 32");
      await expect(page.getByText(en ? "48 boxes · 11 bags" : "48 盒 · 11 袋")).toBeVisible();
      await stop(en ? "Delivery 16" : "送货 16");
      await expect(page.getByText(en ? "24 boxes · 5 bags" : "24 盒 · 5 袋")).toBeVisible();
      await expect(page.locator(".who li")).toHaveCount(16);
      const first = page.locator(".who li").first();
      await expect(first).toContainText("#65");
      await expect(first).toContainText("分开装");
      await expect(first).toContainText("65 Cloud Lane");
      await expect(first).toContainText("饺子 · 白菜");
      await expect(page.locator(".who li").nth(1)).toContainText("饺子 · 香菇");
      await expect(page.locator(".who li").nth(1)).toContainText("葱油饼");
      await fits(page, "packing");
      const writes: string[] = [];
      page.on("request", r => { if (r.method() === "POST") writes.push(r.url()); });
      const packed = tick(page, 65, en);
      await packed.click();
      await expect(packed).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText(en ? "Packed here 1/16" : "本机装好 1/16")).toBeVisible();
      await page.getByRole("button", { name: en ? "Next bag" : "下一袋" }).click();
      await expect(tick(page, 66, en)).toBeFocused();
      await packed.click();
      await expect(packed).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByText(en ? "Packed here 0/16" : "本机装好 0/16")).toBeVisible();
      expect(writes).toEqual([]);
      await copy.click();
      expect(await copied(page)).toContain("65 Cloud Lane");
      expect(await copied(page)).not.toMatch(/松果站|白桦站|松子33/);
      await page.close();
    }
    const after = await sheets(request, id);
    expect(after.orders).toEqual(before.orders);
    expect(after.items).toEqual(before.items);
  });

  test("keeps a tick offline, invalidates changed goods, and clears on shop change and sign-out", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    const { order: one, point } = await order(request, id, { name: "虚构松塔", phone: "6045550137" }, [["五常大米", 1000]]);
    const other = await start(request);
    const alternate = await shopOnly(request);
    const page = await phone(browser);
    await page.goto("/tuan/");
    await page.evaluate(token => localStorage.setItem("changle.session", token), SESSION.leader);
    const url = `/tuan/my/t/${id}`;
    await page.goto(url);
    await open(page);
    const first = tick(page, 1);
    await first.click();
    const saved = () => page.evaluate(() => localStorage.getItem("tuan.packed"));
    expect(await saved()).toContain(one.code);
    expect(await saved()).not.toMatch(/虚构松塔|6045550137|五常大米|test-session/);
    // Same tab, with the existing merchant answer. Keep the shell available, fail the API.
    await page.route("**/api/my/**", route => route.abort());
    await page.reload();
    await open(page);
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await page.context().setOffline(true);
    await page.getByRole("button", { name: "订单", exact: true }).click();
    await page.getByRole("button", { name: "分拣单" }).click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await page.context().setOffline(false);
    await page.unroute("**/api/my/**");
    const changed = await request.post(`/tuan/api/orders/${one.code}`, { headers: { "x-tail": "0137" }, data: {
      name: "虚构松塔", phone: "6045550137", how: "pickup", key: word() + word() + word(), pickupId: point!.id, lines: [{ itemId: one.lines[0].itemId, qty: 2000 }],
    } });
    expect(changed.ok(), await changed.text()).toBe(true);
    await page.getByRole("button", { name: "刷新" }).click();
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("要重新核对")).toBeVisible();
    await first.click();
    await page.goto(`/tuan/my/t/${other.id}`);
    await expect(page.locator(".hero h1")).toBeVisible();
    await expect.poll(saved).toBeNull();
    await page.goto(url);
    await open(page);
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await first.click();
    await page.goto("/tuan/my?shop=" + slug);
    await expect(page).toHaveURL(/\/tuan\/my$/);
    expect(await saved()).toContain(one.code);
    await page.locator(".wb-shop").click();
    await page.getByRole("dialog").getByRole("button", { name: alternate.name }).click();
    await expect.poll(saved).toBeNull();
    await page.goto(url);
    await open(page);
    await first.click();
    await page.evaluate(() => localStorage.removeItem("changle.session"));
    await page.reload();
    await expect(page.getByText("商家请先登录")).toBeVisible();
    expect(await saved()).toBeNull();
  });

  test("storage full · a tick works for this visit", async ({ browser, request }) => {
    const { id } = await start(request);
    await order(request, id, { name: "虚构松塔", phone: "6045550138" }, [["五常大米", 1000]]);
    const page = await phone(browser, { session: SESSION.leader });
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key === "tuan.packed") throw new Error("full");
        set.call(this, key, value);
      };
    });
    await page.goto(`/tuan/my/t/${id}`);
    await open(page);
    await tick(page, 1).click();
    await expect(page.getByText("仅本次有效")).toBeVisible();
    await page.getByRole("button", { name: "订单", exact: true }).click();
    await page.getByRole("button", { name: "分拣单" }).click();
    await expect(tick(page, 1)).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("T67 #11 · order pages", () => {
  // A real local response supplies the shapes. Mutate only this phone's synthetic orders.
  async function list(page: Page, request: APIRequestContext, n: number, en = false, width = 390) {
    const { id } = await start(request);
    await order(request, id, { name: "Test", phone: "6045550100" }, [["五常大米", 1000]]);
    const data = await sheets(request, id);
    const make = (seq: number) => {
      const point = data.points[seq % 2];
      const code = "PAG" + [64, 8, 1].map(k => 2 + Math.floor(seq / k) % 8).join("");
      return { ...data.orders[0], code, seq, name: "Bag " + seq, phone: seq === 500 ? "6045550198" : "6045550100", point, pickupId: point.id };
    };
    const orders = Array.from({ length: n }, (_, i) => make(i + 1));
    const path = "/tuan/api/my/offers/" + id;
    const url = "/tuan/my/t/" + id;
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.addInitScript(([token, lang]) => {
      localStorage.setItem("changle.session", token);
      localStorage.setItem("tuan.lang", lang);
    }, [SESSION.leader, en ? "en" : "zh"]);
    await page.route(path, route => route.fulfill({ json: { ...data, orders } }));
    return { data, orders, make, path, url };
  }

  const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

  test("empty list and first live order", async ({ page, request }) => {
    const { orders, make, url } = await list(page, request, 0);
    await page.goto(url);
    await expect(page.getByText(/还没有订单/)).toBeVisible();
    await expect(page.locator(".order")).toHaveCount(0);
    orders.push(make(1));
    await button(page, "刷新").click();
    await expect(page.getByText("显示 1–1，共 1 单")).toBeVisible();
    await expect(page.getByText(/再看/)).toHaveCount(0);
  });

  for (const en of [false, true]) for (const width of [320, 390]) {
    test(`501 · ${en ? "en" : "zh"} ${width} · search, focus, full selection and export`, async ({ page, request }) => {
      const { orders, path, url } = await list(page, request, 501, en, width);
      const calls: string[][] = [];
      await page.route(path + "/orders", route => {
        const { codes } = route.request().postDataJSON();
        calls.push(codes);
        if (calls.length === 2) return route.fulfill({ status: 503, json: { error: "failed" } });
        return route.fulfill({ json: { done: codes.length, passed: 0 } });
      });
      await page.goto(url);
      const cards = page.locator(".order");
      await expect(cards).toHaveCount(20);
      await expect(page.getByText(en ? "Showing 1–20 of 501" : "显示 1–20，共 501 单")).toBeVisible();
      await button(page, en ? "Show 20 more" : "再看 20 单").click();
      await expect(cards).toHaveCount(40);
      await expect(cards.last()).toHaveId("order-" + orders[39].code);
      const filter = button(page, en ? "Unpaid 501" : "未收款 501");
      await filter.tap();
      await expect(filter).toBeFocused();
      await expect(cards).toHaveCount(20);
      const search = page.getByRole("searchbox");
      for (const value of ["#500", "0198"]) {
        await search.fill(value);
        await expect(cards).toHaveCount(1);
        await expect(cards).toHaveId("order-" + orders[499].code);
      }
      await search.clear();
      await button(page, en ? "Select orders" : "批量处理").click();
      await expect(page.getByRole("checkbox")).toHaveCount(20);
      await expect(page.getByRole("checkbox").first()).toHaveAccessibleName(en ? "Pick order 1 (Bag 1)" : "选第 1 单（Bag 1）");
      await button(page, en ? "Select all 501 matches" : "选中符合条件的 501 单").click();
      const dock = page.locator(".bulk-dock");
      await expect(dock).toContainText(en ? "501 picked" : "已选 501 单");
      await button(page, en ? "Show 20 more" : "再看 20 单").click();
      await expect(page.locator(".order-pick input:checked")).toHaveCount(40);
      await fits(page, "bulk across pages");
      await dock.getByRole("button", { name: en ? "Paid" : "已收款", exact: true }).click();
      await button(page, en ? "Retry 200 failed orders" : "重试失败的 200 单").click();
      await expect.poll(() => calls.map(c => c.length)).toEqual([200, 200, 101, 200]);
      expect(calls.slice(0, 3).flat()).toEqual(orders.map(o => o.code));
      expect(calls[3]).toEqual(calls[1]);
      await button(page, en ? "Done" : "完成").click();
      await button(page, en ? "More tools" : "更多工具").click();
      const file = page.waitForEvent("download");
      await button(page, en ? "Export to a spreadsheet" : "导出表格").click();
      const csv = await (await file).createReadStream();
      let text = "";
      for await (const chunk of csv) text += chunk;
      expect(text.match(/PAG[2-9]{3}/g)).toEqual(orders.map(o => o.code));
    });
  }

  test("80 · full slot counts, waiting first, place and slot filters, back and last cancellation", async ({ page, request }) => {
    const { data, orders, url } = await list(page, request, 80);
    const hour = 3_600_000;
    for (const row of orders) {
      row.slotAt = data.now + (row.seq > 50 ? 2 : 1) * hour;
      row.slotEnd = row.slotAt + hour;
      // (some cards are taller than others)
      if (row.seq % 3 === 0) row.note = "到了请发微信，放在侧门的蓝色箱子里就行，门禁按 123，不要按门铃，家里有小朋友在睡觉。谢谢！";
    }
    orders[46].hereAt = data.now;
    await page.goto(url);
    const cards = page.locator(".order");
    await expect(cards).toHaveCount(20);
    await expect(cards.first()).toHaveId("order-" + orders[46].code);
    await expect(page.locator(".slot-head .home-count")).toHaveText(["50"]);
    const slot = page.getByRole("combobox", { name: "预约时间" });
    await slot.selectOption({ index: 2 });
    await expect(page.getByText("显示 1–20，共 30 单")).toBeVisible();
    await expect(cards.first()).toHaveId("order-" + orders[50].code);
    const place = page.locator("select[name=place]");
    await place.selectOption({ index: 1 });
    await expect(cards).toHaveCount(15);
    await place.selectOption({ index: 0 });
    await slot.selectOption({ index: 0 });
    const more = button(page, "再看 20 单");
    await more.click();
    await more.click();
    await expect(page.locator(".slot-head .home-count")).toHaveText(["50", "30"]);
    // (gone through by hand: each card has been drawn, and is as tall as it is)
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
        scrollTo(0, y);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
    });
    await cards.nth(41).scrollIntoViewIfNeeded();
    await still(page);
    const at = (await cards.nth(41).boundingBox())!.y;
    // Navigate without scrolling the link into view first.
    await page.locator(".bulk-bar a").evaluate((a: HTMLAnchorElement) => a.click());
    await expect(page).toHaveURL(/\/pay$/);
    // (that page drawn, or the list never went)
    await expect(cards).toHaveCount(0);
    await page.goBack();
    await expect(cards).toHaveCount(60);
    // (the same card, where it was on the screen: how far down that is can differ, the cards out of sight are guessed at)
    await expect.poll(async () => Math.abs((await cards.nth(41).boundingBox())!.y - at)).toBeLessThan(5);
    await more.click();
    await expect(cards).toHaveCount(80);
    await expect(more).toHaveCount(0);
    const last = orders[79];
    await page.route("/tuan/api/my/orders/" + last.code, route => {
      expect(route.request().postDataJSON().do).toBe("cancel");
      last.status = "cancelled";
      return route.fulfill({ json: { order: last } });
    });
    await cards.last().getByRole("button", { name: "更多", exact: true }).click();
    await cards.last().getByRole("button", { name: "取消订单" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "取消订单" }).click();
    await expect(cards).toHaveCount(79);
    await expect(page.getByText("显示 1–79，共 79 单")).toBeVisible();
  });

  test("live updates respect the window and deep links reach distant orders", async ({ page, request }) => {
    const { data, orders, make, url } = await list(page, request, 80);
    await page.goto(url);
    const cards = page.locator(".order");
    await expect(cards).toHaveCount(20);
    const late = make(81);
    orders.push(late);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(button(page, "全部 81")).toBeVisible();
    await expect(cards).toHaveCount(20);
    await expect(page.locator("#order-" + late.code)).toHaveCount(0);
    late.hereAt = data.now;
    await button(page, "刷新").click();
    await expect(cards.first()).toHaveId("order-" + late.code);
    await expect(cards).toHaveCount(20);
    const target = orders[74];
    await page.goto(url + "?pick=" + target.code);
    await expect(page.getByRole("dialog")).toContainText("#75");
    for (const row of orders) data.issues[row.code] = {
      kind: "other", items: [], photos: [], words: "Test question", at: data.now,
      closed: false, reply: "", refund: null, repliedAt: null,
    };
    await page.goto(url + "?issue=" + target.code);
    await expect(page.locator("#order-" + target.code)).toBeInViewport();
  });
});
