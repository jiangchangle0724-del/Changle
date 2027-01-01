// A phone that isn't the newest (T219). An iPhone 7 stays at iOS 15.8, and its Safari, WeChat's page inside it too, can't
// read a pattern that looks behind itself, (?<=…) or (?<!…): the script with one stops, and a merchant who tapped 贴清单 had
// the whole page say it couldn't connect. src/engine/older.ts reads them another way there. Here both ways read the lists the
// readers' own tests have, one pattern at a time, and everything they make of them; and no script is left with one.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createContext, runInContext } from "node:vm";
import * as esbuild from "esbuild";
import ts from "typescript";
import { withOlder } from "../scripts/older.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

/** What makes the patterns in each of the two: an older iPhone's way; or both ways at once, compared, the phone's own going on. */
const MAKERS = {
  old: `import { Older } from "./src/engine/older";
    export const older = (pattern, flags) => {
      const [from, how] = [typeof pattern === "string" ? pattern : pattern.source, flags ?? (typeof pattern === "string" ? "" : pattern.flags)];
      return /\\(\\?<[=!]/.test(from) ? new Older(from, how) : new RegExp(from, how);
    };`,
  both: `import { Older } from "./src/engine/older";
    export const seen = new Map();
    const same = (one, other) => one === other || (!!one && !!other && one.index === other.index && one.length === other.length && one.every((each, n) => each === other[n]) && JSON.stringify(one.groups) === JSON.stringify(other.groups));
    class Both extends RegExp {
      constructor(from, flags) {
        super("", flags);
        Object.defineProperty(this, "source", { value: from });
        this.own = new RegExp(from, flags);
        this.other = new Older(from, flags);
        // (split asks a copy of it, one place after another)
        const key = "/" + from + "/" + flags.replace("y", "");
        this.kept = seen.get(key) ?? { asked: 0, found: 0, differs: [] };
        seen.set(key, this.kept);
      }
      static get [Symbol.species]() { return older; }
      exec(text) {
        this.own.lastIndex = this.other.lastIndex = this.lastIndex;
        const [own, other] = [this.own.exec(text), this.other.exec(text)];
        this.kept.asked++;
        if (own) this.kept.found++;
        if (!same(own, other) || this.own.lastIndex !== this.other.lastIndex) this.kept.differs.push(JSON.stringify([text, this.lastIndex, own, other]));
        this.lastIndex = this.own.lastIndex;
        return own;
      }
    }
    export function older(pattern, flags) {
      const [from, how] = [typeof pattern === "string" ? pattern : pattern.source, flags ?? (typeof pattern === "string" ? "" : pattern.flags)];
      return /\\(\\?<[=!]/.test(from) ? new Both(from, how) : new RegExp(from, how);
    }`,
};
const READERS = `export { readList } from "./src/engine/paste";
export { termsOf } from "./src/engine/terms";
export { readRoster } from "./src/engine/chain-read";
export { readNotices } from "./src/engine/reconcile";`;

/** The readers, their patterns made one of these ways. */
async function readers(folder, how) {
  const outfile = join(folder, `${how}.mjs`);
  await esbuild.build({
    stdin: { contents: how === "both" ? `${READERS}\nexport { seen } from "older-maker";` : READERS, resolveDir: root, loader: "ts" },
    bundle: true, format: "esm", outfile, logLevel: "error",
    plugins: [{
      name: "older",
      setup(build) {
        build.onResolve({ filter: /^older-maker$/ }, () => ({ path: how, namespace: "maker" }));
        build.onLoad({ filter: /.*/, namespace: "maker" }, () => ({ contents: MAKERS[how], resolveDir: root, loader: "js" }));
        build.onLoad({ filter: /[\\/]src[\\/]engine[\\/]\w[\w-]*\.ts$/ }, async ({ path }) => {
          const text = await readFile(path, "utf8");
          const made = withOlder(text, path, join(root, "src"));
          return made === text ? undefined : { contents: made.replace(/^import \{ older as olderPattern \} from "[^"]*"/, 'import { older as olderPattern } from "older-maker"'), resolveDir: dirname(path), loader: "ts" };
        });
      },
    }],
  });
  return import(pathToFileURL(outfile).href);
}

/** The lists and lines the readers' own tests have. */
async function lists() {
  const found = new Set();
  for (const name of ["paste", "pdf-list", "terms", "chain-read", "reconcile"]) {
    const look = (node) => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        if (node.text.length > 3) found.add(node.text);
      } else ts.forEachChild(node, look);
    };
    look(ts.createSourceFile(name, await readFile(join(root, `tests/${name}.test.ts`), "utf8"), ts.ScriptTarget.Latest, true));
  }
  return [...found];
}
const good = (id, name, unit, variant = "") => ({ id, name, variant, unit, step: 1000, least: 1000 });
const GOODS = [good("rice", "五常大米 10kg", "bag"), good("eggs", "散养土鸡蛋 30枚", "box"), good("dump", "手工猪肉白菜水饺", "bag"), good("duck", "烤鸭", "each", "半只"), good("duck2", "烤鸭", "each", "整只"), good("loaf", "Sourdough Loaf", "each"), good("rolls", "Cinnamon Rolls (box of 6)", "box")];
const PLACES = [{ id: "b", name: "本拿比 Metrotown" }, { id: "r", name: "列治文" }];
const NOW = Date.UTC(2026, 11, 24, 2);
const all = (made, text) => [made.readList(text), made.termsOf(text, NOW), made.readRoster(text, GOODS, PLACES), made.readNotices(text, new Set(["K7M2", "Q9XP"]))];

test("an iPhone before iOS 16.4 reads a pasted list as any other phone does, every pattern of it", async () => {
  const folder = await mkdtemp(join(tmpdir(), "older-"));
  try {
    const [old, both] = [await readers(folder, "old"), await readers(folder, "both")];
    // (every other one: they're many, and much alike)
    const texts = (await lists()).filter((_, n) => n % 2);
    assert.ok(texts.length > 800, `${texts.length} lists`);
    for (const [n, text] of texts.entries()) {
      const said = all(both, text);
      if (n % 5 === 0) assert.deepEqual(all(old, text), said, text);
    }
    const kinds = [...both.seen];
    assert.deepEqual(kinds.filter(([, one]) => one.differs.length).map(([pattern, one]) => `${pattern}\n${one.differs[0]}`), []);
    assert.ok(kinds.length > 120, `${kinds.length} patterns`);
    // (and the lists have something for most of them)
    const idle = kinds.filter(([, one]) => !one.found).map(([pattern]) => pattern);
    assert.ok(idle.length < kinds.length / 4, idle.join("\n"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("iOS 15.0 and a browser of 2021 get what they lack of lists and things; one that has it keeps its own", async () => {
  const { outputFiles: [{ text }] } = await esbuild.build({ entryPoints: [join(root, "src/client/since.ts")], bundle: true, write: false, format: "iife", target: ["es2019", "chrome80", "safari14.1"] });
  const phone = createContext({});
  runInContext(`delete Array.prototype.at; delete Object.hasOwn;${text}`, phone);
  assert.equal(runInContext(`JSON.stringify([[1, 2, 3].at(-1), [1, 2, 3].at(0), [].at(-1) === undefined, [5].at(1) === undefined, Object.keys([1]).length, Object.hasOwn({ a: 1 }, "a"), Object.hasOwn({ a: 1 }, "toString"), Object.hasOwn(Object.create(null), "a")])`, phone), JSON.stringify([3, 1, true, true, 1, true, false, false]));
  const newer = createContext({});
  assert.equal(runInContext(`const [at, own] = [[].at, Object.hasOwn];${text};at === [].at && own === Object.hasOwn`, newer), true);
});

test("no script of the pages has a pattern left that such a phone can't read", async () => {
  const folder = new URL("../dist/client/tuan/assets/", import.meta.url);
  const left = [];
  let made = 0;
  for (const name of (await readdir(folder)).filter((one) => one.endsWith(".js"))) {
    const text = await readFile(new URL(name, folder), "utf8");
    if (!/\(\?<[=!]/.test(text)) continue;
    const look = (node) => {
      if (ts.isRegularExpressionLiteral(node) && /\(\?<[=!]/.test(node.text)) left.push(`${name}: ${node.text}`);
      else if ((ts.isNewExpression(node) || ts.isCallExpression(node)) && node.arguments?.length && ts.isStringLiteralLike(node.arguments[0]) && /\(\?<[=!]/.test(node.arguments[0].text)) {
        // (what older.ts asks the phone with, to know which it is)
        if (node.expression.getText() !== "RegExp") made++;
        else if (node.arguments[0].text !== "(?<=a)b") left.push(`${name}: ${node.arguments[0].text}`);
      }
      ts.forEachChild(node, look);
    };
    look(ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS));
  }
  assert.deepEqual(left, []);
  assert.ok(made > 60, `${made} made by src/engine/older.ts`);
});

test("nothing else the pages ask a phone for came after iOS 15, or they ask first whether it's there", async () => {
  const LATER = /\.(?:toSorted|toReversed|toSpliced|findLast|findLastIndex|groupBy|withResolvers|isWellFormed|toWellFormed|isSubsetOf|symmetricDifference|showPicker|showPopover)\(|\bstructuredClone\(|\bURL\.(?:canParse|parse)\(|\bAbortSignal\.(?:timeout|any)\(|\bcrypto\.randomUUID\(|^(?!.*if \(ctx\.roundRect\)).*\.roundRect\(/;
  const files = (await Promise.all(["src/client", "src/engine"].map((folder) => readdir(join(root, folder), { recursive: true })))).flatMap((names, n) => names.filter((name) => /\.tsx?$/.test(name)).map((name) => join(["src/client", "src/engine"][n], name)));
  assert.ok(files.length > 150);
  const found = [];
  for (const file of files) for (const [n, line] of (await readFile(join(root, file), "utf8")).split("\n").entries()) if (LATER.test(line) && !/^\s*(?:\/\/|\*|\/\*)/.test(line)) found.push(`${file}:${n + 1} ${line.trim()}`);
  assert.deepEqual(found, []);
});
