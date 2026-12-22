/**
 * What the tools' own keypad types: an amount, or a few added up and multiplied (12.99 + 3 × 2).
 * Nothing browser-only in here; tests/money.test.ts runs it.
 */
import { MAX_DIGITS } from "./money";

export type Key = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "00" | "." | "+" | "×" | "back" | "clear";

/** the most amounts in one sum */
const MOST = 9;
/** the most a sum may come to: a thousand trillion, which still fits on a note */
export const TOP = 1e15;
const isOp = (c: string | undefined) => c === "+" || c === "×";

/** What a sum comes to: × before +, a sign still waiting for its number left out. NaN never comes out. */
export function sumOf(text: string): number {
  const plain = text.replace(/[+×]+$/, "");
  if (!plain) return 0;
  return plain.split("+").reduce((sum, part) => sum + part.split("×").reduce((p, n) => p * (Number(n) || 0), 1), 0);
}

/** The text after a key. `fresh`: the number on show isn't typed yet, so a digit starts a new one (a sign goes on with it). */
export function pressKey(text: string, key: Key, { fresh = false, decimals = 2, digits = MAX_DIGITS, ops = true }: { fresh?: boolean; decimals?: number; digits?: number; ops?: boolean } = {}): string {
  if (key === "clear") return "";
  if (key === "back") return text.slice(0, -1);
  if (key === "+" || key === "×") {
    if (!ops || !text) return text;
    if (isOp(text[text.length - 1])) return text.slice(0, -1) + key;
    if (text.split(/[+×]/).length >= MOST) return text;
    return text.replace(/\.$/, "") + key;
  }
  const from = fresh ? "" : text;
  const cut = Math.max(from.lastIndexOf("+"), from.lastIndexOf("×")) + 1;
  const [head, last] = [from.slice(0, cut), from.slice(cut)];
  if (key === ".") return !decimals || last.includes(".") ? from : `${head}${last || "0"}.`;
  let now = last;
  for (const d of key) {
    const point = now.indexOf(".");
    if (point >= 0 && now.length - point > decimals) break;
    if (now.replace(".", "").length >= digits) break;
    now = now === "0" ? d : now + d;
  }
  const next = head + (now === "00" ? "0" : now);
  return sumOf(next) > TOP ? text : next;
}

/** A sum as it's read: 1,299 + 35.5 × 2 */
export function prettySum(text: string): string {
  return text
    .split(/([+×])/)
    .map((part) => {
      if (isOp(part)) return ` ${part} `;
      const [whole, rest] = part.split(".");
      return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (rest === undefined ? "" : `.${rest}`);
    })
    .join("")
    .trimEnd();
}

/** The physical key for each of ours. */
export function keyOf(e: { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }): Key | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  if (/^[0-9.]$/.test(e.key)) return e.key as Key;
  return ({ "+": "+", "*": "×", x: "×", X: "×", "×": "×", ",": ".", "。": ".", Backspace: "back", Delete: "clear", Escape: "clear" } as Record<string, Key | undefined>)[e.key] ?? null;
}
