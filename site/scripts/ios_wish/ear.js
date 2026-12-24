/*
 * What the wish jar hears of a finger, in its own words: every touch and click that a finger made, and each change of
 * what stands on the page, sent to ../ios_dj/serve.mjs, which writes them down with the time. First thing on the page
 * of the runner's copy (run.sh), never on the one that ships.
 */
(() => {
  sessionStorage.setItem("ios.wishes", "1"); // (../ios_look/wishes.js plays the server)
  const say = (kind, what) => navigator.sendBeacon("/__said", JSON.stringify({ at: Date.now(), [kind]: what }));
  const name = (el) => (!el?.matches ? String(el) : el.matches("input[switch]") ? "tick" : String(el.closest("button, a, textarea")?.className || el.closest("button, a, textarea")?.tagName || el.tagName).slice(0, 40));
  addEventListener("click", (e) => e.isTrusted && say("click", name(e.target)), true);
  for (const k of ["pointerdown", "pointerup", "pointercancel"]) addEventListener(k, (e) => e.isTrusted && say("touch", `${k.slice(7)} ${name(e.target)} ${Math.round(e.clientX)},${Math.round(e.clientY)}`), true);
  // (how far a tap gets: a finger, then the mouse an iPhone makes of it, then the click. A mouse that moves and never
  // goes down is a tap Safari took for pointing at something; no mouse at all, one that it kept for itself)
  for (const k of ["mousemove", "mousedown", "mouseup"]) addEventListener(k, (e) => e.isTrusted && say("mouse", `${k.slice(5)} ${name(e.target)}`), true);
  for (const k of ["touchstart", "touchend", "touchcancel"]) addEventListener(k, (e) => e.isTrusted && setTimeout(() => (e.defaultPrevented || k === "touchcancel") && say("touch", `${k.slice(5)} ${e.defaultPrevented ? "KEPT FROM THE CLICK" : ""}`)), { capture: true, passive: true });
  addEventListener("popstate", () => say("back", location.pathname));
  let was = "";
  setInterval(() => {
    const q = (s) => document.querySelector(s);
    const state = {
      at: location.pathname,
      paper: q(".slip-flat .slip-text")?.textContent.slice(0, 24) ?? "",
      lit: q(".slip > .want")?.getAttribute("aria-pressed") ?? "",
      sheet: !!q("#wish-text"),
      colour: [...document.querySelectorAll(".write-papers button")].findIndex((b) => b.getAttribute("aria-checked") === "true"),
      words: q("#wish-text")?.value ?? "",
      landed: !!q(".wish-after"),
      down: Math.round(scrollY),
      tip: !!q(".tip-copy"),
      copied: !!q(".tip-steps [data-done]"),
      stuck: !!q(".tip-by-hand"),
    };
    const now = JSON.stringify(state);
    if (now === was) return;
    was = now;
    say("state", state);
  }, 100);
})();
