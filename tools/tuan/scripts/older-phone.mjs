// The built pages as an iPhone that stopped at iOS 15 (an iPhone 7, Safari 15.6) has them: what came after isn't there, a
// pattern that looks behind itself throws, and a style it can't read is as if it weren't written. It isn't that Safari: it
// shows what stops and what falls off a page, not how that phone draws, scrolls or sounds. tests/e2e/older.spec.ts walks
// through the pages with it every time; to see them yourself, or to run every test that way, ask the build for it:
//   OLDER_PHONE=1 npm run dev
//   OLDER_PHONE=1 npx playwright test
// (There a file that isn't text, Excel, Word or PDF, can't be read and there are no notifications, as on that phone: the tests of
// those fail, table-file and one in install, and so does the one of a picture that grows from one page into the next, in holds.)
// The same idea for the whole site: site/scripts/older_phone.mjs.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Runs before anything else of the page's. */
export const before = () => {
  if (globalThis.__older) return;
  Object.defineProperty(globalThis, "__older", { value: 1 });
  const Now = RegExp;
  const made = new Proxy(Now, {
    construct(target, [source, flags], as) {
      if (/\(\?<[=!]/.test(source instanceof Now ? source.source : String(source))) throw new SyntaxError("Invalid regular expression: invalid group specifier name");
      return Reflect.construct(target, [source, flags], as === made ? target : as);
    },
    apply: (target, self, args) => new made(...args),
  });
  globalThis.RegExp = made;
  const gone = (from, names) => {
    for (const name of names.split(" ")) {
      if (!from || !(name in from)) continue;
      try {
        delete from[name];
        if (name in from) Object.defineProperty(from, name, { value: undefined, configurable: true });
      } catch {
        // (one that can't be taken away stays)
      }
    }
  };
  gone(Array.prototype, "toSorted toReversed toSpliced with");
  gone(Array, "fromAsync");
  gone(Object, "groupBy");
  gone(Map, "groupBy");
  gone(Promise, "withResolvers try");
  gone(String.prototype, "isWellFormed toWellFormed");
  gone(Set.prototype, "union intersection difference symmetricDifference isSubsetOf isSupersetOf isDisjointFrom");
  gone(globalThis.Iterator?.prototype, "map filter take drop flatMap reduce toArray forEach some every find");
  gone(URL, "canParse parse");
  gone(URLSearchParams.prototype, "size");
  gone(AbortSignal, "timeout any");
  gone(Document.prototype, "startViewTransition adoptedStyleSheets");
  gone(HTMLElement.prototype, "showPopover hidePopover togglePopover popover");
  gone(HTMLInputElement.prototype, "showPicker");
  gone(globalThis.CanvasRenderingContext2D?.prototype, "roundRect createConicGradient filter letterSpacing reset fontKerning");
  gone(Navigator.prototype, "wakeLock userActivation vibrate locks setAppBadge clearAppBadge");
  gone(CSS, "registerProperty highlights");
  gone(globalThis, "requestIdleCallback cancelIdleCallback OffscreenCanvas CompressionStream DecompressionStream Notification PushManager navigation PageRevealEvent PageSwapEvent");
  const can = CSS.supports.bind(CSS);
  CSS.supports = (name, value = "") => !/color-mix|\dcq|\(from |subgrid|overflow.*clip/.test(`${name} ${value}`) && (value ? can(name, value) : can(name));
};

/** What its style sheets can't say, and what it's made into so that no browser can. */
const UNREAD = [
  [/color-mix\(/g, "x-color-mix("],
  [/\(from /g, "(x-from "],
  [/(\d)cq(w|h|i|b|min|max)\b/g, "$1xcq$2"],
  [/@container\b/g, "@x-container"],
  [/container(-type|-name)?:/g, "x-container$1:"],
  [/@property\b/g, "@x-property"],
  [/(overflow(?:-[a-z]+)?: ?(?:visible )?)clip/g, "$1x-clip"],
  [/\bsubgrid\b/g, "x-subgrid"],
  [/(\d)(r?lh)\b/g, "$1x$2"],
  [/\blinear\(/g, "x-linear("],
  [/text-wrap(-mode|-style)?:/g, "x-text-wrap$1:"],
  [/@starting-style\b/g, "@x-starting-style"],
  [/@view-transition\b/g, "@x-view-transition"],
  [/@media ?\([^){]*[<>][^{]*\{/g, "@media not all{"],
  [/scrollbar-(width|gutter|color):/g, "x-scrollbar-$1:"],
  [/\ballow-discrete\b/g, "x-allow-discrete"],
];

export const unread = (css) => UNREAD.reduce((text, [what, as]) => text.replace(what, as), css);

/** The pages built into `dist`, made so. */
export function makeOlder(dist) {
  for (const file of readdirSync(dist, { recursive: true, encoding: "utf8" })) {
    const path = join(dist, file);
    if (file.endsWith(".css")) writeFileSync(path, unread(readFileSync(path, "utf8")));
    // (the scripts bring each other in first, so each begins with it)
    if (/^assets[\\/].*\.js$/.test(file)) writeFileSync(path, `(${before})();\n${readFileSync(path, "utf8")}`);
  }
  console.log("  as an iPhone on iOS 15 has them (scripts/older-phone.mjs)");
}
