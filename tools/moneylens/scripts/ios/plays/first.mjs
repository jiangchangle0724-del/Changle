/**
 * Every press counts, the very first one too. Safari on a phone keeps a tap to itself when something that can be pressed
 * comes into sight while the finger is down (web/app/ui/press.ts): a button of our own is pressed while that is made to
 * happen, and then the home's own, as soon as it is there, while the rest of the home is still coming in. The demo, so
 * everything is invented (SEC-12). Run as keys.mjs is, with `first`.
 *
 * What was tried under the finger on 2027-01-01, fifty presses: style sheets arriving at any moment, styles written, a page
 * busy for up to a second: every click came. Something shown between the finger coming down and going up: none did. A tap that
 * will be a click moves the pointer there once; one that Safari keeps moves it twice.
 */
const TRY = `(() => {
  const make = (id, left) => { const b = document.createElement("button"); b.type = "button"; b.id = id; b.textContent = id; Object.assign(b.style, { position: "fixed", left: left + "px", top: "210px", width: "120px", height: "60px", zIndex: 99999, background: "#fc6" }); document.body.append(b); return b; };
  const b = make("try", 20), other = make("other", 200);
  other.addEventListener("click", () => {});
  let after = null, t0 = 0;
  const seen = (window.seen = []);
  for (const what of ["pointerup", "mousemove", "mousedown", "click"]) addEventListener(what, (e) => { if (e.target === b) seen.push(what + (what === "click" && !e.isTrusted ? " (given)" : "")); }, true);
  b.addEventListener("pointerdown", () => {
    t0 = performance.now();
    if (after === null) return;
    const look = () => performance.now() - t0 >= after ? void (other.style.display = "") : requestAnimationFrame(look);
    look();
  }, true);
  window.shown = (ms) => { after = ms; seen.length = 0; other.style.display = ms === null ? "" : "none"; return 1; };
  return 1;
})()`;

export default async (h) => {
  await h.open("/demo", { lang: "zh", store: { "moneylens.lang": "zh" } });
  await h.seen("h1[data-home]", 60000);
  await h.wait(5000);
  await h.calm(20000);
  // (the first press of all, in a Safari that has only just been started on a new phone, can go by without a click whatever the
  // page does: three runs of seven. It is spent on words)
  for (let k = 0; k < 2; k++) { await h.tap("h1[data-home]"); await h.wait(700); }
  await h.js(TRY);
  for (const ms of [null, 0, 15, 30, 45, 60, 90, null]) {
    await h.js(`window.shown(${ms})`);
    await h.tap("#try");
    await h.wait(800);
    const seen = await h.js("window.seen");
    const own = seen.filter((x) => x === "mousemove").length < 2;
    h.check(seen.filter((x) => x.startsWith("click")).length === 1 && seen.includes("click") === own, `${ms === null ? "nothing comes" : `something comes into sight ${ms} ms after the finger`}: one press, one click (${seen.join(", ")})`);
  }
  // as soon as it is there, and a little later each time: the month, its flower and the findings come in meanwhile
  for (const ms of [0, 250, 500, 750, 1000, 1400, 1900]) {
    await h.open("/demo", { lang: "zh", store: { "moneylens.lang": "zh" } });
    await h.seen(".ask-entry.is-small", 60000);
    await h.js(`(document.querySelector(".ask-entry.is-small").addEventListener("click", (e) => { window.how = e.isTrusted ? "by Safari's own click" : "given by press.ts"; }, { once: true }), 1)`);
    await h.wait(ms);
    await h.tap(".ask-entry.is-small", 0);
    h.check(await h.seen("#entry-amount", 15000), `记一笔, pressed ${ms} ms after it is there, opens at the first press (${await h.js("window.how").catch(() => "the page is too busy to say how")})`);
  }
  h.check(!(await h.errors()).length, `no errors (${JSON.stringify(await h.errors())})`);
};
