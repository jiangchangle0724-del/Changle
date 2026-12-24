/**
 * 额头便利贴's two newer ways to play, in Safari with real fingers (../ios_touch.mjs): 面对面, a phone flat between two
 * people (a word looked at under a sheet that is held, answers tapped on a half that is upside down) or one on each
 * forehead (here the one that scanned the code, lifted and taken down by a made-up hand), and 只比划, for sides (three
 * passes, and the button for whoever talks). What to look for: does a held finger select or zoom anything, is a tap on
 * the turned half heard where it lands, does it tick, does the page stay where it is, is a word covered in time.
 */
const REAL = process.platform === "darwin";
const EAR = `(() => {
  window.pi = { ticks: 0 };
  document.addEventListener("change", (e) => e.target.matches?.("input[type=checkbox]") && pi.ticks++, true);
  for (const w of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) if (w?.requestPermission) w.requestPermission = async () => "granted";
  return 1;
})()`;
const STILL = `(() => { const v = visualViewport; return Math.abs(scrollY) < 1 && Math.abs(v.offsetTop) < 1 && Math.abs(v.scale - 1) < 0.01 && !String(getSelection()); })()`;
const WORD = `(document.querySelector(".pi-peek-pad [role=status]")?.textContent.trim() ?? "")`;
/** A simulator is never held: this says of itself what a phone in a hand would (which way its screen looks, how far up), and when a word was covered. */
const HAND = `(() => {
  const at = (window.piAt = { yaw: 180, up: 45, covered: null });
  window.piHand = (yaw, up, ms) => {
    const was = { ...at }, t0 = performance.now();
    at.covered = null;
    const go = () => {
      const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t);
      at.yaw = was.yaw + (yaw - was.yaw) * e;
      at.up = was.up + (up - was.up) * e;
      if (t < 1) setTimeout(go, 10);
    };
    go();
    const look = () => {
      if (getComputedStyle(document.querySelector(".heads-pad")).visibility === "hidden") at.covered ??= { ms: Math.round(performance.now() - t0), yaw: Math.round(at.yaw), up: Math.round(at.up) };
      else if (performance.now() - t0 < 3000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    return 1;
  };
  setInterval(() => {
    const k = 0.5 * Math.sin(performance.now() / 40);
    dispatchEvent(Object.assign(new Event("deviceorientation"), { alpha: ((at.yaw + k + 540) % 360) - 180, beta: 90 - at.up - k, gamma: 0 }));
  }, 16);
  return 1;
})()`;
const DOWN = REAL ? [[0, 40], [0, 95]] : [[0, 80], [0, 170]];

export default async (h) => {
  const which = (re) => h.js(`[...document.querySelectorAll("button")].findIndex((b) => ${re}.test(b.textContent.trim()) && b.offsetWidth > 0 && !b.disabled)`);
  const press = async (re, off) => {
    for (const end = Date.now() + 12000; ; await h.wait(150)) {
      const i = await which(re);
      if (i >= 0) return h.tap("button", i, off);
      if (Date.now() > end) throw new Error(`no button says ${re}`);
    }
  };
  const ticks = () => h.js("pi.ticks");
  const middle = () => h.js(`(() => { const t = document.querySelector(".pi-shelf-track").getBoundingClientRect(); return document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2).closest(".pi-shelf-slot")?.getAttribute("aria-label") ?? ""; })()`);

  // ---- face to face
  await h.open("/g/post-it/play", { players: 2 });
  h.check(await h.seen(".pi-shelf-says", 20000), "the shelf");
  await h.js(EAR);
  await h.wait(1500);
  await h.shot("1-ways");
  // (a Safari that has only just been installed has something to say about its own menu, in a bubble over the lower half of
  // the page: a finger beside it sends it away, one on it does nothing. This tab is the one chosen already)
  await h.tap(".pi-shelf-tabs .ui-tab", 0);
  await h.wait(700);
  let t = await ticks();
  await h.tap(".pi-ways .ui-tab", 2);
  await h.wait(1600);
  h.check(/人物/.test(await middle()) && (await ticks()) === t + 1, `the third way: the shelf has gone to the people, and it ticked once (${await middle()}, ${(await ticks()) - t})`);
  await press("/^开始$/");
  const words = [];
  const look = async (name) => {
    h.check(await h.seen(".pi-peek-pad", 8000), "a word under a sheet");
    await h.wait(900);
    const off = await h.js(`document.querySelector(".game-actions .btn-primary").disabled`);
    const [seen] = await Promise.all([h.until(`${WORD} !== "" && ((window.piWord = ${WORD}), true)`, 20000), h.hold(".pi-peek-pad", 1600)]);
    words.push(await h.js("window.piWord ?? ''"));
    h.check(off && seen && words.at(-1) !== "", `held, it shows (${words.at(-1)}); before that there was no going on`);
    h.check(await h.until(`${WORD} === ""`, 4000), "let go, it is covered");
    h.check(await h.js(STILL), "nothing is selected, nothing zoomed, and the page stands where it stood");
    if (name) await h.shot(name);
    await press("/^看好了/");
  };
  await look("2-looked");
  await look();
  h.check(words[0] !== words[1], "a word each");
  h.check(await h.seen(".pi-board", 6000), "the table");
  await h.wait(1300);
  await h.shot("3-table");
  h.say("the paper:", await h.js(`document.querySelector(".pi-board").className`), "turned:", await h.js(`getComputedStyle(document.querySelector(".pi-half.is-far")).rotate`), await h.fps(), "fps");
  h.check(await h.js(`getComputedStyle(document.querySelector(".pi-half.is-far")).rotate === "180deg"`), "the far half is turned round");
  const asks = () => h.js(`document.querySelector(".pi-half.is-near").classList.contains("is-asking")`);
  t = await ticks();
  await h.tap(".pi-half.is-far .pi-say.is-yes", 0, [0.3, 0.3]);
  h.check(await h.until(`document.querySelectorAll(".pi-half.is-near .pi-trail .is-yes").length === 1`, 8000), "yes, tapped upside down, near the edge of its note: it has gone across");
  h.check((await ticks()) === t + 1 && !(await asks()), `with one tick (${(await ticks()) - t}), and the other one asks now`);
  await h.wait(700);
  const card = await h.js(`document.querySelector(".pi-half.is-far .pi-offer-card").textContent`);
  await h.tap(".pi-half.is-far .pi-offer-card");
  h.check(await h.until(`document.querySelector(".pi-half.is-near .pi-asked-card")?.textContent === ${JSON.stringify(card)}`, 8000), `their card came over: ${card}`);
  await h.wait(700);
  await h.shot("4-a-card");
  await h.tap(".pi-half.is-near .pi-say.is-no");
  h.check(await h.until(`document.querySelectorAll(".pi-half.is-far .pi-trail .is-no").length === 1`, 8000), "no, and what about is kept with it");
  await h.wait(600);
  await h.tap(".pi-band-more");
  await h.wait(1200);
  await h.shot("5-the-round-button");
  await press("/^给个提示/");
  h.check(await h.seen(".pi-covered", 6000), "a hint");
  await h.wait(900);
  await h.tap(".pi-half.is-far .pi-got");
  h.check(await h.seen(".pi-reveal", 6000), "said it!");
  await h.wait(900);
  await h.shot("6-said-it");
  // (a finger anywhere on the screen pulls it; what it feels lies over everything but this line)
  await h.drag(".pi-reveal-pull", [[0, -60], [0, -170]], 500);
  h.check(await h.seen(".pi-reveal.is-open", 8000), "the note is pulled off by a finger");
  await h.wait(1300);
  await h.shot("7-off");
  await press("/^好$/");
  h.check(await h.seen(".pi-outcome", 6000), "both words are out");
  h.check(await h.js(`${JSON.stringify(words)}.every((w) => document.querySelector(".pi-outcome").textContent.replace(/\\s/g, "").includes(w.replace(/\\s/g, "")))`), "the same two");
  await h.wait(900);
  await h.shot("8-both");
  h.check(await h.js(STILL), "and the page stands where it stood");

  // ---- a phone each: this is the one that scanned the code
  await h.open("/g/post-it/play#vs=people.0123456789", { players: 0 });
  h.check(await h.seen(".pi-hand-says", 20000), "opened by the code on the other phone: it says what is coming");
  await h.js(EAR);
  await h.js(HAND);
  await h.wait(900);
  await h.shot("9-scanned");
  await press("/^准备好了$/");
  h.check(await h.seen(".pi-worn.is-raise", 9000), "the pad, for a forehead");
  await h.wait(1600);
  h.check(await h.js(`!!document.querySelector(".pi-worn.is-raise")`), "still in their hand: it waits");
  await h.js("piHand(0, 2, 500)");
  h.check(await h.seen(".pi-worn.is-on", 12000), "on the forehead: 3, 2, 1, and the word");
  await h.wait(900);
  await h.shot("10-worn");
  await h.js("piHand(180, 45, 550)");
  h.check(await h.until("piAt.covered", 3000), "taken down, it is covered");
  const c = await h.js("piAt.covered");
  h.check(c && c.yaw < 125, `before they can read it (${JSON.stringify(c)})`);
  await h.wait(700);
  await h.shot("11-covered");
  await h.js("piHand(0, 2, 500)");
  h.check(await h.seen(".pi-worn.is-on", 5000), "back up, it goes on");
  await h.wait(600);
  await h.js("piHand(180, 45, 550)");
  await h.seen(".pi-cover", 3000);
  await h.wait(500);
  t = await ticks();
  await h.tap(".pi-cover .pi-say", 0);
  h.check((await h.seen(".pi-reveal", 6000)) && (await ticks()) === t + 1, "me! With one tick");
  await h.wait(900);
  await h.drag(".pi-reveal-pull", [[0, -60], [0, -170]], 500);
  h.check(await h.seen(".pi-reveal.is-open", 8000), "the note comes off");
  await h.wait(900);
  await press("/^好$/");
  h.check(await h.seen(".pi-outcome", 6000), "a point for this side");
  h.check((await h.errors()).length === 0, `no errors so far (${JSON.stringify(await h.errors())})`);

  // ---- sides, acting only
  await h.open("/g/post-it/play", { players: 4 });
  h.check(await h.seen(".pi-shelf-says", 20000), "the shelf again, with four people");
  await h.js(EAR);
  await h.wait(1300);
  await h.tap(".pi-ways .ui-tab", 1);
  await h.wait(1500);
  await press("/^开始$/");
  h.check(await h.seen(".pi-camps", 6000), "two sides");
  await h.wait(800);
  await h.tap(".pi-camp-one", 0);
  await h.wait(500);
  h.check(await h.js(`document.querySelectorAll(".pi-camp")[1].querySelectorAll(".pi-camp-one").length === 3`), "a name tapped goes over to the other side");
  await h.shot("12-sides");
  await press("/^就这么分$/");
  await h.seen(".pi-hand", 6000);
  await h.wait(800);
  await h.shot("13-up");
  await press("/^准备好了$/");
  h.check(await h.seen(".heads-start", 9000), "the pad goes up");
  await h.wait(700);
  await h.tap(".heads-start");
  h.check(await h.seen(".heads-stage.is-play", 9000), "3, 2, 1");
  await h.wait(900);
  await h.shot("14-acting");
  const left = () => h.js(`document.querySelectorAll(".heads-passes svg:not(.is-used)").length`);
  const word = () => h.js(`document.querySelector(".heads-pad").getAttribute("aria-label")`);
  for (let k = 0; k < 3; k++) {
    await h.drag(".heads-pass", DOWN.map(([x, y]) => [x, -y]), 80);
    await h.wait(900);
  }
  h.check((await left()) === 0, `three passes gone (${await left()} left)`);
  let was = await word();
  await h.drag(".heads-pass", DOWN.map(([x, y]) => [x, -y]), 80);
  await h.wait(900);
  h.check((await word()) === was, "the fourth isn't one: the word stays on");
  await h.tap(".heads-foul");
  await h.wait(1500);
  h.check((await word()) !== was && (await h.js(`document.querySelector(".heads-score > span:last-child").textContent`)) === "0", "somebody talked: stamped, off, and worth nothing");
  was = await word();
  await h.tap(".heads-ok");
  await h.wait(900);
  h.check((await word()) !== was && (await h.js(`document.querySelector(".heads-score > span:last-child").textContent`)) === "1", "the next one counts");
  await h.tap(".heads-icon");
  await h.seen(".heads-paused", 3000);
  await h.wait(400);
  await press("/^这轮到这儿$/");
  h.check(await h.seen(".pi-haul", 6000), "the wall");
  await h.wait(2600);
  await h.shot("15-the-wall");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
