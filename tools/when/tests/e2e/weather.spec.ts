// 天气 (2026-11-18): the best times over the table, the ticket and a time's sheet say the weather
// where the forecast reaches, with where it comes from; the words for the group and the ticket's
// picture say it too (2026-11-20). Each page here is given its own forecast (under test the server
// gives none).
import { expect, test, type Page } from "@playwright/test";
import type { Forecast } from "../../src/engine";
import { ahead, closePhones, closeSheet, day, hero, on, open, phone, plan, sheet, slot } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

/** Tomorrow night: showers, with no chance given (so likely); the night after: clear, and that day partly cloudy. */
const forecast = (): Forecast => ({
  at: Date.now(),
  hours: [],
  periods: [
    { day: day(1), night: true, icon: 12, chance: null, temp: 4 },
    { day: day(2), night: false, icon: 2, chance: null, temp: 9 },
    { day: day(2), night: true, icon: 30, chance: null, temp: 2 },
  ],
});
/** A phone that is given a forecast, with a gathering open. */
async function opened(...[browser, p, who]: Parameters<typeof open>): Promise<Page> {
  const page = await phone(browser);
  await page.route("**/when/api/weather", (route) => route.fulfill({ json: forecast() }));
  await page.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, who === "host" ? p.host : p.keys[who!]] as const);
  await page.goto(p.url);
  return page;
}

test("the best times, a time's sheet and the ticket say the weather, with its source", async ({ browser, request }) => {
  const p = await plan(request, "看天气", { days, people: { Steve: on(days, "eve:0,1"), 阿May: on(days, "eve:0,1") }, host: "Steve" });
  const host = await opened(browser, p, "host");
  await expect(hero(host).locator(".wx")).toHaveText("有雨 · 最低 4°，适合室内");
  await expect(hero(host).locator(".wx svg")).toBeVisible();
  await expect(host.locator(".wx-credit")).toContainText("天气数据来源：加拿大环境与气候变化部");
  await expect(host.locator(".wx-credit a")).toHaveAttribute("href", "https://eccc-msc.github.io/open-data/licence/readme_en/");
  // the second best, one swipe on
  await host.locator(".hero-dot").nth(1).click();
  await expect(hero(host).locator(".wx")).toHaveText("晴 · 最低 2°");

  // a time nobody has answered, in its sheet
  await slot(host, days[1], "afternoon").click();
  await expect(sheet(host).locator(".wx")).toHaveText("多云 · 最高 9°");
  await closeSheet(host);

  // set tomorrow evening: the ticket says it, in either language
  await host.locator(".hero-dot").nth(0).click();
  await expect(hero(host).locator(".wx")).toHaveText("有雨 · 最低 4°，适合室内");
  await host.getByRole("button", { name: /^就定/ }).click();
  await expect(host.locator(".ticket .wx")).toHaveText("有雨 · 最低 4°，适合室内");
  await expect(host.locator(".wx-credit")).toHaveCount(1);
  // and the words for the group, on a line of their own over the link, and the picture
  await host.getByRole("button", { name: "发到群里" }).click();
  const words = sheet(host).locator(".words-text");
  await expect(words).toContainText("\n天气预报：有雨 · 最低 4°，适合室内\nhttp");
  await sheet(host).getByRole("button", { name: "存成图片" }).click();
  await expect(host.locator("img.share-img")).toHaveAttribute("alt", /有雨 · 最低 4°，适合室内，带二维码$/);
  await closeSheet(host);
  await host.click(".bar-lang");
  await expect(host.locator(".ticket .wx")).toHaveText("Rain · low 4°, better indoors");
  await expect(host.locator(".wx-credit")).toContainText("Data Source: Environment and Climate Change Canada");
  await expect(host.locator(".wx-credit a")).toHaveText("Licence");
});

test("a forecast that comes in late moves nothing: its line was kept free", async ({ browser, request }) => {
  const p = await plan(request, "看天气", { days, people: { Steve: on(days, "eve:0,1"), 阿May: on(days, "eve:0,1") }, host: "Steve" });
  const host = await phone(browser);
  let send!: () => void;
  const sent = new Promise<void>((go) => (send = go));
  await host.route("**/when/api/weather", async (route) => (await sent, route.fulfill({ json: forecast() })));
  await host.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.host] as const);
  await host.goto(p.url);
  const table = host.locator("svg.table");
  await expect(hero(host)).toContainText("2 个人都能来");
  await expect(host.locator(".wx")).toHaveCount(0);
  const before = await table.boundingBox();
  send();
  await expect(hero(host).locator(".wx")).toHaveText("有雨 · 最低 4°，适合室内");
  expect(await table.boundingBox()).toEqual(before);
});

test("nothing about the weather where the forecast doesn't reach, and no asking when every day is weeks off", async ({ browser, request }) => {
  const far = [day(20), day(21)];
  const p = await plan(request, "三周以后", { days: far, people: { Steve: on(far, "eve:0"), 阿May: on(far, "eve:0") }, host: "Steve" });
  const host = await phone(browser);
  let asked = 0;
  await host.route("**/when/api/weather", (route) => {
    asked += 1;
    return route.fulfill({ json: forecast() });
  });
  await host.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.host] as const);
  await host.goto(p.url);
  await expect(hero(host)).toContainText("2 个人都能来");
  await expect(host.locator(".wx, .wx-credit")).toHaveCount(0);
  await host.getByRole("button", { name: /^就定/ }).click();
  await expect(host.locator(".ticket")).toBeVisible();
  await expect(host.locator(".wx, .wx-credit")).toHaveCount(0);
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).locator(".words-text")).not.toContainText("天气");
  expect(asked).toBe(0);
});
