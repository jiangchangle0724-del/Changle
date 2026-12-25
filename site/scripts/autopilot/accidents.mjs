// What a party does to a table: node scripts/autopilot/accidents.mjs [谁是卧底,你画我猜], or all of them: accidents.mjs all
// In the middle of the game a phone has no signal for a while, another reloads, so does the big screen, somebody
// comes late, and then the host's phone is gone for good. The others go on every time.   (README.md)
import { NAMES, TABLE_GAMES, bigScreen, errorsOf, finish, open, play, reads, shard, sit, sitters, start } from "./pilot.mjs";

const games = shard(process.argv[2] === "all" ? TABLE_GAMES : (process.argv[2]?.split(",") ?? ["谁是卧底", "流氓十三张", "你画我猜", "神回复"]));
const browser = await open();
/** The way to the rooms server of a phone that can lose its signal. */
const wire = async (p) => {
  p.lines = new Set();
  await p.routeWebSocket(/\/ws/, (line) => {
    if (p.dead) return void line.close();
    const server = line.connectToServer();
    p.lines.add(line);
    line.onMessage((m) => p.dead || server.send(m));
    server.onMessage((m) => p.dead || line.send(m));
    line.onClose(() => (p.lines.delete(line), server.close()));
    server.onClose((code, reason) => (p.lines.delete(line), line.close({ code, reason })));
  });
};
/** Still at the door, being asked who they are (a game's own words can say 坐下 too). */
const outside = async (p) => (await p.locator(".door").count()) > 0;
const bad = [];
for (const game of games) {
  console.log(`== ${game}`);
  let leave = () => {};
  const tried = new Map();
  const check = (ok, what, words = "") => {
    console.log(`  ${ok ? "ok  " : "FAIL"} ${what}${words ? `: ${words.slice(0, 100)}` : ""}`);
    if (!ok) bad.push(`${game}: ${what}`);
  };
  /** They play on: something has to happen. */
  const goOn = async (phones, ms, what) => {
    const r = await play(phones, ms, { tried });
    check(!r.bad.length && !/ [01] moments/.test(r.says), what, r.says);
  };
  try {
    const { tv, code } = await bigScreen(browser);
    const people = [];
    for (const name of NAMES.slice(0, 4)) people.push(await sit(browser, code, name, wire));
    leave = await sitters(code, Number(process.env.SIT ?? 0));
    await start(people[0], game);
    const [first, second, third, fourth] = people;
    await goOn(people, 12_000, "under way");

    second.dead = true;
    for (const line of second.lines) line.close();
    await second.waitForTimeout(6000);
    check(/重连|连不上|断/.test(await reads(second)), "a phone without a signal says so");
    await goOn([first, third, fourth], 10_000, "the others go on");
    second.dead = false;
    let there = false;
    for (let i = 0; i < 60 && !there; i++) {
      await second.waitForTimeout(500);
      there = !/重连|连不上|断/.test(await reads(second));
    }
    check(there && !(await outside(second)), "and is back in its seat once there is one", await reads(second));

    await third.reload();
    await third.waitForTimeout(5000);
    check(!(await outside(third)), "a phone that reloads is in its seat", await reads(third));
    await tv.reload();
    await tv.waitForTimeout(7000);
    check(tv.url().endsWith(code), "the big screen that reloads is at its table", await reads(tv));
    const late = await sit(browser, code, "晚来的", wire);
    await late.waitForTimeout(2500);
    check(!(await outside(late)), "somebody who comes late has a seat", await reads(late));
    await goOn([...people, late], 12_000, "all five go on");

    await first.context().close();
    await second.waitForTimeout(14_000);
    await goOn([second, third, fourth, late], 25_000, "without the host they go on");
    for (const p of [tv, second, third, fourth, late]) for (const e of errorsOf(p)) check(false, e);
  } catch (e) {
    check(false, `stopped: ${e.message.split("\n").slice(0, 2).join(" ")}`);
  }
  leave();
  for (const context of browser.contexts()) await context.close();
}
await browser.close();
finish(bad);
