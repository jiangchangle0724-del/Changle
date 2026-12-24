/**
 * What an iPhone's Safari shows past the edges of the screen it gives a page (../ios_touch.mjs): the strip behind the
 * clock and, since iOS 26, the one behind its own see-through bar. A finger pushes the page up, sheets of both kinds are
 * opened on it and closed again, and the pictures are asked what colour stands there: under the dock and under a game's
 * buttons the page's own dark, under a sheet more of the sheet, behind the clock what is just below it, dimmed with the
 * rest. (`.foot-edge` in src/styles/global.css says how Safari chooses. Another iPhone, another year: run this first.)
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** (only a Mac's iPhone has those strips, and only a Mac can read its pictures) */
const REAL = process.platform === "darwin";
const OUT = new URL("../../ios-touch/", import.meta.url).pathname;
/** a picture's colour at a place on the glass, in points: [r, g, b] */
function eye(name) {
  const bmp = join(tmpdir(), "edges.bmp");
  execFileSync("sips", ["-s", "format", "bmp", join(OUT, `edges-${name}.jpg`), "--out", bmp], { stdio: "ignore" });
  const b = readFileSync(bmp);
  const [from, w, h, bits] = [b.readUInt32LE(10), b.readInt32LE(18), b.readInt32LE(22), b.readUInt16LE(28)];
  const row = Math.ceil((w * bits) / 32) * 4;
  return (glass) => (x, y) => {
    const [px, py] = [Math.round((x * w) / glass), Math.round((y * w) / glass)];
    const at = from + (h > 0 ? h - 1 - py : py) * row + (px * bits) / 8;
    return [b[at + 2], b[at + 1], b[at]];
  };
}
const apart = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));

export default async (h) => {
  /** a colour as this page has it: [r, g, b] */
  const colour = (css) => h.js(`(() => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); const d = document.createElement("i"); d.style.color = ${JSON.stringify(css)}; document.body.append(d); c.fillStyle = getComputedStyle(d).color; d.remove(); c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); })()`);
  /** a picture, and the strip at the foot of it, all the way down, beside Safari's buttons */
  const strip = async (name) => {
    await h.shot(name);
    const [wide, high, given] = await h.js("[screen.width, screen.height, visualViewport.height]");
    h.say(name, JSON.stringify({ given: Math.round(given), high }));
    if (!REAL) return [];
    const see = eye(name)(wide);
    const top = 62 + given;
    return [4, 10].flatMap((x) => [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => see(x, top + (high - top) * k)));
  };
  /** is it this colour? (or, picture by picture, these) */
  const foot = async (name, want, what) => {
    const all = await strip(name);
    if (!all.length) return all;
    const like = (i) => (Array.isArray(want[0]) ? want[i] : want);
    const far = Math.max(...all.map((c, i) => apart(c, like(i))));
    h.check(far <= 12, `${what} (${far} apart: ${JSON.stringify(all[4])}, wanted ${JSON.stringify(like(4))})`);
    return all;
  };
  /** behind the clock: no edge where the screen that was given begins */
  const clock = async (name, what) => {
    if (!REAL) return;
    const see = eye(name)(await h.js("screen.width"));
    const steps = [12, 60, 110, 150, 250, 300, 390].map((x) => apart(see(x, 59), see(x, 66)));
    h.check(Math.max(...steps) <= 22, `${what} (${steps.join(" ")})`);
  };
  const push = async () => {
    await h.drag(".app", [[0, -260]], 700, [0, 0]);
    await h.wait(1500);
  };

  // A game's lit button at the foot, and over all of it a screen of canvas for its confetti. This comes first: the first
  // colour is the one Safari finds by itself, and it took the light under the button, then the sheet's for good (iOS 27).
  await h.open("/g/never-have-i-ever/play", { players: 4 });
  h.check(await h.seen(".game-foot .btn", 20000), "a game");
  await h.calm();
  await h.wait(3000);
  const dark = await colour("var(--color-bg)");
  await foot("1-game", dark, "the light under its button makes no slab under Safari's bar");
  await h.js(`(document.querySelector(".game-setup").click(), 1)`);
  h.check(await h.seen(".sheet", 20000), "what can be chosen");
  await h.wait(1600);
  await foot("2-choose", await colour("var(--dusk)"), "its sheet goes on to the foot of the glass");
  await h.js(`(document.querySelector(".sheet-close").click(), 1)`);
  await h.wait(1500);
  await foot("3-closed", dark, "closed, it is the game's dark again");

  // Pages that say no colour at their foot: a sheet's doesn't stay there either. On 最后一张's (which opens with a sheet
  // up) there is only the room's light, as big as the screen, and from a thing like that Safari takes no new colour
  // while it has an old one.
  for (const [page, name, there] of [["last-card", "light", ".room-light"], ["draw-and-guess", "wall", ".dg-wall"]]) {
    await h.open(`/g/${page}/play`, { players: 4 });
    h.check(await h.seen(there, 20000), `${name}: nothing at the foot of the page`);
    await h.calm();
    await h.wait(3000);
    await h.js(`(document.querySelector(".sheet-close")?.click(), 1)`);
    await h.wait(1500);
    const own = await colour("var(--color-bg)");
    await foot(`4-${name}`, own, "the page's own dark");
    await h.js(`([...document.querySelectorAll("header button")].find((b) => /玩法/.test(b.innerText + b.ariaLabel)).click(), 1)`);
    h.check(await h.seen(".sheet", 20000), "how it's played");
    await h.wait(1600);
    await foot(`5-${name}-rules`, await colour("var(--dusk)"), "the sheet goes on to the foot of the glass");
    await h.js(`(document.querySelector(".sheet-close").click(), 1)`);
    await h.wait(1500);
    await foot(`6-${name}`, own, "closed, it is the page's own again");
  }

  // the dock, over a list: as the page opens, and once a finger has pushed it up (Safari's bar shrinks then)
  await h.open("/tools", { store: { "changle.since": "Mon Dec 21 2026", "changle.played": ["king", "undercover"] } });
  h.check(await h.seen(".dock", 20000), "the dock");
  await h.calm();
  await h.wait(2500);
  const night = await colour("var(--color-bg)");
  await foot("7-dock", night, "nothing of the list shows again under the dock");
  await push();
  await foot("8-pushed", night, "nor with Safari's bar grown small");

  // the older sheet (components/Sheet): a game's card, on the page pushed up
  await h.js(`(document.querySelector('.dock a[href="/"], .dock a')?.click(), 1)`);
  h.check(await h.seen(".home-party", 20000), "the front page");
  await h.wait(2500);
  await push();
  await h.js(`(() => { const t = [...document.querySelectorAll(".ui-tile")].find((x) => { const r = x.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 100; }); t?.click(); return 1; })()`);
  h.check(await h.seen(".sheet", 20000), "a game's card");
  await h.wait(1600);
  await foot("9-card", await colour("var(--dusk)"), "the card goes on to the foot of the glass");
  await clock("9-card", "the page is dimmed behind the clock too");
  await h.js(`(document.querySelector(".sheet-close").click(), 1)`);
  await h.wait(1500);
  await foot("10-closed", night, "closed, it is the dock's dark again");

  // the newer one (ui/Sheet, a <dialog>): how to keep the site on the phone
  h.check(await h.seen(".home-offer button", 20000), "the offer to keep it");
  await h.js(`(document.querySelector(".home-offer button").click(), 1)`);
  h.check(await h.seen("dialog.ui-sheet[open]", 20000), "how to");
  await h.wait(1600);
  await foot("11-dialog", await colour("var(--color-sheet)"), "a dialog goes on to the foot of the glass");
  h.check(await h.js(`(() => { const b = document.querySelector("dialog[open] .ui-sheet-body"); return b.scrollWidth <= b.clientWidth; })()`), "and nothing in it is wider than it is");
  await h.js(`(document.querySelector("dialog[open] .ui-sheet-handle").click(), 1)`);
  await h.wait(1500);
  await foot("12-closed", night, "closed, it is the dock's dark again");

  // a page in daylight
  await h.open("/tools/price", { store: { "changle.price.past": [{ at: Date.parse("2026-12-20T20:00:00Z"), kind: "mass", cur: "CAD", packs: [{ price: "5.99", qty: "750", unit: "g" }, { price: "8.99", qty: "1.5", unit: "kg" }] }] } });
  h.check(await h.seen(".shop-corner", 20000), "a page in daylight");
  await h.wait(2500);
  const day = await strip("13-day");
  await h.js(`(document.querySelector(".shop-corner").click(), 1)`);
  h.check(await h.seen("dialog.ui-sheet[open]", 20000), "the last few");
  await h.wait(1600);
  await foot("14-day-dialog", await colour("var(--color-sheet)"), "a bright dialog goes on to the foot of the glass");
  await clock("14-day-dialog", "and the bright page is dimmed behind the clock");
  await h.js(`(document.querySelector("dialog[open] .ui-sheet-handle").click(), 1)`);
  await h.wait(1500);
  await foot("15-day", day, "closed, it is as it was");
  h.check(!(await h.errors()).length, "no errors");
};
