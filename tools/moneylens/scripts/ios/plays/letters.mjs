/**
 * The phone's own letters made larger (Settings, Display and Brightness, Text Size), as older eyes have them: the page
 * follows them (web/app/ui/letters.ts), nothing runs off the side, and what is typed still fits over the keyboard with
 * the way to save it. The demo, so everything is invented (SEC-12). Run as keys.mjs is, with `letters`.
 */
import { execFileSync } from "node:child_process";
const MAC = process.platform === "darwin";
/** What the phone calls it, and how much larger its letters are then (its own are 17, and ours stop at 1.65). */
const SIZES = [["extra-extra-extra-large", 23 / 17], ["accessibility-medium", 1.65]];
const sized = (name) => { if (MAC) execFileSync("xcrun", ["simctl", "ui", "booted", "content_size", name], { timeout: 60_000 }); };
/** What runs off the side of the page, and words that are cut off by the box they stand in. */
const OFF = `(() => {
  const wide = document.documentElement.scrollWidth - innerWidth, out = wide > 1 ? ["the page is " + wide + " too wide"] : [];
  for (const e of document.querySelectorAll("main *, header *, nav *, dialog[open] *")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (e.children.length || !e.textContent.trim() || r.width < 2 || s.visibility === "hidden" || s.opacity === "0" || e.closest(".sr-only, [hidden], svg, .wallet-cards, .account-pick, .enter-row")) continue;
    if (r.right > innerWidth + 1 || r.left < -1) out.push("off the side: " + e.textContent.trim().slice(0, 30));
    else if (s.display !== "inline" && e.scrollWidth > e.clientWidth + 2 && s.textOverflow !== "ellipsis" && s.overflowX !== "visible") out.push("cut off: " + e.textContent.trim().slice(0, 30));
  }
  return [...new Set(out)].slice(0, 8);
})()`;
const WHERE = (marks) => `(() => {
  const v = visualViewport, r = Math.round, at = (css) => [...document.querySelectorAll(css)].map((e) => e.getBoundingClientRect()).filter((b) => b.height).map((b) => [r(b.top - v.offsetTop), r(b.bottom - v.offsetTop)]);
  return { seen: r(v.height), ${Object.entries(marks).map(([name, css]) => `${name}: at(${JSON.stringify(css)})`).join(", ")} };
})()`;

export default async (h) => {
  const clear = (box, at) => !!box && box[0] >= 0 && box[1] <= at.seen;
  const open = async (css, i, what, name) => {
    for (let k = 0; k < 3; k++) { await h.tap(css, i); if (await h.seen(what, k < 2 ? 4000 : 15000)) return h.check(true, name); }
    return h.check(false, name);
  };
  const still = async () => { await h.wait(400); await h.until(`!document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith("::view-transition"))`, 8000); await h.wait(700); };
  try {
    for (const [name, share] of SIZES) {
      const tag = Math.round(share * 100);
      sized(name);
      await h.open("/demo", { lang: "zh", store: { "moneylens.lang": "zh" } });
      await h.seen(".months-row button", 60000);
      if (!MAC) await h.js(`(document.documentElement.style.fontSize = "${tag}%", document.documentElement.toggleAttribute("data-large", true), 1)`);
      await h.wait(5000);
      await h.calm(20000);
      const root = await h.js(`parseFloat(getComputedStyle(document.documentElement).fontSize) / 16`);
      h.check(Math.abs(root - share) < 0.03, `${name}: the page's letters are ${root.toFixed(2)} of their usual size`);
      const looked = async (what) => { await h.wait(500); await h.shot(`${tag}-${what}`); const off = await h.js(OFF); h.check(!off.length, `${tag}% ${what}: nothing runs off the side or is cut (${JSON.stringify(off)})`); };
      await looked("home");
      for (const n of [2, 3]) { await h.js(`(scrollBy({ top: innerHeight * 0.8, behavior: "instant" }), 1)`); await looked(`home-${n}`); }
      await h.js(`(scrollTo({ top: 0, behavior: "instant" }), 1)`);
      await open(".ask-entry.is-small", 0, "#entry-amount", "记一笔 opens");
      await h.tap("#entry-amount");
      await looked("enter");
      const form = await h.js(WHERE({ field: "#entry-amount", save: ".enter-save .btn" }));
      h.check(clear(form.field[0], form) && clear(form.save[0], form), `the amount and the way to save it are over the keyboard (${JSON.stringify(form)})`);
      await h.tap(".enter-row .chip", 1);
      await h.until("document.activeElement?.id === 'say-text'");
      await h.type("#say-text", "昨天火锅 86.5，奶茶 6，打车 23");
      await h.until("document.querySelectorAll('.say-head').length === 3");
      await h.wait(900);
      await looked("say");
      const said = await h.js(WHERE({ field: "#say-text", lines: ".say-head", save: ".enter-save .btn" }));
      h.check(clear(said.field[0], said) && clear(said.save[0], said) && said.lines.some((box) => clear(box, said)), `what is said, a line of it and the way to save them too (${JSON.stringify(said)})`);
      await open(".enter-save .btn", 0, ".snack", "saved");
      await h.tap(".nav-ledger");
      await h.seen(".line-track .line-head", 20000);
      await still();
      await looked("ledger");
      await h.tap(".nav-more");
      await h.until(`document.querySelector(".page").dataset.at === "more"`, 8000);
      await still();
      await looked("more");
    }
    h.check(!(await h.errors()).length, `no errors (${JSON.stringify(await h.errors())})`);
  } finally {
    try { sized("large"); } catch { /* (the phone is switched off after this anyway) */ }
  }
};
