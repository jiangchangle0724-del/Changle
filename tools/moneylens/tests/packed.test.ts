// The dictionary goes out packed (scripts/pack.mjs) and is taken apart in the browser (src/core/packed.ts): every entry
// comes back as it is written, in its place, and it is worth it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { pack } from "../scripts/pack.mjs";
import { DICTIONARY } from "../src/app/dictionary";
import { unpacked } from "../src/core/packed";

test("the dictionary taken apart again is the dictionary, entry by entry and in its order", () => {
  assert.deepEqual(unpacked(pack(DICTIONARY)), DICTIONARY);
  const few = [{ phrase: "NO FRILLS", name: "No Frills", category: "groceries" }, { phrase: "NOFRILLS", name: "No Frills", category: "groceries" }, { phrase: "T&T SUPERMARKETS", name: "T&T Supermarket", category: "groceries" }, { phrase: "ÉPICERIE", name: "Épicerie", category: "dining" }];
  assert.equal(pack(few), "#groceries\nNO FRILLS\nNOFRILLS=\nT&T SUPERMARKETS=T&T Supermarket\n#dining\nÉPICERIE");
  assert.deepEqual(unpacked(pack(few)), few);
  for (const bad of [{ phrase: "A=B", name: "A", category: "dining" }, { phrase: "#A", name: "A", category: "dining" }, { phrase: "A", name: "", category: "dining" }, { phrase: "A", name: "B=C", category: "dining" }]) assert.throws(() => pack([bad]), /cannot be packed/);
});

test("packed, it is at least a quarter less to download", () => {
  const size = (text: string): number => gzipSync(text, { level: 9 }).length;
  assert.ok(size(pack(DICTIONARY)) < size(JSON.stringify(DICTIONARY).replace(/"(phrase|name|category)":/g, "$1:")) * 0.75);
});
