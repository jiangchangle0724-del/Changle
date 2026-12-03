// 多人实时 (2026-12-02): a slot someone else just changed rings, with their name on the first of
// theirs; a time set from this phone flies up into the card at the top, and everyone else who has the
// page open is told and sees the slot light up.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

test("someone else's changes ring, with their name; one's own don't", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(0, "eve")).click();
  await saved(host);
  await expect(host.locator(".cell-ping")).toHaveCount(0);

  const guest = await phone(browser);
  await join(guest, url, "阿May");
  await cell(guest, at(1, "eve")).click();
  await cell(guest, at(2, "eve")).click();
  await saved(guest);
  // on the host's page: a ring on each, the name on the first, and they go
  await expect(cell(host, at(1, "eve")).locator(".cell-ping")).toHaveCount(1);
  await expect(cell(host, at(1, "eve")).locator(".cell-ping")).toHaveAttribute("data-up", "");
  await expect(cell(host, at(1, "eve")).locator(".cell-ping span")).toHaveText("阿May");
  await expect(host.locator(".cell-ping")).toHaveCount(0, { timeout: 6000 });
  // taking one back rings too, not lit
  await cell(guest, at(2, "eve")).click();
  await cell(guest, at(2, "eve")).click();
  await saved(guest);
  await expect(cell(host, at(2, "eve")).locator(".cell-ping")).not.toHaveAttribute("data-up", "");
  // nobody's own taps ring on their own page
  await expect(guest.locator(".cell-ping")).toHaveCount(0);
});

test("the time set flies up for the host; everyone else is told, and it lights", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(1, "eve")).click();
  await saved(host);
  const guest = await phone(browser);
  await join(guest, url, "阿May");
  await cell(guest, at(1, "eve")).click();
  await saved(guest);
  await cell(guest, at(1, "eve")).scrollIntoViewIfNeeded();
  const guestSees = (await cell(guest, at(1, "eve")).boundingBox())!.y;

  await host.locator(".best").scrollIntoViewIfNeeded();
  // count the card's flights
  await host.evaluate(() => {
    const animate = Element.prototype.animate;
    (window as unknown as { flew: number }).flew = 0;
    Element.prototype.animate = function (this: Element, ...args: Parameters<Element["animate"]>) {
      if (this.classList.contains("set")) (window as unknown as { flew: number }).flew++;
      return animate.apply(this, args);
    };
  });
  await host.locator(".best .btn-primary").first().click();
  await expect(host.locator(".set")).toBeVisible();
  await expect.poll(() => host.evaluate(() => scrollY)).toBe(0);
  await expect.poll(() => host.evaluate(() => (window as unknown as { flew: number }).flew)).toBe(1);

  // the guest's page is told, its slot lights for a moment, and what they were looking at stays put
  // (the card coming in above it doesn't push it away)
  await expect(guest.locator(".toast")).toContainText("刚定了");
  await expect(guest.locator(".cell[data-just-set]")).toHaveCount(1);
  expect(Math.abs((await cell(guest, at(1, "eve")).boundingBox())!.y - guestSees)).toBeLessThan(40);
  await expect(guest.locator(".cell[data-just-set]")).toHaveCount(0, { timeout: 6000 });
  // opened again, a time already set is just there: nothing lights, nobody is told
  await guest.reload();
  await expect(guest.locator(".set")).toBeVisible();
  await expect(guest.locator(".cell[data-just-set]")).toHaveCount(0);
  await expect(guest.locator(".toast")).toHaveCount(0);
});
