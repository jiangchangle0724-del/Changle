// (experiment) one thing changed about the page, and what happens in it, noted
(() => {
  const x = new URLSearchParams(location.search).get("x") ?? location.pathname.slice(-1);
  try {
    localStorage.setItem("when.k.__CODE__", "__KEY__");
    localStorage.setItem("when.name", "小美");
    localStorage.setItem("when.lang", "zh");
  } catch {}
  const lines = [];
  const tell = (what) => lines.push(`x${x} ${Math.round(performance.now())} ${what}`);
  setInterval(() => lines.length && fetch("/__log", { method: "POST", body: `${lines.splice(0).join("\n")}\n` }), 800);
  const name = (el) => (el instanceof Element ? el.tagName.toLowerCase() + (el.classList[0] ? `.${el.classList[0]}` : "") : (el?.nodeName ?? "window"));
  for (const what of ["pointerdown", "pointerup", "pointercancel", "touchstart", "touchend", "touchcancel", "contextmenu", "selectstart", "click", "focusin", "focusout", "beforeinput", "input"])
    addEventListener(what, (e) => tell(`${what} ${name(e.target)} ${e.inputType ?? ""}`), true);
  addEventListener("paste", (e) => tell(`paste types ${[...(e.clipboardData?.types ?? [])].join(",")} text ${JSON.stringify(e.clipboardData?.getData("text"))} uri ${JSON.stringify(e.clipboardData?.getData("text/uri-list"))}`), true);
  addEventListener("scroll", (e) => tell(`scroll ${name(e.target)} ${Math.round(scrollY)}`), true);
  const v = window.visualViewport;
  for (const what of ["resize", "scroll"]) v.addEventListener(what, () => tell(`seen ${what} ${Math.round(v.height)} from ${Math.round(v.offsetTop)}, page ${Math.round(v.pageTop)}, inner ${innerHeight}`));
  let was = "";
  setInterval(() => {
    const [s, f] = [document.querySelector(".sheet"), document.querySelector(".sheet input")];
    const r = s?.getBoundingClientRect();
    const c = s && getComputedStyle(s);
    const is = s ? `sheet ${Math.round(r.top)}–${Math.round(r.bottom)} opacity ${c.opacity} ${c.visibility} ${c.transform} · ${document.getAnimations().length} moving · keys ${document.documentElement.style.getPropertyValue("--keys")} · value ${JSON.stringify(f?.value)}` : "no sheet";
    if (is !== was) tell((was = is));
  }, 1000);
  const css = {
    1: ".sheet-body { overflow: visible !important; }",
    2: "html.has-sheet, html.has-sheet body { overflow: visible !important; }",
    3: ".scrim { position: absolute !important; bottom: auto !important; height: 100vh; }",
    4: "* { -webkit-user-select: auto !important; user-select: auto !important; -webkit-touch-callout: default !important; }",
    6: ".sheet::after, .scrim-dim { display: none !important; }",
    7: "* { touch-action: auto !important; }",
    8: ".sheet { will-change: transform; }",
    9: ".sheet-body { -webkit-overflow-scrolling: auto !important; } input { -webkit-appearance: none; }",
  }[x];
  if (css) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [sheet];
  }
  if (x === "5") Element.prototype.animate = undefined;
})();
