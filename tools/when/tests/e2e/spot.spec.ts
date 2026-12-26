// 去哪儿 (2026-12-23): the host writes where it is on the ticket, or on the invitation while the time is
// still open; everyone sees it at once, a tap opens it on a map, and calendars, the words for the group and
// the pictures say it. Or it's chosen in 随便: then the ticket is the way to the table, and says what the
// table chose. (随便 itself is another Worker: here it answers as `info` in tools/suibian/src/server/worker.ts does.)
import { expect, test, type Page } from "@playwright/test";
import { act, ahead, calendarFile, closePhones, closeSheet, fits, manage, on, open, plan, sheet, stateOf, thumbs, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const spot = (page: Page) => page.locator(".ticket .spot");
const field = (page: Page) => sheet(page).locator('input[type="text"]');
const add = (page: Page) => page.getByRole("button", { name: "加上地点" });
const save = (page: Page) => sheet(page).getByRole("button", { name: "写到票上" });
const words = (page: Page) => sheet(page).locator(".words-text");
/** A time that's set, two evenings from now, with Steve as its host. */
async function set(...[request, title]: [Parameters<typeof plan>[0], string]): Promise<Plan> {
  const p = await plan(request, title, { days, people: { Steve: on(days, "eve:1"), 小美: on(days, "eve:1") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${days[1]}:eve` });
  return p;
}
/** What a phone's map puts on the clipboard, pasted into the field. */
const paste = (page: Page, text: string) =>
  field(page).evaluate((el, text) => {
    const data = new DataTransfer();
    data.setData("text", text);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
/** 随便's table, as it is told to be: this phone's page asks it. */
async function table(page: Page, says: () => object) {
  await page.route("**/eat/api/rooms/1234", (route) => route.fulfill({ json: says() }));
}

test("the host writes where it is: on everyone's ticket at once, on a map, in both calendars and in the words for the group", async ({ browser, request }) => {
  const p = await set(request, "吃火锅");
  const host = await open(browser, p, "host");
  const guest = await open(browser, p, "小美");
  await expect(add(guest), "only the host writes it").toHaveCount(0);
  await expect(spot(guest)).toHaveCount(0);

  await add(host).click();
  await expect(save(host)).toBeDisabled();
  await field(host).fill("科学馆门口");
  await save(host).click();
  await expect(sheet(host)).toHaveCount(0);
  for (const page of [host, guest]) {
    await expect(spot(page)).toHaveText("科学馆门口");
    await expect(spot(page)).toHaveAccessibleName("科学馆门口，在地图上看");
    await expect(spot(page)).toHaveAttribute("href", `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: "科学馆门口" })}`);
    // where to eat has been answered: how to get there
    await expect(page.getByRole("link", { name: "怎么去" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    await expect(page.locator(".next")).not.toContainText("去哪吃");
  }
  await expect(spot(guest), "it comes in while they look").toHaveAttribute("data-changed", "");

  // the group can be told, and the words say it
  await host.locator(".toast").getByRole("button", { name: "发到群里" }).click();
  await expect(words(host)).toContainText("去哪儿：科学馆门口");
  await closeSheet(host);
  expect(await (await request.get(calendarFile(p.code))).text()).toContain("LOCATION:科学馆门口\r\n");
  const google = new URL((await guest.getByRole("link", { name: "用 Google 日历" }).getAttribute("href"))!);
  expect(google.searchParams.get("location")).toBe("科学馆门口");
  // (the link in a chat doesn't: it may be somebody's home)
  expect(await (await request.get(p.url, { headers: { "sec-fetch-dest": "document" } })).text()).not.toMatch(/<meta[^>]*科学馆/);

  // moved, and then taken off again
  await host.getByRole("button", { name: "改地点" }).click();
  await expect(field(host)).toHaveValue("科学馆门口");
  await field(host).fill("小美家");
  await save(host).click();
  await expect(spot(guest)).toHaveText("小美家");
  await expect(spot(guest), "nobody's home is on a map").not.toHaveAttribute("href", /./);
  await expect(guest.locator(".next")).not.toContainText("怎么去");
  await host.getByRole("button", { name: "改地点" }).click();
  await sheet(host).getByRole("button", { name: "先不写地点" }).click();
  await expect(spot(guest)).toHaveCount(0);
  await expect(add(host)).toBeVisible();
  expect((await stateOf(request, p.code)).spot).toBeNull();
});

test("pasted from a map: its link is kept for the tap, and the rest is the name", async ({ browser, request }) => {
  const p = await set(request, "看展");
  const host = await open(browser, p, "host");
  await add(host).click();
  await paste(host, "Science World\n1455 Quebec St\nhttps://maps.app.goo.gl/AbC123?g_st=ic");
  await expect(field(host)).toHaveValue("Science World, 1455 Quebec St");
  await expect(sheet(host)).toContainText("地图链接带上了");
  await save(host).click();
  await expect(spot(host)).toHaveText("Science World, 1455 Quebec St");
  await expect(spot(host)).toHaveAttribute("href", "https://maps.app.goo.gl/AbC123?g_st=ic");

  // the link alone has no name: one is asked for, and it's the name that everyone sees
  await host.getByRole("button", { name: "改地点" }).click();
  await field(host).fill("");
  await paste(host, "https://maps.app.goo.gl/XyZ789");
  await expect(sheet(host)).toContainText("再写个名字，大家一看就懂");
  await expect(save(host)).toBeDisabled();
  await field(host).fill("老地方");
  await save(host).click();
  await expect(spot(host)).toHaveText("老地方");
  await expect(spot(host)).toHaveAttribute("href", "https://maps.app.goo.gl/XyZ789");

  // without it, a map is asked for the name
  await host.getByRole("button", { name: "改地点" }).click();
  await sheet(host).getByRole("button", { name: "不带" }).click();
  await save(host).click();
  await expect(spot(host)).toHaveAttribute("href", /maps\/search\/\?api=1&query=/);

  // a link to anywhere else isn't taken, and that's said
  await host.getByRole("button", { name: "改地点" }).click();
  await field(host).fill("");
  await paste(host, "科学馆 https://example.com/x");
  await expect(field(host)).toHaveValue("科学馆");
  await expect(sheet(host)).toContainText("链接只认 Google 地图和 Apple 地图的");
  await save(host).click();
  expect((await stateOf(request, p.code)).spot).toEqual({ name: "科学馆" });
});

test("one tap brings in what was copied in a map; if nothing comes, or the browser can't, there's still the long press", async ({ browser, request }) => {
  const p = await set(request, "看展");
  const host = await open(browser, p, "host");
  const button = sheet(host).getByRole("button", { name: "粘贴", exact: true });
  /** What the phone answers when the page asks for what was copied: the words, or its owner's no. */
  const copied = (text: string | null) =>
    host.evaluate((text) => {
      const readText = () => (text === null ? Promise.reject(new DOMException("", "NotAllowedError")) : Promise.resolve(text));
      Object.defineProperty(navigator.clipboard, "readText", { configurable: true, value: readText });
    }, text);

  await copied(null);
  await add(host).click();
  await button.click();
  await expect(sheet(host)).toContainText("没读到复制的内容，长按框里粘贴也行");
  await expect(field(host)).toHaveValue("");
  await thumbs(host);

  await copied("Science World\nhttps://maps.app.goo.gl/AbC123");
  await button.click();
  await expect(field(host)).toHaveValue("Science World");
  await expect(field(host), "the keyboard stays where it was").toBeFocused();
  await expect(sheet(host)).toContainText("地图链接带上了");
  await expect(sheet(host)).not.toContainText("没读到");
  await expect(button, "it was for an empty field").toHaveCount(0);
  await save(host).click();
  await expect(spot(host)).toHaveAttribute("href", "https://maps.app.goo.gl/AbC123");

  await host.evaluate(() => Object.defineProperty(navigator.clipboard, "readText", { configurable: true, value: undefined }));
  await host.getByRole("button", { name: "改地点" }).click();
  await field(host).fill("");
  await expect(sheet(host)).toContainText("再写个名字");
  await expect(button).toHaveCount(0);
});

test("while the time is open the invitation says where, and the next gathering has it one tap away", async ({ browser, request }) => {
  const p = await plan(request, "爬山", { days, people: { Steve: on(days, "morning:1") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await manage(host, /去哪儿/);
  await field(host).fill("松鸡山停车场");
  await sheet(host).getByRole("button", { name: "写上" }).click();
  await expect(host.locator(".toast")).toContainText("地点写上了");
  // someone new, deciding whether they can come
  const guest = await open(browser, p);
  await expect(guest.locator(".ask-place")).toHaveText("松鸡山停车场");
  await expect(guest.locator(".ask-place")).toHaveAttribute("href", /maps\/search/);
  await thumbs(guest);
  // on a small phone, beside the deadline
  await act(request, p, { do: "edit", deadline: Date.now() + 30 * 3_600_000 });
  const small = await open(browser, p, undefined, { viewport: { width: 375, height: 553 } });
  await expect(small.locator(".meta .ask-place")).toHaveText("松鸡山停车场");
  await fits(small);

  // another gathering from the same phone: one tap
  const next = await set(request, "再爬一次");
  await host.evaluate(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [next.code, next.host] as const);
  await host.goto(next.url);
  await add(host).click();
  await sheet(host).getByRole("button", { name: "松鸡山停车场" }).click();
  await expect(spot(host)).toHaveText("松鸡山停车场");
});

test("chosen in 随便: the ticket is the way to the table, and then says what it chose", async ({ browser, request }) => {
  const p = await set(request, "聚餐");
  // (随便 puts the table on the ticket when the host opens it there)
  await act(request, p, { do: "edit", spot: { table: "1234", born: 5000 } });
  let says: object = { exists: true, born: 5000, phase: "cards" };
  const guest = await open(browser, p);
  await table(guest, () => says);
  await guest.reload();
  await expect(spot(guest)).toContainText("正在选去哪吃");
  await expect(spot(guest)).toHaveAttribute("href", `/eat/r/1234?from=when&ticket=${p.code}`);
  await expect(guest.getByRole("link", { name: "去哪吃", exact: true })).toHaveAttribute("href", `/eat/r/1234?from=when&ticket=${p.code}`);

  const host = await open(browser, p, "host");
  await table(host, () => says);
  await host.reload();
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(words(host)).toContainText("去哪吃还在选，点链接来投票。");
  await closeSheet(host);

  // it has chosen: whoever comes back to the ticket sees what
  says = { exists: true, born: 5000, phase: "result", winner: "Science World Café", place: "ChIJ_1" };
  for (const page of [guest, host]) {
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(spot(page)).toContainText("Science World Café");
    await expect(spot(page), "whose name for it that is").toContainText("Google Maps");
    await expect(spot(page)).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=Science+World+Caf%C3%A9&query_place_id=ChIJ_1");
    await expect(spot(page), "it comes in while they look").toHaveAttribute("data-changed", "");
  }
  // the calendar file is told its name, which is kept nowhere here
  const file = (await host.getByRole("link", { name: "加到日历" }).getAttribute("href"))!;
  expect(file).toBe(`${calendarFile(p.code)}?${new URLSearchParams({ where: "Science World Café" })}`);
  expect(await (await request.get(file)).text()).toContain("LOCATION:Science World Café\r\n");
  expect(JSON.stringify(await stateOf(request, p.code))).not.toContain("Science World");
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(words(host)).toContainText("去哪儿：Science World Café");
  await closeSheet(host);

  // days later its number is somebody else's table: that one isn't theirs
  says = { exists: true, born: 9000, phase: "result", winner: "别人的饭", place: "ChIJ_2" };
  await host.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(spot(host)).toHaveText("加上地点");
  await guest.reload();
  await expect(guest.locator(".ticket-who")).toBeVisible();
  await expect(spot(guest)).toHaveCount(0);
});

test("someone reading further down is told when there's a table to vote at", async ({ browser, request }) => {
  const p = await set(request, "聚餐");
  const guest = await open(browser, p, "小美");
  await table(guest, () => ({ exists: true, born: 5000, phase: "lobby" }));
  await guest.evaluate(() => scrollTo(0, 600));
  await expect.poll(() => guest.evaluate(() => scrollY)).toBeGreaterThan(200);
  await act(request, p, { do: "edit", spot: { table: "1234", born: 5000 } });
  await expect(guest.locator(".toast")).toContainText("去哪吃？来投一票");
  await guest.route("**/eat/r/1234*", (route) => route.fulfill({ contentType: "text/html", body: "<h1>随便</h1>" }));
  await guest.locator(".toast").getByRole("button", { name: "去投票" }).click();
  await expect(guest).toHaveURL(new RegExp(`/eat/r/1234\\?from=when&ticket=${p.code}$`));
});

test("where it was written by hand, a calendar file's address can't say otherwise", async ({ request }) => {
  const p = await set(request, "聚会");
  await act(request, p, { do: "edit", spot: { name: "科学馆" } });
  const text = await (await request.get(`${calendarFile(p.code)}?where=somewhere+else`)).text();
  expect(text).toContain("LOCATION:科学馆");
  expect(text).not.toContain("somewhere else");
});

for (const [viewport, name] of [[{ width: 390, height: 664 }, "科学馆 Science World"], [{ width: 375, height: 553 }, "科学馆门口"], [{ width: 320, height: 568 }, "科学馆门口"]] as const)
  test(`with a place on it, the ticket and the two buttons fit on the first screen at ${viewport.width} × ${viewport.height}`, async ({ browser, request }) => {
    const p = await set(request, "周五火锅");
    await act(request, p, { do: "edit", spot: { name } });
    for (const locale of ["zh-CN", "en-CA"]) {
      const page = await open(browser, p, "host", { viewport, locale });
      await expect(spot(page)).toBeInViewport({ ratio: 1 });
      // (on the smallest one of the two may be under the other)
      await expect(page.locator(".set-acts .btn").first()).toBeInViewport({ ratio: viewport.width < 375 ? 0.5 : 1 });
      if (viewport.width >= 375) await expect(page.locator(".set-acts .btn").nth(1)).toBeInViewport({ ratio: 1 });
      await fits(page);
      await thumbs(page);
    }
  });
