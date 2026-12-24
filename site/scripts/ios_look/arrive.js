/** What came when, in the iPhone simulator (scripts/ios_scenes.mjs, drive: "arrive"): the first picture, the app, and every file they waited for. */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "arrive") return;
  const at = () => Math.round(performance.now());
  const marks = [];
  const seen = new Set();
  let came = 0;
  const box = document.createElement("pre");
  const say = () => {
    const files = performance.getEntriesByType("resource").sort((a, b) => a.startTime - b.startTime);
    const nav = performance.getEntriesByType("navigation")[0];
    const line = (r) => `${r.name.split("/").pop().replace(/-[\w-]{8}\./, ".").slice(0, 24)} ${r.initiatorType.slice(0, 6)} ${Math.round(r.startTime)} ${Math.round(r.responseStart)} ${Math.round(r.responseEnd)}`;
    box.textContent = [
      `${location.port}${location.search} now ${at()}`,
      `page asked ${Math.round(nav.requestStart)} first byte ${Math.round(nav.responseStart)} end ${Math.round(nav.responseEnd)} interactive ${Math.round(nav.domInteractive)} dcl ${Math.round(nav.domContentLoadedEventEnd)} load ${Math.round(nav.loadEventEnd)}`,
      ...marks,
      `sw ${navigator.serviceWorker?.controller ? "yes" : "no"}; ${files.length} files: asked, first byte, end`,
      ...files.filter((r) => /assets\/.*\.(js|css)|\.html|\/api\//.test(r.name) || r.responseEnd - r.startTime > 900).map(line),
    ].join("\n");
    if (box.isConnected) return;
    box.style.cssText = "position:fixed;inset:0;z-index:99999;margin:0;padding:56px 6px 6px;border:0;width:auto;height:auto;max-width:none;max-height:none;font:6.6px/1.2 ui-monospace,monospace;white-space:pre-wrap;columns:2;column-gap:6px;background:#000e;color:#8f8";
    box.popover = "manual";
    document.body.append(box);
    box.showPopover();
  };
  const look = () => {
    for (const [what, where] of [["first picture", "#shell .solo-hello"], ["something in root", "#root > *"], ["skeleton", "#root .game-loading"], ["app", "#root .solo-hello"]])
      if (!seen.has(what) && document.querySelector(where)) seen.add(what), marks.push(`${what} ${at()}`);
    if (!came && seen.has("app")) came = performance.now();
    if (!seen.has("gone") && came && !document.querySelector("#shell")) seen.add("gone"), marks.push(`first picture gone ${at()}`);
    requestAnimationFrame(look);
  };
  marks.push(`this script ${at()}, sw ${navigator.serviceWorker?.controller ? "yes" : "no"}`);
  look();
  // (what is said on the page once the app is there; and what it still waits for, if it takes very long)
  const watch = setInterval(() => {
    if (came && performance.now() - came > 1500) return say(), clearInterval(watch);
    if (performance.now() > 36000) say();
  }, 1000);
})();
