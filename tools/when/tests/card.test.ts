// What a link says in a chat before anyone opens it (src/engine/card.ts), and the pictures that go
// with it (src/client/share, drawn by scripts/og.mjs). Run with `npx tsx --test tests/card.test.ts`.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { ACTIVITIES, CALL_ACTIVITIES } from "../src/engine/activity";
import { langOf, linkCard } from "../src/engine/card";

const share = (name: string) => new URL(`../src/client/share/${name}`, import.meta.url);

test("before the time is set a link asks, in the language of the title", () => {
  assert.deepEqual(linkCard({ title: "周末吃火锅", settled: null }), { title: "周末吃火锅 · 你什么时候有空？", line: "点一下你有空的时间就行，不用登录。", picture: "hotpot" });
  assert.deepEqual(linkCard({ title: "Board game night", settled: null }), { title: "Board game night · When are you free?", line: "Tap the times that suit you. No sign-in.", picture: "games" });
  assert.equal(langOf("Kevin 生日"), "zh");
  assert.equal(langOf("Kevin's 30th!"), "en");
});

test("once a few have answered the link says how many, and once everyone who was asked has, that", () => {
  const people = (...names: string[]) => names.map((name) => ({ id: name, name, must: false, proxy: false, answers: {}, times: {}, at: 0 }));
  const card = (of: Partial<Parameters<typeof linkCard>[0]>, title = "吃火锅") => linkCard({ title, settled: null, ...of }).title;
  // one is most often the host's own
  assert.equal(card({ people: people("佳佳") }), "吃火锅 · 你什么时候有空？");
  assert.equal(card({ people: people("佳佳", "老王", "小北") }), "吃火锅 · 3 个人填好了，你呢？");
  assert.equal(card({ people: people("Jia", "Sam") }, "Hot pot"), "Hot pot · 2 have answered. You?");
  // who's asked is known by name, or only how many there will be: then it says how many are left
  assert.equal(card({ people: people("佳佳", "老王"), invited: ["老王", "佳佳", "小北"] }), "吃火锅 · 2 个人填好了，还差 1 个");
  assert.equal(card({ people: people("佳佳", "老王"), seats: 6 }), "吃火锅 · 2 个人填好了，还差 4 个");
  assert.equal(card({ people: people("Jia", "Sam"), seats: 5 }, "Hot pot"), "Hot pot · 2 have answered, 3 to go");
  assert.equal(card({ people: people("佳佳"), seats: 6 }), "吃火锅 · 你什么时候有空？");
  assert.equal(card({ people: people("佳佳", "老王", "小北"), seats: 3 }), "吃火锅 · 大家都填好了");
  assert.equal(card({ people: people("佳佳", "老王", "小北"), invited: ["老王", "佳佳"] }), "吃火锅 · 大家都填好了");
  assert.equal(card({ people: people("Jia", "Sam"), invited: ["sam", "Jia"] }, "Hot pot"), "Hot pot · Everyone has answered");
});

test("once it is set the link is the answer, minutes and all", () => {
  const settled = { day: "2026-12-26" as const, part: "eve" as const, at: 0 };
  assert.equal(linkCard({ title: "吃火锅", settled }).title, "吃火锅 · 12月26日 周六 晚上");
  assert.equal(linkCard({ title: "吃火锅", settled: { ...settled, from: 1170, to: 1320 } }).title, "吃火锅 · 12月26日 周六 晚上 19:30–22:00");
  assert.equal(linkCard({ title: "Hot pot", settled: { ...settled, from: 1110 } }).title, "Hot pot · Sat, Dec 26, from 6:30 pm");
  // the page knows its reader's language, whatever the title's
  assert.equal(linkCard({ title: "Hot pot", settled }, "zh").title, "Hot pot · 12月26日 周六 晚上");
});

test("every kind of gathering has its picture, small enough for a chat to fetch", () => {
  for (const activity of new Set([...ACTIVITIES, ...CALL_ACTIVITIES])) {
    const file = share(`${activity}.jpg`);
    assert.ok(existsSync(file), `${activity}: run scripts/og.mjs`);
    assert.ok(statSync(file).size < 120_000, `${activity}: ${statSync(file).size} bytes`);
  }
  for (const icon of ["icon.svg", "icon-48.png", "apple-touch-icon.png"]) assert.ok(existsSync(share(icon)), icon);
  // the page's own head names files that are there
  const html = readFileSync(new URL("../src/client/index.html", import.meta.url), "utf8");
  for (const [, name] of html.matchAll(/\/when\/share\/([\w.-]+)/g)) assert.ok(existsSync(share(name)), name);
});
