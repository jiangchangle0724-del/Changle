import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { ANNOUNCE_MAX } from "../../src/engine/announce";
import { MONEY_MAX, TITLE_MAX, VARIANT_MAX } from "../../src/engine/offer";
import { NAME_MAX, NOTE_MAX } from "../../src/engine/order";
import { SESSION } from "../accounts.ts";
import { as, DAY, offerOf, order, ORDER_URL, phone, putAway, still, typeWho, word } from "./help.ts";

test.afterEach(putAway);

const long = (n: number) => "".padEnd(n, "Supercalifragilisticexpialidocious");
const pickup = long(40);
const buyer = long(NAME_MAX);
const note = long(NOTE_MAX);

async function setup(request: APIRequestContext, page: Page) {
  const suffix = word();
  const slug = "long-" + suffix;
  const name = long(40 - suffix.length) + suffix;
  const headers = as(SESSION.helper2);
  for (const shop of [{ slug, name }, { slug: "rice-" + word(), name: "米" }]) {
    const made = await request.post("/tuan/api/admin/shops", {
      headers: as(SESSION.owner), data: { ...shop, members: ["helper2@example.com"], contact: "微信 rice", pay: "现金" },
    });
    expect(made.ok(), await made.text()).toBe(true);
  }
  const path = "/tuan/api/my/shops/" + slug;
  const saved = await request.post(path, { headers, data: {
    name, about: long(600), tagline: long(60), notice: { text: long(ANNOUNCE_MAX), until: null }, contact: "微信 rice", pay: "现金",
  } });
  expect(saved.ok(), await saved.text()).toBe(true);

  const photos: string[] = [];
  for (const file of ["basque", "cookies", "croissant", "mochi", "toast"]) {
    const image = await request.get("/tuan/demo/cloud-" + file + ".jpg");
    expect(image.ok()).toBeTruthy();
    const large = { name: file + ".jpg", mimeType: "image/jpeg", buffer: await image.body() };
    const thumb = await page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/jpeg;base64," + data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 120;
      canvas.getContext("2d")!.drawImage(img, 0, 0, 120, 120);
      return canvas.toDataURL("image/jpeg").split(",")[1];
    }, large.buffer.toString("base64"));
    const sent = await request.post(path + "/photos", { headers, multipart: { large, small: { ...large, buffer: Buffer.from(thumb, "base64") } } });
    expect(sent.ok(), await sent.text()).toBe(true);
    photos.push((await sent.json()).id);
  }

  // The editor and API both cap a unit at MONEY_MAX ($10,000). Put the highest
  // compare-at on the penny item. The minimum of 40 exercises a six-digit subtotal.
  const section = long(30);
  const items = [
    { section, name: long(60), detail: long(300), unit: "box", price: MONEY_MAX, stock: 9_999_000, least: 40_000, photo: photos[0], photos: photos.slice(1) },
    { section, name: "鲜米".repeat(30), unit: "bag", price: 1, compareAt: MONEY_MAX },
    { section, name: "🥟🥟🥟🥟🥟", unit: "g", price: MONEY_MAX, variant: long(VARIANT_MAX) },
    { section, name: "🥟🥟🥟🥟🥟", unit: "g", price: 1, variant: "小份", stock: 0 },
    ...Array.from({ length: 28 }, (_, i) => ({ section: "米面", name: "米 " + i, unit: "bag", price: 100, stock: i === 0 ? 0 : null })),
  ];
  const points = [{ name: pickup, address: long(200) }, { name: "西区", address: "西街" }];
  const made = await request.post(path + "/offers", { headers, data: { title: long(TITLE_MAX), closesAt: Date.now() + DAY, items, points, rules: [] } });
  expect(made.status(), await made.text()).toBe(201);
  const { id } = await made.json();
  return { slug, name, id, items: (await offerOf(request, id)).items };
}

async function check(page: Page, screen: string) {
  // (from its top, where the slim bar that says whose page it is has gone: what's looked at is there all at once)
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator(".mini-on")).toHaveCount(0);
  // (checkout's own button takes no tap in its first moment: two quick taps are one, Extra.tsx)
  await expect(page.locator("[data-fresh]")).toHaveCount(0);
  await still(page);
  // (the phone's own size: on a phone, innerWidth grows with a page that's too wide)
  const phone = page.viewportSize()!;
  const issues = await page.evaluate((phone) => {
    const root = document.querySelector('[role="dialog"]') ?? document.querySelector("#app")!;
    const problems = new Set<string>();
    const describe = (el: Element) => el.localName + "." + el.className + " in " + el.parentElement?.className;
    const hidden = (el: Element) => el.closest("details:not([open]) > :not(summary)") ||
      // (a tab's count sits on its icon's corner, past its edge)
      el.matches(".hidden-words, .first-said, .tabbar-icon") || !el.getClientRects().length || getComputedStyle(el).visibility === "hidden";
    // (a row that slides goes out to the phone's edges on purpose; nothing else may stick out beside it)
    const onlySlides = (el: Element) => {
      const out = [...el.children].filter((child) => child.getBoundingClientRect().right > el.getBoundingClientRect().right + 1);
      return out.length > 0 && out.every((child) => getComputedStyle(child).overflowX === "auto" && child.getBoundingClientRect().right <= phone.width);
    };
    if (document.documentElement.scrollWidth > phone.width) problems.add("page scroll");
    for (const el of root.querySelectorAll<HTMLElement>("*")) {
      if (!el.clientWidth || !el.clientHeight || hidden(el)) continue;
      const style = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 1 && style.textOverflow !== "ellipsis" && style.overflowX !== "auto" && !el.matches("input,textarea") && !onlySlides(el)) {
        problems.add(describe(el) + " spills " + el.scrollWidth + "/" + el.clientWidth);
      }
    }
    // Price splits dollars and cents across spans, and Roll renders one span per digit.
    // All fragments on one line share a vertical interval, even with smaller cents.
    const amount = (el: Element, rects: DOMRectList, text: string) => {
      const parts = Array.from(rects).filter((r) => r.width && r.height);
      if (Math.max(...parts.map((r) => r.top)) >= Math.min(...parts.map((r) => r.bottom))) {
        problems.add(describe(el) + " wraps " + text);
      }
      for (let box: Element | null = el; box && box !== root; box = box.parentElement) {
        const style = getComputedStyle(box);
        if (style.overflowX === "auto") break;
        if (style.overflowX === "visible") continue;
        const bounds = box.getBoundingClientRect();
        if (parts.some((r) => r.left < bounds.left - 1 || r.right > bounds.right + 1)) {
          problems.add(describe(box) + " clips " + text);
        }
      }
    };
    for (const el of root.querySelectorAll(".price, .dock-total")) {
      const range = document.createRange();
      range.selectNodeContents(el);
      amount(el, range.getClientRects(), el.textContent!);
    }
    // Plain text amounts also occur inside longer translated labels.
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const match of node.textContent!.matchAll(/\$[\d,]+(?:\.\d+)?/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        amount(node.parentElement!, range.getClientRects(), match[0]);
      }
    }
    for (const button of root.querySelectorAll<HTMLElement>("button, .btn, [role=button]")) {
      if (hidden(button)) continue;
      if (button.scrollHeight > button.clientHeight + 1) problems.add(describe(button) + " clips label");
      button.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      // (再加点什么 is a row that slides, and snaps to a good's start: the next one's + may stand half past the edge)
      const edge = button.matches(".fill-row *") ? Infinity : phone.width;
      if (box.height < 44 || box.width < 44 || box.left < -0.5 || box.right > edge + 0.5 || box.top < -0.5 || box.bottom > innerHeight + 0.5)
        problems.add(describe(button) + " bounds " + [box.x, box.y, box.width, box.height].map(Math.round));
      if (!button.contains(hit) && box.x + box.width / 2 < phone.width) problems.add(describe(button) + " under " + (hit && describe(hit)));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    return [...problems];
  }, phone);
  expect.soft(issues, screen).toEqual([]);
  if (page.viewportSize()!.width === 320) {
    await still(page);
    await test.info().attach(screen, { body: await page.screenshot({ fullPage: true, scale: "css" }), contentType: "image/png" });
  }
}

for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
  test("long words, pictures and large totals at " + viewport.width, async ({ browser, request }) => {
    // Use the app's reduced motion mode so the receipt's pulsing ring has a stable size.
    const options = { viewport, deviceScaleFactor: 1, hasTouch: true, reducedMotion: "reduce" as const };
    const page = await phone(browser, options);
    const { slug, name, id, items } = await setup(request, page);
    const url = "/tuan/t/" + id;
    await page.goto("/tuan/");
    await page.getByRole("searchbox").fill(name);
    await page.locator('a.kept-card[href="/tuan/s/' + slug + '"]').waitFor();
    await page.locator('.good-cell a[href^="' + url + '/"]').first().waitFor();
    await check(page, "home");
    await page.goto("/tuan/shops");
    await page.getByRole("searchbox").fill(name);
    await page.locator('a.store[href="/tuan/s/' + slug + '"]').waitFor();
    await check(page, "shops");
    await page.goto("/tuan/s/" + slug);
    await page.locator(".shop-buys").waitFor();
    await check(page, "shop");
    for (const item of items.slice(0, 2)) {
      await page.goto(url + "/" + item.id);
      await expect(page.locator(".detail-name")).toHaveText(item.name);
      await expect(page.locator(".gallery-track .look-photo")).toHaveCount(item.photo ? 5 : 0);
      await check(page, item.photo ? "five-photos" : "no-photo");
    }
    await page.goto(url);
    await page.locator(".item .add").first().click();
    await page.locator(".item", { hasText: "鲜米" }).locator(".add").click();
    await expect(page.locator(".dock-total")).toHaveText("$400,000.01");
    await check(page, "group");
    await page.locator(".dock-cart").click();
    await expect(page.locator(".cart-line")).toHaveCount(2);
    await check(page, "cart");
    await page.locator(".sheet-foot button", { hasText: "去结算" }).click();
    await page.locator(".choice").first().waitFor();
    await check(page, "pickup");
    await page.locator(".choice", { hasText: pickup }).first().click();
    await typeWho(page, buyer, "6045550199");
    await page.getByRole("button", { name: /加微信号/ }).click();
    await page.fill('[name="note"]', note);
    await check(page, "checkout");
    await page.getByRole("button", { name: /提交订单/ }).click();
    await expect(page).toHaveURL(ORDER_URL);
    await page.locator(".ticket .code").waitFor();
    await check(page, "receipt");

    // (a dozen fill a phone's list; more would spend the tool's orders-an-hour cap the other tests need)
    for (let i = 0; i < 12; i++) {
      await order(request, id, { name: "小林", phone: "60455501" + String(i).padStart(2, "0") }, [["米 1", 1000]]);
    }
    const mine = await phone(browser, { ...options, session: SESSION.helper2 });
    const path = "/tuan/my/t/" + id;
    await mine.goto("/tuan/my");
    // (the newest of its shops, or another chosen from the list)
    if ((await mine.locator(".wb-name").textContent()) !== name) {
      await mine.locator(".wb-shop").click();
      await mine.locator(".wb-pick", { hasText: name }).click();
    }
    await mine.locator('a[href="' + path + '"]').first().waitFor();
    await check(mine, "merchant");
    for (const [tab, seen] of [["订单", ".wb-order"], ["商品", ".wb-ways"], ["店铺", ".wb-card"]]) {
      await mine.locator(".tabbar-tab", { hasText: tab }).click();
      await mine.locator(seen).first().waitFor();
      await check(mine, "merchant-" + tab);
    }
    await mine.goto(path);
    await expect(mine.locator(".orders .order")).toHaveCount(13);
    await check(mine, "orders");
    await mine.getByRole("searchbox").fill(buyer);
    await expect(mine.locator(".orders .order")).toHaveCount(1);
    await expect(mine.locator(".order")).toContainText(note);
    await check(mine, "order-card");
    await mine.goto(path + "/edit");
    await mine.locator(".row-btn", { hasText: "鲜米" }).first().waitFor();
    await check(mine, "editor");
    await mine.goto("/tuan/my/s/" + slug);
    await expect(mine.locator(".preview-name")).toHaveText(name);
    await expect(mine.locator(".preview-name")).toBeVisible();
    await check(mine, "preview");
  });
}
