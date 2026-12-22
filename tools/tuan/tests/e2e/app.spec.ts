// The tool as an app on a phone's home screen: what the page says of it (manifest.webmanifest, its
// icons), and the service worker (src/client/sw.js) that keeps an order opened on this phone, so it
// opens again with no network, said to be as it was; 我的 offers to put it there (ui/install.tsx).
import { expect, test } from "@playwright/test";
import { order, phone, start } from "./help.ts";

test("on the home screen: the page names its app, its colors and its icons, each there to fetch", async ({ page, request }) => {
  await page.goto("/tuan/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/tuan/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/tuan/icons/apple-touch-icon.png");
  const manifest = await (await request.get("/tuan/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ id: "/tuan/", name: "温村好物 Van Finds", short_name: "温村好物", start_url: "/tuan/", scope: "/tuan/", display: "standalone", background_color: "#ffffff" });
  expect(manifest.icons.map((icon: { sizes: string; purpose: string }) => `${icon.sizes} ${icon.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const src of [...manifest.icons.map((icon: { src: string }) => icon.src), "/tuan/icons/apple-touch-icon.png"]) {
    const res = await request.get(src);
    expect(res.status(), src).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
  }
});

test("我的 offers to put it on an iPhone's home screen, with the two taps it takes there; turned down, it's gone for good on this phone", async ({ page }) => {
  await page.goto("/tuan/me");
  const card = page.locator(".install");
  await expect(card.locator(".install-title")).toHaveText("把温村好物放到手机桌面");
  await expect(card.locator(".hint")).toContainText("点分享按钮，再点「添加到主屏幕」");
  await card.getByRole("button", { name: "不用了" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".me-head h1")).toBeVisible();
  await expect(page.locator(".install")).toHaveCount(0);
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
