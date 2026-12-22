/*
 * The last versions' files, kept beside the new one's (scripts/keep.ts). Run with `npx tsx tests/keep.test.ts`
 * Which versions are kept and for how long; and a build that fetches them from a site that is just being
 * updated (every other answer is a 404), with one version it can't get whole.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FILES, HOURS, VERSIONS, choose, read, type Version } from "../scripts/keep";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const H = 3_600_000;
const now = 1_800_000_000_000;
const v = (ago: number, ...files: string[]): Version => ({ at: now - ago * H, files });

{
  const { versions, wanted } = choose(now, ["index-new.js", "same.js"], [v(3, "index-b.js", "same.js", "game-b.js"), v(1, "index-a.js", "same.js", "game-b.js")]);
  ok(same(versions.map((x) => x.files[0]), ["index-a.js", "index-b.js"]), "the versions before this one stay, the newest first");
  ok(same(wanted, ["index-a.js", "game-b.js", "index-b.js"]), "only files this build doesn't have, each of them once");
}
{
  const old = choose(now, ["n.js"], [v(24 * 30, "month.js")]);
  ok(old.versions.length === 1, "a version a month old that was live until now stays: people have it open");
  const gone = choose(now, ["n.js"], [v(HOURS + 1, "a.js"), v(HOURS + 5, "b.js")]);
  ok(same(gone.versions.map((x) => x.files[0]), ["a.js"]), `one that was replaced over ${HOURS} hours ago goes`);
}
{
  const many = Array.from({ length: 30 }, (_, i) => v(i / 10, `f${i}.js`));
  ok(choose(now, [], many).versions.length === VERSIONS, `at most ${VERSIONS} versions, however fast they come`);
  const big = Array.from({ length: 5 }, (_, i) => v(i, ...Array.from({ length: FILES / 2 - 1 }, (_, n) => `f${i}-${n}.js`)));
  ok(choose(now, ["n.js"], big).versions.length === 2, "and never more files than Cloudflare takes");
}
ok(same(read("<!doctype html>"), []) && same(read(null), []) && same(read({ versions: "x" }), []), "a site that has no list yet: nothing to keep");
ok(same(read({ versions: [{ at: 1, files: ["../../_headers"] }, { at: 2, files: ["a.js", "b.css"] }, { at: "3", files: [] }] }), [{ at: 2, files: ["a.js", "b.css"] }]), "a list with anything but plain file names in it isn't read");

{
  const dist = mkdtempSync(join(tmpdir(), "keep-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "assets/index-new.js"), "new");
  writeFileSync(join(dist, "assets/photo.png"), "p");
  writeFileSync(join(dist, "assets/404.html"), "no such file");
  const site: Record<string, string> = { "index-a.js": "a", "a.css": ".a{}", "index-b.js": "b" }; // (c's file is lost)
  const list = { versions: [{ at: Date.now() - H, files: ["index-a.js", "a.css"] }, { at: Date.now() - 2 * H, files: ["index-b.js"] }, { at: Date.now() - 3 * H, files: ["index-c.js"] }] };
  const asked = new Map<string, number>();
  const server = createServer((req, res) => {
    const path = new URL(req.url!, "http://x").pathname.slice(1);
    const n = (asked.get(path) ?? 0) + 1;
    asked.set(path, n);
    const name = path.replace("assets/", "");
    if (path === "versions.json") return void res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(list));
    if (n % 2 && name !== "index-b.js") return void res.writeHead(404, { "content-type": "text/html" }).end("no such file");
    if (site[name] === undefined) return void res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html>");
    res.writeHead(200, { "content-type": name.endsWith(".css") ? "text/css; charset=utf-8" : "application/javascript" }).end(site[name]);
  });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  const port = (server.address() as { port: number }).port;
  const run = (env: Record<string, string>) =>
    new Promise<{ code: number | null; said: string }>((done) => {
      const child = spawn(process.execPath, ["--import", "tsx", "scripts/keep.ts", dist], { env: { ...process.env, CF_PAGES: "", KEEP_FROM: "", ...env } });
      let said = "";
      child.stdout.on("data", (d) => (said += d));
      child.stderr.on("data", (d) => (said += d));
      child.on("close", (code) => done({ code, said }));
    });
  const home = await run({});
  ok(home.code === 0 && !existsSync(join(dist, "versions.json")) && asked.size === 0, "a build anywhere else asks nothing and keeps nothing");
  const r = await run({ KEEP_FROM: `http://127.0.0.1:${port}` });
  ok(r.code === 0, "the build goes through");
  ok(["index-a.js", "a.css", "index-b.js"].every((f) => existsSync(join(dist, "assets", f)) && readFileSync(join(dist, "assets", f), "utf8") === site[f]), "the earlier versions' files are there, also when the first answer was a 404");
  ok(!existsSync(join(dist, "assets/index-c.js")), "a page that answers in a file's place isn't kept as the file");
  const kept = JSON.parse(readFileSync(join(dist, "versions.json"), "utf8")) as { versions: Version[] };
  ok(same(kept.versions.map((x) => x.files), [["index-new.js", "photo.png"], ["index-a.js", "a.css"], ["index-b.js"]]), "the list for the next build: this version first, then those that are whole");
  await new Promise((shut) => server.close(shut));
  const off = await run({ KEEP_FROM: `http://127.0.0.1:${port}` });
  ok(off.code === 0, "with nobody answering the build still goes through");
  rmSync(dist, { recursive: true });
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
