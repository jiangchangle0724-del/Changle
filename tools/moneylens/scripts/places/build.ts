/**
 * Makes `src/app/places.bin`, the directory of local shops (src/core/places.ts), from what cities publish (sources.ts).
 * By hand, once or twice a year:
 *
 *   npx tsx scripts/places/build.ts [a folder to keep what was downloaded in]
 *
 * Only names that the app cannot file by itself go in: its own list (dictionary.ts) and the words that say what a place
 * is (placewords.ts) come first. Where two lists say two things of one name, what most of them say counts, if it is
 * two thirds of them or more; otherwise the name is left out. It prints how often two cities' lists agree, which is the
 * nearest there is to knowing how often one of them is right.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DICTIONARY } from "../../src/app/dictionary";
import { HINTS } from "../../src/app/hints";
import { WORDS } from "../../src/app/placewords";
import { CATEGORIES, classify, type Book } from "../../src/core/classify";
import { beginningOf, KINDS, markOf, namesIn, packedPlaces, PARTS, plainName, SHORTEST } from "../../src/core/places";
import { fold } from "../../src/core/text";
import { SOURCES, type Row } from "./sources";

const TOWN: Record<Row["part"], string> = { BC: "VANCOUVER BC", AB: "CALGARY AB", ON: "TORONTO ON" };
const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY, words: WORDS, hints: HINTS };
const printed = (name: string): string => name.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase();

/** What a list says in place of a name, and words that are no one shop's. */
const NO_NAME = /^(?:unknown|vacant|n\/?a|none|tba|tbd|various|no name|coming soon|under construction|former|for lease)\b|\bunknown\b|^\d{5,}|^(?:b\.?c\.?|alberta|ontario|canada) (?:ltd|inc)/i;
const COMMON = new Set("MARKET STORE SHOP KITCHEN CAFE FOOD FOODS PLAZA STUDIO VENUE OFFICE SERVICE SERVICES CANADA PAYMENT PURCHASE DEPOSIT TRANSFER INTEREST CASH BANK CREDIT DEBIT INSURANCE RENT LOAN FEES REFUND ONLINE MOBILE PARKING GARAGE HOTEL CLINIC RETAIL GENERAL INTERNATIONAL ENTERPRISES HOLDINGS".split(" "));

/** The names that a sign or a licence gives: without a shop's number, what stands in brackets, and the part of town after a dash. */
export function signs(raw: string): string[] {
  const whole = raw.replace(/\([^)]*\)?/g, " ").replace(/\b(?:dba|d\.b\.a\.?|o\/a|t\/a)\b/gi, "/").replace(/(?:\b(?:store|unit|shop|lot|no)\.?\s*)?#\s*[\w-]+|\b(?:store|unit|no)\.?\s*\d+\w*/gi, " ");
  return [...new Set(whole.split("/").flatMap((part) => { const name = part.replace(/\s+/g, " ").trim(), before = name.replace(/\s+[-–—@|]\s.*$/, "").trim(); return before.length > 3 ? [name, before] : [name]; }))].filter((n) => n.length > 2);
}
/** What a restaurant's sign says after its name, and a slip often does not: "KOSOO KOREAN RESTAURANT" pays as KOSOO. */
const AFTER = new Set(("RESTAURANT RESTAURANTS RESTO CAFE COFFEE BAR PUB GRILL BISTRO KITCHEN EATERY BAKERY DINER LOUNGE TAVERN CUISINE HOUSE ROOM FOOD FOODS EXPRESS SUSHI PIZZA PIZZERIA NOODLE NOODLES RAMEN BBQ SEAFOOD " +
  "DELI CANTINA TRATTORIA PATISSERIE BUFFET CATERING TAKEOUT KOREAN JAPANESE CHINESE INDIAN THAI VIETNAMESE MEXICAN ITALIAN GREEK PERSIAN LEBANESE TURKISH FRENCH MALAYSIAN FILIPINO ASIAN AND FAMILY FINE DINING CHOP STEAK TEA DESSERT DESSERTS " +
  "VANCOUVER TORONTO CALGARY EDMONTON VICTORIA KELOWNA BURNABY").split(" "));
/** A name without those, where enough of it is left to be somebody's: two words, or one that is long (and then only a guess). */
export function shorter(words: readonly string[]): { words: string[]; sure: boolean } | null {
  let end = words.length;
  while (end > 0 && (AFTER.has(words[end - 1]!) || /^(?:LTD|INC|CO|CORP|LIMITED)$/.test(words[end - 1]!))) end--;
  const left = words.slice(0, end), own = left.filter((w) => w !== "THE" && w !== "AND" && w.length > 1);
  return end === words.length || !own.length || (own.length === 1 && own[0]!.length < 5) ? null : { words: left, sure: own.length > 1 };
}

async function rowsOf(keep: string | undefined): Promise<Row[]> {
  const rows: Row[] = [];
  for (const s of SOURCES) {
    const at = keep && `${keep}/${s.from.replace(/\W+/g, "-")}.json`;
    const got = at && existsSync(at) ? (JSON.parse(readFileSync(at, "utf8")) as Row[]) : await s.rows();
    if (at && !existsSync(at)) writeFileSync(at, JSON.stringify(got));
    console.log(`${s.from}: ${got.length} of a kind that is told`);
    rows.push(...got);
  }
  return rows;
}

/** `cut`: no city has the name so, but longer. */
type Said = { name: string; cut: boolean; votes: Map<string, { sure: number; maybe: number; parts: number; from: Set<string> }> };
/** Every name, by how it is compared, with what each list says it is. */
export function tally(rows: readonly Row[]): Map<string, Said> {
  const all = new Map<string, Said>(), seen = new Set<string>();
  const vote = (name: string, cut: boolean, r: Row, as?: string): void => {
    const plain = as ?? plainName(fold(printed(name)).split(" ").filter(Boolean));
    if (plain.length < SHORTEST || !/\D{3}/.test(plain) || COMMON.has(plain)) return;
    const once = `${plain}|${r.from}|${r.kind}|${r.part}`;
    if (seen.has(once)) return;
    seen.add(once);
    let said = all.get(plain);
    if (!said) all.set(plain, (said = { name, cut, votes: new Map() }));
    said.cut &&= cut;
    const v = said.votes.get(r.kind) ?? { sure: 0, maybe: 0, parts: 0, from: new Set() };
    said.votes.set(r.kind, v);
    v[r.sure ? "sure" : "maybe"]++;
    v.parts |= 1 << PARTS.indexOf(r.part);
    v.from.add(r.from);
  };
  for (const r of rows) {
    // (and a doctor's own name is nobody's shop)
    if (NO_NAME.test(r.name) || (r.kind === "health" && /^drs?\b/i.test(r.name))) continue;
    for (const name of signs(r.name)) {
      vote(name, false, r);
      const plain = plainName(fold(printed(name)).split(" ").filter(Boolean)), begins = beginningOf(plain);
      if (begins && begins.length <= plain.length) vote(name, true, r, begins);
      const less = r.kind === "dining" ? shorter(fold(printed(name)).split(" ").filter(Boolean)) : null;
      if (less) vote(less.words.join(" "), true, { ...r, sure: r.sure && less.sure });
    }
  }
  return all;
}
/** What most of the lists say a name is, and where; nothing where they are of two minds. Of the beginning that several names share, all but a few. */
export function told({ votes }: Said, most = 2 / 3): { kind: string; sure: boolean; parts: number } | null {
  const ranked = [...votes].map(([kind, v]) => ({ kind, ...v, weight: v.sure * 2 + v.maybe })).sort((a, b) => b.weight - a.weight), [first] = ranked, all = ranked.reduce((n, v) => n + v.weight, 0);
  return first && first.weight >= all * most ? { kind: first.kind, sure: first.sure > 0, parts: first.parts } : null;
}

async function main(): Promise<void> {
  const keep = process.argv[2];
  if (keep) mkdirSync(keep, { recursive: true });
  const names = tally(await rowsOf(keep)), groups = new Map<string, { kind: string; parts: number; sure: boolean; marks: Set<number> }>();
  const counts = { names: names.size, known: 0, twoMinds: 0, noName: 0, kept: 0 }, by: Record<string, number> = {}, kept: { name: string; kind: string; sure: boolean }[] = [];
  const agree: Record<string, { both: number; same: number }> = {};
  for (const [plain, said] of names) {
    const line = { account: "a", amount: -1234, description: `${printed(said.name)} ${TOWN.BC}` };
    if (classify(line, book).category !== null) { counts.known++; continue; }
    // (as it will be looked up: a name that is only a place, or how money moves, never is)
    const tried = namesIn(line).names;
    if (!(plain.startsWith("~") ? tried.length && beginningOf(plainName(tried.at(-1)!)) === plain : tried.some((w) => plainName(w) === plain))) { counts.noName++; continue; }
    const surely = [...said.votes].filter(([, v]) => v.sure);
    if (!said.cut && new Set(surely.flatMap(([, v]) => [...v.from])).size > 1) { const a = (agree[surely[0]![0]] ??= { both: 0, same: 0 }); a.both++; if (surely.length === 1) a.same++; }
    const is = told(said, plain.startsWith("~") ? 0.9 : undefined);
    if (!is) { counts.twoMinds++; continue; }
    const key = `${is.kind} ${is.parts} ${is.sure}`, group = groups.get(key) ?? { ...is, marks: new Set<number>() };
    groups.set(key, group);
    group.marks.add(markOf(plain));
    counts.kept++; by[`${is.kind}${is.sure ? "" : "?"}`] = (by[`${is.kind}${is.sure ? "" : "?"}`] ?? 0) + 1;
    if (!said.cut) kept.push({ name: said.name, kind: is.kind, sure: is.sure });
  }
  // (a number that two names share is nobody's)
  const often = new Map<number, number>();
  for (const g of groups.values()) for (const m of g.marks) often.set(m, (often.get(m) ?? 0) + 1);
  const file = packedPlaces([...groups.values()].sort((a, b) => KINDS.indexOf(a.kind as (typeof KINDS)[number]) - KINDS.indexOf(b.kind as (typeof KINDS)[number]) || a.parts - b.parts || Number(b.sure) - Number(a.sure))
    .map((g) => ({ ...g, marks: [...g.marks].filter((m) => often.get(m) === 1).sort((a, b) => a - b) })).filter((g) => g.marks.length));
  writeFileSync(new URL("../../src/app/places.bin", import.meta.url), file);
  if (keep) writeFileSync(`${keep}/kept.tsv`, kept.map((k) => `${k.name}\t${k.kind}\t${k.sure ? "sure" : "maybe"}`).join("\n"));
  console.log(counts, by, `${[...often.values()].filter((n) => n > 1).length} shared`, `${file.length} bytes`);
  console.log("two lists of one name, and how often they say the same:", Object.fromEntries(Object.entries(agree).map(([k, a]) => [k, `${a.same} of ${a.both}`])));
}
if (process.argv[1]?.endsWith("build.ts")) await main();
