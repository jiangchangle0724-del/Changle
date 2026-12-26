/**
 * 许愿罐 in Safari with a real finger (../ios_touch.mjs): a star out of the glass, lit, put back, carried off and thrown
 * in; the stars stirred; the page moved from the glass; a wish of one's own, written with the phone's keyboard up; and
 * the tip's address copied. What to look for: does every tap do its one thing though a switch lies under it
 * (lib/tick.tsx: the phone ticks when the finger's own tap reaches one), can the button be reached over the keyboard,
 * and does the page go up only once the sheet has gone, the new star waiting over the jar.
 *
 * The wish server is played in the page (../ios_look/wishes.js): nothing real is asked or told.
 */
import { readFileSync, writeFileSync } from "node:fs";

/** (the browser that stands in for a Mac pulls with a mouse: that clicks where it lets go, and moves no page) */
const REAL = process.platform === "darwin";
const dist = new URL("../../dist/", import.meta.url);
/** the made-up server, first thing on the page (the runner's own copy, never the one that ships) */
function served() {
  writeFileSync(new URL("ios-wishes.js", dist), readFileSync(new URL("../ios_look/wishes.js", import.meta.url)));
  const at = new URL("wish.html", dist);
  const html = readFileSync(at, "utf8");
  if (!html.includes("ios-wishes.js")) writeFileSync(at, html.replace(/<head[^>]*>/, (m) => `${m}<script src="/ios-wishes.js"></script>`));
}

const PAPER = ".slip-flat .slip-text";
const WANT = ".slip > .want";
/** every click a finger made: on which button, or `tick` where it reached a switch */
const EAR = `(() => { window.wishTaps = []; addEventListener("click", (e) => e.isTrusted && wishTaps.push(e.target.matches("input[switch]") ? "tick" : e.target.closest("button, a")?.className || e.target.tagName), true); return 1; })()`;
/**
 * Once the sheet's button is pressed: ms, where the page is, the sheet's top (-1: gone), the star's middle (-1: none), each
 * time the phone draws, till a moment after it says the wish is in the jar (on a slow Mac that is the better part of a minute).
 */
const WATCH = `(() => {
  const all = (window.wishMoves = []), t0 = performance.now();
  let end = 90000;
  const look = () => {
    const r = document.querySelector(".sheet")?.getBoundingClientRect(), star = document.querySelector(".star-flight .star-pic")?.getBoundingClientRect(), t = performance.now() - t0;
    all.push([Math.round(t), Math.round(scrollY), r && r.top < innerHeight ? Math.round(r.top) : -1, star ? Math.round(star.top + star.height / 2) : -1]);
    if (document.querySelector(".wish-after")) end = Math.min(end, t + 1500);
    if (t < end) requestAnimationFrame(look);
  };
  look();
  return 1;
})()`;

export default async (h) => {
  served();
  await h.open("/touch-setup.html");
  await h.js(`(sessionStorage.setItem("ios.wishes", "1"), 1)`);
  await h.open("/wish");
  h.check(await h.seen(".wish-row:not(.is-blank)", 20000), "the jar, and what everyone wishes for");
  h.check(await h.js("window.iosWishes === true"), "its server is the made-up one");
  if (!(await h.js("window.iosWishes === true"))) return;
  await h.js(EAR);
  const feels = await h.js(`"switch" in HTMLInputElement.prototype && /iPhone/.test(navigator.userAgent)`);
  h.say("an iPhone with switches:", feels, "| it wears:", await h.js(`document.documentElement.dataset.skin ?? "its everyday clothes"`), "| the jar is alive:", await h.js(`!!document.querySelector(".jar-stars")`));
  await h.wait(5500);
  h.say("the jar at rest:", await h.fps(), "fps");
  await h.shot("1-jar");

  const taps = () => h.js("window.wishTaps.splice(0)");
  const home = () => h.until(`!document.querySelector(${JSON.stringify(PAPER)}) && location.pathname === "/wish"`, 6000);
  /** a tap, and what the page heard of it: one click, and on an iPhone one tick */
  const press = async (css, what, which = 0) => {
    await taps();
    await h.tap(css, which);
    await h.wait(350);
    const heard = await taps();
    const ticks = heard.filter((x) => x === "tick").length;
    h.check(heard.length - ticks === 1 && (!feels || ticks === 1), `${what}: heard once${feels ? ", and it ticked once" : ""} (${JSON.stringify(heard)})`);
  };

  // a star out of the glass, lit, and put back
  await press(".jar-glass", "a finger on the glass");
  h.check(await h.seen(WANT, 9000), "a star came out, its paper open");
  const first = await h.js("location.pathname");
  await h.wait(1500);
  h.check(/^\/wish\/\d+$/.test(first) && first === (await h.js("location.pathname")), `one star, not two (${first})`);
  await h.shot("2-star");
  const lit = () => h.js(`document.querySelector(${JSON.stringify(WANT)})?.getAttribute("aria-pressed")`);
  const was = await lit();
  await press(WANT, "想要");
  h.check((await lit()) !== was, "it lit up, or went out");
  await h.shot("3-lit");
  await press(".jar-star", "the star itself");
  h.check(await home(), "it went home, its address with it");
  await h.wait(900);

  // carried off, and thrown in
  await press(".wish-go .pick-side", "摇一颗");
  h.check(await h.seen(WANT, 9000), "another star");
  await h.wait(900);
  await h.drag(".jar-star", [[110, 24]], 900);
  h.check((await h.seen(WANT, 9000)) && (await h.js("location.pathname")) !== "/wish", "let go beside the jar, it comes back and opens");
  await h.wait(900);
  await h.drag(".jar-star", [[0, 90]], 800);
  h.check(await home(), "let go over the mouth, it falls in");
  await h.wait(1500);

  // sideways the finger stirs them, up and down it moves the page
  await taps();
  await h.drag(".jar-glass", [[80, 4]], 500, [-0.2, 0.15]);
  await h.drag(".jar-glass", [[-80, 0]], 500, [0.2, 0.15]);
  await h.wait(900);
  const heard = await taps();
  h.check((await h.js("location.pathname")) === "/wish" && (!REAL || !heard.length) && (await h.js("scrollY")) < 2, `stirred: no star comes out of it, and the page stays (${JSON.stringify(heard)})`);
  await h.shot("4-stirred");
  await h.drag(".jar-glass", [[0, -190]], 450);
  await h.wait(900);
  const down = await h.js("Math.round(scrollY)");
  h.check(!REAL || down > 40, `from the glass the page moves (${down} down)`);

  // a wish, from down there
  await press(".wish-go .pick-start", "许个愿");
  h.check(await h.seen("#wish-text", 9000), "the paper to write on");
  await h.wait(1300);
  await press(".write-papers button", "another paper", 3);
  h.check(await h.js(`document.querySelectorAll(".write-papers button")[3].getAttribute("aria-checked") === "true"`), "and it's that one");
  await h.shot("5-paper");
  await h.tap("#wish-text");
  await h.wait(2200);
  await h.type("#wish-text", "桌上冰球，手机当球门");
  await h.wait(900);
  const room = await h.js(`(() => { const v = visualViewport, r = document.querySelector(".write-send button").getBoundingClientRect(); return { seen: Math.round(v.height), of: innerHeight, foot: Math.round(r.bottom - v.offsetTop) }; })()`);
  h.check(room.foot <= room.seen, `放进罐子 can be reached over the keyboard (${JSON.stringify(room)})`);
  await h.shot("6-written");
  await h.js(WATCH);
  await h.tap(".write-send button");
  h.check(await h.seen(".wish-after", 12000), "folded, in the jar, and it says so");
  await h.wait(1600);
  await h.shot("7-in-the-jar");
  const moves = await h.js("window.wishMoves");
  const [from, open] = [moves[0][1], moves[0][2]];
  const gone = moves.findIndex((m) => m[2] === -1);
  const goes = moves.findIndex((m) => Math.abs(m[1] - from) > 2);
  // (told as it went: only the moments something changed)
  h.say("ms, down the page, the sheet's top, the star:", JSON.stringify(moves.filter((m, i) => !i || m.slice(1).join() !== moves[i - 1].slice(1).join()).filter((_, i) => i % 3 === 0)));
  // (with the keyboard up it may well stand at the very top: 0)
  h.check(open >= 0 && gone > 0, `the sheet stood at ${open}, and went (${moves[gone]?.[0]} ms)`);
  h.check(goes < 0 ? !REAL || from < 25 : goes >= gone, `the page goes up after the sheet has gone (${moves[goes]?.[0]} ms, from ${from} down)`);
  h.check(moves.some((m) => m[3] > 0), "a star went up to the jar");
  h.check((await h.js("Math.round(scrollY)")) <= 1, "and ends at the jar");

  // the tip: the address copied
  await h.tap(".wish-tip");
  h.check(await h.seen(".tip-copy", 9000), "how to send a tip");
  await h.wait(1300);
  await press(".tip-copy", "复制邮箱");
  h.check(await h.seen(".tip-steps [data-done]", 3000), "copied");
  await h.shot("8-tip");
  const errors = await h.errors();
  h.check(!errors.length, `no errors on the page (${JSON.stringify(errors).slice(0, 600)})`);
};
