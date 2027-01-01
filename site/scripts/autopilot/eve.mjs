// 零点节目 (shared/eve.ts) at a table of real pages: a big screen and the phones, from the film before midnight to the last picture,
// and what can go wrong on the way: Safari's one tap, the page opened again in the middle of the film, the host's phone off.
// The dev servers run (the rooms one with `--var DEV_ANY_DAY:1`); YouTube's player stands in (scripts/dj_tube.py).
//
//   node scripts/autopilot/eve.mjs [night|tap|asleep]     BASE, SHOTS (a folder for pictures), PEOPLE
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.BASE ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const PEOPLE = (process.env.PEOPLE ?? "Amy,小雨,Ben,阿康").split(",");
const which = process.argv[2] ?? "all";
let bad = 0;
const ok = (yes, what) => {
  if (!yes) bad++;
  console.log((yes ? "ok   " : "FAIL ") + what);
};
const py = readFileSync(new URL("../dj_tube.py", import.meta.url), "utf8");
const TUBE = py.split('FAKE_YT = r"""')[1].split('"""')[0];
/** the film of these tables, s */
const LEN = 75;
const film = join(mkdtempSync(join(tmpdir(), "eve-")), "film.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `testsrc2=size=640x360:rate=24:duration=${LEN}`, "-f", "lavfi", "-i", `sine=duration=${LEN}`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", film]);

/** A table, its pages' clocks at `now` (Vancouver's). `safari`: a browser that wants a tap before a video sounds. */
async function table(now, { safari = false } = {}) {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const code = Array.from({ length: 4 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("");
  const began = Date.now();
  const errs = [];
  const open = async (path, look, first) => {
    const c = await b.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", ...look });
    for (const no of ["**/{cdn-cgi/rum,beacon.min.js}*", "**/api/ev", "**/api/oops"]) await c.route(no, (r) => r.abort());
    await c.route("**/iframe_api*", (r) => r.fulfill({ contentType: "text/javascript", body: TUBE }));
    const p = await c.newPage();
    p.on("pageerror", (e) => errs.push(`${path}: ${e.message}`));
    await p.addInitScript(first);
    await p.goto(`${BASE}${path}?now=${encodeURIComponent(new Date(Date.parse(`${now}-07:00`) + Date.now() - began).toISOString())}`);
    await p.waitForSelector(path.startsWith("/tv") ? ".tv-lobby .rt-seat" : ".lobby .rt-seat", { timeout: 60_000 });
    return p;
  };
  const phones = [];
  for (const [i, name] of PEOPLE.entries())
    phones.push(await open(`/t/${code}`, { viewport: { width: 390, height: 744 }, hasTouch: true, isMobile: true }, `localStorage.setItem("changle.dressed", "1"); localStorage.setItem("lazysusan.name", ${JSON.stringify(name)}); ${i ? "" : `sessionStorage.setItem("lazysusan.intent", ${JSON.stringify(JSON.stringify({ code, create: true, name }))});`}`));
  const tv = await open(`/tv/${code}`, { viewport: { width: 1366, height: 1024 } }, `window.__ytConf = { sound: ${!safari} }; window.__tubeTapFirst = ${safari};`);
  const show = () => tv.evaluate(() => window.__room?.eve?.show ?? null);
  const until = async (step, ms = 90_000) => {
    for (const from = Date.now(); (await show())?.step !== step; await tv.waitForTimeout(120)) if (Date.now() - from > ms) throw new Error(`no ${step}: ${JSON.stringify(await show())}`);
  };
  let n = 0;
  const shot = async (what, p = tv) => {
    if (!SHOTS) return;
    mkdirSync(SHOTS, { recursive: true });
    await p.screenshot({ path: join(SHOTS, `${which}-${String(++n).padStart(2, "0")}-${what}.png`) });
  };
  return { b, host: phones[0], phones, tv, errs, show, until, shot };
}
const wish = async (p, text) => {
  await p.locator(".eve-acts button").first().click();
  await p.locator(".eve-write input").fill(text);
  await p.getByRole("button", { name: "写好了" }).last().click();
};
const part = async (host, i) => {
  await host.getByRole("button", { name: "今晚的安排" }).click();
  await host.waitForTimeout(500);
  await host.locator(".eve-desk li").nth(i).getByRole("button").click();
};
const heard = (tv) => tv.evaluate(() => window.__yt?.heard.length ?? 0);

/** where the film is on the big screen, and where the clock has it, s (the rooms server runs on this computer) */
const filmAt = (tv) =>
  tv.evaluate(() => {
    const v = document.querySelector(".eve-film video");
    const show = window.__room.eve?.show;
    return { up: v.closest(".eve-film").dataset.at, at: v.currentTime, off: v.currentTime - (Date.now() - show.at) / 1000, rate: v.playbackRate, on: !v.paused };
  });

if (which === "all" || which === "night") {
  const { b, host, phones, tv, errs, show, until, shot } = await table("2026-12-31T23:57:40");
  await wish(host, "身体健康");
  await wish(phones[1], "遇到喜欢的人，一起去看极光");
  await tv.locator(".eve-key").click();
  await tv.locator(".eve-prep input[type=file]").setInputFiles(film);
  await tv.waitForFunction(() => /23:58 自己开始/.test(document.querySelector(".eve-prep")?.textContent ?? ""));
  await shot("ready");
  await tv.locator(".eve-ok").click();
  await until("film", 120_000);
  const { at, zero } = await show();
  ok(at - Date.now() > 15_000 && zero - at > (LEN - 1) * 1000, `the film is announced ${Math.round((at - Date.now()) / 1000)} s before it, and ends at midnight`);
  const to = (ms) => tv.waitForTimeout(Math.max(0, zero + ms - Date.now()));
  await tv.waitForTimeout(1500);
  await shot("soon");
  await shot("soon-phone", phones[1]);
  await to(-40_000);
  await shot("film");
  await shot("film-phone", phones[1]);
  ok((await filmAt(tv)).up === "show" && (await phones[1].locator(".eve-look").count()) === 1 && (await phones[1].locator(".fire").count()) === 0, "it is on the big screen, and the phones say to look there");
  await to(-20_000);
  const f = await filmAt(tv);
  ok(f.on && Math.abs(f.off) < 0.15, `it is where the table's clock has it: ${f.off.toFixed(3)} s off, x${f.rate}`);
  await to(-6500);
  const counts = await Promise.all(phones.map((p) => p.locator(".fire-count").textContent()));
  ok(new Set(counts).size === 1, `the last ten seconds are on every phone: ${counts.join(" ")}`);
  ok((await filmAt(tv)).up === "show" && (await tv.locator(".fire").count()) === 1, "on the big screen the film counts, with the sky ready under it");
  await shot("ten", phones[1]);
  await to(-400);
  await shot("last");
  await to(350);
  ok((await tv.locator('.eve-film[data-at="show"]').count()) === 0 && (await tv.locator('.fire[data-step="on"]').count()) === 1, "its last second is the old year's: then the sky");
  await to(1300);
  await shot("the-year");
  await to(9500);
  await shot("fireworks");
  await until("toast", 40_000);
  ok(Date.now() - zero < 30_000, `a glass, ${Math.round((Date.now() - zero) / 1000)} s into the year`);
  await tv.waitForTimeout(6500);
  await shot("toast");
  await until("sing", 90_000);
  await tv.waitForTimeout(3500);
  await shot("song");
  await shot("light", phones[1]);
  ok((await heard(tv)) > 0, "the song starts by itself");
  await tv.evaluate(() => window.__yt.end());
  await until("lamps", 10_000);
  await phones[1].locator(".eve-push").click();
  await tv.waitForFunction(() => /极光/.test(document.querySelector(".eve-lamps")?.textContent ?? ""), null, { timeout: 8000 });
  ok(!(await tv.locator(".eve-lamps").textContent()).includes("身体健康"), "one pushed up is over the city; the one still on its phone isn't");
  await tv.waitForTimeout(4000);
  await shot("lanterns");
  await until("bye", 90_000);
  await tv.waitForTimeout(2500);
  await shot("bye");
  await host.locator(".eve-bar .is-next").click();
  await tv.waitForSelector(".eve-tv", { state: "detached" });
  ok(!(await show()), "and back to the table");
  ok(!errs.length, `no page had an error ${errs.join(" | ")}`);
  await b.close();
}

if (which === "all" || which === "tap") {
  const { b, host, tv, errs, until } = await table("2026-12-31T21:00:00", { safari: true });
  await tv.locator(".eve-key").click();
  await tv.waitForFunction(() => /点一下上面的视频/.test(document.querySelector(".eve-prep")?.textContent ?? ""), null, { timeout: 20_000 });
  await tv.evaluate(() => window.__yt.userTap());
  await tv.waitForFunction(() => /准备好了/.test(document.querySelector(".eve-prep")?.textContent ?? ""), null, { timeout: 20_000 });
  await host.waitForFunction(() => window.__room.eve?.has?.sing, null, { timeout: 5000 });
  ok(true, "Safari: the panel asks for its one tap, and the host's phone knows when it has had it");
  await tv.locator(".eve-prep input[type=file]").setInputFiles(film);
  await tv.waitForFunction(() => /放好了/.test(document.querySelector(".eve-prep")?.textContent ?? ""));
  await tv.locator(".eve-ok").click();
  await part(host, 4);
  await until("sing");
  await tv.waitForTimeout(3500);
  ok((await heard(tv)) > 0 && !(await tv.locator(".eve-sing .is-tap").count()), "then the song starts by itself");
  await host.locator(".eve-bar .is-next").click();
  await until("bye");
  await host.locator(".eve-bar .is-next").click();
  await tv.waitForTimeout(700);
  await part(host, 0);
  await until("film");
  await tv.waitForTimeout(6000);
  await tv.reload();
  await tv.waitForSelector(".eve-film video", { timeout: 60_000 });
  await tv.waitForTimeout(9000);
  const f = await filmAt(tv);
  ok(f.on && f.up === "show" && f.at > 9 && Math.abs(f.off) < 0.15, `the page opened again: the film is still here, and plays on where it would be (${f.at.toFixed(1)} s, ${f.off.toFixed(3)} off)`);
  await host.locator(".eve-bar .is-next").click();
  await until("sky", 40_000);
  ok(true, "tried out: on to its last ten seconds, and the year");
  await until("toast", 40_000);
  await b.close();
  // never tapped at all
  const cold = await table("2026-12-31T21:00:00", { safari: true });
  await part(cold.host, 4);
  await cold.until("sing");
  await cold.tv.waitForSelector(".eve-sing .is-tap", { timeout: 20_000 });
  await cold.tv.evaluate(() => window.__yt.userTap());
  await cold.tv.waitForSelector(".eve-sing .is-tap", { state: "detached", timeout: 10_000 });
  ok((await heard(cold.tv)) > 0, "never tapped: the big screen asks for it, and it plays");
  ok(!errs.length && !cold.errs.length, `no page had an error ${[...errs, ...cold.errs].join(" | ")}`);
  await cold.b.close();
}

if (which === "all" || which === "asleep") {
  const { b, host, tv, phones, errs, show, until } = await table("2026-12-31T23:57:20");
  await host.close();
  await until("sky", 120_000);
  ok((await show()).at - Date.now() > 40_000 && !(await show()).test, "the host's phone is off: midnight comes all the same");
  await phones[1].waitForSelector(".fire-last", { timeout: 5000 });
  ok(!errs.length, `no page had an error ${errs.join(" | ")}`);
  await b.close();
}
console.log(bad ? `${bad} went wrong` : "all good");
process.exit(bad ? 1 : 0);
