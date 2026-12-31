/**
 * A round of King's Game that plays itself in the iPhone simulator, which has no fingers (scripts/ios_scenes.mjs
 * puts this into the runner's own copy of the built site, for its king-film scene). In the corner: which court is
 * up, drawn or 3D, and how many pictures a second it draws.
 */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "king") return;
  sessionStorage.removeItem("ios.drive");
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const until = async (f, ms = 20000) => {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const v = f();
      if (v) return v;
      await wait(80);
    }
    throw new Error(`waited for ${f}`);
  };
  const say = document.createElement("output");
  say.style.cssText = "position:fixed;left:6px;bottom:2px;z-index:99999;font:700 10px/1.2 ui-monospace,monospace;color:#7dffb0;pointer-events:none;white-space:pre";
  document.documentElement.append(say);
  let step = "";
  let n = 0;
  let worst = 0;
  let last = 0;
  let from = 0;
  const log = [];
  const tick = (now) => {
    if (last) worst = Math.max(worst, now - last);
    last = now;
    n++;
    if (now - from > 1000) {
      const line = `${$(".kg-court")?.dataset.mode ?? "-"} ${Math.round((n * 1000) / (now - from))}fps worst ${Math.round(worst)}ms ${step}`;
      say.textContent = line;
      log.push(line);
      n = worst = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener("error", (e) => (say.textContent = `error ${e.message}`));

  const touch = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, buttons: type === "pointerup" ? 0 : 1, pressure: 0.5 }));
  const mid = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2, r];
  };
  const button = (re) => $$("button").find((b) => re.test(b.textContent) && !b.disabled && b.getBoundingClientRect().width);

  const play = async () => {
    await until(() => $(".kg-window"));
    step = "arriving";
    // (the drawn court is up at once; the 3D one takes over)
    await wait(6000);
    // the first slip with a finger: across them, up, held, let go
    step = "pull";
    const [x, , r] = mid($(".kg-window"));
    const w = $(".kg-window");
    const y = r.top + r.height * 0.45;
    touch(w, "pointerdown", x + 50, y);
    for (let i = 0; i < 26; i++) (touch(w, "pointermove", x + 50 - i * 3, y), await wait(16));
    for (let i = 1; i < 46; i++) (touch(w, "pointermove", x - 26, y - i * 6), await wait(16));
    step = "held";
    await wait(2600);
    touch(w, "pointerup", x - 26, y - 270);
    step = "hidden";
    await wait(1200);
    (await until(() => button(/记住了|Got it/))).click();
    for (let k = 0; k < 4; k++) {
      step = `${k + 2} of 5`;
      await wait(1000);
      (await until(() => button(/帮我拔|Pull one/))).click();
      const b = await until(() => button(/按住看|Hold to/));
      await wait(300);
      touch(b, "pointerdown", ...mid(b));
      const got = await until(() => button(/记住了|Got it/));
      await wait(500);
      touch(b, "pointerup", ...mid(b));
      got.click();
    }
    step = "drum";
    await until(() => button(/敲|Drum/));
    await wait(900);
    for (let i = 0; i < 16; i++) (touch(w, "pointerdown", x - 80 + ((i * 53) % 160), y + ((i * 31) % 80)), touch(w, "pointerup", x, y), await wait(150));
    step = "crown";
    await until(() => $(".kg-offer"), 30000);
    step = "orders";
    await wait(2600);
    const plain = $$(".kg-offer").filter((o) => !o.querySelector(".is-fate, .is-dance"));
    const two = plain.find((o) => o.querySelectorAll(".kg-coin").length === 2) ?? plain[0] ?? $(".kg-offer");
    two.click();
    await until(() => $(".kg-numbers"));
    step = "numbers";
    await wait(900);
    for (const c of $$(".kg-numbers button").slice(0, $$(".kg-order .is-blank").length)) (c.click(), await wait(450));
    await wait(900);
    step = "seal";
    button(/盖章|Seal/).click();
    await until(() => button(/下一轮|Next round/));
    step = "called";
    await wait(3000);
    step = "picture";
    $(".kg-keepit button").click();
    await until(() => $(".kg-keep img"));
    await wait(2600);
    $("dialog[open] .ui-button-icon").click();
    await wait(900);
    button(/有人不做|Refused/).click();
    await wait(1500);
    step = "revolt";
    const rebel = $(".kg-revolt");
    if (rebel) {
      rebel.click();
      await until(() => $(".stamp-done"), 15000);
      await wait(1500);
      $(".stamp-done").click();
      await wait(1500);
    }
    step = "done";
    await wait(400);
    say.textContent = log.join("\n");
    say.style.background = "#0008";
  };
  play().catch((e) => (say.textContent = `stopped at ${step}: ${e.message}`));
})();
