import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { WordsPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, offerOf, openDay, order, phone, putAway, start, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);

// 商家的话，两种语言 (T82; Steve, 2026-12-21: 我选的是英文，但是里面商家填写的信息还是只有中文): a shop written in one
// language is read in the other, on every page a buyer sees. The translator is Claude, which the tests don't have: the
// shop's words are put in here through its own list of them (the same rows a translation is kept in).

/** Every one of a shop's texts said in English: "Said" and what a translation must keep, or its own from `more`. */
async function sayAll(request: APIRequestContext, slug: string, more: Record<string, string> = {}): Promise<number> {
  const at = `/tuan/api/my/shops/${slug}/words`;
  const { words } = (await (await request.get(at, { headers: as(SESSION.leader) })).json()) as WordsPage;
  for (const [n, one] of words.entries()) {
    const facts = (one.text.match(/[\w.+-]+@[\w.-]+|\d+(?:[.:]\d+)*/g) ?? []).join(" ");
    const saved = await request.post(at, { headers: as(SESSION.leader), data: { text: one.text, said: more[one.text] ?? `Said ${"abcdefghij"[n % 10]}${"klmnopqrst"[Math.floor(n / 10) % 10]} ${facts}`.trim() } });
    expect(saved.ok(), await saved.text()).toBe(true);
  }
  return words.length;
}

/** Chinese left on a page read in English: in what's seen, and in what's only read out. Not what's there on purpose (the shop's own words, the switch to 中文), nor the similar goods under a good (T175: other tests' shops, whose words nobody put in). */
async function chinese(page: Page): Promise<string[]> {
  await still(page);
  return page.evaluate(() => {
    const han = /\p{Script=Han}/u;
    const own = 'script, style, noscript, [translate="no"], .goods-near';
    const left = new Set<string>();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) if (han.test(node.textContent!) && node.textContent !== "中文" && !node.parentElement!.closest(own)) left.add(node.textContent!.trim());
    for (const name of ["aria-label", "alt", "title", "placeholder"]) for (const el of document.body.querySelectorAll(`[${name}]`)) if (han.test(el.getAttribute(name)!) && !el.closest(own)) left.add(`${name}: ${el.getAttribute(name)}`);
    if (han.test(document.title)) left.add(`title: ${document.title}`);
    return [...left];
  });
}

test("a shop written in Chinese, read in English: home's search, its page, a good, the cart, checkout and the order; and as it was written, a tap away", async ({ browser, request }) => {
  test.slow();
  const slug = `granny-${word()}`;
  const name = `阿婆私房菜 ${slug.slice(7)}`;
  const kitchen = `Granny ${slug.slice(7)}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, about: "周末才开火的广东家常菜。", contact: "微信 granny_88", pay: "e-Transfer: pay@example.com\n备注里写订单号", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const store = await storeOf(request, slug, 0, { "土鸡蛋 30 枚": { pack: "30 个装" } });
  const group = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: { ...offerDoc(Date.now() + DAY), title: "周六家宴 · 每周五晚截单" } });
  expect(group.status(), await group.text()).toBe(201);
  const { id } = (await group.json()) as { id: string };
  expect(await sayAll(request, slug, { [name]: kitchen, "五常大米 10kg": `Fragrant ${slug.slice(7)} rice 10kg`, 蛋: "egg", "土鸡蛋 30 枚": "Free-range eggs, 30", "30 个装": "30 pack" })).toBeGreaterThan(20);

  const page = await phone(browser, { locale: "en-CA" });
  // home: the good found by its English name
  await page.goto("/tuan/");
  await page.locator('input[name="q"]').fill(`fragrant ${slug.slice(7)}`);
  const found = page.locator(".goods .good-name", { hasText: `Fragrant ${slug.slice(7)} rice 10kg` }).first();
  await expect(found).toBeVisible();
  // its page: its name in English, its own beside it, and that the rest is translated
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head h1")).toHaveText(kitchen);
  await expect(page.locator(".shop-own")).toHaveText(name);
  // (how it's packed too, whose number and word stay on one line: "30 pack")
  await expect(page.locator(".good-unit", { hasText: "per box" }).first()).toHaveText(/^\s*per box · 30\u00a0pack$/);
  expect(await chinese(page), "a shop's page").toEqual([]);
  await fits(page, "a shop read in English");
  // (beside its own name, the way there alone; read out, all of it)
  const note = page.locator(".translated");
  await expect(note).toHaveText("See original");
  await expect(note).toHaveAccessibleName("Translated from Chinese · See original");
  await note.click();
  await expect(page.locator(".shop-head h1")).toHaveText(name);
  await expect(page.locator(".shop-own")).toHaveCount(0);
  await expect(note).toHaveText("Translate");
  await expect(note).toHaveAccessibleName("As the shop wrote it · Translate");
  await note.click();
  await expect(page.locator(".shop-head h1")).toHaveText(kitchen);
  // …and the whole of it in the reader's own language at once, nothing asked again
  const asked: string[] = [];
  page.on("request", (one) => one.url().includes("/tuan/api/") && asked.push(one.url()));
  await page.getByRole("button", { name: "中文" }).click();
  await expect(page.locator(".shop-head h1")).toHaveText(name);
  await expect(note).toHaveCount(0);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator(".shop-head h1")).toHaveText(kitchen);
  expect(asked).toEqual([]);

  // its group buy; a good, with what's in it said in the shop's own words too
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator(".item").first()).toBeVisible();
  expect(await chinese(page), "a group buy").toEqual([]);
  const eggs = (await offerOf(request, store)).items.find((item) => item.name.startsWith("土鸡蛋"))!;
  await page.goto(`/tuan/t/${store}/${eggs.id}`);
  await expect(page.locator(".detail-name")).toHaveText("Free-range eggs, 30");
  await expect(page.locator(".item-note").first()).toHaveText("Contains: eggIn the shop's words: 蛋");
  expect(await chinese(page), "a good").toEqual([]);
  await expect(page).toHaveTitle(/^Free-range eggs, 30 · /);

  // two of them in the cart, then checkout
  await page.getByRole("button", { name: /^Add/ }).first().click();
  await page.goto("/tuan/cart");
  await expect(page.getByText(kitchen).first()).toBeVisible();
  expect(await chinese(page), "the cart").toEqual([]);
  await page.goto(`/tuan/t/${store}?go=checkout`);
  await expect(page.locator('input[name="name"]')).toBeVisible();
  expect(await chinese(page), "checkout").toEqual([]);
  // an order's own page: the names as they were ordered, read in English
  const placed = await order(request, id, { name: "Amy", phone: "604 555 0163" }, [["五常大米", 1000], ["土鸡蛋", 1000]]);
  await page.evaluate(({ code, tail }) => localStorage.setItem("tuan.orders", JSON.stringify([{ code, tail, at: Date.now(), title: "", shop: "" }])), { code: placed.order.code, tail: "0163" });
  await page.goto(`/tuan/o/${placed.order.code}`);
  await expect(page.locator(".sum-lines li").first()).toContainText(`Fragrant ${slug.slice(7)} rice 10kg`);
  expect(await chinese(page), "an order").toEqual([]);
  await page.goto("/tuan/me");
  await expect(page.getByText(kitchen).first()).toBeVisible();
  expect(await chinese(page), "我的").toEqual([]);
  // (its merchant's own page has it as it was written: what's ordered is what's on their shelf)
  const merchant = await phone(browser, { locale: "en-CA", session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}`);
  await expect(merchant.locator(".order").first()).toContainText("五常大米 10kg");
  // someone reading Chinese sees nothing new
  const zh = await phone(browser, { locale: "zh-CN" });
  await zh.goto(`/tuan/s/${slug}`);
  await expect(zh.locator(".shop-head h1")).toHaveText(name);
  await expect(zh.locator(".translated, .shop-own")).toHaveCount(0);
});

test("the page to book on, opened by its address (the code on a door), is read in English at once", async ({ browser, request }) => {
  const slug = `hall-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall_88", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 4, price: 1800, seats: 6, minutes: null }, { id: "snooker", name: "斯诺克", note: "请穿软底鞋", count: 1, price: 2500, seats: 4, minutes: null }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "列治文 No. 3 Road 附近", note: "可以自带球杆。",
  };
  expect((await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan })).ok()).toBe(true);
  await sayAll(request, slug, { "中式八球": "Chinese eight-ball" });
  const page = await phone(browser, { locale: "en-CA" });
  await page.goto(`/tuan/s/${slug}/book`);
  await expect(page.getByRole("button", { name: /^Chinese eight-ball/ })).toBeVisible();
  expect(await chinese(page), "booking").toEqual([]);
});

test("定制 (T83): what a shop asks about something made to order is read in English, and what was asked for in English by whoever asked", async ({ browser, request }) => {
  const slug = `cake-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "云朵烘焙（测试）", kind: "bakery", contact: "微信 cloud_88", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, lead: 1, ahead: 60, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 50, pickup: true, delivery: false, address: "本拿比 Metrotown 附近", note: "取货前一天会联系你",
    kinds: [{ id: "cake", name: "定制蛋糕", note: "图案可以照着你的图来做", from: 6800, photos: [], asks: [{ id: "size", kind: "one", name: "尺寸", must: true, choices: [{ name: "6 寸", add: 0 }, { name: "8 寸", add: 2000 }] }, { id: "extra", kind: "many", name: "加点什么", must: false, choices: [{ name: "蜡烛", add: 0 }, { name: "鲜花", add: 1200 }] }] }],
  };
  expect((await request.post(`/tuan/api/my/shops/${slug}/custom`, { headers: as(SESSION.leader), data: plan })).ok()).toBe(true);
  await sayAll(request, slug, { "定制蛋糕": "Custom cake", "蜡烛": "Candles", "鲜花": "Fresh flowers", "8 寸": "8 inch" });
  const page = await phone(browser, { locale: "en-CA" });
  await page.goto(`/tuan/s/${slug}/custom`);
  await page.getByRole("button", { name: /^8 inch/ }).click();
  await page.getByRole("button", { name: /^Candles/ }).click();
  await page.getByRole("button", { name: /^Fresh flowers/ }).click();
  expect(await chinese(page), "asking").toEqual([]);
  await page.locator('textarea[name="words"]').fill("A rabbit, in pink");
  await (await openDay(page, 2)).click();
  await page.locator('input[name="name"]').fill("Amy");
  await page.locator('input[name="phone"]').fill("604 555 0164");
  await page.getByRole("button", { name: "Ask for a price" }).click();
  await expect(page.locator(".made-answers")).toContainText("Candles, Fresh flowers");
  expect(await chinese(page), "its ticket").toEqual([]);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".book-has")).toContainText("Custom cake");
  expect(await chinese(page), "a shop that makes to order").toEqual([]);
  // (its people read it as it was written)
  const merchant = await phone(browser, { locale: "en-CA", session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${slug}/customs`);
  await expect(merchant.locator(".wb-order")).toContainText("8 寸");
});

test("a shop written in English, read in Chinese", async ({ browser, request }) => {
  const { id, slug } = await start(request, { title: "Saturday bread run", note: "Order by Friday night.", items: [{ section: "Bread", name: "Sourdough loaf", detail: "Baked this morning", price: 900, unit: "each" }], points: [{ name: "Metrotown", address: "4500 Kingsway, Burnaby", hours: "Saturday 2–4pm" }], rules: [] });
  const at = `/tuan/api/my/shops/${slug}/words`;
  for (const [text, said] of [["Sourdough loaf", "酸种面包"], ["Baked this morning", "今早现烤"], ["Saturday bread run", "周六面包团"], ["Order by Friday night.", "周五晚上截单。"]]) {
    const saved = await request.post(at, { headers: as(SESSION.leader), data: { text, said } });
    expect(saved.ok(), await saved.text()).toBe(true);
  }
  const page = await phone(browser, { locale: "zh-CN" });
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator(".hero h1")).toHaveText("周六面包团");
  await expect(page.locator(".item-name").first()).toHaveText("酸种面包");
  await expect(page.locator(".translated")).toHaveText("已从英文翻译看原文");
  // (a street address stays as it is on the sign)
  await page.locator(".slip").first().click();
  await expect(page.getByRole("dialog")).toContainText("4500 Kingsway, Burnaby");
});

for (const en of [false, true])
  test(`中英对照: the shop reads its words through, puts one its own way and takes it back (${en ? "en" : "zh"})`, async ({ browser, request }) => {
    const { slug } = await start(request);
    await sayAll(request, slug, { "五常大米 10kg": "Wuchang rice 10kg" });
    const options = { locale: en ? "en-CA" : "zh-CN", viewport: { width: 320, height: 640 }, session: SESSION.leader };
    const page = await phone(browser, options);
    await page.goto(`/tuan/my/s/${slug}`);
    await page.locator(".words-door").click();
    await expect(page).toHaveURL(`/tuan/my/s/${slug}/words`);
    await expect(page.locator(".hero h1")).toHaveText(en ? "Both languages" : "中英对照");
    const row = page.locator(".word-row", { hasText: "五常大米 10kg" });
    await expect(row).toContainText("Wuchang rice 10kg");
    await fits(page, "a shop's words in both languages");
    const read = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(read.violations.filter((one) => one.impact === "serious" || one.impact === "critical")).toEqual([]);
    // one of them its own way
    await row.click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText("五常大米 10kg");
    const save = sheet.getByRole("button", { name: en ? "Save" : "保存", exact: true });
    await expect(save).toBeDisabled();
    await sheet.locator('textarea[name="said"]').fill("Northeast fragrant rice, 10 kg");
    await fits(page, "one put its own way");
    await save.click();
    await expect(sheet).toHaveCount(0);
    await expect(row).toContainText("Northeast fragrant rice, 10 kg");
    await expect(page.locator(".toast")).toHaveText(en ? "Saved" : "改好了");
    // found by either language
    await page.locator('input[name="find"]').fill("northeast");
    await expect(page.locator(".word-row")).toHaveCount(1);
    // someone else's shop isn't theirs to read
    const other = await phone(browser, { ...options, session: SESSION.visitor });
    await other.goto(`/tuan/my/s/${slug}/words`);
    await expect(other.locator(".word-row")).toHaveCount(0);
  });

// (2026-12-31, found by a script tapping at random: 今天, 订单, 商品 and 店铺 kept their titles in the last language till they were left)
test("the language changed on a page: the back office's titles follow it, and a form's warnings don't stay in the last one", async ({ browser, request }) => {
  const { slug, url } = await start(request);
  const desk = await phone(browser, { session: SESSION.leader });
  const title = desk.getByRole("heading", { level: 1 });
  for (const [place, zh, en] of [["", "今天", "Today"], ["/orders", "订单", "Orders"], ["/goods", "商品", "Goods"], ["/shop", "店铺", "Shop"]]) {
    await desk.goto(`/tuan/my${place}?shop=${slug}`);
    await expect(title).toHaveText(zh);
    await desk.getByRole("button", { name: "English" }).click();
    await expect(title).toHaveText(en);
    await expect(desk).toHaveTitle(new RegExp(`^${en} · `));
    await desk.getByRole("button", { name: "中文" }).click();
    await expect(title).toHaveText(zh);
  }

  const page = await phone(browser);
  await page.goto(url);
  await page.locator(".items button.add").first().click();
  await page.locator(".dock .btn-primary").click();
  const send = page.locator('form.page button[type="submit"]');
  await send.click();
  const warned = page.locator("form.page .problem");
  await expect(warned.first()).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
  await expect(warned).toHaveCount(0);
  await send.click();
  await expect(warned.first()).toBeVisible();
  expect((await warned.allTextContents()).filter((said) => /\p{Script=Han}/u.test(said))).toEqual([]);
});
