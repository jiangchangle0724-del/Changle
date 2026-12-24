// What a team has to answer is always on top (ui/Game.tsx PARTS, hud.css): first in its card whatever
// else that holds (the turn's card), and nothing over it, on a phone held sideways too: not the travel
// news (a chip under the teams), not the quiz's pop-up, not a new city's postcard (ui/Touchdown.tsx).
// 11-28, Steve's phone held sideways: the travel news sat over the throw (the window put the question
// first only once it was this team's, and moving it up, Preact now and then left it under the news),
// and a tap on 结束回合 under the quiz's answer did nothing.
import { devices, expect, test } from "@playwright/test";
import { closeAll, newPhone, tap } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _a, viewport: _b, ...sideways } = devices["iPhone 14 landscape"];
const { defaultBrowserType: _c, viewport: _d, ...upright } = devices["iPhone 14"];
const HOLDS = [
  ["横着拿", sideways, { width: 844, height: 390 }],
  ["竖着拿", upright, { width: 390, height: 844 }],
] as const;

for (const [hold, device, viewport] of HOLDS)
  test(`要答的总在最上面（${hold}）：旅行快讯在播，每个问题都在卡片第一个，掷骰子和结束回合点得到`, async ({ browser }) => {
    test.setTimeout(200_000);
    const p = await newPhone(browser, "我", { ...device, viewport, locale: "zh-CN" });
    await p.page.addInitScript("window.__demoTest = { speed: 0.4 };");
    await p.page.goto("/trip/demo");
    await p.page.getByRole("button", { name: "开始", exact: true }).click();
    // (the game is under way once a first question is up: this team's throw, or a pick every team
    // makes when the team before it lands on Cape Town)
    await expect(p.page.locator(".decide[data-kind]:not(.waiting)").first()).toBeVisible({ timeout: 30_000 });
    // (travel news in force from here on: put into the game the demo keeps in this browser)
    await p.page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem("bt.demo.room")!);
      st.game.s.cfg.news = true;
      st.game.s.news = { id: "sakura", until: st.game.s.turns + 400 };
      localStorage.setItem("bt.demo.room", JSON.stringify(st));
    });
    await p.page.reload();
    // (the news; a city's rule that's on has a chip of its own beside it)
    await expect(p.page.locator(".inforce-chip:not(.rule)")).toBeVisible({ timeout: 20_000 });
    // (the page's first picture has gone: until then nothing under it takes a tap)
    await expect(p.page.locator("#boot")).toHaveCount(0);
    const seen = new Map<string, number>();
    for (const end = Date.now() + 120_000; Date.now() < end && (seen.get("roll") ?? 0) + (seen.get("end") ?? 0) < 6; ) {
      const now = await p.page.evaluate(() => {
        const ask = document.querySelector('.playwin[data-open="1"] .decide[data-kind]:not(.waiting)');
        if (!ask || ask.closest(".settling")) return null;
        const body = ask.closest(".playwin-body")!;
        const btn = ask.querySelector<HTMLElement>(".btn.primary") ?? ask.querySelector<HTMLElement>(".btn");
        const box = btn?.getBoundingClientRect();
        const win = body.getBoundingClientRect();
        // (the window is still on its way up, its button below the screen's edge: the next look)
        if (box && box.top + box.height / 2 >= innerHeight) return null;
        // (a tap at the middle of its main button, if the window shows it: a tall question scrolls)
        const shown = !!box && box.top >= win.top - 1 && box.bottom <= win.bottom + 1;
        const hit = shown ? document.elementFromPoint(box!.left + box!.width / 2, box!.top + box!.height / 2) : null;
        return {
          kind: ask.getAttribute("data-kind")!,
          first: !!body.firstElementChild?.contains(ask),
          below: [...body.children].filter((c) => !c.contains(ask)).map((c) => c.className.split(" ")[0]),
          shown,
          reaches: !!hit && !!btn?.contains(hit),
          over: hit && !btn?.contains(hit) ? `${hit.tagName.toLowerCase()}.${hit.className}` : "",
        };
      });
      if (now) {
        seen.set(now.kind, (seen.get(now.kind) ?? 0) + 1);
        expect(now.first, `${now.kind}: first in the window, over ${now.below.join(", ")}`).toBe(true);
        if (now.kind === "roll" || now.kind === "end") expect(now.shown, `${now.kind}: its button in sight`).toBe(true);
        if (now.shown) expect(now.reaches, `${now.kind}: a tap on its button reaches it, not ${now.over}`).toBe(true);
      }
      await tap(p, { bid: 0.3 });
      await p.page.waitForTimeout(250);
    }
    expect(seen.get("roll") ?? 0, `questions seen: ${[...seen].map(([k, n]) => `${k} ${n}`).join(", ")}`).toBeGreaterThanOrEqual(2);
    expect(p.errors).toEqual([]);
  });
