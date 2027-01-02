// The tool as an app on a phone's home screen: what the page says of it (manifest.webmanifest, its
// icons), and the service worker (src/client/sw.js) that keeps an order opened on this phone, so it
// opens again with no network, said to be as it was. (How it's put there: install.spec.ts.)
import { chromium, expect, test, type Browser, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { order, phone, putAway, shopOf, start } from "./help.ts";

test("on the home screen: the page names its app, its colors and its icons, each there to fetch", async ({ page, request }) => {
  await page.goto("/tuan/");
  // (an iPhone's holds all of changle.ca, so signing in stays in it: src/client/ui/install.tsx)
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /\/tuan\/manifest-ios\.webmanifest$/);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/tuan/icons/apple-touch-icon.png");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "温村好物");
  const manifest = await (await request.get("/tuan/manifest.webmanifest")).json();
  expect(await (await request.get("/tuan/manifest-ios.webmanifest")).json()).toEqual({ ...manifest, scope: "/" });
  // (it writes that name under the icon: in English, the English one)
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /\/tuan\/manifest-ios-en\.webmanifest$/);
  expect(await (await request.get("/tuan/manifest-ios-en.webmanifest")).json()).toMatchObject({ id: "/tuan/", short_name: "Van Finds", scope: "/" });
  expect(manifest).toMatchObject({ id: "/tuan/", name: "温村好物 Van Finds", short_name: "温村好物", start_url: "/tuan/", scope: "/tuan/", display: "standalone", background_color: "#ffffff" });
  expect(manifest.icons.map((icon: { sizes: string; purpose: string }) => `${icon.sizes} ${icon.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const src of [...manifest.icons.map((icon: { src: string }) => icon.src), "/tuan/icons/apple-touch-icon.png"]) {
    const res = await request.get(src);
    expect(res.status(), src).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
  }
});

test("the back office is an app of its own on a phone: its name, its icon, and 今天 as it opens", async ({ page, request }) => {
  await page.goto("/tuan/my");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /\/tuan\/my-ios\.webmanifest$/);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/tuan/icons/my-touch-icon.png");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "温村好物商家");
  const manifest = await (await request.get("/tuan/my.webmanifest")).json();
  expect(manifest).toMatchObject({ id: "/tuan/my", short_name: "温村好物商家", start_url: "/tuan/my", scope: "/tuan/", display: "standalone", theme_color: "#ffffff" });
  expect(await (await request.get("/tuan/my-ios.webmanifest")).json()).toEqual({ ...manifest, scope: "/" });
  for (const src of [...manifest.icons.map((icon: { src: string }) => icon.src), "/tuan/icons/my-touch-icon.png"]) expect((await request.get(src)).headers()["content-type"], src).toContain("image/png");
});

test("an order opened on this phone opens again with no network, said to be as it was when last opened, and as it is once the network's back", async ({ browser, browserName, request }) => {
  // (Playwright's WebKit stops a page reloaded with the network off before a service worker can answer it)
  test.skip(browserName !== "chromium", "WebKit here can't reload a page with no network");
  const at = await start(request);
  const code = (await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]])).order.code;
  const buyer = await phone(browser, { serviceWorkers: "allow" });
  await buyer.goto("/tuan/");
  // the worker in place, and the page under it once opened again
  await buyer.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await buyer.reload();
  expect(await buyer.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await buyer.goto(`/tuan/o/${code}`);
  await buyer.fill('input[name="tail"]', "0101");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".stage-title")).toHaveText("等商家确认");
  await expect(buyer.locator(".live")).toHaveText("实时更新");

  await buyer.context().setOffline(true);
  await buyer.reload();
  await expect(buyer.locator(".ticket .code")).toHaveText(code);
  await expect(buyer.locator(".stage-title")).toHaveText("等商家确认");
  await expect(buyer.locator(".live")).toHaveText("没有网络：这是上次打开时的样子");

  await buyer.context().setOffline(false);
  await buyer.reload();
  await expect(buyer.locator(".live")).toHaveText("实时更新");
});

// (the small Chromium these tests run in on GitHub has no place for a number on an icon, and dies when a service worker asks
// for one: the whole of it, then, which was downloaded with it)
let whole: Browser | null = null;
test.afterEach(async () => {
  await whole?.close();
  whole = null;
  await putAway();
});
test("a shop's page kept yesterday, opened with no network: 今天 is today", async ({ browser, browserName, request }) => {
  test.skip(browserName !== "chromium", "WebKit here can't reload a page with no network");
  const { slug } = await shopOf(request, "kitchen", ["冬瓜排骨汤", "腊味糯米鸡"], { 0: { days: [1, 3] } }, { slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 8 } });
  const buyer = await phone(browser, { serviceWorkers: "allow" });
  await buyer.goto("/tuan/");
  await buyer.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await buyer.goto(`/tuan/s/${slug}`);
  const day = buyer.locator('[role="group"][aria-label="哪天要"] button');
  const was = await day.allInnerTexts();
  // (the second of the row, or in a day's last hour, when nothing of it is left, the first)
  const tomorrow = was.findIndex((one) => one.includes("明天"));
  expect(tomorrow).toBeGreaterThan(0);
  // a night goes by, and the phone has no network
  await buyer.addInitScript(() => {
    const Right = Date;
    const by = 86_400_000;
    window.Date = class extends Right {
      constructor(...at: [number]) {
        super(...(at.length ? at : ([Right.now() + by] as [number])));
      }
      static now = () => Right.now() + by;
    } as DateConstructor;
  });
  await buyer.context().setOffline(true);
  await buyer.reload();
  await expect(day.first()).toBeVisible();
  const is = await day.allInnerTexts();
  expect(is).toHaveLength(was.length);
  expect(is.flatMap((one, at) => (one.includes("今天") ? [at] : []))).toEqual([tomorrow]);
});

test("how many wait is on the app's icon: as 今天 counted them, and one more with each push that brings one while it's shut", async ({ browser: small, browserName, request }) => {
  if (browserName === "chromium" && !process.env.PW_CHROME) whole = await chromium.launch({ channel: "chromium" });
  const browser = whole ?? small;
  const at = await start(request);
  const seen = async (page: Page) => page.evaluate(async () => (await (await caches.open("tuan-waiting")).match("/tuan/waiting"))?.text() ?? "");
  const shop = await phone(browser, { session: SESSION.leader, serviceWorkers: "allow" });
  await shop.addInitScript(() => {
    const said: number[] = ((window as unknown as { said: number[] }).said = []);
    Object.defineProperty(navigator, "standalone", { value: true });
    Object.defineProperty(navigator, "setAppBadge", { value: async (n: number) => void said.push(n) });
    Object.defineProperty(navigator, "clearAppBadge", { value: async () => void said.push(0) });
  });
  // (the test account runs every test's shops: however many wait at them, and one more)
  const icon = (page: Page) => page.evaluate(() => (window as unknown as { said: number[] }).said.at(-1) ?? -1);
  await shop.goto(`/tuan/my?shop=${at.slug}`);
  await expect.poll(() => icon(shop)).toBeGreaterThanOrEqual(0);
  const before = await icon(shop);
  await expect.poll(() => seen(shop)).toBe(String(before));
  await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  await shop.reload();
  await expect.poll(() => icon(shop)).toBe(before + 1);
  await expect.poll(() => seen(shop)).toBe(String(before + 1));
  // (only Chromium lets a test push)
  if (browserName !== "chromium") return;
  await shop.context().grantPermissions(["notifications"]);
  await shop.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const cdp = await shop.context().newCDPSession(shop);
  const registration = new Promise<string>((found) => cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => registrations[0] && found(registrations[0].registrationId)));
  await cdp.send("ServiceWorker.enable");
  const push = async (data: Record<string, unknown>) => cdp.send("ServiceWorker.deliverPushMessage", { origin: new URL(shop.url()).origin, registrationId: await registration, data: JSON.stringify(data) });
  await push({ t: "新订单", b: "#2", u: "/tuan/my", g: "order-AAAAAA", w: 1 });
  await expect.poll(() => seen(shop)).toBe(String(before + 2));
  // (a customer's message, or one that asks nothing, isn't one more)
  await push({ t: "预约取消了", b: "", u: "/tuan/my", g: "booking-AAAAAA" });
  await push({ t: "新的定制，等你报价", b: "", u: "/tuan/my", g: "custom-AAAAAA", w: 1 });
  await expect.poll(() => seen(shop)).toBe(String(before + 3));
});

test.describe("T35 cache ownership", () => {
  test.use({ serviceWorkers: "allow" });

  test("activation removes only old tuan caches", async ({ page }) => {
    await page.goto("/tuan/api/home");
    await page.evaluate(async () => {
      for (const name of ["other-app-shell", "tuan-old", "tuan-orders"]) await caches.open(name);
    });
    await page.goto("/tuan/");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const names = await page.evaluate(() => caches.keys());
    expect(names).toContain("other-app-shell");
    expect(names).not.toContain("tuan-old");
    expect(names).toContain("tuan-orders");
    expect(names.some(name => name.startsWith("tuan-") && name !== "tuan-orders")).toBe(true);
  });
});
