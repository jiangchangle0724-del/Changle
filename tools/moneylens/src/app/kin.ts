/**
 * Files chosen together that name no account and are laid out alike: which of them are one account's. A bank's exports
 * of a chequing and a savings account look the same, and half a year of both is twelve files. The person is to say of
 * each account once whose it is, not of each file; and no file may go into the other account.
 *
 * What is told apart are the files, and the accounts kept from files laid out so. Two of them are one account's where
 * they share the lines or the balances of the days both cover, or one carries on from the other; two accounts' where
 * those days have other lines (whose.ts, `signOf`; here for two files, `between`). The rest goes by the wording: what is
 * likest is put together first, as long as nothing in it is known to be another account's, and only where no other
 * account's would do nearly as well. What stays by itself is asked about by itself.
 */
import { dayNumber } from "../core/dates";
import type { Account, CsvLayout, ParsedStatement } from "../core/model";
import { anyones, savings, wordsOf } from "../core/kinds";
import type { Store } from "../vault/sync";
import { sameLayout } from "./layouts";
import { carriesOn, heldBy, kindOfCsv, laidOut, readAs, signOf, type Held } from "./whose";

/** A file of those chosen, by its key in the list. */
export type Loose = { key: number; statement: ParsedStatement; layout: CsvLayout };
/**
 * `group`: the same number for the files that are one account's. `account`: that account, where the vault has it.
 * `crowd`: these files, and the accounts laid out so, are of two accounts at least, so that the layout by itself says nothing.
 * `layout`: the same layout as another of them settles it, for a file that by itself leaves open which way its money went
 * or which number is the day.
 */
export type Kin = { group: number; account?: string; crowd: boolean; layout?: CsvLayout };

/** How alike two files need to be, and how many times as much as with another account's; of savings accounts, which say so little, more. */
const LIKE = 0.3, CLEARLY = 1.8, SAVINGS = { like: 0.6, clearly: 3 };
/** The days two exports of one account can differ in for one line; and those between two files that lie next to each other. */
const SHIFTS = 3, NEXT = 6;

type Is = "same" | "other" | "doubt" | null;
/** A file's lines by their wording: the amounts of each. */
type Bag = ReadonlyMap<string, readonly number[]>;
/** `bags`: one for a file; for an account one for each file it has. */
type Node = { file?: Loose; laid?: Laid; account?: Account; bags: readonly Bag[] };

function bagOf(lines: readonly { description: string; memo?: string; amount: number }[]): Bag {
  const bag = new Map<string, number[]>();
  for (const line of lines) {
    const words = wordsOf(line), amounts = bag.get(words);
    if (amounts) amounts.push(line.amount);
    else bag.set(words, [line.amount]);
  }
  return bag;
}

/** A round sum is put by from many an account. */
const ROUND = 5_000;
const INTEREST = /interest|interet|利息/;
/** How near two sums of interest are, from 1 (the same) to 0 (one is twice the other): on the same savings it changes little from month to month. */
const near = (a: number, b: number): number => (a > 0 && b > 0 ? Math.max(0, 1 - Math.abs(Math.log(a / b)) / Math.LN2) : a === b ? 1 : 0);

/**
 * How alike two files are, from 0 to 1: the lines worded the same in both, of all there are; and the more so where the
 * amounts are the same again (a bill, pay, what is put by each month). Of money put in and interest, which any savings
 * account has, the wording says little, and what came each time says most.
 */
function alikeOf(a: Bag, b: Bag): number {
  let same = 0, all = 0;
  for (const words of new Set([...a.keys(), ...b.keys()])) {
    const mine = a.get(words) ?? [], left = [...(b.get(words) ?? [])], few = Math.min(mine.length, left.length), many = Math.max(mine.length, left.length), any = anyones(words), paid = any && INTEREST.test(words);
    let again = 0, apart = any ? many * (paid ? 1 : 0.25) : 0;
    for (const amount of mine) {
      const by = left.map((other) => (paid ? near(amount, other) : other === amount ? (any && amount % ROUND === 0 ? 0.25 : 1) : 0)), most = Math.max(0, ...by);
      if (!most) continue;
      left.splice(by.indexOf(most), 1);
      again += most;
      if (any) apart -= paid ? most : 0.25;
    }
    same += few * (any ? 0.25 : 1) + again;
    all += many * (any ? 0.25 : 1) + again + apart;
  }
  return all ? same / all : 0;
}
/** A file as `between` compares it: its lines, the first of its days and the last. */
type Laid = { statement: ParsedStatement; from: string; to: string };
const laid = (statement: ParsedStatement): Laid => { const days = statement.lines.map((line) => line.posted).sort(); return { statement, from: days[0]!, to: days.at(-1)! }; };

/** Two files' lines and balances: one account's, two accounts', or neither said. */
function between(a: Laid, b: Laid): Is {
  const from = a.from > b.from ? a.from : b.from, to = a.to < b.to ? a.to : b.to;
  if (from <= to) {
    const [mine, its] = [a, b].map((one) => one.statement.lines.filter((line) => line.posted >= from && line.posted <= to)) as [ParsedStatement["lines"], ParsedStatement["lines"]], left = [...its];
    let shared = 0;
    for (const line of mine) {
      const at = left.findIndex((other) => other.amount === line.amount && Math.abs(dayNumber(other.posted) - dayNumber(line.posted)) <= SHIFTS);
      if (at >= 0) { left.splice(at, 1); shared++; }
    }
    const most = Math.max(mine.length, its.length);
    if (most > 0 && shared * 4 >= most * 3) return shared >= 3 || shared === a.statement.lines.length || shared === b.statement.lines.length ? "same" : "doubt";
    // (a line each that the other does not have is enough: both would have both)
    return (most > 1 && shared * 4 < most) || Math.min(mine.length, its.length) > shared ? "other" : "doubt";
  }
  const [first, then] = a.to < b.from ? [a, b] : [b, a], { closing } = first.statement, { opening } = then.statement;
  if (closing === undefined || opening === undefined) return null;
  if (carriesOn(then.statement, { id: "", closing, to: first.to })) return "same";
  return dayNumber(then.from) - dayNumber(first.to) <= NEXT && closing !== opening ? "doubt" : null;
}

/** The files an account has, as bags: the last year's, which are enough. */
function bagsOf(held: Held): Bag[] {
  const by = new Map<string, Held["lines"][number][]>();
  for (const line of held.lines) {
    if (line.importId === undefined) continue;
    const at = by.get(line.importId);
    if (at) at.push(line);
    else by.set(line.importId, [line]);
  }
  return [...by.values()].slice(-12).map(bagOf);
}
/** Of two relations, the one that holds for all: that they are two accounts' before that they are one's. */
const ORDER: readonly Is[] = ["other", "same", "doubt", null];
const strongest = (a: Is, b: Is): Is => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))]!;

/** Which of these files belong together, by their keys. Only files of one currency that name no account are asked about. */
export function kinOf(store: Store, files: readonly Loose[]): Map<number, Kin> {
  const kin = new Map<number, Kin>(), left = files.filter((file) => file.statement.lines.length > 0);
  if (!left.length) return kin;
  const open = (store.list("account") as unknown as (Account & { mergedInto?: unknown })[]).filter((account) => !account.closed && !account.mergedInto && !account.wallet);
  while (left.length) {
    const { layout, statement: { account: { currency } } } = left[0]!, of = left.filter((file) => sameLayout(file.layout, layout) && file.statement.account.currency === currency);
    for (const file of of) left.splice(left.indexOf(file), 1);
    const held = open.filter((account) => account.currency === currency && laidOut(account, layout));
    if (of.length + held.length < 2) continue;
    // What one file leaves open another says: each is read as an account's own layout reads it, or as the first of them that
    // leaves nothing open. (A card's file can count the other way from a bank account's.)
    const opened = (file: Loose): boolean => file.statement.warnings.some((warning) => warning.endsWith("-guessed")), card = (file: Loose): boolean => !savings(file.statement) && kindOfCsv(file.statement) === "credit";
    const settled = (as: boolean): CsvLayout | undefined => {
      const account = held.find((one) => (one.kind === "credit") === as);
      return account ? laidOut(account, layout) : of.find((file) => card(file) === as && !opened(file))?.layout;
    };
    const kept = settled(false) ?? settled(true) ?? of[0]!.layout;
    const nodes: Node[] = [...held.map((account): Node => ({ account, bags: bagsOf(heldBy(store, account)) })), ...of.map((file): Node => { const its = laid(readAs(file.statement, file.layout, kept)); return { file, laid: its, bags: [bagOf(its.statement.lines)] }; })];
    // what any two of them are to each other, and how alike
    const is = nodes.map(() => nodes.map((): Is => null)), like = nodes.map(() => nodes.map(() => 0));
    nodes.forEach((a, i) => nodes.forEach((b, j) => {
      if (j <= i) return;
      if (a.account && b.account) is[i]![j] = "other";
      else if (a.account) {
        const { statement, layout: read } = b.file!, sign = signOf(heldBy(store, a.account), readAs(statement, read, laidOut(a.account, layout)!));
        is[i]![j] = sign.is === "unlike" || (sign.is === null && sign.gap) ? "doubt" : sign.is;
      } else is[i]![j] = between(a.laid!, b.laid!);
      is[j]![i] = is[i]![j]!;
      like[i]![j] = like[j]![i] = is[i]![j] === "other" ? 0 : Math.max(0, ...a.bags.flatMap((one) => b.bags.map((other) => alikeOf(one, other))));
    }));
    const crowd = is.some((row) => row.includes("other"));
    // (two savings accounts whose interest is about the same: nothing in their files tells one's from the other's)
    const any = nodes.map((node) => node.bags.every((bag) => [...bag.keys()].every(anyones))), paid = nodes.map((node, i) => (any[i] ? node.bags.flatMap((bag) => [...bag].flatMap(([words, amounts]) => (INTEREST.test(words) ? amounts : []))) : []));
    const twins = is.some((row, i) => row.some((one, j) => one === "other" && paid[i]!.some((a) => paid[j]!.some((b) => near(a, b) > 0.4))));
    // put together, each group under the place of its first
    const groups = new Map(nodes.map((_, i) => [i, [i]]));
    const join = (a: number, b: number): void => {
      groups.set(a, [...groups.get(a)!, ...groups.get(b)!]);
      groups.delete(b);
      any[a] = any[a]! && any[b]!;
      for (const c of groups.keys()) if (c !== a) {
        is[a]![c] = is[c]![a] = strongest(is[a]![c]!, is[b]![c]!);
        like[a]![c] = like[c]![a] = Math.max(like[a]![c]!, like[b]![c]!);
      }
    };
    /** The two groups that are the surest to be one's: those that are known to be; then the likeliest that no other account's group comes near. */
    const next = (): [number, number] | null => {
      const all = [...groups.keys()], two = all.flatMap((a) => all.filter((b) => b > a).map((b): [number, number] => [a, b]));
      const known = two.find(([a, b]) => is[a]![b] === "same");
      if (known) return known;
      let best: { two: [number, number]; like: number } | null = null;
      for (const [a, b] of two) {
        const how = like[a]![b]!, both = any[a]! && any[b]!, clearly = both ? SAVINGS.clearly : CLEARLY;
        if (is[a]![b] !== null || (both && twins) || how < (both ? SAVINGS.like : LIKE) || (best && how <= best.like)) continue;
        const rival = all.some((c) => c !== a && c !== b && ((is[b]![c] === "other" && is[a]![c] === null && like[a]![c]! * clearly > how) || (is[a]![c] === "other" && is[b]![c] === null && like[b]![c]! * clearly > how)));
        if (!rival) best = { two: [a, b], like: how };
      }
      return best && best.two;
    };
    for (let two = next(); two; two = next()) join(...two);
    for (const group of groups.values()) {
      const keys = group.flatMap((i) => (nodes[i]!.file ? [nodes[i]!.file!.key] : [])), account = group.map((i) => nodes[i]!.account).find((one) => one);
      for (const key of keys) {
        const file = of.find((one) => one.key === key)!, sure = opened(file) ? settled(card(file)) : undefined;
        kin.set(key, { group: Math.min(...keys), crowd, ...(account ? { account: account.id } : {}), ...(sure ? { layout: sure } : {}) });
      }
    }
  }
  return kin;
}
