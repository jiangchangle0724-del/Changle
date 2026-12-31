/**
 * 传画 (你画我猜 with everyone drawing at once) in Safari with real fingers (../ios_touch.mjs): this phone is one of four at a
 * table; the other three are made up (../pass_people.mts), and the table's server runs here too. What to look for: is a
 * finger's drawing the drawing; with the keyboard up, are the drawing and the words still in sight; does the next page always
 * come; can the laughing be heard; and the round's end, with a whole book as a picture.
 */
import { spawn } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../../", import.meta.url));
// (a new table each time: a server that is already up keeps the last one, at its end)
const CODE = `P${Array.from({ length: 3 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ"[Math.floor(Math.random() * 23)]).join("")}`;
const ROOMS = "127.0.0.1:8787";
const ring = (x, y, r, n = 24) => Array.from({ length: n + 1 }, (_, i) => [Math.round(x + r * Math.cos((i / n) * 6.283)), Math.round(y + r * Math.sin((i / n) * 6.283))]);
const on = (page) => `.dg.is-pass[data-page="${page}"]`;
/**
 * what sticks out of what can be seen of the page (less, with the keyboard up), or is too small for a finger. (With the
 * keyboard up an iPhone says the page is pushed up by 310 and gives every place as if it weren't: 2026-12-31, iOS 26.5.
 * The stage is laid over exactly the part that shows then, so it is measured against the stage, and the pictures show the rest)
 */
const misfits = `(() => { const v = visualViewport, w = document.documentElement.clientWidth, up = document.querySelector(".is-typing")?.getBoundingClientRect().top ?? v.offsetTop; return [...document.querySelectorAll(".is-pass button, .is-pass input, .is-pass .dg-board")].filter((e) => e.getClientRects().length && !e.matches(".dg-skip, .dg-clock, .dgp-round button")).map((e) => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.left < -1 || r.right > w + 1 || r.top < up - 1 || r.bottom > up + v.height + 1 || (e.tagName !== "DIV" && r.height < 40)).map(([e, r]) => e.className + " " + [r.left, r.top, r.right, r.bottom].map(Math.round)); })()`;

export default async (h) => {
  // this copy of the site sits down at the server here, not at the real one
  const dir = `${site}dist/assets/`;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    const js = readFileSync(dir + f, "utf8");
    if (js.includes("wss://rooms.changle.ca")) writeFileSync(dir + f, js.replaceAll("wss://rooms.changle.ca", `ws://${ROOMS}`));
  }
  // (GitHub's Macs can take a minute over what a phone does in a second: there the table gives everybody four times as long.
  // Only in that machine's own copy)
  if (process.env.CI) {
    const rules = `${site}src/shared/drawPass.ts`;
    const longer = readFileSync(rules, "utf8").replace(/(export const (?:WORD|DRAW|GUESS)_MS = )([\d_]+);/g, (_, a, n) => `${a}${Number(n.replaceAll("_", "")) * 4};`);
    writeFileSync(rules, longer);
  }
  const kids = [];
  const run = (...a) => kids.push(spawn("npx", a, { cwd: site, stdio: ["ignore", "inherit", "inherit"], detached: true }));
  const up = () => fetch(`http://${ROOMS}/room/${CODE}/info`).then((r) => r.ok, () => false);
  try {
    if (!(await up())) run("wrangler", "dev", "-c", "worker/wrangler.jsonc", "--port", "8787", "--ip", "127.0.0.1");
    for (let k = 0; k < 120 && !(await up()); k++) await h.wait(1000);
    if (!h.check(await up(), "the table's server is up")) return;
    run("tsx", "scripts/pass_people.mts", CODE, "3");
    await h.wait(4000);
    await round(h);
  } finally {
    for (const k of kids)
      try {
        process.kill(-k.pid);
      } catch {
        /* gone already */
      }
  }
};

async function round(h) {
  const fits = async (where) => {
    const out = await h.js(misfits);
    h.check(!out.length, `${where}: everything in sight, and big enough for a finger ${out.join("; ")}`);
  };
  const draw = async (name, ...ways) => {
    if (!h.check(await h.seen(`${on("draw")} .dg-pad`, 100000), `${name}: something to draw`)) return;
    await h.wait(1500);
    await fits(name);
    for (const [way, ms] of ways) await h.drag(".dg-pad", way, ms);
    h.check(await h.until(`!document.querySelector(".dgp-give")?.disabled`, 6000), `${name}: the finger's lines are on the board`);
    await h.shot(name);
    // (on a very slow machine the minute may be over by now: then it goes on by itself, with what is on the board)
    await h.tap(".dgp-give").catch(() => {});
    h.check(await h.until(`!!document.querySelector(".dgp-round li[data-me][data-done]") || !document.querySelector('${on("draw")}')`, 6000), `${name}: handed on`);
  };

  await h.open(`/t/${CODE}`, { store: { "lazysusan.name": "苹果" } });
  if (await h.seen(".join-card .btn-primary", 15000)) await h.tap(".join-card .btn-primary");
  h.check(await h.seen(".lobby, .dg", 20000), "sits at the table");
  if (!h.check(await h.seen(`${on("word")} .draw-choice`, 90000), "传画 begins: three words")) {
    h.say("     instead:", await h.js(`(document.querySelector(".dg, .lobby, #root")?.className ?? "nothing") + " | " + document.body.innerText.replace(/\\s+/g, " ").slice(0, 300)`));
    return void (await h.shot("1-no-words"));
  }
  await h.calm();
  await fits("choosing");
  await h.shot("1-words");
  // a word of one's own, with the keyboard up
  await h.tap(".dg-guess input");
  await h.wait(1500);
  await h.type(".dg-guess input", "boss on a scooter");
  await h.wait(700);
  await fits("their own word, the keyboard up");
  // (only where there is a keyboard on the glass: Playwright's WebKit, which stands in for an iPhone elsewhere, has none)
  const keyboard = await h.js(`!!document.querySelector(".is-typing")`);
  h.say(keyboard ? "the keyboard is up" : "no keyboard on this one");
  if (keyboard) h.check(await h.js(`document.querySelector(".is-typing .dgp-said")?.innerText.includes("scooter") ?? false`), "what is being written stands on the board");
  await h.shot("2-own-word");
  await h.tap(".dg-guess .btn-primary");
  h.check(await h.until(`!!document.querySelector(".dgp-round li[data-me][data-done]") || !!document.querySelector('${on("draw")}')`, 6000), "and that is the word");

  await draw("3-drawing", [ring(0, 0, 80), 900], [[[-30, -20], [-34, -26], [-30, -20]], 300], [[[30, -20], [34, -26], [30, -20]], 300], [[[34, 24], [10, 42], [-14, 42], [-34, 24]], 500]);

  if (!h.check(await h.seen(`${on("guess")} .dgp-guess input`, 100000), "the next one's drawing to read")) return;
  await h.wait(2500);
  await fits("reading");
  await h.shot("4-reading");
  await h.tap(".dgp-guess input");
  await h.wait(1500);
  if (keyboard) h.check(await h.js(`!!document.querySelector(".is-typing")`), "the page makes room for the keyboard");
  await h.type(".dgp-guess input", "a sad robot");
  await h.wait(600);
  await fits("reading, the keyboard up");
  await h.shot("5-keyboard");
  await h.tap(".dgp-guess .btn-primary");
  h.check(await h.until(`document.querySelector(".dgp-tag")?.innerText.includes("robot") || !document.querySelector('${on("guess")}')`, 6000), "said, and it stands under the drawing");
  await h.wait(500);
  await h.shot("6-said");

  await draw("7-drawing-again", [[[-60, 40], [60, 40], [60, -30], [-60, -30], [-60, 40]], 900], [[[-60, -30], [0, -80], [60, -30]], 500]);

  if (!h.check(await h.seen(`${on("guess")} .dgp-ask`, 100000), "another one to read")) return;
  await h.wait(2500);
  await h.tap(".dgp-ask");
  h.check(await h.until(`document.querySelector(".dgp-guess input")?.value.length > 0`, 15000), "asked, 团子 says what it sees");
  await h.shot("8-asked");
  await h.tap(".dgp-guess .btn-primary");

  if (!h.check(await h.seen(on("show"), 90000), "and then it is told")) return;
  h.check(await h.seen(".dgp-hand", 15000), "a drawing lights up");
  await h.wait(1600);
  await h.shot("9-lighting-up");
  h.check(await h.seen(".dgp-took", 12000), "and what it was taken for");
  // the page has gone quiet, and then somebody laughs. (A laugh is over before a picture of the glass is taken, so the
  // loudest since the first tap is kept)
  const quiet = await h.until(`(window.touchHeard?.lately() ?? 0) < 0.01`, 4000);
  await h.js(`(() => { window.passLoud = 0; const f = () => { passLoud = Math.max(passLoud, window.touchHeard?.lately() ?? 0); requestAnimationFrame(f); }; f(); })()`);
  for (let i = 0; i < 4; i++) await h.tap(".dgp-ha");
  await h.wait(300);
  const loud = await h.js("passLoud");
  h.check(loud > 0.002, `the laugh can be heard (${loud.toFixed(3)}${quiet ? "" : ", but it wasn't quiet before"}; ${await h.js(`window.touchHeard?.states().join() ?? ""`)})`);
  await h.shot("10-laughing");
  h.check(await h.seen(".dgp-whole", 40000), "the whole of it");
  await h.wait(3200);
  await fits("the whole of it");
  await h.shot("11-the-whole");
  h.say("pictures a second:", await h.fps(2000));

  if (!h.check(await h.seen(".st, .lap-end", 120000), "the round's end")) return;
  await h.wait(6000);
  await h.shot("12-the-street");
  // (a phone without a graphics chip has a gallery there, and no street)
  if (await h.seen(".st", 1000)) {
    await h.drag(".st", [[-60, 0], [-190, 0]], 260);
    await h.wait(2500);
    await h.shot("13-one-of-them");
  }
  h.say("errors on the page:", JSON.stringify(await h.errors()));
  h.check(!(await h.errors()).length, "and nothing went wrong on the page");
}
