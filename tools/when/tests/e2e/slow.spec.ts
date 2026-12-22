// On a phone, an answer from the server is a tenth of a second away or more, and a quick thumb is
// quicker: what was tapped shows at once, and a second tap builds on the first (2026-12-22).
import { expect, test, type Page } from "@playwright/test";
import { act, ahead, closePhones, on, open, plan, sheet, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const LATE_MS = 700;
/** What this phone sends from now on takes a while to get there. */
const slow = (page: Page) => page.route(/\/api\/e\/[a-z0-9]+\/(start|host)$/, async (route) => (await new Promise((go) => setTimeout(go, LATE_MS)), await route.continue()));

test("two start times tapped before the server has answered: both show at once, and both stay", async ({ browser, request }) => {
  const p = await plan(request, "吃火锅", { days, people: { Steve: on(days, "eve:1"), 甲: on(days, "eve:1") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${days[1]}:eve` });
  await act(request, p, { do: "starts", times: [1080, 1110, 1140] });
  const guest = await open(browser, p, "甲");
  const times = guest.locator(".starts-times button");
  await expect(times).toHaveText(["18:00", "18:30", "19:00"]);
  await slow(guest);
  await times.nth(1).click();
  await times.nth(2).click();
  await expect(times, "at once").toHaveText(["18:00", "18:301", "19:001"], { timeout: LATE_MS / 2 });
  const votes = async () => (await stateOf(request, p.code)).people.find((x) => x.name === "甲")?.starts;
  await expect.poll(votes).toEqual([1110, 1140]);
  // one taken back while the last is on its way
  await times.nth(0).click();
  await times.nth(1).click();
  await expect.poll(votes).toEqual([1080, 1140]);
  await guest.waitForTimeout(LATE_MS);
  await expect(times).toHaveText(["18:001", "18:30", "19:001"]);
});

test("the host's own changes show at once, and three quick taps are three", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  await act(request, p, { do: "edit", seats: 5 });
  const host = await open(browser, p, "host");
  const auto = host.getByRole("switch");
  await expect(auto).toHaveAttribute("aria-checked", "false");
  await slow(host);
  await auto.click();
  await expect(auto).toHaveAttribute("aria-checked", "true", { timeout: LATE_MS / 2 });
  await host.getByRole("button", { name: "管理" }).click();
  const more = sheet(host).getByRole("button", { name: "多一个" });
  for (let i = 0; i < 3; i++) await more.click();
  const shown = sheet(host).locator(".stepper output");
  await expect(shown).toHaveText("4", { timeout: LATE_MS / 2 });
  // and it doesn't count back while the server hears of them one after another
  const seen: string[] = [];
  await expect.poll(async () => (seen.push((await shown.textContent())!), (await stateOf(request, p.code)).minPeople), { intervals: [100] }).toBe(4);
  await host.waitForTimeout(300);
  expect(new Set(seen)).toEqual(new Set(["4"]));
  await expect(shown).toHaveText("4");
  expect(await stateOf(request, p.code)).toMatchObject({ auto: true, seats: 5, minPeople: 4 });
});
