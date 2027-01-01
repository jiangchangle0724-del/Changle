/**
 * The app as it is used from the home screen: opened by its icon, with no Safari round it. What is the phone's own is not the
 * same there: where the page lies on the glass, the keyboard, what comes up for a file or a day of the calendar, and the way
 * back, which is the page's own (ui/motion.ts, `edgeBack`).
 */
export default async (h) => {
  await h.app("心里有数");
  h.check(await h.seen("h1[data-home]", 40000), "the home is up, from its icon");
  await h.calm();
  h.check(await h.js("navigator.standalone === true && document.documentElement.hasAttribute('data-standalone')"), "with no Safari round it");
  h.say("the page:", JSON.stringify(await h.js("[innerWidth, innerHeight, screen.height, getComputedStyle(document.documentElement).getPropertyValue('--safe-top'), getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom'), document.documentElement.className]")));
  await h.shot("home");

  await h.js("(scrollTo({ top: 900, behavior: 'instant' }), 1)");
  await h.wait(500);
  await h.tap(".nav-home");
  h.check(await h.until("scrollY === 0", 4000), "the place it is at, pressed again, is at its top");

  await h.tap(".nav-ledger");
  h.check(await h.seen("#ledger-search", 20000), "流水 is up");
  await h.wait(1500);
  await h.glass({ do: "pull", x: 3, y: 420, tx: 330, ty: 430, s: 0.02, speed: 1200, end: 0 });
  await h.wait(1500);
  h.say("after a finger from the edge:", await h.js("document.querySelector('.page').dataset.at"));
  await h.shot("edge");

  await h.js("(document.querySelector('.nav-home').click(), 1)");
  await h.wait(1200);
  await h.tap(".home-ways .ask-entry");
  h.check(await h.seen(".enter-sheet", 20000), "记一笔 is up");
  await h.wait(1200);
  await h.tap(".enter-sheet input[inputmode=decimal]").catch((e) => h.say(String(e).split("\n")[0]));
  await h.wait(2500);
  await h.shot("keyboard");
  h.say("with the keyboard:", JSON.stringify(await h.js("[innerHeight, visualViewport.height, visualViewport.offsetTop, Math.round(document.querySelector('.enter-save .btn').getBoundingClientRect().bottom)]")));
  await h.js("(document.activeElement.blur(), 1)");
  await h.wait(1000);
  await h.js("(document.querySelector('dialog[open] .hero-head button').click(), 1)");
  await h.wait(1200);

  await h.tap(".nav-import");
  h.check(await h.seen(".statement-sitting button", 20000), "导入账单 is up");
  await h.wait(1200);
  await h.tap(".statement-sitting button");
  for (const s of [3, 8]) { await h.wait(s * 1000); await h.shot(`calendar-${s}`); }
  await h.glass({ do: "pull", x: 200, y: 110, tx: 200, ty: 820, s: 0.05, speed: 1800, end: 0 });
  await h.wait(2500);
  await h.shot("calendar-away");
  h.say("still the same page:", await h.js("document.querySelector('.page').dataset.at").catch((e) => String(e)));
  await h.tap("label[for=statement-file]").catch((e) => h.say(String(e).split("\n")[0]));
  for (const s of [3, 8]) { await h.wait(s * 1000); await h.shot(`files-${s}`); }
};
