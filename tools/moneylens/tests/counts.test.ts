// Invented counts and words only; no statements or financial data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import type { Key } from "../web/app/i18n";

const before = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
const { t, setLang } = await import("../web/app/i18n");
const { sortCounter } = await import("../web/app/ui/Sort");
after(() => {
  if (before) Object.defineProperty(globalThis, "document", before);
  else Reflect.deleteProperty(globalThis, "document");
});

test("English picks use one only for 1, including 0, 2 and 21 as other", () => {
  setLang("en");
  for (const n of [0, 1, 2, 21]) {
    assert.equal(t("ledgerCount", { n }), `${n} ${n === 1 ? "transaction" : "transactions"}`);
    assert.equal(t("todoStatements", { n }), `${n} ${n === 1 ? "statement" : "statements"} ready to import`);
    assert.equal(t("sortPrompt", { n }), `${n} ${n === 1 ? "line isn't" : "lines aren't"} filed yet`);
    assert.equal(t("sortSkippedLeft", { n }), `The ${n} skipped ${n === 1 ? "line is" : "lines are"} still unfiled.`);
  }
});

test("two different counts in a string choose independently", () => {
  setLang("en");
  for (const n of [1, 2]) for (const m of [1, 2]) {
    assert.equal(t("insightBoth", { n, near: m }), `Transactions has ${n} possible ${n === 1 ? "copy" : "copies"} and ${m} similar ${m === 1 ? "entry" : "entries"} to check this month.`);
  }
});

test("picks and plain values work together without interpreting supplied text again", () => {
  setLang("en");
  assert.equal(t("sortDone", { n: 2, rules: 1 }), "2 filed this time, 1 rule remembered.");
  assert.equal(t("sortDone", { n: 1, rules: 2 }), "1 filed this time, 2 rules remembered.");
  for (const n of [1, 2]) assert.equal(t("ledgerNamed", { n, name: "{n} {n:one|other} $&" }), `${n} ${n === 1 ? "line is" : "lines are"} called “{n} {n:one|other} $&” now.`);
  assert.equal(t("saved", { added: 1, skipped: 1 }), "1 added; 1 already in was skipped.");
  assert.equal(t("saved", { added: 2, skipped: 2 }), "2 added; 2 already in were skipped.");
});

const source = ["first-words", "door-words", "consent-words", "demo-words", "i18n"].map((name) => readFileSync(new URL(`../web/app/${name}.ts`, import.meta.url), "utf8")).join("\n");
const strings = [...source.matchAll(/^  (\w+): \{ zh: ("(?:[^"\\]|\\.)*"), en: ("(?:[^"\\]|\\.)*") \},/gm)]
  .map((m) => ({ key: m[1]! as Key, zh: JSON.parse(m[2]!) as string, en: JSON.parse(m[3]!) as string }));
const counted = strings.filter(({ en }) => /\{\w+:/.test(en));
// Secret-screen copy is gone in C38; the remaining count-bearing strings are all still checked.
for (const key of ["ledgerCount", "todoStatements", "sortDone"]) assert.ok(counted.some((line) => line.key === key));

for (const { key, zh, en } of counted) test(`${key}: every pick is filled in English and shares Chinese placeholders`, () => {
  const picks = [...en.matchAll(/\{(\w+):([^{}|]*)\|([^{}|]*)\}/g)];
  const names = [...zh.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
  assert.deepEqual([...en.replace(/\{\w+:[^{}|]*\|[^{}|]*\}/g, "").matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort(), [...names].sort());
  for (const pick of picks) assert.ok(names.includes(pick[1]!), key);
  for (const count of [1, 2]) {
    const values: Record<string, string | number> = Object.fromEntries(names.map((name) => [name, `invented-${name}`]));
    for (const pick of picks) values[pick[1]!] = count;
    setLang("en");
    const english = t(key, values);
    assert.ok(!english.includes("{"), english);
    for (const pick of picks) assert.ok(english.includes(pick[count === 1 ? 2 : 3]!), english);
    setLang("zh");
    const chinese = t(key, values);
    assert.ok(!chinese.includes("{"), chinese);
    for (const name of names) {
      assert.ok(english.includes(String(values[name])), `${key}: English lost ${name}`);
      assert.ok(chinese.includes(String(values[name])), `${key}: Chinese lost ${name}`);
    }
  }
});

test("the sorting counter includes skips through the last filing, and resets for a fresh pass", () => {
  setLang("en");
  assert.equal(sortCounter(2, 0), "2 left to file");
  assert.equal(sortCounter(1, 1), "1 left, 1 skipped");
  assert.equal(sortCounter(0, 1), "0 left, 1 skipped");
  assert.equal(sortCounter(1, 2), "1 left, 2 skipped");
  assert.equal(sortCounter(1, 0), "1 left to file");
  setLang("zh");
  assert.equal(sortCounter(2, 0), "还剩 2 笔没分");
  assert.equal(sortCounter(1, 1), "还剩 1 笔，跳过了 1 笔");
  assert.equal(sortCounter(0, 1), "还剩 0 笔，跳过了 1 笔");
  assert.equal(sortCounter(1, 2), "还剩 1 笔，跳过了 2 笔");
});
