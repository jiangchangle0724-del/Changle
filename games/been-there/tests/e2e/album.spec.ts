// 我的护照 · My passport, in a real browser (client/album.ts, ui/Album.tsx): the book by the lobby's top, a region filled in
// a game and the dice it gives (shown once the landing is over, thrown from the next throw on, never in the one that earned
// them), what the end of a game says went in, and that everybody at the table sees whose dice are whose.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, createRoom, fits, joinWithTeam, newPhone, playUntil, settled, tap, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];
const ALL = ["cairo", "capetown", "buenosaires", "mexicocity", "rio", "istanbul", "mumbai", "dubai", "lasvegas", "vancouver", "newyork", "tokyo", "beijing", "shanghai", "bangkok", "sydney", "singapore", "venice", "paris", "london", "seoul", "hongkong"];
const errorsOf = (phones: Phone[]) => phones.flatMap((p) => p.errors.map((e) => `${p.name}: ${e}`));

interface Saved {
  teams: { name: string; bot: string | null; dice?: string }[];
}
/** The one-phone room, as this phone keeps it: the dice each team of people throws. */
const thrown = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("bt.demo.room")!) as Saved).teams.filter((t) => !t.bot).map((t) => t.dice ?? "ivory"));
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bt.passport") ?? "null") as { been: string[]; own: string[]; dice: string } | null);
/** What was in the passport before this visit (put in once: a page loaded again keeps what it has by then). */
const was = (been: string[], more: object = {}) =>
  `try { localStorage.setItem("bt.muted", "1"); if (!localStorage.getItem("bt.passport")) localStorage.setItem("bt.passport", ${JSON.stringify(JSON.stringify({ been, own: [], seen: been, dice: "ivory", game: null, ...more }))}); } catch {}`;

async function onePhone(browser: Parameters<typeof newPhone>[0], init: string, dice = [1, 2, 2, 4, 3, 5, 1, 4]): Promise<Phone> {
  const p = await newPhone(browser, "照", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = ${JSON.stringify({ dice, dropEvery: 99 })}; ${init}`);
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".lobby-card")).toBeVisible({ timeout: 20_000 });
  return p;
}
const start = async (p: Phone) => {
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
};

test("第一次来没有护照；有了就在大厅右上角：翻得开，还差哪里、怎么拿到骰子都写着，手机的返回键合上它", async ({ browser }) => {
  const first = await onePhone(browser, "");
  await expect(first.page.locator(".album-open")).toHaveCount(0);

  const p = await onePhone(browser, was(["cairo", "tokyo"], { own: ["tokyo"] }));
  const at = p.page.url();
  await expect(p.page.locator(".album-open")).toContainText("2");
  await fits(p, "大厅，有护照");
  await p.page.locator(".album-open").tap();
  const book = p.page.locator(".sheet:has(.album)");
  await expect(book).toBeVisible();
  await expect(book.locator(".album-cover")).toContainText("2/22");
  await expect(book.locator(".album-next")).toContainText("再去开普敦，就得乌木骰子");
  await expect(book.locator(".album-page")).toHaveCount(8);
  await expect(book.locator(".album-page li")).toHaveCount(22);
  await expect(book.locator(".album-page li:not(.not)")).toHaveCount(2);
  await expect(book.locator(".album-own")).toHaveCount(1);
  // The dice: ten, and only everyone's own to pick. One that isn't earned says how it will be, and stays where it is.
  await expect(book.locator(".album-tray button")).toHaveCount(10);
  await expect(book.locator(".album-tray .got")).toHaveCount(1);
  for (const b of await book.locator(".album-tray button").evaluateAll((l) => l.map((x) => x.getBoundingClientRect().toJSON() as { width: number; height: number }))) expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  await book.getByRole("button", { name: /^芒果骰子/ }).tap();
  await expect(book.locator(".album-say")).toContainText("再去东南亚与大洋洲的 3 座城就能拿到");
  expect((await kept(p.page))!.dice).toBe("ivory");
  await settled(p.page);
  await fits(p, "护照", ".sheet:has(.album)");
  await p.page.goBack();
  await expect(book).toHaveCount(0);
  expect(p.page.url()).toBe(at);
  await expect(p.page.locator(".lobby-card")).toBeVisible();
  expect(errorsOf([first, p])).toEqual([]);
});

test("停在开普敦，非洲去齐了：明信片上写着第几座，落定以后乌木骰子到手；得到它的那一掷还是老骰子，下一掷才换", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await onePhone(browser, was(["cairo"]));
  // (every pair of dice the page draws, in the order they come)
  await p.page.evaluate(() => {
    const w = window as unknown as { __pairs: string[] };
    w.__pairs = [];
    let last: Element | null = null;
    const look = () => {
      const d = document.querySelector(".ride-dice .dice3d, .roll-moment .dice3d");
      if (d && d !== last) w.__pairs.push((d as HTMLElement).dataset.mark ?? "ivory");
      last = d;
      requestAnimationFrame(look);
    };
    look();
  });
  await start(p);
  const card = p.page.locator(".postcard");
  await expect.poll(async () => ((await card.count()) ? true : void (await tap(p, { skip: ["ask", "buy"] }))), { timeout: 60_000, intervals: [100] }).toBe(true);
  await expect(card.locator(".pc-first")).toContainText("护照 2/22");
  const won = p.page.locator(".dice-won");
  // (one thing after another: while the postcard is up the dice wait)
  expect(await won.count()).toBe(0);
  expect(await thrown(p.page)).toEqual(["ivory"]);
  await expect(won).toBeVisible({ timeout: 20_000 });
  await expect(card).toHaveCount(0);
  await expect(won).toContainText("非洲去齐了");
  await expect(won).toContainText("乌木骰子到手");
  await expect.poll(() => thrown(p.page)).toEqual(["ebony"]);
  const album = (await kept(p.page))!;
  expect(album.been).toEqual(["cairo", "capetown"]);
  expect(album.dice).toBe("ebony");
  await expect(won).toHaveCount(0, { timeout: 10_000 });
  // The next of this team's own throws is with them; the one that earned them wasn't.
  const pairs = () => p.page.evaluate(() => (window as unknown as { __pairs: string[] }).__pairs);
  expect((await pairs()).filter((x) => x !== "ivory")).toEqual([]);
  await expect.poll(async () => ((await pairs()).includes("grain") ? true : void (await tap(p))), { timeout: 90_000, intervals: [100] }).toBe(true);
  expect(errorsOf([p])).toEqual([]);
});

test("得到过几副的，点哪副就用哪副，重新打开还是它；几个人传一部手机，都用手机主人的", async ({ browser }) => {
  const p = await onePhone(browser, was(ALL.slice(0, 8)));
  await p.page.locator(".steppers button").nth(1).tap();
  await expect(p.page.locator(".teams li:not(.bot):not(.add)")).toHaveCount(2);
  await p.page.locator(".album-open").tap();
  const tray = p.page.locator(".album-tray");
  await expect(tray.locator(".got")).toHaveCount(4);
  await tray.getByRole("button", { name: "绿松石骰子", exact: true }).tap();
  await expect(tray.getByRole("button", { name: "绿松石骰子", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(p.page.locator(".album-say")).toContainText("绿松石骰子 用着");
  // (the room has heard, and says so by each of their faces)
  await expect(p.page.locator('.teams .team-dice[title="绿松石骰子"]')).toHaveCount(2);
  await p.page.reload();
  await expect(p.page.locator(".teams .team-dice")).toHaveCount(2, { timeout: 20_000 });
  expect((await kept(p.page))!.dice).toBe("turquoise");
  // (back to everyone's ivory, if they'd rather)
  await p.page.locator(".album-open").tap();
  await tray.getByRole("button", { name: "象牙骰子", exact: true }).tap();
  await expect(p.page.locator(".teams .team-dice")).toHaveCount(0);
  expect(errorsOf([p])).toEqual([]);
});

test("两部手机加大屏：谁的骰子大家都看得到，大厅里在头像旁边，掷的时候也是；结局写着护照多了哪几座，打开的护照不被卡片挡住", async ({ browser, request }) => {
  test.setTimeout(200_000);
  const code = await createRoom(request, { setup: { rules: { drops: false, bags: false, trivia: false, world: false } }, test: { speed: 0.3, testRounds: 2, inOrder: true, dice: [1, 2, 2, 4, 1, 4, 3, 5] } });
  const a = await newPhone(browser, "金", { ...iphone, locale: "zh-CN" });
  const b = await newPhone(browser, "白", { ...iphone, locale: "zh-CN" });
  await a.ctx.addInitScript(was(ALL, { own: ALL, dice: "gold" }));
  await b.ctx.addInitScript(was([]));
  await joinWithTeam(a, code);
  await joinWithTeam(b, code);
  const tv = await newPhone(browser, "大屏", { viewport: { width: 1366, height: 768 }, locale: "zh-CN" });
  await tv.page.goto(`/trip/tv/${code}`);
  for (const p of [a, b, tv]) await expect(p.page.locator(".teams .team-dice"), p.name).toHaveCount(1, { timeout: 20_000 });
  for (const p of [b, tv])
    await p.page.evaluate(() => {
      const w = window as unknown as { __gold: number };
      w.__gold = 0;
      const look = () => {
        if (document.querySelector(".dice3d.shiny[data-mark='frame']")) w.__gold++;
        requestAnimationFrame(look);
      };
      look();
    });
  await a.page.getByRole("button", { name: "开始", exact: true }).click();
  await playUntil([a, b], async () => (await b.page.locator(".finale").count()) > 0, 150_000);
  const gold = (p: Phone) => p.page.evaluate(() => (window as unknown as { __gold: number }).__gold);
  expect(await gold(tv), "the big screen saw the gold dice thrown").toBeGreaterThan(0);
  // B's very first game: every city it got to is new.
  const trip = b.page.locator(".fin-trip");
  const n = (await kept(b.page))!.been.length;
  expect(n).toBeGreaterThan(0);
  await expect(trip).toContainText(`护照多了 ${n} 座新城`);
  await expect(trip.locator(".fin-stamps .new")).toHaveCount(n);
  await expect(trip).toContainText(`${n}/22`);
  await trip.locator(".fin-album").scrollIntoViewIfNeeded();
  await trip.locator(".fin-album").tap();
  const book = b.page.locator(".sheet:has(.album)");
  await expect(book).toBeVisible();
  await settled(b.page);
  const box = (await book.boundingBox())!;
  expect(box.width).toBeGreaterThan(iphone.viewport.width - 2);
  expect(box.height).toBeGreaterThan(iphone.viewport.height * 0.7);
  await b.page.screenshot({ path: "test-results/album-over.png" });
  await book.locator("button.x").tap();
  await expect(book).toHaveCount(0);
  await expect(trip).toBeVisible();
  // (A had been everywhere before: nothing new, and it says so by not saying it)
  await expect(a.page.locator(".fin-trip")).not.toContainText("新城");
  expect(errorsOf([a, b, tv])).toEqual([]);
});

test("立体棋盘：自己掷的是自己那副，电脑掷的还是象牙的", async ({ browser }) => {
  test.setTimeout(240_000);
  const p = await newPhone(browser, "立体", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(
    `window.__demoTest = { dice: [1, 4, 2, 6, 3, 5, 4, 1], dropEvery: 99 }; window.__w3dDebug = true; window.__w3dDay = 0.1; ${was(["tokyo", "beijing", "shanghai"], { dice: "porcelain" })} try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); sessionStorage.setItem("bt.w3d.q", "2"); } catch {}`,
  );
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".lobby-card")).toBeVisible({ timeout: 20_000 });
  await start(p);
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 120_000 });
  // (what the dice on the board look like, throw by throw)
  await p.page.evaluate(() => {
    const w = window as unknown as { __w3dToss?: { look: string; hand: boolean }; __w3dDice?: unknown[]; __looks: string[] };
    w.__looks = [];
    const look = () => {
      if (w.__w3dDice?.length && w.__looks.at(-1) !== w.__w3dToss!.look) w.__looks.push(w.__w3dToss!.look);
      requestAnimationFrame(look);
    };
    look();
  });
  const looks = () => p.page.evaluate(() => (window as unknown as { __looks: string[] }).__looks);
  await expect.poll(async () => ((await looks()).includes("") && (await looks()).includes("Blue-and-white dice") ? true : void (await tap(p))), { timeout: 150_000, intervals: [150] }).toBe(true);
  expect([...new Set(await looks())].sort()).toEqual(["", "Blue-and-white dice"]);
  expect(errorsOf([p])).toEqual([]);
});
