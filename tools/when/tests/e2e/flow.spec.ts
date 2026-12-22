// The tool on real pages, by hand: a host turns the table to what it's for and sends it off, friends
// fill in and say who they are last, everyone's table fills up without reloading, the host sets the
// time and every phone gets the ticket. Then the things around it: calendars, 随便, choosing again,
// another phone taking over, a link to nothing.
import { expect, test } from "@playwright/test";
import { addDays, dayLabel, dayNoteText, dateLabel, vancouverDay } from "../../src/engine";
import { act, ahead, ANDROID, calendarFile, catchCopies, closePhones, closeSheet, copied, day, done, edit, fits, hero, KEY, manage, newcomer, on, open, phone, plan, said, savedAs, sheet, sit, slot, stateOf, thumbs, WECHAT } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("a weekend, from the home page to the ticket, on two phones", async ({ browser }) => {
  const host = await phone(browser);
  await catchCopies(host);
  await host.goto("/when/");
  // the page can be sent as it stands: hot pot, this weekend. Turned to games by a tap on the dish
  await expect(host.locator("h1")).toHaveText("约大家做什么？");
  await expect(host.locator('input[name="title"]')).toHaveValue("吃火锅");
  await host.getByRole("button", { name: "玩桌游" }).click();
  await expect(host.locator('input[name="title"]')).toHaveValue("玩桌游");
  // two days in a row, whatever day it is today: the ones after tomorrow
  const days = [day(2), day(3)];
  const lit = host.locator('.cal-day[aria-pressed="true"]');
  while ((await lit.count()) > 0) await lit.first().click();
  for (const d of days) await host.locator(`.cal-day[data-day="${d}"]`).click();
  await expect(lit).toHaveCount(2);
  await host.getByRole("button", { name: "发给朋友" }).click();

  // made: the first thing is to send it on
  await expect(sheet(host).locator("h2")).toHaveText("桌子摆好了");
  expect(host.url()).toMatch(/\/when\/[a-hjkmnp-z2-9]{8}$/);
  const code = host.url().split("/").pop()!;
  await expect(host).toHaveTitle("玩桌游 · 你什么时候有空？");
  await sheet(host).getByRole("button", { name: "复制，发到群里" }).click();
  await expect(sheet(host).getByRole("button", { name: "复制好了，去群里粘贴" })).toBeVisible();
  expect(await copied(host)).toMatch(new RegExp(`^「玩桌游」\\n.+\\n\\S+/when/${code}\\?from=friend$`));
  expect(await copied(host)).toBe(await sheet(host).locator(".words-text").innerText());
  await closeSheet(host);
  expect((await host.request.get(calendarFile(code))).status(), "no calendar file before a time is set").toBe(404);

  // the grid: two days, four periods with their hours (凌晨 waits behind a chip)
  await expect(host.locator(".grid-part")).toHaveText(["早上6–11", "中午11–14", "下午14–18", "晚上18–24"]);
  // a tap is free; the same tap again takes it back; the other brush says 尽量来
  await slot(host, days[0], "eve").click();
  await expect(slot(host, days[0], "eve")).toHaveAttribute("data-mine", "yes");
  await slot(host, days[1], "eve").click();
  await slot(host, days[1], "eve").click();
  await expect(slot(host, days[1], "eve")).toHaveAttribute("data-mine", "no");
  await host.getByRole("radio", { name: "尽量来" }).click();
  await slot(host, days[1], "eve").click();
  await expect(slot(host, days[1], "eve")).toHaveAttribute("data-mine", "maybe");
  // nobody has asked who this is: that comes last, and needs a name
  await expect(done(host)).toHaveText("填好了");
  await done(host).click();
  await expect(sheet(host).locator("h2")).toHaveText("你叫什么？");
  await sheet(host).getByRole("button", { name: "入座" }).click();
  await expect(sheet(host).locator(".problem")).toHaveText("写个名字，大家才知道是你");
  await sheet(host).locator("input").fill("Steve");
  await sheet(host).getByRole("button", { name: "入座" }).click();
  await savedAs(host.request, code, "Steve", { [`${days[0]}:eve`]: 2, [`${days[1]}:eve`]: 1 });
  // one person at the table isn't a time to set yet
  await expect(hero(host).locator(".hero-when")).toBeVisible();
  await expect(host.getByRole("button", { name: /^就定/ })).toHaveCount(0);

  // a friend opens the link: the grid is right there, and says who has answered
  const guest = await phone(browser);
  await guest.goto(`/when/${code}?from=friend`);
  expect(new URL(guest.url()).search, "where the link came from is off the address").toBe("");
  await expect(guest.locator(".meta")).toContainText("1 个人填好了");
  await slot(guest, days[0], "eve").click();
  await slot(guest, days[1], "afternoon").click();
  await sit(guest, "阿May");
  await expect(hero(guest).locator(".hero-who")).toHaveText("2 个人都能来");
  await expect(hero(guest).locator(".hero-kick")).toHaveText("人齐了");

  // the host's table caught up by itself
  await expect(hero(host).locator(".hero-who")).toHaveText("2 个人都能来");
  await expect(host.locator("svg.table").first()).toHaveAccessibleName(/2 个人里 2 个有空$/);
  await expect(slot(host, days[0], "eve")).toHaveAttribute("data-full", "");
  await expect(slot(host, days[1], "afternoon")).toHaveText("1");
  await expect(slot(host, days[1], "eve")).toHaveText("+1");

  // a guest is done and told what happens next; the host has one button, and it says which time
  await expect(guest.locator(".foot")).toContainText("你坐下了");
  await expect(guest.getByRole("button", { name: /^就定/ })).toHaveCount(0);
  await host.getByRole("button", { name: /^就定周.晚上$/ }).click();
  for (const page of [host, guest]) {
    await expect(page.locator(".ticket-tag")).toHaveText("定了");
    await expect(page.locator(".ticket-num")).toHaveText(String(Number(days[0].slice(8))));
    await expect(page.locator(".ticket-who")).toContainText("2 个人都能来");
    await expect(page.locator("html")).toHaveAttribute("data-set", "");
    // everyone can put it in their calendar: an iPhone gets the file, with Google Calendar beside it
    await expect(page.getByRole("link", { name: "加到日历" })).toHaveAttribute("href", calendarFile(code));
    const google = new URL((await page.getByRole("link", { name: "用 Google 日历" }).getAttribute("href"))!);
    expect(google.origin + google.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(google.searchParams.get("text")).toBe("玩桌游");
    expect(google.searchParams.get("dates")).toMatch(/^\d{8}T010000Z\/\d{8}T050000Z$/);
    expect(google.searchParams.get("details")).toContain(`/when/${code}`);
  }
  await expect(host).toHaveTitle(`玩桌游 · ${dayLabel(days[0], "zh")} 晚上`);
  // the file itself: that evening, 18:00 to 22:00 in Vancouver, written in UTC
  const file = await host.request.get(calendarFile(code));
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  expect(file.headers()["cache-control"]).toBe("no-store");
  const ics = await file.text();
  expect(ics).toContain("SUMMARY:玩桌游\r\n");
  expect(ics).toContain(`UID:${code}@when.changle.ca\r\n`);
  expect(ics).toMatch(/DTSTART:\d{8}T010000Z\r\nDTEND:\d{8}T050000Z\r\n/);

  // the words for the group chat, plain, in Chinese and in English
  await host.getByRole("button", { name: "发到群里" }).click();
  await sheet(host).getByRole("button", { name: "正经" }).click();
  await sheet(host).getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(host)).toMatch(new RegExp(`^「玩桌游」\\n定了：${dayLabel(days[0], "zh")} 晚上。2 个人里 2 个有空。详情见链接。\\n\\S+/when/${code}\\?from=friend$`));
  await sheet(host).getByRole("button", { name: "用英文" }).click();
  await expect(sheet(host).locator(".words-text")).toHaveText(/^"玩桌游"\nThe time is set: \w{3}, \w{3} \d+, evening\. 2 of 2 free\. See the link for details\.\n/);
  await closeSheet(host);

  // on to 随便 with the day, dinner time and who can come: the host only, so one gathering opens one table
  await host.getByRole("button", { name: "去哪吃" }).click();
  await expect(sheet(host).getByRole("link", { name: "去随便开一桌" })).toHaveAttribute("href", `/eat/?from=when&code=${code}&date=${days[0]}&time=18%3A30&occasion=friends&people=2`);
  await closeSheet(host);
  await guest.getByRole("button", { name: "去哪吃" }).click();
  await expect(sheet(guest)).toContainText("等发起人");
  await expect(sheet(guest).locator("a")).toHaveCount(0);
  await closeSheet(guest);
  await expect(guest.getByRole("link", { name: "玩什么" })).toHaveAttribute("href", "/");

  // it all survives a reload, and each phone is still who it was
  await guest.reload();
  await expect(guest.locator(".ticket-tag")).toHaveText("定了");
  await expect(guest.locator(".person", { hasText: "你" })).toContainText("阿May");
  await host.reload();
  await expect(host.locator(".set-more").getByRole("button", { name: "管理" })).toBeVisible();
  // and the home page has it at hand, with its day
  await host.goto("/when/");
  await expect(host.locator(".mine a").first()).toHaveText(`玩桌游定了 ${dateLabel(days[0], "zh")}`);
});

test("what was tapped before saying who I am is still there after the page is closed", async ({ browser, request }) => {
  const p = await plan(request, "周末爬山");
  const page = await open(browser, p);
  await slot(page, p.days[1], "morning").click();
  await slot(page, p.days[2], "morning").click();
  await page.reload();
  await expect(slot(page, p.days[1], "morning")).toHaveAttribute("data-mine", "yes");
  await expect(said(page)).toContainText("选了 2 格");
  expect((await stateOf(request, p.code)).people).toEqual([]);
  await sit(page, "阿May");
  await savedAs(request, p.code, "阿May", on(p.days, "morning:1,2"));
  // from here on it saves by itself, and another gathering knows the name
  await edit(page);
  await slot(page, p.days[3], "morning").click();
  await savedAs(request, p.code, "阿May", on(p.days, "morning:1-3"));
  const next = await plan(request, "再爬一次");
  await page.goto(next.url);
  await slot(page, next.days[0], "eve").click();
  await savedAs(request, next.code, "阿May", on(next.days, "eve:0"));
  await done(page).click();
  await expect(page.locator(".everyone")).toBeVisible();
});

test("someone who can't make any of it says so, and is counted", async ({ browser, request }) => {
  const p = await plan(request, "周末爬山", { people: { Steve: on(ahead(7), "eve:0") }, host: "Steve", invited: ["Steve", "小王"] });
  const page = await open(browser, p);
  await expect(done(page)).toHaveText("都没空");
  await done(page).click();
  // someone the host asked taps their name instead of typing it
  await sheet(page).getByRole("button", { name: "小王" }).click();
  await expect(page.locator(".everyone")).toBeVisible();
  await savedAs(request, p.code, "小王", {});
  await expect(hero(page).locator(".hero-who")).toHaveText("2 个人里 1 个有空");
  await expect(page.locator(".missing")).toHaveText("名单上的人都填了");
});

test("a day more than a week away: 随便 opens for it that week, and choosing again takes the ticket back", async ({ browser, request }) => {
  const p = await plan(request, "下下周烧烤", { days: ahead(14), people: { Steve: on(ahead(14), "eve:8"), 阿May: on(ahead(14), "eve:8") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await host.getByRole("button", { name: /^就定/ }).click();
  await host.getByRole("button", { name: "去哪吃" }).click();
  await expect(sheet(host)).toContainText("起可以选");
  await expect(sheet(host).locator("a")).toHaveCount(0);
  await closeSheet(host);
  // in English too, with the page's hours in English
  await host.click(".bar-lang");
  await expect(host.locator(".ticket-hours")).toHaveText("6 pm–midnight");
  await host.getByRole("button", { name: "Choose again" }).click();
  await expect(host.locator(".ticket")).toHaveCount(0);
  await expect(host.locator("html")).not.toHaveAttribute("data-set", "");
  await expect(host.getByRole("button", { name: /^Set \w{3} evening$/ })).toBeVisible();
  expect((await host.request.get(calendarFile(p.code))).status(), "and the calendar file goes with it").toBe(404);
});

test("a holiday among the days is marked, and named under them, in both languages", async ({ browser, request }) => {
  // Which day depends on today: the first one within eight weeks that has something to say, asked
  // about together with the day before it. The dates are checked in tests/holidays.test.ts and the
  // words in tests/daynotes.test.ts.
  const today = vancouverDay(Date.now());
  const noted = Array.from({ length: 53 }, (_, i) => addDays(today, i + 2)).find((d) => dayNoteText(d, [addDays(d, -1), d], "zh") !== "");
  test.skip(!noted, "no holiday, festival or long weekend in the next eight weeks (holidays.ts runs to the end of 2028)");
  const days = [addDays(noted!, -1), noted!];
  const p = await plan(request, "过节聚一聚", { days, people: { 阿May: {} } });
  const page = await open(browser, p);
  for (const lang of ["zh", "en"] as const) {
    const words = days.map((d) => dayNoteText(d, days, lang)).filter(Boolean);
    const marked = days.filter((d) => dayNoteText(d, days, lang));
    for (const d of days) await expect(page.locator(`[data-head="${d}"] .grid-dot`)).toHaveCount(marked.includes(d) ? 1 : 0);
    for (const text of words) await expect(page.locator(".grid-notes")).toContainText(text);
    // everyone's grid says the same
    await page.locator(".see").click();
    for (const text of words) await expect(page.locator(".grid-all .grid-notes")).toContainText(text);
    await edit(page);
    if (lang === "zh") await page.click(".bar-lang");
  }
});

test("many at once: evenings, weekends, everything, a day, a period; and taking it back", async ({ browser, request }) => {
  const days = ahead(14);
  const p = await plan(request, "周末火锅", { days, people: { 阿May: {} } });
  const page = await open(browser, p, "阿May");
  await edit(page);
  const free = page.locator('.grid-fill .cell[data-mine="yes"]');
  const chip = (name: string) => page.getByRole("button", { name, exact: true });

  // fourteen days in a row have two weekends; 凌晨 is left out of all of it
  await chip("周末都行").click();
  await expect(free).toHaveCount(4 * 4);
  await expect(chip("周末都行")).toHaveAttribute("aria-pressed", "true");
  await expect(said(page)).toContainText("填了 16 格");
  await chip("周末都行").click();
  await expect(free).toHaveCount(0);

  await chip("晚上都行").click();
  await expect(free).toHaveCount(14);
  await expect(chip("全都行")).toHaveAttribute("aria-pressed", "false");
  // one evening that doesn't suit goes with one tap
  await slot(page, days[2], "eve").click();
  await expect(slot(page, days[2], "eve")).toHaveAttribute("data-mine", "no");
  await expect(chip("晚上都行")).toHaveAttribute("aria-pressed", "false");

  // a whole day by its name, and a period all the way across by its own
  const head = page.locator(`[data-head="${days[1]}"] button`);
  await head.click();
  await expect(head).toHaveAttribute("aria-pressed", "true");
  for (const part of ["morning", "noon", "afternoon", "eve"] as const) await expect(slot(page, days[1], part)).toHaveAttribute("data-mine", "yes");
  await head.click();
  await expect(free).toHaveCount(12);
  await page.getByRole("button", { name: "早上：每一天" }).first().click();
  await expect(free).toHaveCount(12 + 7);

  // everything; undo brings back exactly what was there
  await chip("全都行").click();
  await expect(free).toHaveCount(14 * 4);
  await page.getByRole("button", { name: "撤销" }).click();
  await expect(free).toHaveCount(19);
  // clear, and undo that too
  await chip("清空").click();
  await expect(free).toHaveCount(0);
  await expect(said(page)).toContainText("去掉了 19 格");
  await page.getByRole("button", { name: "撤销" }).click();
  await expect(free).toHaveCount(19);
  await expect.poll(async () => Object.keys((await stateOf(request, p.code)).people[0].answers).length).toBe(19);

  // the early hours come out when they're asked for
  await expect(page.locator('.cell[data-slot$=":dawn"]')).toHaveCount(0);
  await chip("凌晨也要").click();
  await expect(page.locator('.cell[data-slot$=":dawn"]')).toHaveCount(14);
  // in English
  await page.click(".bar-lang");
  await expect(page.locator(".chips-row .chip")).toHaveText(["Evenings", "Weekends", "Any time", "Say it", "Early hours", "Clear"]);
  await expect(page.locator(".grid-part").nth(1)).toHaveText("AM6–11");
});

test("an answer from the server that arrives late doesn't make the page forget who you are", async ({ browser, request }) => {
  // The page asks for the gathering again when it comes to the front or the phone is back online. An
  // answer to one of those, worked out before this phone gave its name but arriving after the name
  // was saved, is older than what the page has: it must not take "this is your row" away.
  const p = await plan(request, "周末火锅");
  const guest = await open(browser, p);
  let deliver: (() => Promise<void>) | undefined;
  await guest.route(
    (address) => address.pathname === `/when/api/e/${p.code}`,
    async (route) => {
      if (deliver || route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      deliver = () => route.fulfill({ response });
    },
  );
  await guest.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => !!deliver).toBe(true);

  await slot(guest, p.days[0], "eve").click();
  await sit(guest, "阿May");
  // now the old answer arrives: nobody had a row when it was written
  await deliver!();
  await guest.evaluate(() => new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready))));
  await expect(guest.locator(".person", { hasText: "你" })).toContainText("阿May");
  // and the next tap still saves to the same row: one person in the gathering, not two
  await edit(guest);
  await expect(slot(guest, p.days[0], "eve")).toHaveAttribute("data-mine", "yes");
  await slot(guest, p.days[1], "eve").click();
  await savedAs(request, p.code, "阿May", on(p.days, "eve:0,1"));
  expect((await stateOf(request, p.code)).people).toHaveLength(1);
});

test("inside WeChat the page says how to get out; an Android phone goes to Google Calendar", async ({ browser, request }) => {
  const p = await plan(request, "生日饭", { people: { Steve: on(ahead(7), "afternoon:0") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${p.days[0]}:afternoon` });
  // the host is in WeChat's own browser, where most gatherings start
  const host = await open(browser, p, "host", { userAgent: WECHAT });
  // neither a calendar file nor Google Calendar opens there: the button says where to go instead
  await expect(host.locator(".set-acts a")).toHaveCount(0);
  await expect(host.locator(".set-stuck")).toHaveCount(0);
  await host.getByRole("button", { name: "加到日历" }).click();
  await expect(host.locator(".set-stuck")).toContainText("在浏览器打开");
  // and 随便 can't sign anyone in there: a note, and its link to copy
  await host.getByRole("button", { name: "去哪吃" }).click();
  await expect(sheet(host).locator(".note")).toContainText("微信里不能用 Google 登录");
  await expect(sheet(host).getByRole("button", { name: "复制随便的链接" })).toBeVisible();
  await closeSheet(host);
  // passing it on there: copy the words, or WeChat's own menu
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).getByRole("button", { name: "复制，发到群里" })).toBeVisible();
  await expect(sheet(host).locator(".share-dots")).toContainText("右上角");

  // a guest on an Android phone: Google Calendar first, the file beside it
  const android = await open(browser, p, undefined, { userAgent: ANDROID });
  const main = android.getByRole("link", { name: "加到日历" });
  await expect(main).toHaveAttribute("target", "_blank");
  const google = new URL((await main.getAttribute("href"))!);
  expect(google.origin + google.pathname).toBe("https://calendar.google.com/calendar/render");
  expect(google.searchParams.get("text")).toBe("生日饭");
  expect(google.searchParams.get("dates")).toMatch(/^\d{8}T210000Z\/\d{8}T010000Z$/);
  await expect(android.getByRole("link", { name: "下载日历文件" })).toHaveAttribute("href", calendarFile(p.code));
});

test("nobody can write someone else's row, or set the time without being a host", async ({ request }) => {
  const p = await plan(request, "爬山", { people: { 阿May: on(ahead(7), "eve:0") } });
  const state = await stateOf(request, p.code);
  const may = state.people[0];
  expect(may.name).toBe("阿May");
  expect(JSON.stringify(state)).not.toContain("Hash");

  // a stranger's key with May's id
  const stranger = "A".repeat(43);
  const steal = await request.post(`/when/api/e/${p.code}/me`, { headers: { [KEY]: stranger }, data: { id: may.id, name: "阿May", answers: {} } });
  expect(steal.status()).toBe(403);
  const settle = await request.post(`/when/api/e/${p.code}/host`, { headers: { [KEY]: stranger }, data: { do: "settle", slot: Object.keys(may.answers)[0] } });
  expect(settle.status()).toBe(403);
  const nokey = await request.post(`/when/api/e/${p.code}/me`, { data: { name: "x", answers: {} } });
  expect(nokey.status()).toBe(400);
  const after = await stateOf(request, p.code);
  expect(after.people).toEqual(state.people);
  expect(after.settled).toBeNull();
});

test("another phone becomes the host with the code kept on the first one; a wrong code is refused", async ({ browser }) => {
  const host = await phone(browser);
  await host.goto("/when/");
  await host.locator('input[name="title"]').fill("生日");
  await host.getByRole("button", { name: "发给朋友" }).click();
  await expect(sheet(host)).toBeVisible();
  await closeSheet(host);
  const url = host.url();
  // the code isn't pushed at anyone: it's under 管理, on the phone that made the gathering
  await done(host).click();
  await sheet(host).locator("input").fill("Steve");
  await sheet(host).getByRole("button", { name: "入座" }).click();
  await manage(host, /^管理码/);
  const adminCode = (await sheet(host).locator(".admin-code").innerText()).trim();
  expect(adminCode).toMatch(/^\d{6}$/);
  await closeSheet(host);

  const other = await phone(browser);
  await other.goto(url);
  await done(other).click();
  await sheet(other).locator("input").fill("新手机");
  await sheet(other).getByRole("button", { name: "入座" }).click();
  await other.getByRole("button", { name: "我是发起人" }).click();
  // the sheet opens with the cursor in its field, ready to type
  await expect(sheet(other).locator(".code-input")).toBeFocused();
  await sheet(other).locator(".code-input").fill(adminCode === "000000" ? "000001" : "000000");
  await sheet(other).getByRole("button", { name: "确认" }).click();
  await expect(sheet(other).locator(".problem")).toHaveText("管理码不对");
  await sheet(other).locator(".code-input").fill(adminCode);
  await sheet(other).getByRole("button", { name: "确认" }).click();
  // and it can do a host's things: at least two people now, on both phones
  await other.getByRole("button", { name: "管理", exact: true }).click();
  await expect(sheet(other).getByText("管理码", { exact: true }), "the code itself stays where it was made").toHaveCount(0);
  await sheet(other).getByRole("button", { name: "多一个" }).click();
  await expect(sheet(other).locator("output")).toHaveText("2");
  await host.getByRole("button", { name: "管理", exact: true }).click();
  await expect(sheet(host).locator("output")).toHaveText("2");
});

test("a link to a gathering that isn't there says so, in English too", async ({ browser }) => {
  const page = await phone(browser);
  const res = await page.goto("/when/zzzzzzzz");
  expect(res!.status()).toBe(404);
  await expect(page.locator(".empty h1")).toHaveText("找不到这个聚会");
  await page.click(".bar-lang");
  await expect(page.locator(".empty h1")).toHaveText("Can't find this gathering");
  await page.getByRole("link", { name: "Plan a new one" }).click();
  await expect(page.locator("form.home h1")).toHaveText("What are we doing?");
});

test("what a link says in a chat: the question, then the answer, with the gathering's own picture", async ({ request }) => {
  const p = await plan(request, "周末吃火锅", { people: { Steve: on(ahead(7), "eve:0") }, host: "Steve" });
  const head = async (path: string) => {
    const html = await (await request.get(path)).text();
    const tag = (name: string) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
    return { title: /<title>([^<]*)<\/title>/.exec(html)?.[1], og: tag("og:title"), line: tag("og:description"), image: tag("og:image") };
  };
  expect(await head(p.url)).toEqual({ title: "周末吃火锅 · 你什么时候有空？", og: "周末吃火锅 · 你什么时候有空？", line: "点一下你有空的时间就行，不用登录。", image: "https://changle.ca/when/share/hotpot.jpg" });
  await act(request, p, { do: "settle", slot: `${p.days[0]}:eve` });
  const set = await head(p.url);
  expect(set.og).toBe(`周末吃火锅 · ${dayLabel(p.days[0], "zh")} 晚上`);
  expect(set.line).toContain("时间定了");
  // a title with quotes and angle brackets stays words
  const odd = await plan(request, 'Sam\'s "big" <b>BBQ</b>');
  const html = await (await request.get(odd.url)).text();
  expect(html).toContain("<title>Sam's \"big\" &lt;b&gt;BBQ&lt;/b&gt; · When are you free?</title>");
  expect(html).toContain('content="Sam\'s &quot;big&quot; <b>BBQ</b> · When are you free?"');
  expect((await head(odd.url)).image).toBe("https://changle.ca/when/share/bbq.jpg");
  // the pictures and the icon are there to be fetched
  for (const [file, type] of [["bbq.jpg", "image/jpeg"], ["icon.svg", "image/svg+xml"], ["apple-touch-icon.png", "image/png"]] as const) {
    const res = await request.get(`/when/share/${file}`);
    expect(res.status(), file).toBe(200);
    expect(res.headers()["content-type"], file).toContain(type);
  }
  expect((await head("/when/")).title).toBe("约时间 · When Works");
});

test("a page runs its own files and Cloudflare's visitor statistics, and nothing else", async ({ request }) => {
  // a page that is there and one that isn't: both are pages, with the same headers
  for (const path of ["/when/", "/when/zzzzzzzz"]) {
    const res = await request.get(path);
    const policy = Object.fromEntries(
      (res.headers()["content-security-policy"] ?? "").split("; ").map((part) => {
        const [name, ...sources] = part.split(" ");
        return [name, sources];
      }),
    );
    expect(policy["default-src"], path).toEqual(["'self'"]);
    expect(policy["script-src"], path).toEqual(["'self'", "https://static.cloudflareinsights.com"]);
    // rooms.changle.ca keeps the site's own daily totals (src/client/track.ts)
    expect(policy["connect-src"], path).toEqual(["'self'", "https://rooms.changle.ca", "https://cloudflareinsights.com", "wss://changle.ca", "ws://127.0.0.1:*", "ws://localhost:*"]);
    expect(policy["style-src"], path).toEqual(["'self'"]);
    expect(policy["frame-ancestors"], path).toEqual(["'none'"]);
    expect(res.headers()["cache-control"], path).toBe("no-store");
  }
});

test("nothing is wider than a small phone, and every button can be pressed, however long the names", async ({ browser, request }) => {
  const page = await newcomer(browser, { viewport: { width: 320, height: 568 } });
  for (const lang of ["zh", "en"] as const) {
    await page.goto("/when/");
    if (lang === "en") await page.click(".bar-lang");
    await fits(page);
    await thumbs(page);
    // names are 16 characters at most: these are as long as they get
    const name = lang === "zh" ? "名字特别特别长的一位老朋友啊哈哈" : "A long-named pal";
    const p = await plan(request, lang === "zh" ? "周末火锅和桌游，顺便看个电影再去唱歌" : "Hot pot, board games and a late movie", { people: { [name]: on(ahead(7), "eve:0"), Kim: on(ahead(7), "eve?:0") }, host: name, invited: ["Another long name", "再来一个名字很长的朋友"] });
    await page.evaluate(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.host] as const);
    await page.goto(p.url);
    await expect(page.locator(".everyone")).toBeVisible();
    await fits(page);
    await thumbs(page);
    await edit(page);
    await fits(page);
    await thumbs(page);
    await act(request, p, { do: "settle", slot: `${p.days[0]}:eve` });
    await page.reload();
    await expect(page.locator(".ticket")).toBeVisible();
    await fits(page);
    await thumbs(page);
  }
});
