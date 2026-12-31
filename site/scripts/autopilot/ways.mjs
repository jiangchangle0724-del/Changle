// The ways out of every one-phone game: node scripts/autopilot/ways.mjs [seconds=4] [limbo,euchre]   (README.md)
// Each is opened from the front page as a guest would, played for a moment, left with the phone's back button, come back
// to, and left with 大厅. After each the front page has to be alive: no sheet or cover left lying over it, its buttons
// under the finger, the page free to scroll. (林波舞 on Dec 22: one step back, and the front page stood there blurred.)
import { BASE, SOLO_GAMES, asked, errorsOf, finish, open, phone, press, pressable, reads } from "./pilot.mjs";

const { ms, games } = asked(4, SOLO_GAMES);
const browser = await open();
const bad = [];
/** What is in a finger's way on the front page ("" for nothing). */
const stuck = (page) =>
  page.evaluate(() => {
    const out = [];
    if (!document.querySelector(".home")) return "it isn't the front page";
    if (document.querySelector("dialog[open]")) out.push("a sheet is still open");
    const dock = [...document.querySelectorAll(".dock button, .dock a")].filter((b) => b.getBoundingClientRect().height > 0);
    const dead = dock.filter((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      return !hit || !b.contains(hit);
    });
    if (!dock.length || dead.length) out.push(`${dead.length} of the ${dock.length} buttons at the bottom are out of reach`);
    const big = document.querySelector(".home .ui-button, .home .btn-primary, .home button");
    if (big?.closest("[inert]")) out.push("the page is switched off (inert)");
    for (const e of [document.documentElement, document.body]) if (/hidden|clip/.test(getComputedStyle(e).overflowY) && getComputedStyle(e).position === "fixed") out.push("the page can't scroll");
    const over = document.elementFromPoint(innerWidth / 2, innerHeight * 0.3);
    for (let e = over; e && e !== document.body; e = e.parentElement) if (/blur/.test(getComputedStyle(e).backdropFilter ?? "") && e.getBoundingClientRect().height > innerHeight * 0.8) out.push("a blurred cover lies over it");
    for (let e = document.querySelector(".home"); e; e = e.parentElement) if (/blur/.test(getComputedStyle(e).filter)) out.push("the page is blurred");
    return out.join(", ");
  });
/** Until the front page is alive, a few seconds at most: what was in the way at the end. */
async function alive(page) {
  let why = "";
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(400);
    why = await stuck(page).catch((e) => e.message.split("\n")[0]);
    if (!why) return "";
  }
  return why;
}
/**
 * 大厅 and yes if the game asks, or what is in reach instead: a word on somebody's forehead has the whole screen (暂停,
 * and this turn is over), and so has 顶住了's glass (an arrow) and 接得上's fuse (先停一下; a vote that lies over it is
 * answered first). With the phone on somebody's chest 林波舞's bar is away for as long as their try lasts, and the next
 * one's may follow at once, so it is patient.
 */
const OUT = [/^(回大厅|大厅|Home|Back to the home page)$/, /^(这轮到这儿|End this turn)$/, /回大厅|离开|不玩了|Leave/, /^(暂停|Pause|先停一下|Stop for now|返回|Back|先不走了|Not this time)$/, /^(关闭|Close|算|It counts)$/];
async function hall(page) {
  for (let i = 0; i < 30 && !(await page.locator(".home").count()); i++) {
    // (a question can be up with no way out of its own, 接得上's 算吗: the game's arrow is beside it)
    const out = async (how) => pressable(page, how).then((seen) => OUT.map((words) => seen.find((t) => words.test(t.text))).find(Boolean)).catch(() => {});
    const way = (await out()) ?? (await out({ beside: true }));
    if (way) await page.touchscreen.tap(way.x, way.y).catch(() => {});
    await page.waitForTimeout(900);
  }
}
for (const game of games) {
  const said = [];
  const check = async (what, why) => {
    said.push(`${what}: ${why || "ok"}`);
    if (!why) return;
    // (as it is at that moment: a minute later it may be fine again)
    if (!bad.includes(game)) await p.screenshot({ path: `local-shots/autopilot/ways-${game}.png` }).catch(() => {});
    if (!bad.includes(game)) bad.push(game);
  };
  const p = await phone(browser, "phone", { players: ["阿杰", "小美", "老王", "Kevin", "思思"] });
  try {
    await p.goto(`${BASE}/`);
    await p.waitForTimeout(1800);
    // (the front page knows this address: the same as a tap on the game's tile)
    await p.evaluate((to) => (history.pushState({}, "", to), dispatchEvent(new PopStateEvent("popstate", { state: {} }))), `/g/${game}`);
    await p.waitForTimeout(1500);
    await p.locator(".way.is-one").first().click({ timeout: 5000 }).catch(() => {});
    await p.locator(".start-go").click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(2200);
    if (!/\/play/.test(p.url())) await p.goto(`${BASE}/g/${game}/play`);
    const tried = new Map();
    const some = async () => {
      for (const end = Date.now() + ms; Date.now() < end; ) {
        await press(p, tried);
        await p.waitForTimeout(500);
      }
    };
    await some();
    // the phone's back button: a sheet is shut by it, a game left, the game's card shut
    let steps = 0;
    for (; steps < 8 && !(new URL(p.url()).pathname === "/" && !(await p.locator("dialog[open]").count())); steps++) {
      await p.goBack({ timeout: 4000 }).catch(() => {});
      await p.waitForTimeout(900);
      const yes = p.locator("dialog[open]").getByRole("button", { name: /回大厅|离开|不玩了|Leave|^Home/ }).last();
      if (/\/play/.test(p.url()) && (await yes.count())) await yes.click({ timeout: 1500 }).catch(() => {});
      // (a word on somebody's forehead: back is a pause, and back again goes on with the turn. It can be a moment on its way.)
      const over = p.getByRole("button", { name: /^(这轮到这儿|End this turn)$/ });
      if (/\/play/.test(p.url())) await over.waitFor({ timeout: 1200 }).catch(() => {});
      if (await over.count()) await over.click({ timeout: 1500 }).catch(() => {});
    }
    await check(`${steps} times back`, await alive(p));
    await p.goto(`${BASE}/g/${game}/play`);
    await p.waitForTimeout(2200);
    if ((await reads(p)).length < 4) await check("opened again", "an empty page");
    await some();
    await hall(p);
    await check("大厅", await alive(p));
    for (const e of errorsOf(p)) await check(e, "an error");
  } catch (e) {
    await check("stopped", e.message.split("\n")[0]);
  }
  console.log(`${bad.includes(game) ? "FAIL" : "ok  "} ${game.padEnd(20)} ${said.join(" | ")}`);
  await p.context().close();
}
await browser.close();
finish(bad);
