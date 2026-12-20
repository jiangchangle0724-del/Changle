// C74: the home's hello by the hour, at the edges, in both languages.
import assert from "node:assert/strict";
import { test } from "node:test";
import { greetingOf } from "../src/app/greeting";

test("hello by the hour: late until 5, morning until 11 (noon in English), midday in Chinese, afternoon until 18, then evening", () => {
  const zh = [0, 4, 5, 10, 11, 12, 13, 17, 18, 23].map((h) => greetingOf(h, "zh"));
  assert.deepEqual(zh, ["greetLate", "greetLate", "greetMorning", "greetMorning", "greetNoon", "greetNoon", "greetAfternoon", "greetAfternoon", "greetEvening", "greetEvening"]);
  const en = [0, 4, 5, 10, 11, 12, 13, 17, 18, 23].map((h) => greetingOf(h, "en"));
  assert.deepEqual(en, ["greetLate", "greetLate", "greetMorning", "greetMorning", "greetMorning", "greetAfternoon", "greetAfternoon", "greetAfternoon", "greetEvening", "greetEvening"]);
});
