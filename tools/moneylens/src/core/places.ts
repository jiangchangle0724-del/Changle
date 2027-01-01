/**
 * What kind of place a name is, for the shops that the app's own list has not (src/app/dictionary.ts): restaurants,
 * shops, garages and clinics, from what cities in Canada publish of the businesses they license (scripts/places). What
 * the app downloads holds no names: for each there is one number (`markOf`), in groups that are of one kind and one
 * part of the country. A line is looked up by all of its name and nothing less, so "NOOK VANCOUVER BC" is the
 * restaurant, and "NOOK AND CRANNY STORAGE" is not. It is done on the device; nothing is asked of anyone.
 *
 * The file: a byte for its form (1), a byte for how many groups, then for each group its category (a byte, its place in
 * `KINDS`), its parts of the country (a byte, one bit for each of `PARTS`), whether it is sure (a byte: 0 is a guess
 * that the person is asked about), how many numbers it has (three bytes) and how many low bits of each step between
 * them are written out (a byte). Then, bit by bit, the steps from one number of a group to the next, smallest first:
 * what is above the low bits as so many ones and a zero, and the low bits after it (Rice's code).
 */
import { namedIn, onlyPlace, onlyWhere, PROVINCE, whoOf, type Classifiable } from "./classify";
import { isMove, said } from "./how";

/** The categories that a list tells, in the order that the file counts them in. */
export const KINDS = ["dining", "shopping", "groceries", "transport", "health", "travel", "entertainment", "education"] as const;
export const PARTS = ["BC", "AB", "ON"] as const;
/** A name of fewer letters is anybody's. */
export const SHORTEST = 4;
/**
 * A slip has room for some twenty letters of a name, less what the processor puts before it ("SQ *"), and cuts the rest:
 * of a longer name its first letters are kept too, by a number of their own.
 */
const BEGINS = 13;
/** ("LITTLE MOUNTAIN MUSIC SCHOOL" is not the shop called Little Mountain Gifts.) */
const OTHERWISE = /^(?:SCHOOL|COLLEGE|UNIVERSITY|ACADEMY|INSTITUTE|MUSIC|DANCE|CHURCH|TEMPLE|MOSQUE|SOCIETY|ASSOCIATION|FOUNDATION|CLUB|LEGION|HOSPITAL|CLINIC|MEDICAL|DENTAL|HEALTH|THERAPY|ARENA|STADIUM|MUSEUM|GALLERY|LIBRARY|AIRPORT|CASINO|COMMUNITY|RECREATION|THEATRES?|CINEMAS?|BALLROOM|GOLF|HOTEL|INN|SUITES|RESORT|LODGE|MOTEL|DAYCARE|PRESCHOOL|CHILDCARE|STORAGE|MOVING|MOVERS|REALTY|PROPERTIES|STRATA|INSURANCE|NOTARY|LAW|ACCOUNTING|VET|VETERINARY|ANIMAL|PET|PETS|SALON|SPA|HAIR|NAILS?|BARBERS?|BEAUTY|PARKING|PARKADE)$/;
export const beginningOf = (plain: string): string | undefined => (plain.length >= BEGINS ? `~${plain.slice(0, BEGINS)}` : undefined);
/** A number has so many bits. Of fifty thousand names, two are then the same number once or so. */
const BITS = 30;

/** What is paid through these is bought on a website more often than in a shop on a street ("PAYPAL *NERO"). */
const ONLINE = /^\W*(?:PAYPAL|PP|GOOGLE|APPLE)\b/i;
/** And these are the tills of shops and restaurants. */
const TILL = /^\W*(?:SQ|TST)\b/i;

/**
 * What they say of the shop that a line names: the kind of place, and whether that is sure. Nothing of money that was
 * sent to someone, who has only a name; and money that comes in is what its payer is only on a card (`card`), as a
 * purchase given back.
 */
export type Places = (t: Classifiable, card: boolean) => { kind: string; sure: boolean; by: string } | undefined;

/**
 * What the shop of a line may be called, the longest first: all that the line names, then that without the words at its
 * end that say only where it is; and the province it says it is in, or "US" for a line from across the border. Nothing
 * where it names only a place.
 */
export function namesIn(t: { description: string; memo?: string }): { names: string[][]; part?: string } {
  const words = namedIn(whoOf(t)), names: string[][] = [], last = words.length > 1 ? words.at(-1)! : "";
  let part = PROVINCE.find((p) => words.slice(1).some((w, i, rest) => i >= rest.length - 2 && (w === p || w === `${p}CA`)));
  // ("CA" is Canada after a city of ours, and California after any other)
  if (!part && (/^(?:WA|OR|NY|USA)$/.test(last) || (last === "CA" && ![2, 3].some((n) => onlyPlace(words.slice(-n)))))) part = "US";
  for (let n = words.length; n > 0 && onlyWhere(words.slice(n)); n--) if (!onlyWhere(words.slice(0, n)) && !onlyPlace(words.slice(0, n))) names.push(words.slice(0, n));
  return { names, ...(part ? { part } : {}) };
}

/** What a company's name ends with, and a shop's sign does not. */
const COMPANY = new Set(["LTD", "LIMITED", "INC", "INCORPORATED", "CORP", "CORPORATION", "CO", "COMPANY", "ULC", "LTEE", "LP", "LLP"]);
/** A name as it is compared: its words (folded) run together, without "THE" before it, "AND", and what a company's ends with. "The Salt & Straw Co." and "SALT AND STRAW" are one. */
export function plainName(words: readonly string[]): string {
  let from = 0, to = words.length;
  if (to > 1 && words[0] === "THE") from = 1;
  while (to > from + 1 && COMPANY.has(words[to - 1]!)) to--;
  return words.slice(from, to).filter((w) => w !== "AND").join("");
}

/** A name's number. */
export function markOf(plain: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < plain.length; i++) h = Math.imul(h ^ plain.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> (32 - BITS);
}

/** The file, taken apart. Throws for one that is of another form, or that ends too soon. */
export function placesOf(bytes: Uint8Array): Places {
  if (bytes[0] !== 1) throw new Error("places: another form");
  const heads: { kind: string; parts: number; sure: boolean; n: number; low: number }[] = [];
  let at = 2;
  for (let g = 0; g < bytes[1]!; g++, at += 7) heads.push({ kind: KINDS[bytes[at]!] ?? "", parts: bytes[at + 1]!, sure: bytes[at + 2] === 1, n: bytes[at + 3]! * 65536 + bytes[at + 4]! * 256 + bytes[at + 5]!, low: bytes[at + 6]! });
  const all = heads.reduce((n, h) => n + h.n, 0), found = new Float64Array(all);
  let bit = at * 8, end = bytes.length * 8, i = 0;
  const next = (): number => {
    if (bit >= end) throw new Error("places: too short");
    const b = (bytes[bit >> 3]! >> (7 - (bit & 7))) & 1;
    bit++;
    return b;
  };
  heads.forEach(({ n, low }, g) => {
    let last = -1;
    for (let k = 0; k < n; k++) {
      let step = 0;
      while (next()) step++;
      for (let b = 0; b < low; b++) step = step * 2 + next();
      last += step + 1;
      // (the number and its group in one, so that one list is put in order)
      found[i++] = last * 256 + g;
    }
  });
  found.sort();
  const marks = new Uint32Array(all), of = new Uint8Array(all);
  found.forEach((x, k) => { marks[k] = Math.floor(x / 256); of[k] = x % 256; });
  return (t, card) => {
    if ((t.amount > 0 && !card) || isMove(said(t.description).how)) return undefined;
    const { names, part } = namesIn(t);
    // (one word, and nothing that says where it is: a person's name, a website's, or a shop's)
    const unsure = ONLINE.test(t.description) || (names.length === 1 && names[0]!.length === 1 && !TILL.test(t.description));
    const bit = part ? PARTS.indexOf(part as (typeof PARTS)[number]) : -1;
    // (a province that no city here is in: another shop of the same name, as far as anybody knows)
    if (part && bit < 0) return undefined;
    const find = (name: string | undefined, words: readonly string[]) => {
      if (name === undefined) return undefined;
      const mark = markOf(name);
      let from = 0, to = marks.length;
      while (from < to) { const mid = (from + to) >> 1; if (marks[mid]! < mark) from = mid + 1; else to = mid; }
      const head = marks[from] === mark ? heads[of[from]!]! : undefined;
      return head && (!part || head.parts & (1 << bit)) ? { kind: head.kind, sure: head.sure && !unsure, by: words.join(" ") } : undefined;
    };
    const plain = names.map(plainName).map((name) => (name.length < SHORTEST ? undefined : name));
    for (let i = 0; i < names.length; i++) { const found = find(plain[i], names[i]!); if (found) return found; }
    // (cut short: the name without where it is)
    const last = names.length - 1;
    return last < 0 || plain[last] === undefined || names[last]!.some((w) => OTHERWISE.test(w)) ? undefined : find(beginningOf(plain[last]!), names[last]!);
  };
}

/** The file of these numbers: `placesOf` turned round. Each group's numbers are in order, each of them once. */
export function packedPlaces(groups: readonly { kind: string; parts: number; sure: boolean; marks: readonly number[] }[]): Uint8Array {
  const out: number[] = [1, groups.length], bits: number[] = [];
  for (const { kind, parts, sure, marks } of groups) {
    const low = Math.max(0, Math.floor(Math.log2((2 ** BITS / Math.max(1, marks.length)) * Math.LN2)));
    out.push(KINDS.indexOf(kind as (typeof KINDS)[number]), parts, sure ? 1 : 0, marks.length >> 16, (marks.length >> 8) & 255, marks.length & 255, low);
    let last = -1;
    for (const mark of marks) {
      const step = mark - last - 1;
      if (step < 0) throw new Error("places: out of order");
      for (let k = Math.floor(step / 2 ** low); k > 0; k--) bits.push(1);
      bits.push(0);
      for (let b = low - 1; b >= 0; b--) bits.push(Math.floor(step / 2 ** b) % 2);
      last = mark;
    }
  }
  while (bits.length % 8) bits.push(0);
  for (let k = 0; k < bits.length; k += 8) out.push(bits.slice(k, k + 8).reduce((n, b) => n * 2 + b, 0));
  return Uint8Array.from(out);
}
