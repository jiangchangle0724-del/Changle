// 谁在看 (2026-11-18): the line under the table says who else has the page open right now, and for a
// moment, that one of them has just filled in.
import { expect, test, type Page } from "@playwright/test";
import { ahead, closePhones, on, open, phone, plan, sit, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const line = (page: Page) => page.locator(".here");
/** As if the phone's screen went off or another app came to the front (`true`), and back. */
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
const days = ahead(7);

test("who else has the page open: as they come, sit down, look away, come back and leave", async ({ browser, request }) => {
  const p = await plan(request, "谁在看", { days, people: { Steve: on(days, "eve:1") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await expect(line(host)).toHaveText("现在只有你在看");
  await expect(line(host)).not.toHaveAttribute("data-on");
  await expect(host.locator(".seat-here")).toHaveCount(0);

  // someone opens the link: no name yet
  const guest = await phone(browser);
  await guest.goto(p.url);
  await expect(line(host)).toHaveText("还有 1 个人在看");
  await expect(line(host)).toHaveAttribute("data-on", "");
  // she fills in and sits down; a moment later the host's page says so, with a tick, and then goes
  // back to who's here. Her own page says nothing about her
  await slot(guest, days[1], "eve").click();
  await sit(guest, "甲");
  await expect(line(host)).toHaveText("甲 填好了", { timeout: 8000 });
  await expect(line(host).locator("svg")).toBeVisible();
  await expect(line(guest)).toHaveText("Steve 也在看");
  await expect(line(host)).toHaveText("甲 也在看", { timeout: 8000 });
  // and a green light on her head at the table
  await expect(host.locator(".seat-here")).toHaveCount(1);

  // her screen goes off: she has gone; back on: she's here again, without reloading
  await hide(guest, true);
  await expect(line(host)).toHaveText("现在只有你在看");
  await hide(guest, false);
  await expect(line(host)).toHaveText("甲 也在看");
  await guest.close();
  await expect(line(host)).toHaveText("现在只有你在看");
});

test("in English; a phone that can't keep a live connection still sees who's here, but isn't seen", async ({ browser, request }) => {
  const p = await plan(request, "Who's here", { days, people: { Steve: on(days, "eve:1"), Jason: on(days, "eve:2"), Amy: {} }, host: "Steve" });
  const host = await open(browser, p, "host", { locale: "en-CA" });
  await expect(line(host)).toHaveText("Just you here right now");
  await open(browser, p, "Jason");
  await expect(line(host)).toHaveText("Jason is here too");
  const jason = (await stateOf(request, p.code)).people.find((x) => x.name === "Jason")!;
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys.Jason }, data: { id: jason.id, name: "Jason", answers: on(days, "eve:1,2") } });
  await expect(line(host)).toHaveText("Jason changed their times", { timeout: 8000 });

  // every WebSocket refused: the page asks every ten seconds instead, and is told who's here
  const blocked = await phone(browser);
  await blocked.routeWebSocket(/.*/, (socket) => socket.close());
  await blocked.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.keys.Amy] as const);
  await blocked.goto(p.url);
  await expect(line(blocked)).toHaveText("Steve、Jason 也在看");
  await expect(line(host)).toHaveText("Jason is here too");
});
