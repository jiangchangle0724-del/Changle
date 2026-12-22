// What moves, and what doesn't for someone who asked for less: a painted cell grows in, a count that
// changes while the page is open rolls the way it went, someone who joins takes a seat; the ticket
// drops in under a shower of paper once, on phones that had the page open. With less motion things
// fade or are simply there.
import { expect, test } from "@playwright/test";
import { act, ahead, closePhones, edit, on, open, plan, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

test("counts roll the way they went, and someone new takes a seat", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: {} }, host: "Steve" });
  const host = await open(browser, p, "host");
  const count = slot(host, days[0], "eve").locator(".cell-n b");
  await expect(count).toHaveText("1");
  await expect(count, "what was there when the page opened stands still").not.toHaveAttribute("data-roll");
  await expect(host.locator(".seat[data-sits] .seat-mood")).toHaveCount(1);

  const may = async (words: string) => {
    const row = (await stateOf(request, p.code)).people.find((x) => x.name === "阿May")!;
    await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys["阿May"] }, data: { id: row.id, name: "阿May", answers: on(days, words) } });
  };
  await may("eve:0");
  await expect(count).toHaveText("2");
  await expect(count).toHaveAttribute("data-roll", "up");
  await expect(count).toHaveCSS("animation-name", "roll-up");
  // she gets up to the table without the page being opened again: a face, and a plate in front of her
  await expect(host.locator(".seat[data-sits] .seat-mood")).toHaveCount(2);
  await expect(host.locator(".seat-set[data-sits]")).toHaveCount(2);
  await may("");
  await expect(count).toHaveText("1");
  await expect(count).toHaveAttribute("data-roll", "down");
  await expect(host.locator(".seat[data-sits] .seat-mood")).toHaveCount(1);
});

test("a tap paints; with less motion nothing travels, and the ticket is simply there", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") }, host: "Steve" });
  const page = await open(browser, p, "阿May");
  await edit(page);
  await slot(page, days[2], "eve").click();
  await expect(slot(page, days[2], "eve").locator(".paint")).toHaveCSS("animation-name", "paint-in");

  const still = await open(browser, p, "Steve", { reducedMotion: "reduce" });
  await edit(still);
  await slot(still, days[2], "eve").click();
  await expect(slot(still, days[2], "eve").locator(".paint")).toHaveCSS("animation-name", "none");
  expect(await still.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--motion-shift").trim())).toBe("0px");
  await still.locator(".foot .btn").last().click();
  await expect(still.locator(".everyone")).toBeVisible();
  await act(request, p, { do: "settle", slot: `${days[0]}:eve` });
  await expect(still.locator(".ticket-tag")).toBeVisible();
  await expect(still.locator(".flood")).toHaveCount(0);
  await expect(still.locator(".ticket-paper i")).toHaveCount(0);
});

test("the amber runs out, the ticket drops in with paper, once; opened later it's just there", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") }, host: "Steve" });
  const guest = await open(browser, p, "阿May");
  await guest.evaluate(() => {
    const w = window as unknown as { saw: Set<string> };
    w.saw = new Set();
    new MutationObserver((list) => {
      for (const { addedNodes } of list) for (const node of addedNodes) if (node instanceof Element) for (const name of ["flood", "ticket-paper", "ticket"]) if (node.classList.contains(name) || node.querySelector(`.${name}`)) w.saw.add(name);
    }).observe(document.body, { childList: true, subtree: true });
  });
  await act(request, p, { do: "settle", slot: `${days[0]}:eve` });
  await expect(guest.locator(".ticket-tag")).toHaveText("定了");
  await expect.poll(() => guest.locator(".ticket-paper i").count()).toBeGreaterThan(20);
  expect(await guest.evaluate(() => [...(window as unknown as { saw: Set<string> }).saw])).toContain("flood");
  // all of it tidies itself away
  await expect(guest.locator(".flood")).toHaveCount(0);
  await expect(guest.locator(".ticket-paper i")).toHaveCount(0, { timeout: 8000 });
  await guest.reload();
  await expect(guest.locator(".ticket-tag")).toBeVisible();
  await guest.waitForTimeout(700);
  await expect(guest.locator(".ticket-paper i")).toHaveCount(0);
});
