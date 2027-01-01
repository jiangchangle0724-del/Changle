/** Looking into it: what can take a press's click away on an iPhone? Each trial presses a button of our own on the demo's home, while one thing happens under the finger. */
const SETUP = `(async () => {
  const b = document.createElement("button"); b.id = "try"; b.textContent = "试"; b.type = "button";
  Object.assign(b.style, { position: "fixed", left: "20px", top: "210px", width: "120px", height: "60px", zIndex: 99999, background: "#fc6" });
  document.body.append(b);
  const other = document.createElement("button"); other.id = "other"; other.textContent = "别的"; other.type = "button"; other.addEventListener("click", () => {});
  Object.assign(other.style, { position: "fixed", left: "200px", top: "210px", width: "120px", height: "60px", zIndex: 99999, display: "none" });
  document.body.append(other);
  const files = document.querySelector("script[data-screens]").dataset.screens.split(" ").filter((f) => f.endsWith(".css"));
  const url = (n) => "/assets/" + files[n % files.length] + "?n=" + n;
  let n = 0, seen = [], t0 = 0, doing = null;
  for (const what of ["touchstart", "pointerdown", "touchend", "touchcancel", "pointerup", "pointercancel", "mouseover", "mousemove", "mousedown", "mouseup", "click"])
    addEventListener(what, (e) => { if (e.target === b) seen.push(what + " " + Math.round(performance.now() - t0)); }, { capture: true, passive: true });
  const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
  const acts = {
    nothing: () => {},
    link: () => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = url(n); l.onload = () => seen.push("sheet in " + Math.round(performance.now() - t0)); document.head.append(l); },
    style: () => { const s = document.createElement("style"); s.textContent = ".zz" + n + "{color:red}"; document.head.append(s); seen.push("style in " + Math.round(performance.now() - t0)); },
    shown: () => { other.style.display = ""; seen.push("shown " + Math.round(performance.now() - t0)); },
  };
  b.addEventListener("pointerdown", () => {
    const [kind, ms] = doing; t0 = performance.now(); seen = ["pointerdown 0"];
    if (kind === "busy") return busy(ms);
    if (kind === "busy later") return void requestAnimationFrame(() => busy(ms));
    if (kind === "nothing") return;
    const look = () => performance.now() - t0 >= ms ? acts[kind]() : requestAnimationFrame(look);
    look();
  }, true);
  window.trial = async (kind, ms) => {
    n++; other.style.display = "none"; doing = [kind, ms]; seen = [];
    if (kind === "link") await new Promise((ok) => { const l = document.createElement("link"); l.rel = "preload"; l.as = "style"; l.href = url(n); l.onload = l.onerror = ok; document.head.append(l); });
    return 1;
  };
  window.told = () => seen;
  return 1;
})()`;
export default async (h) => {
  await h.open("/demo", { lang: "zh", store: { "moneylens.lang": "zh" } });
  await h.seen("h1[data-home]", 60000);
  await h.wait(6000);
  await h.calm(20000);
  await h.js(SETUP);
  const all = [];
  for (let k = 0; k < 4; k++) all.push(["nothing", 0]);
  for (const ms of [0, 20, 40, 55, 62, 68, 75, 85, 100, 130]) all.push(["link", ms], ["link", ms]);
  for (const ms of [0, 40, 62, 68, 75, 90]) all.push(["style", ms]);
  for (const ms of [0, 20, 40, 60, 68, 75, 90, 120]) all.push(["shown", ms]);
  for (const ms of [60, 120, 250, 500, 900]) all.push(["busy", ms], ["busy later", ms]);
  for (let k = 0; k < 2; k++) all.push(["nothing", 0]);
  let lost = 0;
  for (const [kind, ms] of all) {
    await h.js(`window.trial(${JSON.stringify(kind)}, ${ms})`);
    try { await h.tap("#try"); } catch (e) { h.say("no tap:", String(e.message).slice(0, 120)); }
    await h.wait(900);
    const seen = await h.js("window.told()");
    const click = seen.some((x) => x.startsWith("click"));
    if (!click) lost++;
    h.say(click ? "click" : "LOST ", kind, ms, "·", seen.filter((x) => !/^(mouseover|mousedown|mouseup)/.test(x)).join(", "));
  }
  h.check(true, `tried ${all.length}, lost ${lost}`);
};
