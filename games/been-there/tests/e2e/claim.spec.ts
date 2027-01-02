// 拿错行李 · The wrong suitcase, in a real browser: a team at an airport goes through the richest rival's suitcases on
// the carousel in the middle of the board, a tap a case, till three are alike (ui/Bags.tsx, world3d/carousel.ts); and
// 休息室奖池, what lies at the Transit Lounge and who takes it (ui/Pot.tsx, world3d/pot.ts).
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, createRoom, newPhone, openMenu, tap, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];
const errorsOf = (phones: Phone[]) => phones.flatMap((p) => p.errors.map((e) => `${p.name}: ${e}`));
/** The first airport, and the dice that go there from Departure. */
const AIRPORT = [2, 3];

interface Saved {
  feed: { id: number; t: string; e?: { t: string; p: number; from?: number; kind?: number; amount?: number; open?: number[]; bags?: number[] } }[];
  game: { s: { ps: { cash: number; pos: number }[]; turn: number; pot?: number; pending: { k: string; bags?: number[]; open?: number[] } | null } };
}
/** The one-phone room, as this phone keeps it. */
const room = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bt.demo.room")!) as unknown) as Promise<Saved>;

async function onePhone(browser: Parameters<typeof newPhone>[0], dice: number[], init = "", more: object = {}): Promise<Phone> {
  const p = await newPhone(browser, "箱", { ...iphone, locale: "zh-CN", ...more });
  await p.ctx.addInitScript(`window.__demoTest = ${JSON.stringify({ dice })}; try { localStorage.setItem("bt.muted", "1"); ${init} } catch {}`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  return p;
}
const cases = (page: Page) => page.locator(".bags button.bag");
/** A finger on case `i`, where it is at that moment (it's going round: nothing that stands still to wait for). */
async function touch(page: Page, i: number) {
  const r = await cases(page).nth(i).evaluate((b) => b.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number });
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
}

test("到了机场：转盘上来，十二个箱子都够手指点；点一个开一个，三个一样就结束，钱从箱子的主人到我手上，然后才轮到结束回合", async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await onePhone(browser, AIRPORT);
  await expect.poll(async () => ((await cases(p.page).count()) ? true : void (await tap(p, { skip: ["bags"] }))), { timeout: 60_000 }).toBe(true);
  await expect(cases(p.page)).toHaveCount(12);
  await expect(cases(p.page).first()).toBeEnabled();
  const before = await room(p.page);
  const mine = before.game.s.turn;
  // Each of them where a finger can have it: big enough, on the screen, and clear of the card under them. (The map may
  // still be on its way to the middle as the cases can first be opened: on a slow machine, for a while.)
  await expect(async () => {
    const card = (await p.page.locator(".playwin.claiming").boundingBox())!;
    for (const box of await cases(p.page).evaluateAll((list) => list.map((x) => x.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number }))) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43);
      expect(box.x + box.width / 2).toBeGreaterThan(8);
      expect(box.x + box.width / 2).toBeLessThan(iphone.viewport.width - 8);
      expect(box.y + box.height / 2).toBeLessThan(card.y);
    }
  }).toPass({ timeout: 10_000 });
  // (the card says what it's about and what three of each are worth; none is out)
  await expect(p.page.locator(".claim-ask")).toContainText("拿错行李了");
  await expect(p.page.locator(".tally li")).toHaveCount(3);
  await expect(p.page.locator(".tally li").last()).toContainText("$250");
  await expect(p.page.locator(".slots i.on")).toHaveCount(0);
  // One tap, one case: open, and counted.
  await touch(p.page, 6);
  await expect(p.page.locator(".bag.open")).toHaveCount(1);
  await expect(p.page.locator(".slots i.on")).toHaveCount(1);
  await expect(cases(p.page).nth(6)).toBeDisabled();
  // …and so on, as quickly as fingers go, till three are alike.
  await expect.poll(async () => ((await p.page.locator(".tally .won").count()) ? true : void (await tap(p))), { timeout: 30_000, intervals: [60] }).toBe(true);
  const after = await room(p.page);
  const e = after.feed.map((f) => f.e).find((x) => x?.t === "bags")!;
  expect(e.p).toBe(mine);
  const kinds = e.open!.map((i) => e.bags![i]);
  expect(kinds.filter((k) => k === e.kind)).toHaveLength(3);
  expect(await p.page.locator(".bag.open").count()).toBe(e.open!.length);
  expect(after.game.s.ps[mine].cash).toBe(before.game.s.ps[mine].cash + e.amount!);
  expect(after.game.s.ps[e.from!].cash).toBe(before.game.s.ps[e.from!].cash - e.amount!);
  // It's called over the carousel; the cash up there has it once the money has flown; what's asked next waits till it's gone.
  await expect(p.page.locator(".claim-call")).toContainText(`+$${e.amount}`);
  await expect(p.page.locator('.decide[data-kind="end"]')).toHaveCount(0);
  await expect(p.page.locator(".bags")).toHaveCount(0, { timeout: 8_000 });
  await expect(p.page.locator(".wallet .num").first()).toContainText(`$${(before.game.s.ps[mine].cash + e.amount!).toLocaleString("en-US")}`);
  await expect(p.page.locator('.playwin[data-open="1"] .decide[data-kind="end"]')).toBeVisible({ timeout: 8_000 });
  expect(p.errors).toEqual([]);
});

test("电脑队到了机场：我这边只看，底下写着谁在翻谁的箱子、翻出了几个；开着快进就不演，钱照样过手", async ({ browser }) => {
  test.setTimeout(150_000);
  // (ours goes to Beijing's side of nowhere: three spaces; then a computer's to the airport; ours again; the next computer's too)
  const p = await onePhone(browser, [1, 2, ...AIRPORT, 1, 2, 1, 2]);
  await expect.poll(async () => ((await p.page.locator(".claim-strip").count()) ? true : void (await tap(p))), { timeout: 60_000, intervals: [120] }).toBe(true);
  await expect(p.page.locator(".claim-strip")).toContainText("的箱子");
  await expect(cases(p.page)).toHaveCount(0);
  await expect.poll(() => p.page.locator(".claim-strip .slots i.on").count(), { timeout: 20_000 }).toBeGreaterThan(1);
  await expect(p.page.locator(".claim-strip .won")).toHaveCount(1, { timeout: 20_000 });
  await expect(p.page.locator(".claim-strip")).toHaveCount(0, { timeout: 10_000 });
  const first = (await room(p.page)).feed.filter((f) => f.e?.t === "bags").length;
  expect(first).toBeGreaterThan(0);
  expect(p.errors).toEqual([]);

  const q = await onePhone(browser, [1, 2, ...AIRPORT, 1, 2, 1, 2], `const at = new MutationObserver(() => { if (document.querySelector(".claim-strip, .bags")) window.__claimed = true; }); document.addEventListener("DOMContentLoaded", () => at.observe(document.body, { childList: true, subtree: true }));`);
  const fast = q.page.locator(".tab-play.fast");
  await expect.poll(async () => ((await fast.count()) ? true : void (await tap(q))), { timeout: 60_000, intervals: [60] }).toBe(true);
  await fast.click();
  await expect.poll(async () => (await room(q.page)).feed.some((f) => f.e?.t === "bags"), { timeout: 30_000 }).toBe(true);
  expect(await q.page.evaluate(() => !!(window as unknown as { __claimed?: boolean }).__claimed)).toBe(false);
  expect(q.errors).toEqual([]);
});

test("电脑队正翻着箱子，房主暂停：底下不再是箱子那条，写着已暂停；接着玩，箱子接着翻", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await onePhone(browser, [1, 2, ...AIRPORT, 1, 2, 1, 2]);
  const strip = p.page.locator(".claim-strip");
  await expect.poll(async () => ((await strip.count()) ? true : void (await tap(p))), { timeout: 60_000, intervals: [80] }).toBe(true);
  await openMenu(p);
  await p.page.getByRole("button", { name: "暂停", exact: true }).click();
  await p.page.locator(".sheet-bg:not([hidden]) button.x").first().click();
  await expect(strip).toHaveCount(0);
  await expect(p.page.locator(".status .banner")).toContainText("已暂停");
  await expect(p.page.locator(".status")).toHaveCSS("opacity", "1");
  await p.page.waitForTimeout(1_500);
  await expect(strip).toHaveCount(0);
  await openMenu(p);
  await p.page.getByRole("button", { name: "继续", exact: true }).click();
  await p.page.locator(".sheet-bg:not([hidden]) button.x").first().click();
  await expect.poll(async () => (await room(p.page)).feed.some((f) => f.e?.t === "bags"), { timeout: 30_000 }).toBe(true);
  await expect(strip).toHaveCount(0, { timeout: 15_000 });
  expect(p.errors).toEqual([]);
});

test("大屏：转盘和翻出了什么都在大屏上；另一台手机也看得到，没开的箱子里是什么谁也拿不到", async ({ browser, request }) => {
  test.setTimeout(150_000);
  const code = await createRoom(request, { test: { inOrder: true, dice: [...AIRPORT, 1, 2] } });
  const phones: Phone[] = [];
  for (const name of ["甲", "乙"]) {
    const p = await newPhone(browser, name, { ...iphone, locale: "zh-CN" });
    await p.page.goto(`/trip/r/${code}`);
    await expect(p.page.locator(".teams li.mine")).toBeVisible({ timeout: 20_000 });
    phones.push(p);
  }
  const tv = await newPhone(browser, "大屏", { viewport: { width: 1280, height: 720 }, locale: "zh-CN" });
  // (everything the second phone is told, as it comes)
  const told: string[] = [];
  const [one, two] = phones;
  two.page.on("websocket", (ws) => ws.on("framereceived", (f) => void told.push(String(f.payload))));
  await two.page.reload();
  await expect(two.page.locator(".teams li.mine")).toBeVisible({ timeout: 20_000 });
  await tv.page.goto(`/trip/tv/${code}`);
  await one.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect.poll(async () => ((await cases(one.page).count()) ? true : void (await tap(one, { skip: ["bags"] }))), { timeout: 60_000 }).toBe(true);
  await expect(tv.page.locator(".claim-strip.tv")).toBeVisible({ timeout: 20_000 });
  await expect(two.page.locator(".claim-strip")).toBeVisible();
  // (its owner is told so: the two start with the same money, so the cases are the other team's)
  await expect(two.page.locator(".claim-strip")).toContainText("你的行李");
  await expect(two.page.locator(".claim-strip")).toHaveClass(/\bours\b/);
  await expect(cases(one.page).first()).toBeEnabled();
  await touch(one.page, 3);
  await expect(tv.page.locator(".claim-strip .slots i.on")).toHaveCount(1);
  await expect(two.page.locator(".claim-strip .slots i.on")).toHaveCount(1);
  const last = told.filter((x) => x.includes('"bags"')).map((x) => /"k":"bags"[^}]*"bags":\[([-\d,]+)\]/.exec(x)?.[1]).filter(Boolean).pop()!;
  expect(last.split(",").filter((x) => x === "-1"), last).toHaveLength(11);
  await expect.poll(async () => ((await tv.page.locator(".claim-strip .won").count()) ? true : void (await tap(one))), { timeout: 30_000, intervals: [80] }).toBe(true);
  await expect(tv.page.locator(".claim-call")).toBeVisible();
  await expect(two.page.locator(".claim-call")).toContainText("-$");
  expect(errorsOf([...phones, tv])).toEqual([]);
});

test("立体棋盘：小岛沉下去、转盘升上来，按钮正好盖在箱子上；点了就开，三个一样以后小岛回来", async ({ browser }) => {
  test.setTimeout(240_000);
  const p = await onePhone(browser, AIRPORT, `localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); sessionStorage.setItem("bt.w3d.q", "2"); window.__w3dDebug = true;`);
  test.skip(!(await p.page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))), "this browser has no WebGL2");
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 90_000 });
  await expect.poll(async () => ((await cases(p.page).count()) ? true : void (await tap(p, { skip: ["bags"] }))), { timeout: 90_000 }).toBe(true);
  await expect(cases(p.page).first()).toBeEnabled({ timeout: 30_000 });
  type Claim = { up: boolean; y: number; items: number[]; cases: number[] | null };
  const claim = () => p.page.evaluate(() => (window as unknown as { __w3dClaim?: unknown }).__w3dClaim) as Promise<Claim>;
  await expect.poll(async () => Math.abs((await claim()).y), { timeout: 20_000 }).toBeLessThan(3);
  // (no picture of a case where the real ones are, and each button on its own)
  await expect(p.page.locator(".bag-pic")).toHaveCount(0);
  const off = await p.page.evaluate(() => {
    const at = (window as unknown as { __w3dClaim: { cases: number[] } }).__w3dClaim.cases;
    return [...document.querySelectorAll(".bags button.bag")].map((b, i) => {
      const r = b.getBoundingClientRect();
      return Math.hypot(r.x + r.width / 2 - at[3 * i], r.y + r.height / 2 - at[3 * i + 1]);
    });
  });
  expect(Math.max(...off)).toBeLessThan(14);
  // What hangs over the open cases is as many as are open. (Looked at in the page, frame by frame: a slow machine has put
  // the whole carousel away between one question from here and the next.)
  await p.page.evaluate(() => {
    const w = window as unknown as { __w3dClaim?: { items: number[] }; __alike?: number };
    w.__alike = 0;
    const look = () => {
      const open = document.querySelectorAll(".bag.open").length;
      if (open === (w.__w3dClaim?.items ?? []).reduce((a, b) => a + b, 0)) w.__alike = Math.max(w.__alike!, open);
      requestAnimationFrame(look);
    };
    look();
  });
  await expect.poll(async () => ((await p.page.locator(".tally .won").count()) ? true : void (await tap(p))), { timeout: 60_000, intervals: [200] }).toBe(true);
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __alike: number }).__alike), { timeout: 10_000 }).toBeGreaterThanOrEqual(3);
  await expect(p.page.locator(".bags")).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(async () => (await claim())?.up, { timeout: 20_000 }).toBe(false);
  expect(p.errors).toEqual([]);
});

test("休息室奖池：交的税堆到转机休息室，快走到时写着还有几格；走到了全拿走，只留银行的 $100", async ({ browser }) => {
  test.setTimeout(150_000);
  // (4: the departure tax, $200; the computers to Cape Town; 6 on to Immigration, just visiting; the computers there too,
  // where nothing happens: in Buenos Aires one might swap places with us; then 10, the lounge)
  const p = await onePhone(browser, [1, 3, 1, 2, 1, 2, 1, 2, 2, 4, 3, 4, 3, 4, 3, 4, 4, 6]);
  const pot = () => p.page.evaluate(() => (JSON.parse(localStorage.getItem("bt.demo.room")!) as { game: { s: { pot?: number } } }).game.s.pot ?? 0);
  await expect.poll(async () => ((await pot()) >= 200 ? true : void (await tap(p))), { timeout: 60_000 }).toBe(true);
  await expect(p.page.locator(".inforce-chip.pot")).toContainText("$300", { timeout: 20_000 });
  await expect(p.page.locator(".potheap text")).toHaveText("$300");
  // Its own sheet says who gets it.
  await p.page.locator(".inforce-chip.pot").click();
  const near = p.page.locator(".inforce-chip.pot", { hasText: "格" });
  await expect.poll(async () => ((await near.count()) ? true : void (await tap(p, { skip: ["roll"] }), (await p.page.locator('.decide[data-kind="roll"]:not(.waiting)').count()) && !(await near.count()) ? await tap(p) : null)), { timeout: 90_000, intervals: [150] }).toBe(true);
  const s = (await room(p.page)).game.s;
  const ahead = (20 - s.ps[s.turn].pos + 40) % 40;
  await expect(near).toContainText(`前面第 ${ahead} 格`);
  const lying = 100 + (await pot());
  const cash = s.ps[s.turn].cash;
  await expect.poll(async () => ((await p.page.locator(".pot-call").count()) ? true : void (await tap(p))), { timeout: 60_000, intervals: [120] }).toBe(true);
  await expect(p.page.locator(".pot-call")).toContainText(`+$${lying}`);
  const now = (await room(p.page)).game.s;
  expect(now.ps[s.turn].cash).toBe(cash + lying);
  expect(await pot()).toBe(0);
  await expect(p.page.locator(".potheap text")).toHaveText("$100");
  expect(p.errors).toEqual([]);
});
