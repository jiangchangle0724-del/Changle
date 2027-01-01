/**
 * The app itself as it is used on a phone: signed in to, and opened by its icon on the home screen, with no Safari round it.
 * The other plays are in the demo, whose screens change in a simpler way (ui/move.ts). Here it is ui/motion.ts that moves
 * them, a finger from the edge leads back and the page is pulled down to sync (ui/PullSync.tsx); where the page lies on the
 * glass, the keyboard, and what comes up for a file or a day of the calendar are the phone's own, and not the same as in
 * Safari. An invented person's money (SEC-12), with the app's own server behind the page:
 *
 *   npx tsx scripts/ios/behind.ts 8861 &                                     in tools/moneylens, after `npm run build`
 *   BEHIND=http://127.0.0.1:8861 CLIP="心里有数 /" DIST=... PLAYS=... node scripts/ios_touch.mjs app       in site
 *
 * It comes last when several are played: what is opened after it stays in there.
 */
const two = (n) => String(n).padStart(2, "0");
/** Half a year at an invented bank. */
function statement() {
  const rows = [];
  let has = 4200;
  const put = (day, name, sum) => rows.push([day, name, sum < 0 ? (-sum).toFixed(2) : "", sum > 0 ? sum.toFixed(2) : "", (has += sum).toFixed(2)].join(","));
  for (let m = 7; m <= 12; m++) {
    const day = (d) => `2026-${two(m)}-${two(d)}`;
    put(day(1), "MOONBURROW RENT", -1750);
    put(day(3), "SAVE ON FOODS 221", -84.2 - m);
    put(day(6), "TIM HORTONS #12", -6.25);
    put(day(9), "WILLOW CORNER RESTAURANT", -42.8 - m);
    put(day(12), "SHELL 0417", -61.4);
    put(day(15), "PAYROLL DEPOSIT ACME FOODS", 2450);
    put(day(18), "NETFLIX.COM", -18.99);
    put(day(21), "SAVE ON FOODS 221", -96.35);
    put(day(24), "WINNERS 318", -55.1 - 3 * m);
    put(day(28), "COMPASS VENDING", -20);
  }
  return ["Date,Description,Withdrawals,Deposits,Balance", ...rows].join("\n");
}

export default async (h) => {
  const at = (where, ms = 8000) => h.until(`document.querySelector('.page')?.dataset.at === ${JSON.stringify(where)} && !document.documentElement.className.includes('moving-')`, ms);
  const still = async () => { await h.wait(900); await h.calm(); };

  // ---- in Safari: signed in, agreed to, and a statement brought in
  await h.open("/", { store: { "moneylens.lang": "zh" } });
  h.check(await h.seen("a[href='/enter']", 60000), "the door is there");
  await h.wait(1500);
  // (the page is left by it, and cannot say that it felt the press)
  await h.tap("a[href='/enter']").catch(() => undefined);
  h.check(await h.seen(".consent-all input", 40000), "signed in, and asked to agree");
  await h.tap(".consent-all label");
  await h.until("document.querySelector('.consent-all input').checked", 4000);
  await h.tap(".consent-go .btn");
  h.check(await h.seen("h1[data-home]", 40000), "a vault of one's own, with nothing in it yet");
  await still();
  await h.tap(".nav-import");
  h.check(await h.seen("#statement-file", 20000), "导入账单 is up");
  await h.js(`(() => { const all = new DataTransfer(), at = document.querySelector("#statement-file"); all.items.add(new File([${JSON.stringify(statement())}], "statement.csv", { type: "text/csv" })); at.files = all.files; at.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`);
  h.check(await h.seen(".import-go .btn-primary", 30000), "the statement is read");
  await h.wait(1200);
  await h.shot("safari-statement");
  await h.tap(".import-go .btn-primary");
  h.check(await h.until("!document.querySelector('.import-go') && !!document.querySelector('main .btn-primary, main .btn')", 20000), "and saved");
  await h.wait(3000);
  await h.shot("safari-saved");
  await h.js("([...document.querySelectorAll('main button')].find((one) => one.textContent.trim() === '好了')?.click(), 1)");
  h.check(await h.seen("h1[data-home]", 20000), "and the home again");

  // ---- by its icon
  await h.app("心里有数");
  h.check(await h.seen(".spend-pick", 60000), "the home is up, from its icon, with what was saved");
  h.check(await h.js("navigator.standalone === true && document.documentElement.hasAttribute('data-standalone')"), "with no Safari round it");
  h.say("the page:", JSON.stringify(await h.js("[innerWidth, innerHeight, screen.height, document.documentElement.className]")));
  await still();
  await h.shot("home");

  // pulled down at its top, it says what that does; let go of, it syncs and goes back to its place
  await h.js("(() => { const at = document.querySelector('.pull-sync'), said = window.pulled = []; new MutationObserver(() => { const now = at.dataset.phase; if (said.at(-1) !== now) said.push(now); }).observe(at, { attributes: true }); return 1; })()");
  await h.glass({ do: "pull", x: 200, y: 330, tx: 200, ty: 570, s: 0.05, speed: 500, end: 0.3 });
  h.check(await h.until("window.pulled.includes('done')", 8000), `pulled down and let go of, it syncs (${await h.js("window.pulled.join()").catch(() => "the page was loaded again")})`);
  // (the app is opened afresh after it, when nothing is in hand: PullSync.tsx)
  await h.wait(2500);
  h.check(await h.seen(".spend-pick", 30000), "and the home is there again");
  await still();

  // the place it is at, pressed again
  await h.js("(scrollTo({ top: 900, behavior: 'instant' }), 1)");
  await h.wait(500);
  await h.tap(".nav-home");
  h.check(await h.until("scrollY === 0", 4000), "the place it is at, pressed again, is at its top");

  // ---- a finger from the edge leads back, and one that stops short does not
  await h.js(`(() => {
    const told = window.told = [], note = (e, x) => told.push([e.type.slice(5), Math.round(x), e.cancelable, e.defaultPrevented]);
    addEventListener("touchstart", (e) => note(e, e.touches[0].clientX), { passive: true });
    addEventListener("touchmove", (e) => note(e, e.touches[0].clientX), { passive: true });
    for (const end of ["touchend", "touchcancel"]) addEventListener(end, (e) => note(e, e.changedTouches[0].clientX));
    return 1;
  })()`);
  const edge = async (to, how) => {
    await h.js("(window.told.length = 0, 1)");
    await h.glass({ do: "pull", x: 3, y: 420, tx: to, ty: 430, s: 0.02, end: 0, ...how });
    const told = await h.js("window.told").catch(() => []);
    h.say("a finger from the edge:", told.length, JSON.stringify(told.slice(0, 4)), "...", JSON.stringify(told.slice(-2)));
  };
  await h.tap(".nav-ledger");
  h.check(await at("ledger", 20000), "流水 is up");
  await still();
  const film = await h.film("edge");
  await edge(110, { speed: 240, end: 0.4 });
  h.check(await at("ledger") && await h.until("Math.abs(document.querySelector('main').getBoundingClientRect().x) < 1", 4000), "a finger from the edge that stops short leaves it where it is");
  await still();
  await edge(330, { speed: 900 });
  h.check(await at("home"), "one that goes across leads back");
  await film?.();
  await still();
  await h.shot("edge");

  // ---- into a category and back by the edge: the home is where it was left
  await h.js("(document.querySelector('.spend-pick').scrollIntoView({ block: 'center', behavior: 'instant' }), 1)");
  await h.wait(500);
  const was = await h.js("Math.round(scrollY)");
  await h.tap(".spend-pick");
  h.check(await at("ledger", 20000), "a category opens its lines");
  await still();
  await h.shot("category");
  await edge(330, { speed: 900 });
  h.check(await at("home"), "and the edge leads back from them");
  h.check(await h.until(`Math.abs(scrollY - ${was}) < 3`, 4000), `to where the home was left (${was})`);

  // ---- 记一笔, over the keyboard
  await h.js("(scrollTo({ top: 0, behavior: 'instant' }), 1)");
  await h.wait(600);
  await h.tap(".home-ways .ask-entry");
  h.check(await h.seen(".enter-sheet", 20000), "记一笔 is up");
  await h.wait(1200);
  await h.tap(".enter-sheet input[inputmode=decimal]").catch((e) => h.say(String(e).split("\n")[0]));
  await h.wait(2500);
  await h.shot("keyboard");
  const seen = await h.js("[visualViewport.height, Math.round(document.querySelector('.enter-save .btn').getBoundingClientRect().bottom - visualViewport.offsetTop)]");
  h.check(seen[1] <= seen[0], `the way to save is over the keyboard (${seen[1]} of ${seen[0]})`);
  const errors = await h.errors();
  h.check(!errors.length, `no errors (${JSON.stringify(errors)})`);
};
