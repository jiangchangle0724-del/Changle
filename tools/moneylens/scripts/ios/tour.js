// The demo goes through itself (serve.mjs slips this into its page): /demo?tour=zh, or en; &slow=3 on a slow machine. On
// every screen it stands still for a picture and looks for what Safari does its own way: an amount cut in two at the end
// of a line, a mark at the start of one, a field the phone zooms into, words past their box, a page wider than the phone.
// &letters=165: as somebody sees it whose phone's letters are that much larger.
(() => {
  const asked = new URLSearchParams(location.search), lang = asked.get("tour"), slow = Number(asked.get("slow") ?? 1);
  if (!lang) return;
  localStorage.setItem("moneylens.lang", lang);
  if (asked.get("letters")) document.documentElement.style.fontSize = `${Number(asked.get("letters"))}%`;
  const notes = [], say = (zh, en) => (lang === "zh" ? zh : en);
  let at = "start";
  const note = (what, where) => { if (!notes.some((n) => n.what === what && n.where === where)) notes.push({ at, what, where }); };
  // (a size that changed while sizes were being told is told with the next picture: the browser says so as an error)
  addEventListener("error", (e) => { if (!/^ResizeObserver loop/.test(e.message)) note("an error", String(e.message)); });
  addEventListener("unhandledrejection", (e) => note("an error", String(e.reason)));
  // (how long each picture of a flower took while one moved, on every screen: what a phone will do no worse than)
  const pace = {};
  let before = 0;
  requestAnimationFrame(function count(now) {
    if (before && document.querySelector("canvas[data-moving]")) (pace[at] ??= []).push(Math.round(now - before));
    before = now;
    requestAnimationFrame(count);
  });
  const paces = () => Object.fromEntries(Object.entries(pace).map(([where, took]) => [where, { frames: took.length, middle: [...took].sort((a, b) => a - b)[took.length >> 1], longest: Math.max(...took) }]));
  const pause = (ms) => new Promise((done) => setTimeout(done, ms * slow));
  const until = async (find, what) => {
    for (let i = 0; i < 80; i++) { const found = find(); if (found) return found; await pause(100); }
    throw new Error(`no ${what}`);
  };

  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.opacity !== "0" && !e.closest(".sr-only, [hidden], svg"); };
  function look() {
    const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = text.nextNode()); ) {
      const e = n.parentElement;
      if (!e || !n.data.trim() || !seen(e)) continue;
      const boxes = (from, to) => { const r = document.createRange(); r.setStart(n, from); r.setEnd(n, to); return [...r.getClientRects()].filter((box) => box.width > 0); };
      const near = e.closest("p, li, button, h1, h2, h3, dd, td") ?? e, words = near.textContent.trim().slice(0, 60);
      for (const m of n.data.matchAll(/[+−-]?(?:US|CA)?[$€£¥][\d,]+(?:\.\d+)?|\d[\d,]*\.\d+|\d{2,}%?/g)) if (new Set(boxes(m.index, m.index + m[0].length).map((box) => Math.round(box.top / 6))).size > 1) note("an amount cut in two", `${m[0]}: ${words}`);
      for (const m of n.data.matchAll(/[，。；：、！？）」]/g)) {
        const [mark] = boxes(m.index, m.index + 1);
        if (!mark) continue;
        const before = m.index > 0 ? boxes(m.index - 1, m.index).at(-1) : [...(n.previousSibling ?? e.previousSibling)?.parentElement?.getClientRects() ?? []].length && n.previousSibling ? (() => { const r = document.createRange(); r.selectNodeContents(n.previousSibling); return [...r.getClientRects()].at(-1); })() : null;
        if (before && mark.top - before.top > mark.height * 0.6 && mark.left <= before.left) note("a mark at the start of a line", words);
      }
    }
    for (const e of document.querySelectorAll("input:not([type=hidden], [type=file], [type=checkbox], [type=radio]), select, textarea")) if (seen(e) && parseFloat(getComputedStyle(e).fontSize) < 16) note("a field the phone zooms into", e.outerHTML.slice(0, 80));
    const on = document.activeElement;
    if (/^H\d$/.test(on?.tagName) && getComputedStyle(on).outlineStyle !== "none") note("a ring round a heading", on.textContent.trim().slice(0, 60));
    if (document.documentElement.scrollWidth > innerWidth + 1) note("a page wider than the phone", `${document.documentElement.scrollWidth} in ${innerWidth}`);
    for (const e of document.querySelectorAll("main *, header *, nav *, dialog *")) { const s = getComputedStyle(e); if (!e.children.length && e.textContent.trim() && seen(e) && s.overflow === "visible" && s.display !== "inline" && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 6) note("words past their box", `${e.textContent.trim().slice(0, 40)} .${e.className}`); }
  }
  const picture = async (name) => { at = name; await pause(900); look(); await fetch(`/__picture?name=${lang}-${name}`).catch(() => {}); };

  const shown = (list) => [...document.querySelectorAll(list)].filter(seen);
  const holding = (list, words) => shown(list).find((e) => e.textContent.trim().includes(words));
  const press = async (list, words) => { (await until(() => holding(list, words), words)).click(); await pause(700); };
  const tab = (zh, en) => press("nav button, nav a, .tabs button, .tabs a", say(zh, en));
  const row = (zh, en) => press("main button, main a", say(zh, en));
  const down = async (much = 0.8) => { scrollBy({ top: innerHeight * much, behavior: "instant" }); await pause(900); };
  const step = async (name, go) => { at = name; try { await go(); } catch (e) { note("could not go on", String(e.message ?? e)); await picture(`${name}-stuck`); } };
  const choose = async (...files) => { const list = new DataTransfer(), field = await until(() => document.querySelector("#statement-file"), "file field"); for (const f of files) list.items.add(f); field.files = list.files; field.dispatchEvent(new Event("change", { bubbles: true })); };
  const csv = (name, month) => new File([`Date,Description,Amount\n2026-${month}-01,WILLOW CORNER 4500123456789012 STORE 12 VANCOUVER BC,-12.34\n2026-${month}-03,WILLOW NOOK,-6.25\n2026-${month}-04,TIM HORTONS #12,-4.50\n2026-${month}-09,PAYMENT - THANK YOU,200.00\n`], name, { type: "text/csv" });

  async function tour() {
    await until(() => document.querySelector(".wallet-front"), "home");
    await pause(2500);
    await step("home", async () => { await picture("home"); for (const n of [2, 3, 4]) { await down(); await picture(`home-${n}`); } scrollTo(0, 0); });
    await step("findings", async () => { /* (on the first days of a month there are few, and all of them in sight) */ (await until(() => document.querySelector(".insight-all") ?? document.querySelector(".insight-lines .insight-pick"), "the findings")).closest(".insight-all")?.click(); document.querySelector(".dashboard-insights").scrollIntoView({ block: "start", behavior: "instant" }); await picture("findings"); scrollTo(0, 0); });
    await step("ask", async () => {
      await press("main button", say("问一问", "Ask")); await picture("ask");
      const field = await until(() => document.querySelector("dialog input, dialog textarea"), "question");
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, say("上个月外食花了多少", "how much did I spend on eating out last month"));
      field.dispatchEvent(new Event("input", { bubbles: true })); await pause(200); field.form.requestSubmit();
      await until(() => document.querySelector("dialog .ask-card"), "answer"); await picture("ask-answer");
      history.back(); await pause(900);
    });
    await step("calendar", async () => { await press("main button, main a", say("日历", "Calendar")); await picture("calendar"); await down(); await picture("calendar-2"); history.back(); await pause(900); });
    await step("transactions", async () => { await tab("流水", "Transactions"); await picture("transactions"); shown(".line-head")[4].click(); await picture("a-line"); });
    await step("budgets", async () => { await tab("预算", "Budgets"); await picture("budgets"); });
    // (a computer's rail has them all beside each other, and no "more")
    const wide = !holding("nav button, nav a", say("更多", "More"));
    if (!wide) await step("more", async () => { await tab("更多", "More"); await picture("more"); });
    for (const [name, zh, en] of [["goals", "目标", "Goals"], ["rules", "规则和商家名", "Rules and names"], ["overview", "看板", "Overview"], ["report", "年度报告", "Year report"], ["privacy", "隐私和数据", "Privacy and data"]])
      await step(name, async () => { if (wide) await tab(zh, en); else { await tab("更多", "More"); await row(zh, en); } await picture(name); await down(); await picture(`${name}-2`); });
    // (the flowers: the year's story to its picture, and a month gone by with its own)
    const place = async (zh, en) => { if (wide) await tab(zh, en); else { await tab("更多", "More"); await row(zh, en); } };
    await step("year", async () => {
      await place("年度报告", "Year report"); await press("main button", say("开成什么花", "in bloom"));
      const next = () => document.querySelector("dialog.year [data-on]");
      await until(next, "the year's story");
      for (let i = 1; next(); i++) { await pause(2600); await picture(`year-${i}`); next().click(); await pause(300); }
      await pause(2600); await picture("year-picture"); history.back(); await pause(900);
    });
    await step("review", async () => {
      await place("看板", "Overview"); (await until(() => document.querySelector(`[aria-label="${say("上个月", "Month before")}"]`), "the month before")).click(); await pause(700);
      await press("main button", say("小结", "in review")); await pause(2600); await picture("review");
      await press(".review-cover button", say("存成图", "Keep it")); await pause(2600); await picture("review-picture"); history.back(); await pause(900);
    });
    // (where they have been, its map and its picture; and a line written down by hand, and said. The keyboard is for plays/keys.mjs)
    await step("trips", async () => {
      await place("旅行", "Trips"); await until(() => document.querySelector(".trip-front"), "a trip"); await pause(2600); await picture("trips"); await down(); await picture("trips-2"); scrollTo(0, 0); await pause(300);
      await press(".trip-front button", say("存成图", "Keep it")); await pause(2600); await picture("trip-picture"); history.back(); await pause(900);
    });
    await step("enter", async () => {
      await tab("首页", "Home"); await press("main button", say("记一笔", "Add")); await until(() => document.querySelector("#entry-amount"), "the amount"); await picture("enter");
      await press("dialog .chip", say("说一句", "Just say it")); await picture("say"); document.querySelector(".say-idea").click(); await until(() => document.querySelectorAll(".say-head").length === 3, "three lines"); await picture("say-lines");
      document.querySelector(".say-head").click(); await picture("say-right"); history.back(); await pause(900);
    });
    await step("import", async () => { await tab("导入账单", "Import"); await picture("import"); await choose(new File([await (await fetch("/__statement.pdf")).blob()], "statement.pdf", { type: "application/pdf" })); await until(() => document.querySelector("ul.lines"), "lines of the PDF"); await picture("import-pdf"); });
    await step("import-many", async () => { await tab("首页", "Home"); await tab("导入账单", "Import"); await choose(csv("a.csv", "10"), csv("b.csv", "11")); await until(() => document.querySelector(".many-list .many-row"), "list of statements"); await picture("import-many"); });
  }
  addEventListener("load", () => tour().catch((e) => note("stopped", String(e.message ?? e))).then(() => fetch("/__report", { method: "POST", body: JSON.stringify({ lang, screen: `${innerWidth}x${innerHeight} (${devicePixelRatio}x)`, agent: navigator.userAgent, pace: paces(), notes }, null, 1) })));
})();
