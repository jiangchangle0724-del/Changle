// A time to the minute (Steve, 2026-11-14): someone free for only part of a period drags its line or
// types the times; the best time is then the stretch the most can make, and that is what gets set,
// in the calendar too. A host can adjust it afterwards.
import { expect, test, type Page } from "@playwright/test";
import { ahead, calendarFile, closePhones, done, edit, hero, on, open, plan, said, sheet, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

/** The sheet for a time's minutes: the two fields, the line's handles, what it reads. */
const time = (page: Page) => ({
  from: page.locator(".time-fields input").first(),
  to: page.locator(".time-fields input").nth(1),
  start: page.locator('.timeline-handle[data-end="from"]'),
  end: page.locator('.timeline-handle[data-end="to"]'),
  reads: page.locator(".time-now"),
  done: page.locator(".sheet-foot .btn"),
});
/** Type a time into a time field, as a phone's picker leaves it. */
async function type(field: ReturnType<typeof time>["from"], value: string) {
  await field.fill(value);
  await field.dispatchEvent("change");
}
const days = ahead(7);

test("part of an evening: by keys, by dragging, by typing; kept, shown, and the time that gets set", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: {}, 阿May: {} }, host: "Steve" });
  const host = await open(browser, p, "host");
  await edit(host);

  // a tap is all of the evening, and the bar offers its hours
  await slot(host, days[1], "eve").click();
  await said(host).getByRole("button", { name: "只有几点到几点？" }).click();
  const s = time(host);
  await expect(sheet(host).locator(".hint").first()).toContainText("这一段是 18:00–24:00");
  await expect(s.from).toHaveValue("18:00");
  await expect(s.to).toHaveValue("23:59");
  await expect(sheet(host).locator('.seg button[aria-pressed="true"]')).toHaveText("有空");

  // the start by keys: an hour and a half later, then a minute at a time (Home: back to the start)
  await s.start.click();
  await host.keyboard.press("Home");
  await expect(s.reads).toHaveText("18:00–24:00");
  for (let i = 0; i < 6; i++) await host.keyboard.press("PageUp");
  await expect(s.reads).toHaveText("19:30–24:00");
  await host.keyboard.press("ArrowRight");
  await expect(s.start).toHaveAttribute("aria-valuetext", "19:31");
  await host.keyboard.press("ArrowLeft");
  // the end by dragging: toward the start it stops half an hour after it
  const track = (await host.locator(".timeline-track").boundingBox())!;
  const y = track.y + track.height / 2;
  await host.mouse.move(track.x + track.width - 1, y);
  await host.mouse.down();
  await host.mouse.move(track.x + 10, y, { steps: 6 });
  await host.mouse.up();
  await expect(s.reads).toHaveText("19:30–20:00");
  // and back out to about two thirds of the way along: the minute follows the finger
  await host.mouse.move(track.x + track.width * 0.3, y);
  await host.mouse.down();
  await host.mouse.move(track.x + track.width * 0.7, y, { steps: 6 });
  await host.mouse.up();
  const dragged = Number((await s.end.getAttribute("aria-valuenow"))!);
  expect(Math.abs(dragged - (1080 + 0.7 * 359))).toBeLessThanOrEqual(3);
  // "all of it" puts the whole evening back; then the times typed
  await sheet(host).getByRole("button", { name: "整段都行" }).click();
  await expect(s.reads).toHaveText("18:00–24:00");
  await type(s.from, "19:30");
  await type(s.to, "22:15");
  await s.done.click();
  await expect.poll(async () => (await stateOf(request, p.code)).people.find((x) => x.name === "Steve")?.times).toEqual({ [`${days[1]}:eve`]: [1170, 1335] });
  // the cell shows its part, with the two times on it, and says it
  await expect(slot(host, days[1], "eve").locator(".paint small")).toHaveText("19:3022:15");
  await expect(slot(host, days[1], "eve")).toHaveAccessibleName(/晚上 19:30–22:15: 有空$/);

  // someone else can stay until half past eight
  const guest = await open(browser, p, "阿May");
  await edit(guest);
  await slot(guest, days[1], "eve").click();
  await said(guest).getByRole("button", { name: "只有几点到几点？" }).click();
  await type(time(guest).to, "20:30");
  await expect(time(guest).reads).toHaveText("18:00–20:30");
  await time(guest).done.click();
  await done(guest).click();

  // the best time is when both can meet, to the minute, and that is what gets set
  await done(host).click();
  await expect(hero(host).locator(".hero-date")).toContainText("19:30–20:30");
  await expect(hero(host).locator(".hero-who")).toHaveText("2 个人都能来");
  await slot(host, days[1], "eve").click();
  await expect(sheet(host).locator(".slot-meet")).toContainText("19:30–20:30");
  await expect(sheet(host).locator(".names li", { hasText: "Steve" })).toContainText("19:30–22:15");
  await expect(sheet(host).locator(".names li", { hasText: "阿May" })).toContainText("18:00–20:30");
  await sheet(host).getByRole("button", { name: "就定这个" }).click();
  for (const page of [host, guest]) await expect(page.locator(".ticket-hours")).toHaveText("19:30–20:30");
  // (Vancouver is UTC−7 all year)
  expect(await (await request.get(calendarFile(p.code))).text()).toMatch(/DTSTART:\d{8}T023000Z\r\nDTEND:\d{8}T033000Z\r\n/);
  await host.getByRole("button", { name: "去哪吃" }).click();
  await expect(sheet(host).locator("a")).toHaveAttribute("href", /&time=19%3A30&/);
  await host.keyboard.press("Escape");

  // the host moves it: earlier than Steve can come, and the sheet says so before it's set
  await host.getByRole("button", { name: "改几点到几点" }).click();
  await type(time(host).from, "19:00");
  await expect(sheet(host).locator(".hint[aria-live]")).toHaveText("这个时间：2 个人里 1 个有空");
  await sheet(host).getByRole("button", { name: "就定这个时间" }).click();
  for (const page of [host, guest]) await expect(page.locator(".ticket-hours")).toHaveText("19:00–20:30");
  await expect(host.locator(".ticket-who")).toContainText("2 个人里 1 个有空");
  // in English the hours say which half of the day they're in, once
  await host.click(".bar-lang");
  await expect(host.locator(".ticket-hours")).toHaveText("7–8:30 pm");
});

test("the same hours on my other evenings; not free drops them; the server keeps only times inside the period", async ({ browser, request }) => {
  const p = await plan(request, "桌游", { days, people: { Steve: on(days, "eve:0-6") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await edit(host);
  // off and on again: the bar offers the hours of what was just tapped
  await slot(host, days[0], "eve").click();
  await slot(host, days[0], "eve").click();
  await said(host).getByRole("button", { name: "只有几点到几点？" }).click();
  await type(time(host).from, "20:00");
  await type(time(host).to, "22:00");
  await sheet(host).locator(".seg").getByRole("button", { name: "尽量来" }).click();
  await sheet(host).getByRole("button", { name: "别的几天也这样" }).click();
  await expect(host.locator(".toast")).toContainText("改好了 6 格");
  await time(host).done.click();
  for (const i of [0, 3, 6]) {
    await expect(slot(host, days[i], "eve")).toHaveAttribute("data-mine", "maybe");
    await expect(slot(host, days[i], "eve")).toHaveAccessibleName(/20:00–22:00/);
  }
  await expect.poll(async () => Object.keys((await stateOf(request, p.code)).people[0].times ?? {}).length).toBe(7);
  // taken off, its hours go with it
  await host.getByRole("radio", { name: "尽量来" }).click();
  await slot(host, days[5], "eve").click();
  await expect(slot(host, days[5], "eve")).toHaveAttribute("data-mine", "no");
  await expect.poll(async () => (await stateOf(request, p.code)).people[0].times?.[`${days[5]}:eve`]).toBeUndefined();

  // the server keeps only times inside the period, for slots answered, half an hour or more
  const me = (await stateOf(request, p.code)).people[0].id;
  const answers = { [`${days[0]}:eve`]: 2, [`${days[0]}:noon`]: 2 };
  const times = { [`${days[0]}:eve`]: [17 * 60, 19 * 60], [`${days[0]}:noon`]: [12 * 60, 12 * 60 + 10], [`${days[0]}:dawn`]: [60, 120] };
  const kept = await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.host }, data: { id: me, name: "Steve", answers, times } });
  expect(kept.status()).toBe(200);
  const row = (await kept.json()).state.people[0];
  expect(row.answers).toEqual(answers);
  expect(row.times).toBeUndefined();
});
