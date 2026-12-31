import { expect, test } from "@playwright/test";
import { DECLARATION } from "../../src/engine/apply";
import { SESSION } from "../accounts";
import { sampleBook } from "../sample";
import { fits, order, phone, putAway, start, storeOf } from "./help";

test.afterEach(putAway);

for (const en of [false, true]) for (const width of [320, 390]) {
  const options = { locale: en ? "en-CA" : "zh-CN", viewport: { width, height: width === 320 ? 568 : 844 },
    reducedMotion: width === 320 ? "reduce" as const : "no-preference" as const };
  const me = { name: "Snow", email: "snow@example.test", owner: false };
  const now = Date.now();
  const shop = { ...sampleBook(now).shop, slug: "snow-pear", name: "Snow Pear", kind: "kitchen", role: "full",
    since: now, listed: true, firstAt: null, offers: [], rights: ["page", "goods"],
    pulse: { days: [], week: { sales: 0, orders: 0 }, todo: { confirm: 0, pay: 0, hand: 0 }, best: [], low: [], next: [] } };
  const application = { shop, email: me.email, note: "Cloud market", state: "waiting", reply: "", sentAt: now - 7200000, revision: "pear-one" };

  test.describe(`T63 ${options.locale} ${width}`, () => {
    test("01 home and scale agree on the due", async ({ browser, request }) => {
      const { slug, id } = await start(request, { items: [{ name: "Snow Pear", unit: "lb", price: 1600 }] });
      await order(request, id, { name: "Fog", phone: "6045550143" }, [["Snow", 1500]]);
      const page = await phone(browser, { ...options, session: SESSION.leader });
      let reads = 0;
      page.on("request", req => { if (req.url().includes("/api/offers/")) reads++; });
      await page.goto(`/tuan/my?shop=${slug}`);
      const row = page.locator(`.wb-lists a[href="/tuan/my/t/${id}"]`);
      await expect(row).toContainText(en ? "Estimate $24.00" : "预估 $24.00");
      await row.click();
      await page.getByRole("button", { name: en ? "Weigh first" : "先称重", exact: true }).click();
      const sheet = page.getByRole("dialog");
      const input = sheet.locator("input");
      await expect(sheet).toContainText(en ? "Estimated due $24.00" : "预估应收 $24.00");
      await input.fill("1.25");
      await expect(sheet).toContainText(en ? "Due after weighing $20.00 (-$4.00)" : "实称应收 $20.00（-$4.00）");
      await input.fill("bad");
      await expect(sheet.getByRole("status")).toBeEmpty();
      await input.fill("1.625");
      await expect(sheet).toContainText(en ? "Estimate at checkout $24.00" : "下单估价 $24.00");
      await expect(sheet).toContainText(en ? "Due after weighing $26.00 (+$2.00)" : "实称应收 $26.00（+$2.00）");
      await fits(page, "weighing");
      await expect(page.locator(".toast")).toHaveCount(0);
      await sheet.getByRole("button", { name: en ? "Save" : "保存" }).click();
      await expect(sheet).toBeHidden();
      await expect(page.locator(".toast")).toHaveText(en ? "✓ Weight saved" : "✓ 称重已保存");
      await page.goto(`/tuan/my?shop=${slug}`);
      await expect(row).toContainText(en ? "1 order · $26.00 due" : "1 单 · 应收 $26.00");
      await expect(page.locator(".wb-sales-now")).toContainText("$26.00");
      expect(reads).toBe(0);
    });

    test("the orders of what's sold every day open with the chosen filter in sight", async ({ browser, request }) => {
      const { slug } = await start(request);
      const id = await storeOf(request, slug);
      await order(request, id, { name: "Fog", phone: "6045550144" }, [["五常", 1000]]);
      const page = await phone(browser, { ...options, session: SESSION.leader });
      await page.goto(`/tuan/my/t/${id}`);
      await expect(page.locator('.filters .tab[aria-pressed="true"]')).toBeInViewport({ ratio: 1 });
    });

    test("02 a pending draft survives approval and the tools stay reachable", async ({ browser }) => {
      const page = await phone(browser, { ...options, session: SESSION.leader });
      let live = false;
      await page.route("**/api/my", route => route.fulfill({ json: { now, me, shops: [live ? shop : { ...shop, status: "pending", application }] } }));
      await page.goto("/tuan/my");
      const panel = page.locator(".page-desk").filter({ hasText: shop.name });
      await expect(panel).toContainText(en ? "Get ready while you wait, and sell as soon as you're approved." : "等的时候先准备好，通过后马上能卖");
      // (T108: every way to sell, to get one ready meanwhile)
      await expect(panel.locator(".wb-way")).toHaveCount(4);
      await expect(panel.getByRole("button", { name: en ? "Sell every day" : "每天都卖" })).toBeVisible();
      const startDraft = panel.getByRole("link", { name: en ? "Start a group buy" : "周末卖一批" });
      await expect(startDraft).toHaveAttribute("href", "/tuan/my/new/snow-pear");
      await startDraft.click();
      await page.locator("[name=title]").fill("Silver weekend");
      await expect.poll(() => page.evaluate(() => localStorage.getItem("tuan.new.snow-pear"))).toContain("Silver weekend");
      live = true;
      await page.goBack();
      const resume = panel.getByRole("link", { name: en ? "Resume draft" : "接着写" });
      await expect(resume).toBeVisible();
      await expect(panel.locator('[href="/tuan/my/new/snow-pear"]')).toHaveCount(1);
      await expect(panel.locator(".boost, .acts")).toHaveCount(0);
      await expect(panel.getByRole("button", { name: en ? "Sell every day" : "每天都卖" })).toBeVisible();
      await fits(page, "setup");
      await panel.locator(".tabbar-tab", { hasText: en ? "Shop" : "店铺" }).click();
      await expect(panel.locator('[href="/tuan/my/s/snow-pear"]').first()).toBeVisible();
      await fits(page, "the shop");
      await panel.locator(".tabbar-tab", { hasText: en ? "Today" : "今天" }).click();
      await resume.click();
      await expect(page.locator("[name=title]")).toHaveValue("Silver weekend");
      await page.evaluate(() => localStorage.removeItem("tuan.new.snow-pear"));
      await page.goto("/tuan/my");
      await expect(panel.getByRole("link", { name: en ? "Start a group buy" : "周末卖一批" })).toHaveAttribute("href", "/tuan/my/new/snow-pear");
      await expect(panel).toContainText(en ? "Opening a shop and taking orders are free" : "开店和接单免费");
      await expect(page.locator("#tasks-title")).toHaveCount(0);
    });

    test("02 saved group and shelf drafts open their own editor without a new listing", async ({ browser }) => {
      const page = await phone(browser, { ...options, session: SESSION.leader });
      const draft = { ...sampleBook(now).offer, status: "draft", orders: 0, total: 0, fresh: 0, orderable: true };
      const shelf = { ...draft, kind: "store", id: "bbbb2222" };
      await page.route("**/api/my", route => route.fulfill({ json: { now, me, shops: [{ ...shop, offers: [shelf, draft] }] } }));
      await page.goto("/tuan/my");
      const setup = page.locator(".setup");
      await expect(setup.getByRole("link", { name: en ? "Resume draft" : "接着写" })).toHaveAttribute("href", `/tuan/my/t/${draft.id}/edit`);
      await expect(setup.getByRole("link", { name: en ? "Sell every day" : "每天都卖" })).toHaveAttribute("href", `/tuan/my/t/${shelf.id}/edit`);
      await expect(page.locator(".boost")).toHaveCount(0);
    });

    test("04 cross-category selection, visibility and untouched declarations", async ({ browser }) => {
      const page = await phone(browser, { ...options, session: SESSION.visitor });
      let payload: unknown;
      await page.route("**/api/my", route => route.fulfill({ json: { now, me, shops: [] } }));
      await page.route("**/api/my/apply", route => {
        payload = route.request().postDataJSON();
        return route.fulfill({ json: { slug: shop.slug } });
      });
      await page.goto("/tuan/my/apply");
      await page.click('[data-kind="kitchen"]');
      await page.fill("[name=shopname]", shop.name);
      await page.fill("[name=slug]", shop.slug);
      await page.click(".apply-foot button");
      await expect(page.getByText(en ? "Food permits and certificates" : "食品许可和证书", { exact: true })).toBeVisible();
      const more = page.getByRole("button", { name: /其他许可|Other permits/ });
      const bees = page.getByRole("button", { name: /养蜂|beekeeper/ });
      await expect(more).toContainText(en ? "Other permits (9)" : "其他许可（9）");
      await expect(bees).toBeHidden();
      await page.getByRole("button", { name: en ? "Health operating permit" : "卫生局营业许可" }).click();
      await more.press("Enter");
      await bees.press("Space");
      await more.press("Enter");
      await expect(more).toContainText("8");
      await expect(bees).toHaveAttribute("aria-pressed", "true");
      await expect(bees).toBeVisible();
      await expect(page.locator("label").filter({ has: page.locator("[name=permit]") })).toContainText(en ? "Visible to customers" : "客人看得到");
      await expect(page.locator("label").filter({ has: page.locator("[name=note]") })).toContainText(en ? "Only the site owner sees this" : "只给站长看");
      await page.fill("[name=permit]", "FAKE-004");
      await page.fill("[name=note]", "Cloud market");
      for (const name of ["vouch", "declared"]) {
        const tick = page.locator(`[name=${name}]`);
        await expect(tick).not.toBeChecked();
        await page.locator(".apply-foot button").click();
        expect(payload).toBeUndefined();
        await page.locator("label").filter({ has: tick }).click();
      }
      await fits(page, "permits");
      await page.locator(".apply-foot button").click();
      await expect(page.locator(".apply-done")).toBeVisible();
      expect(payload).toEqual({ kind: "kitchen", name: shop.name, slug: shop.slug, permits: ["health", "bees"],
        permit: "FAKE-004", vouch: true, declared: DECLARATION, note: "Cloud market", about: "", contact: "", pay: "",
        reach: { email: "", phone: "", wechat: "" }, pays: { ways: [], email: "", cardFee: 0 } });
    });

    test("04 returning to a farm application keeps other permits visible and both ticks clear", async ({ browser }) => {
      const page = await phone(browser, { ...options, session: SESSION.visitor });
      const farm = { ...shop, kind: "farm", permit: "TEST-042", permits: { kinds: ["health"], at: now } };
      const returned = { ...application, shop: farm, state: "returned", reply: "Check the farm number" };
      await page.route("**/api/my", route => route.fulfill({ json: { now, me, shops: [{ ...farm, status: "pending", application: returned }] } }));
      await page.goto("/tuan/my");
      await page.locator('.apply-said a').click();
      await expect(page.getByRole("button", { name: /养蜂|beekeeper/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /卫生局营业许可|Health operating permit/ })).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("[name=permit]")).toHaveValue("TEST-042");
      await expect(page.locator("[name=vouch]")).not.toBeChecked();
      await expect(page.locator("[name=declared]")).not.toBeChecked();
      await expect(page.locator("[name=note]")).toHaveValue(application.note);
    });

    test("05 oldest link, distinct review actions, conflict and empty queue", async ({ browser }) => {
      const page = await phone(browser, { ...options, session: SESSION.owner });
      let attempts = 0;
      const oldest = { kind: "application", name: shop.name, slug: shop.slug, ageMs: 7200000, href: "/tuan/my/owner#review-snow-pear" };
      await page.route("**/api/my", route => route.fulfill({ json: { now: now + attempts, me: { ...me, owner: true },
        shops: [], applications: attempts === 2 ? [] : [{ ...application, revision: "pear-" + attempts }] } }));
      await page.route("**/api/owner/tasks", route => route.fulfill({ json: {
        counts: { application: attempts === 2 ? 0 : 1, issue: 0, empty: 0, confirmation: 0, question: 0 },
        oldest: attempts === 2 ? [] : [oldest] } }));
      await page.route("**/api/admin/applications/*", route => {
        expect(route.request().postDataJSON()).toEqual({ do: "accept", revision: "pear-" + attempts });
        return ++attempts === 1 ? route.fulfill({ status: 409, json: { error: "busy" } }) : route.fulfill({ json: { slug: shop.slug } });
      });
      await page.goto("/tuan/my/owner");
      const tasks = page.locator("[aria-labelledby=tasks-title]");
      const next = tasks.getByRole("link").first();
      await expect(next).toContainText(en ? "Review next · Waiting 2 hours" : "先看这家 · 等了 2 小时");
      await expect(next).toHaveAttribute("href", oldest.href);
      await next.click();
      const card = page.locator("article#review-snow-pear");
      const approve = card.getByRole("button", { name: en ? "Approve" : "通过", exact: true });
      const decline = card.getByRole("button", { name: en ? "Decline" : "拒绝申请", exact: true });
      await fits(page, "owner");
      // (all in one frame: the page may still be on its way to the card)
      const tops = await card.evaluate((el, words) => words.map((word) => [...el.querySelectorAll("button")].find((one) => one.textContent!.trim() === word)!.getBoundingClientRect().y), en ? ["Request changes", "Approve", "Decline"] : ["请店主补资料", "通过", "拒绝申请"]);
      expect(tops[0]).toBe(tops[1]);
      expect(tops[2]).toBeGreaterThan(tops[1]);
      await decline.click();
      await card.getByRole("button", { name: en ? "Not now" : "先不" }).click();
      expect(attempts).toBe(0);
      for (let i = 0; i < 2; i++) {
        await approve.click();
        await card.getByRole("button", { name: en ? "Open the shop" : "开通这家店" }).click();
        if (!i) await expect(page.getByRole("alert")).toBeVisible();
      }
      await expect(card).toHaveCount(0);
      await expect(tasks).toContainText(en ? "All caught up" : "今天处理完了");
      await expect(tasks.getByRole("link").first()).toBeFocused();
      await expect(tasks.getByRole("link", { name: en ? "View growth" : "看增长" })).toHaveAttribute("href", "/tuan/my/owner/growth");
      await expect(tasks.getByRole("link", { name: en ? "Make this week's roundup" : "做本周合集" })).toHaveAttribute("href", "/tuan/my/owner/weekly");
      expect(attempts).toBe(2);
    });
  });
}
