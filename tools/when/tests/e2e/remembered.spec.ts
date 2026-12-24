// A browser clears what a page kept (Safari does by itself, after a week of use without a visit), and
// a gathering is often further off than that. Whoever answered, and whoever runs it, is still who they
// were when they come back: the server gave the phone its key back as a cookie (src/server/phone.ts).
import { expect, test, type Page } from "@playwright/test";
import { ahead, become, closePhones, edit, hero, manage, newcomer, on, open, plan, savedAs, sheet, sit, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const kept = (page: Page) => page.evaluate(() => Object.keys(localStorage));
/** What Safari does after its week: everything the page's own scripts kept is gone, and the server's cookies stay. */
async function forget(page: Page) {
  await page.evaluate(() => (localStorage.clear(), sessionStorage.clear()));
  expect(await kept(page)).toEqual([]);
}
/** The page's first drawing of itself, before anything it asks the server comes back. */
async function firstLook(page: Page, url: string): Promise<() => void> {
  let release!: () => void;
  const released = new Promise<void>((ready) => (release = ready));
  await page.route(/\/when\/api\/e\/[a-z0-9]+$/, async (route) => (await released, await route.continue()));
  await page.goto(url);
  return release;
}

test("a guest whose browser cleared everything is still at the table, and changes the same row", async ({ browser, request }) => {
  const p = await plan(request, "隔了一个星期", { days, people: { 小美: on(days, "eve:0-2"), 阿北: on(days, "eve:1") }, host: "小美" });
  // (no scripts of the helpers' own on this one: what they put back would hide what this is about)
  const guest = await newcomer(browser);
  await guest.goto("/when/");
  await guest.evaluate(([code, key]) => (localStorage.setItem(`when.k.${code}`, key), localStorage.setItem("when.taught", "1")), [p.code, p.keys["阿北"]] as const);
  await guest.goto(p.url);
  await expect(guest.locator(".everyone")).toBeVisible();
  expect(await guest.evaluate(() => document.cookie), "no script on the page can read it").toBe("");

  await forget(guest);
  const release = await firstLook(guest, p.url);
  // from its first frame, before the page has asked anything: the table with them at it, not the empty grid someone new gets
  await expect(guest.locator(".everyone")).toBeVisible();
  await expect(guest.locator(".fill")).toHaveCount(0);
  release();
  await expect.poll(() => kept(guest)).toContain(`when.k.${p.code}`);
  await expect.poll(() => guest.evaluate((code) => localStorage.getItem(`when.k.${code}`), p.code)).toBe(p.keys["阿北"]);

  await edit(guest);
  await expect(slot(guest, days[1], "eve")).toHaveAttribute("data-mine", "yes");
  await slot(guest, days[4], "eve").click();
  await savedAs(request, p.code, "阿北", on(days, "eve:1,4"));
  expect((await stateOf(request, p.code)).people.map((one) => one.name), "nobody is there twice").toEqual(["小美", "阿北"]);
});

test("a tap before the server has said who it is loses nothing of what was there", async ({ browser, request }) => {
  const p = await plan(request, "网慢的时候", { days, people: { 小美: on(days, "eve:0-2"), 阿北: on(days, "eve:0-3 noon:5") }, host: "小美" });
  const guest = await newcomer(browser);
  await guest.goto("/when/");
  await guest.evaluate(([code, key]) => (localStorage.setItem(`when.k.${code}`, key), localStorage.setItem("when.taught", "1")), [p.code, p.keys["阿北"]] as const);
  await guest.goto(p.url);
  await expect(guest.locator(".everyone")).toBeVisible();
  await forget(guest);
  const release = await firstLook(guest, p.url);
  await edit(guest);
  await slot(guest, days[6], "eve").click();
  release();
  await savedAs(request, p.code, "阿北", on(days, "eve:0-3,6 noon:5"));
  expect((await stateOf(request, p.code)).people).toHaveLength(2);
});

test("whoever made it still runs it", async ({ browser, request }) => {
  const host = await newcomer(browser);
  await host.goto("/when/");
  await host.locator(".home-go .btn").click();
  await host.waitForURL(/\/when\/[a-z0-9]{8}$/);
  const code = host.url().slice(-8);
  await expect(host.locator(".fill, .everyone").first()).toBeVisible();
  await forget(host);
  await host.goto(`/when/${code}`);
  await expect(host.locator(".fill")).toBeVisible();
  await expect(host.getByRole("button", { name: "我是发起人" }), "not a stranger who has to prove it").toHaveCount(0);
  // and what a host does goes through, with the key it has again
  await sit(host, "小美");
  await manage(host, /^替人代填/);
  await expect(sheet(host)).toBeVisible();
  const { people } = await stateOf(request, code);
  expect(people.map((one) => one.name)).toEqual(["小美"]);
});

test("someone else on the same phone's browser who has said who they are isn't taken for the one before; and a stranger is given nothing", async ({ browser, request }) => {
  const p = await plan(request, "各是各的", { days, people: { 小美: on(days, "eve:0-2"), 阿北: on(days, "eve:1") }, host: "小美" });
  const guest = await open(browser, p, "阿北");
  await expect(hero(guest)).toBeVisible();
  const cookies = () => guest.context().cookies([`http://127.0.0.1:8790/when/api/e/${p.code}`, `http://127.0.0.1:8790${p.url}`]);
  await expect.poll(async () => (await cookies()).map((c) => [c.name, c.value, c.httpOnly, c.path].join(" ")).sort()).toEqual([`when_key ${p.keys["阿北"]} true /when/${p.code}`, `when_key ${p.keys["阿北"]} true /when/api/e/${p.code}`].sort());
  // its own key now is another's: that is who it is, and the cookie follows
  await guest.evaluate(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.keys["小美"]] as const);
  await guest.reload();
  await expect.poll(async () => (await cookies()).map((c) => c.value)).toEqual([p.keys["小美"], p.keys["小美"]]);

  const stranger = await open(browser, p);
  await become(stranger, p);
  await expect(stranger.locator(".fill")).toBeVisible();
  await stranger.waitForTimeout(400);
  expect(await stranger.context().cookies(`http://127.0.0.1:8790/when/api/e/${p.code}`)).toEqual([]);
});
