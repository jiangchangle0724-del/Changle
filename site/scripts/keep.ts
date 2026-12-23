/*
 * A page that is open keeps working when the site is updated. (Last step of `npm run build`.)
 *
 * Every build gives nearly every script a new name (one changed file renames whatever imports it), and Pages
 * serves only the newest build: whoever had the site open, in the middle of a game, asked for the next part by
 * its old name and got nothing; the page then had to load itself afresh (src/lib/freshness.ts). On a day with
 * forty updates that is everybody, once an hour.
 *
 * So a new version takes the files of the last few along, fetched from the live site, which lists its own in
 * /kept.json. Pages stores a file once however many versions have it, so this costs a build some seconds and
 * nothing else. Only on Cloudflare's build of main (or with KEEP_FROM, to try it); whatever goes wrong here is
 * said (in the log, and in /kept.json's `said`) and the build goes on without: then an open page loads itself
 * afresh, as before.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The live site; and the project's own address, should changle.ca turn the machine that builds away. */
const LIVE = ["https://changle.ca", "https://changle-ets.pages.dev"];
/** The firewall lets nobody in who only says "node": this says who is asking. */
const WHO = { "User-Agent": "changle-build/1 (+https://changle.ca)" };

/** How long a page may have been open, and how many updates may have gone by. (Pages takes 20,000 files; the site has 2,000 and changes 400 of them each time.) */
export const HOURS = 72;
export const VERSIONS = 12;

export type Kept = {
  /** the script its page starts with: which version this is */
  entry: string;
  /** all of this version's own files in /assets */
  files: string[];
  /** what it brought along, the latest first: when each version was replaced, and its files that no later one has */
  past: { gone: number; files: string[] }[];
  /** how it went, for us */
  said?: string;
};

/** What the new version (`entry`, `files`) brings along from the one that is live now. */
export function follow(live: Kept | null, entry: string, files: string[], now: number): Kept {
  const have = new Set(files);
  const past: Kept["past"] = [];
  for (const v of live ? [{ gone: now, files: live.files }, ...live.past] : []) {
    const rest = v.files.filter((f) => !have.has(f));
    for (const f of rest) have.add(f);
    if (rest.length && past.length < VERSIONS && now - v.gone < HOURS * 3_600_000) past.push({ gone: v.gone, files: rest });
  }
  return { entry, files, past };
}

/** The newest of the lists heard (for a minute after an update the last version and the new one answer in turns). */
export const latest = (lists: (Kept | null)[]) => lists.reduce((a, b) => (!a || (b && (b.past[0]?.gone ?? 0) > (a.past[0]?.gone ?? 0)) ? b : a), null);

/** A file of a build: a plain name, nothing that could lead out of the folder, and not the folder's own 404.html. */
const isFile = (f: unknown): f is string => typeof f === "string" && /^\w[\w.-]*\.(?!html$)\w{2,5}$/.test(f) && !f.includes("..");
export function read(text: string): Kept | null {
  try {
    const k = JSON.parse(text) as Kept;
    if (typeof k.entry !== "string" || !Array.isArray(k.files) || !Array.isArray(k.past)) return null;
    return { entry: k.entry, files: k.files.filter(isFile), past: k.past.filter((v) => typeof v?.gone === "number" && Array.isArray(v.files)).map((v) => ({ gone: v.gone, files: v.files.filter(isFile) })) };
  } catch {
    // (a site from before this had no list: the home page answers in its place)
    return null;
  }
}
export const entryOf = (html: string) => /<script[^>]+src="\/assets\/([\w.-]+\.js)"/.exec(html)?.[1] ?? "";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const places = process.env.KEEP_FROM ? [process.env.KEEP_FROM] : process.env.CF_PAGES_BRANCH === "main" ? LIVE : [];
  if (!places.length) return;
  const assets = join(root, "dist/assets");
  const entry = entryOf(readFileSync(join(root, "dist/index.html"), "utf8"));
  const files = readdirSync(assets).filter(isFile).sort();
  const began = Date.now();
  const heard: string[] = [];
  let from = "";
  let live: Kept | null = null;
  // (only files, never a page: a rented machine that opens a page has to pass a check there)
  for (from of places) {
    const lists: (Kept | null)[] = [];
    let status = "";
    for (let i = 0; i < 3; i++) {
      if (i) await wait(2000);
      const r = await fetch(`${from}/kept.json?z=${Math.random()}`, { headers: WHO, signal: AbortSignal.timeout(15_000) }).catch(() => null);
      status = r ? String(r.status) : "no answer";
      lists.push(r?.ok ? read(await r.text()) : null);
    }
    live = latest(lists);
    if (live) break;
    heard.push(`no list at ${from} (${status})`);
  }

  const kept = follow(live, entry, files, Date.now());
  const wanted = kept.past.flatMap((v) => v.files);
  const missing = new Set<string>();
  let bytes = 0;
  const todo = [...wanted];
  mkdirSync(assets, { recursive: true });
  const fetchOne = async (f: string) => {
    if (existsSync(join(assets, f))) return;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(`${from}/assets/${f}`, { headers: WHO, signal: AbortSignal.timeout(20_000) });
        if (!r.ok || r.headers.get("content-type")?.includes("text/html")) break;
        const body = Buffer.from(await r.arrayBuffer());
        writeFileSync(join(assets, f), body);
        bytes += body.length;
        return;
      } catch {
        await wait(500);
      }
    }
    missing.add(f);
  };
  // (two minutes at the most: the rest is let go)
  await Promise.all(Array.from({ length: 32 }, async () => {
    for (let f = todo.pop(); f; f = todo.pop()) if (Date.now() - began < 120_000) await fetchOne(f);
      else missing.add(f);
  }));
  for (const v of kept.past) v.files = v.files.filter((f) => !missing.has(f));
  kept.past = kept.past.filter((v) => v.files.length);
  kept.said = `${wanted.length - missing.size} files of the last ${kept.past.length} versions came along${live ? ` from ${from}` : ""} (${Math.round(bytes / 1e6)} MB, ${Math.round((Date.now() - began) / 1000)} s)${missing.size ? `; ${missing.size} were gone already` : ""}${heard.map((h) => `; ${h}`).join("")}`;
  writeFileSync(join(root, "dist/kept.json"), JSON.stringify(kept));
  console.log(`keep: ${kept.said}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => {
    // (the new version is whole without them)
    const said = `went on without the last versions' files: ${e instanceof Error ? e.message : String(e)}`;
    console.warn(`keep: ${said}`);
    writeFileSync(join(root, "dist/kept.json"), JSON.stringify({ entry: entryOf(readFileSync(join(root, "dist/index.html"), "utf8")), files: readdirSync(join(root, "dist/assets")).filter(isFile).sort(), past: [], said }));
  });
