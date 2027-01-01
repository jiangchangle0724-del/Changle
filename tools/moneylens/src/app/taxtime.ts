/**
 * What of a year's lines may matter for its Canadian tax return (ACC-9): what was paid that can lower the tax (medical
 * expenses, donations, child care, tuition, B.C. rent, RRSP and FHSA), what has to be reported (interest), what went to
 * the CRA, and the slips to expect. It is a list to take to the return, and no return and no advice.
 *
 * Nothing is decided here. A line is found by what the statement calls it and what it is filed under. Where its words
 * leave no doubt it is counted; where they do (a drugstore sells more than prescriptions) it is offered; and the person
 * has the last word on each (`Txn.tax`). What the rules ask for besides is in the words on the screen (TaxTime.tsx).
 *
 * The rules were read on the CRA's and the province's own pages on 31 December 2026: lines 12100, 20800, 20805, 21200,
 * 21400, 21900, 32300, 33099, 34900 and 47600 of the return, and B.C.'s renter's credit (form BC479).
 */
import { add } from "../core/money";
import { whoOf, writtenMerchant } from "../core/classify";
import { addDays, dayNumber, type Day } from "../core/dates";
import { toDecimalString } from "../core/amounts";
import type { Txn } from "../core/model";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { textCell, type Lang } from "./export";
import { onceFor } from "./once";
import { tellingOf } from "./onemoney";
import { lineMerchant } from "./overview";
import { queryIndex } from "./query";
import { coverOf, reachOf, type Cover } from "./reach";
import { counted, type Shown } from "./transactions";

/** In the order they are shown: what may lower the tax, then what is reported, then what was paid already. */
export const TAX_KINDS = ["rent", "medical", "childcare", "tuition", "donations", "rrsp", "fhsa", "moving", "dues", "interest", "paid"] as const;
export type TaxKind = (typeof TAX_KINDS)[number];
/** The line of the return it goes on; the renter's credit has a form of its own. */
export const TAX_LINE: Readonly<Record<TaxKind, string>> = {
  rent: "BC479", medical: "33099", childcare: "21400", tuition: "32300", donations: "34900", rrsp: "20800", fhsa: "20805", moving: "21900", dues: "21200", interest: "12100", paid: "47600",
};
/** Medical expenses count from 3% of the net income, or from this where that is less: by year, in cents. */
export const MEDICAL_FROM: Readonly<Record<string, number>> = { 2023: 263500, 2024: 275900, 2025: 283400, 2026: 289000 };
/** The family net income at which nothing is left of B.C.'s renter's credit: by year, in cents. */
export const RENTER_TO: Readonly<Record<string, number>> = { 2023: 8000000, 2024: 8300000, 2025: 8476400, 2026: 8618900 };

const weekday = (day: Day): number => (dayNumber(day) + 4) % 7; // (1 January 1970 was a Thursday; 0 is Sunday)
/** A day that falls on a weekend is the Monday after. */
const working = (day: Day): Day => addDays(day, weekday(day) === 6 ? 2 : weekday(day) === 0 ? 1 : 0);
/** The last day that what goes into an RRSP counts for a year: the sixtieth of the next. */
export const rrspBy = (year: string): Day => working(addDays(`${Number(year) + 1}-01-01`, 59));
/** The first day of it: the one after the year before's last. */
export const rrspFrom = (year: string): Day => addDays(rrspBy(String(Number(year) - 1)), 1);
/** The day a year's return is due; and for somebody who runs a business. */
export const fileBy = (year: string, business = false): Day => working(`${Number(year) + 1}-${business ? "06-15" : "04-30"}`);

/** These words, whole, in folded wording. */
const has = (words: string): RegExp => new RegExp(`(?:^| )(?:${words})(?= |$)`);
const REGISTERED = has("TFSA|FHSA|RRSP|RSP|RRIF|RESP|RDSP|LIRA|CELI|CELIAPP|REER");
const RRSP = has("RRSP|R R S P|RSP|REER"), FHSA = has("FHSA|CELIAPP"), NOT_SAVED = has("LOAN|WITHDRAWAL|REDEMPTION|FEES?|INTEREST");
const GYM = has("GYMS?|FITNESS|YOGA|YYOGA|PILATES|CROSSFIT|CLIMBING|SPIN|CYCLE|BARRE|BARRY S|LAGREE|ATHLETICS|EQUINOX|PELOTON|CLASSPASS|MINDBODY|F45|ORANGETHEORY|FIT4LESS|HIVE|TURF|YMCA|OVAL|SHE S FIT|CLUB16|BOXING|MARTIAL ARTS|SWIM|SWIMMING|RECREATION|SPORTS?|SPA"), GYM_HAN = /健身|瑜伽|舞蹈|球馆/;
const DRUGSTORE = has("PHARMAC(?:Y|IE)|DRUG MART|DRUGS|DRUG ?STORE|PHARMASAVE|PHARMAPRIX|FAMILIPRIX|UNIPRIX|PHARMACHOICE|JEAN COUTU|REXALL|SHOPPERS|WALGREENS|WELL CA"), DRUGSTORE_HAN = /药房|药店|药妆/;
/** A plan that pays for care: what goes to one is a premium, and what comes from one was paid back. */
const PLAN = has("BLUE CROSS|GREEN SHIELD|GUARD ?ME|PBC(?: HEALTH)?|DENTAL PLAN|HEALTH PLAN");
const PAYS_BACK = has("MANULIFE|SUN ?LIFE|CANADA ?LIFE|GREEN SHIELD|BLUE CROSS|PBC|EQUITABLE LIFE|DESJARDINS INS(?:URANCE)?|EMPIRE LIFE|CLAIMSECURE|(?:HEALTH|DENTAL|MEDICAL) CLAIMS?");
const CHARITY = has("DONATIONS?|DONATE|CHARIT(?:Y|IES|ABLE)|FOUNDATION|CHURCH|TEMPLE|MOSQUE|GURDWARA|SYNAGOGUE|PARISH|MINISTRIES|RED CROSS|UNITED WAY|FOOD BANK|CANADAHELPS|UNICEF|WORLD VISION|PLAN (?:INTERNATIONAL|CANADA)|DOCTORS WITHOUT BORDERS|SICKKIDS|SPCA|WWF|COVENANT HOUSE|HEART (?:AND )?STROKE|CANCER SOCIETY|TZU CHI|GOSPEL MISSION|WAR AMPS|MAKE A WISH|MOVEMBER|TERRY FOX"), CHARITY_HAN = /捐款|捐赠|慈善|慈济|基金会|教会|教堂|寺/;
const GIVEN = has("DONATIONS?|CHARIT(?:Y|IES|ABLE)");
/** Asks for money, and seldom gives a receipt for it, or sells things besides. */
const MAYBE_CHARITY = has("GOFUNDME|SALVATION ARMY|WIKIMEDIA|WIKIPEDIA|GREENPEACE|THRIFT");
const CARE = has("DAY ?CARE|CHILD ?CARE|PRE ?SCHOOL|MONTESSORI|AFTER ?SCHOOL|OUT OF SCHOOL|NURSERY SCHOOL|NANNY|BABYSITT(?:ER|ING)|EARLY LEARNING|KIDS (?:AND )?COMPANY|CEFA|BRIGHTPATH"), CARE_HAN = /托儿|幼儿园|托班|日托|课后班|保姆/;
const CAMP = has("CAMPS?|PEDALHEADS|CARE COM"), CAMP_HAN = /夏令营|冬令营/;
const SCHOOL = has("UNIVERSIT(?:Y|E)|UNIV|COLLEGES?|TUITION|POLYTECHNIC|BCIT|LANGARA|KWANTLEN|EMILY CARR|ROYAL ROADS|THOMPSON RIVERS|TRINITY WESTERN|SPROTT SHAW|BLANCHE MACDONALD|FILM SCHOOL|JUSTICE INSTITUTE|VCC|FDU|FAIRLEIGH DICKINSON|FLYWIRE|CONVERA"), SCHOOL_HAN = /学费|大学|学院/;
const NO_TUITION = has("BOOK ?STORE|BOOKS|PARKING|RESIDENCE|HOUSING|FOOD|CAFE|ALUMNI|COLLEGE BOARD|LIBRARY|APPLICATION");
const RENTED = has("RENT|RENTALS?|LANDLORD|RENTMOOLA|RENTCAFE|CHEXY|CAPREIT|BOARDWALK|HOLLYBURN|MAINSTREET|CONCERT PROPERTIES|YARDI"), RENTED_HAN = /房租|租金|房东/;
/** Filed under housing, and no rent: a mortgage, a strata's fees, a locker, somebody who cleans. */
const NO_RENT = has("MORTGAGE|MTG|HYP|HYPOTHEQUE|STRATA|CONDO|STORAGE|BIG ?STEEL ?BOX|SECURITY|MAIDS?|CLEAN(?:ERS?|ING)|TASKRABBIT|JIFFY|ORKIN|PEST|TAX|FURNITURE|FIRSTSERVICE|BAYWEST|RANCHO|QUORUM|QUAY PACIFIC|DORSET|CROSBY|WYNFORD|TRIBE|ASSOCIA|AWM|COLYVAN|RENT A"), NO_RENT_HAN = /房贷|按揭|物业|管理费|保洁|家政|仓/;
const MOVED = has("MOVERS?|MOVING|U ?HAUL|TWO SMALL MEN|AMJ CAMPBELL|BURLE?Y MEN"), MOVED_HAN = /搬家/;
const DUES = has("UNION DUES|MEMBERSHIP DUES|PROFESSIONAL DUES|CPA ?BC|EGBC|ENGINEERS (?:AND )?GEOSCIENTISTS|BCCNM|LAW SOCIETY|TEACHERS FEDERATION|COLLEGE OF (?:PHYSICIANS|NURSES|DENTAL|PHARMACISTS)"), DUES_HAN = /工会费/;
const EI = has("EI|EMPLOYMENT INSURANCE"), CPP = has("CPP|CANADA PENSION PLAN"), OAS = has("OAS|OLD AGE SECURITY");
const CRA = has("CANADA REVENUE|CRA|RECEIVER GENERAL|REVENUE CANADA|INCOME TAX"), CRA_HAN = /税务局/;

/** What is under this is no month's rent. */
const LEAST_RENT = 20000;
/** What an insurer pays back for care comes in small sums; a large one is some other claim. */
const MOST_BACK = 150000;

/** What a line, or a part of one, may be for, and whether that is beyond doubt. */
type Found = { kind: TaxKind; sure: boolean };
function find(row: Shown, words: string, category: string | null, amount: number): Found | null {
  const says = (re: RegExp, han?: RegExp): boolean => re.test(words) || (han?.test(words) ?? false), yes = (kind: TaxKind, sure = true): Found => ({ kind, sure });
  const out = amount < 0, own = row.classified.source;
  // into a plan, whichever way it is filed: a move to the person's own account more often than not
  if (out && says(FHSA)) return says(NOT_SAVED) ? null : yes("fhsa");
  if (out && says(RRSP)) return says(NOT_SAVED) ? null : yes("rrsp");
  if (category === "investing") return out ? yes("rrsp", false) : null;
  if (category === "interest") return !out && row.account.kind !== "credit" && !REGISTERED.test(fold(row.account.name)) ? yes("interest") : null;
  if (row.txn.pair !== undefined || category === "transfer" || category === "card-payment" || category === "pay" || category === "benefits") return null;
  if (category === "taxes") return out && says(CRA, CRA_HAN) ? yes("paid") : null;
  if (!out && says(PAYS_BACK) && (category === null || category === "insurance" || category === "health" || category === "other-income")) return yes("medical", amount <= MOST_BACK);
  if (out && says(PLAN) && (category === "insurance" || category === "health")) return yes("medical");
  if (out && says(DUES, DUES_HAN)) return yes("dues", /UNION DUES/.test(words) || DUES_HAN.test(words));
  if (category === "health") return says(GYM, GYM_HAN) ? null : /(?:^| )FOUNDATION(?= |$)/.test(words) ? yes("donations") : yes("medical", own !== "list" && !says(DRUGSTORE, DRUGSTORE_HAN));
  if (category === "housing") return says(NO_RENT, NO_RENT_HAN) || (out && amount > -LEAST_RENT) ? (says(MOVED, MOVED_HAN) ? yes("moving", false) : null)
    : says(RENTED, RENTED_HAN) || own === "user" || own === "rule" || own === "alias" ? yes("rent") : null;
  if (category === "education") return says(CARE, CARE_HAN) ? yes("childcare") : says(CAMP, CAMP_HAN) ? yes("childcare", false) : says(SCHOOL, SCHOOL_HAN) && !says(NO_TUITION) ? yes("tuition") : null;
  if (category === "family") return says(CARE, CARE_HAN) ? yes("childcare") : says(CAMP, CAMP_HAN) ? yes("childcare", false) : null;
  if (category === "gifts") return says(MAYBE_CHARITY) ? yes("donations", false) : says(CHARITY, CHARITY_HAN) ? yes("donations") : null;
  if (says(MOVED, MOVED_HAN) && (category === null || category === "other" || category === "transport" || category === "shopping")) return yes("moving", false);
  // (nothing has filed it: only by words that say it outright)
  if (category === null || category === "other") return says(CARE, CARE_HAN) ? yes("childcare") : says(/(?:^| )TUITION(?= |$)/, /学费/) ? yes("tuition") : says(MAYBE_CHARITY) ? yes("donations", false) : says(GIVEN, CHARITY_HAN) ? yes("donations") : null;
  return null;
}

export type TaxLine = {
  txn: Txn;
  /** The shop or the person, as the lines elsewhere call them. */
  who: string;
  day: Day;
  /** Towards the sum: what was paid, less what came back; of interest, what came. */
  amount: number;
  currency: string;
  /** In the sum: beyond doubt, or the person said so. */
  counted: boolean;
  /** What it would be if the person had said nothing. */
  sure: boolean;
};
export type TaxGroup = { kind: TaxKind; lines: TaxLine[]; sums: { currency: string; amount: number }[]; /** how many are in the sums, and how many are only offered */ n: number; offered: number };
/** A slip or a receipt that the lines say is on its way, and from whom. */
export type Slip = { slip: "T4" | "T4E" | "T4A(P)" | "T4A(OAS)" | "T5" | "T2202" | "T4FHSA" | "rrsp" | "donations" | "childcare" | "landlord"; from: string[] };
export type TaxTime = { year: string; groups: TaxGroup[]; slips: Slip[]; cover: Cover | null };

const isKind = (x: unknown): x is TaxKind => (TAX_KINDS as readonly unknown[]).includes(x);
/** What is not reported is not worth a slip: a bank sends none for less than this. */
const LEAST_SLIP = 5000;

/** What was found for a year, told in the currency the person lives in where its rates are at hand. Null: nothing. */
export const taxTimeOf = (store: Store, year: string, today: Day): TaxTime | null => onceFor(store, `tax ${year} ${today} ${tellingOf(store)}`, () => look(store, year, today));

function look(store: Store, year: string, today: Day): TaxTime | null {
  const groups = new Map<TaxKind, TaxLine[]>(), from = `${year}-01-01`, to = `${year}-12-31`, saved = { from: rrspFrom(year), to: rrspBy(year) };
  const senders = new Map<Slip["slip"], Map<string, number>>();
  const expect = (slip: Slip["slip"], who: string, amount = 0): void => {
    if (!senders.has(slip)) senders.set(slip, new Map());
    const all = senders.get(slip)!;
    all.set(who, (all.get(who) ?? 0) + amount);
  };
  // (the newest first, so that what comes back is met before what it is of: that is looked for once all of it is here)
  const refunds: (() => void)[] = [], paidTo = new Map<string, Found>(), placed = new Map<string, { kind: TaxKind; line: TaxLine }>();
  for (const row of queryIndex(store).rows) {
    const { txn, account, classified } = row, day = txn.date ?? txn.posted;
    if (account.closed || day < from || day > saved.to) continue;
    const who = lineMerchant(txn, classified), words = fold(`${txn.description} ${txn.memo ?? ""} ${classified.merchant ?? ""}`), told = counted(row);
    const inside = day <= to;
    if (inside && told.amount > 0 && classified.category === "pay") expect("T4", who);
    if (inside && told.amount > 0 && classified.category === "benefits") {
      if (EI.test(words)) expect("T4E", "EI");
      else if (CPP.test(words)) expect("T4A(P)", "CPP");
      else if (OAS.test(words)) expect("T4A(OAS)", "OAS");
    }
    // (a line divided by the person: each part by what it is filed under)
    const parts = told.splits ?? txn.splits, say = txn.tax;
    let found: Found | null = null, amount = told.amount;
    if (parts?.length) {
      amount = 0;
      for (const part of parts) {
        const one = find(row, words, part.category, part.amount);
        if (one && (!found || one.kind === found.kind)) { found ??= one; amount += part.amount; }
      }
      if (!found) amount = told.amount;
    } else found = find(row, words, classified.category, told.amount);
    const put = (): void => {
      const kind = isKind(say) ? say : found?.kind;
      if (!kind || (kind === "rrsp" ? day < saved.from : !inside)) return;
      const sure = found?.kind === kind && found.sure;
      if (!groups.has(kind)) groups.set(kind, []);
      const line: TaxLine = { txn, who, day, amount: kind === "interest" ? amount : -amount, currency: told.currency, sure, counted: say === undefined ? sure : say !== "no" };
      groups.get(kind)!.push(line);
      placed.set(txn.id, { kind, line });
    };
    if (found && amount < 0) paidTo.set(fold(who), found);
    // (somebody's part of one of these, as of the rent of a home that is shared: off it, and counted where that is)
    if (classified.source === "back") {
      refunds.push(() => {
        const of = placed.get(txn.back!);
        if (of && inside) groups.get(of.kind)!.push({ txn, who: classified.merchant ?? writtenMerchant(whoOf(txn)), day, amount: -told.amount, currency: told.currency, sure: of.line.counted, counted: of.line.counted && say !== "no" });
      });
      continue;
    }
    // (money from somebody who was paid for one of these: nothing else files it)
    if (!found && told.amount > 0 && (classified.category === null || classified.category === "other-income")) refunds.push(() => { found = paidTo.get(fold(who)) ?? null; put(); });
    else put();
  }
  for (const late of refunds) late();
  for (const lines of groups.values()) lines.sort((a, b) => (a.day > b.day ? -1 : a.day < b.day ? 1 : 0));
  const out = TAX_KINDS.flatMap((kind): TaxGroup[] => {
    const lines = groups.get(kind);
    if (!lines) return [];
    const sums = new Map<string, number>(), yes = lines.filter((l) => l.counted);
    for (const l of yes) sums.set(l.currency, add(sums.get(l.currency) ?? 0, l.amount));
    return [{ kind, lines, sums: [...sums].map(([currency, amount]) => ({ currency, amount })), n: yes.length, offered: lines.length - yes.length }];
  });
  if (!out.length && !senders.size) return null;
  const of = (kind: TaxKind): TaxLine[] => out.find((g) => g.kind === kind)?.lines.filter((l) => l.counted && l.amount > 0) ?? [];
  for (const l of of("interest")) expect("T5", String(store.get(l.txn.account)?.name ?? ""), l.amount);
  for (const l of of("tuition")) expect("T2202", l.who);
  if (of("fhsa").length) expect("T4FHSA", "");
  if (of("rrsp").length) expect("rrsp", "");
  for (const l of of("donations")) expect("donations", l.who);
  for (const l of of("childcare")) expect("childcare", l.who);
  if (of("rent").length) expect("landlord", "");
  const order: readonly Slip["slip"][] = ["T4", "T4E", "T4A(P)", "T4A(OAS)", "T5", "T2202", "T4FHSA", "rrsp", "donations", "childcare", "landlord"];
  const slips = order.flatMap((slip): Slip[] => {
    const all = [...(senders.get(slip) ?? [])].filter(([, amount]) => slip !== "T5" || amount >= LEAST_SLIP).map(([who]) => who);
    return all.length ? [{ slip, from: all.filter((who) => who !== "") }] : [];
  });
  return { year, groups: out, slips, cover: coverOf(store, reachOf(store, today), today, from, to) };
}

/** The person's word on a line: in, or out. Saying what would be so anyway says nothing, and is not kept. */
export function countIt(store: Store, line: TaxLine, kind: TaxKind, yes: boolean): boolean {
  return store.change(line.txn.id, { tax: yes === line.sure ? undefined : yes ? kind : "no" }).ok;
}

const WORDS: Record<Lang, { header: string[]; total: string }> = {
  zh: { header: ["用途", "报税表行号", "日期", "商家", "账单上写的", "金额", "币种", "账户", "备注"], total: "合计" },
  en: { header: ["For", "Line of the return", "Date", "Merchant", "As the statement has it", "Amount", "Currency", "Account", "Note"], total: "Total" },
};
/** What is counted, as a table for whoever files the return: one row a line, and each kind's sum under its own. */
export function taxCsv(time: TaxTime, lang: Lang, name: (kind: TaxKind) => string, account: (id: string) => string): string {
  const words = WORDS[lang], rows = [words.header.map(textCell).join(",")];
  for (const { kind, lines, sums } of time.groups) {
    const row = (day: string, who: string, said: string, amount: number, currency: string, account: string, note: string): void => {
      rows.push([...[name(kind), TAX_LINE[kind], day, who, said].map(textCell), toDecimalString(amount, currency), ...[currency, account, note].map(textCell)].join(","));
    };
    const yes = lines.filter((l) => l.counted).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    for (const l of yes) row(l.day, l.who, l.txn.description, l.amount, l.currency, account(l.txn.account), l.txn.note ?? "");
    if (yes.length) for (const s of sums) row("", words.total, "", s.amount, s.currency, "", "");
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
export const taxName = (year: string): string => `moneylens-tax-${year}.csv`;
