/**
 * A game of 林波舞 on one phone that plays itself in the iPhone simulator, which has no fingers and lies on
 * no chest (scripts/ios_scenes.mjs, its limbo-video scene): three people under two bars, one of them over
 * backwards, one a little short; the champion; and the best of it made into a film by Safari itself, played,
 * and measured. In the corner: how many pictures a second, and at the end what the film turned out to be.
 */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "limbo") return;
  sessionStorage.removeItem("ios.drive");
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const until = async (f, ms = 20000) => {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const v = f();
      if (v) return v;
      await wait(60);
    }
    throw new Error(`${step}: waited for ${f}`);
  };
  const say = document.createElement("output");
  say.style.cssText = "position:fixed;left:6px;top:46px;z-index:99999;font:700 11px/1.25 ui-monospace,monospace;color:#7dffb0;background:#000a;pointer-events:none;white-space:pre-wrap;max-width:96vw";
  document.documentElement.append(say);
  // (a sheet is in the top layer, over everything on the page: what is said goes in there with it)
  const speak = (words) => {
    const at = $("dialog[open]") ?? document.documentElement;
    if (say.parentNode !== at) at.append(say);
    say.textContent = words;
  };
  let step = "";
  let n = 0;
  let worst = 0;
  let last = 0;
  let from = 0;
  const log = [];
  let done = false;
  const tick = (now) => {
    if (last) worst = Math.max(worst, now - last);
    last = now;
    n++;
    if (now - from > 1000) {
      if (!done) speak([...log, `${Math.round((n * 1000) / (now - from))}fps worst ${Math.round(worst)}ms ${step} ${$(".lb-film-wait")?.textContent ?? ""}`].join("\n"));
      n = worst = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // ---- the sensor: a phone held upright, or tipped back this far
  let lean = 0;
  if (window.DeviceOrientationEvent) DeviceOrientationEvent.requestPermission = async () => "granted";
  if (window.DeviceMotionEvent) DeviceMotionEvent.requestPermission = async () => "granted";
  setInterval(() => {
    const e = new Event("deviceorientation");
    for (const [k, v] of Object.entries({ beta: 90 - lean, gamma: 0 })) Object.defineProperty(e, k, { value: v });
    dispatchEvent(e);
  }, 40);

  const button = (re) => $$("button").find((b) => re.test(b.textContent) && !b.disabled && b.getClientRects().length);
  const press = async (re, ms) => (await until(() => button(re), ms)).click();
  /** Somebody's turn: down to `deg` in about a second, and up again when it's over. */
  const turn = async (who, deg) => {
    step = `${who} ${deg}°`;
    await press(/^准备好了$/, 40000);
    await until(() => $(".lb .gauge"), 40000);
    for (let i = 1; i <= 14; i++) {
      lean = deg * (i / 14) ** 1.3;
      await wait(75);
    }
    await until(() => $(".lb-verdict"), 60000);
    await wait(500);
    lean = 0;
    await wait(1500);
    await press(/下一个|这一杆结束/);
    await wait(900);
    // (a drink card in the way goes first)
    const pay = $(".stamp-layer .stamp-foot button");
    if (pay) {
      await wait(1200);
      pay.click();
      await wait(900);
    }
  };

  const play = async () => {
    // (the runner's Mac is slow to get three.js going the first time)
    await until(() => $(".lbs.is-up"), 120000);
    log.push(`stage up after ${(performance.now() / 1000).toFixed(1)}s, ${$(".lbs").className}`);
    step = "setup";
    await wait(2500);
    await press(/放音乐，开始/);
    await until(() => $(".lb[data-phase=ready]"), 40000);
    await wait(2600);
    await turn("a pass", 24);
    await turn("a fall", 48);
    await turn("a pass", 25);
    await turn("the deepest", 34);
    await turn("a little short", 26);
    step = "champion";
    await until(() => $(".lb-board"), 60000);
    await wait(1500);
    step = "making the film";
    const t = performance.now();
    $(".lb-keep").click();
    await until(() => $(".lb-film-wait"), 20000);
    const v = await until(() => $(".lb-film video") ?? ($(".lb-film-none") && "none"), 240000);
    const took = (performance.now() - t) / 1000;
    if (v === "none") return log.push(`NO FILM after ${took.toFixed(1)}s: ${$(".lb-film-none").textContent}`);
    await until(() => v.readyState >= 2, 10000);
    const bytes = new Uint8Array(await (await fetch(v.src)).arrayBuffer());
    // (the codecs' names stand in the file as four letters each)
    const has = (four) => {
      const c = [...four].map((x) => x.charCodeAt(0));
      for (let i = 0; i < bytes.length - 4; i++) if (c.every((x, k) => bytes[i + k] === x)) return true;
      return false;
    };
    log.length = 1;
    log.push(`film ${v.videoWidth}x${v.videoHeight}, ${v.duration.toFixed(1)}s, ${(bytes.length / 1e6).toFixed(1)} MB, made in ${took.toFixed(1)}s`);
    log.push(["avc1", "hvc1", "vp09", "av01", "mp4a", "Opus"].filter(has).join(" "));
    log.push(`writes AAC itself: ${typeof AudioEncoder === "function" ? (await AudioEncoder.isConfigSupported({ codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }).catch(() => ({}))).supported : "no AudioEncoder"}`);
    const mix = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes.buffer.slice(0)).catch((e) => String(e));
    log.push(typeof mix === "string" ? `sound: ${mix}` : `sound ${mix.duration.toFixed(1)}s, loudest ${Math.max(...mix.getChannelData(0).filter((_, i) => i % 7 === 0)).toFixed(2)}`);
    log.push(`shares it: ${navigator.canShare?.({ files: [new File([bytes], "a.mp4", { type: "video/mp4" })] })}`);
    v.muted = true;
    await v.play().catch((e) => log.push(`play: ${e}`));
    await wait(900);
    log.push(`plays: ${!v.paused} at ${v.currentTime.toFixed(1)}s`);
  };
  play()
    .catch((e) => log.push(`STOPPED ${e.message ?? e}`))
    .finally(() => {
      done = true;
      speak([...log, ...(window.iosErrors ?? [])].join("\n"));
    });
})();
