// The board's 3D layer (ui/World3D.tsx, world3d/main.ts): real travelers stand on the board where the
// 2D tokens were, they walk the move, and the 2D tokens come back when the setting is turned off. (Off
// under a test robot unless a test turns it on; frame times aren't watched here, a page drawn in
// software being slow anyway.)
import { devices, expect, test } from "@playwright/test";
import { closeAll, newPhone } from "./phones";

test.afterEach(closeAll);

const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';

test("立体棋盘：真人旅行者站上棋盘，2D 棋子让开；掷骰走过去；设置里关掉，2D 棋子回来", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "立体", { ...iphone, locale: "zh-CN" });
  await p.ctx
    .addInitScript(`window.__demoTest = { dice: [2, 1], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 15_000 });

  // The travelers come up and the 2D tokens step aside (still in the page: the layer reads them).
  const wrap = p.page.locator(".boardwrap.w3d");
  await expect(wrap).toBeVisible({ timeout: 45_000 });
  await expect(p.page.locator(".boardwrap .world3d")).toBeVisible();
  const seats = await p.page.locator(".roundboard [data-seat]").count();
  expect(seats).toBeGreaterThan(1);
  await expect(
    p.page.locator(".roundboard [data-seat] .token").first(),
  ).toBeHidden();
  // Every team has its traveler, standing: the head well over the hips, over its own spot.
  await expect
    .poll(
      async () =>
        p.page.evaluate(
          () =>
            (
              (window as unknown as { __w3d?: { top: number[] | null }[] })
                .__w3d ?? []
            ).filter((t) => t.top && t.top[1] > t.top[4] + 15).length,
        ),
      { timeout: 20_000 },
    )
    .toBe(seats);

  // A move: the team's traveler walks it, and stands where its token now is.
  const spot = () =>
    p.page.evaluate(() => {
      const el = document.querySelector<SVGGElement>(
        '.roundboard [data-seat="0"]',
      );
      const t = (
        (window as unknown as { __w3d?: { seat: number; at: number[] }[] })
          .__w3d ?? []
      ).find((x) => x.seat === 0);
      return el && t
        ? {
            x: Number(el.dataset.x),
            y: Number(el.dataset.y),
            off: Math.hypot(
              Number(el.dataset.x) - t.at[0],
              Number(el.dataset.y) - t.at[2],
            ),
          }
        : null;
    });
  const before = await spot();
  expect(before).not.toBeNull();
  await p.page.locator(ROLL).click({ timeout: 30_000 });
  await expect
    .poll(
      async () => {
        const now = await spot();
        return (
          !!now &&
          Math.hypot(now.x - before!.x, now.y - before!.y) > 30 &&
          now.off < 12
        );
      },
      { timeout: 45_000 },
    )
    .toBe(true);
  await expect(wrap).toBeVisible();
  await expect(p.page.locator(".ride-token")).toBeHidden();

  // Off in the settings: the 2D tokens are back.
  await p.page.getByRole("button", { name: "设置" }).click();
  await p.page.getByText("立体棋盘和真人旅行者").click();
  await p.page.keyboard.press("Escape");
  await expect(p.page.locator(".boardwrap.w3d")).toHaveCount(0, {
    timeout: 10_000,
  });
  await expect(p.page.locator(".boardwrap .world3d")).toHaveCount(0);
  await expect(
    p.page.locator(".roundboard [data-seat] .token").first(),
  ).toBeVisible();
  expect(p.errors).toEqual([]);
});

test("立体棋盘上的房子：开罗三栋、开普敦两栋、墨西哥城一座酒店，都立在格子上；再盖一栋马上升起来", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "房子", { ...iphone, locale: "zh-CN" });
  await p.ctx
    .addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.3 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  // (as tests/e2e/board.spec.ts: our team owns Cairo and Cape Town, a computer team Mexico City)
  await p.page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("bt.demo.room")!);
    const d = st.game.s.deeds;
    for (const [at, owner, houses] of [
      [1, 0, 3],
      [3, 0, 2],
      [8, 1, 5],
    ])
      Object.assign(d[at], { owner, houses, mort: false });
    localStorage.setItem("bt.demo.room", JSON.stringify(st));
  });
  await p.page.reload();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({
    timeout: 45_000,
  });
  // The 2D buildings step aside; the town has the same ones standing.
  await expect(p.page.locator('.roundboard .bldg[data-at="1"]')).toBeHidden();
  const town = () =>
    p.page.evaluate(() =>
      Object.fromEntries(
        (
          (
            window as unknown as {
              __w3dTown?: { at: number; standing: number }[];
            }
          ).__w3dTown ?? []
        ).map((l) => [l.at, l.standing]),
      ),
    );
  await expect.poll(town, { timeout: 15_000 }).toEqual({ 1: 3, 3: 2, 8: 1 });
  // One more on Cape Town, from 我的: it stands up in 3D too.
  await p.page
    .locator("nav.tabs")
    .getByRole("button", { name: "我的" })
    .click();
  await p.page
    .locator(".p-mine li", { hasText: "开普敦" })
    .getByRole("button", { name: /^盖房/ })
    .click();
  await expect.poll(town, { timeout: 15_000 }).toEqual({ 1: 3, 3: 3, 8: 1 });
  expect(p.errors).toEqual([]);
});
