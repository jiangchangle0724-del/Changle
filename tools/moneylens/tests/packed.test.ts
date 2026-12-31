// The merchants the app knows go out packed (scripts/pack.mjs), as a file of their own that the app fetches beside the
// opening of a vault (src/web/shopsload.ts) and takes apart in the browser (src/core/packed.ts): every entry and every
// Chinese name comes back as it is written, in its place, it is worth it, and there is never half a list.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { pack, shops } from "../scripts/pack.mjs";
import { DICTIONARY } from "../src/app/dictionary";
import { ZH_NAMES } from "../src/app/dictionary-zh";
import * as here from "../src/app/shops";
import { unpacked } from "../src/core/packed";
import * as later from "../src/web/shopsload";

test("the merchants taken apart again are the merchants, entry by entry and in their order, with their Chinese names", () => {
  assert.deepEqual(unpacked(pack(DICTIONARY, ZH_NAMES)), { list: DICTIONARY, names: ZH_NAMES });
  const few = [{ phrase: "NO FRILLS", name: "No Frills", category: "groceries" }, { phrase: "NOFRILLS", name: "No Frills", category: "groceries" }, { phrase: "T&T SUPERMARKETS", name: "T&T Supermarket", category: "groceries" }, { phrase: "ÉPICERIE", name: "Épicerie", category: "dining" }];
  const packed = "#groceries\nNO FRILLS\nNOFRILLS=\nT&T SUPERMARKETS=T&T Supermarket\n#dining\nÉPICERIE";
  assert.equal(pack(few), packed);
  assert.deepEqual(unpacked(packed), { list: few, names: {} });
  assert.equal(pack(few, { "T&T Supermarket": "大统华" }), `${packed}\n#\nT&T Supermarket=大统华`);
  assert.deepEqual(unpacked(`${packed}\n#\nT&T Supermarket=大统华`), { list: few, names: { "T&T Supermarket": "大统华" } });
  for (const bad of [{ phrase: "A=B", name: "A", category: "dining" }, { phrase: "#A", name: "A", category: "dining" }, { phrase: "A", name: "", category: "dining" }, { phrase: "A", name: "B=C", category: "dining" }, { phrase: "", name: "A", category: "dining" }, { phrase: "A", name: "A", category: "" }]) assert.throws(() => pack([bad]), /cannot be packed/);
  for (const [name, chinese] of [["A=B", "甲"], ["#A", "甲"], ["", "甲"], ["A", ""], ["A", "甲=乙"], ["A", "甲\n乙"]]) assert.throws(() => pack(few, { [name!]: chinese! }), /cannot be packed/);
});

test("packed, they are at least a quarter less to download", () => {
  const size = (text: string): number => gzipSync(text, { level: 9 }).length;
  assert.ok(size(pack(DICTIONARY)) < size(JSON.stringify(DICTIONARY).replace(/"(phrase|name|category)":/g, "$1:")) * 0.75);
});

test("the app fetches them once and has them whole; where they do not come it says so, has none, and asks again when told to", async () => {
  // (the two stand in for each other: scripts/pack.mjs)
  const same: typeof here = later;
  assert.deepEqual(Object.keys(later).sort(), Object.keys(here).sort());
  assert.equal(await here.shopsHere(), true);
  const g = globalThis as unknown as { SHOPS?: string; fetch: typeof fetch }, was = g.fetch, asked: string[] = [];
  g.SHOPS = "/assets/shops-AAAA1111.txt";
  let answer: () => Promise<Response> = () => Promise.reject(new TypeError("no connection"));
  g.fetch = ((path: string) => { asked.push(path); return answer(); }) as typeof fetch;
  try {
    assert.equal(same.DICTIONARY, undefined, "no list at all before, not an empty one");
    assert.equal(await same.shopsHere(), false);
    answer = async () => new Response("no such thing", { status: 404 });
    assert.equal(await same.shopsHere(), false);
    assert.equal(same.DICTIONARY, undefined);
    answer = async () => new Response(await shops());
    assert.deepEqual(await Promise.all([same.shopsHere(), same.shopsHere()]), [true, true]);
    assert.equal(await same.shopsHere(), true);
    assert.deepEqual(asked, Array.from({ length: 3 }, () => "/assets/shops-AAAA1111.txt"), "asked for once more after each failure, and never again once they are here");
    assert.deepEqual(same.DICTIONARY, DICTIONARY);
    assert.deepEqual(same.ZH_NAMES, ZH_NAMES);
  } finally {
    g.fetch = was;
    delete g.SHOPS;
  }
});
