// 视频聊天 on the home page's own turntable: the phone in front asks where everybody is, and the call
// is made with those cities (engine/places.ts, ui/Cities.tsx). What becomes of it after that is in
// call.spec.ts, which starts from the world clock.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addDays, awakeHours, callDays, dayPicks, vancouverDay } from "../../src/engine";
import { closePhones, closeSheet, fits, phone, sheet, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const today = vancouverDay(Date.now());
const [weekend, , two] = dayPicks(today);
const HERE = { timezoneId: "America/Vancouver", reducedMotion: "reduce" } as const;
const dish = (page: Page, name: string) => page.locator(".wheel").getByRole("button", { name, exact: true });
const front = (page: Page) => page.locator('.wheel-dish[aria-pressed="true"]');
const line = (page: Page) => page.locator(".home-places");
const send = (page: Page) => page.locator(".home-go .btn");
const title = (page: Page) => page.locator('input[name="title"]');
/** A city in the sheet, by its whole name (the first, where the list has it twice). */
const city = (page: Page, name: string) => sheet(page).getByRole("button", { name, exact: true }).first();
const cities = (page: Page) => sheet(page).locator(".city-list:not([data-away]) .chips").first().locator(".chip");
const go = (page: Page) => sheet(page).locator(".sheet-foot .btn");
const field = (page: Page) => sheet(page).locator("input");
const plates = (page: Page) => page.locator('.cal-day[aria-pressed="true"]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.day));
const home = async (browser: Browser, options: Parameters<typeof phone>[1] = {}) => {
  const page = await phone(browser, { ...HERE, ...options });
  await page.goto("/when/");
  return page;
};
/** On to the gathering's own page, and what it was made of. */
const made = async (page: Page) => {
  await page.waitForURL(/\/when\/[a-z0-9]{8}$/);
  return stateOf(page.request, new URL(page.url()).pathname.split("/").pop()!);
};

test("the phone, tapped, asks where everybody is; the hours change with every city, and the call is made with them", async ({ browser }) => {
  const page = await home(browser);
  await expect(line(page)).toHaveCount(0);
  await dish(page, "视频聊天").click();
  await expect(sheet(page)).toContainText("大家都在哪？");
  await expect(title(page)).toHaveValue("视频聊天");
  // this phone's own city is in it already, and isn't there to be tapped away
  await expect(cities(page).first()).toHaveText(/^温哥华\s*你这边$/);
  await expect(city(page, "温哥华")).toHaveCount(0);
  await expect(go(page)).toHaveText("大家都在温哥华");
  const says = sheet(page).locator(".city-day .hint");
  await expect(says).toHaveText("点一个城市，看大家什么时候都醒着");
  await city(page, "中国").click();
  await expect(city(page, "中国")).toHaveAttribute("aria-pressed", "true");
  await expect(sheet(page).locator("h2 small")).toHaveText("温哥华、中国");
  await expect(says).toHaveText("你这边 7–8 点、16–23 点，大家都醒着");
  await expect(sheet(page).locator(".city-strip i")).toHaveCount(2);
  // with London too there's hardly an hour, and with Tokyo and Paris none; one of them away again, there is
  await city(page, "伦敦").click();
  await expect(says).toHaveText("你这边 7–8 点，大家都醒着");
  await city(page, "东京").click();
  await expect(says).toHaveText("没有大家都醒着的时候，得有人早起或晚睡");
  await city(page, "东京").click();
  await city(page, "伦敦").click();
  await expect(go(page)).toHaveText("好了");
  await go(page).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(line(page)).toContainText("温哥华、中国");
  // the days are as they were; and instead of two weeks, a week that is nobody's eighth day
  expect(await plates(page)).toEqual(weekend.days);
  await expect(page.locator(".pick").last()).toHaveText("这几天");
  await page.locator(".pick").last().click();
  expect(await plates(page)).toEqual(callDays(["vancouver", "china"], today));
  await page.locator(".pick").first().click();
  await send(page).click();
  const state = await made(page);
  expect(state).toMatchObject({ title: "视频聊天", days: weekend.days, grain: "periods", places: ["vancouver", "china"], hours: awakeHours(["vancouver", "china"], weekend.days) });
  await expect(sheet(page)).toContainText("都是自己那边的时间");
});

test("turned to by hand it only asks in its line; sent like that, it asks first and then goes", async ({ browser }) => {
  const page = await home(browser);
  await front(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(front(page)).toHaveAccessibleName("视频聊天");
  await expect(line(page)).toContainText("大家都在哪？");
  await expect(sheet(page)).toHaveCount(0);
  // closed without a word, it asks again
  for (const _ of [1, 2]) {
    await send(page).click();
    await expect(sheet(page)).toContainText("大家都在哪？");
    await closeSheet(page);
  }
  await expect(line(page)).toContainText("大家都在哪？");
  await send(page).click();
  await city(page, "多伦多").click();
  await expect(go(page)).toHaveText("发给朋友");
  await go(page).click();
  expect((await made(page)).places).toEqual(["vancouver", "toronto"]);
});

test("everybody here: said once, it's a gathering like any other", async ({ browser }) => {
  const page = await home(browser);
  await dish(page, "视频聊天").click();
  await go(page).click();
  await expect(line(page)).toContainText("大家都在温哥华");
  await expect(page.locator(".pick").last()).toHaveText("两周都行");
  await send(page).click();
  const state = await made(page);
  expect(state.title).toBe("视频聊天");
  expect(state.places).toBeUndefined();
  expect(state.hours).toBeUndefined();
});

test("a city is found by its country or its province, over the keyboard's own button too, and stands first after that", async ({ browser }) => {
  const page = await home(browser);
  await dish(page, "视频聊天").click();
  // nothing in it is asked for before it's tapped: no keyboard comes up by itself
  await expect(field(page)).not.toBeFocused();
  await field(page).fill("四川");
  await expect(cities(page)).toHaveText(["成都"]);
  await city(page, "成都").click();
  await expect(field(page)).toHaveValue("");
  await expect(field(page)).not.toBeFocused();
  await expect(cities(page).nth(1)).toHaveText("成都");
  await expect(cities(page).nth(1)).toHaveAttribute("aria-pressed", "true");
  // the only one there is, by the button on the keyboard; the page's own form isn't sent by it
  await field(page).fill("japan");
  await field(page).press("Enter");
  await expect(sheet(page).locator("h2 small")).toHaveText("温哥华、成都、东京");
  await expect(cities(page).nth(1)).toHaveText("东京");
  // several: they're there to choose from, and the keyboard goes
  await field(page).fill("加拿大");
  await field(page).press("Enter");
  await expect(field(page)).not.toBeFocused();
  await expect(cities(page).first()).toHaveText(/温哥华\s*你这边/);
  await expect(city(page, "多伦多")).toHaveAttribute("aria-pressed", "false");
  await field(page).fill("火星");
  await expect(sheet(page).getByRole("status")).toHaveText("没有这个城市，选一个时间一样的大城市就行");
  await sheet(page).getByRole("button", { name: "清空" }).click();
  await expect(field(page)).toBeFocused();
  await expect(cities(page).nth(1)).toHaveText("东京");
  await expect(page).toHaveURL(/\/when\/$/);
});

test("every city is one tap further, under the world clock's headings; and twelve places are the most", async ({ browser }) => {
  const page = await home(browser);
  await dish(page, "视频聊天").click();
  await expect(sheet(page).getByRole("heading", { level: 3 })).toHaveCount(0);
  await sheet(page).getByRole("button", { name: "全部城市" }).click();
  await expect(sheet(page).getByRole("heading", { level: 3 })).toHaveCount(6);
  const europe = sheet(page).getByRole("group", { name: "欧洲" });
  await europe.getByRole("button", { name: "柏林", exact: true }).click();
  // (the same city in both lists is one city)
  await europe.getByRole("button", { name: "伦敦", exact: true }).click();
  await expect(city(page, "伦敦")).toHaveAttribute("aria-pressed", "true");
  for (const name of ["巴黎", "莫斯科", "马德里", "罗马", "雅典", "阿姆斯特丹", "伊斯坦布尔"]) await europe.getByRole("button", { name, exact: true }).click();
  for (const name of ["中国", "香港"]) await city(page, name).click();
  await expect(sheet(page).locator("h2 small")).toHaveText("温哥华、柏林、伦敦等 12 个地方");
  await expect(sheet(page)).toContainText("最多 12 个地方");
  await expect(city(page, "东京")).toBeDisabled();
  await city(page, "香港").click();
  await expect(city(page, "东京")).toBeEnabled();
  await fits(page);
});

test("the next call starts with the last one's cities; another dish has nothing to do with them", async ({ browser }) => {
  const page = await home(browser);
  await dish(page, "视频聊天").click();
  await city(page, "香港").click();
  await go(page).click();
  await send(page).click();
  await made(page);
  await page.goto("/when/");
  await expect(title(page)).toHaveValue("吃火锅");
  await expect(line(page)).toHaveCount(0);
  await dish(page, "视频聊天").click();
  await expect(line(page)).toContainText("温哥华、香港");
  await expect(sheet(page)).toHaveCount(0);
  // changed for this one
  await line(page).click();
  await expect(cities(page).nth(1)).toHaveText("香港");
  await city(page, "香港").click();
  await city(page, "台北").click();
  await go(page).click();
  await expect(line(page)).toContainText("温哥华、台北");
  // hot pot after all: no line, no cities; and the phone still has them when it comes round again
  await dish(page, "吃火锅").click();
  await expect(line(page)).toHaveCount(0);
  await dish(page, "视频聊天").click();
  await expect(line(page)).toContainText("温哥华、台北");
  await dish(page, "吃火锅").click();
  await send(page).click();
  expect((await made(page)).places).toBeUndefined();
});

test("a call with a name of its own is a call still; words that say so bring the phone, and take it away again", async ({ browser }) => {
  const page = await home(browser);
  await title(page).fill("周六跟爸妈视频");
  await expect(front(page)).toHaveAccessibleName("视频聊天");
  await expect(line(page)).toContainText("大家都在哪？");
  await expect(sheet(page)).toHaveCount(0);
  // (going out to film something is no call)
  await title(page).fill("周六去拍视频");
  await expect(front(page)).toHaveAccessibleName("自己写");
  await expect(line(page)).toHaveCount(0);
  await title(page).fill("周六跟爸妈吃饭");
  await expect(front(page)).toHaveAccessibleName("吃顿饭");
  await expect(line(page)).toHaveCount(0);
  // the cities picked for it, whatever it's called
  await dish(page, "视频聊天").click();
  await city(page, "中国").click();
  await go(page).click();
  await title(page).fill("跟爸妈聊天");
  await expect(front(page)).toHaveAccessibleName("视频聊天");
  await expect(line(page)).toContainText("温哥华、中国");
  await send(page).click();
  expect(await made(page)).toMatchObject({ title: "跟爸妈聊天", places: ["vancouver", "china"] });
  // and it has the phone on its plate wherever it goes: in a chat, and in this phone's list
  expect(await (await page.request.get(page.url())).text()).toContain("/when/share/call.jpg");
  const drawn = (plate: string) => page.locator(plate).first().evaluate((el) => el.innerHTML);
  const there = await drawn(".head-plate");
  await page.goto("/when/");
  const phoned = await drawn('.wheel-dish[aria-label="视频聊天"] .plate');
  expect(there).toBe(phoned);
  expect(await drawn(".mine .plate")).toBe(phoned);
});

test("the cities of this phone's world clock are first on offer, and those it brings can be changed here", async ({ browser }) => {
  const page = await phone(browser, HERE);
  await page.addInitScript(() => localStorage.setItem("changle.clock.cities", JSON.stringify(["vancouver", "cairo", "china", "atlantis"])));
  await page.goto("/when/?c=vancouver,china");
  const week = callDays(["vancouver", "china"], today);
  expect(week).toHaveLength(6);
  expect(await plates(page)).toEqual(week);
  await line(page).click();
  await expect(cities(page).nth(1)).toHaveText("中国");
  await expect(cities(page).nth(2)).toHaveText("开罗");
  await city(page, "中国").click();
  await city(page, "多伦多").click();
  await go(page).click();
  await expect(line(page)).toContainText("温哥华、多伦多");
  // the days found there go with the cities: seven of them now, since no morning is anybody's next day
  expect(await plates(page)).toEqual(callDays(["vancouver", "toronto"], today));
  await expect(page.locator('.pick[aria-pressed="true"]')).toHaveText("这几天");
  // (Toronto is two hours ahead in winter, and three in summer)
  await expect(page.locator(".home-awake")).toHaveText(/^你这边 7–2[01] 点，大家都醒着$/);
  // it's a call whatever it's called
  await title(page).fill("跨年吃火锅");
  await send(page).click();
  expect(await made(page)).toMatchObject({ title: "跨年吃火锅", places: ["vancouver", "toronto"] });
});

test("the cities it brought all taken off again: people who can meet choose what to do, on the turntable", async ({ browser }) => {
  const page = await phone(browser, HERE);
  await page.goto("/when/?c=vancouver,china");
  await expect(dish(page, "吃火锅")).toHaveCount(0);
  await line(page).click();
  await city(page, "中国").click();
  await expect(go(page)).toHaveText("大家都在温哥华");
  await go(page).click();
  await expect(front(page)).toHaveAccessibleName("视频聊天");
  await expect(page.locator(".home-awake")).toHaveCount(0);
  await expect(line(page)).toContainText("大家都在温哥华");
  await dish(page, "吃火锅").click();
  await expect(line(page)).toHaveCount(0);
  await send(page).click();
  const state = await made(page);
  expect([state.title, state.places]).toEqual(["吃火锅", undefined]);
});

test("a call that has been, made again: only the days are asked for, with the same cities", async ({ browser }) => {
  const page = await phone(browser, HERE);
  await page.addInitScript((day) => localStorage.setItem("when.recent", JSON.stringify([{ code: "zzzzzzzz", title: "跟爸妈聊天", mine: true, at: Date.now(), settled: day, seat: true, places: ["vancouver", "china"] }])), addDays(today, -1));
  await page.goto("/when/?again=zzzzzzzz");
  await expect(page.locator(".wheel-call")).toBeVisible();
  await expect(title(page)).toHaveValue("跟爸妈聊天");
  await expect(line(page)).toContainText("温哥华、中国");
  await expect(page.locator(".home-awake")).toHaveText("你这边 7–8 点、16–23 点，大家都醒着");
  await fits(page);
});

test("a phone somewhere else starts from its own city; one the list has no city for picks two", async ({ browser }) => {
  const toronto = await home(browser, { timezoneId: "America/Toronto", locale: "en-CA" });
  await dish(toronto, "Video call").click();
  await expect(cities(toronto).first()).toHaveText(/^Toronto\s*your time$/);
  await expect(go(toronto)).toHaveText("All in Vancouver time");
  await city(toronto, "China").click();
  // (an hour later in summer)
  await expect(sheet(toronto).locator(".city-day .hint")).toHaveText(/^Everyone's awake 7–1[01] am and [67]–11 pm, your time$/);
  await go(toronto).click();
  await send(toronto).click();
  expect((await made(toronto)).places).toEqual(["toronto", "china"]);

  const nepal = await home(browser, { timezoneId: "Asia/Kathmandu" });
  await dish(nepal, "视频聊天").click();
  await expect(sheet(nepal).locator(".city-me")).toHaveCount(0);
  await city(nepal, "中国").click();
  await expect(go(nepal)).toHaveText("再选一个地方");
  await expect(go(nepal)).toBeDisabled();
  await city(nepal, "多伦多").click();
  await go(nepal).click();
  await expect(line(nepal)).toContainText("中国、多伦多");
});

test("two weeks picked, and then the phone: the days stay, whatever the buttons over them say", async ({ browser }) => {
  const page = await home(browser);
  await page.getByRole("button", { name: "两周都行" }).click();
  await dish(page, "视频聊天").click();
  await city(page, "中国").click();
  await go(page).click();
  expect(await plates(page)).toEqual(two.days);
  await expect(page.locator('.pick[aria-pressed="true"]')).toHaveCount(0);
  // whole days were asked for something else; a call is asked by the hour
  await dish(page, "吃火锅").click();
  await page.getByRole("button", { name: "更多选项" }).click();
  await sheet(page).getByRole("button", { name: "哪天有空就行" }).click();
  await sheet(page).getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".home-more [data-on]")).toHaveText("哪天有空就行");
  await dish(page, "视频聊天").click();
  await expect(page.locator(".home-more [data-on]")).toHaveCount(0);
  await send(page).click();
  const state = await made(page);
  expect(state).toMatchObject({ grain: "periods", places: ["vancouver", "china"] });
  expect(state.days).toHaveLength(14);
  expect(state.days[13]).toBe(addDays(today, 13));
});

test("nothing on the page moves when the phone comes to the front, on any screen", async ({ browser }) => {
  for (const viewport of [
    { width: 375, height: 553 },
    { width: 390, height: 664 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1280, height: 720 },
  ])
    for (const been of [false, true]) {
      const page = await phone(browser, { ...HERE, viewport });
      if (been) await page.addInitScript((day) => localStorage.setItem("when.recent", JSON.stringify([{ code: "zzzzzzzz", title: "周末火锅", mine: true, at: Date.now(), settled: day, seat: false }])), addDays(today, 1));
      await page.goto("/when/");
      await expect(page.locator(".mine a")).toHaveCount(been ? 1 : 0);
      const tops = () => page.evaluate(() => [".home-ask", ".wheel", ".what", ".pick", ".cal", ".home-go .btn"].map((what) => `${what} ${Math.round(document.querySelector(what)!.getBoundingClientRect().top)}`));
      const before = await tops();
      await front(page).focus();
      await page.keyboard.press("ArrowLeft");
      await expect(line(page)).toBeVisible();
      expect(await tops(), `${viewport.width} × ${viewport.height}${been ? ", been here" : ""}`).toEqual(before);
      await page.context().close();
    }
});

test("the phone going by under a turning table doesn't move the button", async ({ browser }) => {
  const page = await home(browser, { reducedMotion: "no-preference" });
  await expect(front(page)).toHaveAccessibleName("吃火锅");
  await page.waitForTimeout(1200);
  type Seen = { at: number; wide: number; dish: string };
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: Seen[] }).seen = [] as Seen[]);
    const look = () => {
      const [button, dish] = [document.querySelector(".home-go .btn")!.getBoundingClientRect(), document.querySelector('.wheel-dish[aria-pressed="true"]')!];
      seen.push({ at: performance.now(), wide: Math.round(button.width), dish: dish.getAttribute("aria-label")! });
      requestAnimationFrame(look);
    };
    look();
  });
  const box = (await page.locator(".wheel").boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 70);
  await page.mouse.down();
  // (slowly enough for the phone to be drawn in front, not so slowly that it stands there)
  await page.mouse.move(box.x + 160, box.y + 70, { steps: 4 });
  await page.waitForTimeout(70);
  await page.mouse.move(box.x + 330, box.y + 70, { steps: 4 });
  await page.mouse.up();
  await expect(front(page)).not.toHaveAccessibleName(/视频聊天|吃火锅/);
  await page.waitForTimeout(900);
  const seen = await page.evaluate(() => (window as unknown as { seen: Seen[] }).seen);
  // the button gives way only to a phone that has been in front for a while: longer than since the last frame without
  // it (a slow computer may draw it standing there that long, or not at all). A frame after it has gone, it's back.
  const early = seen.filter(({ at, wide, dish }, i) => {
    if (wide === seen[0].wide) return false;
    if (dish !== "视频聊天") return seen[i - 1].dish !== "视频聊天";
    let before = i;
    while (before > 0 && seen[before].dish === "视频聊天") before--;
    return at - seen[before].at < 150;
  });
  expect(early).toEqual([]);
  await expect(line(page)).toHaveCount(0);
});
