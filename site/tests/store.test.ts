// npx tsx tests/store.test.ts — read the same settings from a game and the settings sheet.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PENALTIES, penaltyIn } from "../src/games/penalties";
import { StoreProvider, TablePenalty, usePenaltyText, useStore } from "../src/store";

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
