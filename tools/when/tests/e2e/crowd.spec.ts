// Many people at once: what each phone shows is worked out by hand here, independently of the page's
// own ranking and counting, and every phone has to agree within five seconds of the last tap.
import { expect, test, type Page } from "@playwright/test";
import { closePhones, day, done, edit, open, plan, slot, stateOf } from "./helpers";
import { slotLabel, type Part } from "../../src/engine";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const DAYS = [day(1), day(2), day(3)];
const PARTS: Part[] = ["morning", "noon", "afternoon", "eve"];
const SLOTS = DAYS.flatMap((d) => PARTS.map((part) => ({ day: d, part })));

/** The grid's numbers by slot, and what the table says for a screen reader, read in one look. */
const seen = (page: Page) =>
  page.evaluate(() => ({
    counts: Object.fromEntries([...document.querySelectorAll<HTMLElement>(".grid-all .cell")].map((el) => [el.dataset.slot, el.querySelector(".cell-n b")?.textContent ?? ""])),
    best: document.querySelector("svg.table")?.getAttribute("aria-label")?.replace(/\u00a0/g, " "),
  }));
function result(counts: number[], people: number) {
  const top = counts.map((count, i) => ({ count, i })).sort((a, b) => b.count - a.count || a.i - b.i)[0];
  return {
    counts: Object.fromEntries(SLOTS.map((s, i) => [`${s.day}:${s.part}`, counts[i] ? String(counts[i]) : ""])),
    best: `${slotLabel(SLOTS[top.i].day, SLOTS[top.i].part, "zh")}: ${top.count === people ? `${people} 个人都能来` : `${people} 个人里 ${top.count} 个有空`}`,
  };
}

for (const count of [2, 5, 8]) {
  test(`${count} guests fill different slots together; every phone agrees within five seconds`, async ({ browser, request }) => {
    const names = Array.from({ length: count }, (_, i) => `朋友${i + 1}`);
    const p = await plan(request, "一起吃饭", { days: DAYS, people: Object.fromEntries(names.map((name) => [name, {}])) });
    const host = await open(browser, p, "host");
    // the host has answered nothing: a look at everyone's
    await host.locator(".see").click();
    const guests = await Promise.all(names.map((name) => open(browser, p, name)));
    await Promise.all(guests.map(edit));
    const counts = Array<number>(SLOTS.length).fill(0);
    for (let i = 0; i < count; i++) (counts[i]++, counts[8]++);

    await Promise.all(
      guests.map(async (page, i) => {
        await slot(page, SLOTS[i].day, SLOTS[i].part).click();
        await slot(page, SLOTS[8].day, SLOTS[8].part).click();
      }),
    );
    // The deadline starts at the last tap: the wait before saving, the save and the change of screen
    // are in it. The button is clicked without Playwright's checks, which wait for frames that nine
    // busy WebKit pages on a small CI machine take seconds to give: the test's time, not the page's.
    const deadline = Date.now() + 5000;
    await Promise.all(guests.map((page) => done(page).click({ force: true })));
    const expected = result(counts, count);
    await Promise.all([host, ...guests].map((page) => expect.poll(() => seen(page), { timeout: Math.max(1, deadline - Date.now()) }).toEqual(expected)));
    expect(Date.now(), "all phones converged within five seconds of the last tap").toBeLessThanOrEqual(deadline);
  });
}

test("eight simultaneous answers to one slot survive on every phone and after every reload", async ({ browser, request }) => {
  const names = Array.from({ length: 8 }, (_, i) => `玩家${i + 1}`);
  const p = await plan(request, "八个人的桌游", { days: DAYS, people: Object.fromEntries(names.map((name) => [name, {}])) });
  const guests = await Promise.all(names.map((name) => open(browser, p, name)));
  await Promise.all(guests.map(edit));
  await Promise.all(guests.map((page) => slot(page, SLOTS[7].day, SLOTS[7].part).click()));
  const deadline = Date.now() + 5000;
  await Promise.all(guests.map((page) => done(page).click({ force: true })));
  const counts = Array<number>(SLOTS.length).fill(0);
  counts[7] = 8;
  const expected = result(counts, 8);
  await Promise.all(guests.map((page) => expect.poll(() => seen(page), { timeout: Math.max(1, deadline - Date.now()) }).toEqual(expected)));
  expect((await stateOf(request, p.code)).people.every((x) => x.answers[`${SLOTS[7].day}:${SLOTS[7].part}`] === 2)).toBe(true);
  // everyone free: the cell turns to ink, and eight people sit at the table
  await expect(slot(guests[0], SLOTS[7].day, SLOTS[7].part)).toHaveAttribute("data-full", "");
  await Promise.all(
    guests.map(async (page) => {
      await page.reload();
      await expect.poll(() => seen(page)).toEqual(expected);
    }),
  );
});

test("forty people: the table seats them all, names go and initials stay, and the page still fits", async ({ browser, request }) => {
  const p = await plan(request, "公司聚餐", { days: DAYS });
  const names = Array.from({ length: 40 }, (_, i) => `同事${String.fromCharCode(0x4e00 + i * 7)}`);
  await Promise.all(
    names.map(async (name, i) => {
      const key = `${i}`.padStart(2, "0").repeat(21) + "x";
      const res = await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": key }, data: { name, answers: { [`${DAYS[0]}:eve`]: i % 4 === 3 ? 1 : 2 } } });
      expect(res.ok()).toBe(true);
    }),
  );
  // the forty-first is told it's full
  const late = await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": "z".repeat(43) }, data: { name: "第41个", answers: {} } });
  expect((await late.json()).error).toBe("full");
  const host = await open(browser, p, "host");
  await host.locator(".see").click();
  await expect(host.locator("svg.table .seat-face")).toHaveCount(40);
  await expect(host.locator("svg.table .seat-name")).toHaveCount(0);
  await expect(host.locator("svg.table .seat-initial")).toHaveCount(40);
  await expect(slot(host, DAYS[0], "eve")).toHaveText("30+10");
  expect(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
