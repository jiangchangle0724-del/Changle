/**
 * 你画我猜 playing itself in the iPhone simulator, which has no fingers (scripts/ios_scenes.mjs puts this into
 * the runner's own copy of the built site, for its draw- scenes): a lap on one phone, each round drawn line by
 * line, to the street at its end; or 画给团子猜, for one. In the corner: how many pictures a second, and the
 * longest anyone waited for one. At the end, also: the slowest second of each step, when the street's
 * programs were made (party/draw/neon/ahead.ts: while nothing moves, never at the lap's end), what held the
 * page up, and what the picture to keep took, from the tap (ms: begun-done).
 */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "draw") return;
  sessionStorage.removeItem("ios.drive");
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // (a Mac that has only just started takes a minute and a half over the first page)
  const until = async (f, ms = 100000) => {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const v = f();
      if (v) return v;
      await wait(80);
    }
    throw new Error(`waited for ${f}`);
  };
  const say = document.createElement("output");
  say.style.cssText = "position:fixed;left:6px;bottom:2px;z-index:99999;font:700 10px/1.2 ui-monospace,monospace;color:#7dffb0;pointer-events:none;white-space:pre-wrap;max-width:96vw";
  document.documentElement.append(say);
  // (over a sheet too)
  const over = (el) => {
    el.popover = "manual";
    el.style.border = "0";
    el.style.inset = el === say ? "auto auto 2px 6px" : "0 0 auto";
    if (el === say) Object.assign(el.style, { margin: 0, padding: 0, background: "none" });
    if (el.matches(":popover-open")) el.hidePopover();
    el.showPopover();
  };
  let step = "arriving";
  let n = 0;
  let worst = 0;
  let last = 0;
  let from = 0;
  const log = [];
  /** the longest wait for a picture in each step */
  const waits = {};
  const tick = (now) => {
    if (last) {
      worst = Math.max(worst, now - last);
      waits[step] = Math.max(waits[step] ?? 0, Math.round(now - last));
    }
    last = now;
    n++;
    if (now - from > 1000) {
      const line = `${$("canvas.dg-wall, canvas.st-road") ? "lit" : "flat"} ${Math.round((n * 1000) / (now - from))}fps worst ${Math.round(worst)}ms ${step}`;
      say.textContent = line;
      over(say);
      log.push(line);
      n = worst = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // programs made, and pictures drawn on a canvas nobody sees: in which step
  const made = {};
  const count = (what) => (made[`${what} in ${step}`] = (made[`${what} in ${step}`] ?? 0) + 1);
  const GL = WebGL2RenderingContext.prototype;
  const [link, drawing] = [GL.linkProgram, GL.drawArrays];
  GL.linkProgram = function (p) {
    count("programs");
    return link.call(this, p);
  };
  GL.drawArrays = function (...a) {
    if (!this.canvas.isConnected) count("unseen");
    return drawing.apply(this, a);
  };
  // what took long: every call that held the page up, and every one that came back late
  const slow = [];
  const keeping = {};
  let asked = 0;
  const took = (what, name, t, late) => {
    const now = performance.now();
    if (now - t >= 40) slow.push(`${what}${name ? `.${name}` : ""} ${late ? "came after " : ""}${Math.round(now - t)}ms in ${step}`);
    if (step === "the picture") (keeping[what] ??= [Math.round(t - asked)])[1] = Math.round(now - asked);
  };
  const watch = (proto, what, names = Object.getOwnPropertyNames(proto)) => {
    for (const name of names) {
      const was = Object.getOwnPropertyDescriptor(proto, name)?.value;
      if (typeof was !== "function" || name === "constructor") continue;
      proto[name] = function (...a) {
        const t = performance.now();
        const answer = was.apply(this, a);
        took(what, name, t);
        if (answer?.then) answer.then(() => took(what, name, t, true), () => {});
        return answer;
      };
    }
  };
  watch(GL, "gl");
  watch(CanvasRenderingContext2D.prototype, "2d");
  watch(HTMLCanvasElement.prototype, "canvas", ["getContext"]);
  watch(Object.getPrototypeOf(document.fonts), "fonts", ["load"]);
  const blob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (then, ...a) {
    const t = performance.now();
    blob.call(this, (b) => (took("blob", "", t, true), then(b)), ...a);
    took("blob", "", t);
  };
  const read = FileReader.prototype.readAsDataURL;
  FileReader.prototype.readAsDataURL = function (b) {
    const t = performance.now();
    this.addEventListener("load", () => took("data", "", t, true));
    read.call(this, b);
  };
  addEventListener("error", (e) => (say.textContent = `error ${e.message}`));

  // a finger that isn't there can't be captured
  Element.prototype.setPointerCapture = () => {};
  const touch = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, buttons: type === "pointerup" ? 0 : 1, button: 0, pressure: 0.5 }));
  const ring = (cx, cy, rx, ry = rx, k = 44) => Array.from({ length: k + 1 }, (_, i) => [cx + Math.cos((i / k) * 6.283) * rx, cy + Math.sin((i / k) * 6.283) * ry]);
  const way = (...q) => q.slice(1).flatMap((p, i) => Array.from({ length: 12 }, (_, k) => [q[i][0] + ((p[0] - q[i][0]) * k) / 12, q[i][1] + ((p[1] - q[i][1]) * k) / 12])).concat([q[q.length - 1]]);
  const CAT = [[2, ring(0.5, 0.56, 0.31, 0.27)], [2, way([0.245, 0.41], [0.22, 0.13], [0.42, 0.3])], [2, way([0.58, 0.3], [0.78, 0.13], [0.755, 0.41])], [4, ring(0.39, 0.52, 0.03, 0.03, 16)], [4, ring(0.61, 0.52, 0.03, 0.03, 16)], [1, way([0.455, 0.655], [0.5, 0.7], [0.545, 0.655])], [0, way([0.08, 0.55], [0.3, 0.6])], [0, way([0.08, 0.7], [0.3, 0.67])], [0, way([0.7, 0.6], [0.92, 0.55])], [0, way([0.7, 0.67], [0.92, 0.7])]];
  const HOUSE = [[5, way([0.2, 0.5], [0.2, 0.86], [0.8, 0.86], [0.8, 0.5])], [1, way([0.1, 0.52], [0.5, 0.17], [0.9, 0.52], [0.1, 0.52])], [3, way([0.42, 0.86], [0.42, 0.62], [0.58, 0.62], [0.58, 0.86])]];
  const SUN = [[3, ring(0.5, 0.5, 0.18)], ...Array.from({ length: 10 }, (_, i) => [2, way([0.5 + 0.26 * Math.cos(i * 0.628), 0.5 + 0.26 * Math.sin(i * 0.628)], [0.5 + 0.39 * Math.cos(i * 0.628), 0.5 + 0.39 * Math.sin(i * 0.628)])])];
  const draw = async (lines) => {
    for (const [pen, points] of lines) {
      const pad = $(".dg-pad:not([data-locked])");
      if (!pad) return;
      const b = pad.getBoundingClientRect();
      const at = ([x, y]) => [b.left + x * b.width, b.top + y * b.height];
      $$(".dg-pen")[pen]?.click();
      touch(pad, "pointerdown", ...at(points[0]));
      for (const p of points.slice(1)) (touch(pad, "pointermove", ...at(p)), await wait(12));
      touch(pad, "pointerup", ...at(points[points.length - 1]));
      await wait(90);
    }
  };

  const lap = async () => {
    for (const [i, picture] of [CAT, HOUSE, SUN].entries()) {
      step = `lid ${i + 1}`;
      const lid = await until(() => $(".cloche-dome"));
      // (the phone goes from hand to hand, and three words are read)
      await wait(3200);
      lid.click();
      await until(() => $$(".draw-choice").length === 3);
      await wait(2400);
      $$(".draw-choice")[i].click();
      step = "3 2 1";
      await until(() => $(".dg[data-phase=draw]"));
      step = "drawing";
      await wait(300);
      await draw(picture);
      await wait(700);
      step = "the lights";
      $$(".dg-people button")[i % 2].click(); // (whoever draws isn't one of them)
      await until(() => $(".dg[data-phase=result]"));
      step = "the answer";
      await wait(2800);
      $(".dg-rack .btn-primary").click();
    }
    step = "the street";
    await until(() => $(".st"));
    await wait(13000);
    step = "walking";
    const street = $(".st-walk");
    for (const stop of $$(".st-stop").slice(1, 3)) (street.scrollTo({ left: stop.offsetLeft, behavior: "smooth" }), await wait(2600));
    await wait(1500);
    step = "the picture";
    asked = performance.now();
    $(".st-keep").click();
    const img = await until(() => $(".st-picture img"));
    took("shown", "", asked, true);
    await img.decode();
    took("decoded", "", asked, true);
    await wait(2500);
  };

  const alone = async () => {
    await until(() => $(".dg-rack .btn-primary:not([disabled])"));
    await wait(2200);
    $(".dg-rack .btn-primary").click();
    for (const picture of [CAT, SUN, HOUSE]) {
      step = "the word";
      await until(() => $(".dg[data-phase=draw]"));
      step = `drawing ${$(".dg-peek")?.textContent}`;
      await draw(picture);
      await until(() => $(".dg[data-phase=yes], .dg[data-phase=no]"));
      step = $(".dg").dataset.phase;
      await wait(1500);
      if ($(".dg-rack .btn-ghost")) $(".dg-rack .btn-ghost").click();
    }
  };

  (location.search.includes("solo") ? alone() : lap())
    .then(() => (step = "done"))
    .catch((e) => (step = `stopped: ${e.message}`.slice(0, 120)))
    .finally(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const by = gl?.getExtension("WEBGL_debug_renderer_info");
      const box = document.createElement("pre");
      box.style.cssText = "position:fixed;inset:0 0 auto;z-index:99999;margin:0;padding:52px 8px 6px;font:10px/1.25 ui-monospace,monospace;white-space:pre-wrap;background:#000c;color:#fff";
      box.textContent = [step, `longest wait: ${Object.entries(waits).map(([k, v]) => `${k} ${v}ms`).join(", ")}`, `made: ${Object.entries(made).map(([k, v]) => `${v} ${k}`).join(", ")}`, `the picture: ${Object.entries(keeping).map(([k, [a, b]]) => `${k} ${a}-${b}`).join(", ")}`, `slow: ${slow.slice(-40).join("; ")}`, ...log.filter((_, i) => i % 5 === 0), gl ? `webgl2: ${gl.getParameter(by ? by.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}` : "no webgl2", `voices ${window.speechSynthesis?.getVoices().filter((v) => /^zh/.test(v.lang)).map((v) => v.name).join(" ")}`, ...(window.iosErrors ?? [])].join("\n");
      document.body.append(box);
      over(box);
    });
})();
