// Goes through 约时间 by itself, inside its pages (proxy.mjs puts it there): a gathering made, filled in by two,
// its time set, another like it, and the home page between them. Each page notes how it came: whether things
// were carried across to it, whether it was whole in its first frame, how long after the tap, and the longest
// it went without a new frame. `?drive=0.2` plays everything at a fifth of its speed, to be looked at. Only
// ever on a test server.
(() => {
  const asked = new URLSearchParams(location.search).get("drive");
  const kept = (name, value) => (value === undefined ? JSON.parse(sessionStorage.getItem(`drive.${name}`) ?? "null") : sessionStorage.setItem(`drive.${name}`, JSON.stringify(value)));
  if (asked) kept("speed", Number(asked)), kept("step", 0), kept("notes", []), kept("left", null);
  if (kept("step") === null) return;
  const speed = kept("speed");
  if (speed !== 1) {
    const slower = new CSSStyleSheet();
    slower.replaceSync(`:root { --dur-emphasis: ${400 / speed}ms; --dur-enter: ${200 / speed}ms; --dur-exit: ${150 / speed}ms; }`);
    document.adoptedStyleSheets = [slower];
    // the sheet that waits for a new gathering's dish to land would come before it has
    for (const name of Object.keys(sessionStorage)) if (name.startsWith("when.fresh.")) sessionStorage.removeItem(name);
    // and the table is a while being set
    const ask = window.fetch;
    window.fetch = async (to, how) => (/\/api\/events$/.test(String(to)) && (await wait(1500)), ask(to, how));
  }
  const note = (what) => kept("notes", [...kept("notes"), what]);
  addEventListener("error", (e) => note({ error: `${e.message} (${location.pathname})` }));
  addEventListener("unhandledrejection", (e) => note({ error: `${e.reason?.stack ?? e.reason} (${location.pathname})` }));

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const q = (s) => document.querySelector(s);
  const there = async (s, ms = 60000) => {
    for (const end = performance.now() + ms; performance.now() < end; await wait(20)) if (q(s)) return q(s);
    throw new Error(`no ${s}`);
  };
  const tap = async (s, ms) => (await there(s, ms)).click();
  const named = (words, within = document) => [...within.querySelectorAll("button, a")].find((x) => words.test(x.textContent));

  addEventListener("pagereveal", (e) => {
    const shown = performance.now();
    const left = kept("left");
    const came = { page: location.pathname.replace(/[a-z0-9]{8}$/, "<code>"), carried: !!e.viewTransition, afterTap: left ? Math.round(Date.now() - left) : null, height: innerHeight };
    kept("left", null);
    requestAnimationFrame(() => Object.assign(came, { whole: !q("#boot, .skeleton"), title: q("h1, .bar-title")?.textContent }));
    e.viewTransition?.ready.then(
      () => {
        const flying = document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith("::view-transition"));
        came.flew = [...new Set(flying.map((a) => /group\((dish|title|disc)\)/.exec(a.effect.pseudoElement)?.[1]).filter(Boolean))].sort().join(" ");
      },
      (why) => (came.notCarried = String(why)),
    );
    e.viewTransition?.finished.then(() => (came.took = Math.round(performance.now() - shown)));
    let last = shown;
    let longest = 0;
    let frames = 0;
    const go = () => {
      longest = Math.max(longest, performance.now() - last);
      last = performance.now();
      frames++;
      if (last - shown < 700 / speed) return requestAnimationFrame(go);
      note({ ...came, frames, longest: Math.round(longest) });
    };
    requestAnimationFrame(go);
  });

  /** On to the next page by a tap; the step after this one is that page's. */
  const leave = async (how) => {
    await wait(700 / speed);
    kept("step", kept("step") + 1);
    kept("left", Date.now());
    how();
  };
  const back = () => leave(() => q(".bar-back").click());
  const first = async () => (await there(".mine a"), await wait(900), await leave(() => q(".mine a").click()));
  const code = () => location.pathname.split("/").pop();

  const STEPS = [
    async () => (await there(".home .wheel"), await wait(2000), await leave(() => q(".home-go .btn").click())),
    // its page: the sheet to send it on, then the list on the home page
    async () => {
      if (speed === 1) await there(".sheet .sheet-head"), await wait(1800), await tap(".sheet .sheet-head .icon-btn");
      await there(".grid .cell");
      await wait(900);
      await back();
    },
    first,
    async () => {
      await there(".grid .cell");
      await wait(900);
      for (const cell of document.querySelectorAll('.grid .cell[data-slot$=":eve"]')) cell.click(), await wait(350);
      [...document.querySelectorAll(".foot .btn")].pop().click();
      const name = await there('.sheet input[type="text"]');
      await wait(2500);
      // where the sheet stands once the keyboard is up
      const edges = (el) => (({ top, bottom }) => `${Math.round(top)}–${Math.round(bottom)}`)(el.getBoundingClientRect());
      const { height, offsetTop } = window.visualViewport;
      note({ keyboard: `page ${innerHeight}, seen ${Math.round(offsetTop)}–${Math.round(offsetTop + height)}, sheet ${edges(q(".scrim:not(.scrim-leaving) .sheet"))}, field ${edges(name)}, button ${edges(q(".scrim:not(.scrim-leaving) .sheet .btn"))}` });
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(name, "小李");
      name.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(500);
      named(/^(入座|Take a seat)$/, q(".sheet")).click();
      await there(".everyone");
      await wait(1200);
      // a friend, from another phone
      const { state } = await (await fetch(`/when/api/e/${code()}`)).json();
      const answers = Object.fromEntries(state.days.map((day) => [`${day}:eve`, 2]));
      await fetch(`/when/api/e/${code()}/me`, { method: "POST", headers: { "content-type": "application/json", "x-when-key": "j".repeat(43) }, body: JSON.stringify({ name: "佳佳", answers }) });
      await wait(1800);
      await back();
    },
    first,
    async () => {
      await there(".everyone");
      await wait(1200);
      named(/^(就定|Set )/).click();
      await there(".ticket");
      await wait(3500);
      await back();
    },
    first,
    async () => (await there(".ticket"), await wait(1500), await leave(() => location.assign(`/when/?again=${code()}`))),
    async () => (await there(".home .wheel"), await wait(1500 + 1000 / speed)),
  ];
  addEventListener("load", async () => {
    const step = kept("step");
    let stopped = null;
    try {
      await STEPS[step]();
      if (step < STEPS.length - 1) return;
    } catch (e) {
      stopped = `step ${step}, ${location.pathname}: ${e?.stack ?? e}`;
    }
    const notes = kept("notes");
    kept("step", null);
    await fetch("/__report", { method: "POST", body: JSON.stringify({ agent: navigator.userAgent, screen: `${innerWidth} × ${innerHeight} @${devicePixelRatio}`, stopped, notes }, null, 1) });
  });
})();
