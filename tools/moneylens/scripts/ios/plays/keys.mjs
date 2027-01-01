/**
 * The phone's own keyboard over a sheet, with a real finger, in Safari on a simulated iPhone (the runner is the main site's:
 * site/scripts/ios_touch.mjs says how). What a person types into has to be in sight above it, and so has what they press
 * next. The demo, so everything is invented (SEC-12).
 *
 * In `site`, after `npm run build` in tools/moneylens:
 *   DIST=../tools/moneylens/dist/app PLAYS=../tools/moneylens/scripts/ios/plays node scripts/ios_touch.mjs keys
 */
/** What can be seen of the page, and where things stand in it: [top, bottom] from the top of what is seen; below `seen` is the keyboard. */
const WHERE = (marks) => `(() => {
  const v = visualViewport, r = Math.round, at = (css) => [...document.querySelectorAll(css)].map((e) => e.getBoundingClientRect()).filter((b) => b.height).map((b) => [r(b.top - v.offsetTop), r(b.bottom - v.offsetTop)]);
  return { page: innerHeight, client: document.documentElement.clientHeight, seen: r(v.height), pushed: r(v.offsetTop), scrolled: r(scrollY), on: document.activeElement?.id, ${Object.entries(marks).map(([name, css]) => `${name}: at(${JSON.stringify(css)})`).join(", ")} };
})()`;
const ENTER = { sheet: "dialog[open]", field: "#say-text, #entry-amount", lines: ".say-head", save: ".enter-save .btn" };

export default async (h) => {
  const tell = async (name, marks) => { await h.wait(1200); await h.shot(name); const at = await h.js(WHERE(marks)); h.say(name, JSON.stringify(at)); return at; };
  /** A press, and what it opens. (Safari keeps a press to itself where something shows up under it in the same moment, as the home's last parts do: then it is pressed again, as a person would) */
  const open = async (css, i, what, name) => {
    for (let k = 0; k < 3; k++) {
      if (k) h.say("nothing came of it, pressed again:", name);
      await h.tap(css, i);
      if (await h.seen(what, k < 2 ? 4000 : 15000)) return h.check(true, name);
    }
    return h.check(false, name);
  };
  /** in sight, all of it, over the keyboard */
  const clear = (box, at) => !!box && box[0] >= 0 && box[1] <= at.seen;
  for (const lang of ["zh"]) {
    await h.open("/demo", { lang, store: { "moneylens.lang": lang } });
    await h.seen("h1[data-home]", 60000);
    await h.wait(5000);
    await h.calm(20000);

    // ---- 记一笔: the amount, with the keys for a number
    await open(".ask-entry.is-small", 0, "#entry-amount", "记一笔 opens");
    await tell("1-form", ENTER);
    await h.tap("#entry-amount");
    const form = await tell("2-form-keys", ENTER);
    h.check(clear(form.field[0], form), "the amount is in sight while it is typed");

    // ---- 说一句: what is written, and the lines that come of it
    await h.tap(".enter-row .chip", 1);
    h.check(await h.until("document.activeElement?.id === 'say-text'"), "说一句 is ready to be written in");
    await tell("3-say-keys", ENTER);
    await h.type("#say-text", "昨天火锅 86.5，奶茶 6，打车 23");
    h.check(await h.until("document.querySelectorAll('.say-head').length === 3"), "three lines come of it");
    const said = await tell("4-say-written", ENTER);
    h.check(clear(said.field[0], said), "what is written is in sight");
    h.check(said.lines.filter((box) => clear(box, said)).length > 0, "and so is a line that comes of it");
    h.check(clear(said.save[0], said), "and the way to save them");
    await open(".enter-save .btn", 0, ".snack", "saved, the keyboard still up");
    await tell("5-saved", { snack: ".snack", tabs: ".nav" });

    // ---- 问一问
    await open(".ask-entry.is-small", 1, ".ask-form input", "问一问 opens");
    await h.tap(".ask-form input");
    const ask = await tell("6-ask-keys", { sheet: "dialog[open]", field: ".ask-form input", go: ".ask-form button" });
    h.check(clear(ask.field[0], ask) && clear(ask.go[0], ask), "the question and the way to send it are in sight");
    await h.type(".ask-form input", "上个月外食花了多少");
    await open(".ask-form button", 0, ".ask-card", "and it is answered");
    await tell("7-ask-answered", { sheet: "dialog[open]", card: ".ask-card" });
    h.check(!(await h.errors()).length, `no errors (${JSON.stringify(await h.errors())})`);
  }
};
