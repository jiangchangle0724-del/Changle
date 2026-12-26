/**
 * What the built site is on an iPhone that stopped at iOS 15 (an iPhone 7, say): a copy of dist with what Safari 15.6 can't
 * read made unreadable, and what it doesn't have taken away. It isn't that Safari: it shows which files don't run and what
 * falls off a page, not how that phone draws, scrolls or sounds.
 *
 *   npm run build && node scripts/older_phone.mjs /tmp/older
 *   npx vite preview --outDir /tmp/older --port 4179        then open it, or point a check's --base at it
 *
 * It says which files such a phone can't run at all: a pattern written out in one that looks behind itself, (?<=…) or (?<!…),
 * is enough (iOS before 16.4). Made while the site runs, by new RegExp, one only stops what asked for it.
 */
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const DIST = fileURLToPath(new URL("../dist", import.meta.url));
const to = process.argv[2] && resolve(process.argv[2]);
if (!to || to === DIST) throw new Error("where to put the copy: node scripts/older_phone.mjs /tmp/older");
const LOOKS_BEHIND = /\(\?<[=!]/;

/** Runs before anything of the site's: what came after Safari 15.6 isn't there. (Playwright itself needs checkVisibility.) */
const before = () => {
  const Now = RegExp;
  window.RegExp = new Proxy(Now, {
    construct(made, [source, flags], as) {
      if (/\(\?<[=!]/.test(source instanceof Now ? source.source : String(source))) throw new SyntaxError("Invalid regular expression: invalid group specifier name");
      return Reflect.construct(made, [source, flags], as === window.RegExp ? made : as);
    },
  });
  const gone = (from, names) => {
    for (const name of names.split(" ")) {
      if (!from || !(name in from)) continue;
      delete from[name];
      if (name in from) Object.defineProperty(from, name, { value: undefined, configurable: true });
    }
  };
  gone(Array.prototype, "toSorted toReversed toSpliced with");
  gone(Array, "fromAsync");
  gone(Object, "groupBy");
  gone(Map, "groupBy");
  gone(Promise, "withResolvers try");
  gone(Set.prototype, "union intersection difference symmetricDifference isSubsetOf isSupersetOf isDisjointFrom");
  gone(window.Iterator?.prototype, "map filter take drop flatMap reduce toArray forEach some every find");
  gone(URL, "canParse parse");
  gone(AbortSignal, "timeout any");
  gone(Document.prototype, "startViewTransition adoptedStyleSheets");
  gone(HTMLElement.prototype, "showPopover hidePopover togglePopover popover");
  gone(CanvasRenderingContext2D.prototype, "roundRect createConicGradient filter letterSpacing reset");
  gone(Navigator.prototype, "wakeLock userActivation vibrate locks");
  gone(CSS, "registerProperty highlights");
  gone(window, "requestIdleCallback cancelIdleCallback OffscreenCanvas CompressionStream DecompressionStream Notification PushManager navigation");
  const can = CSS.supports.bind(CSS);
  CSS.supports = (name, value = "") => !/color-mix|\dcq|\(from |subgrid|overflow.*clip/.test(`${name} ${value}`) && (value ? can(name, value) : can(name));
};

/** What its style sheets can't say: the declaration, or the whole block, is as if it weren't there. */
const UNREAD = [
  ["color-mix()", /color-mix\(/g, "x-color-mix("],
  ["colours out of colours", /\(from /g, "(x-from "],
  ["cqw and its like", /(\d)cq(w|h|i|b|min|max)\b/g, "$1xcq$2"],
  ["@container", /@container\b/g, "@x-container"],
  ["@property", /@property\b/g, "@x-property"],
  ["overflow: clip", /(overflow(?:-[a-z]+)?: ?(?:visible )?)clip/g, "$1x-clip"],
  ["subgrid", /\bsubgrid\b/g, "x-subgrid"],
  ["lh", /(\d)(r?lh)\b/g, "$1x$2"],
  ["(width > …)", /@media ?\([^){]*[<>][^{]*\{/g, "@media not all{"],
];

rmSync(to, { recursive: true, force: true });
cpSync(DIST, to, { recursive: true });
const found = {};
const stopped = [];
for (const file of readdirSync(to, { recursive: true, encoding: "utf8" })) {
  const path = join(to, file);
  if (file.endsWith(".html")) writeFileSync(path, readFileSync(path, "utf8").replace("<head>", () => `<head><script>(${before})()</script>`));
  if (file.endsWith(".css")) {
    let css = readFileSync(path, "utf8");
    for (const [name, re, by] of UNREAD) {
      found[name] = (found[name] ?? 0) + (css.match(re)?.length ?? 0);
      css = css.replace(re, by);
    }
    writeFileSync(path, css);
  }
  if (!file.endsWith(".js")) continue;
  const js = readFileSync(path, "utf8");
  if (!LOOKS_BEHIND.test(js)) continue;
  const bad = [];
  const look = (node) => {
    if (ts.isRegularExpressionLiteral(node) && LOOKS_BEHIND.test(node.text)) bad.push(node.text);
    ts.forEachChild(node, look);
  };
  look(ts.createSourceFile(file, js, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS));
  if (!bad.length) continue;
  stopped.push(`${file}: ${bad.map((x) => x.slice(0, 80)).join("  ")}`);
  writeFileSync(path, `new RegExp("(?<!a)b");\n${js}`);
}
console.log("in the style sheets, unread there:", Object.entries(found).map(([name, n]) => `${name} ${n}`).join(", "));
console.log(stopped.length ? `files that don't run there at all:\n  ${stopped.join("\n  ")}` : "every file runs there");
