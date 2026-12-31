/**
 * A game of 林波舞 on one phone that plays itself in the iPhone simulator, which has no fingers and lies on
 * no chest (scripts/ios_scenes.mjs, its limbo-video scene): two people at one bar, one under it, one over
 * backwards; the champion; and the best of it made into a film by Safari itself, played, and measured. While it
 * goes on, how many pictures a second in the corner. At the end a page with nothing on it but what the film
 * turned out to be and three of its pictures, or why there is none and what Safari's encoder does by itself
 * (a page that goes on drawing keeps the runner's Mac from taking the photograph).
 */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "limbo") {
    // (Safari opened the page again by itself, as it does with one it had to close: what had been said up to then)
    const before = localStorage.getItem("ios.limbo");
    if (before) document.documentElement.append(Object.assign(document.createElement("output"), { textContent: `SAFARI CLOSED THE PAGE after:\n${before}`, style: "position:fixed;inset:60px 0 auto;z-index:99999;font:700 12px/1.3 ui-monospace,monospace;color:#ffb0b0;background:#000c;white-space:pre-wrap" }));
    return;
  }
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
    localStorage.setItem("ios.limbo", words);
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

  /** What Safari's own encoder makes of thirty plain pictures, with nothing of ours in between. */
  const probe = async (codec, width, height, more) => {
    const cv = Object.assign(document.createElement("canvas"), { width, height });
    const c = cv.getContext("2d");
    const t = performance.now();
    let out = 0;
    let bytes = 0;
    let bad = "";
    const enc = new VideoEncoder({ output: (x) => (out++, (bytes += x.byteLength)), error: (e) => (bad ||= String(e)) });
    try {
      enc.configure({ codec, width, height, bitrate: 3_600_000, framerate: 30, avc: { format: "avc" }, ...more });
      for (let i = 0; i < 30 && !bad; i++) {
        c.fillStyle = `hsl(${i * 12} 80% 50%)`;
        c.fillRect(0, 0, width, height);
        const f = new VideoFrame(cv, { timestamp: (i * 1e6) / 30, duration: 1e6 / 30 });
        enc.encode(f, { keyFrame: i === 0 });
        f.close();
        for (const t0 = performance.now(); enc.encodeQueueSize > 3 && performance.now() - t0 < 8000; ) await wait(10);
        if (enc.encodeQueueSize > 3) bad = `takes no more after ${i}`;
      }
      if (!bad) await Promise.race([enc.flush(), wait(8000).then(() => (bad ||= "never ends"))]);
      enc.close();
    } catch (e) {
      bad ||= String(e);
    }
    return `${codec} ${width}x${height}${more ? ` ${Object.values(more)}` : ""}: ${out} of 30, ${Math.round(bytes / 1000)} KB, ${Math.round(performance.now() - t)} ms${bad && ` ${bad}`}`;
  };
  /** When each packet of two seconds of a tone is to be heard, as Safari's own encoder says it (on Linux it says the same of all of them: src/film/pieces.ts). */
  const packets = async () => {
    if (typeof AudioEncoder !== "function") return "no AudioEncoder";
    const times = [];
    let bad = "";
    try {
      const enc = new AudioEncoder({ output: (x) => times.push(x.timestamp), error: (e) => (bad ||= String(e)) });
      enc.configure({ codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 });
      const n = 96000;
      const data = Float32Array.from({ length: n * 2 }, (_, i) => Math.sin((i % n) / 20) * 0.3);
      enc.encode(new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: 0, data }));
      await Promise.race([enc.flush(), wait(8000).then(() => (bad ||= "never ends"))]);
      enc.close();
    } catch (e) {
      bad ||= String(e);
    }
    return `two seconds of sound at once: ${times.length} packets at ${new Set(times).size} different times${bad && ` ${bad}`}`;
  };
  /** The film as Safari shows it, at three moments. */
  const seen = async (v) => {
    const pics = [];
    v.pause();
    for (const part of [0.05, 0.5, 0.97]) {
      const there = new Promise((ok) => v.addEventListener("seeked", ok, { once: true }));
      v.currentTime = v.duration * part;
      await Promise.race([there, wait(8000)]);
      await wait(300);
      const cv = Object.assign(document.createElement("canvas"), { width: 270, height: 480 });
      cv.getContext("2d").drawImage(v, 0, 0, 270, 480);
      pics.push(cv.toDataURL("image/jpeg", 0.8));
    }
    return pics;
  };
  /** Off to a page that draws nothing. */
  const leave = (pics) => {
    const said = [...log, ...(window.iosErrors ?? [])].join("\n").replace(/[&<]/g, (x) => (x === "&" ? "&amp;" : "&lt;"));
    const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0;padding:64px 10px;background:#0f0b21;color:#7dffb0;font:700 12px/1.35 ui-monospace,monospace"><pre style="margin:0 0 10px;font:inherit;white-space:pre-wrap;overflow-wrap:anywhere">${said}</pre>${pics.map((p) => `<img src="${p}" style="width:32%;margin-right:1%">`).join("")}`;
    location.replace(URL.createObjectURL(new Blob([page], { type: "text/html" })));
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
    step = "champion";
    await until(() => $(".lb-board"), 90000);
    await wait(1500);
    log.push(`game over after ${(performance.now() / 1000).toFixed(0)}s, ${$(".lbs").className}`);
    step = "the sound's packets";
    log.push(await packets());
    step = "making the film";
    const t = performance.now();
    const took = () => ((performance.now() - t) / 1000).toFixed(0);
    $(".lb-keep").click();
    await until(() => $(".lb-film-wait"), 20000);
    // how it gets on: when it came to each tenth
    const tenths = [];
    let v = null;
    while (!(v = $(".lb-film video") ?? ($(".lb-film-none") && "none")) && performance.now() - t < 240000) {
      const now = Math.floor(Number($(".lb-film-wait")?.getAttribute("aria-valuenow") ?? 0) / 10);
      if (now >= tenths.length) while (tenths.length <= now) tenths.push(took());
      await wait(100);
    }
    log.push(`0, 10, 20…% after ${tenths.join(" ")} s`);
    if (!v || v === "none") {
      log.push(v ? `NO FILM after ${took()}s: ${$(".lb-film-none").dataset.why}` : `STILL AT IT after ${took()}s: ${$(".lb-film-wait")?.textContent}`);
      for (const [codec, w, h, more] of [["avc1.42401f", 720, 1280], ["avc1.424028", 1080, 1920], ["avc1.42401f", 720, 1280, { latencyMode: "realtime" }], ["avc1.64001f", 720, 1280]]) {
        step = `asking for ${codec}`;
        log.push(await probe(codec, w, h, more));
      }
      return leave([]);
    }
    step = "looking at the film";
    log.push(`made in ${took()}s`);
    const shows = await until(() => v.readyState >= 2, 15000).catch(() => false);
    if (!shows) log.push(`the player shows nothing: ready ${v.readyState}, ${v.error ? `error ${v.error.code} ${v.error.message}` : "no error"}`);
    const bytes = new Uint8Array(await (await fetch(v.src)).arrayBuffer());
    // (the codecs' names stand in the file as four letters each)
    const has = (four) => {
      const c = [...four].map((x) => x.charCodeAt(0));
      for (let i = 0; i < bytes.length - 4; i++) if (c.every((x, k) => bytes[i + k] === x)) return true;
      return false;
    };
    log.push(`film ${v.videoWidth}x${v.videoHeight}, ${v.duration.toFixed(1)}s, ${(bytes.length / 1e6).toFixed(1)} MB, ${["avc1", "hvc1", "vp09", "av01", "mp4a", "Opus"].filter(has).join(" ")}`);
    log.push(`writes AAC itself: ${typeof AudioEncoder === "function" ? (await AudioEncoder.isConfigSupported({ codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }).catch(() => ({}))).supported : "no AudioEncoder"}`);
    const mix = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes.buffer.slice(0)).catch((e) => String(e));
    log.push(typeof mix === "string" ? `sound: ${mix}` : `sound ${mix.duration.toFixed(1)}s, loudest ${Math.max(...mix.getChannelData(0).filter((_, i) => i % 7 === 0)).toFixed(2)}`);
    log.push(`shares it: ${navigator.canShare?.({ files: [new File([bytes], "a.mp4", { type: "video/mp4" })] })}`);
    v.muted = true;
    const from0 = v.currentTime;
    await v.play().catch((e) => log.push(`play: ${e}`));
    await wait(1500);
    log.push(`plays: ${!v.paused} from ${from0.toFixed(1)} to ${v.currentTime.toFixed(1)}s`);
    leave(shows ? await seen(v) : []);
  };
  play()
    .catch((e) => {
      log.push(`STOPPED ${e.message ?? e}`);
      leave([]);
    })
    .finally(() => {
      done = true;
      speak([...log, ...(window.iosErrors ?? [])].join("\n"));
    });
})();
