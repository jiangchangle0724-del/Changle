// 一句话填 (2026-12-02): say when you're free in a sentence; the sheet says back what it understood,
// and nothing is filled in until "fill it in". Then it lights up, and can be taken back.
import { expect, test, type Page } from "@playwright/test";
import { addDays, applyReading, PERIOD_PARTS, readSentence, vancouverDay } from "../../src/engine";
import { join, make, phone, saved } from "./helpers";

/** What the engine makes of a sentence for a new gathering's days (today and the 13 after it), as places in the grid. */
function expected(text: string, as: 1 | 2): number[] {
  const today = vancouverDay(Date.now());
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const { answers } = applyReading(readSentence(text, { days, grain: "periods", today }), { days, grain: "periods", today }, {}, {});
  return Object.keys(answers)
    .filter((slot) => answers[slot] === as)
    .map((slot) => days.indexOf(slot.slice(0, 10)) * 5 + PERIOD_PARTS.indexOf(slot.slice(11) as never))
    .sort((a, b) => a - b);
}
const marked = (page: Page, as: string) => page.locator(".grid .cell").evaluateAll((els, as) => els.flatMap((el, i) => (el.getAttribute("data-mine") === as ? [i] : [])), as);

test("say it, see what was understood, fill it in, take it back", async ({ browser }) => {
  const page = await phone(browser);
  const { url } = await make(page, "周末火锅");
  await join(page, url, "Steve");
  await page.locator(".quick-say").click();
  const sheet = page.locator(".sheet");
  await expect(sheet).toContainText("一句话说你什么时候有空");
  // the field is ready to type in, and nothing can be filled in yet
  await expect(sheet.locator("textarea")).toBeFocused();
  const fillIn = sheet.locator(".sheet-foot .btn-primary");
  await expect(fillIn).toBeDisabled();

  const said = "周末都行，工作日晚上可以，周三不行";
  await sheet.locator("textarea").fill(said);
  const heard = sheet.locator(".say-heard li");
  await expect(heard).toHaveCount(3);
  await expect(heard.nth(0)).toContainText("周末");
  await expect(heard.nth(0)).toHaveAttribute("data-said", "yes");
  await expect(heard.nth(1)).toContainText("工作日 晚上");
  await expect(heard.nth(2)).toContainText("周三");
  await expect(heard.nth(2)).toHaveAttribute("data-said", "no");
  const free = expected(said, 2);
  await expect(sheet.locator(".say-heard .hint")).toHaveText(`填好以后：${free.length} 格有空。`);
  // nothing changed on the grid yet
  expect(await marked(page, "yes")).toEqual([]);

  await fillIn.click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  expect(await marked(page, "yes")).toEqual(free);
  await expect(page.locator(".toast")).toContainText("按你说的填好了。");
  // the slots it turned on light up one after another
  expect(await page.locator(".grid .cell[data-wave]").count()).toBe(free.length);
  await saved(page);
  await page.locator(".toast .link-btn").click();
  expect(await marked(page, "yes")).toEqual([]);
  await saved(page);

  // again, and it's what the server keeps
  await page.locator(".quick-say").click();
  await page.locator(".sheet textarea").fill("周六晚上8点以后可能可以");
  await expect(page.locator(".say-heard li")).toHaveCount(1);
  await expect(page.locator(".say-heard li")).toHaveAttribute("data-said", "maybe");
  await expect(page.locator(".say-heard li")).toContainText("20:00 以后");
  await page.locator(".sheet-foot .btn-primary").click();
  await saved(page);
  await page.reload();
  await expect.poll(() => marked(page, "maybe")).toEqual(expected("周六晚上8点以后可能可以", 1));
});

test("phrases to add, and words it doesn't know", async ({ browser }) => {
  const page = await phone(browser);
  const { url } = await make(page, "周末火锅");
  await join(page, url, "Steve");
  await page.locator(".quick-say").click();
  const sheet = page.locator(".sheet");
  await sheet.locator(".say-chips button").filter({ hasText: "周末都行" }).click();
  await sheet.locator(".say-chips button").filter({ hasText: "周五不行" }).click();
  await expect(sheet.locator("textarea")).toHaveValue("周末都行，周五不行");
  await expect(sheet.locator(".say-heard li")).toHaveCount(2);
  await sheet.locator("textarea").fill("哈哈，看你们");
  await expect(sheet.locator(".say-heard")).toContainText("还没看懂");
  await expect(sheet.locator(".sheet-foot .btn-primary")).toBeDisabled();
  // the back button closes it, as every sheet
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("in English", async ({ browser }) => {
  const page = await phone(browser);
  const { url } = await make(page, "Hot pot");
  await join(page, url, "Steve");
  await page.click(".bar-lang");
  await page.locator(".quick-say").click();
  const sheet = page.locator(".sheet");
  await expect(sheet).toContainText("Say when you're free");
  await sheet.locator("textarea").fill("Weekends work, not Sunday morning");
  await expect(sheet.locator(".say-heard li")).toHaveCount(2);
  await expect(sheet.locator(".say-heard li").nth(1)).toContainText("Sun, morning");
  await sheet.locator(".sheet-foot .btn-primary").click();
  expect(await marked(page, "yes")).toEqual(expected("Weekends work, not Sunday morning", 2));
});
