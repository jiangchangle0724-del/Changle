/**
 * 报数 at a table online, in Safari with a real finger (../ios_touch.mjs): this phone sits with five made-up people at a table
 * that is inside the page itself (../ios_touch_table.ts, by the real rules: a Mac of GitHub's has nothing to spare for the
 * table's server). What to look for: is the layer over the whole glass, right after somebody has typed a name too (an iPhone
 * goes on thinking its keyboard is up, and hangs what is pinned to the screen in the middle of the page); does the finger hit
 * who it means; and do they sit in the lobby as they said.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const site = fileURLToPath(new URL("../../", import.meta.url));
const PAGE = `${site}dist/index.html`;
const TAG = '<script src="/touch-table.js"></script>';
/** how far the layer is from the glass's four edges, and whether a finger near them would be on it */
const COVER = `(() => { const q = document.querySelector(".count-layer"); if (!q) return null; const r = q.getBoundingClientRect(), on = (x, y) => !!document.elementFromPoint(x, y)?.closest(".count-layer"); return { top: Math.round(r.top), foot: Math.round(r.bottom - innerHeight), left: Math.round(r.left), right: Math.round(r.right - innerWidth), on: [on(12, 40), on(innerWidth - 12, 40), on(12, innerHeight - 40), on(innerWidth / 2, innerHeight - 24)].every(Boolean), seen: Math.round(visualViewport.offsetTop) }; })()`;
/** who stands where round the lobby's table, from the left of the screen to the right */
const ROW = `[...document.querySelectorAll(".rt-tag:not(.rt-tag-stool)")].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, e.innerText.trim()]; }).sort((a, b) => a[0] - b[0]).map((x) => x[1])`;

export default async (h) => {
  // (the lobby and nothing else: without the games the table is a fortieth of the size)
  const lobby = {
    name: "lobby",
    setup(b) {
      b.onResolve({ filter: /^\.\/games$/ }, () => ({ path: "games", namespace: "none" }));
      b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "export const GAMES = {};" }));
    },
  };
  await build({ entryPoints: [`${site}scripts/ios_touch_table.ts`], outfile: `${site}dist/touch-table.js`, bundle: true, minify: true, charset: "utf8", format: "iife", plugins: [lobby] });
  const html = readFileSync(PAGE, "utf8");
  writeFileSync(PAGE, html.replace(/<head[^>]*>/, (m) => m + TAG));
  const covers = async (what) => {
    const c = await h.js(COVER);
    h.check(c && Math.abs(c.top) <= 1 && Math.abs(c.foot) <= 1 && Math.abs(c.left) <= 1 && Math.abs(c.right) <= 1 && c.on, `${what}: over the whole glass ${JSON.stringify(c)}`);
  };
  /** one of the people to be touched, by name */
  const one = (name) => h.js(`[...document.querySelectorAll(".count-layer .rgq-one")].findIndex((e) => e.innerText.includes(${JSON.stringify(name)}))`);
  /** (a slow Mac's finger may land after we have given up on it: what comes of it is what counts) */
  const tap = (...a) => h.tap(...a).catch((e) => h.say(`     (slow: ${e.message})`));
  const asks = () => h.js(`document.querySelector(".count-layer .rgq-ask")?.innerText.replace(/\\s+/g, " ") ?? ""`);
  try {
    // 1. whoever has the crown has the table count off; 老王's phone is in his coat
    await h.open("/t/CNTS", { lang: "zh", store: { "lazysusan.name": "Steve" } });
    if (await h.seen(".join-card .btn-primary", 30000)) await tap(".join-card .btn-primary");
    if (!h.check(await h.seen(".lobby-count", 120000), "the crown is theirs, and the line is there")) return void (await h.shot("0-no-line"));
    await h.calm();
    await h.wait(1500);
    await h.shot("1-lobby");
    await tap(".lobby-count");
    h.check(await h.seen(".count-layer .rgq-one", 60000), "they count off");
    await h.wait(1500);
    await covers("the count");
    await h.shot("2-count");
    h.check(await h.until(`!!document.querySelector(".count-layer .rgq-line li.is-last:nth-child(3)")`, 60000), `阿强 and 小美 have pressed: ${await asks()}`);
    await h.wait(2000);
    await tap(".count-layer .rgq-one", await one("老王"));
    h.check(await h.until(`!document.querySelector(".count-layer")`, 90000), "the host presses for 老王, the others for themselves, and that was everybody");
    await h.wait(3000);
    await h.shot("3-seated");
    const row = await h.js(ROW);
    const at = row.findIndex((x) => /你|Steve/.test(x));
    h.check(/阿强/.test(row[at - 1] ?? "") && /大卫/.test(row[at + 1] ?? ""), `阿强 on the host's right (the screen's left, they look at us), 大卫 on the left: ${row.join(" ")}`);

    // 2. somebody who comes late, and has just typed their name
    await h.open("/t/TATE", { lang: "zh" });
    h.check(await h.seen(".join-card input", 60000), "at the door of a table that has counted off");
    await h.calm();
    await tap(".join-card input");
    await h.wait(1500);
    await h.type(".join-card input", "Steve");
    await h.wait(500);
    await tap(".join-card button[type=submit]");
    h.check(await h.seen(".count-layer .rgq-one", 120000), "asked where they sit");
    await h.wait(2500);
    await h.shot("4-late");
    h.check(/谁坐在你左手边/.test(await asks()), `the question: ${await asks()}`);
    await covers("the latecomer's question, the keyboard just put away");
    await tap(".count-layer .rgq-one", await one("小美"));
    h.check(await h.until(`!document.querySelector(".count-layer")`, 60000), "one tap, and it is gone");
    await h.wait(3000);
    await h.shot("5-sits");
    const at2 = await h.js(`({ y: Math.round(scrollY), sign: Math.round(document.querySelector(".rt-sign")?.getBoundingClientRect().top ?? -1) })`);
    if (!h.check(at2.y <= 1 && at2.sign > 60, `the table is in sight, though the keyboard had pushed the page up: ${JSON.stringify(at2)}`)) h.say("     what moved it:", JSON.stringify(await h.js("moves")));
    h.say("the row:", (await h.js(ROW)).join(" "));
    const errors = await h.errors();
    h.check(!errors.length, `no errors ${errors.slice(0, 3).join(" | ")}`);
  } finally {
    // (the next play's page has no table in it)
    writeFileSync(PAGE, readFileSync(PAGE, "utf8").replace(TAG, ""));
    rmSync(`${site}dist/touch-table.js`, { force: true });
  }
};
