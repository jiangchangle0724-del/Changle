/**
 * An evening of 额头便利贴 on one phone that plays itself in the iPhone simulator, which has no fingers
 * (scripts/ios_scenes.mjs, its postit-film scene): the shelf, a pad of their own, a turn filmed with the
 * made-up camera, watched back and kept, two more turns, the piles and the picture. In the corner: what is
 * on, how many pictures a second, and at the end what each step said.
 */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "postit") return;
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
      const line = `${Math.round((n * 1000) / (now - from))}fps worst ${Math.round(worst)}ms ${step}`;
      say.textContent = line;
      log.push(line);
      n = worst = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener("error", (e) => log.push(`error ${e.message}`));

  const touch = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, buttons: type === "pointerup" ? 0 : 1, pressure: 0.5 }));
  const button = (re) => $$("button").find((b) => re.test(b.textContent) && !b.disabled && b.getBoundingClientRect().width);
  const press = async (re) => (await until(() => button(re))).click();
  const type = (el, words) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, words);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  /** the sheet pulled by a finger, dy points in so many milliseconds; `held` in the middle for a look at the paper */
  const pull = async (zone, dy, ms, held = 0) => {
    const el = await until(() => $(zone));
    const r = el.getBoundingClientRect();
    const [x, y] = [r.left + r.width * 0.6, r.top + r.height * 0.4];
    touch(el, "pointerdown", x, y);
    const n = Math.max(4, Math.round(ms / 16));
    for (let i = 1; i <= n; i++) {
      await wait(16);
      touch(el, "pointermove", x, y + (dy * i) / n);
      if (held && i === Math.round(n * 0.6)) await wait(held);
    }
    touch(el, "pointerup", x, y + dy);
    await wait(1000);
  };
  const go = async () => {
    await press(/^准备好了$/);
    (await until(() => $(".heads-start"))).click();
    await until(() => $(".heads-stage.is-play"));
    await wait(1100);
  };
  const over = async () => {
    (await until(() => $(".heads-stage .heads-icon"))).click();
    await wait(700);
    await press(/这轮到这儿/);
    await until(() => $(".pi-haul"));
  };

  const play = async () => {
    await until(() => $(".pi-shelf-slot"));
    step = "shelf";
    await wait(3000);
    for (let i = 1; i < 4; i++) ($$(".pi-shelf-slot")[i].click(), await wait(900));
    $$(".pi-shelf-tabs .ui-tab").at(-1).click();
    await wait(1900);
    step = "their own";
    await press(/^写一本$/);
    await wait(1300);
    (await until(() => $(".pi-own-says .is-names"))).click();
    await wait(800);
    for (const w of ["老王的假发", "楼下奶茶店", "去年圣诞节那次唱歌", "永远修不好的打印机"]) {
      const f = $(".pi-own-form input");
      type(f, w);
      await wait(300);
      f.form.requestSubmit();
      await wait(600);
    }
    type($(".pi-own-name input"), "我们公司");
    await wait(1300);
    await press(/^好了/);
    await wait(1600);
    step = "camera on";
    await press(/^开始$/);
    (await until(() => $(".pi-film-switch button"))).click();
    await until(() => $(".pi-film-switch.is-on"));
    await wait(1200);
    step = "up";
    await go();
    log.push($(".heads-rec") ? "films" : "does not film");
    step = "tear";
    await pull(".heads-ok", 260, 900, 700);
    step = "flick";
    await pull(".heads-ok", 220, 130);
    step = "pass";
    await pull(".heads-pass", -240, 260);
    step = "tap";
    $(".heads-ok") && (await pull(".heads-ok", 0, 60));
    await over();
    step = "wall";
    await wait(2600);
    const film = await until(() => $(".pi-film:not(.is-coming), .pi-film-lost"));
    if (film.matches(".pi-film-lost")) log.push("nothing was filmed");
    else {
      film.click();
      step = "replay";
      await until(() => $(".pi-replay video"));
      await wait(4200);
      const v = $(".pi-replay video");
      log.push(`replay ${v.videoWidth}x${v.videoHeight} at ${v.currentTime.toFixed(1)} of ${v.duration.toFixed(1)} s ${v.error?.message ?? ""}`);
      step = "keep";
      const t = performance.now();
      await press(/存视频/);
      await until(() => button(/保存到|发给大家/), 60000);
      log.push(`kept in ${((performance.now() - t) / 1000).toFixed(1)} s: ${$(".pi-replay-foot p").textContent} [${button(/保存到|发给大家/).textContent}]`);
      await wait(1500);
      $(".pi-replay-x").click();
      await wait(900);
    }
    for (let k = 0; k < 2; k++) {
      step = `turn ${k + 2}`;
      await press(/下一位/);
      await wait(900);
      await go();
      for (let i = 0; i < 3 - k; i++) await pull(".heads-ok", 220, 130);
      await over();
      await wait(1700);
    }
    step = "piles";
    await press(/看谁猜得最多/);
    await until(() => $(".pi-share.is-in"));
    await wait(3400);
    $(".stamp-layer .stamp-foot button")?.click();
    await wait(1800);
    step = "picture";
    await press(/发战报/);
    await wait(4500);
    step = "done";
    await wait(1100);
    say.textContent = [...log, ...(window.iosErrors ?? [])].slice(-60).join("\n");
    say.style.background = "#000b";
  };
  play().catch((e) => {
    say.textContent = [`stopped at ${step}: ${e.message}`, ...log.slice(-20), ...(window.iosErrors ?? [])].join("\n");
    say.style.background = "#000b";
  });
})();
