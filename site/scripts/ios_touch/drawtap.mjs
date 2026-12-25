/**
 * 你画我猜 in Safari with real fingers (../ios_touch.mjs): does a tap on its wall become a click? (2026-12-25: on
 * 画给朋友猜 the finger came down and went up on 开始猜, and Safari sent no click.) Each way in is opened afresh and
 * pressed once, with everything Safari sends written down, and what came into sight while the finger was down: Safari
 * takes a tap for a mere look (as a mouse over a menu) when that happens, and keeps the click to itself.
 */
import { readFileSync } from "node:fs";

const links = JSON.parse(readFileSync(new URL("../../tests/fixtures/drawfriend.json", import.meta.url), "utf8"));
const [code] = links.find(([, w]) => w === "雨伞");
const GUESS = `/g/draw-and-guess/guess?c=${code}`;
const PLAY = "/g/draw-and-guess/play";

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
const css = (rules) => `(() => { const s = document.createElement("style"); s.textContent = ${JSON.stringify(rules)}; document.head.append(s); return 1; })()`;

export default async (h) => {
  /** opened, left alone a while, `change`d, pressed once: is there a click? */
  const once = async (what, path, button, { change, players = 0, ready = button, rest = 2500, twice = false } = {}) => {
    await h.open(path, { players });
    if (!(await h.seen(ready, 20000))) return h.check(false, `${what}: it never opened`);
    await h.wait(rest);
    if (change) await h.js(change);
    h.say(`${what}: moving there:`, (await h.js(watch)).join(" ") || "nothing");
    const press = async (nth) => {
      try {
        await h.tap(button);
      } catch (e) {
        h.say(`   ${String(e.message ?? e).slice(0, 160)}`);
      }
      await h.wait(1200);
      const story = await h.js("window.tapped ?? ['the page went somewhere else: click +0']").catch(() => ["the page went away: click +0"]);
      const clicked = story.some((x) => x.includes("click +"));
      h.check(clicked, `${what}${nth}: ${clicked ? "a tap is a click" : "NO CLICK"}`);
      for (const line of story.slice(0, 26)) h.say(`     ${line}`);
      return clicked;
    };
    if (!(await press("")) && twice) await press(", pressed again");
  };
  const go = ".dg-foot .btn-primary";
  await once("a friend's drawing", GUESS, `.is-friend[data-phase=open] ${go}`, { twice: true });
  await h.shot("1");
  await once("three words", "/g/draw-and-guess/guess", ".draw-choice");
  await once("half a link", GUESS.slice(0, 60), `.is-friend[data-phase=bad] ${go}`);
  await once("the lid, on one phone", PLAY, ".cloche-dome", { players: 3, rest: 3500 });
  await once("alone with 团子", `${PLAY}?c=solo`, ".dg-rack .btn-primary:not([disabled])", { players: 1 });
  await once("a friend's, nothing that moves by itself", GUESS, `.is-friend[data-phase=open] ${go}`, { change: css("*, *::before, *::after { animation: none !important; transition: none !important }") });
  await once("a friend's, no wall", GUESS, `.is-friend[data-phase=open] ${go}`, { change: css(".dg-wall, .dg-edges { display: none !important }") });
  await once("a friend's, the pictures stopped", GUESS, `.is-friend[data-phase=open] ${go}`, { change: "(window.requestAnimationFrame = () => 0, 1)" });
  await once("a friend's, no way to press the board", GUESS, `.is-friend[data-phase=open] ${go}`, { change: css(".dg-skip { display: none !important }") });
  await once("a friend's, the button stays as it is", GUESS, `.is-friend[data-phase=open] ${go}`, { change: css(".btn, .btn:active { transform: none !important; transition: none !important }") });
  await once("a friend's, on the board", GUESS, `.is-friend[data-phase=open] .dg-skip`);
};
