/** What is passed on in a chat, and the site's own links in one (src/shared/passed.ts). npx tsx tests/passed.test.ts */
import assert from "node:assert/strict";
import { linksIn, passed, passedIn } from "../src/shared/passed";
let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

const find = { words: "手工冰皮月饼 $18.00 · 王姐厨房", path: "/tuan/t/o7k2/i9", pic: "p_4f-9aB2" };
assert.deepEqual(passedIn(passed(find)), find);
assert.deepEqual(passedIn(passed({ words: "Mooncakes\n  $18", path: "/tuan/s/wang" })), { words: "Mooncakes $18", path: "/tuan/s/wang" });
ok("a find goes there and back: what it is, where, and its picture");

for (const body of ["今晚来吗", "https://changle.ca/tuan/t/a", "看 https://evil.example/changle.ca/tuan", "看这个 https://changle.ca.evil.example/x", "先看 https://changle.ca/split 再说", "看 https://changle.ca/tuan/t/a#pic=\"><script>"]) assert.equal(passedIn(body), null, body);
ok("nothing else is taken for one, and nobody else's address");

const said = (body: string) => linksIn(body).map((p) => (typeof p === "string" ? p : `[${p.path}|${p.said}]`)).join("");
assert.equal(said("两清的账本「露营」。打开 changle.ca/split 就能加入。"), "两清的账本「露营」。打开 [/split|changle.ca/split] 就能加入。");
assert.equal(said("Open changle.ca/split."), "Open [/split|changle.ca/split].");
assert.equal(said("https://changle.ca/when/abc?k=1 和 changle.ca"), "[/when/abc?k=1|changle.ca/when/abc?k=1] 和 [/|changle.ca]");
for (const body of ["changle.ca.evil.example/split", "notchangle.ca/split", "evil.changle.ca.example", "javascript:alert(1)", "https://example.test/changle"]) assert.deepEqual(linksIn(body), [body], body);
ok("the site's own addresses in a message are links; anything that only looks like one stays words");
console.log("\nall passed");
