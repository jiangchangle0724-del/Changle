import assert from "node:assert/strict";
import { crowdRows, fitName, rankRecap, recapDate, recapLink } from "../src/games/recapPoster";
import { heading, scan } from "../src/games/recapWords";

const scores = [0, 5, 1, 4, 2].map((count, i) => ({ name: "Seat " + i, count }));
const drink = rankRecap(scores, false);
assert.deepEqual(drink.map(r => [r.name, r.count, r.title.zh, r.title.en]), [
  ["Seat 1", 5, "今晚酒神", "Tonight's legend"],
  ["Seat 3", 4, "差一点封神", "Almost a legend"],
  ["Seat 4", 2, "稳稳的", "Steady hand"],
  ["Seat 2", 1, "气氛担当", "Good vibes"],
  ["Seat 0", 0, "滴酒不沾", "Dry as a bone"],
]);
assert.deepEqual(rankRecap(scores, true).map(r => [r.title.zh, r.title.en]), [
  ["今晚最佳表演", "Star of the show"], ["舞台常客", "Regular on stage"],
  ["热场高手", "Warm-up act"], ["气氛担当", "Good vibes"], ["全身而退", "Got away clean"],
]);
assert.deepEqual(rankRecap(scores, "stories").map(r => [r.title.zh, r.title.en]), [
  ["故事大王", "Most stories to tell"], ["见多识广", "Been there, done that"],
  ["也有故事", "A story or two"], ["气氛担当", "Good vibes"], ["一根没弯", "Not one finger down"],
]);
const tied = rankRecap([scores[1], { name: " 小  夏 ", count: 5 }, scores[4], scores[0], scores[0]], true);
assert.deepEqual(tied.map(r => r.place), [1, 1, 3, 4, 4]);
assert.equal(tied[1].name, " 小  夏 ");
assert.deepEqual(tied[0].title, tied[1].title);
assert.deepEqual(tied[3].title, tied[4].title);
assert.equal(rankRecap(scores.slice(0, 2), false)[1].title.zh, "滴酒不沾");
assert.deepEqual(rankRecap([], false), []);
const many = Array.from({ length: 15 }, (_, count) => ({ name: String(count), count, c: count }));
assert.deepEqual(rankRecap(many, false).map(r => [r.count, r.c]), many.map(r => [r.count, r.c]).reverse());
console.log("ok   Stable ranks, ties, zero, everyone there, empty tally, drinking and custom/family titles in both languages");

// whoever isn't on the podium stands in front of it, as large as there is room for, and nobody off the picture
for (let n = 1; n <= 15; n++) for (const high of [230, 336]) {
  const { rows, per, size, cell } = crowdRows(n, high);
  assert(rows * per >= n && (rows - 1) * per < n, `${n} people in ${rows} rows of ${per}`);
  assert(per * cell <= 952 && size >= 85 && size * 0.8 * rows < high, `${n} people fit: ${size}px`);
}
console.log("ok   The crowd in front of the podium fits, for one person and for fifteen");

const measure = (s: string) => Array.from(s).length;
assert.equal(fitName("蓝 Berry", 7, measure), "蓝 Berry");
assert.equal(fitName("蓝 Berry", 5, measure), "蓝 Be…");
assert.equal(fitName("e\u0301clair", 2, measure), "…");
assert.deepEqual(heading, { zh: "今晚战报", en: "Tonight's recap" });
assert.deepEqual(scan, { zh: "扫码开下一局", en: "Scan to start the next one" });
assert.equal(recapLink("seven-eight-nine"), "https://changle.ca/g/seven-eight-nine?from=poster");
assert.equal(recapDate(Date.parse("2026-12-20T06:59:59Z")), "2026-12-19");
assert.equal(recapDate(Date.parse("2026-12-20T07:00:00Z")), "2026-12-20");
console.log("ok   Name fitting, bilingual headings, canonical poster link and Vancouver midnight");

// The visual job has a build and Chromium. Resume a made-up table, then save the
// actual downloads in the job's existing artifact. No preview server or live APIs.
if (process.argv.includes("--screenshots")) {
  const { chromium } = await import("@playwright/test");
  const { readFile } = await import("node:fs/promises");
  const { createRequire } = await import("node:module");
  const { resolve, sep } = await import("node:path");
  const origin = "https://table.invalid";
  const play = "/g/truth-or-dare/play";
  const dist = resolve("dist");
  const browser = await chromium.launch();
  try {
    for (const lang of ["zh", "en"]) {
      const zh = lang === "zh";
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
        locale: zh ? "zh-CN" : "en-CA", timezoneId: "Asia/Shanghai", serviceWorkers: "block",
      });
      await page.routeWebSocket("**/*", ws => ws.close());
      // zh: a member's: the AI writes a line with slots (grow-C12); en: anyone else's: the way to membership, no button.
      const asked: string[] = [];
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.pathname.startsWith("/api/")) {
          const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true" };
          if (url.pathname === "/api/ai/line") asked.push(route.request().postData() ?? "");
          const json = url.pathname === "/api/status" ? { paused: false }
            : url.pathname === "/api/ai/status" ? { on: true, left: zh ? null : 0 }
            : zh && url.pathname === "/api/ai/line" ? { line: { zh: "{A} 今晚喝了 7 次，{H} 滴酒不沾", en: "{A} drank 7 times; {H} stayed dry." }, left: null }
            : {};
          return route.fulfill({ headers, json });
        }
        const file = resolve(dist, url.pathname === play ? "index.html" : "." + decodeURIComponent(url.pathname));
        return url.origin === origin && file.startsWith(dist + sep) ? route.fulfill({ path: file }) : route.abort();
      });
      // Already the 20th on this phone, still the 19th in Vancouver.
      await page.clock.setFixedTime(new Date("2026-12-20T05:30:00Z"));
      await page.addInitScript(lang => {
        const names = ["Milo", "桃子", "Kai", "小夏", "Jo", "蓝莓", "Coco", "阿柚"];
        const players = names.map((name, i) => ({ name, id: "p" + i }));
        const table = players.map(p => p.id + ":" + p.name).join("|");
        const dots = { 小夏: 7, Milo: 5, 蓝莓: 4, Kai: 3, 桃子: 3, Jo: 2, Coco: 1 };
        // (this game counts its penalties itself, by seat: the shell's own `dots` only say that a game is under way)
        const tally = Object.fromEntries(players.map((p) => [p.id, { p: (dots as Record<string, number>)[p.name] ?? 0 }]));
        const data = { heat: 1, phase: "spin", kind: "truth", prompt: null, chosen: null, tally };
        localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, players, sound: false, family: lang === "en" }));
        localStorage.setItem("changle.game.truth", JSON.stringify({ v: 1, at: Date.now(), table, dots, data }));
        for (const key of ["entered", "hint.rotate.seen", "hint.toolbar.seen"]) sessionStorage.setItem("changle." + key, "1");
        Object.defineProperty(navigator, "share", { value: undefined });
      }, lang);
      await page.goto(origin + play);
      const tap = (name: string) => page.getByRole("button", { name, exact: true }).tap();
      await tap(zh ? "继续这局" : "Pick it up");
      await tap(zh ? "回大厅" : "Back to the home page");
      if (zh) {
        await tap("让 AI 点评一句");
        await page.getByText("小夏 今晚喝了 7 次，阿柚 滴酒不沾").waitFor();
        const sent = JSON.parse(asked[0]);
        assert.deepEqual(sent, { game: { zh: "真心话大冒险", en: "Truth or Dare" }, drinks: true, family: false, counts: [7, 5, 4, 3, 3, 2, 1, 0] });
        assert.doesNotMatch(asked[0], /Milo|桃子|Kai|小夏|Jo|蓝莓|Coco|阿柚/);
        console.log("ok   AI line: only the game, the counts and the table's settings leave the phone; names filled in here");
      } else {
        assert.equal(await page.getByRole("link", { name: "Members get a line from the AI" }).getAttribute("href"), "/member");
        assert.equal(await page.getByRole("button", { name: "Ask AI for a line" }).count(), 0);
        assert.equal(asked.length, 0);
      }
      // (a phone without a share sheet: the picture comes on a sheet of its own, lib/handOut.ts)
      await tap(zh ? "分享战报" : "Share the recap");
      await page.locator(".picture-out img").waitFor();
      const [download] = await Promise.all([page.waitForEvent("download"), tap(zh ? "保存图片" : "Save the picture")]);
      assert.equal(download.suggestedFilename(), "changle-truth-or-dare-2026-12-19.jpg");
      const path = `test-results/recap-${lang}.jpg`;
      await download.saveAs(path);

      // Decode the finished picture with the site's own scanner, as in nye.test.ts.
      await page.addScriptTag({ path: createRequire(import.meta.url).resolve("jsqr") });
      const result = await page.evaluate(async src => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement("canvas");
        const width = canvas.width = image.naturalWidth;
        const height = canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        const { jsQR } = window as unknown as { jsQR: typeof import("jsqr").default };
        return [width, height, jsQR(ctx.getImageData(0, 0, width, height).data, width, height)?.data];
      }, "data:image/jpeg;base64," + (await readFile(path)).toString("base64"));
      assert.deepEqual(result, [1080, 1440, "https://changle.ca/g/truth-or-dare?from=poster"]);
      console.log("ok  ", path, "390x844 phone, 1080x1440 JPEG, Vancouver date and decoded QR");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
