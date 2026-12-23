/**
 * 猜歌名 in Safari with real fingers and its real songs (../ios_touch.mjs): five round one phone, who they are,
 * a record with the buzzers, the poster; then the same phone, one alone, a second record right after. What to
 * look for: does every song really sound, does a tap land where it should, does the page live through two records.
 */
const step = (x) => `.tb[data-step="${x}"]`;
const right = `(() => { const k = JSON.parse(localStorage.getItem("changle.game.tune")).data; const t = k.tracks[k.table.round]; return t.four.map((c) => c.id).indexOf(t.id); })()`;
const title = `document.querySelector(".bl-title strong")?.innerText ?? ""`;

export default async (h) => {
  const how = { "changle.tune.how": { level: "easy", total: 5 } };
  await h.open("/g/name-that-tune/play", { players: 5, store: how });
  h.check(await h.seen(".shf-crowd .guest", 15000), "the shelf, and everyone at the record player");
  await h.js("window.touchAlive = 1");
  await h.wait(1500);
  await h.shot("1-shelf");
  h.say("the shelf at rest:", await h.fps(), "fps");

  // how many, and then who: a sheet that gives way to another
  await h.tap(".shf-crowd");
  h.check(await h.until("document.querySelectorAll('dialog[open] .wh-one').length === 15"), "how many: fifteen to tap");
  await h.wait(500);
  await h.tap(".wh-one", 3);
  await h.wait(400);
  await h.shot("2-how-many");
  await h.tap(".wh-foot button", 0);
  h.check(await h.until("document.querySelectorAll('.wr-seat:not(.is-gone)').length === 4"), "names: the site's own sheet, four at its table");
  await h.wait(900);
  await h.shot("3-names");
  await h.tap(".who-done");
  await h.wait(900);

  // a record with the buzzers
  const cut = h.film("film");
  await h.wait(1500);
  await h.tap(".tb-acts .btn-primary");
  const loud = [];
  for (let n = 1; n <= 5; n++) {
    if (!h.check(await h.seen(step("play"), 25000), `song ${n}: it's on`)) break;
    loud.push(await h.loud(1800));
    h.check(loud.at(-1) > 0.002, `song ${n}: and it can be heard (${loud.at(-1)})`);
    if (n === 1) await h.shot("4-playing");
    if (n === 1) h.say("a song on:", await h.fps(), "fps");
    if (n === 2) {
      await h.drag(".tt-disc", [[-60, 40], [-90, 90], [-60, 120], [0, 130]], 700);
      await h.wait(900);
      h.check(await h.seen(step("play"), 3000), "song 2: turned back by hand, and it goes on");
    }
    if (n === 3) {
      // nobody knows it: held down until the answer comes
      await h.hold(".tb-hold", 1100);
    } else {
      await h.tap(".bz-pad", n % 4);
      h.check(await h.seen(step("answer"), 2500), `song ${n}: a finger on a pad has it`);
      await h.wait(700);
      if (n === 1) await h.shot("5-titles");
      await h.tap(".fo-one", await h.js(right));
    }
    h.check(await h.seen(step("reveal"), 4000), `song ${n}: the answer (${await h.js(title)})`);
    await h.wait(1500);
    if (n === 1 || n === 3) await h.shot(`6-answer-${n}`);
    if (n === 2) await cut();
    await h.tap(".tb-next");
  }
  h.check(await h.seen(".fin-podium li", 8000), "the podium");
  await h.wait(2600);
  await h.shot("7-podium");
  if (await h.seen(".stamp-foot button", 5000)) {
    await h.wait(700);
    await h.shot("8-last-place");
    await h.tap(".stamp-foot button");
    await h.wait(900);
  }
  await h.tap(".tb-acts .btn-ghost");
  h.check(await h.seen(".shr-pic img", 12000), "the poster is drawn");
  await h.wait(900);
  await h.shot("9-poster");
  await h.tap("dialog[open] .ui-sheet-heading button");
  await h.wait(700);
  h.check((await h.errors()).length === 0, `no errors so far (${JSON.stringify(await h.errors())})`);

  // another record on the same page, alone: four titles all along (what used to close the page now and then)
  await h.tap(".tb-acts .btn-primary");
  h.check(await h.seen(".shf-crowd .guest", 8000), "another record: back at the shelf");
  await h.wait(900);
  await h.tap(".shf-crowd");
  await h.until("document.querySelectorAll('dialog[open] .wh-one').length === 15");
  await h.wait(500);
  await h.tap(".wh-one", 0);
  await h.wait(300);
  await h.tap(".wh-foot button", -1);
  await h.wait(700);
  await h.tap(".crate-all");
  await h.wait(900);
  await h.shot("10-all-records");
  await h.tap(".crate-grid button", 4);
  await h.wait(1600);
  await h.tap(".tb-acts .btn-primary");
  for (let n = 1; n <= 5; n++) {
    if (!h.check(await h.seen(step("play"), 25000), `alone, song ${n}: it's on`)) break;
    const l = await h.loud(1500);
    h.check(l > 0.002, `alone, song ${n}: and it can be heard (${l})`);
    const i = await h.js(right);
    if (n === 1) await h.shot("11-alone");
    if (n === 2) {
      await h.tap(".fo-one", (i + 1) % 4);
      await h.wait(500);
      await h.shot("12-a-miss");
    }
    await h.tap(".fo-one", i);
    h.check(await h.seen(step("reveal"), 4000), `alone, song ${n}: the answer (${await h.js(title)})`);
    await h.wait(900);
    await h.tap(".tb-next");
  }
  h.check(await h.seen(".fin-disc strong", 8000), "the end: the score pressed into a record");
  await h.wait(3000);
  await h.shot("13-alone-end");
  h.check((await h.js("window.touchAlive")) === 1, "the same page all along: it was never closed or loaded again");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
