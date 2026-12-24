/** What came when, in the iPhone simulator (scripts/ios_scenes.mjs, drive: "arrive"): the first picture, the app, and every file they waited for. */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "arrive") return;
  const at = () => Math.round(performance.now());
  const marks = [`this script ${at()}`];
  const seen = new Set();
  const look = () => {
    for (const [what, where] of [["first picture", "#shell .solo-hello"], ["skeleton", "#root .game-loading"], ["app", "#root .solo-hello"], ["button is the app's", "#root .game-actions .btn-primary"]])
      if (!seen.has(what) && document.querySelector(where)) seen.add(what), marks.push(`${what} ${at()}`);
    if (!seen.has("gone") && seen.has("app") && !document.querySelector("#shell")) seen.add("gone"), marks.push(`first picture gone ${at()}`);
    requestAnimationFrame(look);
  };
  look();
  addEventListener("load", () => marks.push(`load ${at()}`));
  setTimeout(() => {
    const files = performance.getEntriesByType("resource").sort((a, b) => a.responseEnd - b.responseEnd);
    const line = (r) => `${r.name.split("/").pop().replace(/-[\w-]{8}\./, ".").slice(0, 26)} ${r.initiatorType.slice(0, 6)} ${Math.round(r.startTime)} ${Math.round(r.responseStart)} ${Math.round(r.responseEnd)}`;
    const box = document.createElement("pre");
    box.style.cssText = "position:fixed;inset:0;z-index:99999;margin:0;padding:56px 6px 6px;font:7px/1.22 ui-monospace,monospace;white-space:pre-wrap;columns:2;column-gap:6px;background:#000e;color:#8f8";
    box.textContent = [...marks, `sw ${navigator.serviceWorker?.controller ? "yes" : "no"}; ${files.length} files: start, first byte, end`, ...files.filter((r) => /\.(js|css|html)/.test(r.name) || r.responseEnd - r.startTime > 900).map(line)].join("\n");
    box.popover = "manual";
    document.body.append(box);
    box.showPopover();
  }, 34000);
})();
