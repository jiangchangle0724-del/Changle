// Phone numbers. A buyer signs nothing: the number is how the merchant reaches them, and its last
// four digits, with the order's code, are how the buyer finds the order again.
import { typedDigits } from "./text";

/** The area codes most people here have: eleven digits that begin 1 604 are a number of ours with its 1 before it, and no mobile in China. */
export const HERE = "604|778|236|672|250|403|587|825|780|416|647|437|905|514|438";
/** A mobile in China, without its country: eleven digits, 138 0013 8000. (Kept with its 86 since 2027.) */
const CHINA = new RegExp(String.raw`^1(?!(?:${HERE})\d{7}$)[3-9]\d{9}$`);
/** What's pressed once somebody answers: "ext 12", "x12", "转8". It's no part of the number. */
const INSIDE = /(?:[,;#x]|ext(?:ension)?\.?|分机号?|转)\s*:?\s*\d{1,6}\s*$/i;

/** The digits of a phone number as typed, or null when there are too few or too many to be one. */
export function phoneDigits(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const text = input.normalize("NFKC");
  const own = typedDigits(text.replace(INSIDE, ""));
  const digits = (own.length < 10 ? typedDigits(text) : own).replace(/^00(?=86\d{11}$)/, "");
  if (digits.length < 10 || digits.length > 15) return null;
  if (!/^1[3-9]\d{9}$/.test(digits)) return digits;
  // in threes and fours, as it's written there, or a number nobody has here; "+1 360 555 0100" says whose it is
  if (/^\D*1\d\d[-. ]?\d{4}[-. ]\d{4}\b/.test(text) || !/^1\d{3}[2-9]/.test(digits)) return `86${digits}`;
  return !CHINA.test(digits) ? digits : /^\D*(?:\+1|1[-. (])/.test(text) ? digits.slice(1) : `86${digits}`;
}

/** One buyer however the number was typed (with or without a country code): its last ten digits. */
export const phoneKey = (digits: string): string => digits.slice(-10);

/** The last four digits. */
export const tailOf = (digits: string): string => digits.slice(-4);

export const TAIL_RE = /^\d{4}$/;
/** …as they're typed: no more than four; of a whole number pasted there, its own last four. */
export function typedTail(text: string): string {
  const whole = phoneDigits(text);
  return whole ? tailOf(whole) : typedDigits(text).slice(0, 4);
}

/** With its country before it, as it's dialled from anywhere. */
export const dialled = (digits: string): string => `+${digits.length === 10 ? 1 : CHINA.test(digits) ? 86 : ""}${digits}`;

/** A phone number as people write one here: 604-555-0188, +1 604-555-0188; one in China as it's written there, +86 138-0013-8000; anything else as its digits. */
export function phoneText(digits: string): string {
  const local = (ten: string) => `${ten.slice(0, 3)}-${ten.slice(3, 6)}-${ten.slice(6)}`;
  if (digits.length === 10) return local(digits);
  const china = /^\+86(1\d\d)(\d{4})(\d{4})$/.exec(dialled(digits));
  if (china) return `+86 ${china.slice(1).join("-")}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+1 ${local(digits.slice(1))}`;
  return `+${digits}`;
}
