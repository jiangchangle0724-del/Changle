import { fold, tidy } from "./text";

// Display only. Never use this name for matching, rules, exports or stored records.
const PREFIX = /^(?:(?:SQ|TST|PAYPAL|PP|IC|SP|DD|CKO|ZTL|IN|FS)\s*\*\s*|DD\s*\/\s*)/i;
const PROVINCES = ["BC", "AB", "SK", "MB", "ON", "QC", "NB", "NS", "PE", "NL", "YT", "NT", "NU"];
const CITIES = [
  "Vancouver", "North Vancouver", "West Vancouver", "Burnaby", "Richmond", "Surrey", "Coquitlam", "Port Coquitlam",
  "Port Moody", "New Westminster", "Delta", "Langley", "Abbotsford", "Maple Ridge", "Pitt Meadows", "White Rock",
  "Chilliwack", "Mission", "Squamish", "Whistler", "Victoria", "Nanaimo", "Kelowna", "Kamloops", "Toronto",
  "Calgary", "Edmonton", "Montreal", "Ottawa",
  // (a card's slip has room for thirteen letters of it: "NEW WESTMINST")
].map(fold).flatMap((city) => (city.length > 13 ? [city, city.slice(0, 13)] : [city]));
const PLACES = [...PROVINCES, "CA", "CAN", "CANADA", ...CITIES].sort((a, b) => b.length - a.length);
// (some banks run the province into the city, or the country into the province: "VANCOUVERBC", "BCCA")
const PLACE = new RegExp(`^(.+?)\\s+(?:(?:${CITIES.join("|")})(?:${PROVINCES.join("|")})?|(?:${PROVINCES.join("|")})(?:CAN?)?|CA|CAN|CANADA)$`, "i");
const COUNTRY = new RegExp(` (${PROVINCES.join("|")})CAN?$`);
const KEPT = new Set("BC CA US USA TD RBC BMO CIBC HSBC IGA KFC ATM PC TV UBC SFU BCAA ICBC CRA GST HST PST YVR IKEA".split(" "));
const SMALL = new Set(["OF", "THE", "AND", "DE", "LA"]), HAN = /\p{Script=Han}/u;
const edges = (name: string): string => name.replace(/^[-*,/.\s]+|[-*,/.\s]+$/g, "");

function titleWord(word: string, index: number): string {
  if (word.includes("&") || KEPT.has(word)) return word;
  // (letters run together with Chinese: a few are the shop's own way of writing itself, 「KTV」 or 「A 店」; more are a name)
  if (HAN.test(word)) return word.replace(/[A-Z]{5,}/g, (name) => name[0] + name.slice(1).toLowerCase());
  if (index > 0 && SMALL.has(word)) return word.toLowerCase();
  const lower = word.toLowerCase();
  // A domain keeps just its first letter capital; apostrophes, hyphens and slashes have their own casing ("C/C").
  if (word.includes(".")) return lower.replace(/\p{L}/u, (letter) => letter.toUpperCase());
  return lower.split(/([-/])/).map((part) => part
    .replace(/^[^\p{L}\p{N}]*\p{L}/u, (letter) => letter.toUpperCase())
    .replace(/^(\p{L}')\p{L}/u, (start) => start.slice(0, -1) + start.slice(-1).toUpperCase())
    .replace(/^Mc\p{L}/u, (start) => "Mc" + start.slice(2).toUpperCase())).join("");
}

/** Does the bank just repeat the displayed name? Keep references, payment prefixes and unknown tails visible. */
export function repeatsName(wording: string, name: string): boolean {
  const title = fold(name);
  const words = fold(wording.normalize("NFKC").replace(/#\s*\d+(?![\p{L}\p{N}])/gu, " "));
  if (!title) return false;
  if (words === title) return true;
  if (!words.startsWith(title + " ")) return false;
  const tail = ` ${words.slice(title.length + 1)}`.replace(/ (?:CAN|CANADA)$/, "").replace(COUNTRY, " $1").trim();
  if (PROVINCES.includes(tail) || CITIES.includes(tail)) return true;
  // Some statements run the province straight into the city. Never guess that e.g. REFUND BC is a place.
  return PROVINCES.includes(tail.slice(-2)) && CITIES.includes(tail.slice(0, -2).trimEnd());
}

/** A short, readable fallback title. */
export function tidyName(wording: string): string {
  const original = tidy(wording);
  let name = original.replace(PREFIX, "")
    .replace(/#\s*\d+\b/g, " ")
    .replace(/\b(?:STORE|NO\.?)\s+\d+\b/gi, " ")
    // (a number with Chinese around it says something, 「第3分店」, and so does a card's as Alipay and WeChat write it, 「模型银行(4417)」)
    .replace(/[\p{L}\p{N}]+/gu, (word, at: number, all: string) => HAN.test(word) || (HAN.test(all) && /^[(（]\d{4}[)）]/.test(all.slice(at - 1))) ? word.replace(/\d{6,}/, " ") : word.length >= 4 && /\p{N}/u.test(word) ? " " : word)
    .replace(/[(（]\s*[)）]/g, " ")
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
