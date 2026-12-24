// The sun shines on a phone whose graphics chip can't compare depths (src/client/ui/softShadows.ts): it doesn't say so,
// and with the soft shadows every other phone has, the whole place would lie in shade, as it did in Apple's iPhone
// simulator (2026-12-24). In 3D (playwright.config.ts, the project "3d").
import { expect, type Page } from "@playwright/test";
import { noErrors, phone, test } from "./helpers";

/** How the shadows are looked up: does the arena's own picture ask the chip to compare? (`broken`: every comparison fails, as there) */
async function asksToCompare(me: Page, broken: boolean): Promise<boolean> {
  await me.addInitScript((never) => {
    const { prototype } = WebGL2RenderingContext;
    const set = prototype.texParameteri;
    const page = window as unknown as { compared: boolean };
    page.compared = false;
    prototype.texParameteri = function (target, name, value) {
      if (name === this.TEXTURE_COMPARE_MODE && value === this.COMPARE_REF_TO_TEXTURE && this.canvas.width > 1) page.compared = true;
      return set.call(this, target, name, never && name === this.TEXTURE_COMPARE_FUNC ? this.NEVER : value);
    };
  }, broken);
  await me.goto("/hide/practice?arena=plaza&play=classic");
  await expect(me.locator(".arena--3d canvas")).toBeVisible({ timeout: 30_000 });
  await expect(me.locator(".arena__cover")).toHaveClass(/is-gone/, { timeout: 60_000 });
  return me.evaluate(() => (window as unknown as { compared: boolean }).compared);
}

test("the chip compares depths for soft shadows, and where it can't, the shadows have hard edges instead", async ({ browser }) => {
  const well = await phone(browser, "Mia");
  expect(await asksToCompare(well, false)).toBe(true);
  noErrors(well);
  await well.close();
  const poor = await phone(browser, "Steve");
  expect(await asksToCompare(poor, true)).toBe(false);
  noErrors(poor);
});
