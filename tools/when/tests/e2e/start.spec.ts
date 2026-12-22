// 几点开始, the second of two steps (2026-11-20): once the time is set, the host asks what time to
// start, everyone taps the times that suit them on the ticket, and the host sets one, which the
// ticket and the words for the group chat then say.
import { expect, test, type Page } from "@playwright/test";
import { act, ahead, closePhones, closeSheet, on, open, plan, sheet, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const ticket = (page: Page) => page.locator(".ticket-card");
const times = (page: Page) => page.locator(".starts-times button");
const set = (page: Page) => page.locator(".starts-host .btn");
const pick = (page: Page, time: string) => sheet(page).locator(".starts-pick button", { hasText: time });

test("the host asks what time to start, everyone says on the ticket, the host sets it", async ({ browser, request }) => {
  const p = await plan(request, "吃火锅", { days, people: { Steve: on(days, "eve:1"), 甲: on(days, "eve:1") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${days[1]}:eve` });
  const host = await open(browser, p, "host");
  const guest = await open(browser, p, "甲");
  await expect(guest.getByRole("button", { name: "几点开始" }), "only the host asks").toHaveCount(0);
  // the guest is reading further down the page
  await guest.evaluate(() => scrollTo(0, 600));

  // the host picks the times: the first three half hours of the evening are offered first
  await host.getByRole("button", { name: "几点开始" }).click();
  const on3 = sheet(host).locator('.starts-pick button[aria-pressed="true"]');
  await expect(on3).toHaveText(["18:00", "18:30", "19:00"]);
  const ask = sheet(host).getByRole("button", { name: "问大家" });
  await pick(host, "19:00").click();
  await expect(ask).toBeEnabled();
  await pick(host, "18:00").click();
  await expect(sheet(host)).toContainText("挑了 1 个");
  await expect(ask, "one time is no question").toBeDisabled();
  await pick(host, "18:00").click();
  await pick(host, "19:00").click();
  await ask.click();

  // the host is taken up to the ticket the question is on now, and offered to tell the group, with the times in the words
  const top = (page: Page) => expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await top(host);
  await host.locator(".toast").getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).locator(".words-text")).toContainText("几点开始：18:00、18:30、19:00？点你可以的。");
  await closeSheet(host);
  // and the guest is told, with a way up to it
  await expect(guest.locator(".toast")).toContainText("几点开始？来点你可以的");
  await guest.locator(".toast").getByRole("button", { name: "看看" }).click();
  await top(guest);

  // everyone sees the times; someone who hasn't answered is asked to do that first
  await expect(times(guest)).toHaveText(["18:00", "18:30", "19:00"]);
  await expect(set(host)).toHaveText("还没人点");
  await expect(set(host)).toBeDisabled();
  const stranger = await open(browser, p);
  await expect(ticket(stranger)).toBeVisible();
  await expect(times(stranger).first()).toBeDisabled();
  await expect(stranger.locator(".starts-note")).toHaveText("先填你的时间，就能点");

  await times(guest).nth(1).click();
  await times(guest).nth(2).click();
  await times(host).nth(1).click();
  await expect(times(host)).toHaveText(["18:00", "18:302", "19:001"]);
  await expect(times(guest).nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(times(host).nth(1)).toHaveAccessibleName("18:30，2 个人可以");

  // the host sets the one most people tapped: the ticket says when it starts, and so do the words
  await expect(set(host)).toHaveText("定在 18:30 开始");
  await set(host).click();
  for (const page of [host, guest]) {
    await expect(ticket(page)).toContainText("18:30 开始");
    await expect(page.locator(".starts")).toHaveCount(0);
  }
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).locator(".words-text")).toContainText("18:30 开始");
  await closeSheet(host);
  await host.click(".bar-lang");
  await expect(ticket(host)).toContainText("from 6:30 pm");
});

test("the host can change the times asked about, or stop asking", async ({ browser, request }) => {
  const p = await plan(request, "改选项", { days, people: { Steve: on(days, "eve:1") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${days[1]}:eve` });
  const host = await open(browser, p, "host");
  await host.getByRole("button", { name: "几点开始" }).click();
  await sheet(host).getByRole("button", { name: "问大家" }).click();
  await times(host).first().click();
  await expect(set(host)).toHaveText("定在 18:00 开始");

  await host.getByRole("button", { name: "改时间选项" }).click();
  await expect(sheet(host).locator('.starts-pick button[aria-pressed="true"]')).toHaveText(["18:00", "18:30", "19:00"]);
  await pick(host, "18:00").click();
  await pick(host, "20:00").click();
  await sheet(host).getByRole("button", { name: "问大家" }).click();
  await expect(times(host)).toHaveText(["18:30", "19:00", "20:00"]);
  await expect(set(host), "a vote for a time no longer asked about is gone").toHaveText("还没人点");

  await host.getByRole("button", { name: "改时间选项" }).click();
  await sheet(host).getByRole("button", { name: "不问了" }).click();
  await expect(host.locator(".starts")).toHaveCount(0);
  await expect(host.getByRole("button", { name: "几点开始" })).toBeVisible();
  expect((await stateOf(request, p.code)).starts).toEqual([]);
});
