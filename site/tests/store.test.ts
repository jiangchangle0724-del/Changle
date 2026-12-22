// npx tsx tests/store.test.ts — read the same settings from a game and the settings sheet.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PENALTIES, penaltyIn } from "../src/games/penalties";
import { initialOf, seatNumber } from "../src/lib/people";
import { seatsIn, StoreProvider, TablePenalty, usePenaltyText, useStore } from "../src/store";

let saved: string | null = null;
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (key: string) => (key === "lazysusan.settings.v1" ? saved : null) },
});

function check(settings: { lang?: string; family?: unknown; customPenalty?: string } | null, expected: string, table?: string) {
  saved = settings && JSON.stringify(settings);
  function Probe() {
    const { family, customPenalty, ui } = useStore();
    const penalty = usePenaltyText();
    assert.equal(family, settings?.family === true);
    assert.equal(customPenalty, settings?.customPenalty ?? "", "the editable field keeps the original text");
    assert.equal(penalty.text, expected);
    assert.equal(penalty.isCustom, !!expected);
    assert.equal(penalty.sip, expected || ui("sip"));
    assert.equal(penalty.full, expected || ui("finish"));
    return null;
  }
  const game = createElement(Probe);
  renderToStaticMarkup(createElement(StoreProvider, {
    children: table === undefined ? game : createElement(TablePenalty, { value: table, children: game }),
  }));
}

check(null, "");
check({ lang: "zh", customPenalty: "鼓掌" }, "鼓掌");
check({ family: "false" }, "");
check({ family: true, lang: "zh" }, "表演一个小节目");
check({ family: true, lang: "en", customPenalty: "  " }, "Do a little performance");
check({ family: true, customPenalty: "  Sing  " }, "Sing");
check({ family: true, lang: "en" }, "Do a little performance", "");
check({ family: true, customPenalty: "Sing" }, "Clap", "Clap");
check({ family: false, customPenalty: "Sing" }, "", "");
console.log("ok  Family mode defaults, saved settings, bilingual penalties and table overrides");

// seats nobody has put a name to: their number is their face, and they follow the language
const seats = ["Seat 1", "小明", "3号", "Kelly 2", "Seat 12", "4"].map((name, i) => ({ id: `p${i}`, name }));
assert.deepEqual(seats.map((p) => seatNumber(p.name)), ["1", undefined, "3", undefined, "12", "4"]);
assert.deepEqual(seats.map((p) => initialOf(p.name)), ["1", "小", "3", "K", "12", "4"]);
// an emoji is several characters drawn as one: the face shows it whole
assert.deepEqual(["👨‍👩‍👧‍👦🎉", "🇨🇦 Leo", "é", " "].map(initialOf), ["👨‍👩‍👧‍👦", "🇨🇦", "É", "?"]);
assert.deepEqual(seatsIn("zh", seats).map((p) => p.name), ["1号", "小明", "3号", "Kelly 2", "12号", "4号"]);
assert.deepEqual(seatsIn("en", seats).map((p) => p.name), ["Seat 1", "小明", "Seat 3", "Kelly 2", "Seat 12", "Seat 4"]);
assert.deepEqual(seatsIn("zh", seats).map((p) => p.id), seats.map((p) => p.id), "the same people");
const zh = seatsIn("zh", seats);
assert.equal(seatsIn("zh", zh), zh, "nothing to say again: the same list");
console.log("ok  Numbered seats: a number for a face, and their name in either language");

// a penalty picked from the list follows the language; the table's own words don't change
for (const p of PENALTIES) {
  assert.equal(penaltyIn("en", p.zh), p.en);
  assert.equal(penaltyIn("zh", p.en), p.zh);
  assert.equal(penaltyIn("zh", p.zh), p.zh);
  assert(p.zh.length <= 24 && p.en.length <= 24, "short enough for the stamp and the field");
}
assert.equal(penaltyIn("en", "给大家倒水"), "给大家倒水");
assert.equal(penaltyIn("en", ""), "");
console.log("ok  Penalties to pick from, in either language");
