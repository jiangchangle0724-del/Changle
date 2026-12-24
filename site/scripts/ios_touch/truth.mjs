/**
 * 真心话大冒险 in Safari with real fingers (../ios_touch.mjs): five round one phone. The bottle thrown by a finger, a
 * card read and thrown to the right, one given up on, a whisper that shows only while it's held, two people changing
 * seats by hand, the hottest room, a card kept as a picture, and the game picked up again after the page has gone.
 * What to look for: is it the glass bottle and does it turn smoothly, does it point at whoever is up, can the
 * landing be heard, does a thrown card go where it was thrown, is every button and word on the screen.
 */
const main = ".td-dock .ui-button";
const words = `(document.querySelector(".td-cardbox .prompt-text")?.innerText ?? "").replace(/\\u200b/g, "")`;
const names = `[...document.querySelectorAll(".td-seat-name")].map((e) => e.textContent)`;
/** whose seat the mouth points at, and how many degrees beside them */
const points = `(() => {
  const a = Number(document.querySelector(".td-glass").dataset.angle);
  const beside = (e) => Math.abs((((a - (Math.atan2(+e.style.getPropertyValue("--x"), -e.style.getPropertyValue("--y")) * 180) / Math.PI) % 360) + 540) % 360 - 180);
  return [...document.querySelectorAll(".td-seat")].map((e) => ({ name: e.querySelector(".td-seat-name").textContent, off: Math.round(beside(e)) })).sort((p, q) => p.off - q.off)[0];
})()`;
/** what is off the screen, or lies over the card's words */
const amiss = `(() => {
  const w = innerWidth, h = innerHeight, out = [];
  const seen = (e) => { const c = getComputedStyle(e); return c.visibility !== "hidden" && c.display !== "none" && !e.closest("[inert]"); };
  if (document.documentElement.scrollHeight > h + 1 || document.documentElement.scrollWidth > w + 1) out.push("the page scrolls: " + document.documentElement.scrollWidth + "x" + document.documentElement.scrollHeight + " in " + w + "x" + h);
  for (const e of document.querySelectorAll(".td button, .td-who-name, .td .prompt-text, .td-note, .td-says")) {
    const r = e.getBoundingClientRect();
    if (r.width && seen(e) && (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1)) out.push("off the screen: " + e.textContent.slice(0, 20));
  }
  const says = document.querySelector(".td-face .prompt-text")?.getBoundingClientRect();
  if (says) for (const e of document.querySelectorAll(".td-face-top, .td-note, .td-fuse, .td-hold")) {
    const r = e.getBoundingClientRect();
    if (Math.min(r.bottom, says.bottom) - Math.max(r.top, says.top) > 5) out.push("over the words: " + e.className);
  }
  return out.join("; ");
})()`;

export default async (h) => {
  const fits = async (what) => h.check((await h.js(amiss)) === "", `${what}: all on one screen ${await h.js(amiss)}`);
  /** the bottle has stopped at someone, their name is up over the two cards */
  const picked = async (what) => {
    if (!h.check(await h.seen(".td-picks", 20000), `${what}: it lands on someone`)) return;
    await h.wait(700);
    const [who, at] = [await h.js(`document.querySelector(".td-who-name").innerText.trim()`), await h.js(points)];
    h.check(who === at.name && at.off < 14, `${what}: and points at them (${who}; ${at.name}, ${at.off}° beside)`);
  };
  const card = async (kind, what) => {
    await h.tap(`button.td-pick[data-kind="${kind}"]`);
    h.check(await h.until(`!!document.querySelector(".td-cardbox") && !document.querySelector(".td-flip[data-turning]")`, 6000), `${what}: the card turns over`);
    await h.wait(700);
    h.check((await h.js(words)).length > 4, `${what}: ${await h.js(words)}`);
    await fits(what);
  };
  /** a sheet has slid all the way in (a tap while it's on its way lands beside what it was meant for) */
  const settled = (css) =>
    h.until(`(() => { const e = document.querySelector(${JSON.stringify(css)}); return !!e && !e.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity); })()`, 5000);
  const spin = async (what) => {
    await h.wait(700);
    await h.tap(main, -1);
    await picked(what);
  };

  await h.open("/g/truth-or-dare/play", { players: 5 });
  h.check(await h.seen(`.td-glass:not([data-by="wait"])`, 20000), "the table is laid");
  await h.js("window.touchAlive = 1");
  await h.wait(2000);
  const by = await h.js(`document.querySelector(".td-glass").dataset.by`);
  // (a phone that can't keep up gets the same bottle photographed: a slow Mac's may)
  h.check(by === "gl" || (await h.until(`[...document.querySelectorAll(".td-drawn img")].every((i) => i.naturalWidth)`, 4000)), `the bottle lies on it, ${by === "gl" ? "live" : "photographed"}`);
  await fits("the table");
  await h.shot("1-table");
  h.say("at rest:", await h.fps(), "fps");

  // a finger throws it: takes hold of it at the upper left, and is across to the right in a tenth of a second
  const cut = h.film("film");
  await h.wait(1200);
  await h.drag(".td-table", [[58, 7], [115, 15], [172, 22], [230, 30]], 100, [-0.28, -0.3]);
  h.say("spinning:", await h.fps(1200), "fps, drawn", await h.js(`(() => { const c = document.querySelector(".td-glass canvas"); return c ? c.width + " dots wide" : "as a picture"; })()`));
  const loud = await h.loud(3500);
  h.check(loud > 0.002, `thrown by a finger, and it can be heard (${loud})`);
  await picked("thrown by a finger");
  await fits("the two cards");
  await h.shot("2-picks");
  await card("truth", "a truth");
  await h.shot("3-truth");
  await h.drag(".td-drag", [[50, 2], [140, 5], [250, 9]], 130);
  h.check(await h.until(`!document.querySelector(".td-cardbox")`, 3000), "thrown to the right: answered, and back at the table");

  await spin("the button");
  await card("dare", "a dare");
  await h.shot("4-dare");
  await h.drag(".td-drag", [[-50, 2], [-140, 5], [-250, 9]], 130);
  h.check(await h.seen(".stamp-foot button", 5000), "thrown to the left: the penalty");
  await h.wait(900);
  await h.shot("5-penalty");
  await h.tap(".stamp-foot button");
  await h.wait(900);
  await cut();

  // a whisper: its words are there while a finger is on it, and at no other time
  await spin("for a whisper");
  await h.tap(main, 0);
  h.check(await h.seen(".td-hold", 6000), "a whisper, covered");
  await h.wait(900);
  await fits("a whisper");
  const shown = `(() => { const e = document.querySelector(".td-hush-words .prompt-text"); return !!e && getComputedStyle(e).visibility !== "hidden" && e.getBoundingClientRect().width > 0 && !!e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }); })()`;
  await h.js(`(() => { window.touchSaw = 0; window.touchLook = setInterval(() => { if (${shown}) window.touchSaw++; }, 50); return 1; })()`);
  await h.wait(400);
  h.check((await h.js("window.touchSaw")) === 0, "nobody sees it before");
  await h.hold(".td-hold", 1300);
  await h.wait(500);
  const saw = await h.js("(clearInterval(window.touchLook), window.touchSaw)");
  h.check(saw > 8 && !(await h.js(shown)), `held, it can be read, and let go it's covered again (seen ${saw} times 50 ms)`);
  await h.shot("6-whisper");
  await h.tap(main, -1);
  h.check(await h.until(`document.querySelectorAll(".whisper-chip").length === 5`, 4000), "five names to tap");
  await h.wait(700);
  const who = await h.js(`document.querySelector(".td-who-name").innerText.trim()`);
  await h.tap(".whisper-chip", await h.js(`${names}.findIndex((n) => n !== ${JSON.stringify(who)})`));
  await h.wait(2900);
  await fits("the coin");
  await h.shot("7-coin");
  await h.tap(main, -1);
  h.check(await h.until(`!document.querySelector(".td-cardbox")`, 4000), "and on to the next round");

  // two people change seats: a finger rests on one, then takes them over to the other
  await h.wait(900);
  const was = await h.js(names);
  const [dx, dy] = await h.js(`(() => { const [a, b] = [...document.querySelectorAll(".td-seat-face")].slice(1, 3).map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); const f = document.querySelectorAll(".td-seat-face")[0].getBoundingClientRect(); return [a[0] - f.left - f.width / 2, a[1] - f.top - f.height / 2]; })()`);
  await h.drag(".td-seat-face", [[0, 0], [0, 0], [0, 0], [dx * 0.4, dy * 0.4], [dx * 0.8, dy * 0.8], [dx, dy]], 2400);
  await h.wait(900);
  const now = await h.js(names);
  h.check(now[0] === was[1] && now[1] === was[0], `two people changed seats by hand (${was.join(" ")}: ${now.join(" ")})`);
  await h.shot("8-seats");
  await h.tap(main, -1);
  await h.wait(700);

  // the hottest: a red room and embers, and a card kept as a picture
  await h.tap(".td-setup");
  h.check(await h.seen(".td-heat button", 4000), "这局怎么玩 opens");
  await h.wait(600);
  await settled("dialog[open]");
  await h.tap(".td-heat button", 2);
  await h.wait(300);
  await h.shot("9-setup");
  await h.tap(".game-setup-done button");
  await h.wait(1200);
  h.check((await h.js(`document.querySelector(".truth-room").dataset.heat`)) === "3", "特辣: the room turns red");
  h.say("the hottest room at rest:", await h.fps(), "fps");
  await spin("特辣");
  await card("dare", "特辣, a dare");
  await h.shot("10-hot");
  await h.tap(".td-keep");
  h.check(await h.seen(".td-shot img", 15000), "the card as a picture");
  await h.wait(1200);
  await settled("dialog[open]");
  await h.shot("11-picture");
  await h.tap("dialog[open] .ui-sheet-heading button");
  await h.wait(900);
  h.check((await h.js("window.touchAlive")) === 1, "the same page all along: it was never closed or loaded again");
  h.check((await h.errors()).length === 0, `no errors so far (${JSON.stringify(await h.errors())})`);

  // the page goes (another app, a phone out of memory) and comes back: the same card
  const text = await h.js(words);
  await h.js("(setTimeout(() => location.reload(), 50), 1)");
  await h.wait(2500);
  const again = `[...document.querySelectorAll("button")].find((b) => /继续这局|Pick it up/.test(b.textContent))`;
  h.check(await h.until(`!!${again}`, 15000), "back again: 这局还在");
  await h.wait(600);
  await h.js(`(${again}.setAttribute("data-again", ""), 1)`);
  await h.tap("[data-again]");
  h.check(await h.seen(".td-cardbox", 10000), "继续这局");
  await h.wait(900);
  h.check((await h.js(words)) === text, `and it's the same card (${text})`);
  await h.shot("12-again");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
