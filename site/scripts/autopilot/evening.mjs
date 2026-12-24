// A whole evening at one table: a big screen and four phones go from game to game and nobody reloads anything.
//   node scripts/autopilot/evening.mjs [seconds=40] [games]
// After each game everybody is back at the table, and the big screen and the host's phone are weighed: a game's files
// stay once it was played (2 to 3 MB each), but the second time round nothing should be added.   (README.md)
import { NAMES, TABLE_GAMES, asked, back, bigScreen, finish, open, play, sit, sitters, start } from "./pilot.mjs";

process.env.ENGINE = "chromium"; // (only it can be weighed)
const { ms, games } = asked(40, [...TABLE_GAMES, ...TABLE_GAMES.slice(0, 3)]);
const browser = await open();
const { tv, code } = await bigScreen(browser);
const phones = [];
for (const name of NAMES.slice(0, 4)) phones.push(await sit(browser, code, name));
const leave = await sitters(code, Number(process.env.SIT ?? 0));
const scales = new Map();
for (const p of [tv, phones[0]]) scales.set(p, await p.context().newCDPSession(p));
for (const s of scales.values()) await s.send("Performance.enable");
const weigh = async (p) => {
  const s = scales.get(p);
  await s.send("HeapProfiler.collectGarbage");
  const { usedSize } = await s.send("Runtime.getHeapUsage");
  const { metrics } = await s.send("Performance.getMetrics");
  const of = (name) => metrics.find((m) => m.name === name)?.value;
  return `${p.who} ${Math.round(usedSize / 1e6)} MB, ${of("Nodes")} nodes, ${of("JSEventListeners")} listeners`;
};
console.log(`table ${code} | ${await weigh(tv)} | ${await weigh(phones[0])}`);
const bad = [];
for (const game of games) {
  let home = false;
  try {
    await start(phones[0], game);
    const r = await play(phones, ms, { watch: [tv] });
    home = await back(phones[0]);
    await tv.waitForTimeout(2500);
    console.log(`${game} | ${home ? "back at the table" : "NOT BACK"} | ${await weigh(tv)} | ${await weigh(phones[0])}\n    ${r.says}`);
    if (r.bad.length || !home) bad.push(game);
  } catch (e) {
    console.log(`${game} STOPPED ${e.message.split("\n").slice(0, 3).join(" ")}`);
    bad.push(game);
  }
  if (!home) {
    await phones[0].screenshot({ path: `local-shots/autopilot/evening-${game}.png` });
    break;
  }
}
leave();
await browser.close();
finish(bad);
