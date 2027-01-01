/** Looking into it: what becomes of the very first press on a page that has just come up? */
const EARS = `(() => {
  const at = (window.pressLog = []), t0 = performance.now(), put = (what) => { if (at.length < 160) at.push(Math.round(performance.now() - t0) + " " + what); };
  const named = (e) => e?.nodeType === 1 ? [e.tagName.toLowerCase(), ...(e.getAttribute("class") ?? "").trim().split(/\\s+/).filter(Boolean).slice(0, 2)].join(".") : String(e?.nodeName);
  for (const what of ["touchstart", "pointerdown", "touchend", "touchcancel", "pointerup", "pointercancel", "mouseover", "mousemove", "mousedown", "mouseup", "click"])
    addEventListener(what, (e) => put(what + " on " + named(e.target)), { capture: true, passive: true });
  new MutationObserver((all) => { for (const m of all) put(m.type === "attributes" ? "attribute " + m.attributeName + " of " + named(m.target) : "in " + named(m.target) + " +" + [...m.addedNodes].map((n) => named(n) + (n.href ? " " + n.rel + " " + n.href.split("/").pop() : "")).join(",") + " -" + [...m.removedNodes].map(named).join(","))
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) put("fetched " + e.name.split("/").pop() + " in " + Math.round(e.duration)); }).observe({ type: "resource" });
  addEventListener("transitionrun", (e) => put("transition " + e.propertyName + " of " + named(e.target)), true);
  addEventListener("animationstart", (e) => put("animation " + e.animationName + " of " + named(e.target)), true);
  return 1;
})()`;
// (styles that arrive while a finger is down wait until its click has had time to come)
const LATE_STYLES = `(() => {
  const before = Element.prototype.before; let held = false, last = 0;
  addEventListener("pointerdown", () => { held = true; }, true);
  for (const up of ["pointerup", "pointercancel"]) addEventListener(up, () => { held = false; last = performance.now(); }, true);
  Element.prototype.before = function (...all) {
    if (all[0]?.rel !== "stylesheet") return before.apply(this, all);
    const go = () => held || performance.now() - last < 450 ? setTimeout(go, 60) : before.apply(this, all);
    go();
  };
  return 1;
})()`;
export default async (h) => {
  const fresh = async () => {
    await h.open("/demo", { lang: "zh", store: { "moneylens.lang": "zh" } });
    await h.seen("h1[data-home]", 60000);
    await h.wait(6000);
    await h.calm(20000);
    await h.js(EARS);
  };
  const press = async (name, css, i, what) => {
    await h.js("window.pressLog.push('---- the press')");
    await h.tap(css, i);
    const came = await h.seen(what, 3000);
    h.check(came, name);
    h.say(JSON.stringify(await h.js("window.pressLog")));
  };
  await fresh(); await press("1 as it is: 记一笔", ".ask-entry.is-small", 0, "#entry-amount");
  await fresh(); await press("2 as it is, again", ".ask-entry.is-small", 0, "#entry-amount");
  await fresh(); await h.js("document.querySelector('.ask-entry.is-small').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 1"); await h.wait(3000);
  await press("3 what it needs is there already", ".ask-entry.is-small", 0, "#entry-amount");
  await fresh(); await press("4 a button that fetches nothing: 流水", ".nav button, .nav a", 1, "#ledger, .ledger, [data-at='ledger'], .line-search, .ledger-tools");
  await fresh(); await h.js(LATE_STYLES); await press("5 its styles wait for the finger", ".ask-entry.is-small", 0, "#entry-amount");
  await fresh(); await press("6 as it is: 问一问", ".ask-entry.is-small", 1, ".ask-form input");
  await fresh(); await h.js(LATE_STYLES); await press("7 问一问, its styles wait", ".ask-entry.is-small", 1, ".ask-form input");
  await fresh(); await press("8 as it is, a third time", ".ask-entry.is-small", 0, "#entry-amount");
};
