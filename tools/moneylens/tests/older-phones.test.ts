// A phone that is not the newest opens the app: nothing it runs or wears is beyond Safari 15.4 or so. What such a browser
// cannot read is not a missing nicety but an empty page (a pattern that looks behind itself, before iOS 16.4) or white
// words on white (color-mix, before iOS 16.2). The walk opens the app as one (scripts/check-app.ts).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { mixer } from "../scripts/mix.mjs";
import { swap } from "../src/core/text";

const under = (folder: string): string[] => readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name)).map((name) => `${folder}/${name}`);

test("no pattern the app runs looks behind itself", () => {
  // (the server's own, and the fixture maker, are no part of the app)
  const files = [...under("src").filter((name) => !/^src[/\\](?:server|fixture)[/\\]/.test(name)), ...under("web/app"), ...under("web/demo")];
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((name) => /\(\?<[=!]/.test(readFileSync(name, "utf8"))), [], "ask what stands before a match with swap (src/core/text.ts)");
});

test("swap: a run is changed only after what it may follow, and a refused one is looked at again from its next character", () => {
  const cut = (text: string): string => swap(text, /\d{3,}/g, (before) => !before.endsWith("*"), (run) => `<${run}>`);
  assert.deepEqual(["", "12", "123", "a 1234 b 567", "*1234", "*123", "1234*5678 90123"].map(cut), ["", "12", "<123>", "a <1234> b <567>", "*1<234>", "*123", "<1234>*5<678> <90123>"]);
  // (the pattern keeps no place between two texts)
  assert.deepEqual([cut("123456"), cut("123")], ["<123456>", "<123>"]);
});

const sheets = ["web/app/fonts/fonts.css", "web/app/tokens.css", "web/app/styles.css", ...readdirSync("web/app/styles").map((name) => `web/app/styles/${name}`)].map((path) => readFileSync(path, "utf8"));

test("colours that never change are mixed while building; one known only on the page keeps its mix, with a plain colour behind it", () => {
  const css = ":root { --ink: #000; --paper: #ffffff; --half: color-mix(in oklab, var(--ink) 50%, var(--paper)); --base: var(--ink); --veil: color-mix(in srgb, var(--ink) 24%, transparent) }\n.dark { --base: var(--paper); }";
  const mix = mixer(`${css}\n.a { --card: var(--paper) }`);
  assert.match(mix(css), /--half: #636363; --base: var\(--ink\); --veil: rgba\(0, 0, 0, 0\.24\)/);
  assert.equal(mix(".b { color: color-mix(in oklab, #ff0000 100%, #0000ff); margin: 0 }"), ".b { color: #ff0000; margin: 0 }");
  // (what a part of the page sets anew: the mix stays, and what stands behind it takes the page's own; of a card's colour, the larger part)
  assert.equal(mix(".c { color: color-mix(in oklab, var(--paper) 100%, var(--base)); }").replace(/\s+/g, " "), ".c { color: color-mix(in oklab, var(--paper) 100%, var(--base)); }@supports not (color: color-mix(in srgb, red, red)) {.c { color: #ffffff}}");
  assert.equal(mix(".d { background: linear-gradient(color-mix(in oklab, var(--card) 80%, var(--paper)), var(--card)); }").split("red)) {")[1], ".d { background: linear-gradient(var(--card), var(--card))}}");
  assert.equal(mix(".e { background: color-mix(in oklab, currentColor 13%, var(--paper)) }").split("red)) {")[1], ".e { background: var(--paper) }}");
  assert.throws(() => mix(".f { color: color-mix(in hsl, #000 10%, #fff) }"), /another way than the others/);
});

test("every rule of the app that still mixes has its plain one", () => {
  const mix = mixer(sheets.join("\n"));
  let left = 0;
  for (const sheet of sheets) {
    const made = mix(sheet), plain = [...made.matchAll(/@supports not \(color: color-mix\(in srgb, red, red\)\) \{((?:[^{}]*\{[^{}]*\})*)\}/g)].map((m) => m[1]!).join("\n"), rest = made.replace(/@supports not \(color: color-mix\(in srgb, red, red\)\) \{(?:[^{}]*\{[^{}]*\})*\}/g, "");
    assert.ok(!plain.includes("color-mix("));
    for (const [, selector] of rest.matchAll(/([^{}]+)\{[^{}]*color-mix\([^{}]*\}/g)) { left++; assert.ok(plain.includes(`${selector!.trim()} {`), selector); }
  }
  assert.ok(left > 20 && left < 45, `${left} rules mix a colour that is known only on the page`);
});

test("what PDF.js takes for granted is filled in where a phone lacks it, and left alone where it has it", async () => {
  type Made = { promise: Promise<unknown>; resolve(value: unknown): void; reject(why: unknown): void };
  const on = Promise as unknown as { withResolvers?: () => Made }, own = on.withResolvers;
  try {
    delete on.withResolvers;
    await import("../web/app/older");
    const [kept, refused] = [on.withResolvers!(), on.withResolvers!()];
    kept.resolve(7);
    refused.reject(new Error("no"));
    assert.equal(await kept.promise, 7);
    await assert.rejects(refused.promise, /no/);
  } finally {
    if (own) on.withResolvers = own;
  }
});
