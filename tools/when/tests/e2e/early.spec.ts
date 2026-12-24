// The seconds of an update (src/client/early.ts): the page comes from the one version, and the script or
// the styles it asks for were never on the other. It opens itself again until they are there.
import { expect, test, type Page } from "@playwright/test";
import { phone, plan } from "./helpers";

const SCRIPT = /app-\w+\.js/;
const STYLES = /app-\w+\.css/;
/** For the next `times` openings, a page that asks for a file this server doesn't have. `opened` counts them all. */
async function updating(page: Page, file: RegExp, times: number) {
  const seen = { opened: 0 };
  await page.route(/\/when\/(\w{8})?(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    expect(html).toMatch(file);
    await route.fulfill({ response, body: seen.opened++ < times ? html.replace(file, file === SCRIPT ? "app-NOTHERE0.js" : "app-NOTHERE0.css") : html });
  });
  return seen;
}

test("its script isn't there yet: the page opens itself again, with all its address says", async ({ browser }) => {
  const page = await phone(browser);
  const seen = await updating(page, SCRIPT, 2);
  await page.goto("/when/?c=vancouver,china");
  await expect(page.locator("#boot")).toContainText("正在打开约时间");
  await expect(page.locator(".home-places")).toContainText("温哥华、中国", { timeout: 15_000 });
  expect(seen.opened).toBe(3);
});

test("its styles aren't: the same, before anything is shown or taken off the address", async ({ browser, request }) => {
  const p = await plan(request, "周五火锅", { host: "小美" });
  const page = await phone(browser);
  const seen = await updating(page, STYLES, 1);
  await page.goto(`${p.url}#k=${p.host}`);
  await expect(page.locator("#boot")).toBeVisible();
  await expect(page.locator("#app > *")).toHaveCount(0);
  await expect(page.locator(".fill")).toBeVisible({ timeout: 15_000 });
  expect(seen.opened).toBe(2);
  // (the key in the link has made it the host's phone)
  await expect(page.getByRole("button", { name: "发给朋友" })).toBeVisible();
});

test("a file that never comes: eight goes, and it's left at that; bare is better than nothing", async ({ browser }) => {
  for (const [file, shown] of [[SCRIPT, "#boot"], [STYLES, ".wheel"]] as const) {
    const page = await phone(browser);
    await page.clock.install();
    const seen = await updating(page, file, 99);
    await page.goto("/when/");
    for (let i = 1; i <= 8; i++) {
      await expect.poll(() => seen.opened).toBe(i);
      await page.waitForLoadState("load");
      await page.clock.runFor(6000);
    }
    await expect.poll(() => seen.opened).toBe(9);
    await page.waitForLoadState("load");
    await page.clock.runFor(30_000);
    await expect(page.locator(shown)).toBeAttached();
    expect(seen.opened).toBe(9);
    await page.context().close();
  }
});

test("a phone keeps the files there are for a year, and never what it got for one that isn't there: it may only not have arrived yet", async ({ request }) => {
  const html = await (await request.get("/when/")).text();
  for (const file of [SCRIPT, STYLES]) {
    const there = await request.get(`/when/assets/${file.exec(html)![0]}`);
    expect([there.status(), there.headers()["cache-control"]]).toEqual([200, "public, max-age=31536000, immutable"]);
  }
  const script = await request.get("/when/assets/app-NOTHERE0.js");
  expect(script.status()).toBe(200);
  expect(script.headers()).toMatchObject({ "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
  expect(await script.text()).toContain("location.reload()");
  for (const other of ["app-NOTHERE0.css", "art/nothing-NOTHERE0.webp", "early-NOTHERE0.js"]) {
    const file = await request.get(`/when/assets/${other}`);
    expect(file.status(), other).toBe(404);
    expect(file.headers()["cache-control"], other).toBe("no-store");
  }
});
