import assert from "node:assert/strict";
import { after, test } from "node:test";

// The UI dictionaries mark the document's language on import.
const before = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
after(() => {
  if (before) Object.defineProperty(globalThis, "document", before);
  else Reflect.deleteProperty(globalThis, "document");
});
const { setLang } = await import("../web/app/i18n");
const { walletIndex } = await import("../web/app/ui/gestures");
const { byThen, daysIn, differenceText, scrubDay } = await import("../web/app/ui/pace");

test("wallet: one step per flick, bounded by the total and the last account", () => {
  assert.equal(walletIndex(0, -1, 4), 0);
  assert.equal(walletIndex(0, 0.49, 4), 0);
  assert.equal(walletIndex(0, 0.51, 4), 1);
  assert.equal(walletIndex(1, 7.9, 4), 2);
  assert.equal(walletIndex(3, 5, 4), 3);
  assert.equal(walletIndex(3, -1, 4), 2);
  assert.equal(walletIndex(0, 1, 1), 0);
});

test("scrubbing clamps at the first day, today, and the end of each calendar month", () => {
  for (const [month, length] of [["2026-02", 28], ["2024-02", 29], ["2026-11", 30], ["2026-12", 31]] as const) {
    const days = daysIn(month), width = length * 10 + 28;
    assert.equal(scrubDay(-4, width, days, days), 0);
    assert.equal(scrubDay(114, width, days, days), 9);
    assert.equal(scrubDay(width, width, days, days), length - 1);
    assert.equal(scrubDay(width + 50, width, days, 7), 6);
  }
  assert.equal(byThen(Array.from({ length: 28 }, (_, i) => i + 1), 30), 28);
  assert.equal(byThen([], 0), undefined);
});

test("the same-day comparison names the direction once and formats the magnitude in the card's currency", () => {
  setLang("en");
  assert.equal(differenceText(-1250, "CAD"), "$12.50 less than this time last month");
  assert.equal(differenceText(1, "CAD"), "$0.01 more than this time last month");
  assert.equal(differenceText(0, "CAD"), "The same as this time last month");
  setLang("zh");
  assert.equal(differenceText(-1250, "CAD"), "比上个月这时少花 $12.50");
  assert.equal(differenceText(500, "CAD"), "比上个月这时多花 $5.00");
  assert.equal(differenceText(0, "CAD"), "和上个月这时花得一样多");
});
