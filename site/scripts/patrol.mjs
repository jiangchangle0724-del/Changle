/**
 * The live site, walked once a day (.github/workflows/site-patrol.yml): every address in the site map, every game
 * started on one phone, and the pages nothing links to, in both languages on a phone's screen, once in Android's
 * browser and once in the iPhone's (Safari's engine, which is what WeChat has there too). CI looks at each change
 * before it goes out, in Chrome only; this looks at what is out there, with everybody's changes together: a build that
 * went wrong, a file that isn't there, a page that breaks or stays empty. It also asks GitHub whether the newest
 * finished Cloudflare build of every part went well: when one fails the old version just stays up, and nobody hears of it.
 *
 *   node scripts/patrol.mjs [http://127.0.0.1:4173] [--issue]
 *
 * With --issue (and GITHUB_TOKEN, GITHUB_REPOSITORY) what it finds becomes an issue that mentions the owner, so GitHub
 * emails him; it says more only when that changes, and closes it when a day goes well again. It walks the version that is
 * live at that version's own address on Pages (changle.ca's bot protection answers GitHub's machines with a challenge),
 * and asks our servers for nothing: a robot is never counted as a visitor, and what breaks here isn't told of twice.
 */
import { chromium, webkit } from "@playwright/test";

const args = process.argv.slice(2);
const REPO = process.env.GITHUB_REPOSITORY ?? "jiangchangle0724-del/Changle";
const OWNER = REPO.split("/")[0];
const MARK = "<!-- site-patrol:";

const github = async (path, method = "GET", body) => {
  const key = process.env.GITHUB_TOKEN;
  const answer = await fetch(`${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${REPO}${path}`, { method, headers: { ...(key && { authorization: `Bearer ${key}` }), accept: "application/vnd.github+json", "user-agent": "changle-patrol" }, body: body && JSON.stringify(body) });
  if (!answer.ok) throw new Error(`GitHub ${method} ${path.split("?")[0]}: ${answer.status}`);
  return answer.json();
};

/** Which version answers there: the script its page starts with (scripts/keep.ts writes it down). */
const version = async (at) => (await (await fetch(`${at}/kept.json?z=${Math.random()}`, { headers: { "user-agent": "changle-patrol" } })).json()).entry;

/** Where the version that is live has its own address: Cloudflare's check on each commit of main says where that one went. */
async function live() {
  const now = await version("https://changle.ca").catch(() => null);
  let newest = "";
  for (const { sha } of await github("/commits?sha=main&per_page=50")) {
    const { check_runs } = await github(`/commits/${sha}/check-runs?check_name=Cloudflare%20Pages`);
    const at = /https:\/\/\w+\.changle-ets\.pages\.dev/.exec(check_runs.find((run) => run.conclusion === "success")?.output.summary ?? "")?.[0];
    if (!at) continue;
    // (changle.ca doesn't say: the newest that went out)
    if (!now || (await version(at)) === now) return at;
    newest ||= at;
  }
  if (!newest) throw new Error("none of main's last 50 commits went out on Pages");
  return newest;
}
const BASE = args.find((a) => a.startsWith("http")) ?? (await live());
console.log(`walking ${BASE}`);

/** addresses that are other Workers' (they look after themselves), and pages of ours that no map lists */
const ELSEWHERE = /^\/(eat|trip|go|tuan|when|hide|party|hang-on)\/?$/;
const UNLISTED = ["/tv", "/nye/tv", "/cny/tv", "/me", "/settings", "/member", "/login", "/privacy", "/terms", "/t/ABCD", "/nothing-here"];

const map = await (await fetch(`${BASE}/sitemap.xml`, { headers: { "user-agent": "changle-patrol" } })).text();
const listed = [...map.matchAll(/<loc>https:\/\/changle\.ca([^<]*)<\/loc>/g)].map((m) => m[1] || "/").filter((path) => !ELSEWHERE.test(path));
if (listed.length < 20) throw new Error(`only ${listed.length} addresses in ${BASE}/sitemap.xml`);
const paths = [...listed, ...listed.filter((path) => /^\/g\/[^/]+$/.test(path)).map((path) => `${path}/play`), ...UNLISTED];

/** What the phone's own language is. A page in one language (/en/…, /zh/…) is looked at once, on a phone that has the other. */
const locales = (path) => ({ zh: ["en-CA"], en: ["zh-CN"] })[/^\/(zh|en)(\/|$)/.exec(path)?.[1]] ?? ["zh-CN", "en-CA"];

/** the phones it has with it (on a computer without Safari's engine: Android alone) */
const PHONES = {
  安卓: { browser: await chromium.launch(), userAgent: undefined },
  iPhone: { browser: await webkit.launch().catch(() => console.log("(no WebKit here: npx playwright install webkit)")), userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1" },
};
const phones = Object.keys(PHONES).filter((name) => PHONES[name].browser);
/** Not errors of ours: a page that hands over to a game of its own, on another Worker, drops the browser's fade between
 * the two; and Safari calls what a page still wanted as it was left "access control checks". */
const NOTHING = /Transition was (aborted|skipped)|due to access control checks/;

/** What is wrong with one page, in a few words each; nothing when it is well. */
async function visit([path, locale, phone], patience) {
  const { browser, userAgent } = PHONES[phone];
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale, timezoneId: "America/Vancouver", serviceWorkers: "block", userAgent });
  const page = await context.newPage();
  // (a game opened with nobody at the table shows its card instead)
  if (path.endsWith("/play")) await page.addInitScript((lang) => localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, sound: false, players: ["Ann", "Ben", "Cy", "Di", "Eve"].map((name, i) => ({ id: `p${i}`, name })) })), locale.slice(0, 2));
  const wrong = new Set();
  await page.route(/^https?:\/\/(?!\w+\.changle-ets\.pages\.dev|127\.0\.0\.1|localhost)|\/cdn-cgi\//, (route) => route.abort());
  page.on("pageerror", (e) => NOTHING.test(e.message) || wrong.add(`出错：${e.message.split("\n")[0].slice(0, 160)}`));
  page.on("response", (r) => r.status() >= 400 && wrong.add(`${r.status()}：${r.url().replace(BASE, "").slice(0, 120)}`));
  try {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 30_000 });
    await page.waitForFunction(() => !document.querySelector("#shell") && document.body.innerText.replace(/\s+/g, "").length > 11, null, { timeout: patience, polling: 250 }).catch(() => {});
    await page.waitForTimeout(1200);
    const seen = await page.evaluate(() => ({
      words: document.body.innerText.replace(/\s+/g, "").length,
      wide: document.documentElement.scrollWidth - innerWidth,
      broken: !!document.querySelector(".broken"),
      stuck: !!document.querySelector("#shell"),
      lang: document.documentElement.lang.slice(0, 2),
    }));
    if (seen.stuck) wrong.add("一直停在第一眼的画面，没有真的打开");
    else if (seen.words < 12) wrong.add("几乎是空的");
    if (seen.wide > 1) wrong.add(`比手机宽了 ${seen.wide} 像素`);
    if (path === "/tv" && !seen.stuck) await listen(page, wrong, phone);
    if (seen.broken) wrong.add("写着「这里出了点问题」");
    if (/^\/(zh|en)(\/|$)/.test(path) && seen.lang !== path.slice(1, 3)) wrong.add(`写的是${seen.lang === "zh" ? "中文" : "英文"}，网址说的是另一种`);
  } catch (e) {
    wrong.add(`打不开：${e.message.split("\n")[0].slice(0, 120)}`);
  }
  await context.close();
  return [...wrong];
}

/** The TV plays the songs of the season it is dressed in, the station on any other day (src/lib/onAir.ts says which). Steve, 2026-12-25: at Christmas it had played the everyday music. */
async function listen(page, wrong, phone) {
  await page.touchscreen.tap(195, 420);
  let skin, radio;
  for (let k = 0; k < 50 && !radio; k++) {
    await page.waitForTimeout(500);
    [skin, radio] = await page.evaluate(() => [document.documentElement.dataset.skin, document.documentElement.dataset.radio]);
  }
  const want = skin ?? "station";
  // (Safari's engine on Linux plays what Ubuntu's packages let it: silence there says little, Android's browser tells)
  if (!radio && phone === "iPhone") console.log("(no music on /tv in WebKit here)");
  else if (!radio) wrong.add("点了一下，还是没有音乐");
  else if (!radio.startsWith(`${want}:`)) wrong.add(`放的音乐是「${radio}」，网站穿的是「${skin ?? "平常"}」那一套`);
}

/** Three at a time; what comes back wrong is looked at once more later, by itself and with more patience, in case an
 * update was just getting around or the machine was busy. */
async function round(jobs, atOnce = 3, patience = 12_000) {
  const bad = [];
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let job; (job = queue.shift()); ) {
        const wrong = await visit(job, patience);
        if (wrong.length) bad.push([job, wrong]);
      }
    }),
  );
  return bad;
}
const started = Date.now();
const jobs = phones.flatMap((phone) => paths.flatMap((path) => locales(path).map((locale) => [path, locale, phone])));
let bad = await round(jobs);
if (bad.length) {
  await new Promise((later) => setTimeout(later, 1000 * (process.env.PATROL_AGAIN ?? 180)));
  bad = await round(bad.map(([job]) => job), 1, 25_000);
}
for (const phone of phones) await PHONES[phone].browser.close();
const pages = bad.map(([[path, locale, phone], wrong]) => `\`${path}\`（${phone}，${locale === "zh-CN" ? "中文" : "英文"}）：${wrong.join("；")}`).sort();
console.log(`${jobs.length} pages (${phones.join(", ")}) in ${Math.round((Date.now() - started) / 1000)} s, ${pages.length} with something wrong`);
for (const line of pages) console.log(line);

/** The parts whose newest finished build on Cloudflare failed. */
async function builds() {
  const newest = new Map();
  for (const { sha } of await github("/commits?sha=main&per_page=50"))
    for (const run of (await github(`/commits/${sha}/check-runs?per_page=100`)).check_runs)
      if (/^(Cloudflare Pages|Workers Builds: )/.test(run.name) && run.status === "completed" && !["cancelled", "skipped", "neutral"].includes(run.conclusion) && !newest.has(run.name)) newest.set(run.name, [run.conclusion, sha.slice(0, 7)]);
  return [...newest].filter(([, [how]]) => how !== "success").map(([part, [how, sha]]) => `**${part.replace("Workers Builds: ", "")}** 在 Cloudflare 上出包没成功（${how}，${sha}），线上还是上一版`);
}

if (args.includes("--issue")) {
  const parts = await builds();
  for (const line of parts) console.log(line);
  const found = [...parts, ...pages];
  const open = (await github(`/issues?state=open&creator=${encodeURIComponent("github-actions[bot]")}&per_page=100`)).find((issue) => !issue.pull_request && issue.body?.includes(MARK));
  if (!found.length) {
    if (open) {
      await github(`/issues/${open.number}/comments`, "POST", { body: "今天走了一遍，都好了。先关掉。" });
      await github(`/issues/${open.number}`, "PATCH", { state: "closed", state_reason: "completed" });
    }
  } else {
    const key = found.join("|").replace(/[^\w/|-]+/g, "").slice(0, 900);
    const said = open && [open, ...(await github(`/issues/${open.number}/comments?per_page=100`))].some((x) => x.body?.includes(`${MARK} ${key} -->`));
    const list = found.slice(0, 40).map((line) => `- ${line}`).join("\n");
    const body = `@${OWNER} 每天自动把线上网站走一遍（${jobs.length} 页，${phones.join("和 ")}，中英文），今天有 ${found.length} 处不对：\n\n${list}${found.length > 40 ? `\n- 还有 ${found.length - 40} 处` : ""}\n\n不用自己查：把这一段发给「平台 · 首页与上线」那个对话就行（是某个游戏的，发给那个游戏的对话）。修好以后这里会自己关掉。\n\n${MARK} ${key} -->`;
    if (!open) await github("/issues", "POST", { title: `线上网站有 ${found.length} 处不对`, body });
    else if (!said) await github(`/issues/${open.number}/comments`, "POST", { body });
  }
} else if (pages.length) process.exitCode = 1;
