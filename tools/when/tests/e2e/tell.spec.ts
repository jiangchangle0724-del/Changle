// How the host hears that people have filled in: in the group chat. A guest who's done passes on who
// has filled in and the best time so far, the link's own title says how many have, and the first
// page says what's new since this phone last looked (2026-12-22).
import { expect, test } from "@playwright/test";
import { ahead, act, catchCopies, closePhones, closeSheet, copied, day, done, hero, on, open, phone, plan, said, sheet, sit, slot } from "./helpers";
import { dateLabel, whenLabel } from "../../src/engine";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const evening = whenLabel(day(3), "eve", "zh");

test("a guest who has filled in tells the group who's in and the best time; with nobody missing, it asks the host to set it", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2 noon:1") }, host: "佳佳", invited: ["佳佳", "老王", "小北", "阿May"] });
  const guest = await phone(browser);
  await catchCopies(guest);
  await guest.goto(p.url);
  await expect(guest, "the link's own title says how far it has got").toHaveTitle("周末火锅 · 2 个人填好了，还差 2 个");
  await slot(guest, days[2], "eve").click();
  await sit(guest, "小北");
  await expect(said(guest)).toHaveText("你坐下了等发起人定时间");
  await done(guest).click();
  await expect(sheet(guest).getByRole("heading")).toHaveText("发到群里");
  const words = sheet(guest).locator(".words-text");
  await expect(words).toHaveText(new RegExp(`^「周末火锅」\\n3 个人填好了：\\n1\\. 佳佳\\n2\\. 老王\\n3\\. 小北\\n还差 1 个：阿May\\n现在最合适：${evening}，3 个人都能来。\\n还没填的点一下链接，十来秒就好。\\n\\S+${p.url}\\?from=friend$`));
  await sheet(guest).getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(guest)).toBe(await words.innerText());
  await closeSheet(guest);

  // the last one fills in on another phone: everyone's in, and telling the group is the thing to do
  const may = await open(browser, p);
  await slot(may, days[2], "eve").click();
  await done(may).click();
  await sheet(may).getByRole("button", { name: "阿May" }).click();
  for (const page of [guest, may]) {
    await expect(said(page)).toHaveText("大家都填好了叫发起人来定时间");
    await expect(page).toHaveTitle("周末火锅 · 大家都填好了");
    await expect(done(page)).toHaveClass(/btn-amber/);
  }
  await done(may).click();
  await expect(sheet(may).locator(".words-text")).toHaveText(new RegExp(`大家都填好了：\\n1\\. 佳佳\\n.*最合适：${evening}，4 个人都能来。\\n发起人来定一下吧`, "s"));

  // the host passes it on too, and isn't asked to set anything
  const host = await open(browser, p, "host");
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).locator(".words-text")).toHaveText(/4 个人都能来。\n\S+$/);
});

test("with nobody written down, the title asks whoever reads it", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  await expect(await open(browser, p)).toHaveTitle("周末火锅 · 2 个人填好了，你呢？");
});

test("on a phone with a share sheet of its own the words go into it, the link in them; an invitation goes as its link", async ({ browser, request }) => {
  const p = await plan(request, "Hot pot", { days, people: { Jia: on(days, "eve:2"), Sam: on(days, "eve:2") }, host: "Jia" });
  const shared = () => (globalThis as unknown as { shared: ShareData[] }).shared;
  const withShare = async (who?: string) => {
    const page = await open(browser, p, who, { locale: "en-CA" });
    await page.evaluate(() => {
      const all: ShareData[] = [];
      Object.assign(globalThis, { shared: all });
      Object.defineProperty(navigator, "share", { configurable: true, value: async (what: ShareData) => void all.push(what) });
    });
    return page;
  };
  const sam = await withShare("Sam");
  await sam.getByRole("button", { name: "Tell the group" }).click();
  await sheet(sam).getByRole("button", { name: "Send to friends" }).click();
  const [told] = await sam.evaluate(shared);
  expect(Object.keys(told)).toEqual(["text"]);
  expect(told.text).toMatch(new RegExp(`^"Hot pot"\\n2 of us are in:\\n1\\. Jia\\n2\\. Sam\\nBest so far: .+\\n\\S+${p.url}\\?from=friend$`, "s"));

  const alone = await plan(request, "Hot pot", { days, people: { Jia: on(days, "eve:2") }, host: "Jia" });
  const jia = await open(browser, alone, "Jia", { locale: "en-CA" });
  await jia.evaluate(() => {
    const all: ShareData[] = [];
    Object.assign(globalThis, { shared: all });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (what: ShareData) => void all.push(what) });
  });
  await jia.getByRole("button", { name: "Send to friends" }).click();
  await sheet(jia).getByRole("button", { name: "Send to friends" }).click();
  expect(await jia.evaluate(shared)).toEqual([{ title: "Hot pot", url: expect.stringMatching(new RegExp(`${alone.url}\\?from=friend$`)) }]);
});

test("the first page says what's new in this phone's gatherings, until they've been looked at", async ({ browser, request }) => {
  const people = { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2"), 小北: on(days, "eve:2") };
  const more = await plan(request, "周末火锅", { days, people, host: "佳佳" });
  const ready = await plan(request, "打麻将", { days, people, host: "佳佳", invited: ["佳佳", "老王", "小北"] });
  const set = await plan(request, "看电影", { days, people, host: "老王" });
  await act(request, set, { do: "settle", slot: `${days[2]}:eve` });
  const page = await phone(browser);
  await page.addInitScript(
    (all) => {
      if (localStorage.getItem("when.recent")) return;
      for (const [r, key] of all) localStorage.setItem(`when.k.${r.code}`, key as string);
      localStorage.setItem("when.recent", JSON.stringify(all.map(([r]) => r)));
    },
    [
      [{ code: more.code, title: "周末火锅", mine: true, at: Date.now(), days, grain: "periods", n: 1 }, more.host],
      [{ code: ready.code, title: "打麻将", mine: true, at: Date.now(), days, grain: "periods", n: 3 }, ready.host],
      [{ code: set.code, title: "看电影", mine: false, at: Date.now(), days, grain: "periods", n: 3 }, set.keys["佳佳"]],
      // from before the page counted, and gone from the server since
      [{ code: "zzzzzzzz", title: "老早那次", mine: true, at: Date.now(), days }, more.host],
    ] as const,
  );
  await page.goto("/when/");
  const mine = page.locator(".mine a");
  await expect(mine).toHaveText(["周末火锅又有 2 个人填好了", "打麻将都填好了，去定时间", `看电影定了 ${dateLabel(days[2], "zh")}`]);
  for (const i of [0, 1, 2]) await expect(mine.nth(i)).toHaveAttribute("data-news", "");

  // looked at: nothing new there any more, in its place at the front
  await mine.first().click();
  await expect(hero(page)).toContainText("3 个人都能来");
  await page.goBack();
  await expect(mine.first()).toHaveText("周末火锅3 个人填好了");
  await expect(mine.first()).not.toHaveAttribute("data-news", "");
});

test("a guest who's done here can plan one of their own: at the end of the page, and among what's next on the ticket", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  const own = { name: /^我也约一局/ };
  const stranger = await open(browser, p);
  await expect(stranger.getByRole("link", own), "someone still filling in has one thing to do").toHaveCount(0);
  const host = await open(browser, p, "host");
  await expect(host.getByRole("link", own)).toHaveCount(0);
  const guest = await open(browser, p, "老王");
  await expect(guest.getByRole("link", own)).toHaveCount(1);
  await act(request, p, { do: "settle", slot: `${days[2]}:eve` });
  await expect(guest.locator(".next").getByRole("link", own)).toBeVisible();
  await expect(guest.getByRole("link", own)).toHaveCount(1);
  await expect(host.locator(".next")).toBeVisible();
  await expect(host.getByRole("link", own)).toHaveCount(0);
  await guest.getByRole("link", own).click();
  await expect(guest).toHaveURL(/\/when\/$/);
});
