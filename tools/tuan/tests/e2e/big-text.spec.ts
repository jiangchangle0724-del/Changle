// 字调大了 (T161): whoever has made the words bigger in WeChat (设置 → 字体大小, or 关怀模式) has them bigger here as well, and
// nothing is cut off or runs into anything else. WeChat on an iPhone writes a percentage on the body; on Android it does the
// same to every font from outside. Either way each font grows and nothing besides. Chrome's phone does with it as they do;
// this WebKit is a computer's, which knows no such thing.
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, order, phone, putAway, shopOf, start, still, typeWho, word } from "./help.ts";

test.skip(({ browserName }) => browserName !== "chromium", "a computer's WebKit has no text-size-adjust");
test.afterEach(putAway);

const BIG = 140;
async function bigger(page: Page): Promise<void> {
  await page.evaluate((size) => document.body.style.setProperty("-webkit-text-size-adjust", `${size}%`), BIG);
  await still(page);
}

/** Words that their box cuts off, and words that lie over other words (what slides past an edge, or ends in "…", is meant to). */
const clashes = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const said: string[] = [];
    const seen: { el: Element; rect: { left: number; right: number; top: number; bottom: number }; text: string }[] = [];
    const name = (el: Element) => `${el.localName}.${String(el.getAttribute("class") ?? "").split(" ")[0]}`;
    const walk = document.createTreeWalker(document.querySelector('[role="dialog"]') ?? document.querySelector("#app")!, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || el.closest(".hidden-words, .first-said, details:not([open]) > :not(summary), option")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      let rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map(({ left, right, top, bottom }) => ({ left, right, top, bottom }));
      let over = false;
      for (let box: Element | null = el; box && box.id !== "app"; box = box.parentElement) {
        const style = getComputedStyle(box);
        if (style.visibility === "hidden" || Number(style.opacity) < 0.1) rects = [];
        // (what stands over the page as it scrolls lies over its words on purpose)
        if (style.position === "fixed" || style.position === "sticky") over = true;
        if (style.overflowX === "visible" && style.overflowY === "visible") continue;
        const edge = box.getBoundingClientRect();
        const meant = /auto|scroll/.test(style.overflowX + style.overflowY) || style.textOverflow === "ellipsis" || !["none", ""].includes(style.webkitLineClamp);
        if (!meant && rects.some((r) => r.left < edge.left - 2 || r.right > edge.right + 2 || r.top < edge.top - 4 || r.bottom > edge.bottom + 4)) said.push(`${name(el)} "${text.slice(0, 16)}" is cut off by ${name(box)}`);
        rects = rects.map((r) => ({ left: Math.max(r.left, edge.left), right: Math.min(r.right, edge.right), top: Math.max(r.top, edge.top), bottom: Math.min(r.bottom, edge.bottom) })).filter((r) => r.right - r.left > 1 && r.bottom - r.top > 1);
      }
      if (!over) for (const rect of rects) seen.push({ el, rect, text: text.slice(0, 16) });
    }
    for (const [at, a] of seen.entries())
      for (const b of seen.slice(at + 1)) {
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const wide = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const high = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        // (a line's own box is taller than its letters: two lines may share a few pixels)
        if (wide > 3 && high > 8) said.push(`${name(a.el)} "${a.text}" and ${name(b.el)} "${b.text}" share ${Math.round(wide)}×${Math.round(high)}`);
      }
    return [...new Set(said)];
  });
async function reads(page: Page, where: string): Promise<void> {
  await bigger(page);
  await fits(page, `${where}, with bigger words`);
  expect(await clashes(page), `${where}: every word can be read`).toEqual([]);
}

for (const lang of ["zh", "en"] as const) {
  const locale = lang === "zh" ? "zh-CN" : "en-CA";

  test(`a buyer with bigger words (${lang}): from home to an order, nothing cut off, nothing over anything else`, async ({ browser, request }) => {
    test.slow();
    const { id, url, slug } = await start(request);
    await shopOf(request, "kitchen", ["冬瓜薏米排骨汤", "腊味糯米鸡", "手工猪肉白菜水饺"], { 0: { days: [2, 4] }, 2: { multi: { n: 2, pct: 50 } } });
    const page = await phone(browser, { viewport: { width: 375, height: 667 }, locale, isMobile: true, hasTouch: true });
    await page.goto("/tuan/");
    await page.locator(".good-cell").first().waitFor();
    await bigger(page);
    // (WeChat's own way: the words did grow, and the boxes didn't)
    expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("-webkit-text-size-adjust") || getComputedStyle(document.body).getPropertyValue("text-size-adjust"))).toBe(`${BIG}%`);
    await reads(page, "home");
    for (const [path, first, where] of [["/tuan/shops", ".store-cell, .store", "商家"], [`/tuan/s/${slug}`, ".shop-who", "a shop"], [url, ".items", "a group buy"], ["/tuan/me", ".me-head", "我的"], ["/tuan/sell", ".sell-h2", "开店"]] as const) {
      await page.goto(path);
      await page.locator(first).first().waitFor();
      await reads(page, where);
    }
    await page.goto(url);
    await page.locator("button.add").first().click();
    await page.goto(`${url}?go=checkout`);
    await page.locator("form.page").waitFor();
    await reads(page, "checkout");
    await page.locator("label.choice", { hasText: lang === "zh" ? "温哥华西区" : /./ }).first().click();
    await typeWho(page, "测试", "604 555 0142");
    await page.locator(".dock button[type='submit']").click();
    await expect(page).toHaveURL(/\/tuan\/o\/[2-9A-HJKMNP-Z]{6}/);
    await page.locator(".ticket-code").waitFor();
    await reads(page, "an order");
    expect(id).toBeTruthy();
  });

  // (T186: "10:30 pm" is a longer word than "22:30")
  test(`a hall's times to pick with bigger words (${lang})`, async ({ browser, request }) => {
    const slug = `big-${word()}`;
    const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
    expect(made.status(), await made.text()).toBe(200);
    const kinds = [{ id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null }];
    const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { on: true, unit: "table", shared: 0, week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "", note: "", kinds } });
    expect(saved.status(), await saved.text()).toBe(200);
    for (const width of [320, 375]) {
      const page = await phone(browser, { viewport: { width, height: 667 }, locale, isMobile: true, hasTouch: true });
      await page.goto(`/tuan/s/${slug}/book`);
      await page.locator(".slot-day").nth(1).click();
      await page.locator(".book-slot").first().waitFor();
      await reads(page, `a hall's times at ${width}`);
      await page.close();
    }
  });

  test(`a shop with bigger words (${lang}): its four places, a new group buy, and an order's card`, async ({ browser, request }) => {
    test.slow();
    const { id, slug } = await start(request);
    await order(request, id, { name: "王阿姨", phone: "6045550167" }, [["五常大米", 1000]]);
    const page = await phone(browser, { viewport: { width: 375, height: 667 }, locale, isMobile: true, hasTouch: true, session: SESSION.leader });
    for (const [path, first, where] of [[`/tuan/my?shop=${slug}`, ".wb-todo", "今天"], ["/tuan/my/orders", ".wb-order", "订单"], ["/tuan/my/goods", ".wb-ways", "商品"], ["/tuan/my/shop", ".wb-card", "店铺"], [`/tuan/my/new/${slug}`, ".btn-primary", "a new group buy"], [`/tuan/my/t/${id}`, ".order", "a group buy's orders"]] as const) {
      await page.goto(path);
      await page.locator(first).first().waitFor();
      await reads(page, where);
    }
  });
}
