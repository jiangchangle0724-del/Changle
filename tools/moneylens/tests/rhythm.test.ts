// What comes round and on which day: bills and pay as they come in Canada, and what only looks like them. Every name
// and amount is invented (SEC-12); the days of the benefits are the ones the government published.
import assert from "node:assert/strict";
import { test } from "node:test";
import { payDays, paysOf, type Line } from "../src/app/left";
import { comingRound, costOf, seriesOf } from "../src/app/series";
import { addDays, addMonths, type Day } from "../src/core/dates";
import { findRecurring, type Charge } from "../src/core/recurring";
import { dayOfSlot, following, rhythmOf, type Kept } from "../src/core/rhythm";

const always = { steady: true } as const;
/** The next `n` days after the last of these. */
const ahead = (days: readonly Day[], n: number, how: Parameters<typeof rhythmOf>[1] = always): [string | undefined, ...Day[]] => {
  const kept = rhythmOf(days, how), out: Day[] = [];
  for (let day = days.at(-1)!; kept && out.length < n; out.push((day = following(day, kept))));
  return [kept?.rhythm, ...out];
};

test("a day of the month in one: a short month's last day, and off a weekend the way it goes", () => {
  assert.deepEqual(["2027-02", "2028-02", "2026-11"].map((m) => dayOfSlot(m, 31)), ["2027-02-28", "2028-02-29", "2026-11-30"]);
  // 1 August 2026 is a Saturday, 15 November a Sunday
  assert.deepEqual([0, 1, -1].map((w) => dayOfSlot("2026-08", 1, w as 0 | 1 | -1)), ["2026-08-01", "2026-08-03", "2026-07-31"]);
  assert.deepEqual([1, -1].map((w) => dayOfSlot("2026-11", 15, w as 1 | -1)), ["2026-11-16", "2026-11-13"]);
});

test("a mortgage twice a month, taken on the Monday after a weekend: told to the day, and not every two weeks", () => {
  assert.deepEqual(ahead(["2026-07-02", "2026-07-15", "2026-08-04", "2026-08-17", "2026-09-01", "2026-09-15", "2026-10-01"], 4), ["twice", "2026-10-15", "2026-11-02", "2026-11-16", "2026-12-01"]);
  assert.deepEqual(ahead(["2026-08-17", "2026-08-31", "2026-09-16", "2026-09-30", "2026-10-16", "2026-11-02"], 3), ["twice", "2026-11-16", "2026-11-30", "2026-12-16"]);
  // four in a row, two weeks apart to the day: that is what they are, though they fit two days of the month as well
  assert.deepEqual(ahead(["2026-03-11", "2026-03-25", "2026-04-08", "2026-04-22"], 3), ["fortnightly", "2026-05-06", "2026-05-20", "2026-06-03"]);
});

test("every two weeks and every week: a holiday moves one of them, and not those after it", () => {
  assert.deepEqual(ahead(["2026-05-25", "2026-06-08", "2026-06-22", "2026-07-06", "2026-07-20", "2026-07-31"], 2), ["fortnightly", "2026-08-17", "2026-08-31"]);
  assert.deepEqual(ahead(["2026-07-06", "2026-07-13", "2026-07-20", "2026-07-27", "2026-07-31"], 2), ["weekly", "2026-08-10", "2026-08-17"]);
  // (paid on Thursdays now: the last two say so)
  assert.deepEqual(ahead(["2026-05-01", "2026-05-15", "2026-05-29", "2026-06-12", "2026-06-25", "2026-07-09"], 1), ["fortnightly", "2026-07-23"]);
});

test("every four weeks, thirty days, and the same day every month are three things", () => {
  const every = (n: number, from: Day, times: number): Day[] => Array.from({ length: times }, (_, i) => addDays(from, n * i));
  assert.deepEqual(ahead(every(28, "2026-08-17", 4), 2), ["fourweekly", "2026-12-07", "2027-01-04"]);
  assert.deepEqual(ahead(every(30, "2026-05-19", 5), 2), ["monthly", "2026-10-16", "2026-11-15"]);
  assert.deepEqual(ahead(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"], 2), ["monthly", "2026-05-31", "2026-06-30"]);
  assert.deepEqual(ahead(["2026-01-29", "2026-02-28", "2026-03-29", "2026-04-29"], 1), ["monthly", "2026-05-29"]);
  // taken on the 1st, and on the Monday after where that is a weekend: it is still the 1st, but for New Year's Day
  assert.deepEqual(ahead(["2026-08-03", "2026-09-01", "2026-10-01", "2026-11-02"], 3), ["monthly", "2026-12-01", "2027-01-04", "2027-02-01"]);
});

test("power every two months, water every four, a club twice a year; and not when the amount would have to be steady", () => {
  const vary = { steady: false } as const;
  assert.deepEqual(ahead(["2026-02-05", "2026-04-07", "2026-06-05", "2026-08-05"], 2, vary), ["twomonthly", "2026-10-05", "2026-12-07"], "April's 5th was a Sunday, and so is taken for a Monday's; December's is a Saturday");
  assert.deepEqual(ahead(["2025-11-12", "2026-03-12", "2026-07-13"], 2, vary), ["fourmonthly", "2026-11-12", "2027-03-12"]);
  assert.deepEqual(ahead(["2025-08-22", "2026-02-22", "2026-08-22"], 1, vary), ["halfyearly", "2027-02-22"]);
  const saturdays = Array.from({ length: 9 }, (_, i) => addDays("2026-09-05", 7 * i));
  assert.equal(rhythmOf(saturdays, vary), undefined, "groceries every Saturday");
  assert.equal(rhythmOf(saturdays, always)?.rhythm, "weekly");
});

test("a bill paid late is still that month's, and one paid early the next one's", () => {
  const kept: Kept = { rhythm: "monthly", slots: { at: [20], weekend: 0 } };
  assert.deepEqual((["2026-05-20", "2026-06-05", "2026-06-13"] as const).map((day) => following(day, kept)), ["2026-06-20", "2026-06-20", "2026-07-20"]);
});

const official = (days: string): Day[] => days.split(" ") as Day[];
const CHILD = official("2025-10-20 2025-11-20 2025-12-12 2026-01-20 2026-02-20 2026-03-20 2026-04-20 2026-05-20 2026-06-19 2026-07-20 2026-08-20 2026-09-18 2026-10-20 2026-11-20 2026-12-11 2027-01-20");
const OLD_AGE = official("2025-10-29 2025-11-26 2025-12-22 2026-01-28 2026-02-25 2026-03-27 2026-04-28 2026-05-27 2026-06-26 2026-07-29 2026-08-27 2026-09-25 2026-10-28 2026-11-26 2026-12-22 2027-01-27");
const CREDIT = official("2026-01-05 2026-04-02 2026-07-03 2026-10-05 2027-01-05");
let serial = 0;
const lines = (days: readonly Day[], amount: number | ((i: number) => number), merchant: string): Line[] => days.map((posted, i) => ({ id: `r${++serial}`, posted, amount: typeof amount === "number" ? amount : amount(i), currency: "CAD", merchant, account: "a" }));
/** What of `days` is told of, on the day after each: how far off the next one is. */
function told(days: readonly Day[], from: number): number[] {
  return days.slice(from, -1).map((day, i) => {
    const known = lines(days.slice(0, from + i + 1), 60000, "Invented benefit"), [found] = paysOf(known, day), next = days[from + i + 1]!;
    const said = found && payDays(found, known, addDays(day, 1), addDays(day, 100), day)[0]?.day;
    return said === undefined ? 99 : Math.abs((Date.parse(said) - Date.parse(next)) / 86_400_000);
  });
}

test("the child benefit is told to the day, early December and all; an old-age pension within three", () => {
  assert.deepEqual(told(CHILD, 4), CHILD.slice(4, -1).map(() => 0));
  assert.ok(told(OLD_AGE, 4).every((off) => off <= 3), String(told(OLD_AGE, 4)));
  assert.ok(told(CREDIT, 2).every((off) => off <= 2), String(told(CREDIT, 2)));
});

test("a bonus, money back or pay in two parts does not hide the pay; and what friends send back keeps no rhythm", () => {
  const days = official("2026-05-25 2026-06-25 2026-07-24 2026-08-25 2026-09-25 2026-10-23 2026-11-25"), pay = lines(days, 310000, "Invented Works");
  const next = (more: Line[]): unknown => { const all = [...pay, ...more], [found] = paysOf(all, "2026-12-01"); return found && [found.rhythm, found.typical, payDays(found, all, "2026-12-01", "2027-01-31", "2026-12-01").map((d) => d.day)]; };
  const plain = ["monthly", 310000, ["2026-12-24", "2027-01-25"]];
  assert.deepEqual(next([]), plain);
  assert.deepEqual(next(lines(["2026-09-03"], 900000, "Invented Works")), plain, "a bonus three times the pay");
  assert.deepEqual(next(lines(["2026-10-07"], 260000, "Invented Works")), plain, "or about as much as the pay");
  assert.deepEqual(next(lines(["2026-11-04"], 12000, "Invented Works")), plain, "what was spent for work, paid back");
  assert.deepEqual(next(lines(["2026-11-25"], 40000, "Invented Works")), plain, "and overtime put in by itself on the same day");
  const friend = lines(official("2026-08-03 2026-08-29 2026-09-07 2026-10-19 2026-10-23 2026-11-28"), (i) => 2000 + 1700 * i, "Invented friend");
  assert.deepEqual(paysOf(friend, "2026-12-01"), []);
});

const charges = (merchant: string, list: readonly (readonly [Day, number])[]): Charge[] => list.map(([posted, cents]) => ({ id: `r${++serial}`, posted, amount: -cents, currency: "CAD", merchant }));
const monthly = (from: Day, cents: readonly number[], step = 1): (readonly [Day, number])[] => cents.map((c, i) => [addMonths(from, i * step), c] as const);

test("a phone bill a few per cent up and down is one bill; a plan that got dearer is still two prices in a row", () => {
  const phone = charges("Invented Mobile", monthly("2026-02-11", [6780, 7190, 6450, 6790, 7210, 6480, 7010, 6700, 7090]));
  assert.deepEqual(findRecurring(phone, "2026-10-20").map((r) => [r.rhythm, r.varies, r.count, r.next]), [["monthly", true, 9, "2026-11-11"]]);
  const dearer = charges("Invented Tunes", monthly("2026-02-11", [999, 999, 999, 999, 1199, 1199, 1199, 1199]));
  assert.deepEqual(findRecurring(dearer, "2026-09-20").map((r) => [r.typical, r.varies, r.count]), [[1199, false, 4], [999, false, 4]]);
  assert.deepEqual(comingRound(dearer, "2026-09-20").map((r) => [r.typical, r.count, r.next]), [[1199, 8, "2026-10-11"]]);
});

test("a shop often gone to: only the very same price on the very same day is something it takes every month", () => {
  let seed = 11;
  const any = (n: number): number => (seed = (seed * 16807) % 2147483647) % n;
  const visits: [Day, number][] = Array.from({ length: 150 }, (_, i) => [addDays("2025-09-01", i * 3 + any(3)), 450 + any(2600)]);
  assert.deepEqual(findRecurring(charges("Invented Grocer", visits), "2026-12-01"), []);
  const cloud = findRecurring(charges("Invented App Shop", [...visits, ...monthly("2025-12-09", Array.from({ length: 12 }, () => 399))]), "2026-12-01").filter((r) => r.active);
  assert.deepEqual(cloud.map((r) => [r.typical, r.rhythm, r.count, r.next]), [[399, "monthly", 12, "2026-12-09"]]);
});

test("two charges a year apart are a yearly bill where there is nothing else, and a coincidence in a shop", () => {
  const insurance: [Day, number][] = [["2025-03-04", 118000], ["2026-03-04", 121500]];
  assert.deepEqual(findRecurring(charges("Invented Mutual", insurance), "2026-12-01").map((r) => [r.rhythm, r.active, r.next]), [["yearly", true, "2027-03-04"]]);
  assert.deepEqual(findRecurring(charges("Invented Mutual", [...insurance, ["2025-08-14", 4500], ["2026-06-30", 2300]]), "2026-12-01"), []);
});

test("what a bill that varies will come to: the usual, the last one, or a year ago's, whichever has been nearest", () => {
  const cost = (merchant: string, list: readonly (readonly [Day, number])[]): { amount: number; like?: Day } => {
    const all = charges(merchant, list), [found] = comingRound(all, all.at(-1)!.posted);
    return costOf(found!, all)(found!.next);
  };
  // power, every two months: December's and February's are the dear ones
  const power = [9100, 14400, 20300, 21100, 14300, 9200, 8900, 14900, 21200];
  assert.deepEqual(cost("Invented Power", monthly("2025-08-05", power, 2)), { amount: 21100, like: "2026-02-05" });
  assert.deepEqual(cost("Invented Power", monthly("2025-08-05", power.slice(0, 7), 2)), { amount: 14400, like: "2025-10-05" });
  // gas, for less than a year: nearer to the last one than to the middle of them all
  assert.deepEqual(cost("Invented Gas", monthly("2026-05-08", [4100, 3700, 3600, 4000, 5900, 9000, 12700])), { amount: 12700 });
  // a phone: the middle of them, not whatever it last was
  assert.deepEqual(cost("Invented Mobile", monthly("2026-02-11", [6780, 7190, 6450, 6790, 7210, 6480, 7010, 6700, 7300])), { amount: 6790 });
});

test("a year of a bill that varies is what the last year of them came to, once there is one", () => {
  const power = charges("Invented Power", monthly("2025-08-05", [9100, 14400, 20300, 21100, 14300, 9200, 8900], 2)).map((c) => ({ ...c, account: "a" }));
  assert.equal(seriesOf(power, () => "2026-08-20")[0]!.yearly, 14400 + 20300 + 21100 + 14300 + 9200 + 8900);
  const phone = charges("Invented Mobile", monthly("2026-02-11", [6780, 7300, 6350])).map((c) => ({ ...c, account: "a" }));
  assert.equal(seriesOf(phone, () => "2026-04-20")[0]!.yearly, 6780 * 12);
});
