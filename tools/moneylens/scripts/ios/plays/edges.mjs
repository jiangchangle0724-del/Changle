/** (a try-out) A finger from the left edge, in Safari and in the app opened by its icon: what the page is told, who leads back, and what moves. */
export default async (h) => {
  const ears = () => h.js(`(() => {
    if (window.edgeTold) return (window.edgeTold.length = 0, 1);
    const told = window.edgeTold = [], t0 = performance.now(), note = (...x) => told.push([Math.round(performance.now()), ...x]);
    for (const what of ["touchstart", "touchmove", "touchend", "touchcancel"]) addEventListener(what, (e) => note(what.slice(5), Math.round(e.changedTouches[0].clientX), e.cancelable ? "may" : "may not"), { passive: true, capture: true });
    addEventListener("popstate", (e) => note("popstate", "hasUAVisualTransition", String(e.hasUAVisualTransition)), true);
    const move = document.startViewTransition;
    if (move) document.startViewTransition = function (...a) { note("own move"); return move.apply(this, a); };
    return 1;
  })()`);
  const place = () => h.js("document.querySelector('.page')?.dataset.at + ' ' + Math.round(document.querySelector('main').getBoundingClientRect().x)").catch((e) => String(e).slice(0, 60));
  const round = async (where) => {
    for (const [x, speed] of [[1, 900], [3, 300], [8, 600], [14, 600], [20, 600]]) {
      await ears();
      if (!(await h.js("document.querySelector('.page')?.dataset.at === 'ledger'"))) {
        await h.tap(".nav-ledger").catch((e) => h.say(String(e).split("\n")[0]));
        await h.until("document.querySelector('.page')?.dataset.at === 'ledger'", 12000);
        await h.wait(1500);
      }
      await ears();
      const pull = h.glass({ do: "pull", x, y: 430, tx: 320, ty: 436, s: 0.02, speed, end: x === 3 ? 2 : 0.1 });
      if (x === 3) { await h.wait(2600); await h.shot(`${where}-held`); }
      await pull;
      await h.wait(1800);
      const told = await h.js("window.edgeTold").catch(() => [["the page is another one"]]);
      const moves = told.filter((one) => one[1] === "move"), rest = told.filter((one) => one[1] !== "move");
      h.say(`${where}, from ${x} at ${speed}: now at ${await place()}; moves ${moves.length}, ${moves.filter((one) => one[3] === "may").length} of them the page's;`, JSON.stringify(rest));
      if (x === 3) await h.shot(`${where}-after`);
    }
  };
  // the demo in Safari: nothing of its own at the edge
  await h.open("/demo", { store: { "moneylens.lang": "zh" } });
  await h.seen("h1[data-home]", 60000);
  await h.wait(4000);
  await round("demo in Safari");

  // the app itself in Safari
  await h.open("/", { store: { "moneylens.lang": "zh" } });
  await h.seen("a[href='/enter']", 60000);
  await h.wait(1500);
  await h.tap("a[href='/enter']").catch(() => undefined);
  await h.seen(".consent-all input", 40000);
  await h.tap(".consent-all label");
  await h.until("document.querySelector('.consent-all input').checked", 4000);
  await h.tap(".consent-go .btn");
  h.check(await h.seen("h1[data-home]", 40000), "the app itself, signed in to");
  await h.wait(3000);
  await round("app in Safari");

  // and by its icon
  await h.app("心里有数");
  h.check(await h.seen("h1[data-home]", 60000), "by its icon");
  await h.wait(3000);
  await round("app by its icon");
};
