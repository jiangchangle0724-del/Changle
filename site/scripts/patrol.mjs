/**
 * The live site, walked once a day (.github/workflows/site-patrol.yml): every address in the site map, every game
 * started on one phone, and the pages nothing links to, in both languages on a phone's screen. CI looks at each change
 * before it goes out; this looks at what is out there, with everybody's changes together: a build that went wrong, a
 * file that isn't there, a page that breaks or stays empty. It also asks GitHub whether the newest finished Cloudflare
 * build of every part went well: when one fails the old version just stays up, and nobody hears of it.
 *
 *   node scripts/patrol.mjs [https://changle-ets.pages.dev] [--issue]
 *
 * With --issue (and GITHUB_TOKEN, GITHUB_REPOSITORY) what it finds becomes an issue that mentions the owner, so GitHub
 * emails him; it says more only when that changes, and closes it when a day goes well again. It reads the Pages
 * project's own address (changle.ca's bot protection answers GitHub's machines with a challenge), and asks our servers
 * for nothing: a robot is never counted as a visitor, and what breaks here isn't told of twice.
 */
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith("http")) ?? "https://changle-ets.pages.dev";
const REPO = process.env.GITHUB_REPOSITORY ?? "jiangchangle0724-del/Changle";
const OWNER = REPO.split("/")[0];
const MARK = "<!-- site-patrol:";

/** addresses that are other Workers' (they look after themselves), and pages of ours that no map lists */
const ELSEWHERE = /^\/(eat|trip|go|tuan|when|hide|party|hang-on)\/?$/;
const UNLISTED = ["/tv", "/nye/tv", "/cny/tv", "/me", "/settings", "/member", "/login", "/privacy", "/terms", "/t/ABCD", "/nothing-here"];

const map = await (await fetch(`${BASE}/sitemap.xml`, { headers: { "user-agent": "changle-patrol" } })).text();
const listed = [...map.matchAll(/<loc>https:\/\/changle\.ca([^<]*)<\/loc>/g)].map((m) => m[1] || "/").filter((path) => !ELSEWHERE.test(path));
if (listed.length < 20) throw new Error(`only ${listed.length} addresses in ${BASE}/sitemap.xml`);
const paths = [...listed, ...listed.filter((path) => /^\/g\/[^/]+$/.test(path)).map((path) => `${path}/play`), ...UNLISTED];

const browser = await chromium.launch();

/** What is wrong with one page, in a few words each; nothing when it is well. */
async function visit(path, locale) {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale, timezoneId: "America/Vancouver", serviceWorkers: "block" });
  const page = await context.newPage();
  // (a game opened with nobody at the table shows its card instead)
  if (path.endsWith("/play")) await page.addInitScript((lang) => localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, sound: false, players: ["Ann", "Ben", "Cy", "Di", "Eve"].map((name, i) => ({ id: `p${i}`, name })) })), locale.slice(0, 2));
  const wrong = new Set();
  await page.route(/^https?:\/\/(?!changle-ets\.pages\.dev|127\.0\.0\.1|localhost)|\/cdn-cgi\//, (route) => route.abort());
  // (a page that hands over to a game of its own, on another Worker, drops the browser's own fade between the two)
  page.on("pageerror", (e) => /Transition was (aborted|skipped)/.test(e.message) || wrong.add(`出错：${e.message.split("\n")[0].slice(0, 160)}`));
  page.on("response", (r) => r.status() >= 400 && wrong.add(`${r.status()}：${r.url().replace(BASE, "").slice(0, 120)}`));
  try {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 30_000 });
    await page.waitForFunction(() => !document.querySelector("#shell") && document.body.innerText.replace(/\s+/g, "").length > 11, null, { timeout: 12_000 }).catch(() => {});
    await page.waitForTimeout(1200);
    const seen = await page.evaluate(() => ({
      words: document.body.innerText.replace(/\s+/g, "").length,
      wide: document.documentElement.scrollWidth - innerWidth,
      broken: !!document.querySelector(".broken"),
      stuck: !!document.querySelector("#shell"),
    }));
    if (seen.stuck) wrong.add("一直停在第一眼的画面，没有真的打开");
    else if (seen.words < 12) wrong.add("几乎是空的");
    if (seen.wide > 1) wrong.add(`比手机宽了 ${seen.wide} 像素`);
    if (seen.broken) wrong.add("写着「这里出了点问题」");
  } catch (e) {
    wrong.add(`打不开：${e.message.split("\n")[0].slice(0, 120)}`);
  }
  await context.close();
  return [...wrong];
}

/** Three at a time; what comes back wrong is looked at once more later, in case an update was just getting around. */
async function round(jobs) {
  const bad = [];
  const queue = [...jobs];
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let job; (job = queue.shift()); ) {
        const wrong = await visit(...job);
        if (wrong.length) bad.push([job, wrong]);
      }
    }),
  );
  return bad;
}
const started = Date.now();
const jobs = paths.flatMap((path) => ["zh-CN", "en-CA"].map((locale) => [path, locale]));
let bad = await round(jobs);
if (bad.length) {
  await new Promise((later) => setTimeout(later, 1000 * (process.env.PATROL_AGAIN ?? 180)));
  bad = await round(bad.map(([job]) => job));
}
await browser.close();
const pages = bad.map(([[path, locale], wrong]) => `\`${path}\`（${locale === "zh-CN" ? "中文" : "英文"}）：${wrong.join("；")}`).sort();
console.log(`${jobs.length} pages in ${Math.round((Date.now() - started) / 1000)} s, ${pages.length} with something wrong`);
for (const line of pages) console.log(line);

const github = async (path, method = "GET", body) => {
  const answer = await fetch(`${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${REPO}${path}`, { method, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "changle-patrol" }, body: body && JSON.stringify(body) });
  if (!answer.ok) throw new Error(`GitHub ${method} ${path.split("?")[0]}: ${answer.status}`);
  return answer.json();
};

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
    const body = `@${OWNER} 每天自动把线上网站走一遍（${jobs.length} 页，手机屏幕，中英文），今天有 ${found.length} 处不对：\n\n${list}${found.length > 40 ? `\n- 还有 ${found.length - 40} 处` : ""}\n\n不用自己查：把这一段发给「平台 · 首页与上线」那个对话就行（是某个游戏的，发给那个游戏的对话）。修好以后这里会自己关掉。\n\n${MARK} ${key} -->`;
    if (!open) await github("/issues", "POST", { title: `线上网站有 ${found.length} 处不对`, body });
    else if (!said) await github(`/issues/${open.number}/comments`, "POST", { body });
  }
} else if (pages.length) process.exitCode = 1;
