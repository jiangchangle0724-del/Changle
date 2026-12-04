import { tidy } from "./text";

// Display only. Never use this name for matching, rules, exports or stored records.
const PREFIX = /^(?:(?:SQ|TST|PAYPAL|PP|IC|SP|DD|CKO|ZTL|IN|FS)\s*\*\s*|DD\s*\/\s*)/i;
const PLACES = [
  "BC", "AB", "SK", "MB", "ON", "QC", "NB", "NS", "PE", "NL", "YT", "NT", "NU", "CA", "CAN", "CANADA",
  "Vancouver", "North Vancouver", "West Vancouver", "Burnaby", "Richmond", "Surrey", "Coquitlam", "Port Coquitlam",
  "Port Moody", "New Westminster", "Delta", "Langley", "Abbotsford", "Maple Ridge", "Pitt Meadows", "White Rock",
  "Chilliwack", "Mission", "Squamish", "Whistler", "Victoria", "Nanaimo", "Kelowna", "Kamloops", "Toronto",
  "Calgary", "Edmonton", "Montreal", "Ottawa",
].sort((a, b) => b.length - a.length);
const PLACE = new RegExp(`^(.+?)\\s+(?:${PLACES.join("|")})$`, "i");
const KEPT = new Set("BC CA US USA TD RBC BMO CIBC HSBC IGA KFC ATM PC TV UBC SFU BCAA ICBC CRA GST HST PST YVR IKEA".split(" "));
const SMALL = new Set(["OF", "THE", "AND", "DE", "LA"]);
const edges = (name: string): string => name.replace(/^[-*,/.\s]+|[-*,/.\s]+$/g, "");

function titleWord(word: string, index: number): string {
  if (word.includes("&") || KEPT.has(word)) return word;
  if (index > 0 && SMALL.has(word)) return word.toLowerCase();
  const lower = word.toLowerCase();
  // A domain keeps just its first letter capital; apostrophes and hyphens have their own casing.
  if (word.includes(".")) return lower.replace(/\p{L}/u, (letter) => letter.toUpperCase());
  return lower.split("-").map((part) => part
    .replace(/^\p{L}/u, (letter) => letter.toUpperCase())
    .replace(/^(\p{L}')\p{L}/u, (start) => start.slice(0, -1) + start.slice(-1).toUpperCase())
    .replace(/^Mc\p{L}/u, (start) => "Mc" + start.slice(2).toUpperCase())).join("-");
}

/** A short, readable fallback title, with the bank's wording still shown separately. */
export function tidyName(wording: string): string {
  const original = tidy(wording);
  let name = original.replace(PREFIX, "")
    .replace(/#\s*\d+\b/g, " ")
    .replace(/\b(?:STORE|NO\.?)\s+\d+\b/gi, " ")
    .replace(/[\p{L}\p{N}]+/gu, (word) => word.length >= 4 && /\p{N}/u.test(word) ? " " : word)
    .replace(/\s+/g, " ").trim();
  // Longest places first, so North Vancouver loses both words; leave a name made only of a place.
  for (;;) {
    const end = edges(name);
    if (PLACES.some((place) => place.toUpperCase() === end.toUpperCase())) break;
    const match = PLACE.exec(end);
    if (!match) break;
    // (a place that belongs to the name stays: after "of", "the", "and", "de" or "la", as in Bank of Montreal and City
    // of Vancouver, or when all that would be left is one short word, as in Air Canada)
    const left = edges(match[1]!);
    const words = left.split(" ");
    if (SMALL.has(words.at(-1)!.toUpperCase()) || (words.length === 1 && left.length <= 3 && !left.includes("&") && !KEPT.has(left.toUpperCase()))) break;
    name = match[1]!;
  }
  name = edges(name);
  if (!/\p{Ll}/u.test(original)) name = name.split(" ").map(titleWord).join(" ");
  name = edges(name).replace(/\s+/g, " ");
  return (name.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 2 || name.length > original.length ? original : name;
}
