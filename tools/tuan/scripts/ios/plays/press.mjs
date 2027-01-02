/**
 * Whether a page on an iPhone feels the first press on it, and the ones after: each page opened afresh, left to come to rest for
 * so long, a button pressed twice. iPhone Safari gives no click where something that can be clicked came into sight between the
 * finger's coming down and its lifting (it takes the press for a look at what it uncovers): what changed in that time is said.
 *
 *   bash scripts/ios/hand.sh press        (in tools/tuan; README, "On an iPhone")
 */
const PROBE = `(() => {
  const can = () => [...document.querySelectorAll("a, button, input, select, textarea, label, summary, [role=button]")];
  const seen = (el) => el.checkVisibility({ visibilityProperty: true });
  const named = (el) => el.tagName.toLowerCase() + "." + String(el.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".");
  window.pressed = [];
  const watch = (e) => {
    const was = new Map(can().map((el) => [el, seen(el)])), at = performance.now(), one = { on: named(e.target), came: [], changed: [], clicked: null };
    window.pressed.push(one);
    const note = (when) => { for (const el of can()) if (seen(el) && !was.get(el)) { was.set(el, true); one.came.push(named(el) + "@" + when); } };
    const look = new MutationObserver((all) => { const when = Math.round(performance.now() - at); for (const m of all) if (one.changed.length < 12) one.changed.push((m.type === "childList" ? "children of " : m.attributeName + " of ") + named(m.target.nodeType === 1 ? m.target : document.body) + "@" + when); note(when); });
    look.observe(document, { subtree: true, childList: true, attributes: true });
    addEventListener("click", () => { one.clicked ??= Math.round(performance.now() - at); }, { capture: true, once: true });
    setTimeout(() => (look.disconnect(), note("end")), 500);
  };
  addEventListener("pointerdown", watch, { capture: true, passive: true });
  return 1;
})()`;

export default async (h) => {
  const { slug, group } = JSON.parse(process.env.MADE);
  const pages = [["shop", `/tuan/s/${slug}`, ".good-buy .add"], ["home", "/tuan/", ".good-buy .add"], ["group", `/tuan/t/${group}`, ".item .add"], ["shops", "/tuan/shops", ".bar-lang"], ["cart", "/tuan/cart", ".bar-lang"]];
  let missed = 0;
  await h.open("/tuan/");
  await h.js(`(localStorage.setItem("tuan.lang", "zh"), 1)`);
  for (const rest of [1500, 6000])
    for (const [name, path, css] of pages) {
      await h.js(`(Object.keys(localStorage).filter((key) => key.startsWith("tuan.cart.")).forEach((key) => localStorage.removeItem(key)), setTimeout(() => location.assign(${JSON.stringify(path)}), 0), 1)`).catch(() => {});
      await h.wait(1500);
      const ready = await h.until(`location.pathname === ${JSON.stringify(path)} && document.readyState === "complete" && !!document.querySelector(${JSON.stringify(css)})`, 30000);
      if (!ready) { h.check(false, `${name}: nothing to press there`); continue; }
      await h.js(`(document.querySelector(${JSON.stringify(css)}).scrollIntoView({ block: "center", behavior: "instant" }), 1)`);
      await h.js(PROBE);
      await h.wait(rest);
      for (const nth of [1, 2]) {
        await h.tap(css).catch((e) => h.say(`${name}: ${String(e).split("\n")[0]}`));
        await h.wait(1500);
      }
      const said = await h.js("window.pressed").catch(() => null);
      for (const [at, one] of (said ?? []).entries()) {
        if (one.clicked === null) missed++;
        h.say(`${one.clicked === null ? "NOT FELT" : "felt    "} ${name}, ${rest} ms at rest, press ${at + 1} on ${one.on}: click ${one.clicked ?? "-"}; came into sight: ${one.came.join(" ") || "-"}; changed: ${one.changed.join(" ") || "-"}`);
      }
      if (!said?.length) h.say(`${name}: no press came`);
    }
  h.check(!missed, `every press was felt (${missed} weren't)`);
};
