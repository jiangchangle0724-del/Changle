// Adding a planned meal to a calendar (Steve, 2026-12-02).
import assert from "node:assert/strict";
import { test } from "node:test";
import { googleCalendarUrl, ics } from "../src/client/calendar";

const meal = { uid: "5446-1796524200000@changle.ca", title: "The Meat Up BBQ（随便）", at: Date.parse("2026-12-06T02:30:00Z"), minutes: 90, address: "5137 Kingsway, Burnaby, BC V5H 2E6", url: "https://maps.google.com/?cid=1", note: "第 5446 桌" };

test("an .ics for iPhone and Mac: the meal's start and end in UTC, its text escaped, long lines folded", () => {
  const text = ics(meal, Date.parse("2026-12-03T00:00:00Z"));
  assert.match(text, /^BEGIN:VCALENDAR\r\n/);
  assert.match(text, /\r\nDTSTART:20261206T023000Z\r\n/);
  assert.match(text, /\r\nDTEND:20261206T040000Z\r\n/);
  assert.match(text, /\r\nLOCATION:5137 Kingsway\\, Burnaby\\, BC V5H 2E6\r\n/);
  assert.match(text, /\r\nSUMMARY:The Meat Up BBQ（随便）\r\n/);
  for (const line of text.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.match(text, /END:VCALENDAR\r\n$/);
});

test("what a calendar would read as its own punctuation is escaped", () => {
  const text = ics({ ...meal, title: "Fish; chips, and \\ more", note: "one\ntwo" }, Date.parse("2026-12-03T00:00:00Z"));
  assert.match(text, /\r\nSUMMARY:Fish\\; chips\\, and \\\\ more\r\n/);
  assert.match(text, /\r\nDESCRIPTION:one\\ntwo\\nhttps:/);
});

test("Google Calendar's page for everyone else", () => {
  const url = new URL(googleCalendarUrl(meal));
  assert.equal(url.hostname, "calendar.google.com");
  assert.equal(url.searchParams.get("dates"), "20261206T023000Z/20261206T040000Z");
  assert.equal(url.searchParams.get("location"), meal.address);
});
