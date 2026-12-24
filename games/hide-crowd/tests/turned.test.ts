// A round's picture lying on its side in an upright page (client turned.ts): the stylesheet asks everything about the
// screen's size twice (scripts/turn-css.mjs), and where a finger is, or a box, is read in the picture.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { boxOf, inPicture, turned, turnPicture, wide } from "../src/client/turned";

// (a script of the build's: plain JavaScript, without types)
const { turnable } = (await import(new URL("../scripts/turn-css.mjs", import.meta.url).href)) as { turnable: (css: string) => string };
const styles = readFileSync(new URL("../src/client/styles.css", import.meta.url), "utf8");
const flat = (css: string) => css.replace(/\s+/g, " ").trim();

test("a rule about the screen's size is said twice: for the page as it is, and for a picture on its side in it", () => {
  assert.equal(
    flat(turnable("@media (orientation: landscape) and (max-height: 600px) { .a, .b:is(.c, .d) { top: 1px } }")),
    flat(`@media (orientation: landscape) and (max-height: 600px) { :where(:root:not(.is-turned)) .a, :where(:root:not(.is-turned)) .b:is(.c, .d) { top: 1px } }
      @media (orientation: portrait) and (max-width: 600px) { :where(:root.is-turned) .a, :where(:root.is-turned) .b:is(.c, .d) { top: 1px } }`)
  );
  // (the root itself, and a rule inside a rule)
  assert.equal(
    flat(turnable("@media (min-width: 900px) { :root { --x: 1 } @media (hover: hover) { .a { top: 1px } } }")),
    flat(`@media (min-width: 900px) { :root:where(:not(.is-turned)) { --x: 1 } @media (hover: hover) {:where(:root:not(.is-turned)) .a { top: 1px }} }
      @media (min-height: 900px) { :root:where(.is-turned) { --x: 1 } @media (hover: hover) {:where(:root.is-turned) .a { top: 1px }} }`)
  );
});

test("everything else in the stylesheet is left as it's written", () => {
  const css = `/* { */ .a { content: "}"; } @media (prefers-reduced-motion: reduce) { .a { top: 0 } }\n@keyframes k { to { top: 0 } }`;
  assert.equal(turnable(css), css);
  assert.throws(() => turnable(".a { top: 0"), /never closes/);
  assert.throws(() => turnable("@media (min-width: 9px) { @keyframes k { to { top: 0 } } }"), /not inside/);
  const whole = turnable(styles);
  assert.equal(whole.split("{").length, whole.split("}").length);
  assert.equal([...whole.matchAll(/:where\(:root\.is-turned\)/g)].length, [...whole.matchAll(/:where\(:root:not\(\.is-turned\)\)/g)].length);
});

test("sizes by the screen, and its edges, go by the picture: --dvh, --vw and --safe-*", () => {
  const said = styles.replace(/\/\*[\s\S]*?\*\//g, "");
  const raw = [...said.matchAll(/^.*(?:\d(?:dvh|svh|lvh|vh|dvw|vw)\b|env\().*$/gm)].map(([line]) => line.trim());
  // (their own definitions; the box of the picture itself, which is the page's; and the veil behind a sheet, which is
  // turned back the way the page lies)
  const allowed = [/^--(dvh|vw|safe-\w+): /, /^width: 100dv[hw];$/, /^height: 100dv[wh];$/, /^transform: translateX\(100dvw\) rotate\(90deg\);$/, /^transform: translateY\(100dvw\) rotate\(-90deg\);$/, /^@supports not/];
  assert.deepEqual(raw.filter((line) => !allowed.some((one) => one.test(line))), []);
});

test("a finger and a box are read in the picture: its top left corner is the page's top right one", () => {
  const classes = new Set<string>();
  const list = { contains: (name: string) => classes.has(name), toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) };
  Object.assign(globalThis, { document: { documentElement: { classList: list } }, window: { innerWidth: 390, innerHeight: 844 } });
  try {
    const el = { getBoundingClientRect: () => ({ left: 10, top: 20, right: 110, bottom: 60, width: 100, height: 40 }) } as unknown as Element;
    assert.deepEqual(inPicture(380, 5), { x: 380, y: 5 });
    assert.equal(wide(), false);
    turnPicture(true);
    assert.ok(turned());
    assert.equal(wide(), true);
    assert.deepEqual(inPicture(390, 0), { x: 0, y: 0 });
    assert.deepEqual(inPicture(380, 5), { x: 5, y: 10 });
    // (a thumb going down the page goes to the picture's right; one going to the page's left goes down it)
    assert.deepEqual([inPicture(200, 340).x - inPicture(200, 300).x, inPicture(160, 300).y - inPicture(200, 300).y], [40, 40]);
    assert.deepEqual(boxOf(el), { left: 20, top: 280, right: 60, bottom: 380, width: 40, height: 100 });
    turnPicture(false);
    assert.equal(turned(), false);
  } finally {
    for (const name of ["document", "window"]) Reflect.deleteProperty(globalThis, name);
  }
});
