// npx tsx tests/launch.test.ts. The site visual job also exercises the built tab in Chromium.
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";
import { rules, RULES_TEXT } from "../src/lib/ahead";
import { colors } from "../src/lib/launch";

const workers = ["/when", "/go", "/eat", "/tuan/"];
const pages = ["/split", "/tools/finance", "/tools/currency", "/tools/clock", "/tools/price"];
const ids = (paths: string[]) => paths.map(path => path.split("/").filter(Boolean).at(-1)).sort();
assert.deepEqual(Object.keys(colors).sort(), ids([...workers, ...pages]));
assert.deepEqual(Object.keys(rules), ["prefetch"]);
assert.deepEqual(rules.prefetch[0].urls, ["/eat", "/when", "/go", "/tuan/"]);
assert.equal(rules.prefetch[1].where?.selector_matches, "#tool-go a[href^='/go/?lang=']");
assert.ok(rules.prefetch.every(rule => rule.eagerness === "moderate"));
assert.deepEqual(JSON.parse(RULES_TEXT), rules);
console.log("ok   Nine palettes, only same-origin moderate prefetch, no prerender");

if (process.argv.includes("--screenshots")) {
  const { chromium } = await import("@playwright/test");
  const dist = resolve("dist");
  const origin = "https://tools.invalid";
  const browser = await chromium.launch();
  try {
    for (const reduced of [false, true]) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block",
        locale: reduced ? "en-CA" : "zh-CN", reducedMotion: reduced ? "reduce" : "no-preference",
      });
      await page.routeWebSocket("**/*", ws => ws.close());
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.pathname.startsWith("/api/")) {
          return route.fulfill({ headers: { "Access-Control-Allow-Origin": origin }, json: {} });
        }
        if (url.origin !== origin) return route.abort();
        const file = resolve(dist, url.pathname === "/tools" ? "index.html" : "." + decodeURIComponent(url.pathname));
        return file.startsWith(dist + sep) ? route.fulfill({ path: file }) : route.abort();
      });
      await page.addInitScript(lang => {
        localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, sound: false, players: [] }));
      }, reduced ? "en" : "zh");
      await page.goto(origin + "/tools");
      const tile = page.locator('#tool-when a');
      await tile.waitFor();
      // (见山 is at an address of its own, which the browser opens without a panel; the last card isn't a tool but the wish jar)
      const paths = await page.locator(".tools a.ui-tile").evaluateAll(cards => (cards as HTMLAnchorElement[])
        .filter(card => card.origin === location.origin).map(card => card.pathname.replace(/^\/go\/$/, "/go")));
      assert.deepEqual(ids(paths), Object.keys(colors).sort());
      const spec = page.locator('script[type="speculationrules"]');
      await spec.waitFor({ state: "attached" });
      assert.deepEqual(JSON.parse((await spec.textContent())!), rules);

      // Pause on the event itself so even a busy runner can capture the growing panel at known times.
      const visits = await page.evaluateHandle(() => {
        const paths: string[] = [];
        // Keep the document alive during a real location.assign, including any duplicate attempt.
        window.navigation.addEventListener("navigate", event => {
          if (event.destination.sameDocument) return;
          paths.push(new URL(event.destination.url).pathname);
          event.preventDefault();
        });
        document.addEventListener("click", () => {
          for (const animation of document.querySelector(".tool-launch")!.getAnimations({ subtree: true })) animation.pause();
        }, { once: true });
        return paths;
      });
      if (reduced) await tile.press("Enter");
      else await tile.tap();
      const panel = page.locator(".tool-launch");
      await panel.waitFor({ state: "attached" });
      const kinds = await panel.evaluate(el => el.getAnimations({ subtree: true }).map(a =>
        a instanceof CSSAnimation ? a.animationName : "grow"));
      assert.equal(kinds.includes("grow"), !reduced);
      assert.equal(kinds.includes("launch-hop"), !reduced);
      assert.equal(kinds.includes("launch-run"), !reduced);
      assert.equal(kinds.includes("launch-in"), reduced);
      assert.match(await panel.innerText(), /Opening When Works/);
      assert.notEqual(await panel.locator(".m-body").evaluate(el => getComputedStyle(el).fill),
        await panel.locator(".m-eye").first().evaluate(el => getComputedStyle(el).fill));
      await page.locator('#tool-eat a').evaluate((a: HTMLAnchorElement) => a.click());
      assert.equal(await panel.count(), 1);
      for (const ms of reduced ? [300] : [0, 80, 280, 3100]) {
        await panel.evaluate((el, time) => {
          for (const animation of el.getAnimations({ subtree: true })) animation.currentTime = time;
        }, ms);
        assert.equal(await panel.locator(".launch-slow").isVisible(), ms >= 3000);
        const path = `test-results/launch-${reduced ? "reduced" : ms}.png`;
        await page.screenshot({ path });
        console.log("ok  ", path, "390x844");
      }
      assert.deepEqual(await visits.jsonValue(), ["/when"]);
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
      assert.equal(await panel.count(), 0);
      await page.locator('a[href="/tools/clock"]').tap();
      await page.locator(".tool-page").waitFor();
      await panel.waitFor({ state: "detached" });
      assert.equal(await spec.count(), 0);
      await page.close();
    }
    console.log("ok   Tap, Enter, duplicate suppression, persisted pageshow, reduced motion and in-site dismissal");
  } finally {
    await browser.close();
  }
}
