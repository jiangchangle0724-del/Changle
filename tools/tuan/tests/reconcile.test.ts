import { describe, expect, it } from "vitest";
import {
  amountOn, matchNotices, nameAlike, readNotices, NOTICES_MAX, PASTE_MAX,
  type Notice, type OpenOrder,
} from "../src/engine/reconcile";

const known = new Set(["K7M2QX", "P3N8WD", "9X3E5R", "4M7T2B"]);

const f1 = `INTERAC e-Transfer: You've received $45.00 from HANNAH MERCER and it has been automatically deposited.
Hi Maple Kitchen,

Funds Deposited!
$45.00

Your funds have been automatically deposited into your account at RBC Royal Bank.

Transfer Details

Message:
K7M2QX thanks

Date: December 10, 2026
Reference Number: C1AxPq7mNd2k
Sent From: HANNAH MERCER
Amount: $45.00

INTERAC e-Transfer: You've received $45.00 from DAVID CHEN and it has been automatically deposited.
Hi Maple Kitchen,

Funds Deposited!
$45.00

Your funds have been automatically deposited into your account at RBC Royal Bank.

Transfer Details

Message:
p3n8wd

Date: December 10, 2026
Reference Number: C1AyTr5kLm9w
Sent From: DAVID CHEN
Amount: $45.00
`;

const f2 = `Hi Maple Kitchen,

KEVIN PATEL has sent you $1,045.90 (CAD) and the money has been automatically deposited into your bank account at Vancity.

Message: 9X3E5R

Reference Number: CA7hTm2Q

Please do not reply to this email.
`;

const f3 = `Bonjour Atelier Nordique,

AMANDA ROY vous a envoyé 1 320,50 $ (CAD) et les fonds ont été déposés automatiquement dans votre compte bancaire auprès de Desjardins.

Message :
Commande 4M7T2B - merci!

Numéro de référence : C1D7736251
`;

const f4 = `INTERAC e-Transfer: You've received $148.50 (CAD) from Sarah Jenkins and it has been automatically deposited.
INTERAC e-Transfer: MARCUS VANCE sent you money.
Virement INTERAC : Vous avez reçu 62,00 $ (CAD) de Jean-Luc Tremblay et les fonds ont été déposés automatiquement.
`;

const f5 = `Date,Description,Withdrawals,Deposits,Balance
2026-12-10,"E-TRANSFER RECEIVED - HANNAH MERCER","","45.00","14820.10"
Dec 10, 2026	INTERAC e-Transfer From DAVID CHEN	$45.00	$8,410.55
2026-12-10;VIREMENT INTERAC RECU DE AMANDA ROY;;1320,50;9540,25
Dec 11, 2026	Monthly account fee	-$6.00	$8,404.55
`;

const f6 = `张三 $45 K7M2QX
李四 45.00 p3n8wd
$1,045.90
Message: order9X3E5R!
`;

const orders: OpenOrder[] = [
  { code: "K7M2QX", name: "Hannah M", due: 4500, state: "unpaid" },
  { code: "P3N8WD", name: "陈大卫", due: 4500, state: "unpaid" },
  { code: "9X3E5R", name: "Kevin Patel", due: 104590, state: "unpaid" },
  { code: "4M7T2B", name: "Amanda", due: 132050, state: "unpaid" },
  { code: "H4W8N3", name: "Sarah Jenkins", due: 14850, state: "unpaid" },
  { code: "B6R2TY", name: "Lee", due: 2000, state: "unpaid" },
  { code: "C8V4JK", name: "Lee", due: 2000, state: "unpaid" },
  { code: "D5F9GH", name: "Wen", due: 6000, state: "paid" },
  { code: "E3S7MN", name: "Ray", due: 3000, state: "cancelled" },
  { code: "F2A6PQ", name: "Mia", due: 2500, state: "unpaid" },
  { code: "G9C3RS", name: "Mia", due: 1500, state: "unpaid" },
];

const payments: Notice[] = [
  { deposited: true, amount: 4500, name: "HANNAH MERCER", codes: ["K7M2QX"], memo: "", ref: "" },
  { amount: 4000, name: "DAVID CHEN", codes: ["P3N8WD"], memo: "", ref: "" },
  { amount: null, name: "", codes: ["9X3E5R"], memo: "", ref: "" },
  { amount: 14850, name: "Sarah Jenkins", codes: [], memo: "", ref: "" },
  { amount: 2000, name: "TOM LEE", codes: [], memo: "", ref: "" },
  { amount: 6000, name: "WEN", codes: ["D5F9GH"], memo: "", ref: "" },
  { amount: 3000, name: "", codes: ["E3S7MN"], memo: "", ref: "" },
  { deposited: true, amount: 4500, name: "HANNAH MERCER", codes: ["K7M2QX"], memo: "", ref: "" },
  { deposited: true, amount: 4000, name: "MIA", codes: ["F2A6PQ", "G9C3RS"], memo: "", ref: "" },
  { amount: 132050, name: "", codes: [], memo: "", ref: "" },
  { amount: 9999, name: "X", codes: [], memo: "", ref: "" },
  { amount: null, name: "MARCUS VANCE", codes: [], memo: "", ref: "" },
];

it("F1 keeps separate emails for the same amount", () => {
  expect(readNotices(f1, known)).toEqual([
    { amount: 4500, name: "HANNAH MERCER", memo: "K7M2QX thanks", ref: "C1AxPq7mNd2k", codes: ["K7M2QX"] },
    { amount: 4500, name: "DAVID CHEN", memo: "p3n8wd", ref: "C1AyTr5kLm9w", codes: ["P3N8WD"] },
  ]);
});

it("F2 reads the earlier layout once per reference", () => {
  const expected = [{ amount: 104590, name: "KEVIN PATEL", memo: "9X3E5R", ref: "CA7hTm2Q", codes: ["9X3E5R"] }];
  expect(readNotices(f2, known)).toEqual(expected);
  expect(readNotices(f2 + "\n" + f2, known)).toEqual(expected);
});

it("F3 reads French notices", () => {
  expect(readNotices(f3, known)).toEqual([
    { amount: 132050, name: "AMANDA ROY", memo: "Commande 4M7T2B - merci!", ref: "C1D7736251", codes: ["4M7T2B"] },
  ]);
});

const empty = { memo: "", ref: "", codes: [] };

// (T218: pastes written from payments they know; each of these lost one, or put it at another amount)
it("keeps every one of several emails whose reference stands on a line of its own", () => {
  const one = (name: string, sum: string, memo: string, ref: string, between: string) => `INTERAC e-Transfer: You've received $${sum} from ${name} and it has been automatically deposited.\nHi Maple Kitchen,\n\nFunds Deposited!\n$${sum}\n\nMessage:\n${memo}\n\nReference Number${between}${ref}\nSent From: ${name}\nAmount: $${sum}`;
  for (const between of [": ", ":\n", "\n", ":\t"]) {
    const text = [one("HANNAH MERCER", "45.00", "K7M2QX", "C1AxPq7mNd2k", between), one("DAVID CHEN", "32.50", "P3N8WD", "CAd1r796cF8", between), one("WEI ZHANG", "18.00", "4M7T2B", "CAd721976", between)].join("\n\n");
    expect(readNotices(text, known).map(({ amount, codes, ref, deposited }) => [amount, codes.join(), ref, deposited]), between).toEqual([
      [4500, "K7M2QX", "C1AxPq7mNd2k", true], [3250, "P3N8WD", "CAd1r796cF8", true], [1800, "4M7T2B", "CAd721976", true],
    ]);
  }
});
it("money that went to somebody else is no payment, though it was deposited there", () => {
  for (const line of ["INTERAC e-Transfer: Your transfer of $45.00 (CAD) to WEI ZHANG was deposited.", "INTERAC e-Transfer: Your money transfer to WEI ZHANG was deposited. $45.00", "12/30/2026,SEND E-TFR ***gHi deposited,45.00,,1147.06"])
    expect(readNotices(`${line}\nMessage: K7M2QX`, known).map((one) => one.deposited), line).toEqual([undefined]);
  expect(readNotices("e-Transfer: $45.00 from WEI ZHANG was deposited to your account\nMessage: K7M2QX", known)[0].deposited).toBe(true);
});
it("lines written by hand, and WeChat's: what was paid beside each order's code, over it or not said", () => {
  const read = (text: string) => readNotices(text, known).map(({ amount, codes }) => [amount, codes.join()]);
  expect(read("Hannah：转了$20，K7M2QX\n陈大卫：已转 32.5 P3N8WD\nKevin $21 9X3E5R\n4M7T2B 18刀")).toEqual([[2000, "K7M2QX"], [3250, "P3N8WD"], [2100, "9X3E5R"], [1800, "4M7T2B"]]);
  expect(read("K7M2QX\n$45.00\nP3N8WD\n$32.50")).toEqual([[4500, "K7M2QX"], [3250, "P3N8WD"]]);
  expect(read("微信支付\n收款到账¥240.00\n付款方备注：K7M2QX\n付款方备注：P3N8WD 水饺2袋")).toEqual([[null, "K7M2QX"], [null, "P3N8WD"]]);
});
it("the sender's name ends where the sentence goes on", () => {
  expect(readNotices("You received an e-Transfer of $45.00 from HANNAH MERCER. Message: K7M2QX", known)[0].name).toBe("HANNAH MERCER");
  expect(readNotices("INTERAC e-Transfer: A transfer from Amanda Roy for $96.50 has expired.", known)[0].name).toBe("Amanda Roy");
});

it("F4 splits consecutive subjects", () => {
  expect(readNotices(f4, known)).toEqual([
    { ...empty, amount: 14850, name: "Sarah Jenkins" },
    { ...empty, amount: null, name: "MARCUS VANCE" },
    { ...empty, amount: 6200, name: "Jean-Luc Tremblay" },
  ]);
});

it("F5 ignores the balance after a fee", () => {
  expect(readNotices(f5, known)).toEqual([
    { ...empty, amount: 4500, name: "HANNAH MERCER" },
    { ...empty, amount: 4500, name: "DAVID CHEN" },
    { ...empty, amount: 132050, name: "AMANDA ROY" },
  ]);
});

it("F6 reads handwritten rows and a continuation", () => {
  expect(readNotices(f6, known)).toEqual([
    { amount: 4500, name: "", memo: "", ref: "", codes: ["K7M2QX"] },
    { amount: 4500, name: "", memo: "", ref: "", codes: ["P3N8WD"] },
    { amount: 104590, name: "", memo: "order9X3E5R!", ref: "", codes: ["9X3E5R"] },
  ]);
});

it("F7 returns matches in notice and code order", () => {
  expect(matchNotices(payments, orders)).toEqual([
    { notice: 0, kind: "sure", code: "K7M2QX", together: 1 },
    { notice: 1, kind: "look", code: "P3N8WD", why: "amount", together: 1 },
    { notice: 2, kind: "look", code: "9X3E5R", why: "noamount", together: 1 },
    { notice: 3, kind: "look", code: "H4W8N3", why: "name" },
    { notice: 4, kind: "none", code: null, same: 2 },
    { notice: 5, kind: "already", code: "D5F9GH" },
    { notice: 6, kind: "cancelled", code: "E3S7MN" },
    { notice: 7, kind: "twice", code: "K7M2QX" },
    { notice: 8, kind: "sure", code: "F2A6PQ", together: 2 },
    { notice: 8, kind: "sure", code: "G9C3RS", together: 2 },
    { notice: 9, kind: "look", code: "4M7T2B", why: "only" },
    { notice: 10, kind: "none", code: null, same: 0 },
    { notice: 11, kind: "none", code: null, same: 0 },
  ]);
});

it.each([
  ["$45", 4500], ["$45.5", 4550], ["$45.00", 4500], ["$1,250.00", 125000],
  ["$ 45.00", 4500], ["CA$12.34", 1234], ["C$0.01", 1], ["CAD $45", 4500],
  ["45,00 $", 4500], ["1 250,00 $", 125000], ["45.00 $", 4500], ["45 $", 4500],
  ["CAD 80.00", 8000], ["80.00 CAD", 8000], ["64.25", 6425], ["14,820.10", 1482010],
  ["1320,50", 132050], ["1 320,50", 132050], ["2026-12-10", null], ["12:30", null],
  ["1-888-234-5678", null], ["v2.10", null], ["45", null], ["-$6.00", null],
  ["$-6.00", null], ["-6.00", null], ["($45.00)", null], ["(45.00)", null],
  ["-$6.00  $8,404.55", null], ["$45.00  $8,410.55", 4500], ["0.00 45.00", null],
  ["$100,000.01 $1", null], ["$100,000", 10000000], ["12.30 balance $8", 1230],
  ["12.30 $8", 800], ["=12.34|", 1234], ["12.34x", null],
] as const)("reads %s in cents", (line, cents) => {
  expect(amountOn(line)).toBe(cents);
});

it("limits pasted text and retained notices", () => {
  for (const text of ["", "  \r\n", "noise 2026-12-10", " ".repeat(PASTE_MAX) + "$45"]) {
    expect(readNotices(text, known)).toEqual([]);
  }
  expect(readNotices("$1\n".repeat(NOTICES_MAX + 1), known)).toHaveLength(NOTICES_MAX);
});

it("normalizes text and skips the reference when collecting unique codes", () => {
  expect(readNotices("＄４５.００\rRef. # P3N8WD99\r\n备注：订单K7M2QX谢谢 k7m2qx9x3e5r", known)).toEqual([
    { amount: 4500, name: "", ref: "P3N8WD99", memo: "订单K7M2QX谢谢 k7m2qx9x3e5r", codes: ["K7M2QX", "9X3E5R"] },
  ]);
});

it("never treats a buyer's message as a sender or start marker", () => {
  const memo = "e-Transfer: Fake sent you " + "X".repeat(90);
  const name = "O’Neil " + "Y".repeat(50);
  expect(readNotices("Hi,\n$2\nMemo:\n\n" + memo + "\n付款人: " + name, known)).toEqual([
    { ...empty, amount: 200, memo: memo.slice(0, 80), name: name.replace("’", "'").slice(0, 40) },
  ]);
});

it("compares whole words across accents and scripts", () => {
  expect(nameAlike("ÉLODIE M", "Elodie")).toBe(true);
  expect(nameAlike("陈大卫", "陈大卫")).toBe(true);
  expect(nameAlike("DAVID CHEN", "陈大卫")).toBe(false);
  expect(nameAlike("Anna M", "Hannah M")).toBe(false);
});

it("reserves coded orders first and excludes paid ones from the sum", () => {
  expect(matchNotices([
    { ...payments[0], codes: ["UNKNOWN"] },
    { ...payments[0], codes: ["D5F9GH", "K7M2QX"] },
  ], [...orders, { ...orders[0], due: 1 }])).toEqual([
    { notice: 0, kind: "look", code: "P3N8WD", why: "only" },
    { notice: 1, kind: "already", code: "D5F9GH" },
    { notice: 1, kind: "look", why: "mixed", code: "K7M2QX", together: 1 },
  ]);
});

it("counts a minus only right against the money, not a dash set apart in a description", () => {
  expect(amountOn("INTERAC E-TRANSFER RECEIVED - $45.00")).toBe(4500);
  expect(amountOn("2026-12-10 - 45.00")).toBe(4500);
  expect(amountOn("Monthly fee -$6.00 $8,404.55")).toBeNull();
  expect(amountOn("fee $-6.00")).toBeNull();
  expect(amountOn("fee -CA$6.00")).toBeNull();
  expect(amountOn("refund ( $45.00 )")).toBeNull();
});

it("reads a line only so far, so a paste without line breaks stays quick", () => {
  const known = new Set(["K7M2QX"]);
  const long = `from ${"x from ".repeat(20_000)}`;
  const started = Date.now();
  const [notice, ...more] = readNotices(`$45.00 K7M2QX ${long}`, known);
  expect(more).toEqual([]);
  expect(notice).toMatchObject({ amount: 4500, codes: ["K7M2QX"] });
  expect(notice.name.length).toBeLessThanOrEqual(40);
  expect(Date.now() - started).toBeLessThan(1_000);
});

it.each([
  ["2026/12/10 $ 45.00 P3N8WD", 4500],
  ["604 555 2345 $ 45.00 P3N8WD", 4500],
  ["Ref: 23456 $ 45.00 P3N8WD", 4500],
  ["Received 45.00 CAD 2026-12-10 P3N8WD", 4500],
  ["2026-12-10 $ 45.00 P3N8WD", 4500],
  ["Received 45.00 Balance $80.00 P3N8WD", 4500],
  ["Received 45.00 Fee $1.50 P3N8WD", 4500],
  ["CAD 1 250,00 P3N8WD", 125000],
  ["$1 250,00", 125000],
  ["12:30 CAD", null],
  ["$604-555-2345", null],
  ["费用 = 1.50 Solde: 80,00 $", null],
  ["2026-12-10,E-TRANSFER WANG LI,,45.00,1234.56", 4500],
  ["12/10/2026,E-TFR RCV WANG LI,,45.00,1,234.56", 4500],
  ["2026.12.10 $45.00", 4500],
] as const)("reads only the deposit in %s", (line, cents) => {
  expect(amountOn(line)).toBe(cents);
});

const unpaid: OpenOrder = { code: "P3N8WD", name: "Wang", due: 4500, state: "unpaid" };
const second = { ...unpaid, code: "9X3E5R" };

it("separates Alice's subject from Bob's payment", () => {
  const rows = readNotices("INTERAC e-Transfer: Alice sent you $45.00\nBob sent you $80.00 P3N8WD", known);
  expect(rows).toMatchObject([{ name: "Alice", amount: 4500 }, { name: "Bob", amount: 8000 }]);
  expect(matchNotices(rows, [unpaid])).toMatchObject([{ kind: "none" }, { kind: "look", why: "amount" }]);
});

const gmail = `INTERAC e-Transfer: WANG LI sent you money.
Inbox
Interac e-Transfer <notify@payments.interac.ca>
3:05 PM (2 hours ago)
to me
Hi STEVE,
WANG LI sent you $45.00 (CAD). Funds deposited automatically.
Message: P3N8WD
Reference Number: CA1MPq9Rt8Wz`;

it("keeps Gmail headers with the greeting and separates consecutive emails", () => {
  expect(matchNotices(readNotices(gmail, known), [unpaid])).toMatchObject([{ kind: "sure" }]);
  const next = gmail.replaceAll("WANG LI", "Bob").replace("$45", "$80")
    .replace("P3N8WD", "9X3E5R").replace("CA1MPq9Rt8Wz", "ABC-123");
  expect(readNotices(gmail + "\n" + next, known)).toMatchObject([
    { name: "WANG LI", amount: 4500, codes: ["P3N8WD"], ref: "CA1MPq9Rt8Wz" },
    { name: "Bob", amount: 8000, codes: ["9X3E5R"], ref: "ABC-123" },
  ]);
});

it("uses the bank amount even when the memo matches the order", () => {
  const rows = readNotices(`INTERAC e-Transfer: WANG LI sent you money.
Date: today
Hi STEVE,
WANG LI sent you $80.00 (CAD).
Message: P3N8WD $45.00`, known);
  expect(rows).toMatchObject([{ amount: 8000, memo: "P3N8WD $45.00" }]);
  expect(matchNotices(rows, [unpaid])).toMatchObject([{ kind: "look", why: "amount" }]);
  expect(readNotices("$80\nMemo:\nP3N8WD $45", known)).toMatchObject([{ amount: 8000, codes: ["P3N8WD"] }]);
});

it("drops outgoing rows and their continuations", () => {
  const rows = readNotices("$45.00 received from Alice\n-$45.00 P3N8WD\n9X3E5R", known);
  expect(rows).toMatchObject([{ amount: 4500, codes: [] }]);
  expect(matchNotices(rows, [unpaid])).toMatchObject([{ kind: "look", why: "only" }]);
});

it("excludes dashed references from codes", () => {
  expect(readNotices("$45.00 Ref: ABC-P3N8WD", known)).toMatchObject([{ ref: "ABC-P3N8WD", codes: [] }]);
});

it("keeps conflicting amounts unresolved even if the first repeats", () => {
  expect(readNotices("Hi Steve,\n$45\n$80\n$45 P3N8WD", known)).toMatchObject([{ amount: null }]);
});

const mixed = "$45.00 P3N8WD 9X3E5R";
const review = { code: second.code, kind: "look", together: 1, why: "mixed" };
it.each(["paid", "cancelled"] as const)("requires review alongside a %s order", state => {
  expect(matchNotices(readNotices(mixed, known), [{ ...unpaid, state }, second])).toMatchObject([
    { kind: state === "paid" ? "already" : "cancelled" }, review,
  ]);
});

it("requires review alongside a claimed order and still claims the other order", () => {
  const rows = readNotices("E-TRANSFER RECEIVED $45.00 P3N8WD\nE-TRANSFER RECEIVED " + mixed + "\n$45 9X3E5R", known);
  expect(matchNotices(rows, [unpaid, second])).toMatchObject([
    { kind: "sure" }, { kind: "twice" }, review, { kind: "twice" },
  ]);
});

it("still matches the whole T2 French email", () => {
  expect(matchNotices(readNotices(f3, known), orders)).toEqual([
    { notice: 0, kind: "sure", code: "4M7T2B", together: 1 },
  ]);
});

it.each(["Bob sent you $45", "Alice sent you $80"])("splits on a single conflict in %s", sentence => {
  expect(readNotices("INTERAC e-Transfer: Alice sent you $45\n" + sentence, known)).toHaveLength(2);
});

it("starts another email after the payment sentence and its body", () => {
  expect(readNotices("Alice sent you $45\nMessage: P3N8WD\nHi Steve,\n$45", known)).toHaveLength(2);
});

describe("T31 – only settled incoming payments", () => {
  const unpaid: OpenOrder = { code: "P3N8WD", name: "Fixture A", due: 4500, state: "unpaid" };
  const second = { ...unpaid, code: "9X3E5R" };
  const known = new Set([unpaid.code, second.code]);
  const matches = (line: string) => matchNotices(readNotices(line, known), [unpaid]);
  it.each([
    "TD E-TRANSFER SENT", "RBC INTERAC E-TRANSFER PENDING", "Your funds await!",
    "CIBC Transfer cancelled", "BMO transfer declined", "Deposit reversed", "Deposit refunded",
    "Virement Interac envoyé", "Fonds en attente", "Virement annulé", "Virement refusé",
    "Dépôt contrepassé", "Dépôt remboursé", "转账已转出", "等待收款", "转账已取消",
    "转账被拒绝", "入账已冲正", "到账后已退款", "Interac", "Virement", "交易",
    "Register for Autodeposit", "To deposit your money, click here",
  ])("leaves %s for review", wording => {
    expect(matches(wording + " $45.00 P3N8WD")).toMatchObject([{ kind: "look" }]);
  });

  it.each([
    "INTERAC e-Transfer: Funds deposited!", "TD E-TRANSFER RECEIVED",
    "e-Transfer - Autodeposit", "INTERAC E-TRANSFER DEPOSIT", "INTERAC E-TRF DEP",
    "Virement Interac déposé", "Les fonds ont été déposés automatiquement",
    "电子转账已到账", "转账已存入您的账户",
  ])("recognises %s", wording => {
    expect(matches(wording + " $45.00 P3N8WD")).toMatchObject([{ kind: "sure" }]);
    expect(matches(wording + " $45.00")).toMatchObject([{ kind: "look" }]);
  });

  it.each(["Debit,Credit", "Débit,Crédit", "支出,收入"])("checks the column in %s", columns => {
    expect(matches("Date,Description," + columns + "\n2026-01-01,Deposit P3N8WD,45.00,")).toMatchObject([{ kind: "look" }]);
    expect(matches("Date,Description," + columns + "\n2026-01-01,Interac P3N8WD,,45.00")).toMatchObject([{ kind: "sure" }]);
  });

  it.each(["Funds deposited!", "Fonds déposés", "转账已到账"])("keeps duplicate and combined payments for %s", wording => {
    const both = readNotices(wording + " $90.00 P3N8WD 9X3E5R", known);
    expect(matchNotices(both, [unpaid, second]).map(m => m.kind)).toEqual(["sure", "sure"]);
    expect(matches(wording + " $45 P3N8WD\n" + wording + " $45 P3N8WD").map(m => m.kind)).toEqual(["sure", "twice"]);
  });

  it.each([
    "Funds deposited! Transfer pending", "Fonds déposés puis remboursés", "已到账，后撤回",
    "The recipient has deposited your transfer", "Funds haven't been deposited", "转账已存入对方账户",
    "Virement Interac déposé chez le destinataire", "Your funds await!\nFunds deposited!", "Interac $45\nMessage: Funds deposited!", "Transaction Memo: credited",
  ])("does not trust contradictory text or a memo (%s)", wording => {
    expect(matches(wording + " $45 P3N8WD")).toMatchObject([{ kind: "look" }]);
  });

  it("reads the credit cell even when a quoted description and balance contain commas", () => {
    expect(matches('Description,Withdrawals,Deposits,Balance\n"Interac, P3N8WD",,"45.00","1,234.56"')).toMatchObject([{ kind: "sure" }]);
  });

  it("does not choose between orders with the same code", () => {
    const rows = readNotices("Funds deposited! $45 P3N8WD", known);
    expect(matchNotices(rows, [unpaid, unpaid])).toMatchObject([{ kind: "look" }]);
  });

  it("only selects the later deposit with the same transfer reference", () => {
    const pending = "INTERAC e-Transfer: Your funds await! $45 P3N8WD\nReference: FIXTURE123";
    const paid = "INTERAC e-Transfer: Funds deposited! $45 P3N8WD\nReference: FIXTURE123";
    expect(matches(pending + "\n" + paid).filter(m => m.kind === "sure").map(m => m.notice)).toEqual([1]);
  });

  it("separates outgoing and incoming rows within a paste", () => {
    const rows = readNotices("E-TRANSFER SENT $45 P3N8WD\nINTERAC e-Transfer: Funds deposited! $45 9X3E5R", known);
    expect(matchNotices(rows, [unpaid, second]).filter(m => m.kind === "sure").map(m => m.code)).toEqual(["9X3E5R"]);
  });

  it.each(["Message: Transfer cancelled", "Message:\nVirement remboursé", "备注：待收款"])("checks contradicting memo %s", memo => {
    expect(matches("INTERAC e-Transfer: Funds deposited! $45 P3N8WD\n" + memo)).toMatchObject([{ kind: "look" }]);
  });

  it("does not tick the remainder of a combined payment after a duplicate", () => {
    const rows = readNotices("Funds deposited! $45 P3N8WD\nFunds deposited! $90 P3N8WD 9X3E5R", known);
    expect(matchNotices(rows, [unpaid, second]).map(m => m.kind)).toEqual(["sure", "twice", "look"]);
  });
});

describe("T65 07 · equal transfers", () => {
  it("never suggests one of 22 equal totals, even if a name resembles just one buyer", () => {
    const orders: OpenOrder[] = Array.from({ length: 22 }, (_, i) => ({
      code: "BIRCH" + "23456789ABCDEFGHJKMNPQ"[i], state: "unpaid", due: 2400, name: i ? "Maple" : "Pine",
    }));
    const notice = { ...empty, amount: 2400, name: "Pine", deposited: true };
    expect(matchNotices([notice], orders)).toEqual([{ notice: 0, code: null, kind: "none", same: 22 }]);
    expect(matchNotices([{ ...notice, codes: [orders[0].code] }], orders)).toMatchObject([{ kind: "sure", code: orders[0].code }]);
  });
});

describe("one weighed again after it was paid for (T204)", () => {
  const notice = { ...empty, name: "Hannah", deposited: true, codes: ["K7M2QX"] };
  const order: OpenOrder = { code: "K7M2QX", name: "Hannah", state: "unpaid", due: 5203, had: 5000 };
  it("waits for the rest, not for the whole again", () => {
    expect(matchNotices([{ ...notice, amount: 203 }], [order])).toMatchObject([{ kind: "sure", code: "K7M2QX" }]);
    expect(matchNotices([{ ...notice, amount: 203, codes: [] }], [order])).toMatchObject([{ kind: "look", why: "name" }]);
    expect(matchNotices([{ ...notice, amount: 5203 }], [order])).toMatchObject([{ kind: "look", why: "amount" }]);
  });
  it("waits for nothing where it comes to no more than they paid", () => {
    for (const due of [5000, 819]) {
      expect(matchNotices([{ ...notice, amount: due }], [{ ...order, due }])).toMatchObject([{ kind: "already" }]);
      expect(matchNotices([{ ...notice, amount: due, codes: [] }], [{ ...order, due }])).toMatchObject([{ kind: "none", same: 0 }]);
    }
  });
});
