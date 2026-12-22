/**
 * Runs several checks side by side, as many at a time as there are cores, and says what each said once it is
 * done. For CI's slow ones, which waited for one another (.github/workflows/site.yml):
 *
 *   node scripts/together.mjs "tsc --noEmit" "tsx tests/dj.test.ts" …
 *
 * Fails when any of them does, after all of them have run.
 */
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";

const todo = process.argv.slice(2);
const failed = [];
const began = Date.now();

const run = (line) =>
  new Promise((done) => {
    const from = Date.now();
    const said = [];
    const child = spawn("npx", line.split(" "), { stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (d) => said.push(d));
    child.stderr.on("data", (d) => said.push(d));
    child.on("error", (e) => said.push(Buffer.from(String(e))));
    child.on("close", (code) => {
      if (code !== 0) failed.push(line);
      // (folded away in GitHub's log unless it is the one to read)
      console.log(`${code === 0 ? "::group::ok  " : "::error::FAILED"} ${line} (${Math.round((Date.now() - from) / 1000)} s)`);
      const all = Buffer.concat(said).toString();
      process.stdout.write(all.endsWith("\n") || !all ? all : `${all}\n`);
      if (code === 0) console.log("::endgroup::");
      done();
    });
  });

const next = async () => {
  for (let line = todo.shift(); line; line = todo.shift()) await run(line);
};
await Promise.all(Array.from({ length: Math.max(2, availableParallelism()) }, next));
console.log(failed.length ? `failed: ${failed.join(", ")}` : `all right in ${Math.round((Date.now() - began) / 1000)} s`);
// (not process.exit: what is still on its way to the log would be cut off)
process.exitCode = failed.length ? 1 : 0;
