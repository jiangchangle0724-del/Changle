/**
 * 我从来没有 in Safari with real fingers (../ios_touch.mjs): 全家版 till somebody is on stage, then a whole round
 * of 谁干的 passed round one phone. What to look for: does anything lie over the button; does a flick throw the
 * card, and a slow short drag leave it where it was; is anything selected, zoomed or scrolled on the way; do handing
 * in, taking back and pointing land where they should; and can the reveal be heard.
 */
const KEPT = `JSON.parse(localStorage.getItem("changle.game.prompts") ?? "null")?.data`;
const card = `(document.querySelector(".pd-layer.is-up .pd-text")?.textContent ?? "")`;

export default async (h) => {
  const kept = (what) => h.js(`${KEPT}?.${what} ?? null`);
  // (from the middle of the deck, which stands still: the card goes along with the finger)
  const flick = (dx, ms = 130) => h.drag(".pd-deck", [[dx * 0.35, 3], [dx * 0.7, 5], [dx, 6]], ms);
  const calm = async (when) => {
    const s = await h.js(`({ words: getSelection().toString(), zoom: visualViewport.scale, y: scrollY, wide: document.scrollingElement.scrollWidth - innerWidth })`);
    h.check(!s.words && Math.abs(s.zoom - 1) < 0.01 && s.y === 0 && s.wide <= 0, `${when}: nothing selected, zoomed or scrolled ${JSON.stringify(s)}`);
  };
  const quiet = async () => h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
  // (a finger takes a second or two to come back from a tap, and what a tap set off may be over by then: the page itself
  // keeps the loudest it has been since it was last asked, and whether the count was there)
  const listen = () => h.js(`(() => { window.touchPeak = 0; window.touchCount = 0; const see = () => { touchPeak = Math.max(touchPeak, window.touchHeard?.now() ?? 0); if (document.querySelector(".pd-count")) touchCount += 1; requestAnimationFrame(see); }; see(); return 1; })()`);
  const heard = async (what, ms) => {
    await h.wait(ms);
    const most = Math.round((await h.js("(() => { const p = touchPeak; touchPeak = 0; return p; })()")) * 1000) / 1000;
    h.check(most > 0.001, `${what} (${most})`);
  };
  // the site's own hints come here as they do on anybody's phone (a browser that says a script drives it gets none:
  // that's how a card lay over 开始 for a month and nobody here had seen it)
  const hints = { "changle.hint.rotate.off": "0", "changle.hint.toolbar.off": "0" };
  const bare = async () => {
    await h.wait(2400);
    const over = await h.js(`(() => { const b = document.querySelector(".pd-main"), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.contains(t) && !document.querySelector(".ui-hint") ? "" : (document.querySelector(".ui-hint")?.innerText ?? t?.className ?? "?"); })()`);
    h.check(!over, `nothing lies over the button (${over})`);
  };

  // ---- 全家版: five at the table, five fingers each
  const people = ["外婆", "爸爸", "妈妈", "小美", "表弟"].map((name, i) => ({ id: `p${i}`, name }));
  await h.open("/g/never-have-i-ever/play", { store: { ...hints, "lazysusan.settings.v1": { lang: "zh", players: people, sound: true, music: false, customPenalty: "", family: true } } });
  h.check(await h.seen(".pd-ways button", 15000), "全家版: the cover, and the three ways over it");
  await h.js("window.touchAlive = 1");
  await bare();
  await listen();
  await h.shot("1-family");
  h.say("the cover at rest:", await h.fps(), "fps");
  await h.tap(".pd-main");
  await heard("the first card can be heard", 700);
  h.check(await h.until(`${KEPT}?.t.n === 1`), "a card");
  await h.wait(700);

  // a finger held on the words, two quick taps, a slow short drag: the card stays where it is
  let was = await h.js(card);
  await h.hold(".pd-layer.is-up .pd-text", 900);
  await h.wait(400);
  await calm("a finger held on the card");
  await h.tap(".pd-layer.is-up");
  await h.tap(".pd-layer.is-up");
  await h.wait(500);
  await h.drag(".pd-deck", [[-12, 1], [-24, 2], [-38, 2]], 1200);
  await h.wait(900);
  h.check((await h.js(card)) === was && (await kept("t.n")) === 1, "and it's still there");
  await calm("two quick taps and a slow drag");

  // two of them have: a finger each, taken back, and folded after all
  await h.tap(".pd-one", 0);
  await h.tap(".pd-one", 3);
  await h.wait(300);
  h.check((await h.js(`document.querySelectorAll(".pd-one.is-on").length`)) === 2, "two faces tapped");
  await h.shot("2-tapped");
  await h.tap(".pd-main");
  h.check(await h.until(`${KEPT}?.t.lost.p0 === 1 && ${KEPT}.t.lost.p3 === 1`), "a finger each");
  await h.wait(900);
  await h.tap(".pd-undo", 0);
  h.check(await h.until(`!${KEPT}?.t.lost.p0`), "taken back");
  await h.wait(500);
  await h.tap(".pd-main");
  h.check(await h.until(`${KEPT}?.t.lost.p0 === 1`), "and folded again");
  await h.wait(900);

  // thrown both ways, till 外婆 has no finger left
  for (let k = 2; k <= 5; k++) {
    was = await h.js(card);
    await flick(k % 2 ? 160 : -160);
    h.check(await h.until(`${KEPT}?.t.n === ${k} && ${card} !== ${JSON.stringify(was)}`, 4000), `flicked ${k % 2 ? "right" : "left"}: card ${k}`);
    await h.wait(700);
    await h.tap(".pd-one", 0);
    await h.wait(250);
    await h.tap(".pd-main");
    h.check(await h.until(`${KEPT}?.t.lost.p0 === ${k} || ${KEPT}?.t.out.includes("p0")`), `外婆 has ${5 - k} left`);
    await h.wait(1100);
  }
  await h.shot("3-no-fingers");
  if (!(await h.js(`!!document.querySelector(".pd-layer.is-up .pd-card.is-show")`))) await h.tap(".pd-main");
  h.check(await h.seen(".pd-layer.is-up .pd-card.is-show", 5000), "on stage with a little act");
  await h.wait(1300);
  await h.shot("4-on-stage");
  await h.tap(".pd-main");
  h.check(await h.seen(".pd-layer.is-up .pd-card.is-titles", 5000), "then the titles");
  await h.wait(1300);
  await h.tap(".pd-main");
  h.check(await h.until(`${KEPT}?.t.up.kind === "card" && !${KEPT}.t.lost.p0`), "and everyone has five again");
  await h.wait(900);

  // the sheet, and out of it again
  await h.tap(".game-setup");
  h.check(await h.until(`document.querySelectorAll(".set-way").length === 3`), "the sheet: three ways to play");
  await h.wait(700);
  await h.shot("5-sheet");
  await h.tap(".game-setup-done button");
  h.check(await h.until(`!document.querySelector(".set-way")`), "closed");
  await h.wait(600);
  await calm("全家版");
  h.check((await h.js("window.touchAlive")) === 1, "the same page all along");
  await quiet();

  // ---- 谁干的: four friends, one phone
  await h.open("/g/never-have-i-ever/play", { players: 4, store: hints });
  await h.seen(".pd-ways button", 15000);
  await h.js("window.touchAlive = 2");
  await bare();
  await listen();
  await h.tap(".pd-ways button", 2);
  h.check(await h.seen(".pd-card.is-who .wd-suspect", 6000), "谁干的: somebody in a paper bag");
  await h.wait(900);
  await h.shot("6-who-cover");
  h.say("the bag at rest:", await h.fps(), "fps");
  const cut = h.film("who");
  await h.wait(900);
  await h.tap(".pd-main");
  for (let i = 0; i < 4; i++) {
    if (!h.check(await h.until(`${KEPT}?.who.phase === "pass" && ${KEPT}.who.turn === ${i}`, 6000), `the phone goes to number ${i + 1}`)) return;
    await h.wait(700);
    await h.tap(".pd-main");
    h.check(await h.seen(".pd-layer.is-up", 4000), "a card for their eyes only");
    await h.wait(700);
    if (i === 0) await h.shot("7-pick");
    was = await h.js(card);
    await flick(-160);
    await h.wait(800);
    h.check((await h.js(card)) !== was && (await kept("who.pile.length")) === i, "to the left: never done it, here's another");
    if (i === 2) {
      // in their own words, with the keyboard up
      await h.tap(".wd-write");
      h.check(await h.seen(".po-pen", 4000), "or in their own words");
      await h.wait(700);
      await h.tap(".po-pen");
      h.check(await h.until(`document.activeElement === document.querySelector(".po-pen")`, 3000), "tapped, and ready to write on");
      await h.wait(1200);
      await h.shot("8-keyboard");
      await h.js(`(() => { const pen = document.querySelector(".po-pen"); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(pen, "把老板的杯子打碎了，还装不知道"); pen.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`);
      await h.wait(400);
      await h.tap(".po .ui-button-primary");
    } else await flick(160);
    h.check(await h.until(`${KEPT}?.who.pile.length === ${i + 1}`, 4000), i === 2 ? "written, and handed in" : "to the right: handed in");
    await h.wait(900);
    if (i === 1) {
      await h.tap(".wd-write");
      h.check(await h.until(`${KEPT}?.who.phase === "pick" && ${KEPT}.who.pile.length === 1`), "taken back");
      await h.wait(800);
      await h.tap(".pd-main");
      h.check(await h.until(`${KEPT}?.who.pile.length === 2`), "and another handed in");
      await h.wait(900);
    }
  }
  h.check(await h.until(`${KEPT}?.who.phase === "middle"`), "all in: the phone lies in the middle");
  await h.shot("9-middle");
  await h.tap(".pd-main");
  for (let k = 0; k < 4; k++) {
    if (!h.check(await h.until(`${KEPT}?.who.phase === "guess" && ${KEPT}.who.n === ${k + 1}`, 6000), `number ${k + 1} is read out`)) return;
    await h.wait(900);
    if (k === 0) {
      await h.shot("10-read-out");
      await h.tap(".wd-count");
      h.check(await h.until("touchCount > 0", 1500), "three, two, one");
      h.check(await h.until(`!document.querySelector(".pd-count")`, 8000), "point!");
      await h.wait(500);
    }
    const by = Number((await kept("who.up.by")).slice(1));
    // right, wrong, right, and everyone but the one who did it
    const at = k === 1 ? [(by + 1) % 4] : k === 3 ? [0, 1, 2, 3].filter((x) => x !== by) : [by, (by + 2) % 4];
    for (const x of at) await h.tap(".pd-one", x);
    await h.wait(250);
    h.check((await h.js(`document.querySelectorAll(".pd-one.is-on").length`)) === at.length, `${at.length} pointed at`);
    await h.js("touchPeak = 0");
    await h.tap(".pd-main");
    if (k === 0) await heard("a drumroll", 1300);
    h.check(await h.seen(k === 1 ? ".wd-suspect.is-kept" : ".wd-suspect.is-off", 5000), k === 1 ? "nobody right: the bag stays on" : "off comes the bag");
    h.check(await h.seen(".pd-card > .pd-stamp", 3000), "and the stamp comes down");
    h.check((await kept("who.told.by")) === (k === 1 ? null : `p${by}`), k === 1 ? "and the phone won't say who it was" : "it was who did it");
    await h.wait(1100);
    await h.shot(`11-told-${k + 1}`);
    if (k === 1) await cut();
    await h.tap(".pd-main");
  }
  h.check(await h.seen(".is-closed", 6000), "结案");
  await h.wait(1500);
  await h.shot("12-closed");
  h.check((await h.js(`document.querySelectorAll(".wd-cold li").length`)) === 1 && (await h.js(`document.querySelectorAll(".wd-titles li").length`)) >= 1, "one still open, and the titles");

  // away to the cards and back
  await h.tap(".pd-main");
  h.check(await h.until(`${KEPT}?.who.phase === "pass" && ${KEPT}.who.n === 0`), "another round");
  await h.wait(700);
  await h.tap(".game-setup");
  await h.until(`document.querySelectorAll(".set-way").length === 3`);
  await h.wait(600);
  await h.tap(".set-way", 1);
  h.check(await h.until(`!document.querySelector(".set-way") && document.querySelector(".pd-layer.is-up .pd-title")?.textContent === "谁最有可能"`, 5000), "to 谁最有可能 from the sheet");
  await h.wait(900);
  await calm("谁干的");
  h.check((await h.js("window.touchAlive")) === 2, "the same page all along: it was never closed or loaded again");
  await quiet();
};
