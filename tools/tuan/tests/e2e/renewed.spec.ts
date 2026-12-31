// A page left open while the site's been renewed (T196, src/client/again.ts): what it asks for by name went with the old
// site, so it opens again, as the site is now, where the tap was going; nothing in the cart is lost. Once a minute at most:
// past that it's something else, and it says so.
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

/** The site renewed under an open page: what it asks for by name isn't there, till a page is opened (`forGood`: nor then). Says how often one was. */
async function renew(page: Page, forGood = false): Promise<() => number> {
  let opened = 0;
  const lost = new Set<string>();
  await page.route(/\/tuan\/(?!api\/|img\/)/, (route) => {
    const asked = route.request();
    if (asked.isNavigationRequest()) opened++;
    const [file] = asked.url().split("?");
    if (!/\/assets\/[^/]+\.(?:js|css)$/.test(file!)) return route.fallback();
    // (HEAD: the page asking whether the script it came with is still there)
    const looks = asked.method() === "HEAD";
    if (!opened && !looks) lost.add(file!);
    return !opened || (forGood && (looks || lost.has(file!))) ? route.fulfill({ status: 404, contentType: "text/plain", body: "not found" }) : route.fallback();
  });
  return () => opened;
}
/** A phone that saves data: nothing is sent ahead, as on a page opened long ago. */
const sparing = (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));

test("the next page opens by itself, at its own address", async ({ page, request }) => {
  const { slug, id } = await start(request);
  await sparing(page);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const opened = await renew(page);
  await page.locator(`a[href^="/tuan/t/${id}"]`).first().click();
  await expect(page.getByRole("button", { name: /^加一份 五常大米/ })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(`/tuan/t/${id}`);
  expect(opened(), "the page was opened again, once").toBe(1);
});

test("去结算 opens on checkout, with what was in the cart", async ({ page, request }) => {
  const { url } = await start(request);
  await sparing(page);
  await page.goto(url);
  const add = page.getByRole("button", { name: /^加一份 五常大米/ });
  await expect(add).toBeVisible();
  const opened = await renew(page);
  await add.click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator("form .sums-total")).toContainText("$38.00");
  expect(opened()).toBe(1);
  // back from it is the group buy, the cart as it was
  await page.getByRole("button", { name: "返回" }).first().click();
  await expect(page.locator(".dock")).toContainText("$38.00");
});

test("a sheet: the page is opened again as it was, and the next tap has it", async ({ page, request }) => {
  const { url } = await start(request);
  await sparing(page);
  await page.goto(url);
  const share = page.getByRole("button", { name: "分享" }).first();
  await expect(share).toBeVisible();
  const opened = await renew(page);
  await share.click();
  await expect.poll(opened).toBe(1);
  await share.click();
  await expect(page.getByRole("dialog", { name: "分享给朋友" }).locator(".poster-img")).toBeVisible({ timeout: 15_000 });
});

test("a merchant's page too; and where opening it again doesn't bring it, it says so instead of going round", async ({ browser, request }) => {
  const { slug, id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  const edit = page.locator(`a[href="/tuan/my/t/${id}/edit"]`).first();
  await expect(edit).toBeVisible();
  const opened = await renew(page);
  await edit.click();
  await expect(page.locator("input").first()).toBeAttached();
  expect(new URL(page.url()).pathname).toBe(`/tuan/my/t/${id}/edit`);
  expect(opened()).toBe(1);

  const other = await phone(browser, {});
  await sparing(other);
  await other.goto(`/tuan/s/${slug}`);
  await expect(other.getByRole("heading", { level: 1 })).toBeVisible();
  const again = await renew(other, true);
  await other.locator(`a[href^="/tuan/t/${id}"]`).first().click();
  await expect(other.getByText("连不上，看看网络再试一次")).toBeVisible();
  expect(again()).toBe(1);
});
