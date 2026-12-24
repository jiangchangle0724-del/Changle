// All statement wordings here are invented examples (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tidyName } from "../src/core/tidyname";

test("fallback titles remove statement clutter and case uppercase wording", () => {
  const examples = [
    ["A&W #55 BURNABY", "A&W"],
    ["SQ *BEAN AROUND THE WORLD VANCOUVER BC", "Bean Around the World"],
    ["STREAMFLIX.COM", "Streamflix.com"],
    ["TIM HORTONS #1234", "Tim Hortons"],
    ["MCDONALD'S #40123 RICHMOND BC", "McDonald's"],
    ["PAYPAL *SPOTIFY", "Spotify"],
    ["TST* THE DOG HOUSE NORTH VANCOUVER", "The Dog House"],
    ["IKEA COQUITLAM", "IKEA"], ["BC HYDRO", "BC Hydro"], ["CHEQUE", "Cheque"],
    ["E-TRANSFER 000123456", "E-Transfer"], ["Uber Trip", "Uber Trip"],
    ["VANCOUVER", "Vancouver"], ["#1234", "#1234"], ["PAYROLL DEP 98765X", "Payroll Dep"],
    ["NORTH VANCOUVER BC", "North Vancouver"], ["PORT COQUITLAM", "Port Coquitlam"],
    ["O'BRIEN'S", "O'Brien's"], ["H&M", "H&M"], ["HOUSE OF THE AND DE LA MOON", "House of the and de la Moon"],
    ["MOON STORE 0123 NO. 12 NO 12 F1234 000123 12345", "Moon"],
    ["MOON # 1234 PORT COQUITLAM BC CANADA", "Moon"],
    ["MOON WEST VANCOUVER", "Moon"], ["MOON NORTH VANCOUVER", "Moon"],
    ["MOON BURNABY BC,", "Moon"], ["*THE MOON /", "The Moon"],
    ["MOON VANCOUVERISH", "Moon Vancouverish"], ["VANCOUVER MOON", "Vancouver Moon"],
    ["Moon HOUSE BC", "Moon HOUSE"], ["MOON 123", "Moon 123"],
    [" --* MOON, / . ", "Moon"], ["\t #1234\n", "#1234"], ["SQ *X #1234", "SQ *X #1234"],
    ["ALIPAY *INVENTED CAFE", "Alipay *Invented Cafe"], ["MOON (EAST) 1ST AVE", "Moon (East) 1st Ave"],
    ["", ""], ["心里有数", "心里有数"],
  ];
  for (const [wording, expected] of examples) assert.equal(tidyName(wording!), expected, wording);
});

test("every processor prefix accepts spaces and either case, at the start only", () => {
  for (const processor of ["SQ", "TST", "PAYPAL", "PP", "IC", "SP", "DD", "CKO", "ZTL", "IN", "FS"]) {
    for (const gap of ["", " "]) for (const after of ["", " "]) {
      assert.equal(tidyName(`${processor}${gap}*${after}MOON SHOP`), "Moon Shop");
      assert.equal(tidyName(`${processor.toLowerCase()}${gap}*${after}Moon Shop`), "Moon Shop");
    }
  }
  assert.equal(tidyName("DD/MOON SHOP"), "Moon Shop");
  assert.equal(tidyName("dd/ Moon Shop"), "Moon Shop");
  assert.equal(tidyName("MOON SQ* SHOP"), "Moon Sq* Shop");
});

test("acronyms stay uppercase and a tidy title never grows", () => {
  for (const word of "BC CA US USA TD RBC BMO CIBC HSBC IGA KFC ATM PC TV UBC SFU BCAA ICBC CRA GST HST PST YVR IKEA".split(" ")) {
    assert.equal(tidyName(`${word} MOON`), `${word} Moon`);
  }
  const wording = "SQ *" + "MOON ".repeat(37) + "VANCOUVER BC";
  assert.equal(wording.length, 201);
  for (const sample of [wording.slice(0, 200), "MOON ".repeat(100), "\u0149\u0149"]) {
    assert.ok(tidyName(sample).length <= Math.min(200, sample.length));
  }
});

test("a place that belongs to the name stays (Claude's review)", () => {
  for (const [wording, name] of [
    ["BANK OF MONTREAL", "Bank of Montreal"],
    ["ROYAL BANK OF CANADA", "Royal Bank of Canada"],
    ["CITY OF VANCOUVER", "City of Vancouver"],
    ["AIR CANADA", "Air Canada"],
    ["AIR CANADA #1234 RICHMOND BC", "Air Canada"],
    ["KFC SURREY", "KFC"],
    ["A&W #55 BURNABY", "A&W"],
  ] as const) assert.equal(tidyName(wording), name, wording);
});

test("letters in a Chinese name: a few are the shop's own way of writing itself, more are a name", () => {
  for (const [wording, title] of [["KTV欢唱", "KTV欢唱"], ["A店", "A店"], ["CC奶茶", "CC奶茶"], ["自动贩卖机A-0375", "自动贩卖机A"], ["FAMILY CORNER便利", "Family Corner便利"], ["枫叶STARLIGHT", "枫叶Starlight"], ["CoCo茶铺", "CoCo茶铺"]] as const) assert.equal(tidyName(wording), title);
});
