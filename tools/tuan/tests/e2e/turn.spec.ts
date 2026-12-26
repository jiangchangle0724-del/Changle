// 翻页不闪白 (T107): between a buyer's pages and a merchant's, two apps and so two documents, the page before stays in
// sight until the next one is drawn. What the first frame of each page holds is written down as it's shown (pagereveal).
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, phone, putAway, shopOnly, still } from "./help.ts";

test.afterEach(putAway);

interface Shown {
  path: string;
  /** the browser turns the page, rather than cutting to it */
  turns: boolean;
  /** how much there is to read on it, and whether it only says it's opening */
  letters: number;
  opening: boolean;
  /** how far down it is */
  y: number;
}
/** Every page of this phone writes down what its first frame held. */
const watch = (page: Page) =>
  page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      const app = document.getElementById("app");
      const text = app?.innerText.trim() ?? "";
      const all = JSON.parse(sessionStorage.getItem("test.shown") ?? "[]") as unknown[];
      all.push({ path: location.pathname, turns: !!(event as Event & { viewTransition?: unknown }).viewTransition, letters: text.length, opening: !!app?.querySelector(".loading") && text.length < 20, y: Math.round(scrollY) });
      sessionStorage.setItem("test.shown", JSON.stringify(all));
    });
  });
const last = (page: Page) => page.evaluate(() => (JSON.parse(sessionStorage.getItem("test.shown") ?? "[]") as unknown[]).at(-1)) as Promise<Shown>;
const has = async (page: Page) => (await page.context().cookies()).find((one) => one.name === "tuan-has")?.value ?? "";

test("from their own pages to the shop as its buyers see it, and back: the one before stays until the next is drawn", async ({ browser, request }) => {
  test.slow();
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await watch(page);
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await expect(page.locator(".wb-name")).toHaveText(name);
  // a phone that's new here waits for nothing: what's opening is said, and nobody looks at a page that doesn't move
  expect((await last(page)).turns).toBe(false);
  // …and while they're at it, the other side's pages come too (src/client/ahead.ts)
  await expect.poll(() => has(page), { timeout: 30_000 }).toMatch(/^(?=.*\bm\w{8}[.\w]*\.mine\b)(?=.*\bb\w{8}[.\w]*\.shop\b)/);

  await page.getByRole("link", { name: "看店铺主页" }).click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  expect(await last(page)).toMatchObject({ path: `/tuan/s/${slug}`, turns: true, opening: false });
  expect((await last(page)).letters).toBeGreaterThan(20);

  await page.goBack();
  await expect(page.locator(".wb-name")).toHaveText(name);
  expect(await last(page)).toMatchObject({ path: "/tuan/my/shop", turns: true, opening: false });
  expect((await last(page)).letters).toBeGreaterThan(60);

  await page.goForward();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  expect(await last(page)).toMatchObject({ path: `/tuan/s/${slug}`, turns: true, opening: false });
});

test("back from the merchants' side, a page is where it was left, with its first frame; a reload leaves it there too", async ({ browser, request }) => {
  test.slow();
  await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await watch(page);
  await page.goto("/tuan/shops");
  await expect.poll(() => has(page), { timeout: 30_000 }).toMatch(/\bb\w{8}[.\w]*\.shops\b/);
  // the way over to the merchants' side, far down on 商家
  const over = page.locator('a[href="/tuan/my"]').last();
  await still(page);
  await over.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(300);
  expect(await page.evaluate(() => history.scrollRestoration)).toBe("auto");
  await over.click();
  await expect(page).toHaveURL("/tuan/my");
  await expect(page.locator(".wb-name")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL("/tuan/shops");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y - 3);
  expect(Math.abs((await last(page)).y - y)).toBeLessThanOrEqual(2);

  await page.evaluate(() => scrollTo(0, 260));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(257);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(263);
  // …but opened anew, it starts at its top
  await page.goto("/tuan/me");
  await page.goto("/tuan/shops");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("a merchant's page drawn at once is still this sign-in's: another account's shows nothing of the last one's", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".wb-name")).toHaveText(name);
  await expect.poll(() => has(page), { timeout: 30_000 }).toMatch(/\bm\w{8}[.\w]*\.home\b/);
  await watch(page);
  // the same person opens it again: it's there with the first frame
  await page.reload();
  await expect(page.locator(".wb-name")).toHaveText(name);
  // somebody else signs in on this phone, in another tab
  await page.context().addInitScript((session) => localStorage.setItem("changle.session", session), SESSION.visitor);
  await page.reload();
  await expect(page.locator(".apply-intro")).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("tuan.kept.")).map((key) => sessionStorage.getItem(key)).join())).not.toContain(name);
});

test("a page gone back to that wasn't kept is asked for again: the browser never answers with an old one from its disk (T124)", async ({ browser, request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(browser);
  await page.goto("/tuan/");
  await expect.poll(() => has(page)).toMatch(/(^|~)k(~|$)/);
  const opened = (await page.goto(`/tuan/s/${slug}`))!;
  expect([opened.headers()["cache-control"], opened.headers().vary]).toEqual(["private, no-cache", "*"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await page.goto("/tuan/my");
  const renamed = await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { name: `${name} 二店`, pay: "e-Transfer: pay@example.com" } });
  expect(renamed.ok(), await renamed.text()).toBe(true);
  const again = page.waitForResponse((one) => one.request().isNavigationRequest() && one.url().endsWith(`/tuan/s/${slug}`));
  await page.goBack();
  expect(await (await again).text()).toContain(`${name} 二店`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${name} 二店`);
});
