/**
 * A round of 一本正经 that plays itself in the iPhone simulator, which has no fingers (scripts/ios_scenes.mjs puts
 * this into the runner's own copy of the built site, for its serious-film scene): three dictionaries held open, the
 * tag, the gavel on somebody who made it up (so two books come forward, one after the other), the drinks, what it
 * meant, tonight's dictionary and its picture; or, at ?c=solo, three words of 一个人当裁判, its end and its picture.
 * In the corner: how many pictures a second Safari draws, and at what.
 */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "serious") return;
  sessionStorage.removeItem("ios.drive");
  const $ = (s) => document.querySelector(s);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const until = async (f, ms = 25000) => {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const v = f();
      if (v) return v;
      await wait(60);
    }
    throw new Error(`waited for ${f}`);
  };
  const say = document.createElement("output");
  say.style.cssText = "position:fixed;left:6px;bottom:2px;z-index:99999;font:700 10px/1.25 ui-monospace,monospace;color:#7dffb0;pointer-events:none;white-space:pre";
  document.documentElement.append(say);
  let step = "";
  let over = false;
  let n = 0;
  let worst = 0;
  let last = 0;
  let from = performance.now();
  const log = [];
  // (a standstill is the page's own when its timers stand still too; else it's the phone that has yet to draw)
  let busy = 0;
  let beat = performance.now();
  setInterval(() => {
    const now = performance.now();
    busy = Math.max(busy, now - beat - 20);
    beat = now;
  }, 20);
  const tick = (now) => {
    if (last) worst = Math.max(worst, now - last);
    last = now;
    n++;
    if (over) return;
    if (now - from > 1000) {
      const line = `${Math.round((n * 1000) / (now - from))}fps worst ${Math.round(worst)}ms${worst > 250 ? ` (page ${Math.round(Math.max(busy, performance.now() - beat - 20))})` : ""} ${step}`;
      say.textContent = line;
      log.push(worst > 800 ? `${line} ${new Date().toTimeString().slice(3, 8)}` : line);
      n = worst = busy = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener("error", (e) => (say.textContent = `error ${e.message}`));

  // (a finger that isn't there can't be captured)
  Element.prototype.setPointerCapture = () => {};
  const touch = (el, type) => {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
  };
  // what a tap set off, when it held the page up: our code at once, our code up to the next picture, laying it out
  // (its letters too), drawing it
  const timed = (f) => {
    const t = [performance.now()];
    const now = () => t.push(performance.now());
    f();
    now();
    requestAnimationFrame(() => {
      now();
      void document.body.offsetHeight;
      now();
      requestAnimationFrame(() => {
        now();
        if (t[4] - t[0] > 200) log.push(` ${t.slice(1).map((x, i) => Math.round(x - t[i])).join("+")}ms ${step}`);
      });
    });
  };
  const tap = (el) =>
    timed(() => {
      touch(el, "pointerdown");
      touch(el, "pointerup");
      el.click();
    });
  const ready = (s) => () => {
    const el = $(s);
    return el && !el.disabled && el.getBoundingClientRect().width ? el : null;
  };
  const main = async () => tap(await until(ready(".game-actions .btn-primary")));

  const play = async () => {
    step = "start";
    await until(ready(".game-actions .btn-primary"));
    await wait(2200);
    await main();
    step = "word";
    await wait(2400);
    await main();
    let honest = "";
    for (let i = 0; i < 3; i++) {
      const grip = await until(ready(".peek-grip"));
      await wait(1000);
      step = "open";
      timed(() => touch(grip, "pointerdown"));
      await wait(1900);
      const name = $(".dict-title b")?.textContent ?? "";
      if ($('.part[data-part="honest"]')) honest = name;
      step = "shut";
      timed(() => touch(grip, "pointerup"));
      await wait(700);
      await main();
    }
    step = "judge";
    await wait(1300);
    await main();
    await wait(1500);
    step = "talk";
    for (let i = 0; i < 3; i++) {
      await wait(1300);
      await main();
    }
    step = "point";
    await until(ready(".who"));
    await wait(1200);
    // somebody who made it up: the judge is fooled
    const all = [...document.querySelectorAll(".who:not([disabled])")];
    tap(all.find((el) => !el.textContent.includes(honest)) ?? all[0]);
    await wait(600);
    await main();
    step = "gavel";
    await until(() => $(".show"));
    step = "row";
    await until(() => $(".show-book.is-up"));
    step = "book 1";
    await until(() => $(".show-book.is-up.is-blank, .show-book.is-up.is-true"));
    step = "open 1";
    await until(() => $(".show-line[data-line='then-who'], .show-line[data-line='right'], .stamp-layer, .sf-master"));
    step = "book 2";
    await until(() => $(".show-book.is-up.is-true, .stamp-layer, .sf-master"));
    step = "gold";
    // whatever comes: a drink, whom the best liar picks
    for (let i = 0; i < 40 && !$(".sf-result"); i++) {
      const el = ready(".stamp-layer .stamp-foot button")() ?? ready(".stamp-layer button")() ?? ($(".sf-master") && ready(".who")());
      if (el) {
        step = "drinks";
        await wait(1100);
        tap(el);
      }
      await wait(600);
    }
    step = "meaning";
    await wait(3600);
    tap(await until(ready(".game-actions .btn")));
    step = "tonight";
    await wait(4300);
    tap([...document.querySelectorAll(".sf-night-tabs button")][1]);
    await wait(1700);
    tap(await until(ready(".game-actions .btn")));
    step = "picture";
    await until(() => $(".sf-share-img"));
    await wait(3400);
    tell();
  };
  /** 一个人当裁判: the first word at its own pace, the others hurried along; believes the first, the second, the third */
  const solo = async () => {
    step = "hello";
    await until(ready(".game-actions .btn-primary"));
    await wait(2400);
    await main();
    for (let n = 0; n < 5; n++) {
      step = `word ${n + 1}`;
      const them = await until(() => ($(".solo-stand") ? document.querySelectorAll(".solo-stand button") : null));
      if (n > 0) {
        await wait(n > 2 ? 300 : 1300);
        tap(them[0]);
      }
      await until(() => $(".solo-stand.is-heard"));
      await wait(n > 2 ? 200 : 900);
      tap(document.querySelectorAll(".solo-stand button")[n % 3]);
      await wait(700);
      await main();
      step = `show ${n + 1}`;
      const show = await until(() => $(".show"));
      if (n > 1) {
        await wait(900);
        tap(show);
      }
      await until(() => $(".solo-word.is-out"));
      step = `meaning ${n + 1}`;
      await wait(n > 1 ? 900 : 3000);
      await main();
    }
    step = "you";
    await wait(4200);
    tap(await until(ready(".game-actions .btn")));
    step = "picture";
    await until(() => $(".sf-share-img"));
    await wait(3000);
    tell();
  };
  /** what every second of it was (a sheet is up: over that, too) */
  const tell = () => {
    over = true;
    say.style.cssText += ";inset:0 0 auto;width:auto;height:auto;margin:0;border:0;padding:8px;background:#000d;font-size:9px;columns:2";
    say.textContent = log.join("\n");
    say.popover = "manual";
    say.showPopover();
  };
  void (location.search.includes("c=solo") ? solo : play)().catch((e) => (say.textContent = `stopped: ${e.message}`));
})();
