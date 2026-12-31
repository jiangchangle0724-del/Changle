// Which statements are ready to import, from the periods already imported (Steve, 2026-12-20). Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK } from "../src/app/ledger";
import { addDays, addMonths, daysBetween, type Day } from "../src/core/dates";
import { dayOfSlot } from "../src/core/rhythm";
import { rowOf } from "../src/app/statementrow";
import { statementsDue, type StatementDue } from "../src/app/statements";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 0;
  const account = (name: string, closed = false): string => {
    const id = idOf(++serial);
    assert.ok(store.add("account", BOOK, { id, currency: "CAD", closed, kind: "credit", name }).ok);
    return id;
  };
  const imported = (account: string, parser: "pdf" | "csv" | "ofx", from: string, to: string, opening?: number, closing?: number): void => {
    const record = { id: idOf(++serial), account, parser, at: `${to}T12:00:00.000Z`, from, to, lines: 3, duplicates: 0, reconciliation: "unchecked", ...(opening === undefined ? {} : { opening }), ...(closing === undefined ? {} : { closing }) };
    assert.ok(store.add("import", BOOK, record as unknown as Value).ok);
  };
  return { store, account, imported };
}

test("ready statements since the last one imported, oldest account first; then when the next will be ready", async () => {
  const { store, account, imported } = await fixture();
  const monthly = account("Invented card"), later = account("Invented chequing"), mixed = account("Invented savings");
  const unsteady = account("Invented line of credit"), closed = account("Invented old card", true);
  imported(monthly, "pdf", "2026-09-08", "2026-10-07");
  imported(monthly, "pdf", "2026-10-08", "2026-11-07");
  imported(later, "pdf", "2026-10-29", "2026-11-28");
  // (a CSV file of recent lines does not move the statement day)
  imported(mixed, "pdf", "2026-09-08", "2026-10-07");
  imported(mixed, "csv", "2026-10-08", "2026-12-15");
  imported(unsteady, "csv", "2026-09-01", "2026-10-03");
  imported(unsteady, "csv", "2026-10-04", "2026-11-19");
  imported(closed, "pdf", "2026-05-01", "2026-05-31");
  assert.deepEqual(statementsDue(store, "2026-12-20"), [
    // (of one statement or two, the day is only about right)
    { account: mixed, last: "2026-10-07", missing: ["2026-11-07", "2026-12-07"], next: { end: "2027-01-07", ready: "2027-01-10", about: true } },
    { account: monthly, last: "2026-11-07", missing: ["2026-12-07"], next: { end: "2027-01-07", ready: "2027-01-10", about: true } },
    { account: later, last: "2026-11-28", missing: [], next: { end: "2026-12-28", ready: "2026-12-31", about: true } },
  ]);
  // three days after it ends, a statement counts as ready
  assert.deepEqual(statementsDue(store, "2026-12-31").find((s) => s.account === later)?.missing, ["2026-12-28"]);
  // an account on no steady day is behind once its last period is more than 35 days old
  assert.deepEqual(statementsDue(store, "2026-12-25").find((s) => s.account === unsteady), { account: unsteady, last: "2026-11-19", missing: [], behind: true });
});

test("a year of missed statements at most", async () => {
  const { store, account, imported } = await fixture();
  const card = account("Invented card");
  imported(card, "pdf", "2024-11-08", "2024-12-07");
  const [due] = statementsDue(store, "2026-12-20");
  assert.equal(due!.missing.length, 12);
  assert.equal(due!.missing[0], "2025-01-07");
});

/** One card's statements ending on these days, each opening on what the one before closed with; `skip`: this one was never brought in. */
async function card(ends: readonly Day[], today: Day, { skip = -1, balances = true, still = false }: { skip?: number; balances?: boolean; still?: boolean } = {}): Promise<Omit<StatementDue, "account"> | undefined> {
  const { store, account, imported } = await fixture(), id = account("Invented card");
  let balance = -40000;
  ends.slice(1).forEach((to, i) => {
    const opening = balance;
    // (`still`: nothing moved in the one that is not here)
    if (i !== skip || !still) balance += (i % 2 ? 1 : -1) * (7000 + i * 311);
    if (i !== skip) imported(id, "pdf", addDays(ends[i]!, 1), to, ...(balances ? [opening, balance] : []));
  });
  const [due] = statementsDue(store, today);
  if (!due) return undefined;
  const { account: _, ...rest } = due;
  return rest;
}

test("the next one is told whatever its last day keeps to: the same day, the working day before or after, the month's end", async () => {
  // the 8th, or the Friday before: August's is a Saturday and November's a Sunday
  assert.deepEqual((await card(["2026-06-08", "2026-07-08", "2026-08-07", "2026-09-08", "2026-10-08", "2026-11-06", "2026-12-08"], "2026-12-20"))?.next, { end: "2027-01-08", ready: "2027-01-11" });
  assert.deepEqual((await card(["2026-07-31", "2026-08-31", "2026-09-29", "2026-10-30", "2026-11-30"], "2026-12-20"))?.next, { end: "2026-12-31", ready: "2027-01-03" }, "the last working day; 30 September is a bank holiday");
  assert.deepEqual((await card(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"], "2026-05-20"))?.next, { end: "2026-05-31", ready: "2026-06-03" });
  // a day or two apart, as nothing in the calendar explains: about then, and a little longer until it is counted ready
  assert.deepEqual((await card(["2026-07-15", "2026-08-14", "2026-09-16", "2026-10-15", "2026-11-14"], "2026-12-01"))?.next, { end: "2026-12-15", ready: "2026-12-19", about: true });
});

test("statements that come every quarter are not said to be missing every month", async () => {
  assert.deepEqual(await card(["2026-03-31", "2026-06-30", "2026-09-30"], "2026-12-20"), { last: "2026-09-30", missing: [], next: { end: "2026-12-31", ready: "2027-01-03", about: true } });
});

const ENDS: readonly Day[] = ["2026-06-18", "2026-07-18", "2026-08-18", "2026-09-18", "2026-10-18", "2026-11-18", "2026-12-18"];
test("one missing between two that are here is told by its days, and is something to do while it is recent", async () => {
  // October's: September's closed with what November's did not open with
  assert.deepEqual(await card(ENDS, "2026-12-26", { skip: 3 }), { last: "2026-12-18", missing: ["2026-10-18"], holes: [{ from: "2026-09-19", to: "2026-10-18", ends: ["2026-10-18"] }], next: { end: "2027-01-18", ready: "2027-01-21" } });
  // with one more since the last: both, the older first
  assert.deepEqual((await card(ENDS, "2027-01-25", { skip: 3 }))?.missing, ["2026-10-18", "2027-01-18"]);
  // half a year on it is still told where the statements are listed, and no longer among what there is to do
  const later = await card([...ENDS, "2027-01-18", "2027-02-18", "2027-03-18", "2027-04-18"], "2027-05-01", { skip: 3 });
  assert.deepEqual([later?.holes?.length, later?.missing], [1, []]);
});

test("nothing is missing where the balance carries on; and where no balance could be read, two that do not follow on are only told", async () => {
  assert.equal((await card(ENDS, "2026-12-26", { skip: 3, still: true }))?.holes, undefined, "nothing moved that month, and no statement was sent");
  const unread = await card(ENDS, "2026-12-26", { skip: 3, balances: false });
  assert.deepEqual([unread?.holes, unread?.missing], [[{ from: "2026-09-19", to: "2026-10-18", ends: ["2026-10-18"] }], []]);
  assert.equal((await card(ENDS, "2026-12-26"))?.holes, undefined);
});

test("statements dated in every way banks date them: the next is told within three days, the missing one found, and none that is not", async () => {
  let seed = 7;
  const any = (from: number, to: number): number => from + (seed = (seed * 48271) % 2147483647) % (to - from + 1);
  const ways: ((month: string, day: number) => Day)[] = [
    (m, d) => dayOfSlot(m, d), (m) => dayOfSlot(m, 31), (m) => dayOfSlot(m, 31, -1), (m, d) => dayOfSlot(m, d, -1), (m, d) => dayOfSlot(m, d, 1), (m, d) => addDays(dayOfSlot(m, d), any(-1, 1)),
  ];
  for (let k = 0; k < 120; k++) {
    const day = any(3, 28), way = ways[k % ways.length]!, n = any(4, 13), ends = Array.from({ length: n + 2 }, (_, i) => way(addMonths("2025-10-01", i).slice(0, 7), day));
    const here = ends.slice(0, -1), skip = k % 3 === 0 && n > 5 ? any(1, n - 3) : -1, today = addDays(here.at(-1)!, any(0, 20)), due = await card(here, today, { skip });
    assert.ok(due?.next && Math.abs(daysBetween(due.next.end, ends.at(-1)!)) <= 3, `${k}: ${due?.next?.end} for ${ends.at(-1)}, after ${here.join(" ")}`);
    assert.deepEqual(due.holes?.map((h) => h.to), skip < 0 ? undefined : [here[skip + 1]], `${k}: ${here.join(" ")}`);
    assert.ok(due.missing.length <= 1, `${k}: ${due.missing.join(" ")} by ${today}`);
  }
});

test("an account's last statements in a row, with the one that is missing in its place, and the next", async () => {
  const { store, account, imported } = await fixture(), id = account("Invented card");
  ENDS.slice(1).forEach((to, i) => i === 3 || imported(id, "pdf", addDays(ENDS[i]!, 1), to, i * 100, i * 100 + 100));
  const [due] = statementsDue(store, "2027-01-25");
  assert.deepEqual(rowOf(store, due!, 5).map((c) => `${c.end} ${c.is}`), ["2026-09-18 here", "2026-10-18 missing", "2026-11-18 here", "2026-12-18 here", "2027-01-18 missing", "2027-02-18 next"]);
  const odd = account("Invented line of credit");
  imported(odd, "csv", "2026-09-01", "2026-10-03");
  imported(odd, "csv", "2026-10-04", "2026-11-19");
  assert.deepEqual(rowOf(store, statementsDue(store, "2027-01-25").find((s) => s.account === odd)!, 5), [], "none where no day can be told");
});
