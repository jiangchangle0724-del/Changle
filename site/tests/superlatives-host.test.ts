/**
 * 最佳称号's host (src/party/superlatives/lines.ts): each line's recording is found by its words, so a word
 * changed here or in the script that records them (scripts/superlatives_voices.ts) is a line nobody hears.
 * A title without a recording is fine (it just isn't read out); the lines between the titles all have one.
 * Run from site/: npx tsx tests/superlatives-host.test.ts
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { TITLES } from "../src/data/superlatives";
import { HOST, leadIn, nameOf, RECORDED, saidHow, type Tongue } from "../src/party/superlatives/lines";

const at = (lang: Tongue, file = "") => join("public/sounds/superlatives", lang, file);

assert.equal(nameOf("下一个奖！"), "0dc3dam", "the names of what is recorded already");
assert.equal(nameOf("Next award!"), "1l5ukrc");

for (const lang of ["zh", "en"] as const) {
  const between = Object.values(HOST).flatMap((ways) => ways.map((w) => w[lang]));
  const lines = [...new Set([...between, ...TITLES.map((t) => t[lang])])];
  const names = lines.map(nameOf);
  assert.equal(new Set(names).size, lines.length, `${lang}: no two lines have one name`);

  const lost = between.filter((line) => !existsSync(at(lang, `${nameOf(line)}.mp3`)));
  assert.deepEqual(lost, [], `${lang}: what the host says between the titles is recorded`);

  const files = readdirSync(at(lang));
  const old = files.filter((f) => !names.includes(f.replace(/\.mp3$/, "")));
  assert.deepEqual(old, [], `${lang}: nothing is kept that nobody says any more`);
  // (a sign comes down in half a second: what is read then has to be here by then)
  const heavy = files.filter((f) => statSync(at(lang, f)).size > 45_000);
  assert.deepEqual(heavy, [], `${lang}: every line is quick to fetch`);

  const silent = TITLES.filter((t) => !files.includes(`${nameOf(t[lang])}.mp3`));
  const bleeped = silent.filter((t) => saidHow(t) === "bleep");
  const lostToo = silent.filter((t) => !bleeped.includes(t)).map((t) => t[lang]);
  console.log(`ok   ${lang}: ${files.length} lines recorded, ${bleeped.length} of the 18+ titles bleeped${lostToo.length ? `; not read out: ${lostToo.join(" / ")}` : ""}`);
}

// what the host does with each title: read out up to RECORDED; the 18+ ones after it bleeped; the table's own left to the table
for (const lang of ["zh", "en"] as const)
  for (const [i, t] of TITLES.entries()) assert.equal(existsSync(at(lang, `${nameOf(t[lang])}.mp3`)), i < RECORDED, `${t.zh} (${lang}): RECORDED in lines.ts is where the recordings end`);
assert.deepEqual([saidHow(TITLES[0]), saidHow(TITLES[TITLES.length - 1]), saidHow({ zh: "今晚最会点歌", en: "今晚最会点歌" })], ["read", "bleep", null]);
assert.ok(TITLES.every((t) => saidHow(t)), "no title of ours passes in silence");

const at5 = (round: number, o: { year?: boolean; again?: boolean } = {}) => leadIn({ round, total: 5, year: !!o.year, again: !!o.again });
assert.deepEqual([at5(1), at5(2), at5(4), at5(5)], ["welcome", "next", "next", "last"]);
assert.equal(at5(1, { year: true }), "year");
assert.deepEqual([at5(1, { again: true }), at5(5, { again: true })], [null, null], "a title swapped for another is only read");
console.log("ok   The first award is welcomed, the last announced as the last, a swapped title just read.");
