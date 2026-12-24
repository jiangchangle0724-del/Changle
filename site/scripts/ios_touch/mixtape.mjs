/**
 * 猜歌名's 一人一首 in Safari with a real finger (../ios_touch.mjs): four round one phone, each finds a song their own way
 * (first letters, a title, from the list, from Apple's search), with the iPhone's keyboard up; then it's played, and
 * guessed whose. What to look for: can the songs be seen over the keyboard, does Apple's search answer an iPhone.
 */
const step = (x) => `.tb[data-step="${x}"]`;
const line = `document.querySelector(".tb-line")?.innerText ?? ""`;
const now = `(() => { const k = JSON.parse(localStorage.getItem("changle.game.tune")).data; const t = k.tracks[k.table.round]; const ids = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).players.map((p) => p.id); return { right: t.four.map((c) => c.id).indexOf(t.id), from: t.from.map((p) => ids.indexOf(p)), t: t.t }; })()`;

export default async (h) => {
  await h.open("/g/name-that-tune/play", { players: 4, store: { "changle.tune.how": { level: "easy", total: 5 } } });
  h.check(await h.seen(".shf-crowd .guest", 15000), "the shelf");
  await h.wait(1500);
  await h.tap(".crate-pick", 0);
  const there = "document.querySelector('.sl.is-now')?.innerText.includes('一人一首')";
  if (!h.check(await h.until(there, 6000), "一人一首 is one tap to the left")) {
    // (then by the sheet of all of them, or there's nothing more to learn here)
    await h.tap(".crate-all");
    await h.seen("dialog[open] .crate-grid button", 5000);
    await h.wait(700);
    await h.tap(".crate-grid button", 0);
    h.check(await h.until(there, 6000), "...or in the sheet of all the records");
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
    }
    await h.tap(".pk-found .pk-row", 0);
    h.check(await h.seen(".pk.is-chosen", 4000), `person ${i + 1}: that one`);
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
  await h.tap(".tb-acts .btn-primary");
  for (let n = 1; n <= 4; n++) {
    if (!h.check(await h.seen(step("play"), 25000), `song ${n}: it's on`)) break;
    const l = await h.loud(1500);
    h.check(l > 0.002, `song ${n}: and it can be heard (${l})`);
    const { right, from, t } = await h.js(now);
    const who = [0, 1, 2, 3].find((i) => !from.includes(i));
    await h.tap(".bz-pad", who);
    h.check(await h.seen(step("answer"), 2500), `song ${n}: a finger on a pad has it`);
    await h.wait(700);
    // (ten seconds to pick a title, and on a slow Mac the finger may need them all: then the record has gone on)
    const picked = await h.tap(".fo-one", right).then(() => true, () => false);
    if (picked && (await h.until(`(${line}).includes("谁放的")`, 6000))) {
      h.check(true, `song ${n}: ${t}. Whose is it?`);
      await h.wait(900);
      if (n === 1) await h.shot("8-whose");
      await h.tap(".bz-pad", n % 2 ? from[0] : [0, 1, 2, 3].find((i) => i !== who && !from.includes(i)));
    } else {
      h.say(`song ${n}: the ten seconds were gone before the finger came down:`, await h.js(line));
      await h.seen(step("play"), 12000);
      await h.hold(".tb-hold", 1500);
    }
    h.check(await h.until(`(${line}).includes("放的")`, 3000), `song ${n}: ${await h.js(line)}`);
    await h.wait(1200);
    if (n === 1) await h.shot("9-told");
    await h.seen(".tb-next:not([disabled])", 5000);
    await h.tap(".tb-next");
  }
  h.check(await h.seen(".fin-podium li", 8000), "the podium");
  if (await h.seen(".stamp-foot button", 6000)) {
    await h.wait(700);
    await h.tap(".stamp-foot button");
    await h.wait(900);
  }
  await h.shot("10-end");
  await h.tap(".tb-acts .btn-ghost");
  h.check(await h.seen(".shr-pic img", 15000), "the poster of the four songs");
  await h.wait(1200);
  await h.shot("11-poster");
  h.check((await h.errors()).length === 0, `no errors (${JSON.stringify(await h.errors())})`);
};
