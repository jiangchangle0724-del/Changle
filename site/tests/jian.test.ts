/*
 * 见山's page on the main site (src/tools/jianDoor.ts, src/tools/Jian.tsx): the way in for a member who
 * wants Claude to write at jian.changle.ca. Run with `npx tsx tests/jian.test.ts`
 *  1. A code is taken to 见山's own address and nowhere else, in the fragment, and only when it
 *     looks like a code.
 *  2. The page itself never reads where to go from the address, and leaves for nowhere else.
 * What the code is good for: tests/handoff.test.ts and tests/tool-door.test.ts. The page in a browser:
 * tests/visual/jian.spec.ts.
 */
import { readFileSync } from "node:fs";
import { AUDIENCE, JIAN, wayBack } from "../src/tools/jianDoor";
import { AUDIENCES, PASSED } from "../worker/handoffCodes";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(got === want, `${msg} → ${JSON.stringify(got)}${got === want ? "" : `, wanted ${JSON.stringify(want)}`}`);

// 1. where a code goes
eq(JIAN, "https://jian.changle.ca", "见山's address is written out");
ok((AUDIENCES as readonly string[]).includes(AUDIENCE) && (PASSED as readonly string[]).includes(AUDIENCE), "the accounts service makes codes for the audience this page asks for, and trades them for a pass");
const code = "kq3B7xT0aVY2uW9nL5dR8sH1cJ6mP4zE-_AbCdEfGhI";
eq(wayBack(code), `https://jian.changle.ca/#h=${code}`, "a code rides in the fragment of 见山's own address");
for (const bad of [undefined, null, 7, {}, "", "short", "n".repeat(129), `${code}&to=https://elsewhere.example`, `${code}#x`, `${code}/..`, "@elsewhere.example/aaaaaaaaaaaaaaaaaaaa", "has space in it and is long enough"])
  eq(wayBack(bad), null, `what is not a code is taken nowhere (${String(bad).slice(0, 14) || "empty"})`);
for (const odd of ["a".repeat(20), "-".repeat(20), "_".repeat(128)]) eq(new URL(wayBack(odd)!).href, `https://jian.changle.ca/#h=${odd}`, "every shape a code can have lands there");

// 2. the page: the one address it leaves for is the one above
const page = readFileSync(new URL("../src/tools/Jian.tsx", import.meta.url), "utf8");
const leaves = [...page.matchAll(/window\.location\.(\w+)\(([^)]*)\)/g)].map((m) => `${m[1]}(${m[2]})`);
ok(JSON.stringify([...new Set(leaves)].sort()) === JSON.stringify(["replace(`${JIAN}/`)", "replace(to)"]), `the page leaves by wayBack's address, or for 见山's front page, and no other way (${leaves.join(", ")})`);
// (nor any other way out of a page, whatever it's called by)
const rest = page.replace(/window\.location\.replace\(/g, "").replace(/\/\*\*[\s\S]*?\*\/|\/\/ .*/g, "");
ok(!/\blocation\b|\bopen\(|\bnew [A-Z]|\bfetch\(|sendBeacon|navigator|<(img|form|iframe|script|link)\b|\bsrc=|\bimport\(/.test(rest), "nothing in it could carry the code anywhere else");
ok(/const to = wayBack\(code\);/.test(page), "the address it leaves for with a code is wayBack's");
ok(JSON.stringify([...page.matchAll(/href=(\S+)/g)].map((m) => m[1])) === JSON.stringify(["{`${JIAN}/`}>"]), "its one link is to 见山");
ok(!/location\.(href|search|hash|pathname)|URLSearchParams|document\.referrer|window\.open|\.href\s*=/.test(page), "it reads nothing of the address, and opens nothing");
ok(/body: \{ aud: AUDIENCE, nonce \}/.test(page), "it asks for a code for 见山, bound to the nonce it was opened with");
ok(!/localStorage|sessionStorage|document\.cookie|console\./.test(page), "the code and the nonce are kept nowhere and written to no log");

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall ok");
