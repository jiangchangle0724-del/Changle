/**
 * 额头便利贴 in Safari with real fingers (../ios_touch.mjs): the shelf pushed and flicked, a pad of their own written
 * on the phone's own keyboard, sheets tapped, pulled off and flicked, the wall, the piles, the poster and one more
 * round. What to look for: is a finger heard once and not twice, does the page stay put under it, does the whole of a
 * button tick, can what is being written be seen over the keyboard.
 *
 * Nobody here can raise the phone or nod: it says it may feel itself move, feels nothing, and the taps count.
 */
/** (the browser that stands in for a Mac has a mouse, which pushes no shelf, and no graphics chip, so its paper is drawn flat and it flicks further) */
const REAL = process.platform === "darwin";
const DOWN = REAL ? [[0, 40], [0, 95]] : [[0, 80], [0, 170]];
const EAR = `(() => {
  window.pi = { ticks: 0, loud: 0, alive: 1 };
  // (a finger's flip of a switch: that is when the phone ticks)
  document.addEventListener("change", (e) => e.target.matches?.("input[type=checkbox]") && pi.ticks++, true);
  const listen = () => ((pi.loud = Math.max(pi.loud, window.touchHeard?.now() ?? 0)), requestAnimationFrame(listen));
  listen();
  for (const w of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) if (w?.requestPermission) w.requestPermission = async () => "granted";
  return 1;
})()`;
/** the pad in the middle of the shelf, how far off the middle it is, and whether it's the one that is chosen */
const MIDDLE = `(() => {
  const t = document.querySelector(".pi-shelf-track").getBoundingClientRect(), m = t.left + t.width / 2;
  const far = (s) => { const r = s.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - m); };
  const s = [...document.querySelectorAll(".pi-shelf-slot")].sort((a, b) => far(a) - far(b))[0];
  return { name: s.getAttribute("aria-label"), off: Math.round(far(s)), chosen: s.getAttribute("aria-checked") === "true", figure: s.querySelector(".pi-shelf-figure").naturalWidth > 0 };
})()`;
/** the page itself hasn't been pulled, scrolled or zoomed, and nothing on it is selected */
const STILL = `(() => { const v = visualViewport; return Math.abs(scrollY) < 1 && Math.abs(v.offsetTop) < 1 && Math.abs(v.scale - 1) < 0.01 && !String(getSelection()); })()`;
/** writes down where everything is, whenever something of it changes: ms, page height, seen height, seen from, scrolled, tabs, whole height */
const WATCH = `(() => {
  const w = (window.piWatch = { t0: performance.now(), rows: [], on: true });
  const look = () => {
    if (!w.on) return;
    const v = visualViewport, r = document.querySelector(".pi-shelf-tabs")?.getBoundingClientRect(), f = (x) => Math.round(x * 10) / 10;
    const row = [innerHeight, f(v.height), f(v.offsetTop), f(scrollY), r ? f(r.top + r.height / 2) : null, document.scrollingElement.scrollHeight];
    if (JSON.stringify(row) !== JSON.stringify(w.rows.at(-1)?.slice(1))) w.rows.push([Math.round(performance.now() - w.t0), ...row]);
    requestAnimationFrame(look);
  };
  look();
  return 1;
})()`;
const SAW = `((piWatch.on = false), piWatch.rows.length > 26 ? [...piWatch.rows.slice(0, 13), ["…"], ...piWatch.rows.slice(-12)] : piWatch.rows)`;
/** how tall this phone says a screen is: with its bars, without them, now; and what the bars leave free */
const TALL = `(() => { const e = document.createElement("div"); e.style.cssText = "position:absolute;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)"; document.body.append(e); const h = (x) => ((e.style.height = x), parseFloat(getComputedStyle(e).height)); const out = { svh: h("100svh"), dvh: h("100dvh"), lvh: h("100lvh"), inner: innerHeight, html: document.documentElement.clientHeight, body: document.body.offsetHeight, all: document.scrollingElement.scrollHeight, top: getComputedStyle(e).paddingTop, bottom: getComputedStyle(e).paddingBottom }; e.remove(); return out; })()`;
const SCORE = `Number(document.querySelector(".heads-score > span:last-child")?.textContent ?? -1)`;
const LEFT = `Number(document.querySelector(".heads-time")?.textContent ?? -1)`;

/** (a film is only one once it has been stopped: whatever went wrong before that) */
export default async (h) => {
  const films = [];
  const film = (name) => {
    const stop = h.film(name);
    let over;
    films.push(() => (over ??= stop()));
    return films.at(-1);
  };
  try {
    await evening({ ...h, film });
  } finally {
    for (const stop of films) await stop();
  }
};

const evening = async (h) => {
  // (the finger takes a picture in a few seconds; Safari's own driver needs minutes for one on GitHub's Macs)
  const look = (name) => (REAL && process.env.HAND === "driver" ? null : h.shot(name));
  const which = (re) => h.js(`[...document.querySelectorAll("button")].findIndex((b) => ${re}.test(b.textContent.trim()) && b.offsetWidth > 0 && !b.disabled)`);
  const press = async (re, off) => {
    for (const end = Date.now() + 8000; ; await h.wait(150)) {
      const i = await which(re);
      if (i >= 0) return h.tap("button", i, off);
      if (Date.now() > end) throw new Error(`no button says ${re}`);
    }
  };
  /** the shelf once it stands still */
  const settled = async () => {
    let was = null;
    for (let k = 0; k < 40; k++, await h.wait(120)) {
      const now = await h.js(MIDDLE);
      if (was && now.off < 3 && was.off < 3 && now.name === was.name) return now;
      was = now;
    }
    return was;
  };
  const right = (m) => m.off < 3 && m.chosen && m.figure;
  const ticks = () => h.js("pi.ticks");
  const score = () => h.js(SCORE);

  await h.open(`/g/post-it/play${REAL ? "" : "?paper=flat"}`, { players: 3 });
  h.check(await h.seen(".pi-shelf-says", 20000), "the shelf");
  await h.js(EAR);
  await h.wait(1800);
  h.say("the shelf at rest:", await h.fps(), "fps");
  h.say("heights:", JSON.stringify(await h.js(TALL)));
  await look("1-shelf");

  // the shelf under a finger
  const cut = h.film("film");
  await h.wait(900);
  await h.js(WATCH);
  if (REAL) {
    const a = await settled();
    await h.drag(".pi-shelf-track", [[-40, 0], [-80, 1], [-120, 2], [-150, 2]], 420);
    const b = await settled();
    h.check(right(b) && b.name !== a.name, `pushed along: ${a.name} to ${b.name}, and that is the one chosen (${JSON.stringify(b)})`);
    await look("2-pushed");
    await h.drag(".pi-shelf-track", [[-70, 0], [-160, 0]], 90);
    const c = await settled();
    h.check(right(c) && c.name !== b.name, `flicked: on to ${c.name} (${JSON.stringify(c)})`);
  }
  await h.drag(".pi-shelf-track", [[1, -40], [3, -120]], 260);
  await h.wait(3500);
  const d = await settled();
  h.check(right(d) && (await h.js(STILL)), `pushed up: nothing has moved (${JSON.stringify(d)})`);
  // (the first swipe is no tap to an iPhone, so there is no sound yet: a line that said so pushed the whole shelf down, 2026-12-24)
  const saw = await h.js(SAW);
  const [ys, tall] = [saw.map((r) => r[5]).filter((y) => y !== undefined), saw.map((r) => r[6] - r[1]).filter((x) => x >= 0)];
  h.check(Math.max(...ys) - Math.min(...ys) < 1 && Math.max(...tall) < 1, `and all the while the shelf stood where it stands (${Math.min(...ys)} to ${Math.max(...ys)}, ${Math.max(...tall)} taller than the glass)`);
  h.say("where everything was, from the first push on:", JSON.stringify(saw));
  h.say("heights:", JSON.stringify(await h.js(TALL)));
  let t = await ticks();
  let own;
  for (let k = 0; k < 3 && !/自己写/.test(own?.name); k++) {
    await h.tap(".pi-shelf-tabs .ui-tab", -1, [0.36, 0]);
    own = await settled();
    h.check(right(own) && /自己写/.test(own.name), `the last tab, tapped beside its words: ${own.name} (${JSON.stringify(own)}, the finger was at ${JSON.stringify(await h.js("window.touchAt ?? null"))})`);
  }
  h.check((await ticks()) === t + 1, `and it ticks once (${(await ticks()) - t})`);

  // a pad of their own, on the phone's keyboard
  await press("/^写一本$/", [0.4, 0.2]);
  h.check(await h.seen(".pi-own-form input", 5000), "a pad of their own opens");
  await h.wait(1000);
  await h.tap(".pi-own-form input");
  // (on a slow Mac the keyboard is seconds behind the finger)
  if (REAL) h.check(await h.until("visualViewport.height < innerHeight - 120", 15000), `the keyboard is up, and leaves ${await h.js("Math.round(visualViewport.height)")} of ${await h.js("innerHeight")}`);
  await h.wait(1500);
  const words = ["老王的假发", "楼下奶茶店", "永远修不好的打印机", "小美的前男友", "阿强的拖鞋", "去年圣诞节那次唱歌"];
  for (const [n, w] of words.entries()) {
    await h.type(".pi-own-form input", w);
    if (n === 1) {
      const at = await h.js(`(() => { const f = document.querySelector(".pi-own-form").getBoundingClientRect(), v = visualViewport; return { top: Math.round(f.top - v.offsetTop), bottom: Math.round(f.bottom - v.offsetTop), seen: Math.round(v.height), page: innerHeight, zoom: v.scale }; })()`);
      h.check(at.bottom <= at.seen + 1 && at.top >= 0 && at.zoom === 1, `what is being written stands over the keyboard (${JSON.stringify(at)})`);
      await h.shot("writing");
    }
    await h.tap(".pi-own-add");
    await h.wait(500);
  }
  const wrote = await h.js(`document.querySelectorAll(".pi-own-wall > li:not(.pi-own-none):not(.pi-own-ghost)").length`);
  h.check(wrote === words.length, `every word is on the wall once (${wrote} of ${words.length})`);
  h.check(await h.js(`document.activeElement?.matches(".pi-own-form input") ?? false`), "and the keyboard stays up for the next one");
  await look("3-written");
  await press("/^好了/", [0.4, 0]);
  await h.wait(1200);
  const mine = await settled();
  h.check(right(mine) && /6 个词/.test(mine.name), `back on the shelf, their pad in the middle (${JSON.stringify(mine)})`);
  h.check(await h.js(STILL), "and the page as it was before the keyboard");
  await look("4-their-pad");

  // two minutes each: no clock runs out on a slow Mac
  await h.tap(".pi-ways-more");
  // (a finger lands where a thing is, not where it's sliding to)
  await h.wait(1100);
  await press("/^120 秒$/");
  await h.wait(400);
  await press("/^好了$/");
  await h.wait(900);
  await h.tap(".pi-shelf-tabs .ui-tab", 1);
  h.check(right(await settled()), "another kind of deck");
  await press("/^开始$/", [-0.42, 0.25]);
  h.check(await h.seen(".pi-hand", 5000), "who is up");
  await h.wait(900);
  await look("5-who-is-up");

  const go = async () => {
    await press("/^准备好了$/", [0.42, -0.2]);
    h.check(await h.seen(".heads-start", 9000), "the pad goes up");
    await h.wait(700);
    await h.tap(".heads-start");
    h.check(await h.seen(".heads-stage.is-play", 9000), "3, 2, 1");
    await h.wait(900);
  };
  await go();
  await look("6-a-word");
  h.say("a word on the pad:", await h.fps(), "fps");
  h.check((await h.js(LEFT)) > 90, `two minutes, as chosen (${await h.js(LEFT)} s to go)`);

  // one finger, one answer: how many more it has now, and what the finger felt
  const had = await score();
  const more = async (what, by, wants, rest = 1000) => {
    const [from, before] = [await score(), await ticks()];
    await by();
    await h.wait(rest);
    const [now, felt] = [(await score()) - from, (await ticks()) - before];
    h.check(now === wants, `${what}: ${wants} more (${now}); ticks: ${felt}`);
    return felt;
  };
  await h.js("pi.loud = 0");
  const felt = await more("tapped below", () => h.tap(".heads-ok"), 1);
  h.check(felt === 1, `a tap ticks once (${felt})`);
  h.check((await h.js("pi.loud")) > 0.002, `and it can be heard (${await h.js("pi.loud")})`);
  await more("pulled off slowly", () => h.drag(".heads-ok", [[0, 50], [2, 110], [4, 170], [5, 230], [5, 270]], 800), 1);
  await more("flicked down", () => h.drag(".heads-ok", DOWN, 80), 1);
  await more("pulled a little and let go", () => h.drag(".heads-ok", [[0, 20], [0, 55]], 900), 0);
  await more("pulled sideways", () => h.drag(".heads-ok", [[-60, 0], [-130, 2]], 300), 0);
  await more("flicked up, a pass", () => h.drag(".heads-pass", DOWN.map(([x, y]) => [x, -y]), 80), 0);
  await more("tapped above, a pass", () => h.tap(".heads-pass"), 0);
  const got = await score();
  h.check(got === had + 3, `${got} right by now, with ${await h.js(LEFT)} s to go`);
  await look("7-later");

  // a pause
  await h.tap(".heads-icon");
  h.check(await h.seen(".heads-paused", 3000), "a pause");
  const stood = await h.js(LEFT);
  await h.wait(2200);
  h.check((await h.js(LEFT)) === stood, `the clock waits (${stood})`);
  await look("8-pause");
  t = await ticks();
  await press("/^继续$/", [-0.42, 0.3]);
  await h.wait(1500);
  h.check(!(await h.js(`!!document.querySelector(".heads-paused")`)) && (await h.js(LEFT)) < stood, "tapped at the edge of its button: on it goes");
  h.check((await ticks()) === t + 1, `with one tick (${(await ticks()) - t})`);
  h.check((await score()) === got, "and no word was answered by it");
  await h.tap(".heads-icon");
  await h.seen(".heads-paused", 3000);
  await h.wait(400);
  await press("/^这轮到这儿$/", [0.4, -0.3]);

  // the wall
  h.check(await h.seen(".pi-haul", 6000), "the wall");
  await h.wait(2600);
  const NOTES = `[...document.querySelectorAll(".pi-haul-note")].map((n) => n.getAttribute("aria-pressed") === "true")`;
  const notes = await h.js(NOTES);
  // (the two passes, and the one it ended on)
  h.check(notes.filter(Boolean).length === got && notes.length === got + 3, `a note for each word (${notes.length}, ${notes.filter(Boolean).length} right)`);
  await look("9-the-wall");
  await h.tap(".pi-haul-note", 0);
  await h.wait(500);
  const after = await h.js(NOTES);
  h.check(after[0] === !notes[0] && after.slice(1).every((x, i) => x === notes[i + 1]), "a tap changes one note over, once");
  await h.tap(".pi-haul-note", 0);
  await h.wait(400);
  await cut();

  // the other two (a hundred and twenty seconds each: on a slow Mac the first of them doesn't get everything done)
  const turns = [
    async () => {
      await more("held down, then let go", () => h.hold(".heads-ok", 900), 1);
      h.check(await h.js(STILL), "nothing is selected, and the page hasn't moved");
      await more("two taps close together", async () => (await h.tap(".heads-ok"), await h.tap(".heads-ok")), 2);
      h.check(await h.js(STILL), "and it isn't zoomed");
    },
    () => more("flicked down", () => h.drag(".heads-ok", DOWN, 80), 1),
  ];
  for (const turn of turns) {
    await press("/^下一位/", [0.42, 0]);
    await h.seen(".pi-hand", 5000);
    await h.wait(600);
    await go();
    await turn();
    await h.tap(".heads-icon");
    await h.seen(".heads-paused", 3000);
    await h.wait(300);
    await press("/^这轮到这儿$/");
    await h.seen(".pi-haul", 6000);
    await h.wait(1500);
  }

  // the piles, the last place, the poster
  const end = h.film("film-end");
  await h.wait(700);
  await press("/^看谁猜得最多$/");
  h.check(await h.seen(".pi-share.is-in", 15000), "the piles have grown");
  if (await h.seen(".stamp-foot button", 6000)) {
    await h.wait(700);
    await look("10-last-place");
    await h.tap(".stamp-foot button");
    await h.wait(900);
  }
  await look("11-the-piles");
  t = await ticks();
  await press("/^发战报$/", [0.4, 0.2]);
  h.check(await h.until(`(() => { const p = document.querySelector("dialog[open] img, .pi-poster img"); return !!p && p.naturalWidth > 0; })()`, 15000), "the poster is drawn");
  h.check((await ticks()) === t + 1, `with one tick (${(await ticks()) - t})`);
  await h.wait(900);
  await look("12-poster");
  await h.tap("dialog[open] .ui-sheet-heading button");
  await h.wait(900);
  await end();
  await press("/^再来一轮$/", [-0.4, 0]);
  h.check(await h.seen(".pi-hand", 5000), "one more round");
  h.check((await h.js("window.pi?.alive")) === 1, "the same page all along: it was never closed or loaded again");
  h.check(await h.js(STILL), "and it stands where it stood");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
