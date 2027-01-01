import { describe, expect, it } from "vitest";
import { matchNotices, readNotices, type OpenOrder } from "../src/engine/reconcile";

// Payments made up, and the bank's notices of them written the ways they're copied out of a mailbox or off a bank's page, read back and
// matched (T218). Each that came in has to be found as it was, by its order; and none that went out, waits, was called off or was asked for
// may be taken for one. (No real notice is in here: names, shops, sums and references are all made up.)

/** The same numbers every time. */
function dice(seed: number): { pick: <T>(all: readonly T[]) => T; under: (n: number) => number } {
  let at = seed;
  const next = () => {
    at = (at + 0x6d2b79f5) | 0;
    let n = Math.imul(at ^ (at >>> 15), 1 | at);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
  return { pick: (all) => all[Math.floor(next() * all.length)], under: (n) => Math.floor(next() * n) };
}
interface Paid {
  code: string;
  who: string;
  cents: number;
  memo: string;
  ref: string;
}
const WHO = ["HANNAH MERCER", "DAVID CHEN", "Sarah Jenkins", "WEI ZHANG", "Jean-Luc Tremblay", "MARIA DEL CARMEN LOPEZ", "K. O'Brien", "XIAO MING LI", "J LIN"];
const MEMOS = ["C", "C thanks", "Order C", "#C", "订单C", "C Hannah", "水饺2袋 C", "for C, happy new year!"];
const sum = (cents: number): string => (cents / 100).toFixed(2).replace(/(\d)(?=\d{3}\.)/, "$1,");

const REFS = ["Reference Number: R", "Reference Number:\nR", "Reference Number\nR", "Reference Number:\tR"];
/** W who, S the sum, M the message, R the reference. */
const MAIL = [
  "INTERAC e-Transfer: You've received $S from W and it has been automatically deposited.\nHi Maple Kitchen,\n\nFunds Deposited!\n$S\n\nYour funds have been automatically deposited into your account at Vancity.\n\nTransfer Details\n\nMessage:\nM\n\nDate: December 30, 2026\n@\nSent From: W\nAmount: $S",
  "Hi Maple Kitchen,\n\nW has sent you $S (CAD) and the money has been automatically deposited into your bank account at Vancity.\n\nMessage: M\n\n@\n\nPlease do not reply to this email.",
  "notify@payments.interac.ca\tINTERAC e-Transfer: You've received $S from W and it has been automatically deposited. - Hi, Funds Deposited! $S Message: M\tDec 30",
  "Bonjour Maple Kitchen,\n\nW vous a envoyé F $ (CAD) et les fonds ont été déposés automatiquement dans votre compte bancaire.\n\nMessage :\nM\n\nNuméro de référence : R",
];
const PAGE: [head: string, row: string][] = [
  ['"Account Type","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"', 'Chequing,12/30/2026,,"e-Transfer - Autodeposit","W M",P,'],
  ["Date,Description,Withdrawals,Deposits,Balance", '2026-12-30,"E-TRANSFER RECEIVED - W M","","P","14820.10"'],
  ["Date\tDescription\tDebit\tCredit\tBalance", "Dec 30, 2026\tINTERAC e-Transfer From W M\t\t$S\t$8,410.55"],
];
const NOT_IN = [
  "INTERAC e-Transfer: W sent you money.\nHi Maple Kitchen,\nW sent you $S (CAD).\nMessage: M\nExpiry Date: January 30, 2027\nYour funds await!",
  "INTERAC e-Transfer: W has cancelled the transfer of $S (CAD).\nMessage: M",
  "INTERAC e-Transfer: W is requesting $S (CAD).\nMessage: M\nAccept this request",
  "INTERAC e-Transfer: Your transfer of $S (CAD) to W was deposited.\nMessage: M",
  "INTERAC e-Transfer: A transfer from W for $S has expired.\nMessage: M deposited",
];
const BY_HAND = ["W $P C", "C W P", "W：转了$P，C", "C\n$P"];
const written = (way: string, { code, who, cents, memo, ref }: Paid): string =>
  way.replace(/(?<![A-Za-z])[WSMRPFC](?![a-zA-Z'])/g, (letter) => ({ W: who, S: sum(cents), M: memo, R: ref, P: (cents / 100).toFixed(2), F: sum(cents).replace(",", " ").replace(".", ","), C: code })[letter]!);

describe("the bank's notices, in the layouts they're copied in", () => {
  it("each payment is found by its order, and nothing else is taken for one", () => {
    const { pick, under } = dice(218);
    const wrong: string[] = [];
    for (let n = 0; n < 1500; n++) {
      const paid = Array.from({ length: pick([1, 2, 3, 5]) }, (): Paid => {
        const code = Array.from({ length: 6 }, () => pick([..."ABCDEFGHJKMNPQRSTVWXYZ2345678923456789"])).join("");
        const ref = pick(["C1A", "CA"]) + Array.from({ length: 8 }, () => pick([..."abcdefghjkmnpqrstuvwxyz0123456789"])).join("") + under(10);
        return { code, who: pick(WHO), cents: pick([4500, 3250, 104590, 1800, 2675]) + 100 * under(9), memo: pick(MEMOS).replace("C", pick([code, code.toLowerCase()])), ref };
      });
      const how = pick(["mail", "mail", "page", "not in", "by hand"] as const);
      const [head, row] = pick(PAGE);
      const way = pick(BY_HAND);
      const text = how === "page" ? [head, ...paid.map((one) => written(row, one))].join("\n") : paid.map((one) => written(how === "mail" ? pick(MAIL).replace("@", pick(REFS)) : how === "not in" ? pick(NOT_IN) : way, one)).join(how === "by hand" ? "\n" : pick(["\n", "\n\n", "\n\n---------- Forwarded message ---------\n"]));
      const orders = paid.map(({ code, who, cents }): OpenOrder => ({ code, name: who, due: cents, state: "unpaid" }));
      const found = matchNotices(readNotices(text, new Set(orders.map(({ code }) => code))), orders);
      for (const { code } of paid) {
        const kinds = found.filter((one) => one.code === code).map(({ kind, why }) => [kind, why].filter(Boolean).join(" ")).join();
        if (how === "not in" ? /sure/.test(kinds) : kinds !== (how === "by hand" ? "look unconfirmed" : "sure")) wrong.push(`${text}\n→ ${code}: ${kinds || "nothing"}`);
      }
    }
    expect(wrong.slice(0, 2)).toEqual([]);
  });
});
