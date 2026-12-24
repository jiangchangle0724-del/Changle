// The thumbs (src/client/fingers.ts): two and three of them on the glass at once, a line that drops under one, the
// phone's back button in the middle of a round. Chromium only, for the fingers: it's the one whose glass a test can
// put several on (Input.dispatchTouchEvent).
import { expect, type Page } from "@playwright/test";
import { newRoom, noErrors, phone, test, until, view } from "./helpers";

interface Finger {
  id: number;
  x: number;
  y: number;
}

/** A phone's glass: every finger on it is named each time, as the browser is told. */
async function glassOf(page: Page) {
  const line = await page.context().newCDPSession(page);
  const on: Finger[] = [];
  let ids = 1;
  const say = (type: string, touchPoints: Finger[]) => line.send("Input.dispatchTouchEvent" as never, { type, touchPoints } as never);
  return {
    on,
    async down(x: number, y: number): Promise<Finger> {
      const finger = { id: ids++, x, y };
      on.push(finger);
      await say("touchStart", on);
      return finger;
    },
    async move(finger: Finger, x: number, y: number) {
      Object.assign(finger, { x, y });
      await say("touchMove", on);
    },
    async up(finger: Finger) {
      on.splice(on.indexOf(finger), 1);
      await say("touchEnd", [finger]);
    },
    async cancel() {
      on.length = 0;
      await say("touchCancel", []);
    }
  };
}

/** A round against the computer, under way. */
async function playing(page: Page) {
  await page.goto("/hide/practice?arena=plaza&flat=1");
  await until(page, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs <= 0, 20_000);
}
const middle = async (page: Page, what: string) => {
  const box = (await page.locator(what).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const punches = (page: Page) => page.evaluate(() => (window as unknown as { buzzes: number }).buzzes);
/** (a punch taken buzzes the phone) */
const countPunches = (page: Page) =>
  page.addInitScript(() => {
    (window as unknown as { buzzes: number }).buzzes = 0;
    Object.defineProperty(navigator, "vibrate", { value: () => ((window as unknown as { buzzes: number }).buzzes++, true) });
  });

test("the stick and the fist follow fingers without a single pointer event, and let go as they lift", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "several fingers at once");
  const me = await phone(browser, "Steve");
  await countPunches(me);
  // (what Chromium does for good once it has taken one of several fingers for a swipe)
  await me.addInitScript(() => {
    for (const name of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) window.addEventListener(name, (event) => event.stopImmediatePropagation(), true);
  });
  await playing(me);
  const glass = await glassOf(me);
  const stick = me.locator(".stick");
  const thumb = await glass.down(200, 260);
  await expect(stick).toHaveClass(/is-held/);
  await glass.move(thumb, 254, 260);
  await expect(stick).toHaveClass(/is-running/);
  // the other thumb, while the first pushes on
  const fist = await middle(me, ".move-punch");
  const other = await glass.down(fist.x, fist.y);
  await expect.poll(() => punches(me)).toBe(1);
  await expect(stick).toHaveClass(/is-held/);
  await glass.up(other);
  await glass.up(thumb);
  await expect(stick).not.toHaveClass(/is-held/);
  noErrors(me);
});

test("with one thumb on the stick, the other opens the menu, and the first is still walking", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "several fingers at once");
  const me = await phone(browser, "Steve");
  await playing(me);
  const glass = await glassOf(me);
  const thumb = await glass.down(200, 260);
  await glass.move(thumb, 230, 260);
  const menu = await middle(me, ".hud-btn:not(.hud-full)");
  const other = await glass.down(menu.x, menu.y);
  await glass.up(other);
  await expect(me.locator(".sheet.is-open")).toBeVisible();
  await expect(me.locator(".stick")).toHaveClass(/is-held/);
  await glass.up(thumb);
  await expect(me.locator(".stick")).not.toHaveClass(/is-held/);
  noErrors(me);
});

test("three fingers pressing at random: none on the glass, and the stick's at rest; one on the stick, and it's held", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "several fingers at once");
  const me = await phone(browser, "Steve");
  await playing(me);
  const glass = await glassOf(me);
  const spots = [{ x: 190, y: 220 }, { x: 190, y: 220 }, await middle(me, ".move-punch"), await middle(me, ".move-blend"), { x: 450, y: 180 }, { x: 420, y: 24 }];
  let seed = 7919 * 3;
  const chance = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let round = 0; round < 16; round++) {
    for (let n = 4 + Math.floor(chance() * 12); n > 0; n--) {
      const what = chance();
      if (glass.on.length < 3 && (what < 0.45 || !glass.on.length)) {
        const spot = spots[Math.floor(chance() * spots.length)];
        await glass.down(spot.x + (chance() - 0.5) * 40, Math.max(4, spot.y + (chance() - 0.5) * 40));
      } else {
        const finger = glass.on[Math.floor(chance() * glass.on.length)];
        if (what < 0.8) await glass.move(finger, Math.min(840, Math.max(4, finger.x + (chance() - 0.5) * 150)), Math.min(386, Math.max(4, finger.y + (chance() - 0.5) * 150)));
        else if (what < 0.96) await glass.up(finger);
        else await glass.cancel();
      }
    }
    while (glass.on.length) await glass.up(glass.on[0]);
    await expect(me.locator(".stick")).not.toHaveClass(/is-held/, { timeout: 2_000 });
    const thumb = await glass.down(200, 260);
    await expect(me.locator(".stick"), `round ${round}`).toHaveClass(/is-held/, { timeout: 2_000 });
    await glass.up(thumb);
  }
  noErrors(me);
});

test("the line drops under a thumb that never leaves the stick: when it's back, so is the walking", async ({ browser, browserName, request }) => {
  test.skip(browserName !== "chromium", "several fingers at once");
  const code = await newRoom(request, { test: { roundMs: 60_000 } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia");
  let down = false;
  let cut!: () => Promise<void>;
  await steve.routeWebSocket(/\/ws\?/, (socket) => {
    if (down) return socket.close();
    const server = socket.connectToServer();
    cut = async () => {
      await socket.close();
      await server.close();
    };
  });
  for (const page of [steve, mia]) {
    await page.goto(`/hide/r/${code}?flat=1`);
    await expect(page.locator(".lobby")).toBeVisible();
  }
  await steve.getByRole("button", { name: "开始" }).click();
  await until(steve, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs <= 0, 20_000);
  const glass = await glassOf(steve);
  const mine = async () => (await view(steve))!.game!.avatars.find((avatar) => avatar.me)!;
  // (up to begin with; then towards the far side of the place, whichever that is: there's room to walk)
  const way = (await mine()).x > 50 ? -1 : 1;
  const thumb = await glass.down(200, 260);
  await glass.move(thumb, 200, 228);
  await expect(steve.locator(".stick")).toHaveClass(/is-held/);
  down = true;
  await cut();
  await expect(steve.locator(".controls")).toHaveCount(0);
  await glass.move(thumb, 200 + way * 32, 260);
  down = false;
  await expect(steve.locator(".stick")).toHaveClass(/is-held/, { timeout: 15_000 });
  // (walking the way the thumb points now, without having been lifted)
  await expect.poll(async () => (await mine()).vx * way).toBeGreaterThan(1);
  await glass.up(thumb);
  await expect(steve.locator(".stick")).not.toHaveClass(/is-held/);
  await expect.poll(async () => Math.abs((await mine()).vx)).toBeLessThan(0.3);
  noErrors(steve, mia);
});

test("the back button during a round with friends brings up the menu, and doesn't leave", async ({ browser, request }) => {
  const code = await newRoom(request, { test: { roundMs: 60_000 } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia");
  await steve.goto("/hide/credits");
  for (const page of [steve, mia]) {
    await page.goto(`/hide/r/${code}?flat=1`);
    await expect(page.locator(".lobby")).toBeVisible();
  }
  await steve.getByRole("button", { name: "开始" }).click();
  await expect(steve.locator(".controls")).toBeVisible();
  await expect.poll(() => steve.evaluate(() => !!(history.state as { hcRound?: boolean } | null)?.hcRound)).toBe(true);
  for (let times = 0; times < 2; times++) {
    await steve.evaluate(() => history.back());
    await expect(steve.locator(".sheet.is-open")).toBeVisible();
    // (and again: the menu goes, the round's still there)
    await steve.evaluate(() => history.back());
    await expect(steve.locator(".sheet.is-open")).toHaveCount(0);
    await expect(steve.locator(".controls")).toBeVisible();
  }
  expect(new URL(steve.url()).pathname).toBe(`/hide/r/${code}`);
  noErrors(steve, mia);
});
