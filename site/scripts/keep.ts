/*
 * The files of the last few versions, kept beside this one's. Runs last in `npm run build`, on Cloudflare only.
 *
 * Every build gives nearly all of the app's files a new name (they name each other), and Cloudflare Pages serves
 * just the newest build. So a page opened a minute before an update asked for files that were gone the moment
 * someone opened a game in it: it had to load itself afresh, and a game on one phone was lost with it. On
 * 2026-12-22 the site was updated 94 times. Now the build fetches the files of the versions before it from the
 * live site and puts them in dist/assets as well, so an open page goes on with its own version.
 *
 * dist/versions.json says which files each version had, for the next build to read. (Not in assets/: those are
 * cached for a year.) Anything that goes wrong here is said and left: a build never fails on it, and a page whose
 * files are gone opens the new version (src/lib/freshness.ts).
 */
import { readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** When a version was built, and its files in assets/. */
export type Version = { at: number; files: string[] };

/** The project's own address: nothing in front of it keeps old copies, so what it says is what is live. */
const LIVE = process.env.KEEP_FROM ?? "https://changle-ets.pages.dev";
const LIST = "versions.json";
/** This many versions back, and nothing a page could only have open since this long. */
export const VERSIONS = 10;
export const HOURS = 12;
/** (Pages takes 20,000 files a site) */
export const FILES = 8_000;

/** (never a page: assets/404.html is this version's own) */
const NAME = /^[\w.-]+\.(?!html$)\w+$/;

/** What the live site said, as far as it makes sense. */
export function read(list: unknown): Version[] {
  const versions = (list as { versions?: unknown } | null)?.versions;
  if (!Array.isArray(versions)) return [];
  return versions.filter((v): v is Version => typeof v?.at === "number" && Array.isArray(v.files) && v.files.every((f: unknown) => typeof f === "string" && NAME.test(f)));
}

/**
 * The versions to go on keeping, newest first, and which of their files this build doesn't have. A version is
 * as old as the update that replaced it: until then, pages were still being opened with it.
 */
export function choose(now: number, mine: string[], before: Version[]): { versions: Version[]; wanted: string[] } {
  const here = new Set(mine);
  const wanted = new Set<string>();
  const versions: Version[] = [];
  let replaced = now;
  for (const v of [...before].sort((a, b) => b.at - a.at)) {
    const more = v.files.filter((f) => !here.has(f) && !wanted.has(f));
    if (versions.length >= VERSIONS || now - replaced > HOURS * 3_600_000 || here.size + wanted.size + more.length > FILES) break;
    more.forEach((f) => wanted.add(f));
    versions.push(v);
    replaced = v.at;
  }
  return { versions, wanted: [...wanted] };
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** One of the live site's files, or null. (An update still on its way answers with a page now and then: asked again.) */
async function get(path: string, until: number): Promise<Buffer | null> {
  for (let n = 0; n < 4 && Date.now() < until; n++) {
    if (n) await wait(300 * 2 ** n);
    try {
      const r = await fetch(`${LIVE}/${path}`, { signal: AbortSignal.timeout(10_000) });
      const body = Buffer.from(await r.arrayBuffer());
      if (r.ok && !/html/.test(r.headers.get("content-type") ?? "")) return body;
    } catch {
      // asked again
    }
  }
  return null;
}

async function keep(dist: string) {
  const assets = join(dist, "assets");
  const mine = readdirSync(assets, { withFileTypes: true }).flatMap((f) => (f.isFile() && NAME.test(f.name) ? [f.name] : []));
  const began = Date.now();
  const until = began + 60_000;
  // (asked three times: in the minute after an update the list can still be the one before)
  const said: Version[][] = [];
  for (let n = 0; n < 3; n++) {
    const list = await get(`${LIST}?${Date.now()}`, until);
    try {
      if (list) said.push(read(JSON.parse(list.toString())));
    } catch {
      // not a list
    }
  }
  const newest = said.sort((a, b) => (b[0]?.at ?? 0) - (a[0]?.at ?? 0))[0] ?? [];
  const { versions, wanted } = choose(began, mine, newest);
  const missing = new Set<string>();
  const todo = [...wanted];
  const hand = async () => {
    for (let f = todo.pop(); f; f = todo.pop()) {
      const body = await get(`assets/${f}`, until);
      if (body) writeFileSync(join(assets, f), body);
      else missing.add(f);
    }
  };
  await Promise.all(Array.from({ length: 40 }, hand));
  // (a version is only as good as all of its files)
  const whole = versions.filter((v) => !v.files.some((f) => missing.has(f)));
  writeFileSync(join(dist, LIST), JSON.stringify({ versions: [{ at: began, files: mine }, ...whole] }));
  console.log(`keep: ${whole.length} earlier versions, ${wanted.length - missing.size} files of theirs${missing.size ? ` (${missing.size} not found)` : ""}, ${Math.round((Date.now() - began) / 100) / 10} s`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dist = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "../dist");
  // the live site's own builds, and a try at home (KEEP_FROM=…)
  const live = process.env.CF_PAGES === "1" && process.env.CF_PAGES_BRANCH === "main";
  if (live || process.env.KEEP_FROM) await keep(dist).catch((e) => console.log(`keep: left out (${String(e).slice(0, 200)})`));
  else console.log("keep: only on the live site's builds");
}
