// The main screens read by axe, by day and by night (the same checker and rules as the site's): nothing
// serious or critical (contrast, names, labels, roles); and nothing to tap is smaller than 44 px.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { phone, settle, test } from "./help";

async function check(page: Page, where: string) {
  const top = (await page.locator("dialog[open]").count()) ? "dialog[open]:last-of-type" : "body";
  const found = await new AxeBuilder({ page }).include(top).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = found.violations.filter((v) => v.impact === "serious" || v.impact === "critical").flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} — ${n.html.slice(0, 90)}`));
  expect(bad, where).toEqual([]);
  const small = await page.evaluate((sel) => {
    const out: string[] = [];
    for (const e of document.querySelector(sel)!.querySelectorAll<HTMLElement>("a[href],button,summary")) {
      const b = e.getBoundingClientRect();
      // (links in a line of text, what's hidden, the scrim)
      if (b.width < 3 || !e.checkVisibility({ visibilityProperty: true }) || e.closest(".fine,footer p,.vh") || e.tabIndex < 0) continue;
      const after = getComputedStyle(e, "::after");
      const more = after.content !== "none" && after.position === "absolute" ? -2 * Math.min(0, parseFloat(after.top) || 0) : 0;
      if (b.height + more < 43.5 || b.width < 43.5) out.push(`${e.className} ${b.width.toFixed(0)}×${b.height.toFixed(0)}`);
    }
    return [...new Set(out)];
  }, top);
  expect(small, `${where}: too small to tap`).toEqual([]);
}
const still = { reducedMotion: "reduce" } as const;

test("the page by day, by night and in English", async ({ browser }) => {
  await check(await phone(browser, "/go/?lang=zh", still), "day");
  await check(await phone(browser, "/go/?lang=zh", { ...still, at: "2026-12-22T18:40" }), "night");
  await check(await phone(browser, "/go/?lang=en&day=weekend", { ...still, locale: "en-CA" }), "English, the weekend");
  await check(await phone(browser, "/go/?lang=zh&cat=career&area=richmond", still), "nothing there");
});

test("its sheets: an event, the search, the calendar, the areas, the die, the wallet", async ({ browser }) => {
  const page = await phone(browser, "/go/?lang=zh", still);
  const open = async (what: string, tap: string) => {
    await page.locator(tap).first().tap();
    await settle(page);
    await check(page, what);
  };
  const back = async () => {
    await page.goBack();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await settle(page);
  };
  await open("an event", ".left .tk .tk-a");
  await back();
  await open("the calendar", ".when-cal");
  await back();
  await open("the areas", "[data-open=areas]");
  await back();
  await open("the die", "[data-go=roll]");
  await back();
  await page.locator(".left .tk .save").first().tap();
  await open("the wallet", "[data-go=mine]");
  await back();
  await open("the search", "[data-go=search]");
});
