/** What a finger's pull does to the front page after a game, a sheet, another tab: in the box, and in Safari's own window. (For finding out; not kept.) */
const HEAR = `(() => { if (window.heard) return 1; window.heard = []; let from = 0; const say = (w, e) => { const t = Math.round(e.timeStamp); if (/down|start/.test(w) && !heard.length) from = t; const last = heard.at(-1); if (last && last[0] === w && /move|scroll/.test(w)) { last[1]++; last[2] = t - from; } else heard.push([w, 1, t - from]); }; for (const what of ["pointerdown", "pointerup", "pointercancel", "touchstart", "touchmove", "touchcancel", "touchend"]) addEventListener(what, (e) => say(what, e), { capture: true, passive: true }); document.body.addEventListener("scroll", (e) => say("scroll", e), { passive: true, capture: true }); document.addEventListener("scroll", (e) => say("winscroll", e), { passive: true, capture: true }); return 1; })()`;
const STATE = `(() => { const b = document.body, s = getComputedStyle(b), h = document.documentElement, at = document.elementFromPoint(innerWidth / 2, innerHeight * 0.68); const ways = []; for (let e = at; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.touchAction !== "manipulation" || (/auto|scroll/.test(c.overflowY) && e !== b)) ways.push(e.tagName + "." + String(e.className?.baseVal ?? e.className).split(" ")[0] + ":" + c.touchAction + ":" + c.overflowY); } return JSON.stringify({ cls: h.className, over: s.overflowY, pos: s.position, tall: b.scrollHeight, high: b.clientHeight, top: Math.round(b.scrollTop), y: Math.round(scrollY), win: Math.round(visualViewport.pageTop), at: at && at.tagName + "." + String(at.className?.baseVal ?? at.className).split(" ")[0], ways, sheets: document.querySelectorAll("dialog[open]").length }); })()`;
export default async (h) => {
  const marked = (words, within = "body") => `(() => { document.querySelectorAll("[data-walk]").forEach((e) => e.removeAttribute("data-walk")); const e = [...document.querySelectorAll(${JSON.stringify(within)} + " button, " + ${JSON.stringify(within)} + " a")].filter((x) => x.getBoundingClientRect().width && ${words}.test((x.innerText || x.getAttribute("aria-label") || "").trim().replace(/\\s+/g, " "))).at(-1); if (!e) return false; e.setAttribute("data-walk", ""); return true; })()`;
  const pull = async (name, dy = -300, ms = 200, off = [0, 0.18]) => {
    try {
      await h.js(HEAR);
      const was = await h.js("(heard.length = 0, scrollY)");
      await h.drag("body", [[0, dy]], ms, off);
      await h.wait(1300);
      const now = await h.js("[scrollY, heard.map((x) => x[0] + (x[1] > 1 ? '*' + x[1] : '') + '@' + x[2]).join(' ')]");
      h.say(`${Math.abs(now[0] - was) > 40 ? "MOVES" : "STUCK"} ${name}: ${Math.round(was)} to ${Math.round(now[0])} | ${now[1]}`);
    } catch (e) {
      h.say(`(${name}: ${e.message.split("\n")[0]})`);
    }
  };
  const home = async (app) => { await h.open("/", { players: 4, store: app ? { "touch.app": "1" } : { "touch.app": "" } }); await h.seen(".dock", 30000); if (app) await h.until(`document.documentElement.classList.contains("is-boxed")`, 20000); await h.calm(); };
  const game = async () => {
    await h.js(`(() => { const t = [...document.querySelectorAll(".ui-tile")].find((x) => x.innerText.includes("真心话大冒险")); t.scrollIntoView({ block: "center" }); return 1; })()`);
    await h.wait(600); await h.until(marked(`/真心话大冒险/`, ".library"), 9000); await h.tap("[data-walk]"); await h.seen(".sheet .way.is-one", 9000); await h.wait(1000); await h.tap(".sheet .way.is-one"); await h.seen(".start-go", 9000); await h.wait(900); await h.tap(".start-go"); await h.seen(".ui-hall", 20000); await h.wait(2500);
    await h.tap(".ui-hall"); await h.wait(900); if (await h.js(marked(`/^回大厅$/`, "dialog[open]"))) await h.tap("[data-walk]"); await h.seen(".dock", 15000); await h.wait(1800);
  };
  for (const app of [true, false]) {
    const w = app ? "box" : "window";
    await home(app); await pull(`${w} fresh`); await pull(`${w} fresh, on the tiles`);
    await game(); h.say(w, "after a game", await h.js(STATE)); await pull(`${w} after a game`); await pull(`${w} after a game, at the edge`, -300, 200, [-0.47, 0.18]); await pull(`${w} after a game, slowly`, -300, 700);
    if (app) {
      await h.js(`(() => { const b = document.body; b.style.overflow = "hidden"; b.offsetHeight; b.style.overflow = ""; return 1; })()`); await h.wait(500); await pull(`${w} after a game, the overflow put off and on`);
      h.say(await h.js(STATE));
    }
  }
};
