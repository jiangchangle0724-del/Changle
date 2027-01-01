/**
 * Where a line of a card was paid, as far as the line says so: the town, and the province, state or country, that a slip
 * prints after the shop's name ("SHELL C01234 TOFINO BC", "LAWSON TOKYO JPN"), or only the country, by the currency that was
 * paid in. Nothing where it says nothing; and nothing is asked of anyone: the towns are in the app (towns.ts).
 */
import type { Txn } from "../core/model";
import { LAND, PROVINCES, STATES, TOWNS, type Area } from "./towns";

/** `named`: the town is one the app knows, or the line names only a country. */
export type Where = { area: Area; named: boolean };

const plain = (text: string): string[] => text.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/[’']/g, "").replace(/[^A-Z0-9]+/g, " ").trim().split(" ");
/** What a bank writes after the place: the sum in the money that was paid in, and the rate. */
const MONEY_NOTE = /\s(?:FOREIGN|FGN|FX)\s?(?:CURRENCY|CURR|AMT|AMOUNT)|\s(?:EXCHANGE|EXCH|CONVERSION)\s?RATE|\sAMT\s+[\d.,]+|\s[A-Z]{3}\s+[\d,]+\.?\d*\s*@|\s[\d,]+\.\d\d\s+[A-Z]{3}(?![A-Z])/;
const BY_TWO = new Map([...LAND.values()].map((l) => [l.two, l])), BY_MONEY = new Map([...LAND.values()].filter((l) => l.currency !== "EUR" && l.currency !== "USD").map((l) => [l.currency, l]));
/** The countries that use the euro are told apart only by their towns. */
const EURO: Area = { id: "EUR", in: "EUR", zh: "欧洲", en: "Europe" };
const whole = (code: string): Area => { const l = LAND.get(code)!; return { id: l.en, in: code, zh: l.zh, en: l.en }; };

/** Words that end a shop's name or say where on a street it is, and are no town. */
const NO_TOWN = new Set(("INC LTD LIMITED CORP CO LLC ULC STORE STORES SHOP CAFE COFFEE RESTAURANT RESTO BAR GRILL PIZZA SUSHI MARKET CANADA USA ONLINE PAYMENT PURCHASE MALL CENTRE CENTER PLAZA STATION AIRPORT HOTEL INN " +
  "STREET AVENUE ROAD DRIVE NORTH SOUTH EAST WEST SERVICE SERVICES GAS FUEL PARKING HELP COM WWW BILL SUBSCRIPTION MEMBERSHIP MOBILE WIRELESS PHARMACY GROCERY FOODS FOOD EXPRESS HOUSE KITCHEN CLUB GROUP INTERNATIONAL").split(" "));
/** A town that is a word or a name besides: taken for a town only where its province or state stands after it. */
const ORDINARY = new Set("HOPE GOLDEN FIELD TRAIL CHASE OLIVER NELSON DUNCAN MISSION DELTA VICTORIA PRINCETON PAGE BEND JACKSON PARADISE SISTERS FORKS CUSTER ORANGE CAMPBELL AURORA MAPLE CONCORD MILTON LONDON WINDSOR CAMBRIDGE BEDFORD SYDNEY LINCOLN CLINTON SPARKS HANA KONA MOOSE WEED DILLON MARATHON CELEBRATION QUEENS JAMAICA NICE BATH BALI MALAY ONNA OTA SAKAI NARA KOTO CHUO MINATO WELLINGTON STRATFORD HAMILTON KINGSTON ARMSTRONG FRANKLIN SALEM NEWPORT BURLINGTON ARLINGTON WASHINGTON LANGLEY WHITNEY JASPER KENT TROY KEYSTONE JEROME WILLIAMS PERCE ALMA HUMMINGBIRD CHATHAM FALMOUTH SANDWICH GENEVA CORNING HURRICANE TROPIC".split(" "));

/** The town that ends these words, in this province, state or country. */
function townIn(words: readonly string[], code: string): Where | undefined {
  const towns = TOWNS.get(code);
  for (let n = Math.min(4, words.length); n > 0; n--) { const area = towns?.get(words.slice(-n).join(" ")); if (area) return { area, named: true }; }
  const last = words.at(-1);
  // (one that the app doesn't know, where something stands before it that can be the shop)
  return words.length > 1 && last && /^[A-Z]{4,13}$/.test(last) && !NO_TOWN.has(last) ? { area: { id: `${last} ${code}`, in: code, zh: "", en: last[0] + last.slice(1).toLowerCase() }, named: false } : undefined;
}
/** A town at the end of the words with nothing after it that says where it is: one that can be no other word, and is in one place. */
function townAlone(words: readonly string[]): Where | undefined {
  for (let n = Math.min(4, words.length - 1); n > 0; n--) {
    const town = words.slice(-n).join(" ");
    if (n === 1 && (town.length < 5 || ORDINARY.has(town))) continue;
    // (Canada's first: a bank that leaves the province out does it for those)
    for (const code of [...PROVINCES, ...LAND.keys()]) { const area = TOWNS.get(code)?.get(town); if (area) return { area, named: true }; }
  }
  return undefined;
}

function read(text: string): Where | undefined {
  const note = MONEY_NOTE.exec(text.toUpperCase()), words = plain(note ? text.slice(0, note.index) : text);
  // (a number after the place is a slip's or a till's)
  while (words.length > 1 && /^\d+$/.test(words.at(-1)!)) words.pop();
  if (words.length < 2) return undefined;
  let last = words.at(-1)!;
  const before = words.at(-2)!;
  // "TOFINO BC CA", "SEATTLE WA USA", "TORONTO ON CAN", "VANCOUVER BCCA"
  if (/^(?:CA|CAN|CANADA)$/.test(last) && PROVINCES.has(before)) { words.pop(); last = before; }
  else if (/^(?:US|USA)$/.test(last)) { words.pop(); last = before; if (!STATES.has(last)) return undefined; }
  else if (/^[A-Z]{4}$/.test(last) && last.endsWith("CA") && PROVINCES.has(last.slice(0, 2))) last = last.slice(0, 2);
  const rest = words.slice(0, -1);
  if (PROVINCES.has(last)) return townIn(rest, last);
  // (the province run into the town: "TOFINOBC")
  const run = PROVINCES.has(last.slice(-2)) ? TOWNS.get(last.slice(-2))?.get(last.slice(0, -2)) : undefined;
  if (run) return { area: run, named: true };
  if (LAND.has(last)) return townIn(rest, last)?.named ? townIn(rest, last) : { area: whole(last), named: true };
  // (two letters that are a state's and a country's: the town says which, and a state has it where neither knows the town)
  const land = last.length === 2 ? BY_TWO.get(last) : undefined, there = land && townIn(rest, land.code);
  if (STATES.has(last)) {
    const here = townIn(rest, last);
    if (here?.named || !there?.named) {
      // ("CA" after a town of ours, or after one that nobody knows, is Canada and says nothing more)
      if (last !== "CA" || here?.named) return here;
      for (const code of PROVINCES) for (let n = Math.min(4, rest.length); n > 0; n--) { const area = TOWNS.get(code)?.get(rest.slice(-n).join(" ")); if (area) return { area, named: true }; }
      return undefined;
    }
    return there;
  }
  if (land) return there?.named ? there : { area: whole(land.code), named: true };
  return townAlone(words);
}

/** The city's own metro, bus or station. (「兰州拉面」 and 「北京烤鸭」 are to eat.) */
const RIDE = /^.{0,4}(?:地铁|轨道|公交|公共交通|公共汽车|巴士|出租|机场|一卡通|[东南西北]?站)/;
let cities: Area[] | undefined;
/** What a line of Alipay's or WeChat Pay's says of where in China somebody was, who was there: the city where its metro says it, else the country. Whether they were there is for trips.ts to tell. */
export function inChina(text: string): Where {
  cities ??= [...new Map([...TOWNS.get("CHN")!.values()].map((a) => [a.id, a])).values()];
  const area = cities.find((a) => a.zh && text.startsWith(a.zh) && RIDE.test(text.slice(a.zh.length)));
  return { area: area ?? whole("CHN"), named: true };
}

/** The place, or nothing. */
export function whereOf(t: Pick<Txn, "description" | "memo" | "foreign">): Where | undefined {
  const said = read(t.description) ?? (t.memo ? read(t.memo) : undefined), money = t.foreign?.currency;
  if (said || !money) return said;
  const land = BY_MONEY.get(money);
  return land ? { area: whole(land.code), named: true } : money === "EUR" ? { area: EURO, named: true } : undefined;
}
