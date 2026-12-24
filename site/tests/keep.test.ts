/* A new version of the site brings the last ones' files along (scripts/keep.ts). Run with `npx tsx tests/keep.test.ts`. */
import assert from "node:assert/strict";
import { entryOf, follow, HOURS, type Kept, latest, read, VERSIONS } from "../scripts/keep";

const hour = 3_600_000;
const none = follow(null, "a.js", ["a.js", "x-1.js"], 0);
assert.deepEqual(none, { entry: "a.js", files: ["a.js", "x-1.js"], past: [] }, "the first one has nobody before it");

const second = follow(none, "b.js", ["b.js", "x-1.js", "y-1.js"], hour);
assert.deepEqual(second.past, [{ gone: hour, files: ["a.js"] }], "what the new one has too isn't brought twice");
const third = follow(second, "c.js", ["c.js", "x-2.js", "y-1.js"], 2 * hour);
assert.deepEqual(third.past, [{ gone: 2 * hour, files: ["b.js", "x-1.js"] }, { gone: hour, files: ["a.js"] }], "the latest first, each file once");
const back = follow(third, "d.js", ["d.js", "x-1.js", "a.js"], 3 * hour);
assert.deepEqual(back.past, [{ gone: 3 * hour, files: ["c.js", "x-2.js", "y-1.js"] }, { gone: 2 * hour, files: ["b.js"] }], "a file that is back is the new version's own");
assert.deepEqual(follow(third, "d.js", ["d.js"], (HOURS + 1.5) * hour).past.map((v) => v.files), [["c.js", "x-2.js", "y-1.js"], ["b.js", "x-1.js"]], "three days, and then they go");

// a day of many updates: never more than so many versions, and every file of each of those
let v: Kept = follow(null, "e0.js", ["e0.js", "p0.js"], 0);
for (let i = 1; i <= 40; i++) v = follow(v, `e${i}.js`, [`e${i}.js`, `p${i}.js`], i * 60_000);
assert.equal(v.past.length, VERSIONS);
assert.deepEqual(v.past.flatMap((p) => p.files).slice(0, 4), ["e39.js", "p39.js", "e38.js", "p38.js"]);
console.log("ok  What comes along: the last versions' files, each once, for three days");

assert.deepEqual(read(JSON.stringify(third)), third);
for (const bad of ["<!doctype html>", "{}", "[]", '{"entry":"a.js","files":"a.js","past":[]}']) assert.equal(read(bad), null, bad);
const odd = { entry: "a.js", files: ["a.js", "../../x.js", "b/c.js", ".env", "404.html", "eye-C1ZwJWvg.bin", "index--2LlTIDz.js", 7], past: [{ gone: 1, files: ["b..js", "three.core-Nm-YzkbI.js"] }, { files: ["c.js"] }] };
assert.deepEqual(read(JSON.stringify(odd)), { entry: "a.js", files: ["a.js", "eye-C1ZwJWvg.bin", "index--2LlTIDz.js"], past: [{ gone: 1, files: ["three.core-Nm-YzkbI.js"] }] });
for (const heard of [[second, third, second], [third, null, second], [null, none, third], [none, second, third]]) assert.equal(latest(heard), third, "the last version and the new one answer in turns: the newest list");
assert.equal(latest([null, none, null]), none);
assert.equal(latest([null, null]), null);
assert.equal(entryOf('<script type="module" crossorigin src="/assets/index-Ab_-1.js"></script>'), "index-Ab_-1.js");
console.log("ok  Its list: only names a build makes, or nothing");
