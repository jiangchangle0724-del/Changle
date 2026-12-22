// What a link says in a chat before anyone opens it (src/engine/card.ts), and the pictures that go
// with it (src/client/share, drawn by scripts/og.mjs). Run with `npx tsx --test tests/card.test.ts`.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { ACTIVITIES } from "../src/engine/activity";
import { langOf, linkCard } from "../src/engine/card";

const share = (name: string) => new URL(`../src/client/share/${name}`, import.meta.url);

test("before the time is set a link asks, in the language of the title", () => {
  assert.deepEqual(linkCard({ title: "周末吃火锅", settled: null }), { title: "周末吃火锅 · 你什么时候有空？", line: "点一下你有空的时间就行，不用登录。", picture: "hotpot" });
  assert.deepEqual(linkCard({ title: "Board game night", settled: null }), { title: "Board game night · When are you free?", line: "Tap the times that suit you. No sign-in.", picture: "games" });
  assert.equal(langOf("Kevin 生日"), "zh");
  assert.equal(langOf("Kevin's 30th!"), "en");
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
  for (const activity of ACTIVITIES) {
    const file = share(`${activity}.jpg`);
    assert.ok(existsSync(file), `${activity}: run scripts/og.mjs`);
    assert.ok(statSync(file).size < 120_000, `${activity}: ${statSync(file).size} bytes`);
  }
  for (const icon of ["icon.svg", "icon-48.png", "apple-touch-icon.png"]) assert.ok(existsSync(share(icon)), icon);
  // the page's own head names files that are there
  const html = readFileSync(new URL("../src/client/index.html", import.meta.url), "utf8");
  for (const [, name] of html.matchAll(/\/when\/share\/([\w.-]+)/g)) assert.ok(existsSync(share(name)), name);
});
