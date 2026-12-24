// A page that walks itself, for scripts/ios-look.mjs: nobody can tap in Apple's simulator, so a page opened with
// ?look=<scene> does its own tapping. Only in a build made with LOOK=1 (scripts/build.mjs), never in the one online.
// To have a picture taken it asks for /hide/mark/<name>: the answer comes once the picture is taken.
(async () => {
  const asked = new URLSearchParams(location.search);
  const scene = asked.get("look");
  if (!scene) return;
  const as = asked.get("as") ?? "x";
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const mark = (name) => fetch(`/hide/mark/${encodeURIComponent(name)}`).catch(() => {});
  // While a picture is being taken nothing new is drawn (the last frame stays up): drawing the arena takes all a busy
  // Mac has, and the picture took minutes to come. (This runs before the game's own script, which draws by these.)
  const [draw, undraw] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)];
  let held = null;
  let ids = -1;
  window.requestAnimationFrame = (run) => {
    if (!held) return draw(run);
    held.push({ id: --ids, run });
    return ids;
  };
  window.cancelAnimationFrame = (id) => (id < 0 ? (held = held && held.filter((one) => one.id !== id)) : undraw(id));
  const shoot = async (name, after = 700) => {
    await wait(after);
    held = [];
    await mark(`${as}-${name}`);
    const waiting = held;
    held = null;
    for (const { run } of waiting) draw(run);
    await wait(200);
  };
  const say = (what) => mark(`say-${as}-${what}`);
  const until = async (what, check, ms = 60_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(100)) {
      try {
        const found = check();
        if (found) return found;
      } catch {
        // (not yet)
      }
    }
    await mark(`never-${as}-${what}`);
    return null;
  };
  addEventListener("error", (event) => void mark(`error-${as}-${String(event.message).slice(0, 120)}`));
  addEventListener("unhandledrejection", (event) => void mark(`error-${as}-${String(event.reason?.stack ?? event.reason).slice(0, 160)}`));
  localStorage.setItem("hc.name", "Steve");
  localStorage.setItem("hc.lang", asked.get("lang") ?? "zh");
  localStorage.setItem("hc.tips", "move walk reach quest");

  const $ = (css) => document.querySelector(css);
  const shown = (el) => !!el && el.getClientRects().length > 0;
  const tap = async (css, text) => {
    const el = await until(`button ${css} ${text ?? ""}`, () => [...document.querySelectorAll(css)].filter(shown).find((one) => !text || one.textContent.includes(text)), 20_000);
    el?.click();
    return el;
  };
  const view = () => window.__hide;
  const mine = () => view()?.game?.avatars.find((avatar) => avatar.me);

  /** A finger on the page: real TouchEvents, as the browser makes them (without its own gestures). */
  const touching = new Map();
  const touch = (type, id, el, x, y) => {
    const one = new Touch({ identifier: id, target: el, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y, radiusX: 12, radiusY: 12, force: 1 });
    if (type === "touchend") touching.delete(id);
    else touching.set(id, one);
    const touches = [...touching.values()];
    el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, targetTouches: touches.filter((each) => each.target === el), changedTouches: [one] }));
  };
  const middle = (el) => {
    const box = el.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };
  /** Pushes the stick (dx, dy in the picture) for a while. */
  const walk = async (dx, dy, ms) => {
    const el = $(".stick");
    if (!el) return;
    const turned = document.documentElement.classList.contains("is-turned");
    const [x, y] = middle(el);
    touch("touchstart", 1, el, x, y);
    touch("touchmove", 1, el, turned ? x - dy : x + dx, turned ? y + dx : y + dy);
    await wait(ms);
    touch("touchend", 1, el, x, y);
  };
  /** Punches: from the press to the room's own word that it's thrown (ms). */
  const punch = async () => {
    const el = $(".move-punch");
    if (!el || el.getAttribute("aria-disabled") === "true") return null;
    const [x, y] = middle(el);
    const at = performance.now();
    touch("touchstart", 2, el, x, y);
    let threw = null;
    while (performance.now() - at < 700) {
      if (mine()?.p === "punch") {
        threw = performance.now() - at;
        break;
      }
      await new Promise((done) => requestAnimationFrame(done));
    }
    touch("touchend", 2, el, x, y);
    return threw;
  };
  /** How evenly pictures come, over a while: how many a second, and the slowest twentieth's gap (ms). */
  const pictures = async (ms) => {
    const gaps = [];
    let last = performance.now();
    const end = last + ms;
    while (last < end) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = performance.now();
      gaps.push(now - last);
      last = now;
    }
    gaps.sort((a, b) => a - b);
    return `${Math.round((gaps.length * 1000) / ms)} a second, 95% under ${Math.round(gaps[Math.floor(gaps.length * 0.95)])} ms, the slowest ${Math.round(gaps.at(-1))} ms`;
  };
  const size = () => {
    const style = getComputedStyle(document.documentElement);
    return say(`size ${innerWidth}x${innerHeight} of ${screen.width}x${screen.height}, dots ${devicePixelRatio}, turned ${document.documentElement.classList.contains("is-turned")}, safe ${["--safe-top", "--safe-right", "--safe-bottom", "--safe-left"].map((name) => style.getPropertyValue(name).trim() || "0").join(" ")}`);
  };
  /** Do the thumbs do what they should? The stick to the right for a while: how far that took you; then a few punches. */
  const thumbs = async () => {
    const from = mine()?.x ?? 0;
    const way = from > 60 ? -1 : 1;
    await walk(way * 44, 0, 1500);
    const went = ((mine()?.x ?? 0) - from) * way;
    await say(`stick ${went.toFixed(1)} the way it was pushed`);
    if (went < 2) await mark(`never-${as}-walked`);
    const threw = [];
    for (let turn = 0; turn < 4; turn++) {
      threw.push(await punch());
      await wait(1700);
    }
    await say(`press to blow, by yourself: ${threw.map((ms) => (ms === null ? "-" : Math.round(ms))).join(" ")} ms`);
    if (threw.every((ms) => ms === null)) await mark(`never-${as}-punched`);
  };
  /** Three dimensions, or the flat arena? */
  const in3d = () => !!$(".arena__canvas") && !$(".flat-floor, .arena-flat");

  const scenes = {
    /** A round with friends (scripts/ios-look.mjs plays them): the lobby, the round, the menu, the results. */
    async room() {
      await until("lobby", () => $(".lobby"));
      await size();
      await shoot("01-lobby", 1500);
      await mark("bots");
      await until("friends", () => view()?.players.length >= 4, 30_000);
      await tap('[role="radio"]', "混战");
      await shoot("02-lobby-full", 1500);
      await tap("button", "开始");
      await until("round", () => view()?.phase === "playing" && view().game?.me);
      await until("go", () => view().game.readyMs <= 0);
      await size();
      await say(`3d ${in3d()}`);
      const threw = [];
      const drawing = pictures(16_000);
      for (let turn = 0; turn < 8; turn++) {
        await walk(turn % 2 ? -44 : 44, turn % 4 < 2 ? 14 : -14, 1300);
        threw.push(await punch());
        await wait(500);
      }
      await say(`pictures ${await drawing}`);
      await say(`press to blow ${threw.map((ms) => (ms === null ? "-" : Math.round(ms))).join(" ")} ms`);
      await shoot("04-round", 100);
      await tap(".hud-btn");
      await shoot("05-menu", 900);
      await tap(".sheet .icon-btn");
      await until("over", () => view()?.phase === "over", 150_000);
      await shoot("06-won", 1800);
      if (await until("stamp", () => $("dialog.stamp"), 12_000)) {
        await shoot("07-stamp", 900);
        await tap("dialog.stamp button");
      }
      await until("result", () => $(".result"));
      await shoot("08-result", 2500);
      await tap('[aria-label="分享战报"], .result-share, button.btn-share');
      await until("poster", () => $(".poster-picture")?.naturalWidth > 1000, 30_000);
      await shoot("09-poster", 900);
    },
    /** By yourself: the map, a level's sheet, the level under way, paused. */
    async map() {
      await until("map", () => $(".level-map"));
      await size();
      await shoot("10-map", 2500);
      await tap("[data-level='1']");
      await shoot("11-level", 900);
      await tap(".sheet .btn-primary");
      await until("round", () => view()?.phase === "playing" && view().game?.readyMs <= 0);
      await size();
      await thumbs();
      await shoot("12-level-round", 300);
      await tap(".hud-btn");
      await shoot("13-paused", 900);
    },
    /** 今日一关: its page, and a go at it under way. */
    async today() {
      await until("today", () => $(".today"));
      await shoot("14-today", 2500);
      await tap(".today-buttons .btn-primary");
      await until("round", () => view()?.phase === "playing" && view().game?.readyMs <= 0);
      await walk(44, 0, 1500);
      await shoot("15-today-round", 300);
    },
    /** Round after round, a different place each time, out and in again: what does the phone still hold on to? */
    async rounds() {
      await tap('[role="tab"]', "自由玩");
      await until("places", () => $(".practice-pick"));
      await mark("memory-before");
      for (let round = 1; round <= 10; round++) {
        document.querySelectorAll(".pick-options .arena-option")[round % 4].click();
        await until("round", () => view()?.phase === "playing" && view().game?.readyMs <= 0);
        await until("picture", () => in3d() && $(".arena__cover.is-gone"), 30_000);
        await wait(2000);
        if (round === 1) await mark("memory-during");
        history.back();
        await until("back", () => $(".practice-pick"));
        await wait(1500);
        if (round < 3 || round % 2 === 0) await mark(`memory-after ${round}`);
      }
    },
    /** One of the places, at an hour of the round (?arena=, ?hour=): how it's drawn, and how fast. */
    async place() {
      await until("round", () => view()?.phase === "playing" && view().game?.readyMs <= 0);
      await until("people", () => in3d(), 30_000);
      await wait(2500);
      await say(`pictures at ${asked.get("arena")} ${await pictures(5_000)}`);
      await shoot(`2-${asked.get("arena")}`, 100);
    }
  };
  await scenes[scene]?.();
  await mark(`done-${as}-${scene}`);
})();
