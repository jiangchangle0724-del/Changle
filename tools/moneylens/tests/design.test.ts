// The app's pages follow changle.ca's design rules (docs/DESIGN.md in the repository): the same
// tokens as the site, bright paper and ink (C23), no color or type size written out in the stylesheet, every
// word in both languages. And they keep to what the page's content security policy allows
// (src/server/worker.ts, `PAGE_POLICY`): nothing written into the page to run or to style, and
// nothing from anywhere but this origin.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import type { ComponentChildren, VNode } from "preact";
import { amounts, parted } from "../web/app/ui/sentence";

const here = (path: string) => new URL(path, import.meta.url);
const read = (path: string): string => readFileSync(here(path), "utf8");
const dictionaries = ["../web/app/first-words.ts", "../web/app/door-words.ts", "../web/app/consent-words.ts", "../web/app/demo-words.ts", "../web/app/i18n.ts"].map((path) => ({ path, text: read(path) }));
const sheets = ["styles.css", ...readdirSync(here("../web/app/styles")).map(name => `styles/${name}`)]
  .map(name => read(`../web/app/${name}`).replace(/\/\*[\s\S]*?\*\//g, ""));
const styles = sheets.join("\n");
const siteTokens = here("../../../site/src/styles/tokens.css");
const screens = ["../web/app/main.tsx", "../web/app/screenStyles.ts", ...readdirSync(here("../web/app/ui")).map((name) => `../web/app/ui/${name}`)].map((path) => ({ path, text: read(path) }));

test("the site's tokens are unchanged, followed only by MoneyLens navigation tokens", { skip: !existsSync(siteTokens) && "the site isn't beside this tool" }, () => {
  const [shared, motion, ...extra] = read("../web/app/tokens.css").split("\n/* MoneyLens navigation */\n");
  assert.equal(shared, readFileSync(siteTokens, "utf8"));
  assert.deepEqual(extra, []);
  assert.deepEqual(motion?.trim().split("\n").map(line => line.trim().split(": ")[0]), [
    ":root {", "--dur-push", "--ease-push", "--page-depth", "--page-dim", "--dur-tab", "--ease-settle", "--dur-press", "--press-scale", "}",
  ]);
});

test("no color is written out: every one comes from a token", () => {
  const raw = styles.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/gi) ?? [];
  assert.deepEqual(raw, [], "use var(--…) from tokens.css (color-mix of two tokens is fine)");
});

test("type sizes come from the tokens", () => {
  const sizes = [...styles.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((value) => !/^var\(--text-[a-z0-9]+\)$/.test(value));
  assert.deepEqual(sizes, [], "font sizes use --text-*");
  const fonts = [...styles.matchAll(/\bfont:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((value) => value !== "inherit");
  assert.deepEqual(fonts, [], "no font shorthand but inherit");
});

test("corners, shadows and timings come from the tokens", () => {
  const shadows = [...styles.matchAll(/box-shadow:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((value) => value !== "none" && !/^var\(--(shadow-[a-z]+|glow)\)$/.test(value) && !/^inset 0 0 0 [12]px var\(--[a-z0-9-]+\)$/.test(value));
  assert.deepEqual(shadows, [], "shadows use --shadow-* (an inset ring of a token color is fine)");
  const corners = [...styles.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((value) => !/^var\(--r-[a-z]+\)$/.test(value));
  assert.deepEqual(corners, [], "corners use --r-*");
  const times = styles.match(/\b\d+(\.\d+)?m?s\b/g) ?? [];
  assert.deepEqual(times, [], "durations use --dur-*");
});

// Told to keep words whole, Safari ends a line at a space and nowhere else, and then cuts whatever does not fit wherever
// it stands: an amount in two, a full stop on a line of its own. No other browser shows it (scripts/ios/webkit.mjs does).
test("a sentence whose words are kept whole says where its lines may end", () => {
  const kept = [...styles.matchAll(/([^{}]+)\{[^{}]*word-break: keep-all/g)].map((m) => m[1]!.trim());
  assert.deepEqual(kept.sort(), [".demo-notice p", ".import-destination > p", ".import-maybe > p", ".month-blind", ".saved-said .lead", ".year-body", ":is(.month-story, .insight-words, .sort-prompt-text > *, .accounts-said, .note > span)"], "give a new one's words to `parted` or `amounts` (ui/sentence.tsx), and add it here");
  for (const [file, said] of [["common", "parted(part)"], ["Import", 'class="lead">{parted(t('], ["MonthCard", "parted(t("], ["Answer", "amounts(t("], ["Insights", 'class="insight-words" id={id}>{amounts('], ["Dashboard", "{parted(said)}</span>"], ["Dashboard", "{parted(why)}"], ["Accounts", "accounts-said\">{parted(said)}"], ["Demo", 'parted(t("demoNotice"))'], ["MaybeHeld", "<p>{parted(said)}</p>"], ["Year", '<p class="year-body">{parted(children)}</p>']]) assert.ok(read(`../web/app/ui/${file}.tsx`).includes(said!), file);
  const flat = (x: unknown): unknown[] => (Array.isArray(x) ? x.flatMap(flat) : [x]);
  const marks = (x: ComponentChildren): string => flat(x).map((part) => (typeof part === "string" ? part : (part as VNode).type === "wbr" ? "|" : `<${(part as VNode<{ children: string }>).props.children}>`)).join("");
  assert.equal(marks(amounts("外食花了 $279.20，比平时这时多\u00a0-CA$1,146.13。")), "外食花了 <$279.20>，|比平时这时多\u00a0<-CA$1,146.13>。|");
  assert.equal(marks(amounts("Eating out: $279.20 so far, $146.13 more than usual by now.")), "Eating out: <$279.20> so far, <$146.13> more than usual by now.");
  assert.equal(marks(parted("分好了，花在哪、预算才算得准。")), "分好了，|花在哪、|预算才算得准。|");
  assert.equal(marks(parted("同一份账单导入了两次（比如两台设备都导入了）。（几笔）也行")), "同一份账单导入了两次|（比如两台设备都导入了）。|（几笔）|也行");
});

// Chrome shows none of this, and a picture leaves the bars out: scripts/ios/moves.ts films it in Safari's engine, where
// a bar that fades from one state to the next is an empty strip until the page is in.
test("the tabs and the word that all is in step stand still while one screen gives way to the next", () => {
  const still = [...styles.matchAll(/([^{}]+)\{ animation-name: none; \}/g)].flatMap((m) => m[1]!.split(",").map((one) => one.trim()));
  for (const one of ["::view-transition-new(nav)", "::view-transition-new(synced)", "::view-transition-old(synced)"]) assert.ok(still.includes(one), one);
  // (hidden, yet told to move all the same, it left two dead animations behind there at every change)
  assert.match(styles, /::view-transition-old\(nav\) \{ display: none; animation-name: none; \}/);
  // and a page that comes in over another covers all of it, however short it is itself
  assert.match(styles, /\.moving-css\.moving-push \.main::before \{[^}]*height: max\(100%, 100vh\);[^}]*background: var\(--color-bg\);/);
});

// The wallet (Steve's redesign of 2026-11-29, after C23's paper and ink): bright, near-black ink on a cool ground of
// white sheets, ink buttons, amber kept for notices; the shared palette is unchanged.
test("every token used is one that is set: a name that isn't makes its whole line of style nothing", () => {
  const all = [read("../web/app/tokens.css"), styles].join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const set = new Set([...all.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]!));
  // (set from a script: the pull's distance, the sheet's, a figure's place)
  for (const { text } of screens) for (const m of text.matchAll(/["'`](--[\w-]+)["'`]/g)) set.add(m[1]!);
  const unknown = [...new Set([...all.matchAll(/var\((--[\w-]+)\s*\)/g)].map((m) => m[1]!).filter((name) => !set.has(name)))];
  assert.deepEqual(unknown, []);
});

test("the wallet: bright, ink on a cool ground with white sheets, ink buttons, amber for notices", () => {
  assert.match(styles, /--gel:\s*var\(--type-tool\)/);
  assert.match(styles, /--color-bg:\s*color-mix\(in oklab, var\(--night\) [1-9]%, var\(--color-paper\)\)/);
  assert.ok(styles.includes("--color-sheet: var(--color-paper)"));
  assert.ok(styles.includes("--color-text: var(--night)"));
  assert.ok(styles.includes("--font-display: var(--font-text)"));
  assert.match(styles, /color-scheme:\s*light/);
  assert.match(styles, /\.btn-primary\s*\{[^}]*background:\s*var\(--press\)[^}]*color:\s*var\(--on-press\)/);
  assert.match(styles, /--press:\s*var\(--night\)/);
  assert.match(styles, /--on-press:\s*var\(--color-paper\)/);
  for (const ink of ["gel", "success", "danger"]) assert.ok(styles.includes(`--${ink}-ink: color-mix(in oklab,`));
});

test("nothing but a field can be selected, pressing and holding brings up no menu, and a double tap never zooms", () => {
  assert.match(styles, /\bbody\s*\{[^}]*-webkit-touch-callout:\s*none/);
  assert.match(styles, /\bbody\s*\{[^}]*user-select:\s*none/);
  assert.match(styles, /input,\s*textarea\s*\{[^}]*user-select:\s*text/);
  assert.match(styles, /\*,\s*\*::before,\s*\*::after\s*\{[^}]*touch-action:\s*manipulation/);
  // (iPhone Safari looks at touch-action only near something that listens for clicks: the page itself listens)
  assert.match(read("../web/app/main.tsx"), /document\.documentElement\.addEventListener\("click"/);
});

test("with reduced motion, nothing slides or shrinks", () => {
  for (const sheet of sheets) {
    const moving = [...sheet.matchAll(/([^{}]+)\{[^{}]*\b(?:animation|transition):/g)].flatMap(m => m[1]!.trim().split(/\s*,\s*/));
    if (!moving.length) continue;
    const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*)\}\s*$/.exec(sheet);
    assert.ok(reduced, "each moving sheet ends with its own reduced-motion overrides");
    for (const selector of moving) assert.ok(reduced[1]!.includes(`${selector} {`) || reduced[1]!.includes(`${selector},`), `${selector} still moves under reduced motion`);
  }
});

test("every word a person reads is there in both languages", () => {
  const lines = dictionaries.flatMap(({ text }) => text.split("\n").filter((line) => /^  \w+: \{/.test(line)));
  assert.equal(new Set(lines.map((line) => line.split(":")[0])).size, lines.length, "a word belongs in only one table");
  assert.ok(lines.length > 70);
  for (const line of lines) {
    assert.match(line, /zh: "(?:[^"\\]|\\.)+"/, line);
    assert.match(line, /en: "(?:[^"\\]|\\.)+"/, line);
    // what is filled in, is filled in in both
    const [zh, en] = [/zh: "((?:[^"\\]|\\.)+)"/.exec(line)![1]!, /en: "((?:[^"\\]|\\.)+)"/.exec(line)![1]!];
    const placeholders: string[] = zh.match(/\{\w+\}/g) ?? [];
    const picks = /\{(\w+):[^{}|]*\|[^{}|]*\}/g;
    for (const pick of en.matchAll(picks)) assert.ok(placeholders.includes(`{${pick[1]}}`), `pick has no Chinese placeholder: ${line}`);
    assert.deepEqual(placeholders.sort(), (en.replace(picks, "").match(/\{\w+\}/g) ?? []).sort(), line);
  }
  // and no screen says anything of its own: letters or Chinese between tags, or in a label
  for (const { path, text } of screens) {
    // (after a tag, and before the next one: `<p>words</p>`, `<b>words<`; a type's own angle brackets are followed by no tag, and what stands between two branches of a choice is not words)
    const said = [...text.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").matchAll(/<\/?[A-Za-z][^<>]*>\s*([^<>{}\n]*[A-Za-z一-鿿][^<>{}\n]*)\s*</g)].map((m) => m[1]!.trim()).filter((words) => !/^\)|\($|=>|&&|\|\||===/.test(words));
    assert.deepEqual(said, [], `${path} says something that is not in i18n.ts`);
    assert.ok(!/(?:aria-label|title|placeholder|alt)="[^"]*[A-Za-z一-鿿]/.test(text), `${path} has a label written out`);
  }
});

test("what is said about the encryption is what may be said (VAULT-6)", () => {
  const source = dictionaries.map(({ text }) => text).join("\n");
  assert.ok(source.includes("What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records."));
  assert.ok(source.includes("存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。"));
  for (const not of [/stays on your devices/i, /cannot read/i, /钥匙只在你的设备上/, /读不了你存的账/, /读不了你存的交易/, /zero.knowledge/i, /impossible to access/i, /bank.level/i, /military.grade/i, /unhackable/i, /零知识/, /银行级/, /军用级/, /绝对安全/]) assert.ok(!not.test(source), `the app says ${not}`);
});

test("the screens write nothing into the page to run or to style: the page's policy would stop it", () => {
  for (const { path, text } of screens) {
    assert.ok(!/\bstyle=/.test(text), `${path} sets a style on an element`);
    assert.ok(!/dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(text), `${path} writes markup or runs text`);
    assert.ok(!/<script|<style|<iframe|<object|<embed/.test(text), `${path} adds a script, a style, or a frame`);
  }
  const page = read("../web/app/index.html");
  assert.ok(!/<style|\sstyle=|\son[a-z]+=/i.test(page));
  assert.deepEqual([...page.matchAll(/<script[^>]*>/g)].map((m) => m[0]), ['<script type="module" src="/assets/__JS__" data-screens="__SCREENS__">']);
  assert.deepEqual([...page.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]), ["/assets/icon.svg", "/manifest.webmanifest", "/assets/apple-touch-icon.png", "/assets/fonts/figtree.woff2", "/assets/__CSS__", "/assets/__JS__"]);
});

test("the fonts and the styles load from this origin and nowhere else", () => {
  const css = [read("../web/app/fonts/fonts.css"), read("../web/app/tokens.css"), styles].join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.deepEqual([...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]!.replace(/["']/g, "")).sort(), ["/assets/fonts/figtree.woff2", "/assets/fonts/unbounded.woff2"]);
  assert.ok(!/@import/.test(css));
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  assert.equal(faces.length, 2);
  for (const face of faces) assert.match(face, /font-display:\s*swap\b/);
  // the only addresses outside this origin that the screens know are the way back to the site's tools, and (the demo,
  // C20) the site's page about MoneyLens: links, which ask nothing until they are pressed
  const outside = screens.flatMap(({ text }) => text.match(/https?:\/\/[^"'`\s)]+/g) ?? []);
  assert.deepEqual([...new Set(outside)].sort(), ["https://changle.ca/tools", "https://changle.ca/tools/finance"]);
});

test("browser storage holds only language, install preference, encrypted cache, the visit source and public exchange rates", () => {
  const keeps = screens.concat(dictionaries).flatMap(({ path, text }) => (text.match(/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.|serviceWorker/g) ?? []).map((what) => `${path.split("/").pop()}: ${what}`));
  assert.deepEqual([...new Set(keeps)].sort(), ["first-words.ts: localStorage", "install.ts: localStorage", "rates.ts: localStorage", "usage.ts: sessionStorage"]);
  // (one key: the rates as the server gave them, and when. Nothing of the book: not which currencies are in it)
  assert.deepEqual([...new Set(read("../web/app/ui/rates.ts").match(/localStorage\.\w+\([^,)]+/g))].sort(), ["localStorage.getItem(KEY", "localStorage.setItem(KEY"]);
  assert.ok(read("../web/app/ui/rates.ts").includes('const KEY = "moneylens.rates";'));
  assert.deepEqual([...new Set(read("../web/app/ui/install.ts").match(/localStorage\.\w+\("[^"]+"/g))].sort(), ['localStorage.getItem("moneylens.install"', 'localStorage.setItem("moneylens.install"']);
  assert.deepEqual([...new Set(read("../web/app/ui/usage.ts").match(/sessionStorage\.\w+\("[^\"]+"/g))].sort(), ['sessionStorage.getItem("moneylens.from"', 'sessionStorage.setItem("moneylens.from"']);
  assert.deepEqual([...new Set(read("../web/app/first-words.ts").match(/localStorage\.\w+\("[^"]+"/g))], ['localStorage.getItem("moneylens.lang"', 'localStorage.setItem("moneylens.lang"']);
});


test("C38 keeps the shared import steps and period pickers, and retires secret and idle-lock screens", () => {
  const pickers = read("../web/app/ui/pickers.tsx");
  assert.ok(pickers.includes("export function StepBar"));
  assert.ok(pickers.includes("export function PeriodPick"));
  assert.ok(read("../web/app/ui/Import.tsx").includes("<StepBar"));
  for (const screen of ["Overview", "Review", "Report"]) assert.ok(read(`../web/app/ui/${screen}.tsx`).includes("<PeriodPick"));
  for (const screen of ["first", "Passkeys", "Secrets"]) assert.equal(existsSync(here(`../web/app/ui/${screen}.tsx`)), false);
  assert.ok(!read("../web/app/ui/App.tsx").includes("watchIdle"));
  for (const screen of ["App", "Nav"]) assert.ok(!read(`../web/app/ui/${screen}.tsx`).includes('t("lockNow")'));
});
