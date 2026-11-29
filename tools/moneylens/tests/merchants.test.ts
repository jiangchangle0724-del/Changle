// Merchant names the person gives (aliases) from the ledger. Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { nameOf, NAME_MAX, offerName, removeName, saveName, undoName } from "../src/app/merchants";
import { listed } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2);

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  for (const [id, closed] of [[A, false], [B, true]] as const) assert.ok(store.add("account", BOOK, { id, currency: "CAD", closed, kind: "chequing", name: "Invented account" }).ok);
  const line = (description: string, fields: Partial<Txn> = {}): Txn => {
    const txn: Txn = { id: idOf(++serial), account: A, posted: "2026-11-02", amount: -450, description, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  return { store, line };
}

test("a line's name: the person's alias first, then the dictionary's, else none", async () => {
  const { store, line } = await fixture();
  const cafe = line("POS PURCHASE CAFE MAPLE #12 VANCOUVER BC"), tims = line("TIM HORTONS #1234 BURNABY BC");
  assert.deepEqual(nameOf(store, cafe), {});
  assert.equal(nameOf(store, tims).name, "Tim Hortons");
  assert.equal(nameOf(store, tims).alias, undefined);
  const offer = offerName(store, { phrase: "TIM HORTONS", name: "蒂姆" })!;
  assert.ok(saveName(store, offer.alias).ok);
  assert.deepEqual([nameOf(store, tims).name, nameOf(store, tims).alias?.id], ["蒂姆", offer.alias.id]);
});

test("an offer counts the lines it would name, in the accounts kept; words or a name that will not do give none", async () => {
  const { store, line } = await fixture();
  line("CAFE MAPLE #12"); line("CAFE MAPLE #13"); line("CAFE MAPLE #14", { account: B }); line("MAPLE GROCER");
  const offer = offerName(store, { phrase: " cafe   maple ", name: "  枫叶咖啡 " })!;
  assert.deepEqual([offer.alias.phrase, offer.alias.name, offer.lines], ["cafe maple", "枫叶咖啡", 2]);
  for (const bad of [{ phrase: "", name: "x" }, { phrase: "  ", name: "x" }, { phrase: "!!!", name: "x" }, { phrase: "CAFE", name: "" }, { phrase: "CAFE", name: " ​ " }]) {
    assert.equal(offerName(store, bad), null, JSON.stringify(bad));
  }
  assert.equal(offerName(store, { phrase: "CAFE", name: "x".repeat(NAME_MAX + 5) })!.alias.name.length, NAME_MAX);
});

test("a longer alias already there keeps its lines: the offer counts only the lines the new name would get", async () => {
  const { store, line } = await fixture();
  line("CAFE MAPLE WEST"); line("CAFE MAPLE EAST");
  assert.ok(saveName(store, offerName(store, { phrase: "CAFE MAPLE WEST", name: "West" })!.alias).ok);
  assert.equal(offerName(store, { phrase: "CAFE MAPLE", name: "Maple" })!.lines, 1);
});

test("the same words as an alias of the person's change that alias, never a second one with the same words", async () => {
  const { store, line } = await fixture();
  line("CAFE MAPLE");
  const first = offerName(store, { phrase: "CAFE MAPLE", name: "One" })!;
  assert.ok(saveName(store, first.alias).ok);
  const again = offerName(store, { phrase: "cafe maple", name: "Two" })!;
  assert.equal(again.alias.id, first.alias.id);
  assert.ok(saveName(store, again.alias).ok);
  assert.deepEqual(store.list("alias").map((a) => [a.id, a.name]), [[first.alias.id, "Two"]]);
});

test("a name is set for words: the person's alias with those words is renamed, keeping its id and category; another is added", async () => {
  const { store, line } = await fixture();
  const cafe = line("CAFE MAPLE WEST");
  assert.ok(store.add("alias", BOOK, { id: idOf(50), phrase: "CAFE MAPLE", name: "Old", category: "dining" }).ok);
  const renamed = offerName(store, { phrase: "cafe maple", name: "New" })!;
  assert.deepEqual([renamed.alias.id, renamed.alias.category, renamed.replaced?.name], [idOf(50), "dining", "Old"]);
  assert.ok(saveName(store, renamed.alias).ok);
  assert.deepEqual(store.list("alias").map((a) => [a.id, a.phrase, a.name, a.category]), [[idOf(50), "cafe maple", "New", "dining"]]);
  assert.equal(nameOf(store, cafe).name, "New");
  // other words: another alias, the first one's words left as they were
  const added = offerName(store, { phrase: "CAFE MAPLE WEST", name: "West" })!;
  assert.equal(added.replaced, null);
  assert.ok(saveName(store, added.alias).ok);
  assert.deepEqual(store.list("alias").map((a) => a.phrase).sort(), ["CAFE MAPLE WEST", "cafe maple"]);
  assert.equal(nameOf(store, cafe).name, "West", "the longer words name the line");
  const before = store.status().records;
  for (const bad of [{ id: idOf(51), phrase: "", name: "x" }, { id: idOf(51), phrase: "CAFE", name: "  " }, { id: 5 as unknown as string, phrase: "CAFE", name: "x" }]) {
    assert.deepEqual(saveName(store, bad), { ok: false, why: "invalid" });
  }
  assert.equal(store.status().records, before);
});

test("of two names whose words are as long, the newest wins: what the offer counts is what is then shown, on every device", async () => {
  const { store, line } = await fixture();
  const fuel = line("ESSO FUEL 12");
  assert.ok(store.add("alias", BOOK, { id: idOf(60), phrase: "ESSO", name: "Esso", made: "2026-11-01T00:00:00.000Z" }).ok);
  const offer = offerName(store, { phrase: "FUEL", name: "Gas" })!;
  assert.equal(offer.lines, 1);
  assert.ok(saveName(store, offer.alias).ok);
  assert.equal(nameOf(store, fuel).name, "Gas");
  assert.ok(removeName(store, offer.alias.id).ok);
  assert.equal(nameOf(store, fuel).name, "Esso");
  assert.ok(saveName(store, offer.alias).ok, "the removal undone");
  assert.equal(nameOf(store, fuel).name, "Gas");
  // the same records in another order (another device): the same name; and an alias with no time comes last
  const other = await fixture();
  const line2 = other.line("ESSO FUEL 12");
  for (const a of [{ ...offer.alias }, { id: idOf(60), phrase: "ESSO", name: "Esso", made: "2026-11-01T00:00:00.000Z" }, { id: idOf(61), phrase: "ESSO", name: "Old" }]) assert.ok(other.store.add("alias", BOOK, a).ok);
  assert.equal(nameOf(other.store, line2).name, "Gas");
});

test("a tie of words and times goes to the smaller id; renaming an alias makes it the newest; the last time a Date can say", async () => {
  const { store, line } = await fixture();
  const fuel = line("ESSO FUEL 12");
  const same = "2026-11-01T00:00:00.000Z";
  const [small, large] = [idOf(90), idOf(91)].sort();
  assert.ok(store.add("alias", BOOK, { id: large!, phrase: "FUEL", name: "Large", made: same }).ok);
  assert.ok(store.add("alias", BOOK, { id: small!, phrase: "ESSO", name: "Small", made: same }).ok);
  assert.equal(nameOf(store, fuel).name, "Small");
  // renamed by its words: now the newest, so it names the line whatever its id
  assert.ok(saveName(store, offerName(store, { phrase: "FUEL", name: "Renamed" })!.alias).ok);
  assert.equal(nameOf(store, fuel).name, "Renamed");
  // after an alias from a clock at the end of time, a new name still gets a time a Date can say
  assert.ok(store.add("alias", BOOK, { id: idOf(92), phrase: "OTHER", name: "Far", made: "+275760-09-13T00:00:00.000Z" }).ok);
  const late = offerName(store, { phrase: "ESSO", name: "Late" })!;
  assert.equal(late.alias.made, "+275760-09-13T00:00:00.000Z");
});

test("undo: a new name goes; a renamed alias gets its name back, even when the line had none of the person's before", async () => {
  const { store, line } = await fixture();
  const tims = line("TIM HORTONS #1234");
  const fresh = offerName(store, { phrase: "TIM HORTONS", name: "蒂姆" })!;
  assert.ok(saveName(store, fresh.alias).ok);
  assert.ok(undoName(store, fresh).ok);
  assert.equal(store.list("alias").length, 0);
  assert.equal(nameOf(store, tims).name, "Tim Hortons");
  // the person's alias for other words; a name set for those words from a line they do not name
  assert.ok(store.add("alias", BOOK, { id: idOf(70), phrase: "CAFE MAPLE", name: "Maple", made: "2026-11-01T00:00:00.000Z" }).ok);
  const rename = offerName(store, { phrase: "CAFE MAPLE", name: "枫叶" })!;
  assert.equal(nameOf(store, tims).alias, undefined);
  assert.ok(saveName(store, rename.alias).ok);
  assert.ok(undoName(store, rename).ok);
  assert.deepEqual(store.list("alias").map((a) => [a.id, a.name, a.made]), [[idOf(70), "Maple", "2026-11-01T00:00:00.000Z"]]);
});

test("aliases with no words or no name, from another device or version, are left out: the dictionary's name shows", async () => {
  const { store, line } = await fixture();
  const tims = line("TIM HORTONS #1234");
  for (const [n, phrase, name] of [[80, "TIM HORTONS", ""], [81, "TIM HORTONS", " \u200b "], [82, "!!!", "Bad"], [83, "", "Bad"]] as const) {
    assert.ok(store.add("alias", BOOK, { id: idOf(n), phrase, name }).ok);
  }
  assert.deepEqual(nameOf(store, tims), { name: "Tim Hortons" });
});

test("removing a name gives its lines back to the dictionary or their words; and it can be put back", async () => {
  const { store, line } = await fixture();
  const tims = line("TIM HORTONS #1234");
  const offer = offerName(store, { phrase: "TIM HORTONS", name: "蒂姆" })!;
  assert.ok(saveName(store, offer.alias).ok);
  assert.deepEqual(removeName(store, offer.alias.id), { ok: true });
  assert.equal(nameOf(store, tims).name, "Tim Hortons");
  assert.deepEqual(removeName(store, offer.alias.id), { ok: false, why: "unknown" });
  assert.ok(saveName(store, offer.alias).ok, "undo puts it back");
  assert.equal(nameOf(store, tims).name, "蒂姆");
});

test("a search finds a line by the name the person gave its merchant", async () => {
  const { store, line } = await fixture();
  const cafe = line("CAFE MAPLE #12"); line("MAPLE GROCER");
  assert.equal(listed(store, { search: "枫叶" }).total, 0);
  assert.ok(saveName(store, offerName(store, { phrase: "CAFE MAPLE", name: "枫叶咖啡" })!.alias).ok);
  assert.deepEqual(listed(store, { search: "枫叶" }).rows.map((r) => r.txn.id), [cafe.id]);
  assert.deepEqual(listed(store, { search: "maple" }).total, 2, "the words still find them");
});
