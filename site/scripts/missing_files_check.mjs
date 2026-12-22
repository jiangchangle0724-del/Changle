/**
 * What a missing file answers: 404 and "keep nothing", while addresses without a page of their own still
 * open the app and the files that are there are kept for a year (postbuild.ts, "Missing files").
 *
 *   npm run build && npx wrangler pages dev dist --port 5180 --ip 127.0.0.1
 *   node scripts/missing_files_check.mjs [http://127.0.0.1:5180 | https://changle.ca]
 */
const BASE = process.argv[2] ?? "http://127.0.0.1:5180";
// (by name; the live site lets such a caller have files but no pages, so there only the files are asked for)
const who = { "user-agent": "changle.ca missing_files_check" };
const LIVE = BASE.startsWith("https://changle.ca");
let failed = 0;
async function ask(path, want, what) {
  const r = await fetch(BASE + path, { redirect: "manual", headers: who });
  const kind = r.headers.get("content-type") ?? "";
  const keep = r.headers.get("cache-control") ?? "";
  const ok = want({ status: r.status, kind, keep });
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}  ${r.status} ${kind} | ${keep}`);
  return r;
}
const gone = ({ status, keep }) => status === 404 && /no-store/.test(keep);
const once = Date.now().toString(36);
await ask(`/assets/index-${once}.js`, gone, "a script that isn't there");
await ask(`/assets/index-${once}.css`, gone, "a stylesheet that isn't there");
await ask(`/art/v1/wheel/${once}.webp`, gone, "a picture that isn't there");
await ask(`/sounds/${once}.mp3`, gone, "a sound that isn't there");
const kept = ({ status, kind, keep }) => status === 200 && !kind.startsWith("text/html") && /immutable/.test(keep);
await ask("/art/v1/mascot/idle.webp", kept, "a picture");
if (!LIVE) {
  const page = ({ status, kind }) => status === 200 && kind.startsWith("text/html");
  for (const path of ["/", "/t/ABCD", "/me", "/g/wheel-of-fate", "/g/wheel-of-fate/play"]) await ask(path, page, `the page at ${path}`);
  const main = /assets\/index-[\w-]+\.js/.exec(await (await fetch(`${BASE}/`)).text())?.[0];
  await ask(`/${main}`, kept, "the app");
}
console.log(failed ? `${failed} failed` : "all right");
process.exit(failed ? 1 : 0);
