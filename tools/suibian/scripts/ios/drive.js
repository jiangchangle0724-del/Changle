// Goes through 随便 by itself, inside the page (proxy.mjs puts it there), and says how smooth each step was: how
// long the page went without a new frame, which is what a stutter is. Only ever on a test server.
(() => {
  const asked = new URLSearchParams(location.search).get("drive");
  if (asked) sessionStorage.setItem("drive", asked);
  if (!sessionStorage.getItem("drive")) return;

  // Photos on the cards, as a real table has them.
  const parse = JSON.parse;
  JSON.parse = (s, f) => {
    const o = parse(s, f);
    if (o?.view?.phase) for (const c of [...(o.view.cards ?? []), o.view.winner].filter(Boolean)) Object.assign(c.place, { photo: `${location.origin}/__photo/${c.rank}`, photoBy: { name: "Someone" } });
    return o;
  };
  // A finger that isn't one has no pointer to capture.
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.hasPointerCapture = () => true;
  addEventListener("error", (e) => errors.push(String(e.message)));

  const errors = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const q = (s) => document.querySelector(s);
  const there = async (s, ms = 60000) => {
    for (const end = performance.now() + ms; performance.now() < end; await wait(20)) if (q(s)) return q(s);
    throw new Error(`no ${s} on ${location.pathname}, ${document.body.className} ${q("main")?.className}`);
  };
  const tap = (s) => q(s).click();
  const out = {};
  /** How long until something changed on screen after the tap, and every wait between two frames while it ran. */
  async function measure(name, run) {
    await wait(700);
    const gaps = [];
    let last = performance.now();
    let on = true;
    const go = () => {
      const now = performance.now();
      gaps.push(now - last);
      last = now;
      if (on) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
    await frame();
    await run();
    on = false;
    const sorted = gaps.slice(1).sort((a, b) => a - b);
    const at = (k) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * k))] * 10) / 10;
    // A frame should take 16.7 ms: everything past that is time the screen stood still.
    (out[name] ??= []).push({ frames: sorted.length, p50: at(0.5), p95: at(0.95), max: at(1), late: sorted.filter((x) => x > 25).length, still: Math.round(sorted.reduce((n, x) => n + Math.max(0, x - 17.5), 0)) });
  }
  const type = (s, text) => {
    const el = q(s);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const finger = (kind, el, x, y) => el.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, pointerType: "touch", button: 0, clientX: x, clientY: y }));

  async function round() {
    await there(".home .susan");
    await measure("throw the table", async () => (tap(".spin-it"), await wait(2600)));
    if (q(".say input")) {
      type(".say input", "市中心的川菜");
      await wait(300);
      await measure("line to the list", async () => {
        tap(".say-go");
        await there(".phase-cards .filters");
        await wait(1000);
      });
      await measure("想去", async () => (tap(".place .approve"), await wait(700)));
      if (q(".others-show")) await measure("unfold the rest", async () => (tap(".others-show"), await wait(1000)));
      // The same way down the list, dressed differently each time: what costs the phone while it moves.
      const dress = document.head.appendChild(document.createElement("style"));
      const down = async (name, css, up = true) => {
        dress.textContent = css;
        scrollTo(0, 0);
        await wait(1500);
        await measure(name, async () => {
          for (let i = 1; i <= 70; i++) {
            scrollTo(0, i * 55);
            await frame();
          }
        });
        if (up) await measure(`${name}, back up`, async () => {
          for (let i = 69; i >= 0; i--) {
            scrollTo(0, i * 55);
            await frame();
          }
        });
      };
      const drawn = ".places > .place { content-visibility: visible !important; contain: layout style; }";
      await down("scroll", "");
      await down("scroll again", "");
      await down("all drawn", drawn);
      await down("all drawn again", drawn);
      await down("all drawn, no shadows", `${drawn} .place, .place * { box-shadow: none !important; }`);
      await down("all drawn, no photos", `${drawn} .cover img { display: none !important; }`);
      await down("all drawn, no stuck bars", `${drawn} .topbar, .dock, .dock-content { display: none !important; }`);
      await down("as it was", "");
      dress.textContent = "";
      scrollTo(0, 0);
      await measure("a sheet up and down", async () => {
        tap(".change-when");
        await wait(700);
        tap(".sheet-close");
        await wait(600);
      });
      await measure("one by one", async () => {
        tap("[data-view=swipe]");
        await wait(800);
        for (let k = 0; k < 3; k++) {
          const el = q(".deck-card.top");
          const box = el.getBoundingClientRect();
          const [x, y] = [box.x + box.width / 2, box.y + 80];
          finger("pointerdown", el, x, y);
          for (let i = 1; i <= 12; i++) {
            finger("pointermove", el, x + i * 16, y + i * 2);
            await frame();
          }
          finger("pointerup", el, x + 192, y + 24);
          await wait(600);
        }
      });
      await measure("back home", async () => {
        tap(".topbar .back");
        await there(".home");
        await wait(900);
      });
    }
    await measure("a table for friends", async () => {
      tap(".start");
      await there(".diet-none, .dock .btn");
      await wait(900);
    });
    await measure("round 1", async () => {
      q(".diet-none")?.click();
      await wait(500);
      [...document.querySelectorAll(".dock .btn")].find((b) => /开始|go/i.test(b.textContent)).click();
      await there(".moods");
      await wait(900);
    });
    await measure("想吃", async () => (tap(".moods .pick.like"), await wait(700)));
    await measure("to round 2", async () => {
      tap(".mood-done");
      await there(".phase-cards .place");
      await wait(1000);
    });
    await measure("the result", async () => {
      tap(".place .approve");
      await wait(300);
      tap(".cards-done");
      await there(".place.win");
      await wait(2600);
    });
  }

  addEventListener("load", async () => {
    const left = Number(sessionStorage.getItem("drive"));
    Object.assign(out, parse(sessionStorage.getItem("drive.out") ?? "{}"));
    try {
      await fetch("/eat/api/test/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: `drive-${Date.now()}`, name: "小明" }) });
      await wait(1500);
      await round();
    } catch (e) {
      errors.push(String(e?.stack ?? e));
    }
    if (left > 1 && !errors.length) {
      sessionStorage.setItem("drive", String(left - 1));
      sessionStorage.setItem("drive.out", JSON.stringify(out));
      location.href = "/eat/";
      return;
    }
    sessionStorage.clear();
    // The middle one of the rounds.
    const middle = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort((a, b) => a.still - b.still)[Math.floor(v.length / 2)]]));
    await fetch("/__report", { method: "POST", body: JSON.stringify({ agent: navigator.userAgent, screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, errors, steps: middle }, null, 1) });
    document.title = "done";
  });
})();
