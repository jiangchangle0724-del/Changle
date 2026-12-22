// 只看几个人 (2026-11-29): tapping names over everyone's grid makes it count only those people; the
// best time still counts everyone. The host's tap on a name opens that person instead.
import { expect, test } from "@playwright/test";
import { ahead, closePhones, hero, on, open, plan, sheet, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const people = { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0,1"), 小王: on(days, "eve:1") };

test("the grid counts only the people picked, and goes back to everyone", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people, host: "Steve" });
  const page = await open(browser, p, "小王");
  const person = (name: string) => page.locator(".person", { hasText: name });
  await expect(slot(page, days[0], "eve")).toHaveText("2");
  await expect(slot(page, days[1], "eve")).toHaveText("2");
  await expect(page.locator(".grid-all [data-best]")).toHaveCount(1);

  await person("阿May").click();
  await expect(person("阿May")).toHaveAttribute("aria-pressed", "true");
  await expect(person("Steve")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".grid-all ~ .hint, .all > .hint").last()).toHaveText("只算 阿May 的时间。");
  await expect(slot(page, days[0], "eve")).toHaveText("1");
  await expect(slot(page, days[0], "eve")).toHaveAccessibleName(/1 个人里 1 个有空$/);
  await expect(page.locator(".grid-all [data-best]"), "the best is everyone's, so no star while some are picked").toHaveCount(0);
  await expect(hero(page).locator(".hero-who")).toHaveText("3 个人里 2 个有空");

  await person("小王").click();
  await expect(slot(page, days[0], "eve")).toHaveText("1");
  await expect(slot(page, days[1], "eve")).toHaveText("2");
  await expect(slot(page, days[1], "eve")).toHaveAttribute("data-full", "");
  // back to everyone: by its button, or by letting the last name go
  await page.getByRole("button", { name: "看大家的" }).click();
  await expect(slot(page, days[0], "eve")).toHaveText("2");
  await expect(person("阿May")).not.toHaveAttribute("aria-pressed");
  await page.click(".bar-lang");
  await person("Steve").click();
  await expect(page.locator(".all > .hint").last()).toHaveText("Counting only Steve.");
  await person("Steve").click();
  await expect(page.locator(".grid-all [data-best]")).toHaveCount(1);
});

test("the host taps a name: only their times, must be there, or out", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people, host: "Steve" });
  const host = await open(browser, p, "host");
  await host.locator(".person", { hasText: "小王" }).click();
  await expect(sheet(host).locator("h2")).toHaveText("小王");
  await expect(sheet(host).locator(".person-line")).toContainText("填了 1 格");
  await sheet(host).getByRole("button", { name: "只看 小王 的时间" }).click();
  await expect(slot(host, days[0], "eve")).toHaveText("");
  await expect(slot(host, days[1], "eve")).toHaveText("1");
  await host.getByRole("button", { name: "看大家的" }).click();

  await host.locator(".person", { hasText: "小王" }).click();
  await sheet(host).getByRole("button", { name: "少了 TA 不行" }).click();
  await expect(host.locator(".person", { hasText: "小王" })).toContainText("必到");
  await expect(host.locator("svg.table .seat-must")).toHaveCount(1);
  // the other evening isn't suggested without them, and says why
  await slot(host, days[0], "eve").click();
  await expect(sheet(host).locator(".note")).toHaveText("必到的人里有人来不了，所以不推荐。");
  await host.keyboard.press("Escape");
  await expect(sheet(host)).toHaveCount(0);

  // taking someone out asks first
  await host.locator(".person", { hasText: "阿May" }).click();
  await sheet(host).getByRole("button", { name: "删掉" }).click();
  await expect(sheet(host).locator(".confirm")).toContainText("确定删掉 阿May 填的吗？");
  await sheet(host).getByRole("button", { name: "取消" }).click();
  await sheet(host).getByRole("button", { name: "删掉" }).click();
  await sheet(host).locator(".btn-danger").click();
  await expect(host.locator(".person")).toHaveCount(2);
  expect((await stateOf(request, p.code)).people.map((x) => x.name)).toEqual(["Steve", "小王"]);
});
