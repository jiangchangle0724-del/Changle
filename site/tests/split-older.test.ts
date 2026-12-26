/**
 * 两清 on an iPhone from before iOS 16.4 (src/split/older.ts): no file of it has a pattern written out that looks behind
 * itself, (?<=…) or (?<!…), which stops the whole file there; and a sentence and a purchase's kind are read there as they
 * are anywhere: the same tests again, with a browser that can't make such a pattern.
 * Run with `npx tsx tests/split-older.test.ts`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const LOOKS_BEHIND = /\(\?<[=!]/;
const DIR = join(import.meta.dirname, "../src/split");
let failed = 0;
const ok = (cond: unknown, msg: string) => {
  console.log(cond ? "ok  " : "FAIL", msg);
  if (!cond) failed++;
};

const files = readdirSync(DIR, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
const bad: string[] = [];
for (const f of files) {
  const source = ts.createSourceFile(f, readFileSync(join(DIR, f), "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const look = (n: ts.Node) => {
    if (ts.isRegularExpressionLiteral(n) && LOOKS_BEHIND.test(n.text)) bad.push(`${f}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${n.text}`);
    ts.forEachChild(n, look);
  };
  look(source);
}
ok(files.length > 80 && !bad.length, `${files.length} files, none with a pattern an older iPhone can't read${bad.length ? `: ${bad.join("; ")}` : ""}`);

// from here on, such a browser: what is read below is loaded after this
const Now = RegExp;
let refused = 0;
globalThis.RegExp = new Proxy(Now, {
  construct(target, [source, flags], as) {
    if (LOOKS_BEHIND.test(source instanceof Now ? source.source : String(source))) {
      refused++;
      throw new SyntaxError("Invalid regular expression: invalid group specifier name");
    }
    return Reflect.construct(target, [source, flags], as);
  },
});
const { WORD_STARTS, pattern } = await import("../src/split/older");
ok(refused === 1 && !WORD_STARTS, "a browser that can't look behind is known by trying it, once");

// what the browser can't do is done by hand
{
  const all = (re: RegExp, text: string) => [...text.matchAll(re)].map((m) => `${m.index}:${m[0]}`).join(" ");
  const got = pattern(`${WORD_STARTS}got(?![A-Za-z])`, "gi");
  ok(all(got, "Forgot, got it, 8GOT 买got") === "8:got 17:GOT 22:got", "a Latin word counts where it begins, after a digit too, and not at another's end");
  ok("forgot got".replace(got, "bought") === "forgot bought" && "a got b".search(got) === 2 && "x got y".split(got).join("|") === "x | y", "so it does to replace, to search and to split by");
  const next = pattern(`${WORD_STARTS}got`, "y");
  next.lastIndex = 3;
  const inside = next.test("forgot");
  next.lastIndex = 4;
  ok(!inside && next.test("for got") && next.lastIndex === 7, "right where it is told to look, or not at all");
  ok(all(pattern("\\d+(?!\\d)", "g", "[\\d.]"), "12.34 5") === "0:12 6:5" && pattern("(?<n>\\d)", "", "x").exec("x1 2")?.groups?.n === "2", "nothing right after what mustn't stand before it");
}
ok(refused === 1, "and nothing of 两清 asks for one");
if (failed) process.exit(1);

console.log("\nthe kinds and the sentences, as such an iPhone reads them:");
await import("./split-smart.test");
await import("./split-sentence.test");
