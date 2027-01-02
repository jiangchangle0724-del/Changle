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
import { goRound, pressThere } from "../round.mjs";
import { begin, signIn } from "../vault.mjs";

export default async (h) => {
  const at = (where, ms = 8000) => h.until(`document.querySelector('.page')?.dataset.at === ${JSON.stringify(where)} && !document.documentElement.className.includes('moving-')`, ms);
  const still = async () => { await h.wait(900); await h.calm(); };

  await begin(h);

  // ---- by its icon. It is signed in to apart from Safari, as its door says, and over another address, which the phone shows in
  // a window of its own over the app: that leads back into it
  await h.app("心里有数");
  h.check(await h.seen("a[href='/enter']", 60000) && (await h.js("document.querySelectorAll('.door .hint').length")) === 2, "by its icon it wants a sign-in of its own, and says so");
  await h.wait(1500);
  await h.shot("door");
  await h.tap("a[href='/enter']");
  h.check(await signIn(h, ".spend-pick"), "signed in, it is the app again, and the home has what was saved");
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

  // ---- the look round, asked for from 更多: the page scrolls in a box here, and not as it does in Safari. (In here it speaks the
  // phone's own language until it is told another: what was chosen in Safari stayed there)
  h.check(!(await h.js("!!document.querySelector('.tour')")), "nobody is shown round a second time");
  await h.tap(".nav-more");
  await h.seen(".sheet", 15000);
  await h.wait(1500);
  await h.tap(".sheet .language button:first-child");
  h.check(await h.until("[...document.querySelectorAll('.sheet .nav-item')].some((one) => one.textContent.startsWith('怎么用'))", 6000), "in Chinese, when that is pressed");
  await h.js("([...document.querySelectorAll('.sheet .nav-item')].find((one) => one.textContent.startsWith('怎么用')).click(), 1)");
  await goRound(h, "round");
  await pressThere(h);
  await h.tap(".nav-home");
  await at("home", 20000);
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
  const x = await h.js("Math.round(document.querySelector('main').getBoundingClientRect().x)");
  await edge(110, { speed: 240, end: 0.4 });
  h.check(await at("ledger") && await h.until(`Math.round(document.querySelector('main').getBoundingClientRect().x) === ${x}`, 4000), "a finger from the edge that stops short leaves it where it is");
  await still();
  // (held half way, for a look at what is under it: a picture of the glass takes a second or two)
  const going = edge(215, { speed: 500, end: 6 });
  await h.wait(3500);
  await h.shot("edge-half-way");
  await going;
  h.check(await at("home"), "one that goes across leads back, to what was seen under it");
  await still();
  await h.shot("edge");
  // (up, from the edge: the page scrolls, and nobody goes back)
  await h.tap(".nav-ledger");
  await at("ledger", 20000);
  await still();
  await h.glass({ do: "pull", x: 10, y: 640, tx: 16, ty: 300, s: 0.02, speed: 700, end: 0 });
  h.check(await h.until("scrollY > 100", 4000) && await at("ledger"), `a finger that goes up from the edge scrolls the page (by ${await h.js("Math.round(scrollY)")})`);
  await h.wait(1200);
  const down = await h.js("Math.round(scrollY)");
  await h.glass({ do: "pull", x: 200, y: 300, tx: 206, ty: 640, s: 0.02, speed: 900, end: 0 });
  await h.wait(1200);
  h.check((await h.js("Math.round(scrollY)")) < down - 100, `and so does one anywhere else, though the page listens to it first (from ${down} to ${await h.js("Math.round(scrollY)")})`);
  await h.tap(".nav-home");
  await at("home", 20000);
  await still();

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

  // ---- a place in the bar, pressed while the screen before it is still on its way in (slowed down here, to have the time), counts
  const slowly = (on) => h.js(`(["--dur-push", "--dur-tab"].forEach((name) => document.documentElement.style.setProperty(name, ${JSON.stringify(on ? "6s" : "")})), 1)`);
  const here = (where, ms) => h.until(`document.querySelector(".page")?.dataset.at === ${JSON.stringify(where)}`, ms);
  await h.js("(document.querySelector('.spend-pick').scrollIntoView({ block: 'center', behavior: 'instant' }), 1)");
  await h.wait(700);
  await slowly(true);
  await h.tap(".spend-pick");
  await here("ledger", 6000);
  await h.wait(700);
  const under = await h.js(`(() => { const r = document.querySelector(".nav-home").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.tagName; })()`);
  await h.tap(".nav-home");
  h.check(await here("home", 4000), `a tab pressed while a category is still coming in counts (under the finger: ${under})`);
  await slowly(false);
  await at("home");
  await still();

  // ---- 记一笔, over the keyboard
  await h.tap(".nav-home");
  await h.until("scrollY === 0", 6000);
  await h.tap(".home-ways .ask-entry");
  h.check(await h.seen(".enter-sheet", 20000), "记一笔 is up");
  await h.wait(1200);
  await h.tap(".enter-sheet input[inputmode=decimal]").catch((e) => h.say(String(e).split("\n")[0]));
  await h.wait(2500);
  await h.shot("keyboard");
  const seen = await h.js("[visualViewport.height, Math.round(document.querySelector('.enter-save .btn').getBoundingClientRect().bottom - visualViewport.offsetTop)]");
  h.check(seen[1] <= seen[0], `the way to save is over the keyboard (${seen[1]} of ${seen[0]})`);
  // ---- an export goes by the phone's own sheet, over the page, which is still there (a download would leave it)
  await h.js("(document.activeElement.blur(), document.querySelector('dialog[open] .hero-head button').click(), 1)");
  await h.wait(1500);
  const middle = (css) => h.js(`(document.querySelector(${JSON.stringify(css)}).scrollIntoView({ block: "center", behavior: "instant" }), 1)`).then(() => h.wait(600));
  await h.tap(".nav-more");
  await h.seen(".sheet .nav-privacy", 15000);
  await h.wait(1500);
  await middle(".sheet .nav-privacy");
  await h.tap(".sheet .nav-privacy");
  h.check(await h.seen("#privacy-export", 20000), "隐私和数据 is up");
  await h.wait(1500);
  await middle("[aria-labelledby=privacy-export] .btn");
  await h.tap("[aria-labelledby=privacy-export] .btn");
  await h.wait(6000);
  await h.shot("export");
  h.check(await at("privacy"), "an export is taken by the phone's own sheet, and the page is still there under it");
  await h.glass({ do: "tap", x: 200, y: 130 });
  await h.wait(2500);
  await h.shot("export-put-away");
  // ---- the licences come in a sheet: a window of their own, which this phone opens with nothing round it, had no way out
  await middle(".foot a");
  await h.tap(".foot a");
  h.check(await h.until("document.querySelector('dialog[open] .words')?.textContent.startsWith('心里有数')", 15000), "the licences are in a sheet");
  await h.wait(1200);
  await h.shot("licences");
  await h.tap("dialog[open] .hero-head button");
  h.check(await h.until("!document.querySelector('dialog[open]')", 6000) && await at("privacy"), "and put away again");
  const errors = await h.errors();
  h.check(!errors.length, `no errors (${JSON.stringify(errors)})`);
};
