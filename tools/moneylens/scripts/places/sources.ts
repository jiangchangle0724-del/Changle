/**
 * Where the directory of local shops comes from (src/core/places.ts): what cities in Canada publish, as open data, of
 * the businesses they license and of the storefronts on their streets. From each only the name on the door and the
 * city's own word for what kind of business it is are asked for; no address, no licence holder, no telephone number.
 * A name that is a person's ("(Jane Doe)") is left out. Every list is under its city's open government licence, which
 * asks to be named: README.md ("Local shops") and the page of rules and names do. (Edmonton and Victoria publish theirs
 * too, under terms of their own.)
 */
export type Row = { name: string; kind: string; part: "BC" | "AB" | "ON"; sure: boolean; from: string };
type Say = { kind: string; sure: boolean } | null;
const sure = (kind: string): Say => ({ kind, sure: true }), maybe = (kind: string): Say => ({ kind, sure: false });
/** A chemist, a dentist, an optician: what the census calls "health and personal care stores" sells soap and nail polish too. */
const MEDICAL = /pharma|drugs?\b|\brx|prescription|medicine|dent|ortho|smile|optic|\beye|vision|hearing|clinic/i;
/** What a grocer's own sign says, where the licence only says that food is sold. */
const FOOD = /\b(?:market|foods?|produce|sea ?food|meats?|spices?|grocer\w*|farms?|supermarket|butcher|fish|deli|fruits?|bakery|breads?|organic|halal|convenience|corner store|mini ?mart)\b/i;

/** A college, an arena or a hotel has a licence to serve food or to park cars, and is paid for other things. */
const OTHER = /\b(?:school|college|university|academy|institute|church|temple|mosque|gurdwara|society|association|foundation|club|legion|hospital|clinic|arena|stadium|museum|gallery|library|airport|casino|community|recreation|theatres?|cinemas?|ballroom|golf|hotel|inn|suites|resort|lodge|motel|daycare|child ?care|storage|realty|insurance|holdings|properties|strata|tower|centre|center)\b/i;
const PARKS = /\b(?:park\w*|lot|garage|autopark|parkade)\b/i, FUELS = /\b(?:gas|fuels?|petro\w*|esso|shell|chevron|husky|mobil|service|auto\w*|car ?wash|motors?|oil)\b/i;
/** As the city says, but for what a name itself speaks against. */
function weighed(said: Say, name: string, licence: string, sign: boolean): Say {
  if (!said) return null;
  if (said.kind === "transport" && /parking/i.test(licence) && !PARKS.test(name)) return null;
  if (said.kind === "transport" && /fuel|gas|fueling/i.test(licence) && !FUELS.test(name)) return maybe("transport");
  return !sign && OTHER.test(name) && ["dining", "shopping", "groceries"].includes(said.kind) ? maybe(said.kind) : said;
}

// ---- the city's word for a business, and what it is to somebody who pays there
const STOREFRONT: Record<string, Say> = { "Food & Beverage": sure("dining"), "Comparison Goods": sure("shopping"), "Automotive Goods & Services": sure("transport") };
const VANCOUVER: Record<string, Say> = {
  Restaurant: sure("dining"), "Limited Service Food Establishment": sure("dining"), "Liquor Establishment": sure("dining"), Caterer: sure("dining"),
  "Grocery Store": sure("groceries"), "Food Market": sure("groceries"), "Retail Dealer": maybe("shopping"), "Retail Dealer - Used Goods": maybe("shopping"),
  Pharmacy: sure("health"), "Health Care Facility": sure("health"), "Fitness Centre": maybe("health"), "Parking Area / Garage": sure("transport"), "Gas Station": sure("transport"),
  "Vehicle Repair Detailing and Washing Services": sure("transport"), "Hotel or Motel": sure("travel"), Theatre: sure("entertainment"), "Entertainment Facility": sure("entertainment"),
  "Hall / Spectator Sports Venue": sure("entertainment"), "Private School or College": sure("education"),
};
function burnaby(k: string, name: string): Say {
  if (/^RESTAURANT|NEIGHBOURHOOD PUB|^CAFETERIA/.test(k)) return sure("dining");
  if (k.startsWith("RETAIL TRADER - FOOD")) return FOOD.test(name) ? sure("groceries") : maybe("groceries");
  if (k.startsWith("RETAIL TRADER - GENERAL")) return maybe("shopping");
  if (/^(?:AUTO REPAIR SHOP|AUTO BODY REPAIR & PAINTING|GAS SERVICE STATION|CAR WASH\/DETAILING|PARKING LOT)$/.test(k)) return sure("transport");
  if (/^HEALTH SERVICES - (?:DENTIST|OPTOMETRIST|LABORATORY)/.test(k)) return sure("health");
  if (k.startsWith("EXERCISE STUDIO")) return maybe("health");
  return k.startsWith("HOTEL/MOTEL") ? sure("travel") : /^(?:ARCADE|THEATRE)$/.test(k) ? sure("entertainment") : null;
}
/** The words of the census's own list of trades (NAICS), which New Westminster and Langley go by. */
function trade(k: string, name: string): Say {
  if (/drinking places|eating place|full-serv|limited-serv|caterers/i.test(k)) return sure("dining");
  if (/liquor|beer|cannabis|vehicle|non-store|fuel/i.test(k)) return null;
  if (/grocery|supermarket|specialty food|convenience|food & beverage stores/i.test(k)) return FOOD.test(name) ? sure("groceries") : maybe("groceries");
  if (/gasoline|automotive r|parking lots/i.test(k)) return sure("transport");
  if (/pharmac|dentist/i.test(k) || (/health & personal care stores/i.test(k) && MEDICAL.test(name))) return sure("health");
  if (/fitness/i.test(k)) return maybe("health");
  return /hotel|motel/i.test(k) ? sure("travel") : /retail trade|stores/i.test(k) ? maybe("shopping") : null;
}
function kelowna(k: string, name: string): Say {
  const [type = "", what = ""] = k.split("|");
  if (/^(?:1090|1130|1140)/.test(type)) return sure("dining");
  if (/^(?:1110|1200)/.test(type) || /^GARAGE|^AUTO/.test(what)) return sure("transport");
  if (/^1010/.test(type)) return /HOTEL|MOTEL|RESORT/.test(what) ? sure("travel") : null;
  if (/DENTAL|DENTIST|MEDICAL CLINIC|PHARMACY/.test(what)) return sure("health");
  if (!/^1220/.test(type) || /VAPE|CANNABIS|LIQUOR|ONLINE|WHOLESALE/.test(what)) return null;
  return /GROCER|CONVENIENCE|MEAT|PRODUCE|SUPERMARKET/.test(what) ? (FOOD.test(name) ? sure("groceries") : maybe("groceries")) : maybe("shopping");
}
/** Calgary gives a business each of its licences: where they all say one thing. */
function calgary(k: string): Say {
  const all = k.replace(/\n/g, " ").split(/,\s*(?![^()]*\))/).map((s) => s.trim()), is = (...starts: string[]) => (s: string): boolean => starts.some((w) => s.startsWith(w));
  if (all.some(is("FUEL SALES"))) return sure("transport");
  const food = all.filter(is("FOOD SERVICE"));
  if (food.length && food.every((s) => s.includes("SEATING")) && all.every(is("FOOD SERVICE", "ALCOHOL BEVERAGE SALES", "OUTDOOR PATIO", "FULL SERVICE FOOD VEHICLE", "ENTERTAINMENT ESTABLISHMENT"))) return sure("dining");
  if (all.every(is("RETAIL DEALER - PREMISES", "SECONDHAND DEALER"))) return maybe("shopping");
  if (all.some(is("MOTOR VEHICLE REPAIR", "AUTO BODY")) && all.every(is("MOTOR VEHICLE REPAIR", "AUTO BODY", "RETAIL DEALER - PREMISES"))) return sure("transport");
  return all.some(is("HOTEL")) ? sure("travel") : null;
}
const TORONTO: Record<string, Say> = {
  "EATING OR DRINKING ESTABLISHMENT": sure("dining"), "EXPANDED EATING/DRINKING ESTABLISHMENT": sure("dining"), "SIDEWALK CAFE": sure("dining"), "CURB LANE CAFE": sure("dining"),
  "PUBLIC GARAGE": sure("transport"), "COMMERCIAL PARKING LOT": sure("transport"),
};

// ---- asking for them
async function json(url: string, query: Record<string, string | number> = {}): Promise<any> {
  const at = new URL(url);
  for (const [k, v] of Object.entries(query)) at.searchParams.set(k, String(v));
  const answer = await fetch(at);
  if (!answer.ok) throw new Error(`${at.host}: ${answer.status}`);
  return answer.json();
}
/** A layer of a city's map, a thousand rows at a time. */
async function layer(url: string, fields: string[], key = "OBJECTID"): Promise<Record<string, string | null>[]> {
  const rows: Record<string, string | null>[] = [];
  for (;;) {
    const page = await json(`${url}/query`, { where: "1=1", outFields: fields.join(","), returnGeometry: "false", resultOffset: rows.length, resultRecordCount: 1000, orderByFields: key, f: "json" });
    if (page.error) throw new Error(`${url}: ${page.error.message}`);
    rows.push(...page.features.map((f: { attributes: Record<string, string | null> }) => f.attributes));
    if (!page.features.length || !page.exceededTransferLimit) return rows;
  }
}
const vancouver = (set: string, query: Record<string, string>): Promise<Record<string, string | null>[]> => json(`https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets/${set}/exports/json`, query);
type Source = { from: string; licence: string; page: string; rows: () => Promise<Row[]> };
const rowsOf = (from: string, part: Row["part"], list: readonly Record<string, string | null | undefined>[], name: (r: Record<string, string | null | undefined>) => string | null | undefined, say: (r: Record<string, string | null | undefined>, name: string) => Say): Row[] =>
  list.flatMap((r) => { const of = name(r)?.trim(), said = of ? weighed(say(r, of), of, Object.values(r).join(" "), from === "van-storefronts") : null; return of && said && !of.startsWith("(") ? [{ name: of, part, from, ...said }] : []; });

export const SOURCES: readonly Source[] = [
  { from: "City of Vancouver, storefronts", licence: "Open Government Licence – Vancouver", page: "https://opendata.vancouver.ca/explore/dataset/storefronts-inventory/",
    rows: async () => rowsOf("van-storefronts", "BC", await vancouver("storefronts-inventory", { select: "business_name,general_business_category" }), (r) => r.business_name, (r) => STOREFRONT[r.general_business_category ?? ""] ?? null) },
  { from: "City of Vancouver, business licences", licence: "Open Government Licence – Vancouver", page: "https://opendata.vancouver.ca/explore/dataset/business-licences/",
    rows: async () => rowsOf("van-licences", "BC", await vancouver("business-licences", { select: "businessname,businesstradename,businesstype", where: "status in ('Issued','Pending') and folderyear in ('24','25','26','27')" }), (r) => r.businesstradename || r.businessname,
      (r, name) => (r.businesstype === "Retail Dealer - Food" ? (FOOD.test(name) ? sure("groceries") : maybe("groceries")) : VANCOUVER[r.businesstype ?? ""] ?? null)) },
  { from: "City of Burnaby", licence: "Open Government Licence – Burnaby", page: "https://data.burnaby.ca/pages/open-government-licence",
    rows: async () => rowsOf("burnaby", "BC", await layer("https://gis.burnaby.ca/arcgis/rest/services/OpenData/OpenData1/MapServer/17", ["TRADE_NAME", "LICENCE_TYPE_NAME"]), (r) => r.TRADE_NAME, (r, name) => burnaby(r.LICENCE_TYPE_NAME ?? "", name)) },
  { from: "City of New Westminster", licence: "Open Government Licence - City of New Westminster", page: "https://opendata.newwestcity.ca/",
    rows: async () => rowsOf("new-westminster", "BC", await layer("https://services3.arcgis.com/A7O8YnTNtzRPIn7T/arcgis/rest/services/BUSINESS_LICENSES_(RESIDENTS)/FeatureServer/0", ["BUSINESS_NAME", "NAICS_DESCRIPTION"], "ObjectId"), (r) => r.BUSINESS_NAME, (r, name) => trade(r.NAICS_DESCRIPTION ?? "", name)) },
  { from: "Township of Langley", licence: "Open Government Licence – Township of Langley", page: "https://data-tol.opendata.arcgis.com/",
    rows: async () => rowsOf("langley", "BC", await layer("https://services5.arcgis.com/frpHL0Fv8koQRVWY/arcgis/rest/services/Business_Licenses/FeatureServer/0", ["Business_Name", "NAICS_Primary_Desc"], "FID"), (r) => r.Business_Name, (r, name) => trade((r.NAICS_Primary_Desc ?? "").split(" / ").slice(0, 3).join(" / "), name)) },
  { from: "City of Kelowna", licence: "Open Government Licence – City of Kelowna", page: "https://opendata.kelowna.ca/",
    rows: async () => (await layer("https://services3.arcgis.com/FLJGTfiaM25hLKwC/arcgis/rest/services/Business_Licences/FeatureServer/0", ["Name", "Type_Description", "Business_Description"], "ObjectId"))
      .flatMap((r) => rowsOf("kelowna", "BC", (r.Name ?? "").split("/").map((Name) => ({ ...r, Name })), (x) => x.Name, (x, name) => kelowna(`${x.Type_Description ?? ""}|${x.Business_Description ?? ""}`, name))) },
  { from: "City of Calgary", licence: "Open Government Licence – City of Calgary", page: "https://data.calgary.ca/d/vdjc-pybd",
    rows: async () => rowsOf("calgary", "AB", await json("https://data.calgary.ca/resource/vdjc-pybd.json", { $select: "tradename,licencetypes", $where: "homeoccind='N'", $limit: 200000 }), (r) => r.tradename, (r) => calgary(r.licencetypes ?? "")) },
  { from: "City of Toronto", licence: "Open Government Licence – Toronto", page: "https://open.toronto.ca/dataset/municipal-licensing-and-standards-business-licences-and-permits/",
    rows: async () => {
      const rows: Record<string, string | null>[] = [], store = "https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search";
      const of = (await json("https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show", { id: "municipal-licensing-and-standards-business-licences-and-permits" })).result.resources.find((r: { datastore_active: boolean }) => r.datastore_active).id;
      for (;;) {
        const page = (await json(store, { id: of, fields: "Category,Operating Name,Cancel Date", limit: 32000, offset: rows.length })).result.records;
        rows.push(...page);
        if (page.length < 32000) break;
      }
      return rowsOf("toronto", "ON", rows.filter((r) => !r["Cancel Date"]), (r) => r["Operating Name"], (r) => TORONTO[r.Category ?? ""] ?? null);
    } },
];
