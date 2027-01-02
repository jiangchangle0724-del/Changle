import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import type { ShopPage } from "../../src/api";
import { ELSEWHERE, ORDER_URL, phone, putAway, shopOnly, start, still, storeOf, turned, typeWho } from "./help.ts";

test.afterEach(putAway);

const home = "/tuan/";
// (the shops are on 商家, T129)
const shops = "/tuan/shops";
const visit = async (page: Page, path = shops) => {
  await page.goto(path);
  await page.evaluate(() => Reflect.set(window, "firstDocument", true));
};
const sameDocument = (page: Page) => page.evaluate(() => Reflect.has(window, "firstDocument"));
const settled = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-flip");
const tab = (page: Page, where: string) => page.locator(`.tabbar a[href="/tuan/${where}"]`);

for (const locale of ["zh-CN", "en-CA"]) {
  test(`商家, shop, good and back twice in the same document, one view each (${locale})`, async ({ browser, request, browserName }) => {
    const { slug, name } = await shopOnly(request);
    const store = await storeOf(request, slug);
    const page = await phone(browser, { locale });
    const views: string[] = [];
    await page.addInitScript(webkit => {
      Object.defineProperty(navigator, "webdriver", { get: () => false });
      // Playwright WebKit drops a beacon's body when routing it. Forward the same
      // batch as text so both engines can inspect the actual events.
      if (webkit) navigator.sendBeacon = (url, data) => {
        if (!(data instanceof Blob)) return false;
        void data.text().then(body => fetch(url, { method: "POST", body }));
        return true;
      };
    }, browserName === "webkit");
    await page.route("**/tuan/api/e", route => {
      for (const event of route.request().postDataJSON().events) if (event.kind === "view") views.push(event.page);
      return route.fulfill({ status: 204 });
    });
    await visit(page);
    const shop = `/tuan/s/${slug}`;
    const link = page.locator(`a.store[href="${shop}"]`).last();
    await page.evaluate(() => document.fonts.ready);
    await still(page);
    await link.evaluate(el => el.scrollIntoView({ block: "center" }));
    const y = await page.evaluate(() => scrollY);
    expect(y).toBeGreaterThan(2);
    await link.click();
    await expect(page).toHaveURL(shop);
    expect(await sameDocument(page)).toBe(true);
    await turned(page, "push");
    await expect(page.locator("h1")).toHaveText(name);
    await expect(page).toHaveTitle(new RegExp(name));
    await settled(page);
    const tile = page.locator(`a.good[href^="/tuan/t/${store}/"]`).first();
    const good = (await tile.getAttribute("href"))!;
    await tile.click();
    await expect(page).toHaveURL(good);
    await expect(page.locator(".page-good h1")).toBeVisible();
    await settled(page);
    await page.goBack();
    await expect(page).toHaveURL(shop);
    await turned(page, "pop");
    await expect(page.locator("h1")).toHaveText(name);
    await settled(page);
    await page.goBack();
    await expect(page).toHaveURL(shops);
    await expect(page.locator("h1")).toHaveText(locale === "zh-CN" ? "商家" : "Shops");
    await settled(page);
    expect(await sameDocument(page)).toBe(true);
    expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThanOrEqual(2);
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
    await expect.poll(() => views).toEqual(["shops", "shop", "good", "shop", "shops"]);
    await tab(page, "shops").click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await tab(page, "cart").click();
    await turned(page, "tab");
    await expect(page.locator("h1")).toHaveText(locale === "zh-CN" ? "购物车" : "Cart");
    expect(await sameDocument(page)).toBe(true);
  });

  test(`a completed pointer-down read feeds the first shop render just once (${locale})`, async ({ browser, request }) => {
    const { slug, name } = await shopOnly(request);
    const page = await phone(browser, { locale });
    await visit(page);
    const path = `/tuan/s/${slug}`;
    const link = page.locator(`a.store[href="${path}"]`).last();
    let reads = 0;
    page.on("request", r => { if (r.url().endsWith("/api/shops/" + slug)) reads++; });
    const ready = page.waitForResponse(r => r.url().endsWith("/api/shops/" + slug), { timeout: 5000 });
    await link.dispatchEvent("pointerdown", { button: 0 });
    await (await ready).finished();
    await expect(page).toHaveURL(shops);
    await link.evaluate((el: HTMLAnchorElement) => { el.click(); el.click(); });
    await expect(page.locator("h1")).toHaveText(name);
    await settled(page);
    expect(reads).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(shops);
    expect(await sameDocument(page)).toBe(true);
  });
}

test("a push waits for its page: no placeholder frame, even with a slow answer", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser);
  // (slow, and still well inside the 500 ms the page underneath waits for it, a loaded CI machine included)
  await page.route("**/tuan/api/shops/**", async route => {
    await new Promise(done => setTimeout(done, 250));
    return route.continue();
  });
  await visit(page);
  const link = page.locator(`a.store[href="/tuan/s/${slug}"]`).last();
  await link.evaluate(el => el.scrollIntoView({ block: "center" }));
  await page.evaluate(() => {
    const frames: boolean[] = [];
    Reflect.set(window, "ghostFrames", frames);
    const tick = () => {
      frames.push(!!document.querySelector(".ghosts"));
      if (frames.length < 90) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await link.click();
  // (the page underneath stays, its tapped card pressed, until the shop's answer is in)
  await expect(link).toHaveAttribute("aria-busy", "true");
  await expect(page.locator("h1")).toHaveText(name);
  await page.waitForTimeout(800);
  expect((await page.evaluate(() => Reflect.get(window, "ghostFrames") as boolean[])).filter(Boolean)).toHaveLength(0);
  expect(await sameDocument(page)).toBe(true);
});

test("reduced motion fades without any sliding or scaling", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { reducedMotion: "reduce" });
  await visit(page);
  // (watched for from before the tap: the whole fade is over in a few frames)
  const fading = page.waitForFunction(() => {
    // (only the outgoing snapshot fades: the page arriving is whole underneath it, so no white shows through)
    if (document.documentElement.dataset.flip !== "fade") return;
    const all = document.getAnimations();
    // The outgoing snapshot must not eat taps on the incoming controls.
    const back = document.querySelector(".bar-way");
    if (!back) return;
    const box = back.getBoundingClientRect();
    if (!back.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) return;
    // (a rise of no height, as a list just come has with reduced motion, only fades)
    return all.filter(a => a.effect instanceof KeyframeEffect && a.effect.getKeyframes()
      .some(frame => frame.transform && !/^(none|translate[XY]\(0(px)?\))$/.test(String(frame.transform)))).map(a => a instanceof CSSAnimation ? a.animationName : a.id);
  }, null, { timeout: 15_000 });
  await page.locator(`a.store[href="/tuan/s/${slug}"]`).last().click();
  expect(await (await fading).jsonValue()).toEqual([]);
});

for (const outside of ["my", "sell"]) {
  test(`leaving for ${outside} loads its own document`, async ({ browser }) => {
    const page = await phone(browser);
    await visit(page);
    const path = "/tuan/" + outside;
    await page.locator(`a[href="${path}"]`).first().click();
    await expect(page).toHaveURL(path);
    expect(await sameDocument(page)).toBe(false);
  });
}

async function place(page: Page) {
  await page.locator(".items button.add").first().click();
  await page.locator(".dock .btn-primary").click();
  await page.locator(".choice").first().click();
  await typeWho(page, "Test Buyer", "6045550181");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  return (await page.locator(".ticket .code").innerText()).trim();
}

test("placing an order pushes ?new=1 once, Back returns to the goods and stops order reads", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser);
  await visit(page, url);
  const addresses: string[] = [];
  page.on("framenavigated", frame => { if (frame === page.mainFrame()) addresses.push(frame.url()); });
  const code = await place(page);
  expect(addresses.filter(a => a.endsWith("/o/" + code + "?new=1"))).toHaveLength(1);
  expect(await sameDocument(page)).toBe(true);
  await settled(page);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(page.locator(".items").first()).toBeVisible();
  await settled(page);
  let reads = 0;
  page.on("request", r => { if (r.url().endsWith("/api/orders/" + code)) reads++; });
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
  });
  await page.waitForTimeout(3000);
  expect(reads).toBe(0);
});

test("the shop link pops to the kept shelves and scroll while the refresh is held", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  await storeOf(request, slug);
  const page = await phone(browser);
  const shop = `/tuan/s/${slug}`;
  const endpoint = `/tuan/api/shops/${slug}`;
  const data = await (await request.get(endpoint)).json() as ShopPage;
  data.store!.goods.forEach((good, n) => { good.section = "Sample shelf number " + n; });
  let resume!: () => void;
  const gate = new Promise<void>(resolve => { resume = resolve; });
  let reads = 0;
  await page.route("**" + endpoint, async route => {
    if (++reads > 1) await gate;
    await route.fulfill({ json: data });
  });
  await visit(page);
  await page.locator(`a.store[href="${shop}"]`).last().click();
  const strip = page.locator(".tabs-line");
  await expect(strip).toBeVisible();
  await settled(page);
  const tile = page.locator("a.good").first();
  const good = (await tile.getAttribute("href"))!;
  await tile.evaluate(el => el.scrollIntoView({ block: "center" }));
  await still(page);
  const left = await strip.evaluate(row => row.scrollLeft = row.scrollWidth - row.clientWidth);
  expect(left).toBeGreaterThan(0);
  await tile.click();
  await expect(page).toHaveURL(good);
  await expect(page.locator(".page-good .detail-by")).toBeVisible();
  await settled(page);
  try {
    await page.locator(".page-good .detail-by").click();
    await expect(page).toHaveURL(shop);
    await expect(strip).toBeVisible();
    await settled(page);
    expect(await strip.evaluate(row => row.scrollLeft)).toBe(left);
    expect(reads).toBe(2);
  } finally {
    resume();
  }
  await page.goForward();
  await expect(page).toHaveURL(good);
  await turned(page, "pop");
  await expect(page.locator(".page-good h1")).toBeVisible();
  expect(await sameDocument(page)).toBe(true);
});

test("without view transitions a cold shop has a placeholder and Back restores 商家", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser);
  await page.addInitScript(() => Object.defineProperty(document, "startViewTransition", { value: undefined }));
  let resume!: () => void;
  const gate = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/shops/" + slug, async route => {
    await gate;
    await route.continue();
  });
  await visit(page);
  const link = page.locator(`a.store[href="/tuan/s/${slug}"]`).last();
  try {
    await link.click();
    await expect(page.locator(".ghosts")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(shops);
    await expect(link).toBeVisible();
    expect(await sameDocument(page)).toBe(true);
  } finally {
    resume();
  }
});

test("changing an order starts with its quantities and a slow refresh leaves edits alone", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser);
  await visit(page, url);
  const code = await place(page);
  await settled(page);
  const endpoint = "**/api/orders/" + code;
  let resume!: () => void;
  const gate = new Promise<void>(resolve => { resume = resolve; });
  await page.route(endpoint, async route => {
    await gate;
    await route.continue();
  });
  const response = page.waitForResponse(endpoint);
  const qty = page.locator(".items .pic-n").first();
  try {
    await page.locator(`a[href$="?change=${code}"]`).click();
    await expect(page).toHaveURL(url + "?change=" + code);
    await expect(qty).toHaveText("1");
    // (there since the page opened, it's folded: a tap opens it, T240)
    await page.locator(".items .pic-open").first().click();
    await page.locator(".items .pic-more").first().click();
    await expect(qty).toHaveText("2");
  } finally {
    resume();
    await (await response).finished();
  }
  await settled(page);
  await still(page);
  await expect(qty).toHaveText("2");
});

// (T136: a merchant's page read everything again a moment after the press on its link had)
test("商家后台: a page opened by a tap reads each thing once; asked to look again, it does", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  const reads: string[] = [];
  page.on("request", r => {
    const { pathname, search } = new URL(r.url());
    if (r.method() === "GET" && pathname.startsWith("/tuan/api/my")) reads.push(pathname.replace("/tuan/api", "") + search);
  });
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(`.wb-lists a[href="/tuan/my/t/${id}"]`)).toBeVisible();
  // the finger stays down until what it asked for is in, as it does on a quick line
  const open = async (link: string, last: string, heading: string) => {
    reads.length = 0;
    const read = page.waitForResponse(r => r.url().endsWith("/tuan/api" + last));
    await page.locator(link).first().dispatchEvent("pointerdown", { button: 0 });
    await (await read).finished();
    await page.locator(link).first().evaluate((el: HTMLAnchorElement) => el.click());
    await expect(page.locator("h1").first()).toHaveText(heading);
    await settled(page);
    await still(page);
  };
  const orders = `/my/offers/${id}`;
  await open(`.wb-lists a[href="/tuan/my/t/${id}"]`, orders, "本周大米团 · 周五到货");
  expect(reads).toEqual([orders]);
  await page.getByRole("button", { name: "刷新" }).click();
  await expect.poll(() => reads).toEqual([orders, orders]);
  await page.goBack();
  await expect(page.locator(`.wb-lists a[href="/tuan/my/t/${id}"]`)).toBeVisible();
  await settled(page);
  const desk = `/my/shops/${slug}/orders`;
  await open('.tabbar a[href^="/tuan/my/orders"]', desk, "订单");
  expect(reads).toEqual(["/my", desk]);
});

test.describe("T66 #14 merchant startup", () => {
  test("cold and refreshed merchant shells preload hashed dependencies, never on buyer pages", async ({ browser, request }) => {
    const { url, id } = await start(request);
    const page = await phone(browser, { session: SESSION.leader });
    const scripts = new Set<string>();
    page.on("request", req => {
      const path = new URL(req.url()).pathname;
      if (path.endsWith(".js")) scripts.add(path);
    });
    await page.goto(url);
    await expect(page.locator(".item").first()).toBeVisible();
    // (a buyer's other pages come in while the phone has nothing else to do, T93)
    await page.waitForLoadState("networkidle");
    const buyer = new Set(scripts);
    const links = () => page.locator('head link[rel="modulepreload"], head script[type="module"][src]')
      .evaluateAll(nodes => nodes.map(node => node.getAttribute("href") ?? node.getAttribute("src")!));
    expect(await links()).not.toContainEqual(expect.stringMatching(/\/my-/));
    scripts.clear();
    await page.goto("/tuan/my");
    await expect(page.locator(".wb-title h1")).toHaveText("今天");
    await expect(page.locator(".wb-name")).toBeVisible();
    const cold = await links();
    expect(cold).toContainEqual(expect.stringMatching(/^\/tuan\/assets\/my-[A-Z0-9]+\.js$/));
    // (what the app asks for once all of the page is here, translated.ts, isn't part of its start)
    const app = [...scripts].find(path => path.includes("/app-"))!;
    const [, late] = /addEventListener\("load",[^"]*import\("([^"]+)"\)/.exec(await (await request.get(app)).text())!;
    for (const path of scripts) {
      if (!path.includes("/assets/") || path === app || path === late) continue;
      expect(cold).toContain(path);
    }
    expect([...buyer].some(path => path.includes("/my-"))).toBe(false);
    // (never read from the phone's disk again; a browser may keep it whole to go back to, T124)
    const again = (await page.reload())!.headers();
    expect([again["cache-control"], again.vary]).toEqual(["private, no-cache", "*"]);
    expect(await links()).toEqual(cold);
    // (another page of theirs brings its own script instead of 今天's, T107)
    scripts.clear();
    await page.goto("/tuan/my/t/" + id);
    await expect(page.locator(".loading")).toBeHidden();
    const orders = await links();
    expect(orders).not.toContainEqual(expect.stringMatching(/\/my-/));
    expect(orders.length).toBeGreaterThan(5);
  });

  test("the service worker never keeps merchant HTML with the buyer shell", async ({ browser }) => {
    const page = await phone(browser, { serviceWorkers: "allow", session: SESSION.owner });
    await page.goto(home);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.goto("/tuan/my");
    await expect(page.locator(".wb-title h1")).toBeVisible();
    expect(await page.evaluate(async () => ({
      controlled: !!navigator.serviceWorker.controller,
      buyer: !!await caches.match("/tuan/"),
      merchant: !!await caches.match("/tuan/my"),
    }))).toEqual({ controlled: true, buyer: true, merchant: false });
  });

  test("an old cache and another account cannot flash the last shop while refreshing", async ({ browser, request }) => {
    const { slug, name } = await shopOnly(request);
    const page = await phone(browser);
    await page.goto(home);
    await page.evaluate(token => localStorage.setItem("changle.session", token), SESSION.leader);
    await page.goto("/tuan/my?shop=" + slug);
    await expect(page.getByText(name).first()).toBeVisible();
    await page.evaluate(token => {
      localStorage.setItem("changle.session", token);
      // A legacy tab can have an answer with a missing/damaged index.
      sessionStorage.removeItem("tuan.kept-keys");
    }, SESSION.visitor);
    let release!: () => void;
    const gate = new Promise<void>(done => { release = done; });
    await page.route("**/api/my", async route => { await gate; await route.continue(); });
    await page.addInitScript(label => {
      new MutationObserver(() => {
        if (document.body?.textContent?.includes(label)) Reflect.set(window, "leaked", true);
      }).observe(document, { childList: true, subtree: true });
    }, name);
    await page.reload();
    try {
      await expect(page.getByText("正在读订单")).toBeVisible();
      await expect(page.getByText(name)).toHaveCount(0);
    } finally { release(); }
    await expect(page.getByText("正在读订单")).toBeHidden();
    expect(await page.evaluate(() => Reflect.has(window, "leaked"))).toBe(false);
  });

  test("failed side chunk can be retried and order and item reads have steady labels", async ({ browser, request }) => {
    const { id } = await start(request);
    const page = await phone(browser, { session: SESSION.owner });
    await page.goto("/tuan/my/owner");
    await expect(page.locator(".panel-title").first()).toBeVisible();
    const scripts = /\/tuan\/assets\/[^/]+\.js/;
    await page.route(scripts, route => route.abort());
    await page.locator('a[href="/tuan/my/owner/weekly"]').first().click();
    await expect(page.getByRole("button", { name: "再试一次" })).toBeVisible();
    await page.unroute(scripts);
    await page.getByRole("button", { name: "再试一次" }).click();
    await expect(page.locator(".xhs-body")).toBeEditable();
    for (const [suffix, label] of [["", "正在读订单"], ["/edit", "正在打开商品"]]) {
      const endpoint = "**/api/my/offers/" + id + (suffix ? "/doc" : "");
      let release!: () => void;
      const gate = new Promise<void>(done => { release = done; });
      await page.route(endpoint, async route => { await gate; await route.continue(); });
      await page.goto("/tuan/my/t/" + id + suffix);
      try { await expect(page.getByText(label)).toBeVisible(); }
      finally { release(); }
      await expect(page.getByText(label)).toBeHidden();
      await expect(page.locator(suffix ? "input" : ".act").first()).toBeAttached();
    }
  });
});

test.describe("T66 #14 one-shot merchant links", () => {
  test("a quick order read must not restore ?new when the share sheet closes", async ({ browser, request }) => {
    const { id } = await start(request);
    const page = await phone(browser, { session: SESSION.leader });
    const path = "/tuan/my/t/" + id;
    await page.goto(path);
    await expect(page.locator(".act").first()).toBeVisible();
    // A cached answer can open the sheet before the page removes its query.
    await page.goto(path + "?new");
    await expect(page.getByRole("dialog")).toContainText("开团了！发到群里吧");
    await expect(page).toHaveURL(path);
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(path);
  });
});

test.describe("T66 #14 merchant home without the orders module", () => {
  test("a cold home clears the previous shop's packing ticks when switching shops", async ({ browser, request }) => {
    const first = await shopOnly(request);
    const second = await shopOnly(request);
    const page = await phone(browser, { session: SESSION.leader });
    await page.goto("/tuan/my?shop=" + first.slug);
    await expect(page.locator(".wb-name")).toHaveText(first.name);
    const pick = async (name: string) => {
      await page.locator(".wb-shop").click();
      await page.getByRole("dialog").getByRole("button", { name }).click();
      await expect(page.locator(".wb-name")).toHaveText(name);
    };
    await page.evaluate(shop => {
      localStorage.setItem("tuan.packed", JSON.stringify({
        shop, signIn: sessionStorage.getItem("tuan.sign-in"),
        offers: { pears: { expires: Date.now() + 60000, ticks: { PEAR23: 1 } } },
      }));
    }, first.slug);
    const saved = () => page.evaluate(() => localStorage.getItem("tuan.packed"));
    await pick(first.name);
    expect(await saved()).toContain("PEAR23");
    await pick(second.name);
    expect(await saved()).toBeNull();
  });
});

test.describe("T66 #14 merchant entry failure", () => {
  test("a blocked first merchant script shows the network error and retries the same address", async ({ browser, request }) => {
    const shop = await shopOnly(request);
    const page = await phone(browser, { session: SESSION.leader });
    // (by the address it's asked for a second time, too: src/client/again.ts)
    const script = /\/tuan\/assets\/my-[A-Z0-9]+\.js/;
    let blocked = 0;
    await page.route(script, route => {
      blocked++;
      return route.abort();
    });
    await page.goto("/tuan/my");
    await expect(page.locator(".empty h1")).toHaveText("连不上，看看网络再试一次");
    expect(blocked).toBeGreaterThan(0);
    await page.unroute(script);
    await page.getByRole("button", { name: "再试一次" }).click();
    await expect(page.locator(".wb-name")).toHaveText(shop.name);
    await expect(page).toHaveURL("/tuan/my");
  });
});

test("the door, shut: home and 商家 go to sign in and say where back to; a shop's link comes straight in, and home from there asks", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { shut: true });
  await page.route("**/signin?**", (route) => route.fulfill({ contentType: "text/html", body: ELSEWHERE }));
  await page.goto(home);
  await expect(page).toHaveURL(/\/signin\?next=%2Ftuan%2F$/);
  await page.goto(shops);
  await expect(page).toHaveURL(/\/signin\?next=%2Ftuan%2Fshops$/);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator("h1")).toHaveText(name);
  await page.locator("a.bar-brand").click();
  await expect(page).toHaveURL(/\/signin\?next=%2Ftuan%2F$/);
  // someone signed in on this phone comes straight in
  await page.evaluate(() => localStorage.setItem("changle.session", "a-session-made-up-for-this-test"));
  await page.goto(home);
  await expect(page.locator(".tabbar")).toBeVisible();
  await expect(page).toHaveURL(/\/tuan\/$/);
});
