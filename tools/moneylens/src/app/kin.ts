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
import type { Store } from "../vault/sync";
import { sameLayout } from "./layouts";
import { anyones, carriesOn, kindOfCsv, laidOut, readAs, savings, signOf, wordsOf } from "./whose";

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
type Node = { file?: Loose; account?: Account; bags: readonly Bag[] };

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
/** Could these lines be any savings account's? */
const puts = (bags: readonly Bag[]): boolean => bags.every((bag) => [...bag.keys()].every(anyones));
const alike = (a: readonly Bag[], b: readonly Bag[]): number => Math.max(0, ...a.flatMap((one) => b.map((other) => alikeOf(one, other))));

/** Two files' lines and balances: one account's, two accounts', or neither said. */
function between(a: ParsedStatement, b: ParsedStatement): Is {
  const days = [a, b].map(({ lines }) => lines.map((line) => line.posted).sort()), from = days.map((of) => of[0] ?? "").sort()[1]!, to = days.map((of) => of.at(-1) ?? "").sort()[0]!;
  const [mine, its] = [a, b].map(({ lines }) => lines.filter((line) => line.posted >= from && line.posted <= to)) as [ParsedStatement["lines"], ParsedStatement["lines"]];
  if (mine.length + its.length > 0 && from <= to) {
    const left = [...its];
    let shared = 0;
    for (const line of mine) {
      const at = left.findIndex((other) => other.amount === line.amount && Math.abs(dayNumber(other.posted) - dayNumber(line.posted)) <= SHIFTS);
      if (at >= 0) { left.splice(at, 1); shared++; }
    }
    const most = Math.max(mine.length, its.length);
    if (shared * 4 >= most * 3) return shared >= 3 || shared === a.lines.length || shared === b.lines.length ? "same" : "doubt";
    // (one line each that the other does not have is enough: both would have it)
    return (most > 1 && shared * 4 < most) || (!shared && mine.length > 0 && its.length > 0) ? "other" : "doubt";
  }
  const [first, then] = days[0]!.at(-1)! < days[1]![0]! ? [a, b] : [b, a], end = first.lines.map((line) => line.posted).sort().at(-1)!, start = then.lines.map((line) => line.posted).sort()[0]!;
  if (first.closing === undefined || then.opening === undefined) return null;
  if (carriesOn(then, { id: "", closing: first.closing, to: end })) return "same";
  return dayNumber(start) - dayNumber(end) <= NEXT && first.closing !== then.opening ? "doubt" : null;
}

const laidOutBy = (account: Account | undefined, layout: CsvLayout): CsvLayout | undefined => (account ? laidOut(account, layout) : undefined);

/** An account's lines, by the file that brought them; the last year's, which are enough. */
function filesOf(store: Store, account: Account): { description: string; memo?: string; amount: number }[][] {
  const by = new Map<unknown, { description: string; memo?: string; amount: number }[]>();
  for (const line of store.list("txn")) if (line.account === account.id && line.importId !== undefined) by.set(line.importId, [...(by.get(line.importId) ?? []), line as unknown as { description: string; amount: number }]);
  return [...by.values()].slice(-12);
}

/** Which of these files belong together, by their keys. Only files of one currency that name no account are asked about. */
export function kinOf(store: Store, files: readonly Loose[]): Map<number, Kin> {
  const kin = new Map<number, Kin>(), open = (store.list("account") as unknown as (Account & { mergedInto?: unknown })[]).filter((account) => !account.closed && !account.mergedInto && !account.wallet);
  const left = files.filter((file) => file.statement.lines.length > 0);
  while (left.length) {
    const { layout, statement: { account: { currency } } } = left[0]!, of = left.filter((file) => sameLayout(file.layout, layout) && file.statement.account.currency === currency);
    for (const file of of) left.splice(left.indexOf(file), 1);
    const held = open.filter((account) => account.currency === currency && laidOut(account, layout));
    if (of.length + held.length < 2) continue;
    // What one file leaves open another says: each is read as an account's own layout reads it, or as the first of them that
    // leaves nothing open. (A card's file can count the other way from a bank account's.)
    const opened = (file: Loose): boolean => file.statement.warnings.some((warning) => warning.endsWith("-guessed")), card = (file: Loose): boolean => !savings(file.statement) && kindOfCsv(file.statement) === "credit";
    const settled = (as: boolean): CsvLayout | undefined => laidOutBy(held.find((account) => (account.kind === "credit") === as), layout) ?? of.find((file) => card(file) === as && !opened(file))?.layout;
    const kept = settled(false) ?? settled(true) ?? of[0]!.layout;
    const read = new Map(of.map((file) => [file.key, readAs(file.statement, file.layout, kept)]));
    const nodes: Node[] = [...held.map((account): Node => ({ account, bags: filesOf(store, account).map(bagOf) })), ...of.map((file): Node => ({ file, bags: [bagOf(read.get(file.key)!.lines)] }))];
    const is = nodes.map((a, i) => nodes.map((b, j): Is => {
      if (j <= i) return null;
      if (a.account && b.account) return "other";
      if (a.account && b.file) { const sign = signOf(store, readAs(b.file.statement, b.file.layout, laidOut(a.account, layout)!), a.account); return sign.is === "unlike" || (sign.is === null && sign.gap) ? "doubt" : sign.is; }
      return between(read.get(a.file!.key)!, read.get(b.file!.key)!);
    }));
    const rel = (i: number, j: number): Is => (i < j ? is[i]![j]! : is[j]![i]!);
    // (two savings accounts whose interest is about the same: nothing in their files tells one's from the other's)
    const paid = nodes.map((node) => (puts(node.bags) ? node.bags.flatMap((bag) => [...bag].flatMap(([words, amounts]) => (INTEREST.test(words) ? amounts : []))) : []));
    const twins = is.some((row, i) => row.some((one, j) => one === "other" && paid[i]!.some((a) => paid[j]!.some((b) => near(a, b) > 0.4))));
    const groups = nodes.map((node, i) => ({ of: [i], bags: node.bags }));
    /** The groups' relation: what any two of theirs are, "other" before all else. */
    const both = (a: number[], b: number[]): Is => { const all = a.flatMap((i) => b.map((j) => rel(i, j))); return all.includes("other") ? "other" : all.includes("same") ? "same" : all.includes("doubt") ? "doubt" : null; };
    const join = (a: number, b: number): void => {
      groups[a] = { of: [...groups[a]!.of, ...groups[b]!.of], bags: [...groups[a]!.bags, ...groups[b]!.bags] };
      groups.splice(b, 1);
    };
    for (let a = 0; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++) if (both(groups[a]!.of, groups[b]!.of) === "same") { join(a, b); b = a; }
    for (;;) {
      let best: { a: number; b: number; like: number } | null = null;
      const table = groups.map((one, a) => groups.map((other, b) => (a < b ? { is: both(one.of, other.of), like: alike(one.bags, other.bags) } : null))), at = (a: number, b: number) => (a < b ? table[a]![b]! : table[b]![a]!);
      for (let a = 0; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++) {
        const { is: known, like } = at(a, b);
        const any = puts(groups[a]!.bags) && puts(groups[b]!.bags), clearly = any ? SAVINGS.clearly : CLEARLY;
        if (known !== null || (any && twins) || like < (any ? SAVINGS.like : LIKE) || (best && like <= best.like)) continue;
        // (another account's that would do nearly as well, for either of the two)
        const rival = groups.some((_, c) => c !== a && c !== b && ((at(b, c).is === "other" && at(a, c).is === null && at(a, c).like * clearly > like) || (at(a, c).is === "other" && at(b, c).is === null && at(b, c).like * clearly > like)));
        if (!rival) best = { a, b, like };
      }
      if (!best) break;
      join(best.a, best.b);
    }
    const crowd = is.some((row) => row.includes("other"));
    for (const group of groups) {
      const keys = group.of.flatMap((i) => (nodes[i]!.file ? [nodes[i]!.file!.key] : [])), account = group.of.map((i) => nodes[i]!.account).find((one) => one);
      for (const key of keys) {
        const file = of.find((one) => one.key === key)!, sure = opened(file) ? settled(card(file)) : undefined;
        kin.set(key, { group: Math.min(...keys), crowd, ...(account ? { account: account.id } : {}), ...(sure ? { layout: sure } : {}) });
      }
    }
  }
  return kin;
}
