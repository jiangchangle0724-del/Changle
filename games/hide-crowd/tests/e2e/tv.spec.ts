// The big screen: a real TV layout at 1920 x 1080 and 1280 x 720, and nobody marked as a player.
import { expect, type Page } from "@playwright/test";
import { bigTargets, newRoom, noErrors, noSideScroll, phone, screen, shot, test, until, view } from "./helpers";

/** Everything on the stage stays on the screen. */
async function fits(page: Page) {
  const out = await page.evaluate(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return [...document.querySelectorAll<HTMLElement>(".tv-stage *")]
      // (a how-to-play film is a long strip behind its window: the window counts)
      .filter((el) => el.offsetParent !== null && !el.closest(".tv-over") && !el.matches(".film *") && el.getBoundingClientRect().width > 0)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1)
      .map(({ el, r }) => `${el.className} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.right)},${Math.round(r.bottom)}`);
  });
  expect(out).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
}

test("the big screen shows the whole crowd, fits a 1080p and a 720p TV, and never marks who is a player", async ({ browser, request }) => {
  // (two big screens and two phones at once: a busy machine needs longer)
  test.slow();
  const code = await newRoom(request, { test: { roundMs: 30_000 } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia");
  const tv = await screen(browser, 1920, 1080);
  await steve.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".lobby")).toBeVisible();
  await mia.goto(`/hide/r/${code}?flat=1`);
  // (the big screen draws in 3D here, where the browser can; the phones are flat to keep the test light)
  await tv.goto(`/hide/tv/${code}`);
  await expect(tv.locator(".tv-lobby .seats")).toContainText("Mia");
  await expect(tv.locator(".qr")).toBeVisible();
  await fits(tv);
  await shot(tv, "tv-lobby-1920");
  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.waitForTimeout(400);
  await fits(tv);
  await shot(tv, "tv-lobby-1280");

  await steve.getByRole("button", { name: "开始" }).click();
  await until(tv, (v) => v.phase === "playing");
  await expect(tv.locator(".tv-bar .head")).toHaveCount(2);
  await expect(tv.locator(".arena__canvas, .flat-arena").first()).toBeVisible();
  // the players move, so the frames have something to give away if they could
  await steve.locator(".stick").hover();
  for (let i = 0; i < 10; i++) {
    const v = (await view(tv))!;
    expect(v.you.role).toBe("screen");
    expect(v.game!.me).toBeNull();
    expect(v.game!.avatars.length).toBe(20);
    expect(v.game!.avatars.filter((a) => a.me)).toEqual([]);
    expect(v.players.some((p) => p.you)).toBe(false);
    const text = JSON.stringify(v);
    for (const secret of ["ownerId", '"kind":"player"', '"kind":"npc"', "human-", "npc-", "maxSpeed"]) expect(text).not.toContain(secret);
    await tv.waitForTimeout(150);
  }
  // nothing on the big screen's page marks a body: no "you" in the flat arena either
  await expect(tv.locator(".flat-avatar.is-me, .flat-avatar__you")).toHaveCount(0);
  await tv.waitForTimeout(1_500);
  await fits(tv);
  await shot(tv, "tv-round-1280");
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.waitForTimeout(800);
  await fits(tv);
  await shot(tv, "tv-round-1920");
  // each phone sees its own body, and only its own
  const s = (await view(steve))!;
  const m = (await view(mia))!;
  expect(s.game!.avatars.filter((a) => a.me).length).toBe(1);
  expect(m.game!.avatars.filter((a) => a.me).length).toBe(1);
  expect(s.game!.avatars.findIndex((a) => a.me)).not.toBe(m.game!.avatars.findIndex((a) => a.me));
  noErrors(steve, mia, tv);
});

test("a big screen that can't be heard yet: the host's phone says to tap it; one click, and the room knows", async ({ browser, request, browserName }) => {
  // (a headless WebKit has no sound to unlock)
  test.skip(browserName !== "chromium", "Chromium only");
  const code = await newRoom(request);
  const steve = await phone(browser, "Steve");
  const tv = await screen(browser);
  await steve.goto(`/hide/r/${code}?flat=1`);
  await tv.goto(`/hide/tv/${code}?flat=1`);
  // a big screen nobody has clicked can't make a sound: it's there, and no speaker
  await until(steve, (v) => v.screens === 1 && v.speakers === 0);
  await expect(steve.locator(".lobby-tv")).toHaveText("大屏还没有声音：去点一下大屏");
  await tv.getByRole("button", { name: "点一下开声音" }).click();
  await until(steve, (v) => v.speakers === 1);
  await expect(steve.locator(".lobby-tv")).toHaveText("1 块大屏在看");
  // reloaded, its sound is locked again until the next click
  await tv.reload();
  await until(steve, (v) => v.screens === 1 && v.speakers === 0);
  noErrors(steve, tv);
});

test("with a big screen up, everyone in the lobby is already in its crowd: a phone's stick walks them there, and a punch finds a friend", async ({ browser, request }) => {
  const code = await newRoom(request);
  const steve = await phone(browser, "Steve");
  // (one of them upright: the lobby reads either way)
  const mia = await phone(browser, "Mia", "zh", { size: { width: 390, height: 844 } });
  await steve.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".lobby")).toBeVisible();
  // no big screen, no floor to warm up on
  await expect(steve.locator(".warm-stick")).toHaveCount(0);
  const tv = await screen(browser, 1280, 720);
  await tv.goto(`/hide/tv/${code}?flat=1`);
  await until(steve, (v) => v.stage);
  await mia.goto(`/hide/r/${code}?flat=1`);
  for (const page of [steve, mia]) {
    await expect(page.locator(".warm-stick")).toBeVisible();
    await expect(page.locator(".warm-fist")).toBeVisible();
    await noSideScroll(page);
    await bigTargets(page);
  }
  // both have dropped into the crowd, by name, and the floor has the middle of the screen, clear of the rest
  const named = (name: string) => tv.locator(".flat-avatar", { has: tv.locator(".flat-avatar__you", { hasText: name }) });
  await expect(named("Steve")).toHaveCount(1);
  await expect(named("Mia")).toHaveCount(1);
  await expect(tv.locator(".tv-lobby.is-playing .tv-warm")).toBeVisible();
  await expect(tv.locator(".tv-goal")).toBeHidden();
  const floor = (await tv.locator(".flat-arena").boundingBox())!;
  const code2 = (await tv.locator(".tv-join").boundingBox())!;
  const seats = (await tv.locator(".tv-lobby .seats").boundingBox())!;
  expect(floor.x + floor.width).toBeLessThanOrEqual(code2.x);
  expect(floor.y + floor.height).toBeLessThanOrEqual(seats.y + 1);
  await tv.waitForTimeout(900);
  await fits(tv);
  await shot(tv, "tv-warm-1280");
  await shot(steve, "lobby-warm-sideways");
  await shot(mia, "lobby-warm-upright");

  // Steve walks over to Mia, whoever is in between, and swings until it's her
  const at = async (name: string) => {
    const box = (await named(name).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const stick = (await steve.locator(".warm-stick").boundingBox())!;
  const middle = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  await steve.mouse.move(middle.x, middle.y);
  await steve.mouse.down();
  const unit = floor.width / 100;
  const from = await at("Steve");
  await expect
    .poll(
      async () => {
        const [me, her] = [await at("Steve"), await at("Mia")];
        const away = { x: (her.x - me.x) / unit, y: (her.y - me.y) / (floor.height / 58) };
        const far = Math.hypot(away.x, away.y) || 1;
        await steve.mouse.move(middle.x + (away.x / far) * 40, middle.y + (away.y / far) * 40);
        if (far < 7) await steve.locator(".warm-fist").dispatchEvent("pointerdown");
        return steve.locator(".warm-said").count();
      },
      { timeout: 45_000, intervals: [120] }
    )
    .toBe(1);
  await expect(steve.locator(".warm-said")).toHaveText("打中了 Mia！");
  await expect(mia.locator(".warm-said")).toHaveText("被 Steve 打中了");
  await steve.mouse.up();
  const to = await at("Steve");
  expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(3 * unit);
  // nothing of it is in the room's own story: no round, no score
  const v = (await view(steve))!;
  expect(v.phase).toBe("lobby");
  expect(v.players.every((p) => p.score === 0)).toBe(true);
  noErrors(steve, mia, tv);
});

test("变回玩家 and 退出: the two ways off the big screen, asked first when people are looking at it, and never pressed unseen", async ({ browser, request }) => {
  const code = await newRoom(request, { table: "ABCD", test: { roundMs: 60_000 } });
  const tv = await screen(browser, 1280, 720);
  // the site's pages, as stand-ins
  await tv.route((url) => url.pathname === "/" || url.pathname === "/t/ABCD", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>site</title><p>site</p>" }));
  const way = (name: string) => tv.locator(".tv-ways").getByRole("button", { name });
  const asked = tv.locator("dialog.tv-ask");
  const wake = async () => {
    await tv.mouse.move(300, 400);
    await tv.mouse.move(330, 420);
  };

  // nobody there yet: it plays at once, and the table's page is told it isn't a screen any more
  await tv.goto(`/hide/tv/${code}?table=ABCD&flat=1`);
  await expect(tv.locator(".tv-lobby")).toBeVisible();
  await wake();
  for (const name of ["变回玩家", "退出"]) expect((await way(name).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await way("变回玩家").click();
  await tv.waitForURL(/\/t\/ABCD$/);
  expect(JSON.parse((await tv.evaluate(() => sessionStorage.getItem("lazysusan.intent")))!)).toMatchObject({ code: "ABCD", create: false, play: true });

  // people in the room: 退出 asks, and Enter stays
  await tv.goto(`/hide/tv/${code}?table=ABCD&flat=1`);
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia");
  await steve.goto(`/hide/r/${code}?table=ABCD&flat=1`);
  await mia.goto(`/hide/r/${code}?table=ABCD&flat=1`);
  await expect(tv.locator(".tv-lobby .seats")).toContainText("Mia");
  await wake();
  await way("退出").click();
  await expect(asked).toContainText("大家在手机上接着玩");
  await tv.keyboard.press("Enter");
  await expect(asked).toHaveCount(0);

  // in a round they go while nobody touches anything, and a tap there only brings them back
  await steve.getByRole("button", { name: "开始" }).click();
  await until(tv, (v) => v.phase === "playing");
  const at = (await way("退出").boundingBox())!;
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  await tv.mouse.move(x, y);
  await expect(tv.locator(".tv-ways")).toHaveCSS("opacity", "0", { timeout: 20_000 });
  await tv.mouse.down();
  await tv.mouse.up();
  await expect(tv.locator(".tv-ways")).toHaveCSS("opacity", "1");
  await expect(asked).toHaveCount(0);
  await tv.waitForTimeout(600);
  await tv.mouse.move(x + 4, y);
  await tv.mouse.click(x, y);
  await asked.getByRole("button", { name: "退出" }).click();
  await tv.waitForURL((url) => url.pathname === "/");
  expect((await view(steve))!.phase).toBe("playing");
  noErrors(tv, steve, mia);
});
