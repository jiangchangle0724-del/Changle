import type { Lang } from "../../i18n";
import { CURRENCY_BY_CODE, type Code } from "../money";

const formats = new Map<string, Intl.NumberFormat>();
const format = (key: string, o: Intl.NumberFormatOptions) => {
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.NumberFormat("en-CA", o)));
  return f;
};
/** An amount with its currency's own decimals: 1,465.18, or 15,872 yen (nobody counts the cents of a billion) */
export const money = (v: number, code: Code) => {
  const d = Math.abs(v) < 1e9 ? CURRENCY_BY_CODE[code].decimals : 0;
  return Number.isFinite(v) ? format(`m${d}`, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) : "";
};
/** A rate: five figures of it */
export const rateText = (v: number) => format("r", { maximumSignificantDigits: 5 }).format(v);

/** A big amount as it's said: 465.2 万, 1.2 亿; 1.23 million. "" when it isn't big. */
export function saidAs(v: number, lang: Lang) {
  const f = (n: number) => format("s", { maximumSignificantDigits: 4 }).format(n);
  if (lang === "zh") return v >= 1e8 ? `${f(v / 1e8)} 亿` : v >= 1e4 ? `${f(v / 1e4)} 万` : "";
  return v >= 1e9 ? `${f(v / 1e9)} billion` : v >= 1e6 ? `${f(v / 1e6)} million` : "";
}
export const nameOf = (code: Code, lang: Lang) => CURRENCY_BY_CODE[code][lang];
