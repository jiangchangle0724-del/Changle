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

  // pulled down at its top, it says what that does; let go of, it syncs and goes back to its place
  await h.js("(() => { const at = document.querySelector('.pull-sync'), said = window.pulled = []; new MutationObserver(() => { const now = at.dataset.phase; if (said.at(-1) !== now) said.push(now); }).observe(at, { attributes: true }); return 1; })()");
  await h.glass({ do: "pull", x: 200, y: 330, tx: 200, ty: 570, s: 0.05, speed: 500, end: 0.3 });
  h.check(await h.until("window.pulled.includes('done')", 8000), `pulled down and let go of, it syncs (${await h.js("window.pulled.join()")})`);
  h.check(await h.until("window.pulled.at(-1) === 'idle' && Math.abs(document.querySelector('.dashboard').getBoundingClientRect().top + scrollY - document.querySelector('.dashboard').offsetTop) < 2", 4000), "and goes back to its place");

  await h.js("(scrollTo({ top: 900, behavior: 'instant' }), 1)");
  await h.wait(500);
  await h.tap(".nav-home");
  h.check(await h.until("scrollY === 0", 4000), "the place it is at, pressed again, is at its top");

  await h.tap(".nav-ledger");
  h.check(await h.seen("#ledger-search", 20000), "流水 is up");
  await h.wait(1500);
  // The real app goes back by a finger from the edge (ui/motion.ts, `edgeBack`: the demo does not): it begins to listen to the
  // finger's moves only once the finger is down there, and keeps them from the page. Whether Safari goes along with that:
  await h.js(`(() => {
    const told = window.told = [], note = (e, x) => told.push([e.type.slice(5), Math.round(x), e.cancelable, e.defaultPrevented]);
    const move = (e) => { if (e.cancelable) e.preventDefault(); note(e, e.touches[0].clientX); };
    addEventListener("touchstart", (e) => { note(e, e.touches[0].clientX); addEventListener("touchmove", move, { passive: false, capture: true }); }, { passive: true, capture: true });
    for (const end of ["touchend", "touchcancel"]) addEventListener(end, (e) => { note(e, e.changedTouches[0].clientX); removeEventListener("touchmove", move, true); }, { capture: true });
    return 1;
  })()`);
  for (const [name, x, speed] of [["at the very edge", 3, 1200], ["a little inside", 12, 600]]) {
    await h.js("(window.told.length = 0, 1)");
    await h.glass({ do: "pull", x, y: 420, tx: 330, ty: 430, s: 0.02, speed, end: 0 });
    await h.wait(1200);
    const told = await h.js("window.told");
    h.say(`a finger from the edge, ${name}:`, JSON.stringify(told.slice(0, 6)), "...", JSON.stringify(told.slice(-2)), told.length);
    h.check(told[0]?.[0] === "start" && told.at(-1)?.[0] === "end" && told.filter(([type]) => type === "move").every(([, , can, kept]) => can && kept), `${name}: the page is told all of it, and may keep it to itself`);
  }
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
