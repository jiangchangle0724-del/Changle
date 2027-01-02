/** (a try-out) A finger from the left edge, in Safari and in the app opened by its icon: what the page is told, who leads back, and what moves. */
import { begin } from "../vault.mjs";

export default async (h) => {
  const ears = () => h.js(`(() => {
    if (window.edgeTold) return (window.edgeTold.length = 0, 1);
    const told = window.edgeTold = [], note = (...x) => told.push([Math.round(performance.now()), ...x]);
    for (const what of ["touchstart", "touchmove", "touchend", "touchcancel"]) addEventListener(what, (e) => note(what.slice(5), Math.round(e.changedTouches[0].clientX), e.cancelable ? "may" : "may not", Math.round(document.querySelector("main").getBoundingClientRect().x)), { passive: true });
    addEventListener("popstate", (e) => note("popstate", "hasUAVisualTransition", String(e.hasUAVisualTransition)), true);
    const move = document.startViewTransition;
    if (move) document.startViewTransition = function (...a) { note("own move"); return move.apply(this, a); };
    return 1;
  })()`);
  const place = () => h.js("document.querySelector('.page')?.dataset.at + ' ' + Math.round(document.querySelector('main').getBoundingClientRect().x) + ' down ' + Math.round(scrollY)").catch((e) => String(e).slice(0, 60));
  const one = async (where, how, name) => {
    await ears();
    if (!(await h.js("document.querySelector('.page')?.dataset.at === 'ledger'"))) {
      await h.tap(".nav-ledger").catch((e) => h.say(String(e).split("\n")[0]));
      await h.until("document.querySelector('.page')?.dataset.at === 'ledger'", 12000);
      await h.wait(1500);
    }
    await ears();
    const pull = h.glass({ do: "pull", y: 430, tx: 320, ty: 436, s: 0.02, speed: 600, end: 0, ...how });
    if (name) for (const n of [1, 2]) { await h.wait(n === 1 ? 1500 : 700); await h.shot(`${where}-${name}-${n}`); }
    await pull;
    await h.wait(1800);
    const told = await h.js("window.edgeTold").catch(() => [["the page is another one"]]);
    const moves = told.filter((x) => x[1] === "move"), rest = told.filter((x) => x[1] !== "move");
    h.say(`${where}, ${JSON.stringify(how)}: now at ${await place()}; moves ${moves.length}, ${moves.filter((x) => x[3] === "may").length} of them the page's, main at ${JSON.stringify(moves.slice(-3).map((x) => x[4]))};`, JSON.stringify(rest));
  };
  await begin(h);

  // Safari's own way back, as a finger makes it start
  for (const how of [{ x: 0, s: 0.1, tx: 395, speed: 1500 }, { x: 1, s: 0.1, tx: 395, speed: 800 }, { x: 0, s: 0.05, tx: 390, speed: 400 }, { x: 2, s: 0, tx: 380, speed: 2500 }]) await one("Safari", how);
  await one("Safari", { x: 0, s: 0.1, tx: 250, speed: 500, end: 2.5 }, "held");

  // and by its icon, where it is the app's
  await h.app("心里有数");
  h.check(await h.seen(".spend-pick", 60000), "by its icon");
  await h.wait(3000);
  for (const how of [{ x: 1, speed: 900 }, { x: 3, speed: 300 }, { x: 8 }, { x: 14, ty: 500 }, { x: 20, speed: 1200 }, { x: 0, s: 0.1, tx: 395, speed: 1500 }]) await one("icon", how);
  await one("icon", { x: 4, tx: 210, speed: 400, end: 2.5 }, "held");
  await one("icon", { x: 4, tx: 90, speed: 200, end: 0.5 });
  // (up, from the edge: the page scrolls, and nobody goes back)
  await one("icon", { x: 10, y: 640, tx: 16, ty: 300, speed: 700 });
};
