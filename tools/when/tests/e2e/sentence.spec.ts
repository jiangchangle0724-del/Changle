// 说一句 (2026-12-02): say when you're free in a sentence; the sheet says back what it understood, and
// nothing is filled in until "fill it in". Then it lights up, and can be taken back.
import { expect, test, type Page } from "@playwright/test";
import { applyReading, readSentence, vancouverDay, type Answers } from "../../src/engine";
import { ahead, closePhones, closeSheet, done, edit, on, open, plan, said, savedAs, sheet, sit, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(14);
const ctx = { days, grain: "periods" as const, today: vancouverDay(Date.now()) };
/** What the engine makes of a sentence for these days, on top of `was`. */
const meant = (text: string, was: Answers = {}): Answers => applyReading(readSentence(text, ctx), ctx, was, {}).answers;
/** What the grid shows as mine. */
const marked = (page: Page) => page.locator(".grid-fill .cell").evaluateAll((els) => Object.fromEntries(els.flatMap((el) => (el.getAttribute("data-mine") === "no" ? [] : [[(el as HTMLElement).dataset.slot, el.getAttribute("data-mine") === "yes" ? 2 : 1]]))));
const say = async (page: Page, words: string) => {
  await page.getByRole("button", { name: "说一句" }).click();
  await sheet(page).locator("textarea").fill(words);
};

test("say it, see what was understood, fill it in, take it back", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: {} } });
  const page = await open(browser, p, "Steve");
  await edit(page);
  await page.getByRole("button", { name: "说一句" }).click();
  await expect(sheet(page).locator("h2")).toHaveText("说说你什么时候有空");
  // the field is ready to type in, and nothing can be filled in yet
  await expect(sheet(page).locator("textarea")).toBeFocused();
  const fillIn = sheet(page).getByRole("button", { name: "就这样填" });
  await expect(fillIn).toBeDisabled();

  const words = "周末都行，工作日晚上可以，周三不行";
  await sheet(page).locator("textarea").fill(words);
  const heard = sheet(page).locator(".say-heard li");
  await expect(heard).toHaveCount(3);
  await expect(heard.nth(0)).toContainText("周末");
  await expect(heard.nth(0)).toHaveAttribute("data-said", "yes");
  await expect(heard.nth(1)).toContainText("工作日 晚上");
  await expect(heard.nth(2)).toContainText("周三");
  await expect(heard.nth(2)).toHaveAttribute("data-said", "no");
  const want = meant(words);
  await expect(sheet(page).locator(".say-heard .hint")).toHaveText(`填好以后：${Object.keys(want).length} 格有空。`);
  // nothing changed on the grid yet
  expect(await marked(page)).toEqual({});

  await fillIn.click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(said(page)).toContainText(`填了 ${Object.keys(want).length} 格`);
  // dawn has no row until someone asks for it: what shows is what was meant for the rest of the day
  const seen = Object.fromEntries(Object.entries(want).filter(([slot]) => !slot.endsWith(":dawn")));
  await expect.poll(async () => Object.fromEntries(Object.entries(await marked(page)).filter(([slot]) => !slot!.endsWith(":dawn")))).toEqual(seen);
  await savedAs(request, p.code, "Steve", want);
  await page.getByRole("button", { name: "撤销" }).click();
  expect(await marked(page)).toEqual({});
  await savedAs(request, p.code, "Steve", {});

  // "maybe" is 尽量来, and "after eight" keeps its hours
  await say(page, "周六晚上8点以后可能可以");
  await expect(heard).toHaveCount(1);
  await expect(heard).toHaveAttribute("data-said", "maybe");
  await expect(heard).toContainText("20:00 以后");
  await fillIn.click();
  const maybe = meant("周六晚上8点以后可能可以");
  await savedAs(request, p.code, "Steve", maybe);
  const times = (await stateOf(request, p.code)).people[0].times!;
  expect(Object.values(times)).toEqual(Object.keys(maybe).map(() => [1200, 1439]));
  // the same again changes nothing, and says so
  await say(page, "周六晚上8点以后可能可以");
  await expect(sheet(page).locator(".say-heard .hint")).toHaveText("跟你现在填的一样。");
  await expect(fillIn).toBeDisabled();
});

test("someone new says it before anything else, then who they are; phrases to add, and words it doesn't know", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days });
  const page = await open(browser, p);
  await page.getByRole("button", { name: "说一句" }).click();
  await sheet(page).getByRole("button", { name: "+ 周末都行" }).click();
  await sheet(page).getByRole("button", { name: "+ 周五不行" }).click();
  await expect(sheet(page).locator("textarea")).toHaveValue("周末都行，周五不行");
  await expect(sheet(page).locator("textarea")).toBeFocused();
  await expect(sheet(page).locator(".say-heard li")).toHaveCount(2);
  await sheet(page).locator("textarea").fill("哈哈，看你们");
  await expect(sheet(page).locator(".say-heard")).toContainText("还没看懂");
  await expect(sheet(page).getByRole("button", { name: "就这样填" })).toBeDisabled();
  // the back button closes it, as every sheet
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);

  await say(page, "周末都行");
  await sheet(page).getByRole("button", { name: "就这样填" }).click();
  await sit(page, "阿May");
  await savedAs(request, p.code, "阿May", meant("周末都行"));
});

test("in English", async ({ browser, request }) => {
  const p = await plan(request, "Hot pot", { days, people: { Steve: on(days, "noon:0") } });
  const page = await open(browser, p, "Steve", { locale: "en-CA" });
  await edit(page);
  await page.getByRole("button", { name: "Say it" }).click();
  await expect(sheet(page).locator("h2")).toHaveText("Say when you're free");
  await sheet(page).locator("textarea").fill("Weekends work, not Sunday morning");
  await expect(sheet(page).locator(".say-heard li")).toHaveCount(2);
  await expect(sheet(page).locator(".say-heard li").nth(1)).toContainText("Sun, morning");
  await sheet(page).getByRole("button", { name: "Fill it in" }).click();
  await savedAs(request, p.code, "Steve", meant("Weekends work, not Sunday morning", on(days, "noon:0")));
  await expect(done(page)).toHaveText("Done");
  // and closing the sheet by its own button leaves everything as it is
  await page.getByRole("button", { name: "Say it" }).click();
  await sheet(page).locator("textarea").fill("not Saturday");
  await closeSheet(page);
  expect((await stateOf(request, p.code)).people[0].answers).toEqual(meant("Weekends work, not Sunday morning", on(days, "noon:0")));
});
