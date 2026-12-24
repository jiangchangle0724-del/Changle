// The tool as an app on a phone's home screen: what the page says of it (manifest.webmanifest, its
// icons), and the service worker (src/client/sw.js) that keeps an order opened on this phone, so it
// opens again with no network, said to be as it was. (How it's put there: install.spec.ts.)
import { expect, test } from "@playwright/test";
import { order, phone, start } from "./help.ts";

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
