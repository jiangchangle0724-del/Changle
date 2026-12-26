/**
 * 我从来没有 in Safari with real fingers (../ios_touch.mjs): 全家版 till somebody is on stage (谁干的 is in
 * prompts-who.mjs: on a slow Mac either is all one job has time for). What to look for: does anything lie over the
 * button; does a flick throw the card, and a slow short drag leave it where it was; is anything selected, zoomed or
 * scrolled on the way; and can the cards be heard.
 */
export const KEPT = `JSON.parse(localStorage.getItem("changle.game.prompts") ?? "null")?.data`;
export const card = `(document.querySelector(".pd-layer.is-up .pd-text")?.textContent ?? "")`;

/** what both scripts do and look at */
export const hands = (h) => {
  const kept = (what) => h.js(`${KEPT}?.${what} ?? null`);
  // (from the middle of the deck, which stands still: the card goes along with the finger)
  const flick = (dx, ms = 130) => h.drag(".pd-deck", [[dx * 0.35, 3], [dx * 0.7, 5], [dx, 6]], ms);
  const calm = async (when) => {
    const s = await h.js(`({ words: getSelection().toString(), zoom: visualViewport.scale, y: scrollY, wide: document.scrollingElement.scrollWidth - innerWidth })`);
    h.check(!s.words && Math.abs(s.zoom - 1) < 0.01 && s.y === 0 && s.wide <= 0, `${when}: nothing selected, zoomed or scrolled ${JSON.stringify(s)}`);
  };
  const quiet = async () => h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
  // (a finger takes a second or two to come back from a tap, and what a tap set off may be over by then: the page itself
  // keeps when it was first heard since it was last asked, how loud it got, what its sound was doing, and whether the
  // count was there)
  const listen = () => h.js(`(() => {
    window.touchPeak = window.touchFirst = window.touchCount = 0;
    window.touchSound = [];
    let was = "";
    const see = () => {
      const loud = window.touchHeard?.lately() ?? 0, states = window.touchHeard?.states().join() ?? "";
      if (loud > 0.001 && !touchFirst) touchFirst = performance.now();
      touchPeak = Math.max(touchPeak, loud);
      if (states !== was) touchSound.push(Math.round(performance.now()) + " " + (was = states));
      if (document.querySelector(".pd-count")) touchCount += 1;
      requestAnimationFrame(see);
    };
    addEventListener("click", () => (window.touchClick = performance.now()), true);
    see();
    return 1;
  })()`);
  /** since the last time it was asked for; a slow Mac starts its loudspeaker late, so how late is said */
  const heard = async (what, ms) => {
    const it = await h.until("touchPeak > 0.001", ms);
    const [most, late, sound] = await h.js("(() => { const p = [touchPeak, touchFirst && Math.round(touchFirst - touchClick), touchSound.join(', ')]; touchPeak = touchFirst = 0; return p; })()");
    h.check(it, `${what} (${Math.round(most * 1000) / 1000}, ${late} ms after the tap; the sound: ${sound})`);
  };
  // the site's own hints come here as they do on anybody's phone (a browser that says a script drives it gets none:
  // that's how a card lay over 开始 for a month and nobody here had seen it)
  const hints = { "changle.hint.rotate.off": "0", "changle.hint.toolbar.off": "0" };
  const bare = async () => {
    await h.wait(2400);
    const over = await h.js(`(() => { const b = document.querySelector(".pd-main"), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.contains(t) && !document.querySelector(".ui-hint") ? "" : (document.querySelector(".ui-hint")?.innerText ?? t?.className ?? "?"); })()`);
    h.check(!over, `nothing lies over the button (${over})`);
  };
  return { kept, flick, calm, quiet, listen, heard, hints, bare };
};

export default async (h) => {
  const { kept, flick, calm, quiet, listen, heard, hints, bare } = hands(h);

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
  await heard("the first card can be heard", 5000);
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

  // thrown both ways, till 外婆 has no finger left (a card about 外婆 is passed over: they can't be tapped on it)
  for (let k = 2; k < 16 && !(await h.js(`${KEPT}?.t.out.includes("p0")`)); k++) {
    was = await h.js(card);
    await flick(k % 2 ? 160 : -160);
    if (!h.check(await h.until(`${KEPT}?.t.n === ${k} && ${card} !== ${JSON.stringify(was)}`, 4000), `flicked ${k % 2 ? "right" : "left"}: card ${k}`)) return;
    await h.wait(700);
    if (await h.js(`document.querySelector(".pd-one").ariaDisabled === "true"`)) continue;
    const lost = (await kept("t.lost.p0")) ?? 0;
    await h.tap(".pd-one", 0);
    await h.wait(250);
    await h.tap(".pd-main");
    h.check(await h.until(`${KEPT}?.t.lost.p0 > ${lost} || ${KEPT}?.t.out.includes("p0")`), `外婆 has ${Math.max(0, 5 - ((await kept("t.lost.p0")) ?? 5))} left`);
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
};
