// The other ways to play, on real pages: the host picks one and everyone sees which; a card says what it
// is; computers make up the number; and 淘汰挑战赛 goes from stage to stage by itself.
import { expect } from "@playwright/test";
import { bigTargets, moreAtTable, newRoom, noErrors, noSideScroll, phone, screen, shot, test, until, view } from "./helpers";

test("the host picks 烫手团子: the card says what it is, computers make up the number, and only its holder knows which body it's in", async ({ browser, request }) => {
  // (the first one in gets it first)
  const code = await newRoom(request, { test: { readyMs: 7_500, first: true } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia", "en");
  const tv = await screen(browser);
  await steve.goto(`/hide/r/${code}?flat=1`);
  await mia.goto(`/hide/r/${code}?flat=1`);
  await tv.goto(`/hide/tv/${code}?flat=1`);
  await until(steve, (v) => v.players.filter((player) => player.online).length === 2);
  // everyone sees what's picked; only the host can pick
  await expect(steve.locator(".play-option")).toHaveCount(5);
  await steve.getByRole("radio", { name: /烫手团子/ }).click();
  await expect(steve.getByRole("radio", { name: /烫手团子/ })).toBeChecked();
  await expect(mia.locator(".play-option.is-mine")).toContainText("Hot Dumpling");
  await expect(mia.getByRole("radio")).toHaveCount(0);
  await expect(tv.locator(".tv-play")).toContainText("烫手团子");
  await bigTargets(steve);
  await shot(steve, "phone-lobby-plays");

  await steve.getByRole("button", { name: "开始", exact: true }).click();
  // the opening card, in everyone's own language, before the count
  await expect(steve.locator(".mode-card.is-hot h2")).toContainText("烫手团子");
  await expect(mia.locator(".mode-card.is-hot h2")).toContainText("Hot Dumpling");
  await expect(tv.locator(".mode-card.is-tv")).toContainText("最后剩下的那个赢");
  await shot(steve, "phone-card-hot");
  await expect(steve.locator(".mode-card")).toHaveCount(0, { timeout: 12_000 });
  // two people and three computers; no clock: the last one in wins
  await expect(steve.locator(".heads .head")).toHaveCount(5);
  await expect(steve.locator(".hud-time")).toContainText("最后剩下的赢");
  // it lands on Steve: everyone's told it's his, and nobody but his own phone which body that is
  await until(steve, (v) => v.game?.hot?.name === "Steve", 15_000);
  await expect(steve.locator(".order.is-line")).toContainText("团子在你手里");
  await expect(mia.locator(".callout.is-mode, .order.is-line").first()).toContainText("Steve");
  await expect(tv.locator(".head.is-burning, .tv-fuse").first()).toBeVisible();
  const his = (await view(steve))!.game!;
  expect(his.hot!.you).toBe(true);
  expect(his.me!.heat).toBeDefined();
  for (const page of [mia, tv]) {
    const theirs = (await view(page))!.game!;
    expect(theirs.hot!.you).toBe(false);
    expect(theirs.hot!.body).toBeNull();
    expect(theirs.me?.heat).toBeUndefined();
  }
  await noSideScroll(steve);
  await shot(tv, "tv-hot");
  noErrors(steve, mia, tv);
});

test("淘汰挑战赛: eight in the crowd, results with who's through, the next stage by the host's thumb, or by itself", async ({ browser, request }) => {
  test.slow();
  const code = await newRoom(request, { play: "gauntlet", test: { roundMs: 2_500, overtimeMs: 1_000 } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia");
  const tv = await screen(browser);
  await steve.goto(`/hide/r/${code}?flat=1`);
  await mia.goto(`/hide/r/${code}?flat=1`);
  await tv.goto(`/hide/tv/${code}?flat=1`);
  await until(steve, (v) => v.players.filter((player) => player.online).length === 2);
  await expect(tv.locator(".tv-play")).toContainText("淘汰挑战赛");
  // (no penalty: straight to the results)
  await steve.locator(".switch-row").filter({ hasText: "输了要罚" }).click();
  await until(tv, (v) => v.settings.penalties === false);
  await steve.getByRole("button", { name: "开始", exact: true }).click();
  await until(steve, (v) => v.phase === "playing" && v.knockout?.stage === 1);
  const first = (await view(steve))!;
  expect(first.players.filter((player) => player.inRound)).toHaveLength(8);
  expect(first.players.filter((player) => player.bot)).toHaveLength(6);
  expect(first.knockout!.path).toEqual([8, 6, 4, 3, 2, 1]);
  expect(first.knockout!.modes).toHaveLength(5);

  await until(steve, (v) => v.phase === "over", 40_000);
  // everyone in it, best first, a line under the sixth, and what's next, where and when
  await expect(steve.locator(".result-table.is-board tbody tr")).toHaveCount(8, { timeout: 20_000 });
  await expect(steve.locator(".result-table .is-cut")).toHaveCount(1);
  const board = (await view(steve))!.result!.board!;
  expect(board.filter((place) => place.through)).toHaveLength(6);
  // (nobody's evening ends in its first stage: whoever missed the cut is back in a computer's place)
  expect(board.filter((place) => !place.bot && !place.through)).toHaveLength(0);
  const next = steve.locator(".result-actions .btn-primary");
  await expect(next).toContainText(/^下一关：/);
  await expect(next).toContainText(/秒后开始/);
  await expect(mia.locator(".result-actions .dock-wait")).toContainText(/秒后开始/);
  await expect(tv.locator(".result-next.is-gauntlet .result-countdown")).toContainText(/秒后开始/, { timeout: 15_000 });
  await noSideScroll(steve);
  await bigTargets(steve);
  await shot(steve, "phone-gauntlet-stage");
  await shot(tv, "tv-gauntlet-stage");
  await next.click();
  await until(steve, (v) => v.phase === "playing" && v.knockout?.stage === 2, 20_000);
  expect((await view(steve))!.players.filter((player) => player.inRound)).toHaveLength(6);

  // the second stage's results are left alone: the third starts by itself
  await until(steve, (v) => v.phase === "over" && v.result?.knockout?.stage === 2, 40_000);
  if (!(await view(steve))!.result!.knockout!.done) await until(tv, (v) => v.phase === "playing" && v.knockout?.stage === 3, 30_000);
  noErrors(steve, mia, tv);
});

test("a whole table of eleven: everyone walks across first, eight go on, and whoever's out tricks them for the way back", async ({ browser, request }) => {
  test.slow();
  const code = await newRoom(request, { play: "gauntlet", test: { roundMs: 9_000, overtimeMs: 1_000 } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia", "en", { size: { width: 568, height: 320 } });
  const tv = await screen(browser, 1280, 720);
  await steve.goto(`/hide/r/${code}?flat=1`);
  await mia.goto(`/hide/r/${code}?flat=1`);
  await tv.goto(`/hide/tv/${code}?flat=1`);
  await until(steve, (v) => v.players.length === 2);
  const others = await phone(browser, "others");
  await others.goto("/hide/");
  await moreAtTable(others, code, ["小美", "阿强", "大伟", "Christopher Li", "豆豆", "王小明明明", "Kevin", "老张", "欧阳娜娜"]);
  await until(steve, (v) => v.players.length === 11);
  // the lobby: all of them, one more place to ask somebody into, and how they all get to play
  await expect(steve.locator(".seats .seat:not(.is-empty)")).toHaveCount(11);
  await expect(steve.locator(".seats .seat.is-empty")).toHaveCount(1);
  await expect(steve.locator(".play-line")).toContainText("11 个人全上场");
  await expect(mia.locator(".play-line")).toContainText("All 11 of you go in");
  await expect(tv.locator(".tv-goal")).toContainText("11 个人全上场");
  // (in 混战 they take turns: who tricks the others first is said under their name)
  await steve.getByRole("radio", { name: /混战/ }).click();
  await expect(steve.locator(".play-line.is-turns")).toContainText("11 个人：每场 8 个上场，其他 3 个当捣蛋鬼");
  await expect(steve.locator(".seat-tag", { hasText: "捣蛋鬼" })).toHaveCount(3);
  await steve.getByRole("radio", { name: /淘汰挑战赛/ }).click();
  await bigTargets(steve);
  await noSideScroll(mia);
  await shot(steve, "phone-lobby-table");
  await shot(tv, "tv-lobby-table");

  await steve.getByRole("button", { name: "开始", exact: true }).click();
  await until(steve, (v) => v.phase === "playing" && v.knockout?.stage === 1 && v.game?.mode === "statues");
  expect((await view(steve))!.knockout!.path).toEqual([11, 8, 6, 4, 2, 1]);
  await expect(steve.locator(".heads.is-table .head")).toHaveCount(11);
  await expect(tv.locator(".tv-bar.is-table .is-left .head")).toHaveCount(8);
  await expect(tv.locator(".tv-bar.is-table .is-right .head")).toHaveCount(3);
  // (along the top of both phones, nobody's face lies under the clock)
  for (const page of [steve, mia]) {
    const faces = (await page.locator(".heads").boundingBox())!;
    const clock = (await page.locator(".hud-time").boundingBox())!;
    expect(faces.x + faces.width).toBeLessThanOrEqual(clock.x);
  }
  await shot(steve, "phone-table-walk");
  await shot(tv, "tv-table-walk");

  await until(steve, (v) => v.phase === "over", 40_000);
  await expect(steve.locator("dialog.stamp, .result-table").first()).toBeVisible({ timeout: 15_000 });
  if (await steve.locator("dialog.stamp").count()) await steve.getByRole("button", { name: "继续" }).click();
  await expect(steve.locator(".result-table.is-table tbody tr")).toHaveCount(11);
  await expect(steve.locator(".result-stamp.is-through")).toHaveCount(8);
  // the big screen has time for them too, before the next stage begins by itself
  await expect(tv.locator(".tv-result .result-table tbody tr")).toHaveCount(11, { timeout: 15_000 });
  await tv.waitForTimeout(1_500);
  expect(await tv.locator(".tv-result").evaluate((card) => card.getBoundingClientRect().bottom <= innerHeight && card.getBoundingClientRect().top >= 0)).toBe(true);
  await shot(tv, "tv-table-result");

  // the second stage: eight hunt, three trick them, and one of those who draws a punch would be back
  await until(tv, (v) => v.phase === "playing" && v.knockout?.stage === 2, 30_000);
  const second = (await view(tv))!;
  expect(second.players.filter((player) => player.inRound)).toHaveLength(8);
  expect(second.players.filter((player) => player.trickster !== undefined)).toHaveLength(3);
  expect(second.knockout!.wild).toBe(true);
  await expect(tv.locator(".trick-row .trick-row-who")).toHaveCount(3, { timeout: 12_000 });
  await expect(tv.locator(".trick-row")).toContainText("骗到最多的复活");
  noErrors(steve, mia, tv);
});

test("practice: 木头人 at the night market, the big dumpling at the back, and a phone that moves under its stare goes back to the start", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await me.goto("/hide/practice?flat=1");
  await me.getByRole("tab", { name: "自由玩" }).click();
  await me.getByRole("radio", { name: /木头人/ }).click();
  await expect(me.locator(".play-line")).toContainText("一回头就停");
  await shot(me, "phone-practice-plays");
  await me.getByRole("button", { name: /列治文夜市/ }).click();
  await expect(me.locator(".mode-card.is-statues h2")).toContainText("木头人");
  await until(me, (v) => v.phase === "playing" && v.game?.mode === "statues" && v.game.readyMs <= 0, 20_000);
  await expect(me.locator(".flat-giant")).toBeVisible();
  await expect(me.locator(".heads .head")).toHaveCount(6);
  // (only the fist: there's nobody to distract in a walk across)
  await expect(me.locator(".move-distract")).toHaveCount(0);
  // walk, and keep walking: at the first stare, it's back to the start
  await me.keyboard.down("ArrowRight");
  await expect(me.locator(".beat-say").first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => (await view(me))!.game!.events.some((event) => event.t === "caught" && event.byYou), { timeout: 30_000 }).toBe(true);
  await me.keyboard.up("ArrowRight");
  await expect(me.locator(".play-notice")).toContainText(/你动了|换了个身体/);
  await noSideScroll(me);
  await shot(me, "phone-statues");
  noErrors(me);
});
