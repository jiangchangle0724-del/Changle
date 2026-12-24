/**
 * What an iPhone's Safari shows past the edges of the screen it gives a page (../ios_touch.mjs): the strip behind the
 * clock and the one behind its own bar. PROBE: each picture is taken with the styles of this branch, with the old ones,
 * and with what could be done instead.
 */
const STYLE = (css) => `(() => { let s = document.getElementById("probe"); if (!s) { s = document.createElement("style"); s.id = "probe"; } document.head.append(s); s.textContent = ${JSON.stringify(css)}; return 1; })()`;
const NO_EDGE = `.dock-edge { display: none !important; }`;
const LONG = `inset: auto 0 -160px !important; height: calc(var(--safe-bottom) + 264px) !important; background: linear-gradient(to top, var(--color-bg) calc(160px + (var(--safe-bottom) + 104px) * 0.36), transparent) !important;`;
const DOCK = {
  new: "",
  old: NO_EDGE,
  long: `${NO_EDGE} .app:has(+ .dock)::after { ${LONG} }`,
  longmoved: `${NO_EDGE} .app:has(+ .dock)::after { ${LONG} transform: translateZ(0); }`,
};
const OLD_SHEET = `.sheet-backdrop { box-sizing: border-box !important; margin-block: 0 !important; border-width: 0 !important; } .ui-sheet::backdrop { inset: 0 !important; }`;
const SHEET = {
  new: "",
  old: `${OLD_SHEET} ${NO_EDGE}`,
  edge: `.dock-edge { visibility: visible !important; }`,
};
const ABSOLUTE = `.ui-sheet::backdrop { position: absolute !important; inset: auto 0 auto 0 !important; top: calc(var(--probe-y) - 160px) !important; height: calc(100lvh + 320px) !important; }`;
const FOOT = {
  old: "",
  said: `.game-foot { background-color: var(--color-bg) !important; background-image: linear-gradient(to top, var(--color-bg) 78%, transparent), linear-gradient(transparent, transparent) !important; -webkit-background-clip: border-box, text !important; background-clip: border-box, text !important; }`,
  dark: `.game-foot::after { content: ""; position: absolute; inset: auto 0 0; height: 12px; background: linear-gradient(to top, var(--color-bg) 66%, transparent); pointer-events: none; }`,
};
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
      await h.wait(900);
      await h.shot(`${name}-${kind}`);
    }
    await h.js(STYLE(""));
    await h.wait(400);
  };
  const push = async () => {
    await h.drag(".app", [[0, -260]], 700, [0, 0]);
    await h.wait(1500);
  };

  // the dock, over a list: as the page opens, and once a finger has pushed it up (Safari's bar shrinks then)
  await h.open("/tools", { store: { "changle.since": "Mon Dec 21 2026", "changle.played": ["king", "undercover"] } });
  h.check(await h.seen(".dock", 20000), "the dock");
  await h.calm();
  await h.wait(3000);
  await each("1-dock", DOCK);
  await push();
  await each("2-pushed", { new: DOCK.new, old: DOCK.old });

  // the older sheet (components/Sheet): a game's card, on the page pushed up
  await h.js(`(document.querySelector('.dock a[href="/"], .dock a')?.click(), 1)`);
  h.check(await h.seen(".home-party", 20000), "the front page");
  await h.wait(2500);
  await push();
  await h.js(`(() => { const t = [...document.querySelectorAll(".ui-tile")].find((x) => { const r = x.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 100; }); t?.click(); return 1; })()`);
  h.check(await h.seen(".sheet", 20000), "a game's card");
  await h.wait(1600);
  await each("3-card", SHEET);
  await h.js(`(document.querySelector(".sheet-close").click(), 1)`);
  await h.wait(1500);
  await each("3-closed", { new: "" });

  // the newer one (ui/Sheet, a <dialog>): how to keep the site on the phone
  h.check(await h.seen(".home-offer button", 20000), "the offer to keep it");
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
  await each("5-top", { new: SHEET.new, old: SHEET.old });

  // the jar
  await h.open("/wish");
  h.check(await h.seen(".wish-hero", 20000), "the jar");
  await h.wait(5000);
  await each("6-jar", { new: DOCK.new, old: DOCK.old });

  // a game: its lit button at the foot
  await h.open("/g/post-it/play", { players: 3 });
  h.check(await h.seen(".game-foot .btn", 20000), "a game");
  await h.wait(4000);
  await each("7-game", FOOT);
  h.check(!(await h.errors()).length, "no errors");
};
