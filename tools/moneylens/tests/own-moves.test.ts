// Money moved between the person's own accounts, in the words banks use for it: left out of what was spent and earned
// though the other account is not here, paired by what the two lines say of each other, and asked about once.
// Every household, account and line here is invented (SEC-12); the phrases are the stock ones of statements, no bank named.
import assert from "node:assert/strict";
import { test } from "node:test";
import { preview, save } from "../src/app/incoming";
import { accounts, BOOK, bookOf, groupOf, txns } from "../src/app/ledger";
import { pairSavedMoves, unsureMoves } from "../src/app/moves";
import { openLedger } from "../src/app/relationships";
import { answerMove, setUnpaired } from "../src/app/transactions";
import { CATEGORIES, classify, type Book } from "../src/core/classify";
import { addDays, type Day } from "../src/core/dates";
import { betweenOwn, isETransfer, paysACard } from "../src/core/how";
import type { AccountKind, ParsedLine, Txn } from "../src/core/model";
import { fold } from "../src/core/text";
import { pairMoves, type Leg } from "../src/core/transfers";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const hay = (words: string): string => ` ${fold(words)} `;

test("a transfer that names only accounts went to one of the person's own; one that names anybody else did not", () => {
  for (const words of [
    "TRANSFER TO SAVINGS", "TFR-TO 1234567", "TFR-FR 7654321", "TRSF FROM/DE ACCT/CPT 1234-XXXX-567", "TF 0004#1234-567", "MB-TRANSFER TO", "INTERNET TRANSFER 000000123456",
    "WITHDRAWAL ONLINE TRANSFER", "Transfer Out", "CUSTOMER TRANSFER DR.", "FUNDS TRANSFER TO 7321", "SCHEDULED TRANSFER", "ACCOUNT TRANSFER", "ONLINE TRANSFER TO DEPOSIT ACCOUNT-7321",
    "Virement vers épargne", "VIREMENT ENTRE COMPTES", "VIREMENT - ACCESD INTERNET", "TRANSFER TO LINE OF CREDIT", "TRANSFER TO TFSA", "OVERDRAFT PROTECTION TRANSFER", "INTERAC E-TRANSFER TO SELF",
  ]) assert.ok(betweenOwn(hay(words)), words);
  for (const words of [
    "TRANSFER TO MIRA FERNSBY", "TRANSFER TO ALDER COURT RENTALS", "INTERNET TRANSFER TO PEARBELL", "WIRE TRANSFER 12345", "INTERNATIONAL TRANSFER", "TRANSFER FEE", "OVERDRAFT TRANSFER FEE",
    "INTERAC E-TRANSFER SENT OTTO QUILL", "INTERAC E-TRANSFER RECEIVED", "E-TRANSFER ***abc", "VIREMENT INTERAC", "EMT SENT", "TRANSFER RENT",
    // how a bill is paid, and pay
    "ELECTRONIC FUNDS TRANSFER", "ELECTRONIC FUNDS TRANSFER PAY 12345", "FUNDS TRANSFER CREDIT", "FUNDS TRANSFER PREAUTHORIZED DEBIT",
    // to a card: that is a card's payment, and only where a card is kept
    "ONLINE TRANSFER TO CREDIT CARD-4821", "VIREMENT CARTE DE CREDIT",
    "PEARBELL GROCER", "SAVINGS", "DEPOSIT 1234", "",
  ]) assert.ok(!betweenOwn(hay(words)), words);
});

test("money to a credit card, by its name or as C/C; a debit card's purchases and an e-transfer pay none", () => {
  for (const words of ["BILL PAYMENT VISA", "MB-CREDIT CARD/LOC PAY.", "INTERNET BILL PAY 000000123456 CREDIT CARD", "TFR-TO C/C", "ONLINE TRANSFER TO CREDIT CARD-4821", "Paiement carte de crédit", "VIREMENT CARTE DE CREDIT"]) assert.ok(paysACard(hay(words)), words);
  for (const words of ["VISA DEBIT PURCHASE - 4821 PEARBELL PAY", "MASTERCARD DEBIT DUSKFOG COFFEE", "E-TRANSFER TO VISA QUILL", "BILL PAYMENT PINWHEEL MOBILE", "VISA GIFT SHOP"]) assert.ok(!paysACard(hay(words)), words);
  for (const words of ["INTERAC E-TRANSFER SENT OTTO QUILL", "INTERNET BANKING E-TRANSFER 105012345678", "EMAIL MONEY TRANSFER", "SEND E-TFR ***abc", "VIREMENT INTERAC A MIRA"]) assert.ok(isETransfer(hay(words)), words);
});

const CARD = idOf(900), BANK = idOf(901);
const book = (more: Partial<Book> = {}): Book => ({ categories: CATEGORIES, rules: [], aliases: [], cards: new Set([CARD]), ...more });

test("such a line is filed as a move by its own words, whoever has the other account; the person's own word goes before", () => {
  const of = (description: string, amount: number, account = BANK, b = book()) => classify({ account, amount, description }, b);
  assert.deepEqual(of("TRANSFER TO SAVINGS", -500), { category: "transfer", source: "move", by: "TRANSFER TO SAVINGS" });
  assert.equal(of("TRSF FROM/DE ACCT/CPT 1234-XXXX-567", 500).category, "transfer");
  // into a card it is the card's payment, and money moved to a card is one where a card is kept
  assert.deepEqual([of("TRSF FROM/DE ACCT/CPT 1234-XXXX-567", 500, CARD).category, of("TFR-TO C/C", -500).category], ["card-payment", "card-payment"]);
  assert.equal(of("TFR-TO C/C", -500, BANK, book({ cards: new Set() })).category, null, "without a card it is all there is to see of what the card bought");
  // (the rent, moved to a landlord at the same bank)
  assert.equal(of("INTERNET TRANSFER 000000123456", -180_000, BANK, book({ rules: [{ id: idOf(1), text: "INTERNET TRANSFER", category: "housing" }] })).category, "housing");
});

const kept = { bank: { kind: "chequing", currency: "CAD", last4: "4417" }, save: { kind: "savings", currency: "CAD", last4: "7321" }, other: { kind: "savings", currency: "CAD", last4: "8800", also: ["1122"] }, card: { kind: "credit", currency: "CAD", last4: "4821" }, second: { kind: "credit", currency: "CAD", last4: "9001" } } as const;
const leg = (id: string, account: keyof typeof kept, amount: number, description: string, posted = "2026-11-10", more: Partial<Leg> = {}): Leg => ({ id, account, amount, description, posted, ...more });
const pairs = (...legs: Leg[]) => pairMoves(legs, kept).map((p) => `${p.out}-${p.in}${p.sure ? "" : "?"}`);

test("what the lines say of each other comes before how near their days are", () => {
  // two accounts got the same amount: the number says which, a day later than the other
  assert.deepEqual(pairs(leg("o", "bank", -50_000, "TRANSFER TO 7321"), leg("a", "other", 50_000, "TRANSFER"), leg("b", "save", 50_000, "TRANSFER", "2026-11-11")), ["o-b"]);
  assert.deepEqual(pairs(leg("o", "bank", -50_000, "TRANSFER TO 1122"), leg("a", "save", 50_000, "TRANSFER"), leg("b", "other", 50_000, "TRANSFER", "2026-11-11")), ["o-b"], "a number it had before");
  // the card named, not the bill of the same amount that was paid the day the card's payment came in
  assert.deepEqual(pairs(leg("bill", "bank", -50_000, "BILL PAYMENT PINWHEEL MOBILE", "2026-11-11"), leg("o", "bank", -50_000, "BILL PAYMENT MASTERCARD"), leg("i", "card", 50_000, "PAYMENT - THANK YOU", "2026-11-11")), ["o-i"]);
});

test("what cannot be one move is no pair, whatever it came to", () => {
  // an e-transfer to somebody pays no card, and does not arrive as another kind of transfer
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "E-TRANSFER SENT MIRA FERNSBY"), leg("i", "card", 5_000, "PAYMENT - THANK YOU")), []);
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "E-TRANSFER SENT MIRA FERNSBY"), leg("i", "save", 5_000, "TRANSFER FROM CHEQUING")), []);
  // bought with a card, by a shop that calls it a payment
  assert.deepEqual(pairs(leg("o", "card", -5_000, "PREAUTHORIZED PAYMENT NUTHATCH CLUB"), leg("i", "bank", 5_000, "DEPOSIT")), []);
  assert.deepEqual(pairs(leg("o", "card", -5_000, "CASH ADVANCE"), leg("i", "bank", 5_000, "TRANSFER FROM CARD")), ["o-i?"], "cash from it is");
  // money given back by a shop is no payment to the card, and money to a card did not go to savings
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "BILL PAYMENT PINWHEEL MOBILE"), leg("i", "card", 5_000, "MOONWARE REFUND")), []);
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "BILL PAYMENT VISA"), leg("i", "save", 5_000, "TRANSFER FROM CHEQUING")), []);
  // what is known to be something else is not asked about
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "PAYMENT TINWHISTLE", undefined, { known: true }), leg("i", "save", 5_000, "DEPOSIT")), []);
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "PAYMENT TINWHISTLE"), leg("i", "save", 5_000, "DEPOSIT")), ["o-i?"]);
  // two e-transfers: sure by one name, or none; of two names, asked
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "E-TRANSFER SENT MIRA FERNSBY"), leg("i", "save", 5_000, "E-TRANSFER RECEIVED FERNSBY MIRA")), ["o-i"]);
  assert.deepEqual(pairs(leg("o", "bank", -5_000, "E-TRANSFER SENT MY SECOND BANK"), leg("i", "save", 5_000, "E-TRANSFER RECEIVED MIRA FERNSBY")), ["o-i?"]);
});

const line = (posted: Day, amount: number, description: string): ParsedLine => ({ posted, amount, description });
/** One invented statement, saved into its account (made with the first of them). */
function bring(store: Store, name: string, kind: AccountKind, lines: ParsedLine[]): void {
  const known = accounts(store).find((a) => a.name === name)?.id;
  const shown = preview(store, { parser: "invented", account: { kind, currency: "CAD" }, lines, unread: 0, warnings: [] }, known ?? "");
  assert.ok(save(store, shown, { account: known ?? { name, kind } }).ok);
}
const open = async (): Promise<Store> => openLedger(await testVault(), new MemoryCache());
const paired = (store: Store): number => txns(store).filter((t) => t.pair !== undefined).length / 2;

test("a move that comes back each month is asked about once: the others are paired with it, and the next one as it comes in", async () => {
  const store = await open();
  bring(store, "Invented chequing", "chequing", [1, 2, 3, 4, 5].map((m) => line(`2026-0${m}-05`, -30_000 - m, `MISC PAYMENT WILLOW DIRECT 10${m}`)));
  bring(store, "Invented savings", "savings", [...[1, 2, 3, 4, 5].map((m) => line(`2026-0${m}-07`, 30_000 + m, "DEPOSIT")), line("2026-03-20", 12_345, "DEPOSIT")]);
  assert.equal(paired(store), 0);
  const asked = unsureMoves(store);
  assert.equal(asked.length, 5);
  assert.deepEqual(answerMove(store, asked[0]!.out, asked[0]!.in, true), { ok: true, more: 4 });
  assert.deepEqual([paired(store), unsureMoves(store).length], [5, 0]);
  bring(store, "Invented chequing", "chequing", [line("2026-06-05", -45_000, "MISC PAYMENT WILLOW DIRECT 106"), line("2026-06-06", -45_000, "PEARBELL GROCER")]);
  bring(store, "Invented savings", "savings", [line("2026-06-06", 45_000, "DEPOSIT")]);
  assert.deepEqual([paired(store), unsureMoves(store).length], [6, 0]);
  // and only in those two accounts
  bring(store, "Another chequing", "chequing", [line("2026-07-05", -700, "MISC PAYMENT WILLOW DIRECT 107")]);
  bring(store, "Invented savings", "savings", [line("2026-07-06", 700, "DEPOSIT")]);
  assert.deepEqual([paired(store), unsureMoves(store).length], [6, 1]);
});

test("said not to be one: twice is enough not to be asked again, and a pair the person took apart is asked about the next time", async () => {
  const store = await open();
  bring(store, "Invented chequing", "chequing", [1, 2, 3, 4].map((m) => line(`2026-0${m}-05`, -9_000 - m, "PAYMENT TINWHISTLE")));
  bring(store, "Invented savings", "savings", [1, 2, 3, 4].map((m) => line(`2026-0${m}-06`, 9_000 + m, "DEPOSIT")));
  for (const left of [3, 0]) {
    const [first] = unsureMoves(store);
    assert.deepEqual(answerMove(store, first!.out, first!.in, false), { ok: true });
    assert.equal(unsureMoves(store).length, left);
  }
  // both read like a transfer, and are paired without asking; one such taken apart, and the next is a question
  bring(store, "Invented chequing", "chequing", [line("2026-05-05", -2_500, "E-TRANSFER SENT MIRA FERNSBY")]);
  bring(store, "Invented savings", "savings", [line("2026-05-06", 2_500, "E-TRANSFER AUTODEPOSIT")]);
  const one = txns(store).find((t) => t.amount === -2_500)!;
  assert.ok(one.pair !== undefined && setUnpaired(store, one.id, one.pair, true).ok);
  bring(store, "Invented chequing", "chequing", [line("2026-06-05", -2_600, "E-TRANSFER SENT MIRA FERNSBY")]);
  bring(store, "Invented savings", "savings", [line("2026-06-06", 2_600, "E-TRANSFER AUTODEPOSIT")]);
  assert.deepEqual([paired(store), unsureMoves(store).length], [0, 1]);
});

/** Numbers that are the same each time from the same seed (mulberry32). */
function seeded(seed: number) {
  const next = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a: number, b: number): number => a + Math.floor(next() * (b - a + 1));
  return { next, int, pick: <T>(list: readonly T[]): T => list[int(0, list.length - 1)]! };
}

const TO_CARD = ["BILL PAYMENT VISA", "BILL PAYMENT MASTERCARD", "INTERNET BILL PAY 000000123456 CREDIT CARD", "TFR-TO C/C", "MB-CREDIT CARD/LOC PAY.", "PRE-AUTHORIZED PAYMENT CREDIT CARD", "WWW PAYMENT - 4242 VISA", "ONLINE TRANSFER TO CREDIT CARD-4821", "PAIEMENT CARTE DE CREDIT", "CREDIT CARD PYMT"];
const IN_CARD = ["PAYMENT - THANK YOU", "PAYMENT THANK YOU/PAIEMENT MERCI", "TRSF FROM/DE ACCT/CPT 1234-XXXX-567", "AUTOMATIC PYMT RECEIVED", "PAIEMENT EN LIGNE - MERCI", "AUTOPAY PAYMENT"];
const APART: readonly (readonly [string, string])[] = [
  ["ONLINE TRANSFER TO DEPOSIT ACCOUNT-7321", "ONLINE TRANSFER FROM CHEQUING-1123"], ["TFR-TO 1234567", "TFR-FR 7654321"], ["TF 0004#1234-567", "TF 0004#7654-321"], ["MB-TRANSFER TO", "MB-TRANSFER FROM"], ["Transfer Out", "Transfer In"],
  ["INTERNET TRANSFER 000000123456", "INTERNET TRANSFER 000000123456"], ["CUSTOMER TRANSFER DR.", "CUSTOMER TRANSFER CR."], ["TRANSFER TO SAVINGS", "TRANSFER FROM CHEQUING"], ["VIREMENT VERS EPARGNE", "VIREMENT DE COMPTE CHEQUES"],
];
const SPENT = ["PEARBELL GROCER", "DUSKFOG COFFEE", "QUILLMOSS SUSHI", "ALDER COURT RENT", "BILL PAYMENT PINWHEEL MOBILE", "BILL PAYMENT GLOWFERN HYDRO", "PRE-AUTHORIZED DEBIT WILLOW MUTUAL INSURANCE", "VISA DEBIT PURCHASE MOONWARE", "E-TRANSFER SENT MIRA FERNSBY", "INTERAC E-TRANSFER SENT OTTO QUILL", "PREAUTHORIZED PAYMENT NUTHATCH GYM", "PAYMENT TINWHISTLE INTERNET"];
const CAME = ["BRIGHT FOUNDRY PAYROLL", "E-TRANSFER RECEIVED JUNE ASHBY", "CANADA CHILD BENEFIT", "INTEREST PAID", "MOBILE CHEQUE DEPOSIT"];
const ROUND = [5_000, 20_000, 50_000];

test("eighty invented households: each move is left out, whether or not the other account is here, and nothing else is", async () => {
  let asked = 0;
  for (let k = 1; k <= 80; k++) {
    const { next, int, pick } = seeded(k), store = await open(), ids = { bank: idOf(1), save: idOf(2), a: idOf(3), b: idOf(4) };
    for (const [name, kind] of [["bank", "chequing"], ["save", "savings"], ["a", "credit"], ["b", "credit"]] as const) store.add("account", BOOK, { id: ids[name], kind, name, currency: "CAD", last4: String(int(1000, 9999)) });
    const here = new Set<string>(["bank", "a", ...(next() < 0.7 ? ["b"] : []), ...(next() < 0.7 ? ["save"] : [])]), moves = new Set<string>();
    let serial = 100;
    const put = (on: keyof typeof ids, posted: Day, description: string, amount: number, move = false): void => {
      if (!here.has(on)) return;
      const id = idOf(++serial);
      store.add("txn", groupOf(ids[on]), { id, account: ids[on], posted, description, amount } satisfies Txn);
      if (move) moves.add(id);
    };
    const ways = { a: [pick(TO_CARD), pick(IN_CARD)], b: [pick(TO_CARD), pick(IN_CARD)], save: pick(APART) } as const;
    for (let m = 5; m <= 10; m++) {
      const first = `2026-${String(m).padStart(2, "0")}-01`;
      for (const to of ["a", "b", "save"] as const) {
        const amount = to === "save" || next() < 0.3 ? pick(ROUND) : int(20_000, 250_000), day = int(1, 22);
        put("bank", addDays(first, day), ways[to][0], -amount, true);
        put(to, addDays(first, day + pick([0, 0, 1, 1, 2, 3, 4])), ways[to][1], amount, true);
      }
      for (let i = 0; i < 20; i++) {
        const words = pick(SPENT);
        put(/TRANSFER|BILL|DEBIT|RENT/.test(words) ? "bank" : pick(["a", "b", "bank"] as const), addDays(first, int(0, 27)), words, -(next() < 0.4 ? pick(ROUND) : int(300, 9_000)));
      }
      for (let i = 0; i < 4; i++) put("bank", addDays(first, int(0, 27)), pick(CAME), next() < 0.5 ? pick(ROUND) : int(500, 260_000));
      if (next() < 0.5) put(pick(["a", "b"] as const), addDays(first, int(0, 27)), "MOONWARE REFUND", pick(ROUND));
    }
    pairSavedMoves(store);
    asked += unsureMoves(store).length;
    const kinds = new Map(CATEGORIES.map((c) => [c.id, c.kind])), its = bookOf(store);
    for (const t of txns(store)) assert.equal(kinds.get(classify(t, its).category ?? "") === "transfer", moves.has(t.id), `household ${k}: ${t.description} ${t.amount} on ${t.posted}`);
  }
  assert.ok(asked <= 8, `asked about ${asked} pairs that are none`);
});
