// Opening a gathering: it comes with its page, whole, before the server is asked anything
// (src/client/given.ts, 2026-12-22). A phone that has to ask sees its shape first, and after two
// seconds that the network is slow (the site's rule for loading). Then the grid is in reach without
// scrolling.
import { expect, test } from "@playwright/test";
import type { Part } from "../../src/engine";
import { act, ahead, bare, become, closePhones, done, edit, hold, on, open, phone, plan, savedAs, sit, slot, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("opening shows the page's shape, and says so when the network is slow", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅");
  const page = await phone(browser);
  await bare(page);
  // every look at the gathering waits until the test lets it go (WebKit looks twice on opening)
  const release = await hold(page);
  await page.goto(p.url);
  await expect(page.locator(".skeleton")).toBeVisible();
  await expect(page.locator(".skeleton")).toHaveAttribute("aria-busy", "true");
  await expect(page.locator(".skeleton .sr-only")).toHaveText("正在打开");
  await expect(page.locator(".skeleton .loading")).toHaveText("网有点慢，马上就好", { timeout: 4000 });
  release();
  await expect(page.locator(".head h1")).toHaveText("周末火锅");
  await expect(page.locator(".skeleton")).toHaveCount(0);
});

test("someone with a seat at the table sees it at once, by name, and people sit down when they come in", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") } });
  const page = await open(browser, p, "阿May");
  await expect(page.locator(".everyone")).toBeVisible();
  await bare(page);
  const release = await hold(page);
  await page.reload();
  await expect(page.locator(".skeleton svg.table")).toBeVisible();
  await expect(page.locator(".skeleton .sk-cell")).toHaveCount(0);
  await expect(page.locator(".bar-title")).toHaveText("周末火锅");
  release();
  await expect(page.locator("svg.table .seat[data-sits] .seat-face")).toHaveCount(2);
  await expect(page.locator(".skeleton")).toHaveCount(0);
});

test("a friend who opens the link can fill in before the server has been asked anything", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") } });
  const page = await phone(browser);
  const release = await hold(page);
  await page.goto(p.url);
  await expect(page.locator(".head h1")).toHaveText("周末火锅");
  await expect(page.locator(".head")).toContainText("2 个人填好了");
  await expect(page.locator(".skeleton")).toHaveCount(0);
  await slot(page, days[2], "eve").click();
  await expect(slot(page, days[2], "eve")).toHaveAttribute("aria-pressed", "true");
  release();
  await sit(page, "小北");
  await savedAs(request, p.code, "小北", on(days, "eve:2"));
  // and from then on the page opens on their own table, by name
  const again = await hold(page);
  await page.reload();
  await expect(page.locator(".everyone")).toBeVisible();
  await expect(page.locator("svg.table .seat-face[data-me]")).toHaveCount(1);
  again();
});

test("what this phone is to the gathering comes from the phone: the host's tools are there at once, and where it doesn't know it asks", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:0"), 老王: on(days, "eve:0") }, host: "佳佳" });
  const page = await open(browser, p, "host");
  await expect(page.locator(".everyone")).toBeVisible();
  let release = await hold(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "管理" })).toBeVisible();
  await expect(page.locator(".foot .btn-ink")).toContainText("就定");
  release();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  // a phone that was here before this was kept: it has a seat, and which one isn't known
  await page.addInitScript(() => localStorage.setItem("when.recent", localStorage.getItem("when.recent")!.replace(/,"me":"[a-z0-9]+"/g, "")));
  release = await hold(page);
  await page.reload();
  await expect(page.locator(".skeleton svg.table")).toBeVisible();
  release();
  await expect(page.locator(".everyone")).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  // one that thinks it has none, and does: put right as soon as the server has said so
  await page.addInitScript(() => localStorage.setItem("when.recent", localStorage.getItem("when.recent")!.replace('"seat":true', '"seat":false')));
  await page.reload();
  await expect(page.locator(".everyone")).toBeVisible();
  // someone whose row the host has taken out since: they fill in as anyone new
  const other = await open(browser, p, "老王");
  await expect(other.locator(".everyone")).toBeVisible();
  const row = (await (await request.get(`/when/api/e/${p.code}`)).json()).state.people.find((x: { name: string }) => x.name === "老王").id;
  await act(request, p, { do: "remove", id: row });
  await other.reload();
  await expect(other.locator(".fill")).toBeVisible();
});

test("a chat's link preview gets what the link says and nobody's name; words that look like a tag are only words", async ({ browser, request }) => {
  const days = ahead(3);
  const title = "</script><b id=x>火锅</b>";
  const p = await plan(request, title, { days, people: { 佳佳: on(days, "eve:0") } });
  const answer = await request.get(p.url);
  const preview = await answer.text();
  expect(preview).toContain("火锅");
  expect(preview).not.toContain("佳佳");
  // nor does a gathering turn up in a search
  expect(answer.headers()["x-robots-tag"]).toBe("noindex");
  expect((await request.get("/when")).headers()["x-robots-tag"]).toBeUndefined();
  const page = await phone(browser);
  await become(page, p);
  await page.goto(p.url);
  await expect(page.locator("h1")).toHaveText(title);
  await expect(page.locator("#x")).toHaveCount(0);
  await expect(page.locator(".fill")).toBeVisible();
});

/** What browsers leave of a phone: an iPhone's Safari with both its bars, WeChat, an iPhone SE's Safari, a small Android, the smallest there is. */
const PHONES = [
  { width: 390, height: 664 },
  { width: 393, height: 753 },
  { width: 375, height: 553 },
  { width: 360, height: 640 },
  { width: 320, height: 568 },
];

test("a friend who opens the link sees the whole week over the button, evenings and all, whatever the phone", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:1") } });
  for (const viewport of PHONES)
    for (const who of [undefined, "阿May"]) {
      const page = await open(browser, p, who, { viewport });
      if (who) await edit(page);
      const size = `${viewport.width} × ${viewport.height}, ${who ?? "someone new"}`;
      const button = (await page.locator(".foot-in").boundingBox())!.y;
      const [first, last] = [(await slot(page, days[0], "morning").boundingBox())!, (await slot(page, days[6], "eve").boundingBox())!];
      expect(last.y + last.height, size).toBeLessThanOrEqual(button);
      // and still a finger's size
      expect(first.height, size).toBeGreaterThanOrEqual(44);
      await expect(page.locator("h1")).toHaveText("周末火锅");
      await expect(page.locator("h1")).toBeInViewport({ ratio: 1 });
      await page.context().close();
    }
});

test("a longer title, or fewer days: still over the button", async ({ browser, request }) => {
  const fits = async (p: Plan, last: Part) => {
    const page = await open(browser, p, undefined, { viewport: PHONES[0] });
    const button = (await page.locator(".foot-in").boundingBox())!.y;
    const cell = (await slot(page, p.days[0], last).boundingBox())!;
    expect(cell.y + cell.height).toBeLessThanOrEqual(button + 2);
  };
  await fits(await plan(request, "佳佳生日，大家来吃蛋糕", { days: ahead(14) }), "eve");
  await fits(await plan(request, "周末火锅", { days: ahead(2) }), "eve");
});

test("someone coming back sees the best time and the whole table over the button", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0"), 小王: on(days, "eve:0"), 老李: {} }, host: "Steve", invited: ["Steve", "阿May", "小王", "老李", "佳佳"] });
  for (const viewport of PHONES.slice(0, 2)) {
    const page = await open(browser, p, "host", { viewport });
    const button = (await page.locator(".foot .btn-ink").boundingBox())!.y;
    for (const name of await page.locator("svg.table .seat-name").all()) {
      const box = (await name.boundingBox())!;
      expect(box.y + box.height, `${viewport.height}: ${await name.textContent()}`).toBeLessThanOrEqual(button);
    }
  }
});

test("a phone turned on its side: nothing is lost, and nothing slides sideways", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") }, host: "Steve" });
  const page = await open(browser, p, "host", { viewport: PHONES[0] });
  await page.setViewportSize({ width: 750, height: 342 });
  await expect(page.locator("html")).toHaveAttribute("data-room", "tight");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await edit(page);
  await slot(page, days[2], "eve").scrollIntoViewIfNeeded();
  await slot(page, days[2], "eve").click();
  await savedAs(request, p.code, "Steve", on(days, "eve:0,2"));
});

test("a phone never keeps \"that file isn't here\": it may only not have arrived yet", async ({ request }) => {
  const script = /src="([^"]*\/app-[^"]*\.js)"/.exec(await (await request.get("/when/")).text())![1];
  const there = await request.get(script);
  expect([there.status(), there.headers()["cache-control"]]).toEqual([200, "public, max-age=31536000, immutable"]);
  const not = await request.get(script.replace(/app-[^.]*/, "app-NOTHERE1"));
  expect([not.status(), not.headers()["cache-control"]]).toEqual([404, "no-store"]);
});
