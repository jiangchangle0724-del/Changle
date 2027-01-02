// 一页画一次 (T220): a page that's still on its way keeps the places of what's coming, and what's drawn is drawn with
// what it shows. Each answer is held back here, as a slow connection would, and what's on the screen is looked at meanwhile.
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { offerOf, order, phone, putAway, shopOf, shopOnly, start, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);

/** What's asked for at `url` waits till it's let go. */
async function held(page: Page, url: string): Promise<() => void> {
  let go!: () => void;
  const gate = new Promise<void>((done) => (go = done));
  await page.route(url, async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  return go;
}
/** To another page of the same app, as a link there does. */
const follow = (page: Page, path: string) =>
  page.evaluate((path) => {
    const link = document.createElement("a");
    link.href = path;
    document.getElementById("app")!.append(link);
    link.click();
    link.remove();
  }, path);
const topOf = async (page: Page, sel: string) => Math.round((await page.locator(sel).first().boundingBox())!.y);

test("a shop's page that took a moment comes with its goods, not a frame before them", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await storeOf(request, slug);
  const page = await phone(browser);
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator("h1").first()).toBeVisible();
  const go = await held(page, `**/tuan/api/shops/${slug}`);
  await page.evaluate(() => {
    const seen = { frames: 0, bare: 0 };
    Reflect.set(window, "seen", seen);
    const look = () => {
      const part = document.querySelector('[data-part="goods"]');
      if (part) {
        seen.frames++;
        if (!part.querySelector(".good")) seen.bare++;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await follow(page, `/tuan/s/${slug}`);
  await expect(page.locator(".ghost-tiles")).toBeVisible();
  go();
  await expect(page.locator('[data-part="goods"] .good').first()).toBeVisible();
  await page.waitForTimeout(300);
  const { frames, bare } = (await page.evaluate(() => Reflect.get(window, "seen"))) as { frames: number; bare: number };
  // (WebKit here counts few)
  expect(frames).toBeGreaterThan(0);
  expect(bare).toBe(0);
});

test("home and 商家 on their way have their rows where they'll be: nothing moves as they come", async ({ browser, request }) => {
  // (two kinds of shop, or there's no row of them)
  await shopOf(request, "kitchen", ["卤牛肉"]);
  await shopOf(request, "bakery", ["牛奶吐司"]);
  const { id } = await start(request);
  const page = await phone(browser, { reducedMotion: "reduce" });
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator("h1").first()).toBeVisible();
  for (const [path, url, first, under] of [
    ["/tuan/", "**/tuan/api/home*", "#home-for-you", ".home-kinds"],
    ["/tuan/shops", "**/tuan/api/home*", ".home-kinds", "#home-shops"],
  ]) {
    const go = await held(page, url);
    await follow(page, path);
    await expect(page.locator(".ghost-kind").first()).toBeVisible();
    const was = [await topOf(page, first), await topOf(page, under)];
    // (the filters stood here alone, and went down the page as the rest came)
    await expect(page.locator(".page").getByText("任何区域")).toHaveCount(0);
    go();
    await expect(page.locator(".home-kinds .cat-icon").first()).toBeVisible();
    await expect(page.locator(".ghost-kind")).toHaveCount(0);
    expect(Math.abs((await topOf(page, first)) - was[0])).toBeLessThanOrEqual(2);
    // (how long the goods' names are, in the row over the kinds, is theirs)
    expect(Math.abs((await topOf(page, under)) - was[1])).toBeLessThanOrEqual(path === "/tuan/" ? 48 : 2);
    await page.unroute(url);
    await page.evaluate(() => (sessionStorage.clear(), undefined));
    await page.goto(`/tuan/t/${id}`);
    await expect(page.locator("h1").first()).toBeVisible();
  }
});

test("我的, signed in on a phone with no orders: it doesn't say there are none before the account has been asked, nor when it couldn't be", async ({ browser, request }) => {
  const { id } = await start(request);
  const offer = await offerOf(request, id);
  const placed = await request.post(`/tuan/api/offers/${id}/orders`, {
    headers: { "x-account": SESSION.asker6, "cf-connecting-ip": "198.51.100.105" },
    data: { key: `${word()}${word()}${word()}`, name: "小林", phone: "604 555 0105", how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: offer.items[0].id, qty: 1000 }] },
  });
  expect(placed.ok(), await placed.text()).toBe(true);
  const { order: made } = (await placed.json()) as { order: { code: string } };
  const page = await phone(browser, { session: SESSION.asker6 });
  const url = "**/tuan/api/orders/account";
  const go = await held(page, url);
  await page.goto("/tuan/me");
  await expect(page.locator("#me-orders")).toBeVisible();
  await expect(page.locator(".ghosts")).toBeVisible();
  await expect(page.getByText("还没有订单。")).toHaveCount(0);
  go();
  await expect(page.locator(`a[href$="/tuan/o/${made.code}"]`).first()).toBeVisible();

  // another phone of theirs, where the account can't be read: said, and read again at a tap
  const other = await phone(browser, { session: SESSION.asker6 });
  await other.route(url, (route) => route.abort());
  await other.goto("/tuan/me");
  await expect(other.getByText("账号里的订单没读到。")).toBeVisible();
  await expect(other.getByText("还没有订单。")).toHaveCount(0);
  await other.unroute(url);
  await other.getByRole("button", { name: "再试一次" }).click();
  await expect(other.locator(`a[href$="/tuan/o/${made.code}"]`).first()).toBeVisible();
});

test("a merchant's page: its script is asked for with what it reads, and its bar and its heading are there while that comes", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const store = await storeOf(request, slug);
  await order(request, id, { name: "周小满", phone: "604 555 0193" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await expect(page.locator(".wb-name")).toBeVisible();
  const words: string[] = [];
  await page.exposeFunction("noted", (word: string) => void (words.includes(word) || words.push(word)));
  await page.evaluate(() => {
    const look = () => {
      for (const at of document.querySelectorAll("h1, .bar-name")) void (window as unknown as { noted: (word: string) => void }).noted(at.textContent ?? "");
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

  // 顾客名单 (its script isn't here yet): asked for at once, not after what it reads has been waited for
  const asked: number[] = [];
  const began = Date.now();
  page.on("request", (one) => one.resourceType() === "script" && asked.push(Date.now() - began));
  const go = await held(page, `**/tuan/api/my/shops/${slug}/customers`);
  await follow(page, `/tuan/my/s/${slug}/customers`);
  await expect(page.getByRole("heading", { level: 1, name: "顾客名单" })).toBeVisible();
  expect(asked.length).toBeGreaterThan(0);
  expect(Math.min(...asked)).toBeLessThan(400);
  go();
  await expect(page.getByText("共 1 位顾客")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".wb-name")).toBeVisible();

  // a group buy's orders: whose, and what it's called, with the way back
  const orders = await held(page, `**/tuan/api/my/offers/${id}`);
  await follow(page, `/tuan/my/t/${id}`);
  await expect(page.locator(".hero .shop-name")).toBeVisible();
  const at = [await topOf(page, ".bar-back"), await topOf(page, "h1")];
  await expect(page.locator(".bar-back")).toHaveText("店铺");
  orders();
  await expect(page.locator(".orders > li").first()).toBeVisible();
  expect([await topOf(page, ".bar-back"), await topOf(page, "h1")]).toEqual(at);
  await page.goBack();
  await expect(page.locator(".wb-name")).toBeVisible();

  // the shop's own list isn't a group buy
  const goods = await held(page, `**/tuan/api/my/offers/${store}/doc`);
  await follow(page, `/tuan/my/t/${store}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("店里的商品");
  goods();
  await expect(page.locator("input").first()).toBeAttached();
  expect(words).not.toContain("改这个团");
  expect(words).not.toContain("温村好物");
});

test("站长's page comes whole: 开一家 isn't there first, with a reported shop's buttons in its place a moment later", async ({ browser, request }) => {
  await shopOnly(request);
  const page = await phone(browser, { session: SESSION.owner });
  const go = await held(page, "**/tuan/api/owner/reports");
  await page.goto("/tuan/my/owner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("站长");
  await page.waitForTimeout(700);
  await expect(page.locator(".panel:visible")).toHaveCount(0);
  go();
  await expect(page.locator(".panel:visible").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "站长待办" })).toBeVisible();

  // come back to, it's whole at once, whatever is still being read again
  await page.unroute("**/tuan/api/owner/reports");
  const again = await held(page, "**/tuan/api/owner/*");
  await follow(page, "/tuan/my");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("站长");
  await follow(page, "/tuan/my/owner");
  await expect(page.getByRole("heading", { name: "站长待办" })).toBeVisible();
  again();
});

test("what lights up a change keeps still as the page opens: a pack's line, 今天's numbers", async ({ browser, request }) => {
  const box = { price: 1200, unit: "box" as const };
  const { id, slug } = await start(request, { items: [{ ...box, name: "饺子", variant: "白菜", pack: "20 个" }, { ...box, name: "饺子", variant: "香菇", pack: "30 个" }] });
  const { items } = await offerOf(request, id);
  const page = await phone(browser);
  const lit = () => page.locator(".pack-line").evaluate((line) => line.getAnimations().length);
  await page.goto(`/tuan/t/${id}/${items[0].id}`);
  await expect(page.locator(".pack-line")).toContainText("20 个");
  expect(await lit()).toBe(0);
  await page.getByRole("radio", { name: "香菇" }).click();
  await expect(page.locator(".pack-line")).toContainText("30 个");
  await expect(page.locator(".pack-line")).toHaveAttribute("data-new");

  await order(request, id, { name: "周小满", phone: "604 555 0193" }, [["饺子", 1000]]);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my?shop=${slug}`);
  const count = shop.locator('.wb-tile[data-view="confirm"] .wb-tile-n');
  await expect(count).toHaveText("1");
  await expect(count).not.toHaveAttribute("data-new");
});

test("a shop opened from 商家: its large tiles have the picture just seen on its card, till the larger one is here", async ({ browser, request }) => {
  // (two goods with pictures on its first shelf, and another shelf: that's when they're large)
  const { slug } = await shopOf(request, "kitchen", ["卤牛肉", "酱牛肉", "凉拌海带"], { 0: { section: "招牌" }, 1: { section: "招牌" }, 2: { section: "凉菜" } });
  const page = await phone(browser);
  await page.goto("/tuan/shops");
  const card = page.locator(".store-cell", { has: page.locator(`a.store[href="/tuan/s/${slug}"]`) });
  await expect(card.locator("img").first()).toHaveJSProperty("complete", true);
  const go = await held(page, "**/tuan/img/*/m");
  await card.locator("a.store").click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  const tile = page.locator(".good-large .good-pic").first();
  await expect(tile.locator(".picture-small")).toBeVisible();
  expect(await tile.locator(".picture-small").evaluate((img: HTMLImageElement) => [img.complete, img.naturalWidth > 0, getComputedStyle(img).opacity])).toEqual([true, true, "1"]);
  go();
  await expect(tile.locator("img:not(.picture-small)")).toHaveAttribute("data-in");
  // (the larger one stands over it: later in the page, and placed like it)
  expect(await tile.evaluate((box) => [...box.querySelectorAll("img")].map((img) => [img.className, getComputedStyle(img).position]))).toEqual([["picture-small", "absolute"], ["", "relative"]]);
});

test("a sheet whose answer takes a moment comes up once: what's in it is filled in where it stands, and so is its next step", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await order(request, id, { name: "周小满", phone: "604 555 0193" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(page.locator(".wb-group").first()).toBeVisible();
  const go = await held(page, `**/tuan/api/my/shops/${slug}/write`);
  await page.getByRole("button", { name: "记一单" }).click();
  const sheet = page.getByRole("dialog", { name: "记一单" });
  await expect(sheet.locator(".skeleton")).toBeVisible();
  await still(page);
  // (every frame from now: is it there, is what's behind it as dark, how far up does it reach)
  await page.evaluate(() => {
    const frames: { dark: number; top: number }[] = [];
    Reflect.set(window, "frames", frames);
    const look = () => {
      const scrim = document.querySelector(".scrim:not(.scrim-leaving)");
      frames.push({ dark: scrim ? Number(getComputedStyle(scrim).opacity) : 0, top: scrim ? Math.round(scrim.querySelector(".sheet")!.getBoundingClientRect().top) : innerHeight });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  go();
  await expect(sheet.getByText("有接龙？整段贴进来")).toBeVisible();
  await still(page);
  // 有接龙: another sheet, in the same place
  await sheet.getByText("有接龙？整段贴进来").click();
  await expect(page.getByRole("dialog").locator("textarea")).toBeVisible();
  await still(page);
  const frames = (await page.evaluate(() => Reflect.get(window, "frames") as unknown)) as { dark: number; top: number }[];
  expect(frames.length).toBeGreaterThan(1);
  expect(frames.filter(({ dark }) => dark < 1)).toEqual([]);
  const foot = page.viewportSize()!.height * 0.75;
  expect(frames.filter(({ top }) => top > foot)).toEqual([]);

  // shut by its own button, it sinks away as ever, and back is the page under it
  await page.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
  await expect(page.locator(".scrim")).toHaveCount(0);
  await expect(page).toHaveURL(/\/tuan\/my\/orders/);
  await expect(page.locator(".wb-group").first()).toBeVisible();
});

test("a sheet that came before what's in it rises to its new height: its top isn't somewhere else from one frame to the next", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 390, height: 844 } });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  const go = await held(page, `**/tuan/api/my/shops/${slug}/away`);
  await page.getByRole("button", { name: /^休息几天/ }).click();
  const sheet = page.getByRole("dialog", { name: "休息几天" });
  await expect(sheet.locator(".skeleton")).toBeVisible();
  await still(page);
  await page.evaluate(() => {
    const rises: string[] = [];
    Reflect.set(window, "rises", rises);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, how) {
      if (this.matches(".sheet")) rises.push(String((frames as Keyframe[])[0].transform));
      return animate.call(this, frames, how);
    };
  });
  const before = (await sheet.boundingBox())!.height;
  go();
  await expect(sheet.locator(".skeleton")).toHaveCount(0);
  await still(page);
  const by = Math.round((await sheet.boundingBox())!.height - before);
  expect(by).toBeGreaterThan(24);
  const rises = (await page.evaluate(() => Reflect.get(window, "rises"))) as string[];
  expect(rises.map((one) => Math.round(Number(/^translateY\((-?[\d.]+)px\)$/.exec(one)?.[1])))).toEqual([by]);
});

test("a search isn't emptied at each letter: what's called so stays till the answer is in (a shop's own, home's, 商家's)", async ({ browser, request }) => {
  const mark = word().slice(0, 5);
  const names = ["红烧牛肉", "酱牛肉", "清炖牛腩", "葱爆羊肉", "凉拌海带", "土豆丝", "蒜蓉空心菜", "手撕包菜", "番茄炒蛋", "麻婆豆腐", "酸辣汤", "米饭", "花卷"].map((name) => `${name} ${mark}`);
  const { slug } = await shopOf(request, "kitchen", names);
  const page = await phone(browser);
  for (const { path, field, answer, tile } of [
    { path: `/tuan/s/${slug}`, field: 'input[name="find"]', answer: `**/tuan/api/shops/${slug}/goods?q=*`, tile: '[data-part="goods"] .good' },
    { path: "/tuan/", field: ".finder input", answer: "**/tuan/api/search?*", tile: ".goods .good" },
    { path: "/tuan/shops", field: ".finder input", answer: "**/tuan/api/search?*", tile: `a.store[href="/tuan/s/${slug}"]` },
  ]) {
    await page.goto(path);
    const box = page.locator(field);
    await box.click();
    // (found once, and then a letter more, with the answer to that one held back)
    const first = page.waitForResponse(answer);
    await page.keyboard.insertText(mark.slice(0, 4));
    await first;
    await expect(page.locator(tile).first()).toBeVisible();
    await page.waitForTimeout(200);
    const go = await held(page, answer);
    await page.evaluate((tile) => {
      const counts: number[] = [];
      Reflect.set(window, "counts", counts);
      const look = () => {
        counts.push(document.querySelectorAll(tile).length);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, tile);
    await page.keyboard.insertText(mark.slice(4));
    await page.waitForTimeout(700);
    go();
    await page.waitForTimeout(500);
    const counts = (await page.evaluate(() => Reflect.get(window, "counts") as unknown)) as number[];
    expect(counts.length, path).toBeGreaterThan(1);
    expect(Math.min(...counts), path).toBeGreaterThan(0);
    await page.unroute(answer);
  }
});

test("the font of its words comes with the page, and once: asked for before the styles that name it are here", async ({ browser, request }) => {
  const { id } = await start(request);
  for (const [path, session] of [[`/tuan/t/${id}`, undefined], [`/tuan/my/t/${id}`, SESSION.leader]] as const) {
    const page = await phone(browser, { session });
    const asked: string[] = [];
    page.on("request", (one) => void (/figtree/.test(one.url()) && asked.push(one.url())));
    const go = await held(page, "**/tuan/assets/*.css");
    await page.goto(path, { waitUntil: "commit" });
    await expect.poll(() => asked.length).toBe(1);
    go();
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(async () => (await document.fonts.ready, document.fonts.check("700 16px Figtree")))).toBe(true);
    expect(asked).toHaveLength(1);
  }
});
