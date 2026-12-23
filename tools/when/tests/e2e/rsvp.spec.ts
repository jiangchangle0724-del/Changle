// 我也来 (2026-12-21): once the time is set, someone the ticket doesn't count yet says so off the
// ticket itself, without going through the grid; and an answer to any one time can be changed on
// that time's own sheet.
import { expect, test, type Page } from "@playwright/test";
import { act, ahead, closePhones, closeSheet, hero, on, open, plan, sheet, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const SET = `${days[4]}:eve`;
const who = (page: Page) => page.locator(".ticket-who");
const heads = (page: Page) => page.locator(".ticket-who .face");
const main = (page: Page) => page.locator(".set-page").locator(".set-acts .btn-ink, .set-foot .btn-ink");

test("a friend who opens the link late taps 我也来 and their name, and is on everyone's ticket", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:4"), 阿May: on(days, "eve:4") }, host: "Steve", invited: ["Steve", "阿May", "佳佳"] });
  await act(request, p, { do: "settle", slot: SET });
  const [host, late] = [await open(browser, p, "host"), await open(browser, p)];
  await expect(main(host)).toHaveText("加到日历");
  await expect(who(host).locator("small")).toHaveText("佳佳 还没说");
  await expect(who(host).locator(".face[data-mine]"), "my own head has a ring").toHaveText("S");
  await who(host).click();
  await expect(sheet(host).locator(".names li[data-waiting]")).toHaveText(["佳佳佳"]);
  await closeSheet(host);
  await expect(who(host)).toContainText("2 个人都能来");
  // the words for the group ask the one who hasn't said
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).locator(".words-text")).toContainText("佳佳，来的话点链接说一声。");
  await closeSheet(host);

  await expect(main(late)).toHaveText("我也来");
  await main(late).click();
  await sheet(late).getByRole("button", { name: "佳佳" }).click();
  await expect(sheet(late)).toHaveCount(0);
  for (const page of [late, host]) {
    await expect(who(page).locator("small")).toHaveCount(0);
    await expect(who(page)).toContainText("3 个人都能来");
    await expect(heads(page)).toHaveText(["S", "May", "佳"].map((name) => new RegExp(`^${name[0]}`)));
  }
  // nothing left to say: the calendar is the main thing now
  await expect(main(late)).toHaveText("加到日历");
  expect((await stateOf(request, p.code)).people.find((x) => x.name === "佳佳")?.answers).toEqual({ [SET]: 2 });
  // still them after a reload
  await late.reload();
  await expect(main(late)).toHaveText("加到日历");
  await expect(late.getByRole("button", { name: "改我的时间" })).toBeVisible();
});

test("a start time tapped by someone new asks who they are, then counts them in, and the time", async ({ browser, request }) => {
  const p = await plan(request, "几点见", { days, people: { Steve: on(days, "eve:4") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: SET });
  await act(request, p, { do: "starts", times: [1080, 1110, 1140] });
  const late = await open(browser, p);
  const times = late.locator(".starts-times button");
  await times.nth(1).click();
  await sheet(late).locator("input").fill("Leo");
  await sheet(late).getByRole("button", { name: "入座" }).click();
  await expect(times.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(who(late)).toContainText("2 个人都能来");
  const leo = (await stateOf(request, p.code)).people.find((x) => x.name === "Leo")!;
  expect([leo.answers, leo.starts]).toEqual([{ [SET]: 2 }, [1110]]);
});

test("someone who had said no, or was free for only a part of it, can come after all", async ({ browser, request }) => {
  const p = await plan(request, "改主意", { days, people: { Steve: on(days, "eve:4"), 阿May: on(days, "noon:1"), 老王: on(days, "eve:4 noon:2") }, host: "Steve" });
  // 老王 is free till eight that evening, and the time that's set is seven to ten
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys["老王"] }, data: { id: (await stateOf(request, p.code)).people[2].id, name: "老王", answers: on(days, "eve:4 noon:2"), times: { [SET]: [1080, 1200] } } });
  await act(request, p, { do: "settle", slot: SET, from: 1140, to: 1320 });
  const [may, wang] = [await open(browser, p, "阿May"), await open(browser, p, "老王")];
  await expect(who(may)).toContainText("3 个人里 1 个有空");
  for (const page of [may, wang]) {
    await expect(main(page)).toHaveText("我又能来了");
    await main(page).click();
    await expect(main(page)).toHaveText("加到日历");
  }
  await expect(who(may)).toContainText("3 个人都能来");
  const people = (await stateOf(request, p.code)).people;
  expect(people[1].answers, "what May said about the other times stays").toEqual({ ...on(days, "noon:1"), [SET]: 2 });
  expect(people[2].times?.[SET] ?? null).toBeNull();
});

test("my answer to one time, changed on its sheet, before it's set and after", async ({ browser, request }) => {
  const p = await plan(request, "来不来", { days, people: { Steve: on(days, "eve:4"), 阿May: on(days, "eve:4") }, host: "Steve" });
  const may = await open(browser, p, "阿May");
  await expect(hero(may).locator(".hero-who")).toHaveText("2 个人都能来");
  const answers = () => sheet(may).getByRole("group", { name: "你呢？" }).getByRole("button");
  await slot(may, days[2], "noon").click();
  await expect(answers()).toHaveText(["有空", "尽量来", "没空"]);
  await expect(answers().nth(2)).toHaveAttribute("aria-pressed", "true");
  await answers().nth(1).click();
  await expect(answers().nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(sheet(may).locator(".slot-group")).toContainText(["尽量来 1"]);
  await closeSheet(may);
  await expect.poll(async () => (await stateOf(request, p.code)).people[1].answers).toEqual({ [SET]: 2, [`${days[2]}:noon`]: 1 });

  // plans change: off the ticket's own list
  await act(request, p, { do: "settle", slot: SET });
  await expect(main(may)).toHaveText("加到日历");
  await who(may).click();
  await answers().nth(2).click();
  await closeSheet(may);
  await expect(who(may)).toContainText("2 个人里 1 个有空");
  await expect(main(may)).toHaveText("我又能来了");

  // someone who has never answered is asked on the ticket, not on a sheet
  const stranger = await open(browser, p);
  await who(stranger).click();
  await expect(sheet(stranger).locator(".names")).toHaveCount(2);
  await expect(sheet(stranger).locator(".seg")).toHaveCount(0);
});

test("no signal while saying so: the sheet says it isn't saved yet, keeps trying, and gets through by itself", async ({ browser, request }) => {
  const p = await plan(request, "没信号", { days, people: { Steve: on(days, "eve:4") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: SET });
  const late = await open(browser, p);
  await late.route("**/when/api/e/*/me", (route) => route.abort());
  await main(late).click();
  await sheet(late).locator("input").fill("Leo");
  await sheet(late).getByRole("button", { name: "入座" }).click();
  await expect(sheet(late).getByRole("alert")).toHaveText("没存上，会自动再试");
  await expect(sheet(late).getByRole("button", { name: "入座" })).toBeEnabled();
  await late.unroute("**/when/api/e/*/me");
  // the sheet goes by itself once it's through
  await expect(sheet(late)).toHaveCount(0, { timeout: 15_000 });
  await expect(who(late)).toContainText("2 个人都能来");
});

test("a gathering that's been and gone asks nobody to come", async ({ browser, request }) => {
  const p = await plan(request, "已经聚过", { days, people: { Steve: on(days, "eve:4") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: SET });
  const late = await open(browser, p);
  await expect(main(late)).toHaveText("我也来");
  await late.clock.install({ time: new Date(`${days[5]}T20:00:00Z`) });
  await late.reload();
  await expect(main(late)).toHaveText("再约一次");
});
