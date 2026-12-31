import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { order, phone, putAway, shopOf, shopOnly, start, still, storeOf } from "./help.ts";

test.afterEach(putAway);

// What's on the screen stays put while pages come and go (T207, 2026-12-31): filmed frame by frame on a slow phone, a page
// jumped to its end before it slid away (Chrome), the goods weren't where they were left when checkout went (iPhone), a
// back office page went blank for a frame as its answer came, and what stands for a page hardly showed.

const settled = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-flip");

/** From now on, what each frame shows as it's painted: how far down the page is, and what's on it. (An observer of sizes hears of one after every script of the frame has had its say.) */
async function watch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: [y: number, what: string][] = [];
    Reflect.set(window, "seen", seen);
    const probe = document.body.appendChild(document.createElement("i"));
    Object.assign(probe.style, { position: "fixed", left: "-9px", top: "0", width: "1px", height: "1px" });
    new ResizeObserver(() => seen.push([Math.round(scrollY), document.querySelector(".checkout-ticket") ? "checkout" : (document.querySelector("h1")?.textContent ?? "")])).observe(probe);
    let frames = 0;
    const tick = () => {
      probe.style.width = `${1 + (frames++ % 2)}px`;
      if (frames < 120) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await expect.poll(() => page.evaluate(() => (Reflect.get(window, "seen") as unknown[]).length)).toBeGreaterThan(1);
}
const seen = (page: Page, what: string) => page.evaluate((what) => [...new Set((Reflect.get(window, "seen") as [number, string][]).filter(([, one]) => one === what).map(([y]) => y))], what);

/** The scripts and styles asked for from now on wait for `let go`. */
async function hold(page: Page): Promise<() => Promise<void>> {
  let go!: () => void;
  const gate = new Promise<void>((done) => (go = done));
  const files = /\/tuan\/assets\/[^/]+\.(js|css)/;
  await page.route(files, async (route) => {
    await gate;
    await route.continue().catch(() => undefined);
  });
  return async () => go();
}

test("going back to a page left far down, the one being left stays as it was till it goes", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  await storeOf(request, slug, 12);
  const page = await phone(browser, { viewport: { width: 390, height: 520 } });
  await page.goto(`/tuan/s/${slug}`);
  const tile = page.locator("a.good").filter({ hasText: "小料 9" }).last();
  await still(page);
  await tile.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const left = await page.evaluate(() => scrollY);
  expect(left).toBeGreaterThan(300);
  await tile.click();
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("小料 9");
  await settled(page);
  // (it's longer than the screen, so it could be moved)
  expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight > 60])).toEqual([0, true]);

  await watch(page);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await settled(page);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(left - 3);
  // (Chrome had moved it to its end by then, for as long as the shop's pictures were waited for)
  expect(await seen(page, "小料 9")).toEqual([0]);
});

test("back from checkout, by the phone's own button and by the page's, the goods are where they were", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser, { viewport: { width: 390, height: 520 } });
  await page.goto(url);
  await page.locator(".items button.add").first().click();
  await still(page);
  await page.evaluate(() => scrollTo(0, 260));
  expect(await page.evaluate(() => scrollY)).toBe(260);
  for (const back of ["phone", "page"]) {
    await page.locator(".dock .btn-primary").click();
    await expect(page.locator(".checkout-ticket")).toBeVisible();
    await settled(page);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.evaluate(() => scrollTo(0, 90));
    if (back === "phone") {
      await watch(page);
      await page.evaluate(() => history.back());
    } else await page.locator(".bar-back").evaluate((el: HTMLElement) => el.click());
    await expect(page.locator(".items").first()).toBeVisible();
    await settled(page);
    expect(await page.evaluate(() => scrollY)).toBe(260);
    if (back === "phone") expect(await seen(page, "checkout")).toEqual([90]);
  }
});

test("a place along the bottom keeps the bar, and its own ground, while its script comes; a good's picture stays where it grew to", async ({ browser, request }) => {
  const { slug } = await shopOf(request, "kitchen", ["招牌水饺", "梅菜扣肉"]);
  const page = await phone(browser);
  // (asked to save data, the pages not opened yet aren't fetched beforehand)
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } }));
  const waiting = page.locator(".page[data-waiting]");
  for (const [place, called, grey] of [["shops", "商家", false], ["me", "我的", true]] as const) {
    await page.goto("/tuan/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const letGo = await hold(page);
    await page.locator(`.tabbar a[href="/tuan/${place}"]`).click();
    await expect(waiting.locator('.tabbar .tabbar-tab[aria-current="page"]')).toHaveText(called);
    // (home and 商家 are white, 我的 grey: what stands for a card is white there, grey on white, or it can't be seen)
    const [ground, card] = await waiting.evaluate((el) => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(el.querySelector(".ghost-card")!).backgroundColor]);
    expect(card).not.toBe(ground);
    expect(card === "rgb(255, 255, 255)").toBe(grey);
    await letGo();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(called);
    await page.unroute(/\/tuan\/assets\/[^/]+\.(js|css)/);
  }
  await page.goto(`/tuan/s/${slug}`);
  const tile = page.locator("a.good").first();
  await expect(tile.locator("img").first()).toBeVisible();
  const letGo = await hold(page);
  await tile.click();
  await expect(waiting.locator(".ghost-cover img")).toBeVisible();
  await letGo();
  await expect(page.locator(".page-good h1")).toBeVisible();
});

test("the back office: a place waits in its own frame, and a picture shown before doesn't fade in again", async ({ browser, request }) => {
  const { slug, name } = await shopOf(request, "kitchen", ["招牌水饺", "梅菜扣肉"]);
  const page = await phone(browser, { session: SESSION.leader });
  // (its other places are fetched two and a half seconds after the first is drawn: not in this test)
  await page.addInitScript(() => {
    const later = window.setTimeout;
    window.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => (ms === 2500 ? 0 : later(run, ms, ...rest))) as typeof window.setTimeout;
  });
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".wb-name")).toHaveText(name);
  const picture = page.locator(".wb-lists img").first();
  await expect(picture).toHaveAttribute("data-in", "");
  const letGo = await hold(page);
  await page.locator('.tabbar a[href="/tuan/my/goods"]').click();
  await expect(page.locator('.tabbar-tab[aria-current="page"]')).toHaveText("商品");
  await expect(page.getByText("正在打开商品")).toBeVisible();
  await expect(page.locator(".wb-name")).toHaveText(name);
  await letGo();
  await expect(page.getByText("正在打开商品")).toBeHidden();
  await expect(page.locator(".wb-lists img, .wb-list-pic img").first()).toHaveAttribute("data-in", "instant");

  // the chosen view's dark pill is there with its light words, from the first frame
  await page.addInitScript(() => {
    const look = () => {
      const [ink, chosen] = [document.querySelector(".wb-views-ink"), document.querySelector('.wb-view[aria-pressed="true"]')];
      if (!ink || !chosen) return void requestAnimationFrame(look);
      Reflect.set(window, "pill", [ink, chosen].map((el) => Math.round(el.getBoundingClientRect().width)));
    };
    requestAnimationFrame(look);
  });
  await page.goto("/tuan/my/orders");
  await expect(page.locator(".wb-views")).toBeVisible();
  const [ink, chosen] = await page.evaluate(() => Reflect.get(window, "pill") as number[]);
  expect(Math.abs(ink - chosen)).toBeLessThanOrEqual(1);
});

test("the report: its title doesn't move as the answer comes, and the sum counts up from nothing, never from below it", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await order(request, id, { name: "王小明", phone: "604-555-0190" }, [["五常大米", 2000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.addInitScript(() => {
    // (the frames' own clock can stand behind: ten seconds, here)
    const next = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) => next((at) => run(at - 10_000));
    const sums = new Set<string>();
    Reflect.set(window, "sums", sums);
    new MutationObserver(() => {
      const sum = document.querySelector(".rep-total")?.textContent?.trim();
      if (sum) sums.add(sum);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  let answer!: () => void;
  const gate = new Promise<void>((done) => (answer = done));
  await page.route("**/tuan/api/my/shops/*/report?*", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto(`/tuan/my/s/${slug}/report`);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("销售报表");
  await expect(page.locator(".shop-name")).toHaveAttribute("data-coming");
  const top = () => title.evaluate((el) => el.getBoundingClientRect().top);
  const before = await top();
  answer();
  await expect(page.locator(".shop-name")).toHaveText("大米团（测试）");
  expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(2);
  await page.waitForTimeout(1200);
  const sums = await page.evaluate(() => [...(Reflect.get(window, "sums") as Set<string>)]);
  expect(sums.length).toBeGreaterThan(2);
  expect(sums.filter((sum) => /[-−]/.test(sum))).toEqual([]);
});
