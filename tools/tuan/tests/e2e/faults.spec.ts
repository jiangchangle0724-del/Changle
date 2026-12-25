// 出错了我们自己知道 (T135): a page that breaks on somebody's phone says so, offers another try, and is told to the site; the
// owner reads where, on what and how many times, never whose. A shop that isn't as it should be is sent on purpose here.
import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { fits, phone, putAway, shopOf, word } from "./help.ts";

test.afterEach(putAway);
const PIXEL = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

test("a page that breaks says so and opens on another try; the owner reads of it", async ({ browser, request }) => {
  const { slug, name } = await shopOf(request, "salon", [`甲油 ${word()}`]);
  const page = await phone(browser, { viewport: { width: 320, height: 700 }, userAgent: PIXEL });
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto("/tuan/shops");
  // (its shop comes without its look: what draws it breaks)
  await page.route(`**/tuan/api/shops/${slug}*`, (route) => route.fulfill({ json: { shop: { slug, name }, offers: [], store: null } }));
  await page.getByRole("searchbox").fill(name);
  const told = page.waitForRequest((sent) => sent.url().endsWith("/tuan/api/oops"));
  await page.locator(`a.store[href="/tuan/s/${slug}"]`).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("这一页没打开好");
  await fits(page, "a page that broke");
  // (Playwright can't read what WebKit's beacon holds: the owner's page, below, says it there)
  const sent = (await told).postData();
  if (sent) {
    expect(JSON.parse(sent)).toEqual({ what: expect.stringMatching(/^\w+Error: /), place: expect.stringMatching(/^[\w-]+\.js:\d+:\d+/), page: "s/:" });
    expect(sent).not.toContain(slug);
  }
  // the way to the front is a page like any other
  await page.getByRole("link", { name: "回首页" }).click();
  await expect(page.locator(".tabbar")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("这一页没打开好");
  await page.unroute(`**/tuan/api/shops/${slug}*`);
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.locator(".shop-title h1")).toHaveText(name);

  const owner = await phone(browser, { viewport: { width: 390, height: 844 }, session: SESSION.owner });
  await owner.goto("/tuan/my/owner");
  const panel = owner.getByRole("region", { name: /出错的地方/ });
  await expect(panel.locator(".permit-row", { hasText: "/s/:" }).first()).toContainText("Chrome 131 · Android 14");
  await expect(panel).not.toContainText(slug);
  await fits(owner, "the owner's page with what broke");
});
