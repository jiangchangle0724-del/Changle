/** QIF (src/core/qif.ts), which some banks and credit unions still offer. Everything here is invented (SEC-12). */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "../src/app/importing";
import { questionsOf } from "../src/app/answers";
import { unzip } from "../src/core/zip";
import { zipOf } from "./workbook";

const read = (text: string) => { const got = readFile(new TextEncoder().encode(text), { currency: "CAD", today: "2027-01-04" }); assert.ok(got.is === "read", JSON.stringify(got)); return got.statements[0]!; };
const said = (text: string) => { const { account, lines } = read(text); return [account.kind, lines.map((line) => [line.posted, line.amount, line.description])]; };

test("a bank account's and a card's: each way as it says, whatever the lines are called", () => {
  assert.deepEqual(said("!Type:Bank\nD12/22/2026\nT-45.10\nPPEARBELL GROCER\nMVANCOUVER BC\n^\nD12/15/2026\nU1,900.00\nT1,900.00\nPCLOUDPEBBLE LTD\nLIncome\n^\nD12/03/2026\nT-120.00\nN104\nMCheque\n^\n"),
    ["chequing", [["2026-12-03", -12_000, "Cheque"], ["2026-12-15", 190_000, "CLOUDPEBBLE LTD"], ["2026-12-22", -4_510, "PEARBELL GROCER VANCOUVER BC"]]]);
  // (with one purchase and one payment nothing but the file could tell)
  assert.deepEqual(said("!Option:AutoSwitch\r\n!Account\r\nNSample card\r\nTCCard\r\n^\r\n!Clear:AutoSwitch\r\n!Type:CCard\r\nD12/14/2026\r\nT60.00\r\nPMIRA FERNSBY\r\n^\r\nD12/ 9'26\r\nT-60.00\r\nPOAKLEDGE HALL\r\n^\r\n"),
    ["credit", [["2026-12-09", -6_000, "OAKLEDGE HALL"], ["2026-12-14", 6_000, "MIRA FERNSBY"]]]);
  // the other days it can be written with
  assert.deepEqual(read("!Type:Bank\nD2026-12-05\nT-1.00\nPDUSKFOG COFFEE\n^\nD2026/12/09\nT-2.00\nPDUSKFOG COFFEE\n^\n").lines.map((line) => line.posted), ["2026-12-05", "2026-12-09"]);
  assert.deepEqual(read("!Type:Bank\nD25/12/26\nT-1.00\nPDUSKFOG COFFEE\n^\nD05/12/26\nT-2.00\nPDUSKFOG COFFEE\n^\n").lines.map((line) => line.posted), ["2026-12-05", "2026-12-25"]);
});

test("what it leaves open is asked, and only that", () => {
  assert.deepEqual(questionsOf(read("!Type:Bank\nD05/12/2026\nT-1.00\nPDUSKFOG COFFEE\n^\nD06/12/2026\nT2.00\nPMIRA FERNSBY\n^\n")), ["date-order"]);
  assert.deepEqual(questionsOf(read("!Type:Bank\nD12/22/2026\nT1.00\nPMIRA FERNSBY\n^\n")), []);
});

test("the lists a QIF can have are no transactions, and one of several accounts is refused", () => {
  assert.equal(read("!Type:Cat\nNGroceries\nDFood\nE\n^\n!Type:Bank\nD12/22/2026\nT-9.00\nPPEARBELL GROCER\nSGroceries\n$-9.00\n^\n").lines.length, 1);
  const two = readFile(new TextEncoder().encode("!Type:Bank\nD12/22/2026\nT-9.00\nPA\n^\n!Type:CCard\nD12/23/2026\nT-8.00\nPB\n^\n"), { currency: "CAD", today: "2027-01-04" });
  assert.equal(two.is, "refused");
});

test("a file is what it holds, whatever a bank calls it: QuickBooks' and Simply Accounting's are OFX", () => {
  const ofx = "OFXHEADER:100\nDATA:OFXSGML\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>CAD<BANKACCTFROM><BANKID>1<ACCTID>0004431<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST><DTSTART>20261201<DTEND>20261231<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261205<TRNAMT>-45.10<FITID>A1<NAME>PEARBELL GROCER</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>";
  assert.equal(read(ofx).lines[0]!.amount, -4_510);
  // (and out of a zip they are taken by any of the names they go by)
  const names = ["a.qbo", "b.aso", "c.QIF", "d.tsv", "e.exe"], opened = unzip(zipOf(names.map((name) => ({ name, from: new TextEncoder().encode("x") }))));
  assert.ok(opened.is === "files");
  assert.deepEqual(opened.files.map((file) => file.name), names.slice(0, 4));
});
