// The one button (2026-12-21, in place of the bar at the bottom that said the best time so far): the
// host's always says which time it sets, and that is the time the table shows. A swipe over the
// table goes to the second and the third best; answers coming in change it by themselves.
import { expect, test } from "@playwright/test";
import { shown } from "./says";
import { act, ahead, closePhones, hero, on, open, plan, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("the button follows the table: a swipe, a dot, and answers coming in", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1,3 noon:5"), 阿May: on(days, "eve:3 noon:5"), 小王: on(days, "eve:3") }, host: "Steve" });
  const host = await open(browser, p, "host");
  const button = host.getByRole("button", { name: /^就定/ });
  await expect(button).toHaveText(`就定${shown(days[3], "eve")}`);
  await expect(hero(host).locator(".hero-when")).toHaveText(shown(days[3], "eve"));
  await expect(hero(host).locator(".hero-kick")).toHaveText("现在最合适");
  await expect(host.locator(".seat[data-sits]")).toHaveCount(3 * 2);

  // over to the second: its people sit, the one who can't steps back, and the button says it
  await host.locator(".hero-track").evaluate((el) => el.scrollTo({ left: el.clientWidth }));
  await expect(button).toHaveText(`就定${shown(days[5], "noon")}`);
  await expect(hero(host).locator(".hero-kick")).toHaveText("第二合适");
  await expect(hero(host).locator(".hero-who")).toHaveText("3 个人里 2 个有空");
  await expect(host.locator(".seat[data-sits]")).toHaveCount(2 * 2);
  await expect(host.locator(".hero-dot").nth(1)).toHaveAttribute("aria-current", "true");
  // and by its dot to the third
  await host.locator(".hero-dot").nth(2).click();
  await expect(button).toHaveText(`就定${shown(days[1], "eve")}`);
  await host.locator(".hero-dot").first().click();
  await expect(button).toHaveText(`就定${shown(days[3], "eve")}`);

  // 小王 and 阿May can't after all: another time is the best now, without a reload
  for (const name of ["小王", "阿May"]) {
    const who = (await stateOf(request, p.code)).people.find((x) => x.name === name)!;
    await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys[name] }, data: { id: who.id, name, answers: on(days, "noon:5") } });
  }
  await expect(button).toHaveText(`就定${shown(days[5], "noon")}`);
  await expect(hero(host).locator(".hero-who")).toHaveText("3 个人都能来");

  // what it says is what it sets
  await button.click();
  await expect(host.locator(".ticket-side")).toContainText("中午");
  expect((await stateOf(request, p.code)).settled).toMatchObject({ day: days[5], part: "noon" });
});

test("coming to the button at the bottom doesn't move the page; what's under it is brought up", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 阿May: on(days, "eve:1") }, host: "Steve" });
  const host = await open(browser, p, "host");
  const button = host.locator(".foot .btn-ink");
  await button.focus();
  expect(await host.evaluate(() => scrollY)).toBe(0);
  // a time further down, come to with the keyboard, ends up over the button and not behind it
  const cell = host.locator(`.grid-all .cell[data-slot="${days[3]}:eve"]`);
  await cell.focus();
  await expect(cell).toBeFocused();
  const [is, over] = [(await cell.boundingBox())!, (await button.boundingBox())!];
  expect(is.y + is.height).toBeLessThanOrEqual(over.y);
});

test("too few people, or someone who must be there: such times aren't offered, and it says why", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 阿May: on(days, "eve:2") }, host: "Steve" });
  await act(request, p, { do: "edit", minPeople: 2 });
  const host = await open(browser, p, "host");
  await expect(hero(host).locator(".hero-when")).toHaveText("还没凑上");
  await expect(hero(host).locator(".hero-who")).toHaveText("还没有哪个时间凑够 2 个人。");
  await expect(host.getByRole("button", { name: /^就定/ })).toHaveCount(0);
  await act(request, p, { do: "edit", minPeople: 1 });
  await expect(host.getByRole("button", { name: /^就定/ })).toBeVisible();
  const may = (await stateOf(request, p.code)).people.find((x) => x.name === "阿May")!;
  await act(request, p, { do: "must", id: may.id, must: true });
  await expect(host.getByRole("button", { name: /^就定/ })).toHaveText(`就定${shown(days[2], "eve")}`);
  await expect(host.locator(".hero-dot"), "only the time she can make is left").toHaveCount(0);
});

test("nobody who answered is free: the host is offered other days, with the same title", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { people: { Steve: {}, 阿May: {} }, host: "Steve" });
  const host = await open(browser, p, "host");
  await expect(hero(host).locator(".hero-who")).toHaveText("填了的 2 个人，这几天都没空");
  await host.getByRole("link", { name: "换几天再约" }).click();
  await expect(host.locator('input[name="title"]')).toHaveValue("周末火锅");
  // the same people come along
  await expect(host.locator(".home-more .chip").last()).toHaveText("叫上次那 1 个人");
});
