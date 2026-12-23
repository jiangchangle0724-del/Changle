// The turntable on the first page under a finger, on a phone much slower than this computer (an Android
// phone in Google's emulator showed it, 2026-12-23): the dish it passes writes the title, and the title
// came back late, for a dish already gone by, and turned it back to that.
import { expect, test } from "@playwright/test";
import { ACTIVITIES, activityTitle } from "../../src/engine";
import { closePhones, phone } from "./helpers";

test.skip(({ browserName }) => browserName !== "chromium", "only Chrome can be slowed down, and touched, from outside");
test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("flicked on a slow phone, it goes as far as on a quick one, and the title says what's in front", async ({ browser }) => {
  const page = await phone(browser);
  /** How many dishes further it came to rest. */
  const flicked = async (slower: number) => {
    await page.goto("/when/");
    const front = page.locator('.wheel-dish[aria-pressed="true"]');
    const name = page.locator('input[name="title"]');
    await expect(name).toHaveValue("吃火锅");
    await page.waitForTimeout(1500);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: slower });
    const { x, y, width, height } = (await front.boundingBox())!;
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", dx = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + width / 2 + dx, y: y + height / 2 }] });
    // as fast as a finger, whether the page keeps up or not
    const sent = [touch("touchStart")];
    for (let i = 1; i <= 7; i++) {
      await new Promise((next) => setTimeout(next, 10));
      sent.push(touch("touchMove", -20 * i));
    }
    await Promise.all([...sent, touch("touchEnd")]);
    // it has come to rest once nothing changes for a while
    let [was, since] = ["", Date.now()];
    const still = async () => {
      const now = `${await name.inputValue()}|${await front.getAttribute("aria-label")}`;
      if (now !== was) [was, since] = [now, Date.now()];
      return Date.now() - since > 1500;
    };
    await expect.poll(still, { timeout: 20_000 }).toBe(true);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const [title, dish] = was.split("|");
    const at = ACTIVITIES.findIndex((activity) => (activityTitle(activity, "zh") || "自己写一个") === dish);
    expect(title).toBe(activityTitle(ACTIVITIES[at], "zh"));
    return at;
  };
  const quick = await flicked(1);
  expect(quick).toBeGreaterThan(3);
  // (give or take one: no two flicks are the same)
  for (const slower of [8, 16]) expect(Math.abs((await flicked(slower)) - quick)).toBeLessThanOrEqual(1);
});
