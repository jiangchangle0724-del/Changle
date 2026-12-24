// 回来就是原来的样子 (T124): a page left for another document (the merchants' side, a shop's Instagram) is kept whole by the
// browser and shown again at once when it's gone back to. Playwright's WebKit never keeps one and its Chromium is told not
// to, so these run in a Chrome of their own that may.
import { chromium, expect, test, type Browser, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { ELSEWHERE, phone, putAway, shopOnly, still, storeOf } from "./help.ts";

test.skip(({ browserName }) => browserName !== "chromium", "only Chrome keeps pages here");
let keeps: Browser;
test.beforeAll(async () => {
  keeps = await chromium.launch({
    channel: process.env.PW_CHROME ? "chrome" : "chromium",
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
    env: { ...process.env, LANG: process.env.LANG || "C.UTF-8" } as Record<string, string>,
  });
});
test.afterEach(putAway);
// (there is none where all of these are skipped)
test.afterAll(() => keeps?.close());

const has = async (page: Page) => (await page.context().cookies()).find((one) => one.name === "tuan-has")?.value ?? "";
/** A page as the browser may keep it: one opened once the phone has said that it can take them. Marked, to know it by. */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect.poll(() => has(page)).toMatch(/(^|~)k(~|$)/);
  await page.goto(path);
  await page.evaluate(() => Reflect.set(window, "mark", "the same page"));
}
const same = (page: Page) => page.evaluate(() => Reflect.get(window, "mark") === "the same page");
/** To another document, by this page's own hand. (Playwright's goto would do; its goBack waits for a load that never comes.) */
async function leave(page: Page, path: string): Promise<void> {
  await page.evaluate((to) => location.assign(to), path);
  await expect(page).toHaveURL(path);
  await page.waitForLoadState();
}
const back = (page: Page) => page.evaluate(() => history.back()).catch(() => undefined);
const signIn = (page: Page, session: string | null) => page.evaluate((token) => (token ? localStorage.setItem("changle.session", token) : localStorage.removeItem("changle.session")), session);

test("back from another document, home is the very page that was left: how far down, what was typed", async ({ request }) => {
  const { slug, name } = await shopOnly(request);
  await storeOf(request, slug);
  const page = await phone(keeps);
  // (as iPhone Safari has it: a page it kept is at its top as it's shown again, and in its place only once it has been
  // seen there. What the first frame is of is noted)
  await page.addInitScript(() => {
    const top = () => scrollTo(0, 0);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && top());
    addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      top();
      requestAnimationFrame(() => Reflect.set(window, "first", Math.round(scrollY)));
    });
  });
  await open(page, "/tuan/");
  await page.getByRole("searchbox").fill(name);
  await expect(page.locator(`a[href="/tuan/s/${slug}"]`).first()).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await still(page);
  await page.evaluate(() => scrollTo(0, 240));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(240);
  const asked: string[] = [];
  page.on("request", (one) => { if (one.url().includes("/tuan/api/home")) asked.push(one.url()); });

  await leave(page, "/tuan/my");
  await back(page);
  await expect(page).toHaveURL("/tuan/");
  expect(await same(page)).toBe(true);
  expect(await page.evaluate(() => [Reflect.get(window, "first"), scrollY])).toEqual([240, 240]);
  await page.waitForTimeout(300);
  expect(asked).toEqual([]);

  // …and after a while, what's on now
  await page.evaluate(() => addEventListener("pagehide", () => { const now = Date.now; Date.now = () => now.call(Date) + 6 * 60_000; }));
  await leave(page, "/tuan/my");
  await back(page);
  await expect(page).toHaveURL("/tuan/");
  expect(await same(page)).toBe(true);
  await expect.poll(() => asked.length).toBe(1);
  expect(await page.evaluate(() => scrollY)).toBe(240);
});

test("a language chosen on the other page is this one's too", async () => {
  const page = await phone(keeps);
  await open(page, "/tuan/");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await leave(page, "/tuan/my");
  await page.locator(".bar-lang").first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await back(page);
  await expect(page).toHaveURL("/tuan/");
  expect(await same(page)).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("searchbox")).toHaveAttribute("placeholder", /[a-z]{3}/);
});

test("a merchant's page comes back as it was, looks again, and is nobody else's: signed out meanwhile, nothing of it is seen", async ({ request }) => {
  const { slug, name } = await shopOnly(request);
  const page = await phone(keeps);
  // what can be seen of a page the moment it's shown again
  await page.addInitScript(() => addEventListener("pageshow", (event) => {
    if (event.persisted) Reflect.set(window, "seen", document.getElementById("app")!.innerText.trim());
  }));
  await page.goto("/tuan/");
  await signIn(page, SESSION.leader);
  await open(page, `/tuan/my?shop=${slug}`);
  await expect(page.locator(".wb-name")).toHaveText(name);
  const asked = page.waitForRequest((one) => one.url().includes("/tuan/api/my"));
  await leave(page, `/tuan/s/${slug}`);
  await back(page);
  await expect(page).toHaveURL("/tuan/my");
  expect(await same(page)).toBe(true);
  await expect(page.locator(".wb-name")).toBeVisible();
  await asked;

  await leave(page, `/tuan/s/${slug}`);
  await signIn(page, null);
  await back(page);
  await expect(page).toHaveURL("/tuan/my");
  await expect.poll(() => same(page)).toBe(false);
  await expect(page.getByText(name)).toHaveCount(0);
  // (it was hidden as it was put away, and not shown before it was known whose it is)
  expect(await page.evaluate(() => Reflect.get(window, "seen") ?? "")).not.toContain(name);
});

test("an example shop's back office is looked at still, and their own isn't, whichever way they go", async ({ request }) => {
  const slug = `demo-kept-${Math.random().toString(36).slice(2, 7).replace(/[^a-z]/g, "x")}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: { authorization: `Bearer ${SESSION.owner}` }, data: { slug, demo: true, name: "示例小厨（回来）", contact: "微信 demo-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const page = await phone(keeps);
  await page.goto("/tuan/");
  await expect.poll(() => has(page)).toMatch(/(^|~)k(~|$)/);
  await page.goto(`/tuan/my?look=${slug}`);
  await expect(page.locator(".look-bar")).toBeVisible();
  await page.evaluate(() => Reflect.set(window, "mark", "the same page"));
  await leave(page, `/tuan/s/${slug}`);
  expect(await page.evaluate(() => sessionStorage.getItem("tuan.look"))).toBeNull();
  await back(page);
  await expect(page).toHaveURL("/tuan/my");
  expect(await same(page)).toBe(true);
  await expect(page.locator(".look-bar")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("tuan.look"))).toBe(slug);
  // a place of its own is asked for as the look it is
  const asked = await Promise.all([
    page.waitForResponse((one) => one.url().includes("/tuan/api/my")),
    page.locator('.tabs a, nav a').filter({ hasText: "订单" }).first().click(),
  ]);
  expect(asked[0].status()).toBe(200);
  await expect(page.locator(".look-bar")).toBeVisible();
});

test("from a page that isn't ours, a shop comes back with its cart, and what's left of its goods is read again", async ({ request }) => {
  const { slug } = await shopOnly(request);
  await storeOf(request, slug);
  const page = await phone(keeps);
  await page.route("**/elsewhere", (route) => route.fulfill({ contentType: "text/html", body: ELSEWHERE }));
  await open(page, `/tuan/s/${slug}`);
  await page.locator(".good-buy .add").first().click();
  await expect(page.locator(".dock")).toBeVisible();
  await page.evaluate(() => addEventListener("pagehide", () => { const now = Date.now; Date.now = () => now.call(Date) + 61_000; }));
  await leave(page, "/elsewhere");
  const asked = page.waitForRequest((one) => one.url().endsWith(`/tuan/api/shops/${slug}`));
  await back(page);
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  expect(await same(page)).toBe(true);
  await expect(page.locator(".dock")).toBeVisible();
  await asked;
});
