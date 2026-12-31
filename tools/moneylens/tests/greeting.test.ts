// C74: the home's hello by the hour, at the edges, in both languages.
import assert from "node:assert/strict";
import { test } from "node:test";
import { greetingOf, newYear } from "../src/app/greeting";

test("hello by the hour: late until 5, morning until 11 (noon in English), midday in Chinese, afternoon until 18, then evening", () => {
  const zh = [0, 4, 5, 10, 11, 12, 13, 17, 18, 23].map((h) => greetingOf(h, "zh"));
  assert.deepEqual(zh, ["greetLate", "greetLate", "greetMorning", "greetMorning", "greetNoon", "greetNoon", "greetAfternoon", "greetAfternoon", "greetEvening", "greetEvening"]);
  const en = [0, 4, 5, 10, 11, 12, 13, 17, 18, 23].map((h) => greetingOf(h, "en"));
  assert.deepEqual(en, ["greetLate", "greetLate", "greetMorning", "greetMorning", "greetMorning", "greetAfternoon", "greetAfternoon", "greetAfternoon", "greetEvening", "greetEvening"]);
});

test("the year's first day has a hello of its own, and in Chinese the lunar year's too", () => {
  for (const lang of ["zh", "en"] as const) {
    assert.equal(newYear("2027-01-01", lang), true);
    assert.equal(newYear("2026-12-31", lang), false);
    assert.equal(newYear("2027-01-02", lang), false);
  }
  assert.deepEqual([newYear("2027-02-06", "zh"), newYear("2027-02-06", "en"), newYear("2027-02-05", "zh")], [true, false, false]);
  // (Node's own Chinese calendar is a day off where the new moon comes within minutes of midnight in China: 2027 at
  // 23:56 on the 6th, 2030 at 0:07 on the 3rd. It is never further off than that.)
  const lunar = new Intl.DateTimeFormat("en-u-ca-chinese", { month: "numeric", day: "numeric", timeZone: "UTC" });
  for (const day of ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03"]) {
    const near = [-1, 0, 1].map((n) => lunar.format(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000));
    assert.ok(near.includes("1/1"), `${day}: ${near.join(" ")}`);
  }
});
