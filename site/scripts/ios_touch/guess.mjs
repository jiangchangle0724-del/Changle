/**
 * 画给朋友猜 (你画我猜) in Safari with real fingers (../ios_touch.mjs): a friend's link opened by a stranger, the
 * question mark, the drawing lighting up, a wrong guess and the right one; then one drawn back with a finger, and
 * the sheet it is sent from. What to look for: does the first tap begin it, and can it be heard; do the letters
 * fit; is a finger's line where the finger was; is it the same page all along, though its address changes.
 */
import { readFileSync } from "node:fs";

const links = JSON.parse(readFileSync(new URL("../../tests/fixtures/drawfriend.json", import.meta.url), "utf8"));
const [code, word] = links.find(([, w]) => w === "雨伞");
const house = links.find(([, w]) => w === "房子")[0];
const at = (code) => `/g/draw-and-guess/guess?c=${code}&from=friend`;
const phase = (...x) => x.map((p) => `.is-friend[data-phase="${p}"]`).join(", ");
const LETTERS = ".dg-tile:not(.is-key)";
const letters = `[...document.querySelectorAll("${LETTERS}")]`;
const right = (one) => `${letters}.findIndex((t) => !t.disabled && t.textContent.trim() === ${JSON.stringify(one)})`;
const wrong = `${letters}.findIndex((t) => !t.disabled && !${JSON.stringify(word)}.includes(t.textContent.trim()))`;
const text = (css) => `document.querySelector(${JSON.stringify(css)})?.innerText.replace(/\\s+/g, " ").trim() ?? ""`;
/** what sticks out of the phone, or is too small for a finger */
const misfits = `[...document.querySelectorAll(".is-friend button, .is-friend .dg-line")].filter((e) => e.getClientRects().length && !e.matches(".dg-skip")).map((e) => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 || (e.matches("button") && Math.min(r.width, r.height) < 43.5)).map(([e, r]) => (e.innerText || e.className) + " " + [r.left, r.top, r.width, r.height].map(Math.round).join(" "))`;
/** in the page: what Safari sends, and what goes from hidden to seen (by WebKit's own rule, ContentChangeObserver.cpp) */
const watch = `(() => {
  const out = (window.tapped = []);
  const name = (e) => (e?.nodeType === 1 ? [e.tagName.toLowerCase(), ...(e.getAttribute("class") ?? "").trim().split(/\\s+/).filter(Boolean).slice(0, 2)].join(".") : String(e?.nodeName ?? e));
  const hidden = (e) => {
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return true;
    if (s.width === "0px" || s.height === "0px" || (s.maxHeight === "0px" && s.overflow === "hidden")) return true;
    for (let p = e.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) if (getComputedStyle(p).opacity === "0") return true;
    return false;
  };
  const all = () => new Map([...document.querySelectorAll("body, body *")].map((e) => [e, hidden(e)]));
  let was = null, t0 = 0;
  const look = (when) => {
    if (!was) return;
    const now = all();
    const came = [...now].filter(([e, h]) => !h && was.get(e) !== false).map(([e]) => name(e) + (was.has(e) ? "" : " (new)"));
    if (came.length) out.push(when + ": into sight " + came.slice(0, 12).join(", "));
    was = now;
  };
  for (const what of ["touchstart", "touchend", "touchcancel", "pointerdown", "pointerup", "pointercancel", "mouseover", "mousemove", "mousedown", "mouseup", "click", "contextmenu", "selectstart"])
    addEventListener(what, (e) => {
      if (what === "touchstart") (t0 = e.timeStamp), (out.length = 0);
      out.push(what + " +" + Math.round(e.timeStamp - t0) + " " + name(e.target) + (e.defaultPrevented ? " (prevented)" : ""));
      if (what === "touchstart") was = all();
      if (what === "touchend" || what === "mousemove" || what === "click") look(what);
    }, { capture: true, passive: true });
  for (const what of ["touchstart", "touchend"]) addEventListener(what, (e) => e.defaultPrevented && out.push(what + " was prevented"), { passive: true });
  new MutationObserver((l) => t0 && performance.now() - t0 < 900 && out.push("changed +" + Math.round(performance.now() - t0) + ": " + l.slice(0, 6).map((m) => name(m.target) + (m.type === "attributes" ? "@" + m.attributeName : " children")).join(", "))).observe(document, { subtree: true, childList: true, attributes: true });
  addEventListener("scroll", (e) => out.push("scroll +" + Math.round(e.timeStamp - t0) + " " + name(e.target)), { capture: true, passive: true });
  return document.getAnimations().map((a) => name(a.effect?.target) + ":" + (a.animationName ?? a.transitionProperty ?? "?") + ":" + a.playState).slice(0, 30);
})()`;
const ring = (x, y, r, n = 26) => Array.from({ length: n + 1 }, (_, i) => [Math.round(x + r * Math.cos((i / n) * 6.283)), Math.round(y + r * Math.sin((i / n) * 6.283))]);

export default async (h) => {
  const fits = async (where) => {
    const out = await h.js(misfits);
    h.check(!out.length, `${where}: everything fits, and is big enough for a finger ${out.join("; ")}`);
  };

  await h.open(at(code));
  h.check(await h.seen(phase("open"), 20000), "a friend's drawing, not begun");
  await h.js("window.touchAlive = 1");
  await h.wait(1800);
  await h.shot("1-a-friends-drawing");
  h.check(await h.js("!!document.querySelector('canvas.dg-wall')"), "the light board is on");
  await fits("not begun");

  const cut = h.film("film");
  await h.wait(900);
  await h.js(watch);
  await h.tap(".dg-foot .btn-primary");
  const begun = h.check(await h.seen(phase("watch"), 4000), "one tap, and it begins");
  if (!begun) {
    // (what became of that tap; and somebody whose tap did nothing taps again)
    for (const line of (await h.js("window.tapped")).slice(0, 30)) h.say(`     ${line}`);
    await h.shot("2-not-begun");
    await h.tap(".dg-foot .btn-primary");
    h.check(await h.seen(phase("watch"), 6000), "a second tap does it");
  }
  const loud = await h.loud(2200);
  h.check(loud > 0.002, `and it can be heard (${loud})`);
  h.say("lighting up:", await h.fps(), "fps");
  await h.shot("2-lighting-up");
  await fits("the letters");

  // (it is said for a good half second: too short to be looked for from a slow Mac, so the page keeps it)
  await h.js(`(new MutationObserver(() => { const e = document.querySelector(".dg-echo"); if (e) window.echoed = e.innerText; }).observe(document, { subtree: true, childList: true }), 1)`);
  for (let k = 0; k < word.length; k++) await h.tap(LETTERS, await h.js(wrong));
  h.check(await h.until("!!window.echoed", 3000), `a wrong guess: ${await h.js("window.echoed ?? ''")}`);
  h.check(await h.until(`!document.querySelector(".dg-echo")`, 3000), "and it is gone again");
  await h.tap(".fr-hint");
  h.check(await h.until(`!!(${text(".dg-kind")})`, 1500), `the light bulb says what kind of thing it is: ${await h.js(text(".dg-kind"))}`);
  await h.wait(400);
  await h.shot("3-a-hint");
  for (const one of word) await h.tap(LETTERS, await h.js(right(one)));
  h.check(await h.seen(phase("show", "answer"), 2500), "the right one");
  await h.wait(1300);
  await h.shot("4-the-lights");
  h.check(await h.seen(phase("answer"), 9000), `the answer: ${await h.js(text(".dg-answer"))}. ${await h.js(text(".fr-says"))}`);
  await h.wait(900);
  await h.shot("5-the-answer");
  await fits("the answer");

  await h.tap(".dg-foot .btn-primary");
  h.check(await h.seen(".draw-choice", 4000), "one back: three words");
  await h.wait(900);
  await h.shot("6-three-words");
  await fits("three words");
  await h.tap(".draw-choice", 0);
  h.check(await h.seen(phase("draw"), 4000), `to draw: ${await h.js(text(".fr-word"))}`);
  await h.wait(500);
  const done = `!document.querySelector(".dg-foot .btn-primary").disabled`;
  h.check(!(await h.js(done)), "an empty board can't be sent");
  await h.drag(".dg-pad", ring(0, 0, 92), 900);
  h.check(await h.until(done, 2000), "a finger draws a ring");
  await h.drag(".dg-pad", [[-30, -20], [-34, -26], [-30, -32], [-24, -26], [-30, -20]], 400);
  await h.drag(".dg-pad", [[20, 34], [6, 44], [-14, 44], [-32, 32]], 500);
  await h.wait(500);
  await h.shot("7-drawn-with-a-finger");
  await fits("drawing");
  await h.tap(".dg-foot .btn-primary");
  h.check(await h.seen(phase("ready"), 4000), "done, and it is a link");
  h.check(await h.js(`/^\\?c=[\\w-]{20,}$/.test(location.search)`), `its address: ${await h.js("location.pathname + location.search.slice(0, 24)")}...`);
  h.check(await h.js(`!${JSON.stringify(code)}.startsWith(new URLSearchParams(location.search).get("c"))`), "another one than the friend's");
  await h.wait(2600);
  await h.shot("8-done");
  await fits("done");
  await cut();
  h.check((await h.js("window.touchAlive")) === 1, "the same page all along: it was never closed or loaded again");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);

  // the same page in English, where the words are longer
  await h.open(at(house), { lang: "en" });
  h.check(await h.seen(phase("open"), 15000), `in English: ${await h.js(text(".dg-line"))}`);
  await h.wait(1500);
  await fits("in English, not begun");
  await h.tap(".dg-foot .btn-primary");
  await h.wait(3500);
  await h.shot("9-in-english");
  await fits("in English, the letters");

  // a link that lost its end on the way
  await h.open(`/g/draw-and-guess/guess?c=${code.slice(0, 40)}`);
  h.check(await h.seen(phase("bad"), 15000), `half a link: ${await h.js(text(".dg-line"))}`);
  await h.wait(900);
  await h.shot("10-half-a-link");
  h.check((await h.errors()).length === 0, `no errors there (${JSON.stringify(await h.errors())})`);

  // and the phone's own sheet to send one from: last, for it stays over the page
  await h.open("/g/draw-and-guess/guess");
  h.check(await h.seen(".draw-choice", 15000), "with no drawing in the address: three words");
  await h.tap(".draw-choice", 1);
  await h.seen(phase("draw"), 4000);
  await h.wait(400);
  await h.drag(".dg-pad", ring(20, 0, 70), 800);
  await h.until(done, 2000);
  await h.tap(".dg-foot .btn-primary");
  await h.seen(phase("ready"), 4000);
  await h.wait(3000);
  h.say("this Safari can share, and may:", await h.js("[typeof navigator.share, isSecureContext].join(', ')"));
  await h.js(watch);
  await h.tap(".dg-foot .btn-primary");
  // (the first sheet of a phone that has just been switched on takes its time)
  for (const ms of [4000, 9000, 15000]) {
    await h.wait(ms);
    await h.shot(`11-sent-from-here-${ms / 1000}`);
  }
  h.say("what the page says of it:", await h.js(text(".fr-says")));
  for (const line of (await h.js("window.tapped")).slice(0, 14)) h.say(`     ${line}`);
};
