// From one page to the next (2026-12-22): the next page is whole in its first frame, and the dish,
// its title and the turntable's amber fly to where they stand on it (src/client/carry.ts). The
// flying is the browser's own (view transitions between pages), looked at here in Chromium; that
// the page is whole at once holds in every browser.
import { expect, test, type Page } from "@playwright/test";
import { act, ahead, bare, closePhones, hero, hold, on, open, phone, plan, sheet } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const eve = on(days, "eve:2,3");
const GATHERING = /\/when\/[a-z0-9]{8}$/;

type First = { crossing: boolean; flew: string[]; waiting?: boolean; title?: string; front?: string; sheetEarly?: boolean };
/** Each page this phone opens from now on remembers its own first frame. */
const film = (page: Page) =>
  page.addInitScript(() => {
    const first = ((window as unknown as { first: First }).first = { crossing: false, flew: [] } as First);
    addEventListener("pagereveal", (e) => {
      const crossing = (e as unknown as { viewTransition: { ready: Promise<void> } | null }).viewTransition;
      first.crossing = !!crossing;
      requestAnimationFrame(() =>
        Object.assign(first, {
          waiting: !!document.querySelector("#boot, .skeleton"),
          title: document.querySelector("h1, .bar-title")?.textContent ?? "",
          front: document.querySelector<HTMLElement>('.wheel-dish[aria-pressed="true"]')?.style.transform,
        }),
      );
      void crossing?.ready.then(() => {
        for (const a of document.getAnimations()) {
          const flew = /^::view-transition-group\((dish|title|disc)\)$/.exec((a.effect as KeyframeEffect).pseudoElement ?? "");
          if (flew) first.flew.push(flew[1]);
        }
      });
    });
    new MutationObserver(() => {
      if (document.querySelector(".sheet")) first.sheetEarly ??= document.documentElement.hasAttribute("data-carry");
    }).observe(document, { childList: true, subtree: true });
  });
const firstOf = async (page: Page): Promise<First> => {
  await page.waitForFunction(() => (window as unknown as { first: First }).first.waiting !== undefined);
  await landed(page);
  return page.evaluate(() => (window as unknown as { first: First }).first);
};
/** Everything has landed, and nothing it flew with is left on the page. */
const landed = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => [document.documentElement.getAttributeNames().filter((x) => /^data-(carry|drawn)$/.test(x)).length, document.querySelectorAll(".carry-ghost").length, [...document.querySelectorAll<HTMLElement>("[style]")].filter((x) => x.style.getPropertyValue("view-transition-name")).length]))
    .toEqual([0, 0, 0]);

test("发给朋友: its page is whole at once, the dish and the title fly there, and then comes the sheet", async ({ browser, browserName }) => {
  const page = await phone(browser);
  await film(page);
  // without the slash: the address the tool is shared as
  await page.goto("/when");
  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(page).toHaveURL(GATHERING);
  const first = await firstOf(page);
  expect(first).toMatchObject({ waiting: false, title: "吃火锅" });
  await expect(sheet(page).getByRole("heading")).toHaveText("桌子摆好了");
  if (browserName !== "chromium") return;
  expect(first.crossing).toBe(true);
  expect(first.flew.sort()).toEqual(["disc", "dish", "title"]);
  expect((await firstOf(page)).sheetEarly, "the sheet waits for the dish to land").toBe(false);
});

test("a gathering tapped in the list opens whole, one with a time set too, and the way back is as smooth", async ({ browser, browserName, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: eve, 老王: eve }, host: "佳佳" });
  await act(request, p, { do: "settle", slot: `${days[2]}:eve` });
  const page = await open(browser, p, "host");
  await expect(page.locator(".ticket")).toBeVisible();
  await film(page);
  // whole before the server has been asked anything
  const release = await hold(page);
  await page.goto("/when");
  const mine = page.locator(".mine a");
  await expect(mine).toContainText("周末火锅");
  await mine.click();
  await expect(page).toHaveURL(GATHERING);
  const there = await firstOf(page);
  expect(there).toMatchObject({ waiting: false, title: "周末火锅" });
  await expect(page.locator(".ticket")).toBeVisible();
  release();
  await page.locator(".bar-back").click();
  await expect(page).toHaveURL(/\/when\/?$/);
  const back = await firstOf(page);
  await expect(mine).toContainText("周末火锅");
  if (browserName !== "chromium") return;
  expect(there.flew.sort()).toEqual(["disc", "dish"]);
  expect(back.flew.sort()).toEqual(["disc", "dish"]);
  // the turntable grew out of the page left: it doesn't come in turning as well
  await page.waitForTimeout(500);
  expect(await page.locator('.wheel-dish[aria-pressed="true"]').evaluate((x) => (x as HTMLElement).style.transform)).toBe(back.front);
});

test("a page that has to ask: the turntable goes down out of it, and nothing is left behind", async ({ browser, browserName, request }) => {
  const p = await plan(request, "周五唱歌", { days, people: { 佳佳: eve, 老王: eve } });
  const page = await open(browser, p, "佳佳");
  await film(page);
  await bare(page);
  const release = await hold(page);
  await page.goto("/when");
  await page.locator(".mine a").click();
  await expect(page).toHaveURL(GATHERING);
  const first = await firstOf(page);
  expect(first.waiting).toBe(true);
  if (browserName === "chromium") expect(first.flew).toContain("disc");
  release();
  await expect(hero(page)).toContainText("晚上");
});

test("only a page come to from here waits for its script", async ({ request }) => {
  const p = await plan(request, "周末火锅");
  const waits = async (path: string, referer?: string) => /<script[^>]+blocking="render"/.test(await (await request.get(path, { headers: referer ? { referer } : {} })).text());
  const here = "http://127.0.0.1:8790";
  for (const path of ["/when", `/when/${p.code}`]) {
    expect(await waits(path), "a link in a chat").toBe(false);
    expect(await waits(path, `${here}/tools`), "another page of the site").toBe(false);
    expect(await waits(path, "https://example.com/when/"), "another site").toBe(false);
    expect(await waits(path, "not an address")).toBe(false);
    expect(await waits(path, `${here}/when`)).toBe(true);
    expect(await waits(path, `${here}/when/${p.code}`)).toBe(true);
  }
});

test("with reduced motion nothing flies", async ({ browser }) => {
  const page = await phone(browser, { reducedMotion: "reduce" });
  await film(page);
  await page.goto("/when");
  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(page).toHaveURL(GATHERING);
  expect(await firstOf(page)).toMatchObject({ waiting: false, title: "吃火锅", crossing: false, flew: [] });
  await expect(sheet(page).getByRole("heading")).toHaveText("桌子摆好了");
});
