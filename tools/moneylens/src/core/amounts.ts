/**
 * Amounts as text: read off a statement or out of a field, and written for a file (money.ts has the rules they keep to).
 * Only the screens and the workers that read or write one load this; the first screen does without.
 */
import { exponentOf, isMinor } from "./money";

/** How a file writes its numbers. `decimal` is the mark before the cents: "." (1,234.56, the default) or "," (1 234,56, as French-language exports do). */
export type AmountStyle = { decimal?: "." | "," };

/**
 * An amount as a statement prints it, in smallest units; null for anything that isn't exactly one
 * amount. Read: "1,234.56", "-1,234.56", "+12", "(1,234.56)", "1,234.56-", "$1,234.56",
 * "CA$12.50", "12.50 CAD", ".5", and with `decimal: ","` "1 234,56 $". Digits past the currency's
 * own places are taken only when they are zeros ("12.3400"). A currency written next to the amount
 * has to be `currency`: "US$5.00" or "5.00 USD" on a CAD account is refused, not read as CAD. "CR"
 * and "DR" are not read here: what they mean depends on the statement, so its own parser decides.
 */
export function parseAmount(text: string, currency = "CAD", style: AmountStyle = {}): number | null {
  if (typeof text !== "string" || text.length > 40) return null;
  // (a minus sign as typeset, and the spaces French exports group thousands with)
  let s = text.replace(/[\u2212\u2012\u2013]/g, "-").replace(/[\u00a0\u202f\u2009]/g, " ").trim();
  let negative = false;
  let signs = 0;
  const bracketed = /^\((.*)\)$/.exec(s);
  if (bracketed) {
    negative = true;
    signs++;
    s = bracketed[1]!.trim();
  }
  // the currency, before or after: "$", "CA$", "US$", or the three-letter code
  const stripCurrency = (): boolean => {
    const dollar = /^([A-Z]{0,3})\s?\$\s*/.exec(s);
    if (dollar) {
      if (!currency.startsWith(dollar[1]!)) return false;
      s = s.slice(dollar[0].length);
    }
    s = s.replace(/\s*\$$/, "").trim();
    // (yuan and yen share a sign; "元" after the figure is yuan)
    const yuan = /^[¥￥]\s*|\s*元$/.exec(s);
    if (yuan) {
      if (currency !== "CNY" && (currency !== "JPY" || yuan[0].includes("元"))) return false;
      s = s.replace(/^[¥￥]\s*/, "").replace(/\s*元$/, "");
    }
    const code = /^([A-Z]{3})\s+/.exec(s) ?? /\s+([A-Z]{3})$/.exec(s);
    if (code) {
      if (code[1] !== currency) return false;
      s = (code.index === 0 ? s.slice(code[0].length) : s.slice(0, code.index)).trim();
    }
    return true;
  };
  if (!stripCurrency()) return null;
  if (/^[+-]/.test(s)) {
    if (s[0] === "-") negative = true;
    signs++;
    s = s.slice(1).trim();
    // "-$5.00": the sign came before the currency
    if (!stripCurrency()) return null;
  }
  if (s.endsWith("-")) {
    negative = true;
    signs++;
    s = s.slice(0, -1).trim();
  }
  if (signs > 1) return null;
  const point = style.decimal ?? ".";
  const shape = point === "." ? /^(\d{1,3}(?:[, ]\d{3})+|\d*)(?:\.(\d+))?$/ : /^(\d{1,3}(?:[ .]\d{3})+|\d*)(?:,(\d+))?$/;
  const m = shape.exec(s);
  if (!m) return null;
  const whole = (m[1] ?? "").replace(/[^\d]/g, "");
  let cents = m[2] ?? "";
  if (!whole && !cents) return null;
  const places = exponentOf(currency);
  if (cents.length > places) {
    if (/[^0]/.test(cents.slice(places))) return null;
    cents = cents.slice(0, places);
  }
  cents = cents.padEnd(places, "0");
  const digits = (whole + cents).replace(/^0+(?=\d)/, "");
  if (digits.length > 14) return null;
  const value = Number(digits);
  if (!isMinor(value)) return null;
  return negative && value !== 0 ? -value : value;
}

/** An amount as plain text for a file: "-1234.56" (no grouping, a point, the currency's own places). */
export function toDecimalString(minor: number, currency = "CAD"): string {
  if (!Number.isSafeInteger(minor)) throw new RangeError("money: not a whole amount");
  const places = exponentOf(currency);
  const digits = String(Math.abs(minor)).padStart(places + 1, "0");
  const whole = places ? digits.slice(0, -places) : digits;
  return `${minor < 0 ? "-" : ""}${whole}${places ? `.${digits.slice(-places)}` : ""}`;
}
