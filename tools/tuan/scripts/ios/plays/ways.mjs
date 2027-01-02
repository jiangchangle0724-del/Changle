/**
 * What an iPhone does with each way of handing something over (T233, T236, T239): a page printed, a day for the calendar.
 * In Safari, and in the app on its home screen, which has no downloads and no tabs. Nothing of ours is under it but the
 * server: one button for each way on an empty page, pressed by the finger, and a picture of what came up.
 *
 *   bash scripts/ios/hand.sh ways
 */
const LEADER = "test-session-leader-000000";

export default async (h) => {
  const made = JSON.parse(process.env.MADE);
  const buy = `/tuan/my/t/${made.group}`;
  const ics = made.ics;

  /** an empty page with one button; `act` is what it does, `also` what else is on the page */
  const button = (words, act, also = "") =>
    h.js(`(() => {
      for (const one of document.querySelectorAll("link[rel=stylesheet], style")) one.remove();
      document.body.innerHTML = ${JSON.stringify(also)} + '<p style="height:260px"></p><button id="x" style="display:block;margin:0 auto;padding:24px 40px;font:600 20px system-ui">' + ${JSON.stringify(words)} + '</button>';
      document.querySelector("#x").onclick = () => { ${act} };
      return 1;
    })()`);
  const link = (words, attrs) =>
    h.js(`(() => {
      for (const one of document.querySelectorAll("link[rel=stylesheet], style")) one.remove();
      document.body.innerHTML = '<p style="height:260px"></p><a id="x" style="display:block;margin:0 auto;width:220px;padding:24px;font:600 20px system-ui;background:#ddd;text-align:center" ' + ${JSON.stringify(attrs)} + '>' + ${JSON.stringify(words)} + '</a>';
      return 1;
    })()`);
  const way = async (name, what, wait = 7000, x = 37, y = 100) => {
    h.say(`-- ${name}`);
    try {
      await what();
      await h.tap("#x");
      await h.wait(wait);
      await h.shot(name);
      h.say("the page:", await h.js("location.pathname + ' ' + document.visibilityState + ' ' + (window.said ?? '')").catch((e) => String(e).split("\n")[0]));
      await h.glass({ do: "tap", x, y });
      await h.wait(2500);
      await h.shot(`${name}-after`);
    } catch (e) {
      h.say(`${name} stopped: ${String(e).split("\n")[0]}`);
      await h.shot(`${name}-stopped`).catch(() => {});
    }
  };
  const PAPER = `<style>.paper{display:none} @media print { body > :not(.paper) { display:none } .paper { display:block } }</style><div class="paper"><h1>On paper</h1><p>One line of it</p></div>`;

  for (const where of ["safari", "app"]) {
    if (where === "safari") await h.open("/tuan/my");
    else await h.app("温村好物商家");
    await h.wait(2000);
    await h.js(`(localStorage.setItem("changle.session", "${LEADER}"), localStorage.setItem("tuan.lang", "zh"), 1)`);
    h.say(`==== ${where}: standalone`, await h.js("String(navigator.standalone)"), "pointer fine", await h.js(`String(matchMedia("(pointer: fine)").matches)`), "canShare ics", await h.js(`String(navigator.canShare?.({ files: [new File(["BEGIN:VCALENDAR"], "a.ics", { type: "text/calendar" })] }))`));
    // a page printed: as it is, and with something on it that's only for the paper
    await way(`${where}-print-plain`, () => button("print", "window.print()", "<h1>As it is on the screen</h1>"));
    await way(`${where}-print-paper`, () => button("print the paper", "window.print()", PAPER));
    // …and the paper put there by the press itself: printed at once, a little later, and seen on the screen meanwhile
    const put = `const paper = document.createElement("div"); paper.className = "paper"; paper.innerHTML = "<h1>On paper</h1><p>One line of it</p>"; document.body.appendChild(paper);`;
    const only = `<style>.paper{display:none} @media print { body > :not(.paper) { display:none } .paper { display:block } }</style>`;
    await way(`${where}-print-put`, () => button("put there and printed", `${put} window.print()`, only));
    await way(`${where}-print-later`, () => button("put there, printed later", `${put} setTimeout(() => window.print(), 400)`, only));
    await way(`${where}-print-seen`, () => button("seen as it's printed", `${put} for (const one of document.body.children) one.hidden = one !== paper; window.print()`));
    // a day for the calendar
    await way(`${where}-ics-link`, () => link("a link to it", `href="${ics}"`));
    await way(`${where}-ics-blank`, () => link("in a tab of its own", `href="${ics}" target="_blank"`), 9000);
    await way(`${where}-ics-share`, () => button("by the sheet", `fetch("${ics}").then((r) => r.text()).then((words) => navigator.share({ files: [new File([words], "pickup.ics", { type: "text/calendar" })] })).then(() => { window.said = "shared"; }, (e) => { window.said = String(e); })`));
  }

  // the real one, and what the page is told meanwhile
  h.say("-- the list itself");
  await h.js(`(setTimeout(() => location.assign(${JSON.stringify(buy)}), 0), 1)`).catch(() => {});
  await h.wait(1500);
  await h.until(`location.pathname === ${JSON.stringify(buy)} && document.readyState === "complete" && !document.querySelector(".skeleton")`, 20000);
  await h.wait(1500);
  const press = async (words) => {
    await h.js(`(() => { document.querySelector("[data-press]")?.removeAttribute("data-press"); [...document.querySelectorAll("a, button")].filter((one) => one.checkVisibility() && !one.disabled && ${words}.test(one.textContent)).at(-1)?.setAttribute("data-press", "1"); return 1; })()`);
    await h.tap("[data-press]");
    await h.wait(1500);
  };
  await press(/更多工具/);
  await press(/分拣单/);
  await h.js(`(() => {
    const from = performance.now(), said = (window.saw = []);
    const say = (what) => said.push(Math.round(performance.now() - from) + " " + what + " | paper " + document.querySelectorAll("body > .paper").length + " data-paper " + ("paper" in document.documentElement.dataset) + " " + innerWidth + "x" + innerHeight + " " + (document.querySelector(".paper") ? getComputedStyle(document.querySelector(".paper")).display + " " + document.querySelector(".paper").getBoundingClientRect().height : ""));
    for (const one of ["beforeprint", "afterprint", "resize", "blur", "focus", "pagehide"]) addEventListener(one, () => say(one));
    document.addEventListener("visibilitychange", () => say(document.visibilityState));
    matchMedia("print").addEventListener("change", (e) => say("print " + e.matches));
    new MutationObserver((all) => { for (const one of all) for (const node of [...one.addedNodes, ...one.removedNodes]) say((one.addedNodes.length ? "+" : "-") + node.nodeName + "." + node.className); }).observe(document.body, { childList: true });
    const print = window.print.bind(window);
    window.print = () => { say("print()"); print(); say("…back"); };
    return 1;
  })()`);
  await press(/^打印$/);
  await h.wait(8000);
  await h.shot("list");
  for (const line of await h.js("window.saw")) h.say("  ", line);
  await h.glass({ do: "tap", x: 37, y: 100 });
  await h.wait(2500);
  await h.shot("list-after");
  for (const line of (await h.js("window.saw")).slice(-4)) h.say("  ", line);
};
