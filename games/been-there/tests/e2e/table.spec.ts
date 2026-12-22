// A game started from a changle.ca table ends when the table's host takes everyone back to the lobby
// there. The table is another page on another server: whoever is still inside the game follows it out
// (src/client/table.ts). Here the table is a stand-in that answers what a real one does (/room/CODE/info).
import { expect, test, type Browser, type BrowserContext } from "@playwright/test";
import { closeAll, createRoom, joinWithTeam, newPhone, quizOff, track, watch, type Phone } from "./phones";

test.afterEach(closeAll);

const TABLE = "ABCD";
const NOTICE = "主人结束了这局，带你回这桌";

test("主人在桌上点回大厅：还在游戏里的两部手机和大屏几秒内看到提示，自己回到这桌；桌子还在这局的时候谁也不动", async ({ browser, request, contextOptions }) => {
  test.setTimeout(120_000);
  // (what the table says it is on: the game, until its host ends it)
  let game: string | null = "trip";
  const asked = new Map<BrowserContext, number>();
  /** This context's pages know where the tables are, and find the table and its page there. (The real address: the pages' policy lets them ask no other.) */
  const atTable = async (ctx: BrowserContext) => {
    asked.set(ctx, 0);
    await ctx.addInitScript(() => localStorage.setItem("bt.tables", "https://rooms.changle.ca"));
    await ctx.route(`https://rooms.changle.ca/room/${TABLE}/info`, (route) => {
      asked.set(ctx, asked.get(ctx)! + 1);
      return route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: JSON.stringify({ exists: true, seated: 2, online: 1, host: "甲", game, full: false }) });
    });
    // (the table's own pages, on changle.ca: a seat's at /#/r/CODE, the big screen's at /tv/CODE. One page
    // melts into the other there, and a page that doesn't take part makes the browser say so.)
    await ctx.route(
      (url) => url.host === "127.0.0.1:8787" && (url.pathname === "/" || url.pathname.startsWith("/tv/")),
      (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>table</title><style>@view-transition{navigation:auto}</style><p>the table</p>` }),
    );
  };
  const screen = async (b: Browser): Promise<Phone> => {
    const ctx = await b.newContext({ ...contextOptions, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
    track(ctx);
    await atTable(ctx);
    const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
    watch(tv, tv.page);
    return tv;
  };

  const code = await createRoom(request, { table: TABLE });
  const tv = await screen(browser);
  await tv.page.goto(`/trip/tv/${code}?table=${TABLE}`);
  await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
  const a = await newPhone(browser, "甲", contextOptions);
  const b = await newPhone(browser, "乙", contextOptions);
  await atTable(a.ctx);
  await atTable(b.ctx);
  await joinWithTeam(a, code);
  await joinWithTeam(b, code);
  await quizOff(a);
  await a.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(a.page.locator(".game")).toBeVisible();
  await expect(b.page.locator(".game")).toBeVisible();
  await expect(tv.page.locator(".screen .boardwrap")).toBeVisible();
  const all = [a, b, tv];

  // The table is still on the game: everyone has asked it, more than once, and stays.
  await expect.poll(() => Math.min(...all.map((p) => asked.get(p.ctx)!)), { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  await expect(a.page.locator(".game")).toBeVisible();
  await expect(b.page.locator(".game")).toBeVisible();
  await expect(tv.page.locator(".screen .boardwrap")).toBeVisible();
  for (const p of all) expect(p.page.url(), p.name).toContain(`/trip/`);
  for (const p of all) await expect(p.page.locator(".toasts")).not.toContainText(NOTICE);

  // Its host ends the game there ("回大厅"): each of them says so, and goes back to the table.
  game = null;
  await Promise.all(all.map((p) => expect(p.page.locator(".toasts"), p.name).toContainText(NOTICE, { timeout: 15_000 })));
  await Promise.all([
    a.page.waitForURL((url) => url.pathname === "/" && url.hash === `#/r/${TABLE}`, { timeout: 15_000 }),
    b.page.waitForURL((url) => url.pathname === "/" && url.hash === `#/r/${TABLE}`, { timeout: 15_000 }),
    tv.page.waitForURL((url) => url.pathname === `/tv/${TABLE}`, { timeout: 15_000 }),
  ]);
  for (const p of all) await expect(p.page.getByText("the table")).toBeVisible();
  expect(all.flatMap((p) => p.errors)).toEqual([]);
});
