/**
 * A CSV hardly ever says whether it is a bank account's or a card's, and the two give money out opposite signs. What is
 * paid tells them apart (src/core/kinds.ts, `whoPays`). Everything here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "../src/app/importing";
import { whoPays } from "../src/core/kinds";
import { dice } from "./seeded";

const read = (lines: readonly (readonly [string, string])[], names = "Date,Description,Amount"): { kind?: string; amounts: number[] } => {
  const reading = readFile(new TextEncoder().encode(`${names}\n${lines.map(([words, amounts], i) => `2026-10-${String(i + 1).padStart(2, "0")},${words},${amounts}`).join("\n")}\n`), { currency: "CAD", today: "2026-12-31" });
  assert.ok(reading.is === "read");
  const { account, lines: got } = reading.statements[0]!;
  return { kind: account.kind, amounts: got.map((line) => line.amount) };
};

test("an account pays a card the way it buys, and a card is paid the other way", () => {
  const line = (words: string, amount: number) => ({ words, amount });
  assert.equal(whoPays([line("pearbell grocer", -45), line("duskfog coffee", -5), line("visa payment", -400)]), "account");
  assert.equal(whoPays([line("pearbell grocer", 45), line("duskfog coffee", 5), line("online banking payment", -400)]), "card");
  assert.equal(whoPays([line("pearbell grocer", -45), line("duskfog coffee", -5), line("payment thank you", 400)]), "card", "whichever has the minus");
  // (a yearly fee is no payment, a refund is nothing bought, and with neither there is nothing to say)
  assert.equal(whoPays([line("pearbell grocer", 45), line("duskfog coffee", 5), line("annual fee", 120), line("moonware refund", -30)]), null);
  assert.equal(whoPays([line("transfer from chequing", 45), line("interest paid", 5)]), null);
  assert.equal(whoPays([line("cloudpebble ltd", 900), line("mastercard payment", -400)]), "account", "a card is named where it is paid from");
});

test("a chequing account with hardly a bank's word in its lines is not turned round", () => {
  // shops, people and firms by their names, and a card paid: a "payment" was taken for a card's own
  assert.deepEqual(read([["PEARBELL GROCER", "-45.00"], ["CLOUDPEBBLE LTD", "900.00"], ["MASTERCARD PAYMENT", "-375.65"], ["DUSKFOG COFFEE", "-5.75"], ["MIRA FERNSBY", "20.00"]]), { kind: "chequing", amounts: [-4_500, 90_000, -37_565, -575, 2_000] });
  assert.deepEqual(read([["PEARBELL GROCER", "-45.00,955.00"], ["VISA PAYMENT", "-400.00,555.00"], ["MIRA FERNSBY", "900.00,1455.00"], ["MIRA FERNSBY", "80.00,1535.00"]], "Date,Description,Amount,Balance").amounts, [-4_500, -40_000, 90_000, 8_000]);
  // a card paid from online banking is a card's all the same
  assert.deepEqual(read([["PEARBELL GROCER", "45.00"], ["ANNUAL FEE", "120.00"], ["DUSKFOG COFFEE", "5.75"], ["ONLINE BANKING PAYMENT", "-170.75"]]), { kind: "credit", amounts: [-4_500, -12_000, -575, 17_075] });
  assert.deepEqual(read([["PEARBELL GROCER", "-45.00"], ["DUSKFOG COFFEE", "-5.75"], ["PAYMENT", "50.75"]]), { kind: "credit", amounts: [-4_500, -575, 5_075] });
  // a savings account that was only put into
  assert.equal(read([["Deposit", "219.93,9405.03"], ["Transfer from chequing", "326.93,9731.96"], ["Deposit", "254.13,9986.09"], ["Deposit", "381.61,10367.70"]], "Date,Description,Amount,Balance").kind, "chequing");
});

test("six hundred invented exports, accounts' and cards', either sign: next to none is turned round", () => {
  const SHOPS = ["PEARBELL GROCER", "DUSKFOG COFFEE", "MOSSBANK FUEL", "STREAMBOX", "QUILLMOSS SUSHI"];
  let turned = 0;
  for (let k = 1; k <= 600; k++) {
    const { next, int, pick } = dice(k * 6_991), card = k % 2 === 0, minusIsOut = !card || next() < 0.4, bank = next() < 0.5, want: number[] = [];
    const lines = Array.from({ length: int(8, 30) }, () => {
      const into = next() < (card ? 0.1 : 0.18), amount = int(500, 40_000) * (into ? 1 : -1), printed = minusIsOut ? amount : -amount;
      want.push(amount);
      const words = card ? (into ? pick(["PAYMENT - THANK YOU", "PAYMENT", "ONLINE BANKING PAYMENT", "MOONWARE REFUND"]) : pick([...SHOPS, ...SHOPS, "ANNUAL FEE"]))
        : into ? pick(bank ? ["Payroll deposit", "e-Transfer received"] : ["CLOUDPEBBLE LTD", "MIRA FERNSBY"]) : pick(bank ? [...SHOPS, "Visa Debit purchase", "Credit card payment", "Monthly fee"] : [...SHOPS, "VISA PAYMENT", "MASTERCARD PAYMENT"]);
      return [words, `${printed < 0 ? "-" : ""}${(Math.abs(printed) / 100).toFixed(2)}`] as const;
    });
    if (read(lines).amounts.some((amount, i) => amount !== want[i])) turned++;
  }
  assert.ok(turned <= 2, `${turned} of 600`);
});
