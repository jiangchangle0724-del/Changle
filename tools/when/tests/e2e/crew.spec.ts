// 同一帮人再约 (2026-11-19): a host's phone remembers the people of a gathering it hosts, and brings them
// along next time: under more options on the home page, in the list's sheet, and from the old
// gathering's own "do it again".
import { expect, test } from "@playwright/test";
import { act, ahead, closePhones, manage, on, open, plan, sheet, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("the same people again: chosen on the home page, or brought into the list", async ({ browser, request }) => {
  const days = ahead(7);
  // the list, and someone not on it who answered too
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 老李: on(days, "eve:1") }, host: "Steve", invited: ["阿May", "小王"] });
  const host = await open(browser, p, "host");
  await expect(host.locator(".missing")).toContainText("还差 2 个：阿May、小王");

  // next time: that gathering's people are offered (the list, then who else answered; not the host)
  await host.goto("/when/");
  await host.getByRole("button", { name: "更多选项" }).click();
  const chips = sheet(host).locator('[aria-labelledby="crew-label"] .chip');
  await expect(chips).toHaveText(["不是", "周末火锅（3 人）"]);
  await expect(chips.first()).toHaveAttribute("aria-pressed", "true");
  await chips.nth(1).click();
  await expect(sheet(host).locator(".hint").last()).toHaveText("阿May、小王、老李");
  await sheet(host).getByRole("button", { name: "好了" }).click();
  await expect(host.locator(".home-more .chip").last()).toHaveText("叫上次那 3 个人");
  await host.locator('input[name="title"]').fill("再吃一次");
  await host.getByRole("button", { name: "发给朋友" }).click();
  await expect(sheet(host).locator("h2")).toHaveText("桌子摆好了");
  expect((await stateOf(request, host.url().split("/").pop()!)).invited).toEqual(["阿May", "小王", "老李"]);

  // a third, made without it: the list's sheet brings it in, onto a name already typed
  const third = await plan(request, "唱K", { days, people: { Steve: on(days, "eve:2") }, host: "Steve" });
  await host.evaluate(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [third.code, third.host] as const);
  await host.goto(third.url);
  await manage(host, /^要请谁/);
  await sheet(host).locator("textarea").fill("Tom、阿may");
  await sheet(host).getByRole("button", { name: "再吃一次（3 人）" }).click();
  await expect(sheet(host).locator("textarea")).toHaveValue("Tom\n阿may\n小王\n老李");
  await sheet(host).getByRole("button", { name: "存好" }).click();
  await expect(host.locator(".missing")).toContainText("还差 4 个：Tom、阿may、小王、老李");
});

test("a gathering that has been: its page offers to do it again, with its title and its people", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${days[0]}:eve` });
  const host = await open(browser, p, "host");
  await expect(host.locator(".ticket-tag")).toHaveText("定了");
  // three days on, by the phone's clock
  await host.clock.install({ time: Date.now() + 3 * 86_400_000 });
  await host.reload();
  await expect(host.locator(".ticket-tag")).toHaveText("聚过了");
  await expect(host.getByRole("link", { name: "加到日历" })).toHaveCount(0);
  await expect(host.locator(".next")).toHaveCount(0);
  await host.getByRole("link", { name: "再约一次" }).click();
  await expect(host.locator('input[name="title"]')).toHaveValue("周末火锅");
  await expect(host.locator(".home-more .chip").last()).toHaveText("叫上次那 1 个人");
  await expect(host.locator('.wheel-dish[aria-pressed="true"]')).toHaveAccessibleName("吃火锅");
});
