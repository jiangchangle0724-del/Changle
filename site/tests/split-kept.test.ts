/**
 * 记一笔 closed unsaved and opened again (src/split/draft.ts: changed, startedFrom, pickUp,
 * keptKey): what counts as changed, what counts as the expense having changed meanwhile, and how
 * long a kept draft is picked up. Run with `npx tsx tests/split-kept.test.ts`.
 */
import type { Expense } from "../src/split/core";
import { blankDraft, changed, draftLike, draftOf, KEPT_FOR, keptKey, pickUp, startedFrom, type Kept } from "../src/split/draft";
import { keyed, pickAmount, there } from "../src/split/input";
import { randomLedger } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

const NOW = new Date(2026, 11, 12, 13, 30).getTime();

// ---------- what counts as changed ----------
{
  let wrong = "";
  let checked = 0;
  for (let seed = 1; seed <= 200 && !wrong; seed++) {
    const l = randomLedger(seed);
    const blank = blankDraft(l, l.members[0].id, NOW);
    if (changed(blankDraft(l, l.members[0].id, NOW), [], blank, [])) wrong = `seed ${seed}: a blank draft made twice counts as changed`;
    for (const e of l.entries) {
      if (e.kind !== "expense" || wrong) continue;
      const start = draftOf(e, l);
      const files = e.files ?? [];
      // opened and closed: made again, nothing touched
      if (changed(draftOf(e, l), [...files], start, files)) wrong = `seed ${seed}: ${e.id} opened and closed counts as changed`;
      else if (changed(draftLike(e, l, NOW), [], draftLike(e, l, NOW), [])) wrong = `seed ${seed}: a new one like ${e.id}, untouched, counts as changed`;
      else if (!changed({ ...start, note: start.note + "x" }, files, start, files)) wrong = `seed ${seed}: ${e.id} with its note changed doesn't count`;
      else if (!changed({ ...start, text: start.text + "1" }, files, start, files)) wrong = `seed ${seed}: ${e.id} with its amount changed doesn't count`;
      else if (files.length && !changed(start, files.slice(1), start, files)) wrong = `seed ${seed}: ${e.id} with a photo taken off doesn't count`;
      checked++;
    }
  }
  ok(!wrong && checked > 500, `${checked} expenses of 200 made-up ledgers: opened and closed untouched is no change; a note, an amount or a photo taken off is${wrong ? ` (${wrong})` : ""}`);
}
{
  const l = randomLedger(7);
  const start = blankDraft(l, l.members[0].id, NOW);
  const everyone = l.members.map((m) => m.id);
  ok(!changed({ ...start, among: [...everyone].reverse() }, [], start, []), "shared evenly by the same people in another order: no change");
  ok(changed({ ...start, among: everyone.slice(1) }, [], start, []), "someone left out: a change");
  ok(!changed({ ...start, shares: { a: 1, b: 2 } }, [], { ...start, shares: { b: 2, a: 1 } }, []), "the same shares written in another order: no change");
  ok(changed(start, ["f1"], start, []), "a photo on it that wasn't: a change");
  ok(changed({ ...start, payer: everyone[1] ?? "zz" }, [], start, []), "someone else paid: a change");
  // the amount tapped, or typed over and back again, is the same amount
  const opened = there({ ...start, text: "128.46" });
  ok(!changed(pickAmount(opened, true), [], opened, []), "the amount tapped: no change");
  ok(changed(keyed(opened, "5", 2), [], opened, []) && !changed(keyed(keyed(opened, "5", 2), "back", 2), [], opened, []), "typed over: a change; and deleted again, so that it is back: none");
}

// ---------- what it started from ----------
{
  const l = randomLedger(11);
  const e = l.entries.find((x): x is Expense => x.kind === "expense")!;
  ok(startedFrom(undefined) === "", "a new expense starts from nothing");
  ok(startedFrom(e) === startedFrom({ ...e }) && startedFrom(e) === startedFrom(JSON.parse(JSON.stringify(e))), "the same expense, however it's copied, starts from the same");
  const reordered = Object.fromEntries(Object.entries(e).reverse()) as Expense;
  ok(startedFrom(reordered) === startedFrom(e), "and its keys in another order (as it comes back from the server) too");
  ok(startedFrom({ ...e, note: e.note + "x" }) !== startedFrom(e), "changed by someone else (its note): not what the draft started from");
  ok(startedFrom({ ...e, amount: e.amount + 1 }) !== startedFrom(e), "changed by someone else (its amount): not either");
  ok(startedFrom({ ...e, gone: 1 }) !== startedFrom(e), "taken out: not either");
  const withLines: Expense = { ...e, items: [{ id: "i1", name: "Tea", amount: 300 }] };
  ok(startedFrom({ ...withLines, items: [{ id: "i1", name: "Tea", amount: 300, by: { a: 1 } }] }) === startedFrom(withLines), "a line claimed (sent from 记一笔 itself as it's tapped): still what it started from");
  ok(startedFrom({ ...withLines, items: [{ id: "i1", name: "Tea", amount: 400 }] }) !== startedFrom(withLines), "a line's amount changed: not");
}

// ---------- picked up again ----------
{
  const l = randomLedger(3);
  const kept: Kept = { draft: blankDraft(l, undefined, NOW), files: [], dayPicked: false, from: "x", at: NOW };
  ok(pickUp(kept, "x", NOW + 1000) === kept, "a second later: picked up");
  ok(pickUp(kept, "x", NOW + KEPT_FOR) === kept, "ten minutes on the dot: still");
  ok(pickUp(kept, "x", NOW + KEPT_FOR + 1) === null, "a moment past ten minutes: let go");
  ok(pickUp(kept, "y", NOW + 1000) === null, "the expense changed meanwhile: let go");
  ok(pickUp(undefined, "x", NOW) === null, "nothing kept: nothing picked up");
  ok(pickUp(kept, "x", NOW - 1000) === null, "a clock that went back: let go");
  ok(KEPT_FOR === 10 * 60 * 1000, "kept for ten minutes");
}

// ---------- whose it is ----------
{
  const keys = [keptKey("L", null), keptKey("L", null, "e1"), keptKey("L", "e1"), keptKey("L", "e2"), keptKey("M", null)];
  ok(new Set(keys).size === keys.length, "a new expense, one like e1, e1 changed, e2 changed, another ledger's new one: each its own");
  ok(keptKey("L", null) === keptKey("L", null, undefined), "a new one with someone else paying first is the same new one");
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");
