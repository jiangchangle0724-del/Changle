/**
 * What an automatic payment is for, as the statement itself says it.
 *
 * Every one of them carries a transaction type of Payments Canada's (Standard 007: payroll, insurance, mortgage…), the
 * same at every bank. Some print it as a pair of codes after the name, the English one and the French one in either
 * order ("CLOUDPEBBLE LTD PAY/PAY", "ASS/INS"); others print its description, with the name under it or in the next
 * column ("Insurance" over "Coastbird Life"). Either is surer than what the name usually is: a grocer's own staff are
 * paid by the grocer. A type that leaves the category open ("MSP/DIV", miscellaneous; "BPY/FAC", a bill; "RLS/LOY", a
 * flat or a car) says none, and its code is still no part of a name.
 */

/** For money that comes in; and for either way, where money back is less spent. */
const COMING: Record<string, string> = {
  pay: "PAY/PAY",
  benefits: "FED/FED PRO/PRO FPT/FPT CTC/CIE GST/TPS CPP/RPC OAS/SV EI/AE WVA/AAC VAC/ACC PFB/PFA ISB/PSR HSG/LOG EAA/AAE WCB/CST HRD/DRH",
  "other-income": "PEN/PEN ANN/REN DIV/DVD RIT/RIF LPP/PDL RIF/FRR PSS/PFP CFS/PFC FSP/ROF",
  interest: "INT/INT CSB/OEC",
};
const EITHER: Record<string, string> = {
  insurance: "INS/ASS AIP/RAA", health: "HDC/SDR", housing: "MTG/HYP", taxes: "TAX/TAX TXD/DIM", utilities: "IAP/PAI WBP/CE", gifts: "DON/DON",
  investing: "INV/PLA MTF/FMU SRP/RDC REP/REE RSP/RER CSP/PEC",
};
const OPEN = "MSP/DIV BPY/FAC RLS/LOY LNS/PRE FEE/FRA APY/PAA CCQ/CHP EXP/RDD AP/CC CMS/GES SL/ETU PHC/FAM OF/IA AGR/AGR EXT/EXT FTD/DTF BUS/ENT CBP/PFE";

type Type = { category?: string; coming?: boolean };
const TYPES = new Map<string, Type>();
const put = (codes: string, type: Type): void => {
  for (const code of codes.split(" ")) for (const written of [code, code.split("/").reverse().join("/")]) if (!TYPES.has(written)) TYPES.set(written, type);
};
for (const [category, codes] of Object.entries(COMING)) put(codes, { category, coming: true });
for (const [category, codes] of Object.entries(EITHER)) put(codes, { category });
put(OPEN, {});

/** The code a wording ends with, as it is printed; null when it ends with none. */
export function codeOf(wording: string): string | null {
  const code = /(?:^|[\s,])([A-Z]{2,3}\/[A-Z]{2,3})\s*$/i.exec(wording)?.[1]?.toUpperCase();
  return code && TYPES.has(code) ? code : null;
}

/** The standard's descriptions of the same types, as whole wordings: what is before the "payment" some add. */
const COMING_SAID: Record<string, RegExp> = {
  pay: /^(?:(?:SPECIAL|VACATION|OVERTIME|ADVANCED|COMMISSION|BONUS|ADJUSTMENT) )?PAYROLL$/,
  benefits: /^(?:FEDERAL|PROVINCIAL|(?:PROV|PROVINCIAL)(?: LOCAL)?(?: GVT| GOVERNMENT)|GOVERNMENT|CHILD TAX BENEFIT|INCOME SECURITY BENEFITS|PROVINCIAL FAMILY BENEFITS|HOUSING ALLOWANCE)$/,
  interest: /^INTEREST$/,
  "other-income": /^(?:(?:FEDERAL|PROVINCIAL|PRIVATE) )?PENSION$|^ANNUITY$|^(?:(?:COMMON|PREFERRED) )?DIVIDENDS?$|^RETIREMENT INCOME FUND$/,
};
const EITHER_SAID: Record<string, RegExp> = {
  insurance: /^(?:(?:LIFE|AUTO|PROPERTY|CASUALTY|MORTGAGE) )?INSURANCE$/,
  health: /^HEALTH DENTAL CLAIM(?: INSURANCE)?$/,
  housing: /^(?:RESIDENTIAL )?(?:MORTGAGE|RENT)$/,
  taxes: /^(?:(?:INCOME|SALES|SCHOOL|PROPERTY|WATER) )?TAX(?:ES)?$/,
  utilities: /^(?:TELEPHONE|HYDRO|CABLE|FUEL|UTILITY|WATER) BILL$|^INTERNET ACCESS$|^UTILITIES$/,
  transport: /^GASOLINE BILL$/,
  fees: /^INTEREST$/,
  gifts: /^DONATIONS?$/,
  investing: /^INVESTMENTS?$|^MUTUAL FUNDS$|^(?:SPOUSAL )?(?:R?RSP|RESP) CONTRIBUTIONS?$|^SAVINGS PLAN$/,
};

/** The category a line's own words give a payment of this size, with the words that do; null when they give none. `folded`: its description, folded. */
export function purposeOf(t: { description: string; memo?: string; amount: number }, folded: string): { category: string; by: string } | null {
  const code = codeOf(t.description) ?? (t.memo ? codeOf(t.memo) : null), type = code ? TYPES.get(code)! : undefined;
  if (type?.category && (!type.coming || t.amount > 0)) return { category: type.category, by: code! };
  const words = folded.replace(/(?: (?:PAYMENTS?|PMT|PYMT|DEPOSIT|DEP|\d+))+$/, "");
  for (const said of t.amount > 0 ? [COMING_SAID, EITHER_SAID] : [EITHER_SAID]) for (const category in said) if (said[category]!.test(words)) return { category, by: words };
  return null;
}
