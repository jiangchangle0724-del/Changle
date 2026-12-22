// The first guess at a merchant (guessMerchant, card C25): what it drops, what it keeps, and that one shop's
// charges come out under one name. Every line is invented (SEC-12): no real person, account or card number.
import assert from "node:assert/strict";
import test from "node:test";
import { guessMerchant, writtenMerchant } from "../src/core/classify";
import { fold } from "../src/core/text";
import { findRecurring, type Charge } from "../src/core/recurring";

const check = (cases: readonly (readonly [string, string])[]) => {
  for (const [line, want] of cases) assert.equal(guessMerchant(line), want, line);
};

test("1. a processor's or platform's mark before the merchant goes, with or without spaces around its star", () => {
  check([
    ["SQ *BLUE KETTLE CAFE", "BLUE KETTLE CAFE"],
    ["SQ*BLUE KETTLE CAFE", "BLUE KETTLE CAFE"],
    ["TST* NOODLE CORNER", "NOODLE CORNER"],
    ["TST *NOODLE CORNER", "NOODLE CORNER"],
    ["SP * FERN AND MOSS", "FERN AND MOSS"],
    ["SP*FERN AND MOSS", "FERN AND MOSS"],
    ["PP*LITTLE PRESS", "LITTLE PRESS"],
    ["PAYPAL *PIXELWORKS", "PIXELWORKS"],
    ["PAYPAL*PIXELWORKS", "PIXELWORKS"],
    ["GOOGLE *CLOUDNOTE APP", "CLOUDNOTE APP"],
    ["GOOGLE*CLOUDNOTE APP", "CLOUDNOTE APP"],
    ["FS *HILLTOP GAMES", "HILLTOP GAMES"],
    ["IC* GROCER EXPRESS", "GROCER EXPRESS"],
    ["CKO*TICKETNEST", "TICKETNEST"],
    ["PY *HARBOUR PARKING", "HARBOUR PARKING"],
    ["ZTL*SEASIDE DELI", "SEASIDE DELI"],
    ["SUMUP *MARKET STALL", "MARKET STALL"],
    ["CLOVER *CORNER FLORIST", "CORNER FLORIST"],
    ["MOMENT*PHO GARDEN", "PHO GARDEN"],
    ["BAMBORA*CITY YOGA", "CITY YOGA"],
    ["POS PURCHASE SQ *BLUE KETTLE CAFE", "BLUE KETTLE CAFE"],
    // without its star, the word is the merchant itself
    ["GOOGLE STORAGE", "GOOGLE STORAGE"],
    ["CLOVER FARMS MARKET", "CLOVER FARMS MARKET"],
    // a mark with nothing after it is kept
    ["SQ *", "SQ"],
  ]);
});

test("2. the big platforms are named the same whatever follows", () => {
  check([
    ["AMZN MKTP CA*1A2B3C", "AMAZON"],
    ["AMZN Mktp CA*9Z8Y7X", "AMAZON"],
    ["AMAZON.CA*AB12CD", "AMAZON"],
    ["AMAZON.COM*QW34ER", "AMAZON"],
    ["APPLE.COM/BILL", "APPLE"],
    ["APPLE.COM/BILL 866-555-0100 ON", "APPLE"],
    ["UBER* EATS", "UBER EATS"],
    ["UBER *EATS", "UBER EATS"],
    ["UBER EATS", "UBER EATS"],
    ["UBER* EATS HELP.UBER.COM", "UBER EATS"],
    ["UBER* TRIP", "UBER"],
    ["UBER *TRIP", "UBER"],
    ["UBER *TRIP HELP.UBER.COM", "UBER"],
    ["DOORDASH*PIZZA PLANET", "DOORDASH"],
    ["DOORDASH*THE NOODLE SPOT", "DOORDASH"],
    ["SKIP THE DISHES", "SKIP THE DISHES"],
    ["SKIPTHEDISHES", "SKIP THE DISHES"],
    ["SKIPTHEDISHES WINNIPEG MB", "SKIP THE DISHES"],
    ["NETFLIX.COM", "NETFLIX"],
    ["NETFLIX.COM 866-555-0199 CA", "NETFLIX"],
    ["SPOTIFY P1A2B3C4D5", "SPOTIFY"],
    ["PAYPAL *SPOTIFY", "SPOTIFY"],
  ]);
});

test("3. store numbers, card digits, dates, times, codes and a web address's ends go, anywhere", () => {
  check([
    ["MAPLE MART #1234", "MAPLE MART"],
    ["MAPLE MART # 12", "MAPLE MART"],
    ["MAPLE MART STORE 123", "MAPLE MART"],
    ["MAPLE MART STR 45", "MAPLE MART"],
    ["MAPLE MART NO. 5", "MAPLE MART"],
    ["XXXX1234 SUNNY BAKERY", "SUNNY BAKERY"],
    ["SUNNY BAKERY ****1234", "SUNNY BAKERY"],
    ["SUNNY BAKERY X1234", "SUNNY BAKERY"],
    ["SUNNY BAKERY 11/28", "SUNNY BAKERY"],
    ["SUNNY BAKERY 28/11", "SUNNY BAKERY"],
    ["SUNNY BAKERY 2026-11-28", "SUNNY BAKERY"],
    ["SUNNY BAKERY NOV28", "SUNNY BAKERY"],
    ["SUNNY BAKERY 14:05", "SUNNY BAKERY"],
    ["SUNNY BAKERY 11/28 14:05", "SUNNY BAKERY"],
    ["SUNNY BAKERY 9:30 PM", "SUNNY BAKERY"],
    ["SUNNY BAKERY REF A1B2C3D4", "SUNNY BAKERY REF"],
    ["STREAMFLIX.COM", "STREAMFLIX"],
    ["BOOKBARN.CA", "BOOKBARN"],
    ["CLOUDBOX.NET", "CLOUDBOX"],
    ["WWW.EXAMPLESHOP.CA", "EXAMPLESHOP"],
    // all of them at once
    ["POS SUNNY BAKERY #42 XXXX1234 2026-11-28 14:05", "SUNNY BAKERY"],
    // a line that is only a number keeps it
    ["#1234", "1234"],
    // "24/7" is not a date
    ["24/7 FITNESS CLUB", "24 7 FITNESS"],
  ]);
});

test("4. a city at the end goes, with or without its province; two-word cities go whole; only at the end", () => {
  check([
    ["SAVE ON FOODS RICHMOND BC", "SAVE ON FOODS"],
    ["SAVE ON FOODS RICHMOND", "SAVE ON FOODS"],
    ["RICHMOND AUTO MALL", "RICHMOND AUTO MALL"],
    ["RICHMOND AUTO MALL RICHMOND BC", "RICHMOND AUTO MALL"],
    ["HARBOUR BOOKS NORTH VANCOUVER BC", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS WEST VANCOUVER", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS PORT COQUITLAM BC", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS NEW WESTMINSTER", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS MAPLE RIDGE BC", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS COQUITLAM", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS KELOWNA BC", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS TORONTO ON", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS MONTREAL QC", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS CALGARY AB", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS WINNIPEG", "HARBOUR BOOKS"],
    ["HARBOUR BOOKS SOMEWHERE BC", "HARBOUR BOOKS"],
    ["POS PURCHASE SAVE ON FOODS #987 VANCOUVER BC", "SAVE ON FOODS"],
    ["LONDON DRUGS STORE 12 PORT COQUITLAM BC", "LONDON DRUGS"],
    ["MAPLE LEAF DINER NO. 5 NORTH VANCOUVER BC", "MAPLE LEAF DINER"],
    ["大统华 超市 RICHMOND", "大统华 超市"],
    // a city that is the name
    ["BANK OF MONTREAL", "BANK OF MONTREAL"],
    ["CITY OF VANCOUVER", "CITY OF VANCOUVER"],
    ["VANCOUVER", "VANCOUVER"],
  ]);
});

test("5. what is part of a name stays, digits too", () => {
  check([
    ["7-ELEVEN #31415 BURNABY BC", "7 ELEVEN"],
    ["7 ELEVEN 12345 BURNABY BC", "7 ELEVEN"],
    ["99 RANCH MARKET RICHMOND BC", "99 RANCH MARKET"],
    ["A&W #4321 SURREY BC", "A W"],
    ["H&M 0123 DELTA BC", "H M"],
    ["DOLLARAMA # 123", "DOLLARAMA"],
    ["PETRO-CANADA 12345", "PETRO CANADA"],
    ["CHEVRON 00012345", "CHEVRON"],
    // a number that starts the line is the name
    ["1984 RECORDS #12 VICTORIA BC", "1984 RECORDS"],
    ["5678 NOODLE HOUSE", "5678 NOODLE HOUSE"],
    ["COSTCO WHOLESALE W1234 RICHMOND BC", "COSTCO WHOLESALE"],
    ["TIM HORTONS #1234 BURNABY BC", "TIM HORTONS"],
  ]);
});

test("6. never an empty guess for a line with something in it; at most three words, folded; the same every time", () => {
  check([
    ["VISA", "VISA"],
    ["POS", "POS"],
    ["11/28", "11 28"],
    ["XXXX1234", "XXXX1234"],
    ["", ""],
    ["   ", ""],
    ["THE GREEN LEAF TEA HOUSE", "THE GREEN LEAF"],
    ["café lumière", "CAFÉ LUMIÈRE"],
  ]);
  for (const line of ["SQ *BLUE KETTLE CAFE 11/28", "AMZN MKTP CA*1A2B3C"]) assert.equal(guessMerchant(line), guessMerchant(line));
});

test("for showing, the guess keeps the marks its statement writes, and folds to the very guess again", () => {
  const cases: [line: string, shown: string][] = [
    ["MIRA'S PIZZA #12 VANCOUVER BC", "MIRA'S PIZZA"],
    ["SQ *MIRA'S PIZZA NOV28", "MIRA'S PIZZA"],
    ["Mira’s Pizza #3", "Mira’s Pizza"],
    ["B&K HARDWARE 0231", "B&K HARDWARE"],
    ["B & K HARDWARE", "B & K HARDWARE"],
    ["9-ELEPHANT 34567", "9-ELEPHANT"],
    ["PIXEL-GYM SUPERCENTER#3057", "PIXEL-GYM SUPERCENTER"],
    ["24/7 PIXEL GYM", "24/7 PIXEL"],
    ["INTERAC E-TRANSFER SENT", "E-TRANSFER SENT"],
    ["PAYMENT - THANK YOU", "PAYMENT - THANK YOU"],
    ["枫叶小馆 · MAPLE DINER", "枫叶小馆 MAPLE DINER"],
    // nothing to keep, or no run of words to keep it from: the guess
    ["CAFE MAPLE BURNABY BC", "CAFE MAPLE"],
    ["PIXELGYM.COM", "PIXELGYM"],
    ["LA MIRABELLE & L'ECHOPPE", "LA MIRABELLE L"],
    ["", ""],
  ];
  for (const [line, shown] of cases) {
    assert.equal(writtenMerchant(line), shown, line);
    assert.equal(fold(writtenMerchant(line)), fold(guessMerchant(line)), line);
  }
});

test("one shop's charges, worded differently month to month, are found as one subscription", () => {
  const lines = [
    "SQ *PIXEL GYM #12 11/03 VANCOUVER BC",
    "SQ*PIXEL GYM STORE 12 2026-12-03",
    "PIXEL GYM XXXX1234 BURNABY BC",
    "PIXEL GYM #12 NOV03",
  ];
  const months = ["2026-08-03", "2026-09-03", "2026-10-03", "2026-11-03"];
  const charges: Charge[] = lines.map((line, i) => ({ id: `c${i}`, posted: months[i]!, amount: -4500, currency: "CAD", merchant: guessMerchant(line) }));
  assert.deepEqual(new Set(charges.map((c) => c.merchant)), new Set(["PIXEL GYM"]));
  const found = findRecurring(charges, "2026-11-10");
  assert.equal(found.length, 1);
  assert.equal(found[0]!.merchant, "PIXEL GYM");
  assert.equal(found[0]!.rhythm, "monthly");
  assert.equal(found[0]!.count, 4);
});
