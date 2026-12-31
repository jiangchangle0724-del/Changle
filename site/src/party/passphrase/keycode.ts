/**
 * 底牌 as a link: with one phone in the middle of the table, the two captains scan a code and have the key on their own
 * phones, the way each of them has the card in front of them in the board game. All of it is in the code: nothing is
 * kept anywhere, nobody signs in, and it works the moment the page is open.
 *
 * In the link is who is behind each card, and which word it is by its place in the lists (data/passphrase.ts). Two phones
 * can have two versions of the site for a while, and then a place is another word: `sum`, of the words themselves, tells,
 * and the captain gets the colours alone, which are right whatever the words are.
 */
import { EXTRAS, PASS_WORDS } from "../../data/passphrase";
import { CARDS, type Owner, type Table, type Team } from "../../shared/passphrase/rules";

const VERSION = 2;
const OWNERS: Owner[] = ["red", "blue", "civil", "killer"];
/** (new lists go at the end, and new words at the end of a list: then a phone a version behind still finds the old ones) */
const LISTS = (["zh", "en"] as const).flatMap((l) => (["all", ...EXTRAS] as const).map((p) => PASS_WORDS[l][p]));
const NIGHT = [PASS_WORDS.zh.night, PASS_WORDS.en.night];
/** the lists of a code from before there were packs (a phone on the table whose page has been open since) */
const FIRST_LISTS = [PASS_WORDS.zh.all, PASS_WORDS.zh.van, PASS_WORDS.en.all, PASS_WORDS.en.van];
/** how a word is written down: which list, and where in it */
const SIZES = { 1: [2, 10], 2: [4, 11] } as const;
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Twelve bits of what the words say. */
function sum(words: readonly string[]): number {
  let h = 7;
  for (const c of words.join("|")) h = (Math.imul(h, 31) + c.codePointAt(0)!) >>> 0;
  return (h ^ (h >>> 12) ^ (h >>> 24)) & 4095;
}

const placeOf = (word: string, lists: readonly (readonly string[])[]): [number, number] => {
  for (let l = 0; l < lists.length; l++) {
    const i = lists[l].indexOf(word);
    if (i >= 0) return [l, i];
  }
  return [0, 2047];
};

/** What a captain's phone knows. `words` null: this phone's lists are not that phone's. */
export type Key = { owners: Owner[]; words: string[] | null; first: Team; coop: boolean; night: boolean };

export function keyCode(t: Pick<Table, "words" | "key" | "coop" | "night">): string {
  const bits: number[] = [];
  const put = (n: number, size: number) => {
    for (let i = size - 1; i >= 0; i--) bits.push((n >> i) & 1);
  };
  put(VERSION, 3);
  put(t.coop ? 1 : 0, 1);
  put(t.night ? 1 : 0, 1);
  put(sum(t.words), 12);
  for (const o of t.key) put(OWNERS.indexOf(o), 2);
  for (const w of t.words) {
    const [l, i] = placeOf(w, t.night ? NIGHT : LISTS);
    put(l, SIZES[VERSION][0]);
    put(i, SIZES[VERSION][1]);
  }
  let out = "";
  for (let i = 0; i < bits.length; i += 6) out += ABC[parseInt(bits.slice(i, i + 6).join("").padEnd(6, "0"), 2)];
  return out;
}

/** The other way round. Null: that is no key (somebody's chat cut the link short, say). */
export function readKey(code: string): Key | null {
  const bits: number[] = [];
  for (const c of code) {
    const n = ABC.indexOf(c);
    if (n < 0) return null;
    for (let i = 5; i >= 0; i--) bits.push((n >> i) & 1);
  }
  let at = 0;
  const get = (size: number) => {
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 2 + (bits[at++] ?? 0);
    return n;
  };
  const version = get(3);
  if (version !== 1 && version !== 2) return null;
  const [list, place] = SIZES[version];
  const coop = get(1) === 1;
  const night = version === 2 && get(1) === 1;
  const says = get(12);
  if (bits.length < at + CARDS * (2 + list + place)) return null;
  const lists = version === 1 ? FIRST_LISTS : night ? NIGHT : LISTS;
  const owners = Array.from({ length: CARDS }, () => OWNERS[get(2)]);
  const words = Array.from({ length: CARDS }, () => {
    const from = lists[get(list)] ?? [];
    return from[get(place)] ?? "";
  });
  const count = (o: Owner) => owners.filter((x) => x === o).length;
  if (count("killer") !== 1 || Math.abs(count("red") - count("blue")) !== 1) return null;
  return { owners, words: words.every(Boolean) && sum(words) === says ? words : null, first: count("red") > count("blue") ? "red" : "blue", coop, night };
}

export const keyLink = (t: Pick<Table, "words" | "key" | "coop" | "night">, origin = "https://changle.ca") => `${origin}/g/passphrase/play?c=${keyCode(t)}&from=qr`;
