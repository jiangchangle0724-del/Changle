/**
 * 趁热打铁 on one phone, in Safari with a real finger (../ios_touch.mjs). What only an iPhone can tell: that its graphics
 * draw the table (WebGL2, by Apple's own driver), that a finger kept on it fires and aims without scrolling or selecting
 * anything, that the caller and the drums come out of the loudspeaker, how many pictures a second it manages, and that a
 * match comes to its end. The pictures are to be looked at: the fire, the sparks and the words cast in iron.
 */
const full = `document.querySelectorAll('.sk-load > i[data-heat]').length`;
const phase = (p) => `document.querySelector(".sk")?.dataset.phase === "${p}"`;

export default async (h) => {
  await h.open("/g/strike-while-hot/play", { store: { "changle.strike": { mode: "duel", n: 1, who: 0, sky: false } } });
  if (!h.check(await h.until(`!!document.querySelector(".sk-view > canvas") || !!document.querySelector(".sk-blind")`, 40000), "it opens")) return h.shot("0-nothing");
  h.check(await h.js(`!document.querySelector(".sk-blind")`), "the phone can draw it");
  await h.calm();
  await h.wait(5000);
  await h.shot("1-menu");
  const pace = async (when) => h.say(`${when}: ${await h.fps(3000)} pictures a second, ${await h.js(`document.querySelector(".sk-view > canvas").width + " points on " + innerWidth`)}`);
  await pace("behind the menu");

  // (the first press on a page also wakes the sound, which takes a slow Mac long enough for the line about it to come up
  // before the click does: then an iPhone sends none. So the first one goes where nothing changes)
  await h.tap('.sk-who > [aria-pressed="true"]');
  await h.wait(6000);
  let begun = false;
  for (let k = 0; k < 3 && !begun; k++) {
    if (k) h.say("the press didn't begin it: once more");
    await h.tap(".game-actions > .btn-primary");
    begun = await h.until(phase("play"), 15000);
  }
  if (!h.check(begun, "it begins")) return h.shot("2-nothing");
  await h.wait(1500);
  await h.shot("2-count");
  // (past the count: the spout is loaded, and the caller has spoken)
  await h.wait(4000);
  h.check((await h.loud(1500)) > 0.002, "the caller and the drums are heard");
  // (a slow Mac draws few pictures, and the table goes as slowly as they do: the count may not be over yet)
  const had = await h.js(full);
  let left = had;
  for (let k = 0; k < 8 && left >= had; k++) {
    await h.hold(".sk-view > canvas", 2600);
    left = await h.js(full);
  }
  await h.shot("3-fired");
  await pace("while they play");
  h.check(left < had, `a finger that stays fires (${had} beads, then ${left})`);
  h.check(await h.js("scrollY === 0 && getSelection().isCollapsed"), "and neither scrolls nor selects anything");
  // from one side to the other while firing, and a rest to scoop, until it is over
  for (let k = 0; k < 40 && !(await h.js(phase("end"))); k++) {
    await h.drag(".sk-view > canvas", k % 2 ? [[-120, -40], [110, -60]] : [[120, -40], [-110, -60]], 1800, [0, -0.1]);
    if (k === 1) await h.shot("4-play");
    await h.wait(900);
  }
  h.check(await h.until(phase("end"), 60000), "a match comes to its end");
  await h.wait(1500);
  await h.shot("5-end");
  h.check(await h.js(`document.documentElement.scrollWidth <= innerWidth + 1`), "no wider than the screen");
  const wrong = await h.errors();
  h.check(!wrong.length, `no errors ${JSON.stringify(wrong).slice(0, 400)}`);
};
