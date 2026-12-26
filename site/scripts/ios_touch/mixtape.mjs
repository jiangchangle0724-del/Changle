/**
 * 猜歌名's 一人一首 in Safari with a real finger (../ios_touch.mjs): four round one phone, each finds a song their own way
 * (first letters, a title, from the list, from Apple's search), with the iPhone's keyboard up; then it's played, and
 * guessed whose. What to look for: can the songs be seen over the keyboard, does Apple's search answer an iPhone, does
 * every press that should be felt tick.
 */
const step = (x) => `.tb[data-step="${x}"]`;
const line = `document.querySelector(".tb-line")?.innerText ?? ""`;
const now = `(() => { const k = JSON.parse(localStorage.getItem("changle.game.tune")).data; const t = k.tracks[k.table.round]; const ids = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).players.map((p) => p.id); return { right: t.four.map((c) => c.id).indexOf(t.id), from: t.from.map((p) => ids.indexOf(p)), t: t.t }; })()`;

/** how the page moves while the keyboard is up: ms, scrolled, the seen part's offset and height, the window's height, the whole page's, where the field is */
const WATCH = `(() => {
  const w = (window.pkWatch = { t0: performance.now(), rows: [], on: true });
  const look = () => {
    if (!w.on) return;
    const v = visualViewport, f = document.querySelector(".pk-field")?.getBoundingClientRect();
    const row = [scrollY, v.offsetTop, v.height, innerHeight, document.scrollingElement.scrollHeight, f?.top ?? -1].map(Math.round);
    if (row.join() !== w.rows.at(-1)?.slice(1).join()) w.rows.push([Math.round(performance.now() - w.t0), ...row]);
    requestAnimationFrame(look);
  };
  look();
  return 1;
})()`;
const SAW = `((pkWatch.on = false), pkWatch.rows.length > 30 ? [...pkWatch.rows.slice(0, 16), ["…"], ...pkWatch.rows.slice(-13)] : pkWatch.rows).map((r) => r.join(" ")).join(" / ")`;
/** how often the phone has ticked in the hand (lib/tick.tsx: a finger flips a switch) */
const TICKS = `(document.addEventListener("change", (e) => e.target.matches?.("input[switch]") && window.ticks++, true), (window.ticks = 0), 1)`;
/** a song fetched and opened by hand, when the game's own doesn't come: is it the line, or the phone? */
const BY_HAND = `((window.pkSong = {}), (async () => {
  const p = window.pkSong, t0 = performance.now(), ms = () => Math.round(performance.now() - t0);
  const r = await fetch(JSON.parse(localStorage.getItem("changle.game.tune")).data.tracks[0].url);
  p.answer = [r.status, ms()];
  const b = await r.arrayBuffer();
  p.bytes = [b.byteLength, ms()];
  const a = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(b);
  p.opened = [Math.round(a.duration), ms()];
})().catch((e) => (window.pkSong.error = String(e))), 1)`;

/** a tone for every song: to open one of Apple's takes a slow Mac minutes. (That Safari can, the walk `tune` hears) */
const TONE = `((window.BaseAudioContext ?? AudioContext).prototype.decodeAudioData = function (data, ok) {
  const b = this.createBuffer(1, 30 * 22050, 22050), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.sin(i * 0.08) * 0.3 * (1 - ((i / 11025) % 1) * 0.8);
  ok?.(b);
  return Promise.resolve(b);
}, 1)`;

/** somebody drinks, and it's said over everything: on with it */
const drunk = async (h, ms) => {
  if (!(await h.seen(".stamp-foot button", ms))) return;
  await h.wait(900);
  await h.tap(".stamp-foot button");
  await h.wait(900);
};

export default async (h) => {
  /** something pressed that the hand should feel, once. (The browser that stands in for an iPhone has nothing to tick with) */
  const feel = async (what, press) => {
    const was = await h.js("window.ticks");
    await press();
    if (process.platform !== "darwin") return;
    const once = await h.until(`window.ticks > ${was}`, 1500);
    h.check(once && (await h.js("window.ticks")) === was + 1, `the hand feels it: ${what} (${await h.js("(window.touchStory?.() ?? []).at(-1) ?? ''")})`);
  };
  await h.open("/g/name-that-tune/play", { players: 4, store: { "changle.tune.how": { level: "easy", total: 5 } } });
  h.check(await h.seen(".shf-crowd .guest", 15000), "the shelf");
  await h.calm(8000);
  await h.wait(800);
  // the very first touch of a page, when it's a swipe along the shelf: the records go by, and nothing drops in over them
  const top = "Math.round(document.querySelector('.crate-row').getBoundingClientRect().top)";
  const [before, first] = [await h.js(top), await h.js("document.querySelector('.sl.is-now')?.innerText")];
  await h.drag(".crate-row", [[-60, 0], [-120, 0], [-180, 0]], 260, [0.2, 0]);
  const turned = await h.until(`document.querySelector('.sl.is-now')?.innerText !== ${JSON.stringify(first)}`, 3000);
  // (the browser that stands in for an iPhone has a mouse, and a mouse doesn't pull a shelf along)
  if (process.platform === "darwin" || turned) h.check(turned, "a swipe turns the shelf");
  await h.wait(1600);
  const [after, nudge] = [await h.js(top), await h.js("!!document.querySelector('.sound-nudge')")];
  h.check(after === before && !nudge, `and nothing drops in over it (${before}, ${after}${nudge ? ": no sound yet, it says" : ""})`);
  await h.open("/g/name-that-tune/play", { players: 4, store: { "changle.tune.how": { level: "easy", total: 5 } } });
  await h.seen(".shf-crowd .guest", 15000);
  await h.calm(8000);
  await h.wait(800);
  await h.js(TONE);
  // the sleeve that looks out at the left edge, where the post tells people to press: in three places, and back by the one on the right
  const isIt = "document.querySelector('.sl.is-now')?.innerText.includes('一人一首')";
  let there = false;
  for (const [n, over] of [0, 0.2, 0.36].entries()) {
    const [l, r] = await h.js(`(() => { const r = document.querySelector(".crate-pick").getBoundingClientRect(); return [r.left, r.right]; })()`);
    await h.tap(".crate-pick", 0, [over, 0]);
    there = h.check(await h.until(isIt, 3000), `the sleeve at the left edge comes over, pressed ${Math.round(l + (r - l) * (0.5 + over))} from the side (it looks out as far as ${Math.round(r)})`);
    await h.wait(900);
    await h.calm(2000);
    if (!there || n === 2) continue;
    await h.tap(".crate-pick", 1);
    h.check(await h.until(`!(${isIt})`, 3000), "and goes back by the one on the right");
    await h.wait(900);
    await h.calm(2000);
  }
  if (!there) {
    // (then by the sheet of all of them, or there's nothing more to learn here)
    await h.tap(".crate-all");
    await h.seen("dialog[open] .crate-grid button", 5000);
    await h.wait(700);
    await h.tap(".crate-grid button", 0);
    h.check(await h.until(isIt, 6000), "...or in the sheet of all the records");
  }
  await h.wait(900);
  await h.shot("1-shelf");
  await h.tap(".tb-acts .btn-primary");
  h.check(await h.seen(".ga-hand", 5000), "the phone goes round");
  await h.wait(900);
  await h.shot("2-pass");
  const songs = [];
  for (const [i, words] of ["qt", "泡沫", "", "mojito"].entries()) {
    await h.tap(".tb-acts .btn-primary");
    h.check(await h.until("document.querySelectorAll('.pk-row').length >= 6", 15000), `person ${i + 1}: a few songs to start from`);
    if (words) {
      await h.js(WATCH);
      await h.tap(".pk-field input");
      h.check(await h.until("document.activeElement?.matches('.pk-field input')", 3000), `person ${i + 1}: in the field`);
      await h.wait(1600);
      if (i === 0) await h.shot("3-keyboard");
      await h.type(".pk-field input", words);
      const found = `!document.querySelector(".pk-again") && document.querySelectorAll(".pk-found .pk-row").length > 0`;
      // (Apple answers one address some twenty times a minute, and a data centre's has many people behind it: ask again)
      for (let k = 0; k < 4 && !(await h.until(found, 6000)); k++) if (await h.seen(".pk-apple", 200)) await h.wait(5000), await h.tap(".pk-apple");
      h.check(await h.until(found, 6000), `person ${i + 1}: ${words} finds something`);
      await h.wait(900);
      const seen = await h.js(`(() => { const v = visualViewport, r = [...document.querySelectorAll(".pk-found .pk-row")].map((e) => e.getBoundingClientRect()).filter((r) => r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height), f = document.querySelector(".pk-field").getBoundingClientRect(); return { rows: r.length, field: Math.round(f.top - v.offsetTop), high: Math.round(v.height) }; })()`);
      h.check(seen.rows >= 1 && seen.field >= 0, `person ${i + 1}: over the keyboard: the field, and ${seen.rows} songs whole (${JSON.stringify(seen)})`);
      if (i === 0) await h.shot("4-typed");
      if (i === 3) await h.shot("6-from-apple");
      h.say(`person ${i + 1}: the page moved (ms, scrolled, offset, seen, window, whole, field): ${await h.js(SAW)}`);
    }
    // (one more try, as anybody would: there's more to see after it)
    for (let k = 0; k < 2; k++) {
      await h.tap(".pk-found .pk-row", 0);
      if (h.check(await h.seen(".pk.is-chosen", 4000), `person ${i + 1}: that one`)) break;
    }
    songs.push(await h.js(`document.querySelector(".pk-one > strong").innerText`));
    await h.wait(1500);
    if (i === 0) await h.shot("5-chosen");
    await h.tap(".tb-acts .btn-primary", -1);
    h.check(await h.seen(".ga", 4000), `person ${i + 1}: ${songs.at(-1)} is in`);
    await h.wait(700);
  }
  h.check(await h.until("document.querySelector('.ga-ask')?.innerText.includes('收齐了')", 4000), `all in: ${songs.join(", ")}`);
  await h.wait(900);
  await h.shot("7-all-in");
  // (ten seconds for a title: from here on they last as long as the finger needs)
  await h.slow();
  await h.js(TICKS);
  await h.tap(".tb-acts .btn-primary");
  for (let n = 1; n <= 4; n++) {
    if (!h.check(await h.seen(step("play"), 25000), `song ${n}: it's on`)) {
      await h.js(BY_HAND);
      await h.wait(20000);
      h.say("a song by hand:", JSON.stringify(await h.js("({ ...window.pkSong, sound: window.touchHeard?.states() })")));
      if (!(await h.seen(step("play"), 25000))) break;
    }
    const l = await h.loud(1500);
    h.check(l > 0.002, `song ${n}: and it can be heard (${l})`);
    const { right, from, t } = await h.js(now);
    const who = [0, 1, 2, 3].find((i) => !from.includes(i));
    await feel("the pad", async () => {
      await h.tap(".bz-pad", who);
      h.check(await h.seen(step("answer"), 2500), `song ${n}: a finger on a pad has it`);
    });
    // (the titles take nothing in the first half second, by the game's clock: the hand that slapped may still be there)
    await h.wait(1300);
    let picked = false;
    await feel("the title", async () => (picked = await h.tap(".fo-one", right).then(() => true, () => false)));
    if (picked && (await h.until(`(${line}).includes("谁放的")`, 6000))) {
      h.check(true, `song ${n}: ${t}. Whose is it?`);
      await h.wait(900);
      if (n === 1) await h.shot("8-whose");
      await feel("the one it's thought to be", () => h.tap(".bz-pad", n % 2 ? from[0] : [0, 1, 2, 3].find((i) => i !== who && !from.includes(i))));
    } else {
      h.say(`song ${n}: the ten seconds were gone before the finger came down:`, await h.js(line));
      await drunk(h, 6000);
      if (await h.seen(".tb-hold:not([disabled])", 12000)) await h.hold(".tb-hold", 5000);
    }
    h.check(await h.until(`(${line}).includes("放的")`, 6000), `song ${n}: ${await h.js(line)}`);
    if (!picked) await drunk(h, 3000);
    await h.wait(1200);
    if (n === 1) await h.shot("9-told");
    // (the table goes on by itself after eight seconds: on a slow Mac, before the finger is there)
    if (await h.seen(".tb-next:not([disabled])", 5000)) await h.tap(".tb-next").catch(() => h.say(`song ${n}: it had gone on by itself`));
  }
  h.check(await h.seen(".fin-podium li", 8000), "the podium");
  await h.slow(1);
  await drunk(h, 12000);
  await h.shot("10-end");
  await h.tap(".tb-acts .btn-ghost");
  h.check(await h.seen(".shr-pic img", 15000), "the poster of the four songs");
  await h.wait(1200);
  await h.shot("11-poster");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
