// 今日一关: its page (the day, what it asks, the week), a go at it timed, kept and sent to a friend, and the friend's
// link, which opens on the same level with a time to beat.
import { expect, type Page } from "@playwright/test";
import { challengeCode, seconds } from "../../src/room/challenge";
import { DAILIES, dayOf, dayStart, FIRST_DAY } from "../../src/room/daily";
import { bigTargets, noErrors, noSideScroll, phone, shot, test, until, view } from "./helpers";

/** The list's first day, come round again (a Thursday, January 21): 木头人 across the seawall, over and back. */
const STATUES_DAY = FIRST_DAY + DAILIES.length;

/** This phone's own clock says it's an hour before the evening of `day`, and it remembers these days. */
async function itIs(me: Page, day: number, days: Record<number, number[]> = {}) {
  await me.addInitScript(
    ([shift, kept]) => {
      const real = Date.now;
      Date.now = () => real() + (shift as number);
      if (!localStorage.getItem("hc.today")) localStorage.setItem("hc.today", kept as string);
    },
    [dayStart(day) + 17 * 3_600_000 - Date.now(), JSON.stringify(days)] as const
  );
}

/** Across, stopping dead whenever the big dumpling is about to look. */
const cross = (me: Page) =>
  me.evaluate(() => {
    let held = false;
    const press = (want: boolean) => {
      if (want === held) return;
      held = want;
      window.dispatchEvent(new KeyboardEvent(want ? "keydown" : "keyup", { key: "ArrowRight", code: "ArrowRight", bubbles: true }));
    };
    const timer = setInterval(() => {
      const room = (window as unknown as { __hide?: { phase: string; game: { readyMs: number; beat?: { phase: string; count?: number } } | null } }).__hide;
      if (room?.phase !== "playing") {
        press(false);
        clearInterval(timer);
        return;
      }
      if (!room.game || room.game.readyMs > 0) return;
      const beat = room.game.beat;
      press(!beat || beat.phase === "go" || (beat.phase === "call" && (beat.count ?? 0) < 2));
    }, 30);
  });

test("today's level has a page of its own: the day, what it asks, the week, and it goes with its tab", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await itIs(me, FIRST_DAY + 2, { [FIRST_DAY]: [44_100, 7, 2] });
  await me.goto("/hide/today?flat=1");
  await expect(me.getByRole("tab", { name: "今日" })).toHaveAttribute("aria-selected", "true");
  await expect(me.locator(".leaf")).toHaveText(/12.月26周六/);
  await expect(me.locator("h1")).toHaveText("今日一关");
  expect(await me.title()).toBe("今日一关 · 藏在人群里");
  await expect(me.locator(".today .goal-list li")).toHaveCount(3);
  // (yesterday was missed: the days running are over)
  await expect(me.locator(".today-streak")).toHaveCount(0);
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-today");
  // the one missed can still be played; the ones to come can't
  const days = me.locator(".week button");
  await expect(days).toHaveCount(7);
  await expect(days.nth(3)).toBeDisabled();
  await days.nth(1).click();
  await expect(me.locator("h1")).toContainText("25");
  await expect(me.locator(".today-name")).toContainText("抢皇冠");
  await days.nth(2).click();
  await expect(me.locator("h1")).toHaveText("今日一关");
  // the address goes with the tab
  await me.getByRole("tab", { name: "闯关" }).click();
  await expect(me.locator(".level-map")).toBeVisible();
  await expect(me).toHaveURL(/\/hide\/practice\?flat=1$/);
  await me.getByRole("tab", { name: "今日" }).click();
  await expect(me).toHaveURL(/\/hide\/today\?flat=1$/);
  noErrors(me);
});

test("a go at it is timed, its best is kept, and sent on it's a friend's to beat", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await itIs(me, STATUES_DAY, { [STATUES_DAY - 1]: [44_100, 1, 2] });
  await me.addInitScript(() => {
    (window as unknown as { __sent: unknown[] }).__sent = [];
    navigator.share = async (what) => void (window as unknown as { __sent: unknown[] }).__sent.push(what);
  });
  await me.goto("/hide/today?flat=1");
  await me.getByRole("button", { name: "开始", exact: true }).click();
  await until(me, (v) => v.phase === "playing" && v.game?.mode === "statues");
  await expect(me.locator(".hud-clock")).toHaveText("0.0");
  await cross(me);
  await until(me, (v) => v.game!.intoMs > 4_000);
  // (the clock says how long it's been, and waits with the rest of it)
  await me.getByRole("button", { name: "暂停" }).click();
  await expect(me.locator(".level-asks p")).toHaveText(/今日一关 · 1.月.21.日/);
  const stood = await me.locator(".hud-clock").textContent();
  expect(Math.abs(Number(stood) * 1_000 - (await view(me))!.game!.intoMs)).toBeLessThan(400);
  await me.waitForTimeout(900);
  expect(await me.locator(".hud-clock").textContent()).toBe(stood);
  await me.getByRole("button", { name: "继续" }).click();
  await until(me, (v) => !!v.level?.end, 100_000);
  const end = (await view(me))!.level!.end!;
  expect(end.passed).toBe(true);
  await expect(me.locator(".result-title b")).toHaveText(seconds(end.ms), { timeout: 15_000 });
  await expect(me.locator(".today-verdict")).toContainText("连续");
  await expect(me.locator(".big-star.is-on")).toHaveCount(end.stars.filter(Boolean).length, { timeout: 5_000 });
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-today-time");
  const bits = end.stars.reduce((sum, star, index) => sum | (star ? 1 << index : 0), 0);
  expect(await me.evaluate((day) => JSON.parse(localStorage.getItem("hc.today")!)[day], STATUES_DAY)).toEqual([Math.round(end.ms), bits, 1]);
  // the friend: a picture with a code on it, or the link; either way the same level, and the time to beat
  await me.getByRole("button", { name: "发给朋友" }).click();
  const picture = me.locator(".poster-picture");
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((image) => `${(image as HTMLImageElement).naturalWidth}x${(image as HTMLImageElement).naturalHeight}`)).toBe("1080x1350");
  await bigTargets(me);
  await shot(me, "phone-today-send");
  await expect(me.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", /\.jpg$/);
  await me.getByRole("button", { name: "发链接" }).click();
  await expect.poll(() => me.evaluate(() => (window as unknown as { __sent: unknown[] }).__sent.length)).toBe(1);
  const [sent] = await me.evaluate(() => (window as unknown as { __sent: { title: string; text?: string; url: string }[] }).__sent);
  // (this phone is an iPhone, which gets the link alone, the words as its title: with text beside it, Copy in its share sheet leaves the link behind)
  expect(sent.title).toContain(`${seconds(end.ms)} 秒`);
  expect(sent.text).toBeUndefined();
  const mia = await phone(browser, "Mia", "en", { size: { width: 390, height: 844 } });
  await itIs(mia, STATUES_DAY + 1);
  await mia.goto(`${sent.url}&flat=1`);
  await expect(mia.locator(".dare")).toHaveText(`Steve did it in ${seconds(end.ms)} s. Can you beat that?`);
  await expect(mia.locator(".leaf")).toHaveText("Jan21Thu");
  await noSideScroll(mia);
  await bigTargets(mia);
  await shot(mia, "phone-today-dare");
  // back to its page: there's the time
  await me.getByRole("button", { name: "关闭" }).click();
  await me.getByRole("button", { name: "回去" }).click();
  await expect(me.locator(".today-best")).toContainText(`${seconds(end.ms)} 秒`);
  await expect(me.locator(".today-streak")).toHaveText(/连续.2.天/);
  noErrors(me);
  noErrors(mia);
});

test("in WeChat, which has no share sheet, the picture is pressed and held, the link is copied and the page becomes it", async ({ browser, browserName }) => {
  const me = await phone(browser, "Steve", "zh", { wechat: true, size: { width: 390, height: 844 } });
  await itIs(me, STATUES_DAY, { [STATUES_DAY]: [41_300, 3, 2] });
  if (browserName === "chromium") await me.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await me.goto("/hide/today?flat=1");
  await me.getByRole("button", { name: "发给朋友" }).click();
  await expect(me.locator(".poster-picture")).toHaveAttribute("src", /^data:image\/jpeg/);
  await expect(me.locator(".poster-side")).toContainText("长按图片");
  await shot(me, "phone-today-wechat");
  await me.getByRole("button", { name: "复制链接" }).click();
  await expect(me.locator(".poster-side")).toContainText("链接复制好了");
  await expect(me).toHaveURL(/\/hide\/today\?c=[\w-]+&from=friend$/);
  expect(await me.title()).toContain("41.3 秒");
  if (browserName === "chromium") expect(await me.evaluate(() => navigator.clipboard.readText())).toContain(me.url());
  // (opened again, it's their own: nobody to beat)
  await me.goto(`${me.url()}&flat=1`);
  await expect(me.locator(".today-best")).toContainText("41.3");
  await expect(me.locator(".dare")).toHaveCount(0);
  noErrors(me);
});

test("a chat shows whose time it is to beat, and a link cut short still opens on today's", async ({ request }) => {
  const words = async (address: string) => {
    const response = await request.get(address);
    expect(response.ok()).toBeTruthy();
    const page = await response.text();
    return { title: /<title>([^<]*)</.exec(page)?.[1], card: /og:title" content="([^"]*)"/.exec(page)?.[1], line: /og:description" content="([^"]*)"/.exec(page)?.[1] };
  };
  const code = challengeCode({ day: dayOf(Date.now()), ms: 41_360, stars: 3, name: 'M"ia <b>' });
  const dared = await words(`/hide/today?c=${code}&from=friend`);
  expect(dared.title).toContain("41.3 秒");
  expect(dared.title).toContain("&lt;b&gt;");
  expect(dared.card).toContain("M&quot;ia");
  expect(dared.line).toContain("41.3 s");
  for (const address of ["/hide/today", `/hide/today?c=${code.slice(0, -4)}`]) expect((await words(address)).card).toBe("今日一关 · 藏在人群里 Hide in the Crowd");
  // (and the game's other pages keep the game's own)
  expect((await words("/hide/practice")).card).toBe("藏在人群里 · Hide in the Crowd");
});

test("every day of the list starts: its place, its rivals, and what it asks under the clock", async ({ browser }) => {
  const me = await phone(browser, "Steve", "en", { size: { width: 667, height: 375 } });
  await itIs(me, FIRST_DAY + 6);
  await me.goto("/hide/today?flat=1");
  for (let index = 0; index < 7; index++) {
    const spec = DAILIES[index];
    await me.locator(".week button").nth(index).click();
    await noSideScroll(me);
    await me.locator(".today-buttons .btn-primary").click();
    await until(me, (v) => v.phase === "playing" && v.game?.arena === spec.arena && v.game.mode === spec.play && v.players.length === spec.rivals.length + 1);
    await expect(me.locator(".level-goals li")).toHaveCount(2);
    await expect(me.locator(".hud-clock.is-stopwatch")).toBeVisible();
    // (the round has its own step in the page's history by now: ui/Room.tsx, useBackFromRound)
    await expect.poll(() => me.evaluate(() => !!(history.state as { hcRound?: boolean } | null)?.hcRound)).toBe(true);
    await me.goBack();
    await expect(me.locator(".today")).toBeVisible();
  }
  noErrors(me);
});
