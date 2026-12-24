// Every one-phone game, played by itself: node scripts/autopilot/solo.mjs [seconds=60] [truth-or-dare,euchre]   (README.md)
import { BASE, SOLO_GAMES, asked, finish, open, phone, play } from "./pilot.mjs";

const { ms, games } = asked(60, SOLO_GAMES);
const browser = await open();
const bad = [];
for (const game of games) {
  const p = await phone(browser, "phone", { players: ["阿杰", "小美", "老王", "Kevin", "思思"], sound: process.env.ENGINE === "chromium" });
  await p.goto(`${BASE}/g/${game}/play`);
  await p.waitForTimeout(2500);
  const r = await play([p], ms, { say: !!process.env.SAY });
  console.log(`${game.padEnd(20)} ${r.says}`);
  if (r.bad.length) {
    bad.push(game);
    await p.screenshot({ path: `local-shots/autopilot/solo-${game}.png` });
  }
  await p.context().close();
}
await browser.close();
finish(bad);
