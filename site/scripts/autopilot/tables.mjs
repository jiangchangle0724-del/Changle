// Every game of a table, each at a table of its own with a big screen: node scripts/autopilot/tables.mjs [seconds=60] [谁是卧底,尤克牌]
// PHONES=4 of them play, SIT=0 more only sit (16 makes a full table of twenty); COPY=1: they do as the second phone does.   (README.md)
import { NAMES, TABLE_GAMES, asked, bigScreen, finish, open, play, sit, sitters, start } from "./pilot.mjs";

const { ms, games } = asked(60, TABLE_GAMES);
const browser = await open();
const bad = [];
for (const game of games) {
  let leave = () => {};
  try {
    const { tv, code } = await bigScreen(browser);
    const phones = [];
    for (const name of NAMES.slice(0, Number(process.env.PHONES ?? 4))) phones.push(await sit(browser, code, name));
    leave = await sitters(code, Number(process.env.SIT ?? 0), process.env.COPY ? phones[1] : undefined);
    await start(phones[0], game);
    const shot = `local-shots/autopilot/wrong-${game}`;
    const half = await play(phones, ms / 2, { watch: [tv], say: !!process.env.SAY, shot });
    // (pictures for a look: the big screen and the host's phone, in the middle of it)
    await tv.screenshot({ path: `local-shots/autopilot/table-${game}-tv.png` });
    await phones[0].screenshot({ path: `local-shots/autopilot/table-${game}-host.png` });
    const rest = await play(phones, ms / 2, { watch: [tv], shot });
    console.log(`${game} ${code}\n    ${half.says}\n    ${rest.says}`);
    if (half.bad.length + rest.bad.length) bad.push(game);
  } catch (e) {
    console.log(`${game} STOPPED ${e.message.split("\n").slice(0, 3).join(" ")}`);
    bad.push(game);
  }
  leave();
  for (const context of browser.contexts()) await context.close();
}
await browser.close();
finish(bad);
