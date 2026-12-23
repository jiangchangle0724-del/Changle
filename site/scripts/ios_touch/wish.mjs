/**
 * 许愿罐 in Safari with real fingers (../ios_touch.mjs): a star out of the glass, wanted, put back, carried about and
 * thrown in; the stars stirred; the page scrolled from the glass; and a wish of one's own from further down the page.
 * What to look for: does every tap do its one thing though a switch lies under it (lib/tick.tsx: the phone ticks when
 * the finger's own tap reaches one), and does the page go up only once the sheet has gone, the star waiting over the
 * jar. The wish server is played in the page (../ios_look/wishes.js): nothing real is asked or told.
 */
import { readFileSync, writeFileSync } from "node:fs";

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
/** Once a sheet's button is pressed: where the page is, whether the sheet is there, and the star, each time the phone draws. */
const watch = `(() => {
  const all = (window.wishMoves = []);
  const t0 = performance.now();
  let back = 0;
  addEventListener("popstate", () => (back ||= Math.round(performance.now() - t0)), { once: true });
  const look = () => {
    const sheet = document.querySelector("dialog[open] .sheet, .sheet");
    const star = document.querySelector(".star-flight .star-pic")?.getBoundingClientRect();
    const r = sheet?.getBoundingClientRect();
    all.push([Math.round(performance.now() - t0), Math.round(scrollY), r && r.top < innerHeight ? Math.round(r.top) : -1, star ? Math.round(star.top + star.height / 2) : -1, back]);
    if (performance.now() - t0 < 5000) requestAnimationFrame(look);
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
  // every click that a finger made, and those that reached a switch
  await h.js(`(() => { window.wishTaps = []; addEventListener("click", (e) => e.isTrusted && window.wishTaps.push(e.target.matches("input[switch]") ? "tick" : e.target.closest("button, a")?.className || e.target.tagName), true); return 1; })()`);
  const feels = await h.js(`"switch" in HTMLInputElement.prototype && /iPhone/.test(navigator.userAgent)`);
  h.say("an iPhone with switches:", feels, "| labels in buttons:", await h.js(`document.querySelectorAll("button label").length`));
  await h.wait(5500);
  h.say("the jar at rest:", await h.fps(), "fps");
  await h.shot("1-jar");

  const taps = () => h.js("window.wishTaps.splice(0)");
  const id = () => h.js(`location.pathname`);
  /** a tap, what the page heard of it, and whether the phone ticked, once */
  const press = async (css, what, which = 0) => {
    await taps();
    await h.tap(css, which);
    await h.wait(350);
    const heard = await taps();
    const ticks = heard.filter((x) => x === "tick").length;
    h.check(heard.length - ticks === 1, `${what}: heard once (${JSON.stringify(heard)})`);
    if (feels) h.check(ticks === 1, `${what}: and it ticked once`);
  };

  // a star out of the glass, wanted, not wanted, and back
  await press(".jar-glass", "a finger on the glass");
  h.check(await h.seen(WANT, 9000), "a star came out, its paper open");
  await h.wait(900);
  const first = await id();
  await h.wait(900);
  h.check(/^\/wish\/\d+$/.test(first) && first === (await id()), `one star, not two (${first})`);
  await h.shot("2-star");
  const lit = () => h.js(`document.querySelector(${JSON.stringify(WANT)})?.getAttribute("aria-pressed")`);
  const was = await lit();
  await press(WANT, "想要");
  h.check((await lit()) !== was, "it lit up, or went out");
  await press(".jar-star", "the star itself");
  h.check(await h.until(`!document.querySelector(${JSON.stringify(PAPER)}) && location.pathname === "/wish"`, 6000), "it went home, its address with it");
  await h.wait(900);

  // carried off, and thrown in
  await press(".wish-go .pick-side", "摇一颗");
  h.check(await h.seen(WANT, 9000), "another star");
  await h.wait(900);
  await h.drag(".jar-star", [[8, 6], [50, 14], [100, 24], [130, 24], [130, 24]], 1000);
  h.check(await h.seen(WANT, 9000), "let go beside the jar, it comes back and opens");
  await h.wait(900);
  await h.drag(".jar-star", [[0, 14], [0, 40], [0, 70], [0, 84], [0, 84]], 800);
  h.check(await h.until(`!document.querySelector(${JSON.stringify(PAPER)}) && location.pathname === "/wish"`, 6000), "let go over the mouth, it falls in");
  await h.wait(1500);

  // sideways the finger stirs them, up and down it moves the page
  const stir = h.film("film-stir");
  await h.wait(1200);
  await taps();
  await h.drag(".jar-glass", [[-60, 0], [60, 6], [-60, 0], [60, 6], [0, 0]], 1100);
  await h.wait(900);
  h.check(!(await h.js(`document.querySelector(${JSON.stringify(PAPER)}) !== null`)) && !(await taps()).length, "stirred: no star comes out of it");
  await stir();
  await h.drag(".jar-glass", [[0, -40], [0, -120], [0, -200]], 420);
  await h.wait(900);
  const down = await h.js("Math.round(scrollY)");
  h.check(down > 40, `from the glass the page scrolls (${down} down)`);

  // a wish from down there
  await h.js(`(window.scrollTo(0, 220), 1)`);
  await h.wait(500);
  await press(".pick-start", "许个愿");
  h.check(await h.seen("#wish-text", 9000), "the sheet to write on");
  await h.wait(1300);
  await press(".write-papers button", "another paper", 3);
  h.check(await h.js(`document.querySelectorAll(".write-papers button")[3].getAttribute("aria-checked") === "true"`), "and it's that one");
  await h.js(`(() => { const el = document.querySelector("#wish-text"); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, "桌上冰球，手机当球门"); el.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`);
  await h.wait(700);
  await h.shot("3-write");
  const film = h.film("film-send");
  await h.wait(1500);
  await h.js(watch);
  await h.tap(".write-send button");
  h.check(await h.seen(".wish-after", 9000), "folded, and in the jar, and it says so");
  await h.wait(1600);
  await film();
  await h.shot("4-sent");
  const moves = await h.js("window.wishMoves");
  const gone = moves.findIndex((m, i) => i > 5 && m[2] === -1);
  const goes = moves.findIndex((m) => Math.abs(m[1] - moves[0][1]) > 2);
  h.say("ms, down the page, the sheet's top, the star, back in the history:", JSON.stringify(moves.filter((_, i) => i % 6 === 0)));
  h.check(goes < 0 || (gone >= 0 && goes >= gone), `the page goes up after the sheet has gone (gone ${moves[gone]?.[0]} ms, goes ${moves[goes]?.[0]} ms, back ${moves.at(-1)[4]} ms)`);
  h.check((await h.js("Math.round(scrollY)")) <= 1, "and ends at the jar");

  // the tip: the address copied
  await h.tap(".wish-tip");
  h.check(await h.seen(".tip-copy", 9000), "the tip");
  await h.wait(1300);
  await press(".tip-copy", "复制邮箱");
  await h.shot("5-tip");
  const errors = await h.errors();
  h.check(!errors.length, `no errors on the page (${JSON.stringify(errors).slice(0, 600)})`);
};
