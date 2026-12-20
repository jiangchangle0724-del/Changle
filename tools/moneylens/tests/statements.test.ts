// Which statements are ready to import, from the periods already imported (Steve, 2026-12-20). Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK } from "../src/app/ledger";
import { nextEnd, statementsDue, steadyDay } from "../src/app/statements";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

test("periods that end on one day of the month, February's last day agreeing with the 31st", () => {
  assert.equal(steadyDay(["2026-09-07", "2026-10-07", "2026-11-07"]), 7);
  assert.equal(steadyDay(["2026-01-31", "2026-02-28", "2026-03-31"]), 31);
  assert.equal(steadyDay(["2026-12-07"]), 7, "one statement: the next ends on the same day");
  assert.equal(steadyDay(["2026-10-20", "2026-11-19"]), null);
  assert.equal(steadyDay(["2026-06-03", "2026-07-15", "2026-08-15", "2026-09-15", "2026-10-15"]), 15, "only the last four count");
  assert.equal(nextEnd("2026-12-07", 7), "2027-01-07");
  assert.equal(nextEnd("2026-01-31", 31), "2026-02-28");
  assert.equal(nextEnd("2026-02-28", 31), "2026-03-31");
  assert.equal(nextEnd("2026-04-30", 31), "2026-05-31");
});

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 0;
  const account = (name: string, closed = false): string => {
    const id = idOf(++serial);
    assert.ok(store.add("account", BOOK, { id, currency: "CAD", closed, kind: "credit", name }).ok);
    return id;
  };
  const imported = (account: string, parser: "pdf" | "csv" | "ofx", from: string, to: string): void => {
    const record = { id: idOf(++serial), account, parser, at: `${to}T12:00:00.000Z`, from, to, lines: 3, duplicates: 0, reconciliation: "unchecked" };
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
    { account: mixed, last: "2026-10-07", missing: ["2026-11-07", "2026-12-07"], next: { end: "2027-01-07", ready: "2027-01-10" } },
    { account: monthly, last: "2026-11-07", missing: ["2026-12-07"], next: { end: "2027-01-07", ready: "2027-01-10" } },
    { account: later, last: "2026-11-28", missing: [], next: { end: "2026-12-28", ready: "2026-12-31" } },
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
