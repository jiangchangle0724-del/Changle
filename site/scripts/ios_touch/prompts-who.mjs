/**
 * 谁干的 in Safari with real fingers (../ios_touch.mjs): a whole round passed round one phone. What to look for: do
 * handing in, taking back and pointing land where they should, does the card take the keyboard, and can the reveal be
 * heard. (我从来没有 itself is in prompts.mjs.)
 */
import { card, hands, KEPT } from "./prompts.mjs";

export default async (h) => {
  const { kept, flick, calm, quiet, listen, heard, hints, bare } = hands(h);
  let was;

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
      h.check(await h.js(`(() => { const r = document.querySelector("dialog[open] .ui-button-primary").getBoundingClientRect(), v = visualViewport; return r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height + 1; })()`), "the button is over the keyboard");
      await h.tap("dialog[open] .ui-button-primary");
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
    // (the ear remembers the last 0.7 s: what the faces said is over before it's asked)
    if (k === 0) await h.wait(800);
    await h.js("touchPeak = touchFirst = 0");
    await h.tap(".pd-main");
    if (k === 0) await heard("a drumroll", 5000);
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
