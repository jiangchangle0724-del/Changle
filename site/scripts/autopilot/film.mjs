// Pictures for eyes: a one-phone game played for a while, a picture of every new screen, and all of them on one sheet.
//   node scripts/autopilot/film.mjs [seconds=60] [dont-spill,say-next]      the one-phone games, by the name in their address
//   node scripts/autopilot/film.mjs first [顶住了,端稳了]                     the first screen of a table's games: host, guest, big screen
// FROM=18: played on past the first eighteen new screens, and the pictures begin there: a game's middle and its end.
// The other scripts say whether a game breaks; whether it looks right somebody has to look (README.md).
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { BASE, SOLO_GAMES, TABLE_GAMES, asked, back, bigScreen, errorsOf, open, phone, press, sit, sitters, start } from "./pilot.mjs";

const EN = process.env.IN === "en";
const NAMES = EN ? ["Amy", "Bo", "Christopher", "Dee", "Eve"] : ["小明", "阿杰", "老王", "Kevin", "欧阳娜娜子"];
const MOST = 18;
const FROM = Number(process.env.FROM ?? 0);
const first = process.argv[2] === "first";
const { ms, games } = first ? { ms: 0, games: process.argv[3] ? process.argv[3].split(",") : TABLE_GAMES } : asked(60, SOLO_GAMES);
const OUT = "local-shots/film";
const browser = await open();

/** What was taken, on one sheet: a page of its own, photographed. */
async function sheet(name, shots) {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
  const pictures = shots.map((s) => `<figure><img src="data:image/jpeg;base64,${readFileSync(s).toString("base64")}"><figcaption>${s.split("/").pop()}</figcaption></figure>`);
  await page.setContent(`<style>body{margin:0;padding:8px;background:#555;display:flex;flex-wrap:wrap;gap:8px;font:12px sans-serif;color:#fff}figure{margin:0}img{display:block;height:480px}</style>${pictures.join("")}`);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 78, fullPage: true });
  await page.context().close();
  console.log(`${name}: ${shots.length} pictures, all of them in ${OUT}/${name}.jpg`);
}
const shoot = (page, path) => page.screenshot({ path, type: "jpeg", quality: 72 }).then(() => path);

if (first) {
  const { tv, code } = await bigScreen(browser);
  const [host, guest] = [await sit(browser, code, NAMES[0]), await sit(browser, code, NAMES[1])];
  // (three more who only sit: five phones with 3D in them are too much for a small computer)
  const leave = await sitters(code, 3);
  rmSync(`${OUT}/first`, { recursive: true, force: true });
  mkdirSync(`${OUT}/first`, { recursive: true });
  const all = [];
  for (const game of games) {
    try {
      await start(host, game);
      await host.waitForTimeout(1800);
      for (const [who, page] of [["host", host], ["guest", guest], ["tv", tv]]) all.push(await shoot(page, `${OUT}/first/${game}-${who}.jpg`));
    } catch (e) {
      console.log(`${game}: ${e.message.split("\n")[0]}`);
    }
    if (!(await back(host))) console.log(`${game}: no way back to the table`);
  }
  leave();
  await sheet("first-screens", all);
} else
  for (const game of games) {
    const dir = `${OUT}/${game}`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const p = await phone(browser, "phone", { players: NAMES });
    await p.goto(`${BASE}/g/${game}/play`);
    await p.waitForTimeout(3500);
    const [tried, seen, shots] = [new Map(), new Set(), []];
    // (a screen is new when its words are: clocks and scores don't count)
    const look = async () => {
      const says = await p.evaluate(() => document.body.innerText.replace(/\d+/g, "#").replace(/\s+/g, " ").slice(0, 160)).catch(() => "");
      if (seen.has(says) || shots.length >= MOST) return;
      seen.add(says);
      if (seen.size <= FROM) return;
      shots.push(await shoot(p, `${dir}/${String(shots.length).padStart(2, "0")}.jpg`));
    };
    await look();
    for (const until = Date.now() + ms; Date.now() < until && shots.length < MOST; ) {
      await press(p, tried).catch(() => "");
      for (const wait of [700, 900]) {
        await p.waitForTimeout(wait);
        await look();
      }
    }
    for (const e of errorsOf(p)) console.log(`${game}: ${e}`);
    await sheet(game, shots);
    await p.context().close();
  }
await browser.close();
