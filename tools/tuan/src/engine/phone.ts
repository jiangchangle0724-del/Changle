// Phone numbers. A buyer signs nothing: the number is how the merchant reaches them, and its last
// four digits, with the order's code, are how the buyer finds the order again.
import { typedDigits } from "./text";

/** The digits of a phone number as typed, or null when there are too few or too many to be one. */
export function phoneDigits(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const digits = typedDigits(input);
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/** One buyer however the number was typed (with or without a country code): its last ten digits. */
export const phoneKey = (digits: string): string => digits.slice(-10);

/** The last four digits. */
export const tailOf = (digits: string): string => digits.slice(-4);

export const TAIL_RE = /^\d{4}$/;
/** …as they're typed: no more than four; of a whole number pasted there, its own last four. */
export function typedTail(text: string): string {
  const digits = typedDigits(text);
  return digits.length >= 10 ? digits.slice(-4) : digits.slice(0, 4);
}

/** A phone number as people write one here: 604-555-0188, +1 604-555-0188; anything else as its digits. */
export function phoneText(digits: string): string {
  const local = (ten: string) => `${ten.slice(0, 3)}-${ten.slice(3, 6)}-${ten.slice(6)}`;
  if (digits.length === 10) return local(digits);
  if (digits.length === 11 && digits.startsWith("1")) return `+1 ${local(digits.slice(1))}`;
  return `+${digits}`;
}
