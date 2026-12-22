/**
 * What a key on the price tool's keypad does to the number being typed. No browser in here
 * (tests/price.test.ts). A number is kept as the text typed: "3.99", "12×355" (a multipack, as it is
 * printed on the box).
 */
export type Key = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | ".99" | "×" | "back" | "clear";

/** What a field takes: digits in all, digits after the point, and whether it can be a multipack. */
export type Room = { digits: number; decimals: number; times?: boolean };
export const PRICE_ROOM: Room = { digits: 8, decimals: 3 };
export const SIZE_ROOM: Room = { digits: 7, decimals: 3, times: true };

/**
 * `fresh`: the field was only just picked, so its number is still marked: a digit starts a new one, as it
 * does in a calculator, and ⌫ takes the last digit off the old one.
 */
export function press(text: string, key: Key, room: Room, fresh = false): string {
  if (key === "clear") return "";
  if (key === "back") return text.slice(0, -1);
  if (key === "×") return room.times && /\d$/.test(text) && !text.includes("×") ? `${text}×` : text;
  // a price that is a round number gets its 99 cents, and one with cents gets others
  if (key === ".99") {
    const whole = fresh ? text.split(".")[0] : text.split(".")[0] || "0";
    return whole === "" ? "0.99" : `${whole}.99`;
  }
  const from = fresh ? "" : text;
  const at = from.lastIndexOf("×") + 1;
  const head = from.slice(0, at);
  const last = from.slice(at);
  if (key === ".") return last.includes(".") || !room.decimals ? from : `${head}${last || "0"}.`;
  const [, after] = last.split(".");
  if (after !== undefined && after.length >= room.decimals) return from;
  if (last.replace(".", "").length >= room.digits) return from;
  return `${head}${last === "0" ? "" : last}${key}`;
}

/** The key a real keyboard's key stands for, or null when it isn't one of ours. */
export function keyOf(e: { key: string }): Key | null {
  const k = e.key;
  if (/^[0-9]$/.test(k)) return k as Key;
  if (k === "." || k === "," || k === "。") return ".";
  if (k === "x" || k === "X" || k === "*" || k === "×") return "×";
  if (k === "Backspace") return "back";
  if (k === "Delete") return "clear";
  return null;
}

/** A number as it is read, not as it is being typed: no point or × left hanging, no zeros in front. */
export function settled(text: string): string {
  return text
    .split("×")
    .map((x) => x.replace(/^0+(?=\d)/, "").replace(/\.$/, ""))
    .filter((x, i) => i === 0 || x !== "")
    .join("×");
}
