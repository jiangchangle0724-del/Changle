/**
 * 报数 at a table online, in Safari with a real finger (../ios_touch.mjs): this phone sits with five made-up people
 * (../count_people.mts), and the table's server runs here too. What to look for: is the layer over the whole glass, right after
 * somebody has typed a name too (an iPhone goes on thinking its keyboard is up, and hangs what is pinned to the screen in the
 * middle of the page); does the finger hit who it means; and do they sit in the lobby as they said.
 */
import { spawn } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../../", import.meta.url));
// (new tables each time: a server that is already up keeps the last ones)
const code = (c) => `${c}${Array.from({ length: 3 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ"[Math.floor(Math.random() * 23)]).join("")}`;
const ROOMS = "127.0.0.1:8787";
/** how far the layer is from the glass's four edges, and whether a finger near them would be on it */
const COVER = `(() => { const q = document.querySelector(".count-layer"); if (!q) return null; const r = q.getBoundingClientRect(), on = (x, y) => !!document.elementFromPoint(x, y)?.closest(".count-layer"); return { top: Math.round(r.top), foot: Math.round(r.bottom - innerHeight), left: Math.round(r.left), right: Math.round(r.right - innerWidth), on: [on(12, 40), on(innerWidth - 12, 40), on(12, innerHeight - 40), on(innerWidth / 2, innerHeight - 24)].every(Boolean), seen: Math.round(visualViewport.offsetTop) }; })()`;
/** who stands where round the lobby's table, from the left of the screen to the right */
const ROW = `[...document.querySelectorAll(".rt-tag:not(.rt-tag-stool)")].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, e.innerText.trim()]; }).sort((a, b) => a[0] - b[0]).map((x) => x[1])`;

export default async (h) => {
  // this copy of the site sits down at the server here, not at the real one
  const dir = `${site}dist/assets/`;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    const js = readFileSync(dir + f, "utf8");
    if (js.includes("wss://rooms.changle.ca")) writeFileSync(dir + f, js.replaceAll("wss://rooms.changle.ca", `ws://${ROOMS}`));
  }
  const kids = [];
  const run = (...a) => kids.push(spawn("npx", a, { cwd: site, stdio: ["ignore", "inherit", "inherit"], detached: true }));
  const up = () => fetch(`http://${ROOMS}/room/CNTS/info`).then((r) => r.ok, () => false);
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
    if (!(await up())) run("wrangler", "dev", "-c", "worker/wrangler.jsonc", "--port", "8787", "--ip", "127.0.0.1");
    for (let k = 0; k < 120 && !(await up()); k++) await h.wait(1000);
    if (!h.check(await up(), "the table's server is up")) return;
    const [CROWN, LATE] = [code("C"), code("T")]; // (no I, L or O in a table's letters)

    // 1. whoever has the crown has the table count off; 老王's phone is in his coat
    run("tsx", "scripts/count_people.mts", CROWN, "5", "crown");
    await h.wait(8000);
    await h.open(`/t/${CROWN}`, { lang: "zh", store: { "lazysusan.name": "Steve" } });
    if (await h.seen(".join-card .btn-primary", 30000)) await tap(".join-card .btn-primary");
    h.check(await h.seen(".lobby-count", 120000), "the crown is theirs, and the line is there");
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
    run("tsx", "scripts/count_people.mts", LATE, "5", "count");
    await h.wait(12000);
    await h.open(`/t/${LATE}`, { lang: "zh" });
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
    h.say("the row:", (await h.js(ROW)).join(" "));
    const errors = await h.errors();
    h.check(!errors.length, `no errors ${errors.slice(0, 3).join(" | ")}`);
  } finally {
    for (const k of kids)
      try {
        process.kill(-k.pid);
      } catch {
        /* gone already */
      }
  }
};
