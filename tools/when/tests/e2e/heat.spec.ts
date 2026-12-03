// The everyone grid's shading and hover, from Crab Fit (2026-11-29): a slot is lit against the most
// any slot has, so the best are the brightest even when few can come; on a computer, the mouse
// resting on a slot shows everyone's names beside it.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

async function threeOfThem(browser: Parameters<typeof phone>[0], host: Awaited<ReturnType<typeof phone>>) {
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(0, "eve")).click();
  await saved(host);
  for (const name of ["阿May", "小王"]) {
    const guest = await phone(browser);
    await join(guest, url, name);
    await cell(guest, at(1, "eve")).click();
    if (name === "小王") (await cell(guest, at(0, "eve")).click(), await cell(guest, at(0, "eve")).click());
    await saved(guest);
  }
  return url;
}

test("the slot most can make is the brightest, though 2 of 3 can", async ({ browser }) => {
  const host = await phone(browser);
  await threeOfThem(browser, host);
  await host.locator(".seg button").nth(1).click();
  await expect(cell(host, at(1, "eve"))).toHaveAttribute("data-heat", "4");
  await expect(cell(host, at(0, "eve"))).toHaveAttribute("data-heat", "2");
  await expect(cell(host, at(2, "eve"))).toHaveAttribute("data-heat", "0");
  await expect(host.locator(".seg + .hint")).toContainText("最亮的格子有空的人最多");
  // a phone shows no card when touched: a tap opens the list instead
  await cell(host, at(1, "eve")).hover();
  await expect(host.locator(".hover-card")).toHaveCount(0);
});

test("on a computer, resting on a slot shows who's free there, and goes", async ({ browser }) => {
  const host = await phone(browser);
  const url = await threeOfThem(browser, host);
  const desk = await phone(browser, { isMobile: false, hasTouch: false, viewport: { width: 1200, height: 640 } });
  await desk.goto(url);
  await desk.locator(".seg button").nth(1).click();
  await cell(desk, at(0, "eve")).hover();
  const card = desk.locator(".hover-card");
  await expect(card).toBeVisible();
  await expect(card.locator("b")).toContainText("晚上");
  await expect(card.locator("small")).toHaveText("3 个人里 1 个有空，小王 可以调");
  await expect(card.locator("li")).toHaveText(["Steve", "阿May", "小王"]);
  await expect(card.locator('li[data-answer="yes"]')).toHaveText("Steve");
  await expect(card.locator('li[data-answer="maybe"]')).toHaveText("小王");
  await expect(card.locator('li[data-answer="no"]')).toHaveText("阿May");
  await expect(card).toHaveCSS("pointer-events", "none");
  // a tap opens the full list, and the card makes way for it
  await cell(desk, at(0, "eve")).click();
  await expect(desk.locator(".sheet")).toBeVisible();
  await expect(card).toHaveCount(0);
  await desk.keyboard.press("Escape");
  await expect(desk.locator(".sheet")).toHaveCount(0);
  // off the slot, or a scroll: gone
  await desk.mouse.move(5, 5);
  await expect(card).toHaveCount(0);
  // a scroll moves the slots under a still mouse: the card never stays behind where a slot was. It
  // goes, and comes back beside whatever slot the mouse rests on once the browser sees it there.
  await cell(desk, at(1, "eve")).hover();
  await expect(card).toBeVisible();
  const box = (await cell(desk, at(1, "eve")).boundingBox())!;
  const [mx, my] = [box.x + box.width / 2, box.y + box.height / 2];
  const before = { top: (await card.boundingBox())!.y, scroll: await desk.evaluate(() => scrollY) };
  await desk.mouse.wheel(0, 120);
  await expect.poll(() => desk.evaluate(() => scrollY)).toBeGreaterThan(before.scroll);
  await expect
    .poll(() =>
      desk.evaluate(
        ([x, y]) => {
          const shown = document.querySelector(".hover-card");
          if (!shown) return "gone";
          const under = document.elementFromPoint(x, y)?.closest(".cell")?.getBoundingClientRect();
          const top = shown.getBoundingClientRect().top;
          return under && Math.abs(top - (under.bottom + 8)) < 2 ? "beside" : `left at ${top}`;
        },
        [mx, my],
      ),
    )
    .toMatch(/^(gone|beside)$/);
  // (gone, or back beside the slot now under the mouse: never where it was; a browser that doesn't
  // look again under a still mouse after a scroll leaves it gone)
  expect((await card.count()) ? (await card.boundingBox())?.y : undefined).not.toBe(before.top);
  // only in "everyone"
  await desk.locator(".seg button").nth(0).click();
  await cell(desk, at(1, "eve")).hover();
  await expect(card).toHaveCount(0);
});

test("the fullest slots glow, and today's row says so", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(1, "eve")).click();
  await saved(host);
  await expect(host.locator(".grid-row[data-today]")).toHaveCount(1);
  await expect(host.locator(".grid-row[data-today] .grid-date b")).toHaveText("今天");
  await host.locator(".seg button").nth(1).click();
  await expect(cell(host, at(1, "eve"))).toHaveAttribute("data-heat", "4");
  expect(await cell(host, at(1, "eve")).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
  await host.click(".bar-lang");
  await expect(host.locator(".grid-row[data-today] .grid-date b")).toHaveText("Today");
});
