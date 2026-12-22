// Everyone's grid (2026-12-21, after Crab Fit's and Timeful's): a cell fills up like a cup with the
// share of people who are free, with those who will try in stripes on top; everyone free turns it to
// ink; the best has a ring. On a computer, the mouse resting on one shows everyone's names beside it.
import { expect, test, type Locator } from "@playwright/test";
import { ahead, closePhones, on, open, plan, sheet, slot } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const days = ahead(7);
const three = { Steve: on(days, "eve:0 noon:3"), 阿May: on(days, "eve:1 noon:3"), 小王: on(days, "eve:1 eve?:0 noon:3 afternoon?:4") };
/** How far down each cup in a cell stands: the stripes first, where there are any. */
const cups = (cell: Locator) => cell.locator(".cup").evaluateAll((els) => els.map((el) => (el as HTMLElement).style.transform));

test("cups fill with the share who are free; stripes for who will try; full is ink", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: three, host: "Steve" });
  const host = await open(browser, p, "host");
  await expect(slot(host, days[1], "eve")).toHaveText("2");
  expect(await cups(slot(host, days[1], "eve"))).toEqual(["translateY(33.3%)"]);
  await expect(slot(host, days[0], "eve")).toHaveText("1+1");
  expect(await cups(slot(host, days[0], "eve"))).toEqual(["translateY(33.3%)", "translateY(66.7%)"]);
  // nobody free, one will try: no nought in front of it
  await expect(slot(host, days[4], "afternoon")).toHaveText("+1");
  await expect(slot(host, days[2], "eve")).toHaveText("");
  // everyone, and the best of them all: ink, with the star
  await expect(slot(host, days[3], "noon")).toHaveAttribute("data-full", "");
  await expect(slot(host, days[3], "noon")).toHaveAttribute("data-best", "");
  await expect(host.locator(".grid-all [data-best]")).toHaveCount(1);
  await expect(slot(host, days[3], "noon")).toHaveAccessibleName(/中午: 3 个人里 3 个有空$/);

  // a tap opens the time: the table as it would be, and everyone by name
  await slot(host, days[0], "eve").click();
  await expect(sheet(host).locator("svg.table")).toHaveAccessibleName(/3 个人里 1 个有空，小王 尽量来$/);
  await expect(sheet(host).locator(".slot-group h3")).toHaveText(["有空 1", "尽量来 1", "来不了 1"]);
  await expect(sheet(host).locator(".names").nth(2)).toContainText("阿May");
  // faces: who is free smiles, who will try doesn't yet, who can't isn't at the table
  await expect(sheet(host).locator(".seat[data-sits] .seat-mood")).toHaveCount(2);
});

test("on a computer, resting on a cell shows who's free there, and goes", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: three });
  const desk = await open(browser, p, undefined, { isMobile: false, hasTouch: false, viewport: { width: 1200, height: 640 } });
  const all = (d: string) => desk.locator(`.grid-all .cell[data-slot="${d}:eve"]`);
  await all(days[0]).scrollIntoViewIfNeeded();
  await all(days[0]).hover();
  const card = desk.locator(".hover-card");
  await expect(card).toBeVisible();
  await expect(card.locator("b")).toContainText("晚上");
  await expect(card.locator("span")).toHaveText("3 个人里 1 个有空，小王 尽量来");
  await expect(card.locator("li")).toHaveText(["Steve", "阿May", "小王"]);
  await expect(card.locator('li[data-answer="yes"]')).toHaveText("Steve");
  await expect(card.locator('li[data-answer="maybe"]')).toHaveText("小王");
  await expect(card).toHaveCSS("pointer-events", "none");
  // a click opens the full list, and the card makes way for it
  await all(days[0]).click();
  await expect(sheet(desk)).toBeVisible();
  await expect(card).toHaveCount(0);
  await desk.keyboard.press("Escape");
  await expect(sheet(desk)).toHaveCount(0);
  await desk.mouse.move(5, 5);
  await expect(card).toHaveCount(0);

  // a phone shows no card when touched
  const phone = await open(browser, p);
  await phone.locator(".see").click();
  await slot(phone, days[1], "eve").hover();
  await expect(phone.locator(".hover-card")).toHaveCount(0);
});
