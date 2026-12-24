/**
 * What an iPhone's Safari shows past the edges of the screen it gives a page (../ios_touch.mjs): the strip behind the
 * clock and the one behind its own bar. PROBE: each picture is taken with the styles of this branch, with the old ones,
 * and with what could be done instead.
 */
const STYLE = (css) => `(() => { let s = document.getElementById("probe"); if (!s) { s = document.createElement("style"); s.id = "probe"; } document.head.append(s); s.textContent = ${JSON.stringify(css)}; return 1; })()`;
const OLD_DOCK = `.app:has(+ .dock)::after { inset: auto 0 0 !important; height: calc(var(--safe-bottom) + 104px) !important; background: linear-gradient(to top, var(--color-bg) 36%, transparent) !important; }`;
const DOCK = {
  new: "",
  moved: `.app:has(+ .dock)::after { transform: translateZ(0); }`,
  old: OLD_DOCK,
  strip: `${OLD_DOCK} body::after { content: ""; position: fixed; inset: auto 0 0; height: 10px; background-color: var(--color-bg); z-index: 28; pointer-events: none; }`,
  real: `${OLD_DOCK} #probe-strip { display: block !important; }`,
};
const SHEET = {
  new: "",
  moved: `.ui-sheet::backdrop { transform: translateZ(0); } .sheet-backdrop { transform: translateZ(0); }`,
  old: `.sheet-backdrop { box-sizing: border-box !important; margin-top: 0 !important; border-top: 0 !important; } .ui-sheet::backdrop { inset: 0 !important; }`,
};
const ABSOLUTE = `.ui-sheet::backdrop { position: absolute !important; inset: auto 0 auto 0 !important; top: calc(var(--probe-y) - 160px) !important; height: calc(100lvh + 320px) !important; }`;
/** an element, not a ::pseudo one: Safari asks what stands at the edge of the screen for its colour */
const STRIP = `(() => { const d = document.createElement("div"); d.id = "probe-strip"; d.style.cssText = "display:none;position:fixed;inset:auto 0 0;height:10px;background-color:var(--color-bg);z-index:28;pointer-events:none"; document.body.append(d); return 1; })()`;
/** the sizes this phone says it has */
const SIZES = `(() => {
  const d = document.createElement("div");
  const of = (h) => ((d.style.cssText = "position:fixed;top:0;width:1px;height:" + h), Math.round(d.getBoundingClientRect().height));
  document.body.append(d);
  const v = visualViewport, all = { inner: innerHeight, client: document.documentElement.clientHeight, seen: [v.height, v.offsetTop, v.pageTop].map(Math.round), scrollY: Math.round(scrollY), screen: screen.height, svh: of("100svh"), dvh: of("100dvh"), lvh: of("100lvh"), top: of("env(safe-area-inset-top)"), foot: of("env(safe-area-inset-bottom)") };
  d.remove();
  return all;
})()`;

export default async (h) => {
  const each = async (name, all) => {
    h.say(name, JSON.stringify(await h.js(SIZES)));
    for (const [kind, css] of Object.entries(all)) {
      await h.js(STYLE(css));
      await h.wait(700);
      await h.shot(`${name}-${kind}`);
    }
    await h.js(STYLE(""));
  };

  // the dock, over a list: as the page opens, and once a finger has pushed it up (Safari's bar shrinks then)
  await h.open("/tools", { store: { "changle.since": "Mon Dec 21 2026", "changle.played": ["king", "undercover"] } });
  h.check(await h.seen(".dock", 20000), "the dock");
  await h.calm();
  await h.wait(3000);
  await h.js(STRIP);
  await each("1-top", DOCK);
  await h.drag(".app", [[0, -260]], 700, [0, 0]);
  await h.wait(1500);
  await each("2-pushed", DOCK);

  // the older sheet (components/Sheet): a game's card, on the page pushed up, and at its top
  await h.js(`(document.querySelector('.dock a[href="/"], .dock a')?.click(), 1)`);
  h.check(await h.seen(".home-party", 20000), "the front page");
  await h.wait(2500);
  await h.drag(".app", [[0, -300]], 700, [0, 0]);
  await h.wait(1500);
  h.say("tiles:", await h.js(`document.querySelectorAll(".ui-tile").length`));
  await h.js(`(() => { const y = scrollY; const t = [...document.querySelectorAll("button.ui-tile, a.ui-tile, .ui-tile")].find((x) => { const r = x.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 100; }); t?.click(); return y; })()`);
  h.check(await h.seen(".sheet", 20000), "a game's card");
  await h.wait(1600);
  await each("3-card", SHEET);
  await h.js(`(document.querySelector(".sheet-close").click(), 1)`);
  await h.wait(1500);

  // the newer one (ui/Sheet, a <dialog>): how to keep the site on the phone
  h.check(await h.seen(".home-offer .ui-button, .home-offer button", 20000), "the offer to keep it");
  await h.js(`(document.querySelector(".home-offer button").click(), 1)`);
  h.check(await h.seen("dialog.ui-sheet[open]", 20000), "how to");
  await h.wait(1600);
  await each("4-dialog", SHEET);
  await h.js(`(document.querySelector("dialog[open]").style.setProperty("--probe-y", scrollY + "px"), 1)`);
  await each("4-dialog-abs", { absolute: ABSOLUTE });
  await h.js(`(document.querySelector("dialog[open] .ui-sheet-handle").click(), 1)`);
  await h.wait(1500);

  // and at the top of the page, where there is nothing of the page above it
  await h.js(`(scrollTo(0, 0), 1)`);
  await h.wait(1200);
  await h.js(`(document.querySelector(".crew-who").click(), 1)`);
  h.check(await h.seen(".sheet", 20000), "who is here");
  await h.wait(1600);
  await each("5-top", SHEET);

  // the jar
  await h.open("/wish");
  h.check(await h.seen(".wish-hero", 20000), "the jar");
  await h.wait(6000);
  await h.js(STRIP);
  await each("6-jar", DOCK);
  h.check(!(await h.errors()).length, "no errors");
};
