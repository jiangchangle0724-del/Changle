/**
 * Several statements brought in together (C80): a month's files chosen at once, a file with more than one account in
 * it, or everything that waits in the inbox. Each is read and previewed as one alone is (importing.ts, whose.ts,
 * ledger.ts). Those with nothing to ask go in with one press, oldest first, each made ready again just before it is
 * saved, on what the ones before it brought; one that leaves something open waits for the person to look at it.
 *
 * Nothing here reads a file, touches the page or the network (tests/batch.test.ts): a CSV's text is read again
 * through the reader it is given, which on the page is the readers' worker.
 */
import type { Account, AccountKind, CsvLayout, ParsedStatement } from "../core/model";
import type { PdfPage } from "../core/pdftext";
import type { Store } from "../vault/sync";
import { questionsOf, type Question } from "./answers";
import type { Reading, Refusal, Table } from "./importing";
import { accounts, storedTxns } from "./ledger";
import { preview, save, type Preview, type Saved } from "./incoming";
import { kinOf, type Kin } from "./kin";
import { sameLayout } from "./layouts";
import type { Whose } from "./whose";

/** The account a statement goes into: one the vault holds, or a new one to make (`maybe`: the ones held that it may be). */
export type Target = ({ held: Account & { layout?: unknown } } | { fresh: Omit<Account, "id">; maybe?: readonly Account[] }) & { because?: Whose["because"] };
export const kindOf = (target: Target): AccountKind => ("held" in target ? target.held.kind : target.fresh.kind);
export const currencyOf = (target: Target): string => ("held" in target ? target.held.currency : target.fresh.currency);
export const nameOf = (target: Target): string => ("held" in target ? target.held.name : target.fresh.name);

/** What the person says of an account that may be one they have (`askedOnce`), where it is not: a new one is made. */
export const NEW = "new";

/**
 * A statement as its file was first read: what it is made ready from each time, whatever was saved meanwhile. `into`: the
 * account the person said it is of, by its id, or `NEW`.
 */
export type Read = { from: "csv" | "ofx" | "pdf" | "shots"; statement: ParsedStatement; layout?: CsvLayout; text?: string; pages?: readonly PdfPage[]; into?: string };

/** A statement made ready: the account it goes into, and what saving it would do. */
export type Found = {
  read: Read;
  statement: ParsedStatement;
  layout?: CsvLayout;
  target: Target;
  shown: Preview;
  questions: Question[];
  /** A CSV file of an account the vault knows that could not be read again as that account's. */
  odd?: true;
  /** A file that names no account, for days the account it seems to be of has other lines for: perhaps another account's. */
  stray?: true;
  /** Asked to be saved with the others, and refused: opened and saved alone, it says why. */
  failed?: true;
};

/**
 * One of the statements being brought in. `drop`: the inbox's file it came in, which goes once all of it is in. `name`:
 * what the person's file is called, to tell them which one could not be read; it stays in the page's memory only.
 */
export type Item = { key: number; drop?: string; name?: string } & (
  | { at: "reading" }
  | { at: "refused"; why: Refusal }
  | { at: "unclear"; text: string; table: Table }
  | ({ at: "found" } & Found)
  | { at: "saved"; account: string; importId?: string; from?: string; to?: string; added: number; skipped: number; filled: number; noted?: string }
);
export type FoundItem = Item & { at: "found" };

/** Why a statement is looked at before it goes in: a question the file leaves, a guess, or something that does not agree. */
export type Look = "failed" | "asks" | "whose" | "guessed" | "mismatch" | "unread" | "doubt" | "likely";

/** Is it a new account that may be one the person has, which they have not said yet? */
const isAsked = (target: Target): target is Target & { fresh: Omit<Account, "id">; maybe?: readonly Account[] } => "fresh" in target && (target.because === "unsure" || target.because === "renewed");

export function lookOf(found: Found): Look | null {
  if (found.failed) return "failed";
  if (found.questions.length) return "asks";
  // (a new account is made for it only where it can be no other's: one more of the same is a bother to put right)
  if (found.stray || isAsked(found.target)) return "whose";
  // (a CSV file never says what kind of account it is: once the first of a new account's is looked at and saved, the
  // rest are found to be that account's, and go in together)
  if (found.odd || ("fresh" in found.target && (found.target.because === "guess" || (found.read.from === "csv" && !found.statement.account.wallet)))) return "guessed";
  if (found.statement.off) return "mismatch";
  if (found.shown.reconciliation.status === "mismatch") return "mismatch";
  // (lines nobody could read are none of the account's where the sums agree without them)
  if (found.statement.unread > 0 && found.shown.reconciliation.status !== "reconciled") return "unread";
  if (found.statement.warnings.includes("read-with-doubt")) return "doubt";
  return found.shown.counts.likely > 0 ? "likely" : null;
}

/** Everything in it is in the account already, and it says nothing more of what is. */
export const nothingNew = (found: Found): boolean => found.shown.counts.fresh === 0 && found.shown.counts.likely === 0 && found.shown.fills.length === 0 && found.shown.due === undefined;

/** One that can go in as it is, with the others. */
export const isPlain = (item: Item): item is FoundItem => item.at === "found" && !nothingNew(item) && lookOf(item) === null;

/** One the person has something to say of before it can go in. */
export const isOpen = (item: Item): boolean => item.at === "unclear" || (item.at === "found" && !nothingNew(item) && lookOf(item) !== null);

/** The first and the last day it covers: the statement's own, or its lines'. */
export function spanOf(statement: ParsedStatement): { from?: string; to?: string } {
  const days = statement.lines.map((line) => line.posted).sort();
  const from = statement.from ?? days[0], to = statement.to ?? days.at(-1);
  return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
}

/**
 * Whether a file that names no account may be another account's than the one it is laid out as: the account has lines
 * from other files on days inside it, and not one of its lines is among them. (Two accounts' exports from one bank look
 * the same, and brought in together the second would go into the account just made for the first; two exports of one
 * account that share days share those days' lines.)
 */
function isStray(store: Store, account: string, statement: ParsedStatement, shown: Preview): boolean {
  if (statement.account.last4 || shown.counts.exact > 0 || shown.counts.likely > 0) return false;
  const { from, to } = spanOf(statement);
  return from !== undefined && to !== undefined && storedTxns(store, account).some((t) => t.importId !== undefined && t.posted > from && t.posted < to);
}

/**
 * The question of a new account, where it can be asked once for all of its statements (`maybe`: those it may be): they
 * name one number, or there is one of them. (Those that name none stand together because their new account would have the
 * same name, and nothing else.)
 */
export function askedOnce(items: readonly Item[]): Target | null {
  const of = items.filter((item): item is FoundItem => item.at === "found"), target = of[0]?.target, last4 = of[0]?.statement.account.last4;
  if (!target || !isAsked(target)) return null;
  return of.length === 1 || (last4 && of.every((item) => item.statement.account.last4 === last4)) ? target : null;
}

/**
 * What is asked of one statement is asked of every one that names its number: a card's new number carries on from the old
 * one's last balance in its first month only, and the months after it wait for the same answer.
 */
export function alike(items: readonly Item[]): Item[] {
  const key = ({ statement: { account } }: Found): string => `${account.kind} ${account.currency} ${account.last4}`;
  const asked = new Map(items.flatMap((item) => (item.at === "found" && item.statement.account.last4 && isAsked(item.target) ? [[key(item), item.target] as const] : [])));
  return items.map((item) => {
    const as = item.at === "found" && "fresh" in item.target && item.target.because === "file" && item.read.into === undefined ? asked.get(key(item)) : undefined;
    return as && item.at === "found" ? { ...item, target: as } : item;
  });
}

/** `crowd`: it came with another account's files, laid out the same (kin.ts). */
type Suggest = (statement: ParsedStatement, layout?: CsvLayout, crowd?: boolean) => Target;
/**
 * The account it goes into: the one the person said, or the one its number, its layout or its balance says, or that of the
 * files it belongs with.
 */
function targetOf(store: Store, read: Read, suggest: Suggest, kin?: Kin): Target {
  const found = suggest(read.statement, read.layout, kin?.crowd), open = (id: string | undefined) => (id === undefined ? undefined : accounts(store).find((account) => account.id === id && !account.closed));
  if (read.into === NEW) return isAsked(found) ? { fresh: found.fresh, because: "file" } : found;
  const said = open(read.into), its = open(kin?.account);
  if (said) return { held: said };
  return its && !("held" in found && found.held.id === its.id) ? { held: its, because: "lines" } : found;
}
/** Those of a list's CSV files that say nothing of their account, and what they say of each other. */
const kinIn = (store: Store, items: readonly Item[]): Map<number, Kin> => kinOf(store, items.flatMap((item) =>
  (item.at === "found" && item.read.layout && item.read.into === undefined && !item.read.statement.account.last4 && !item.read.statement.account.wallet ? [{ key: item.key, statement: item.read.statement, layout: item.read.layout }] : [])));

/** New accounts' files that belong together are one new account's, and those of two accounts have two names ("Chequing 1", "Chequing 2"). */
function named(store: Store, items: readonly Item[], kin: ReadonlyMap<number, Kin>): Item[] {
  const all = new Map<number, Omit<Account, "id">>(), used = new Set(accounts(store).map((account) => account.name));
  const lines = (item: FoundItem): number => item.statement.lines.length, of = items.filter((item): item is FoundItem => item.at === "found" && "fresh" in item.target && kin.has(item.key));
  // (what kind of account it is goes by the file that has the most to say)
  for (const item of [...of].sort((a, b) => lines(b) - lines(a) || a.key - b.key)) {
    const { group } = kin.get(item.key)!, { fresh } = item.target as Target & { fresh: Omit<Account, "id"> };
    if (all.has(group)) continue;
    const stem = fresh.name.replace(/ \d+$/, "");
    let { name } = fresh;
    for (let n = Number(/ (\d+)$/.exec(name)?.[1] ?? 1); used.has(name); ) name = `${stem} ${++n}`;
    used.add(name);
    all.set(group, { ...fresh, name });
  }
  return items.map((item) => (item.at === "found" && "fresh" in item.target && kin.has(item.key) ? { ...item, target: { ...item.target, fresh: all.get(kin.get(item.key)!.group)! } } : item));
}
/** Does the name of a file say its account is in US dollars? A CSV hardly ever does itself; some banks, and people, call the file so. */
export const saysUsDollars = (name: string): boolean => /(?:^|[^a-z])(?:usd|us[ _-]?dollars?|us\$)(?![a-z])|美元|美金/i.test(name);

/** Reads a CSV file's text again: as this kind of account, in this currency, with this layout. */
type Again = (text: string, as: { kind: AccountKind; currency: string; layout?: CsvLayout }) => Promise<Reading>;

/**
 * Makes a statement ready for the vault as it stands now. A CSV file of an account the vault knows is read again as
 * that account's, with the layout kept for it, or as its kind where the file does not say (as a file alone is:
 * web/app/ui/Import.tsx, `took`). `kin`: what the files it came with say of it.
 */
export async function ready(store: Store, read: Read, suggest: Suggest, again: Again, kin?: Kin): Promise<Found> {
  const target = targetOf(store, read, suggest, kin);
  let { statement, layout } = read;
  let odd = false;
  if (read.from === "csv" && read.text !== undefined && "held" in target) {
    const { held, because } = target;
    // (found by its number or its balance, a file laid out another way, a bank's new export say, is read as itself)
    const kept = held.layout && (because === "layout" || (read.layout !== undefined && sameLayout(held.layout, read.layout))) ? (held.layout as CsvLayout) : undefined;
    if (kept || statement.account.kind !== held.kind) {
      const reading = await again(read.text, { kind: held.kind, currency: held.currency, ...(kept ? { layout: kept } : {}) });
      const all = reading.is === "read" ? reading.statements : [];
      const same = all.find((s) => s.account.last4 === read.statement.account.last4 && s.account.currency === read.statement.account.currency) ?? (all.length === 1 ? all[0] : undefined);
      if (same && reading.is === "read") statement = same, layout = reading.layout;
      else odd = true;
    }
  }
  // (what it leaves open, another of its bank's files that came with it says: read again as that one is)
  if ("fresh" in target && kin?.layout && read.text !== undefined && questionsOf(statement).length) {
    const reading = await again(read.text, { kind: target.fresh.kind, currency: target.fresh.currency, layout: kin.layout });
    if (reading.is === "read" && reading.statements.length === 1) statement = reading.statements[0]!, layout = reading.layout;
  }
  // (what a file does not say of its currency, its account does)
  statement = { ...statement, account: { ...statement.account, currency: currencyOf(target) } };
  // (a new account holds nothing: the preview is made for no account, so that no line is taken for one it already has)
  const shown = preview(store, statement, "held" in target ? target.held.id : "");
  const questions = read.pages || (layout && read.text !== undefined) ? questionsOf(statement) : [];
  const stray = "held" in target && read.from === "csv" && !statement.account.wallet && isStray(store, target.held.id, statement, shown);
  return { read, statement, target, shown, questions, ...(layout ? { layout } : {}), ...(odd ? { odd } : {}), ...(stray ? { stray } : {}) };
}

/** Saves one made ready, as the person sees it in the list. */
export const saveFound = (store: Store, found: Found): Saved =>
  save(store, found.shown, { account: "held" in found.target ? found.target.held.id : { name: found.target.fresh.name, kind: found.target.fresh.kind }, ...(found.layout ? { layout: found.layout } : {}) });

/** What saving it left in the list. */
export const savedItem = (item: Item, account: string, statement: ParsedStatement, { added, skipped, filled, importId, noted }: { added: number; skipped: number; filled: number; importId?: string; noted?: string }): Item =>
  ({ key: item.key, ...(item.drop ? { drop: item.drop } : {}), at: "saved", account, ...(importId ? { importId } : {}), ...spanOf(statement), added, skipped, filled, ...(noted ? { noted } : {}) });

/**
 * Saves every one that can go in as it is, oldest first, and makes the rest ready again. Each is made ready anew just
 * before it is saved: the one before it may have made its account, or brought lines it has too (then it waits to be
 * looked at). `here`: whether the screen is still there; once it is not, nothing more is saved.
 */
export async function saveTogether(store: Store, items: readonly Item[], suggest: Suggest, again: Again, here: () => boolean): Promise<{ items: Item[]; saved: FoundItem[] }> {
  const now = new Map(items.map((item) => [item.key, item])), kin = kinIn(store, items);
  const saved: FoundItem[] = [];
  const first = (item: FoundItem): string => spanOf(item.statement).from ?? "";
  const go = items.filter(isPlain).sort((a, b) => (first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : a.key - b.key));
  /** The accounts made on the way, by the names they had in the list. */
  const made = new Map<string, string>();
  for (const was of go) {
    if (!here()) break;
    let item: FoundItem = { ...was, ...(await ready(store, was.read, suggest, again, kin.get(was.key))) };
    // (shown as two new accounts, they are two: a member's number can be that of a chequing and of a savings account both)
    if (isAsked(item.target) && item.target.maybe?.every(({ id }) => made.has(id) && made.get(id) !== nameOf(was.target))) item = { ...was, ...(await ready(store, { ...was.read, into: NEW }, suggest, again)) };
    if (!here()) break;
    now.set(item.key, item);
    if (!isPlain(item)) continue;
    const done = saveFound(store, item);
    if (!done.ok) {
      now.set(item.key, { ...item, failed: true });
      continue;
    }
    if ("fresh" in item.target) made.set(done.account, nameOf(was.target));
    now.set(item.key, savedItem(item, done.account, item.statement, done));
    saved.push(item);
  }
  return { items: here() ? await readyAgain(store, [...now.values()], suggest, again) : [...now.values()], saved };
}

/** The ones not saved yet, made ready for the vault as it stands now, and by what they say of each other. */
export async function readyAgain(store: Store, items: readonly Item[], suggest: Suggest, again: Again): Promise<Item[]> {
  const out: Item[] = [], kin = kinIn(store, items);
  for (const item of items)
    out.push(item.at === "found" ? { key: item.key, ...(item.drop ? { drop: item.drop } : {}), ...(item.failed ? { failed: item.failed } : {}), at: "found", ...(await ready(store, item.read, suggest, again, kin.get(item.key))) } : item);
  return alike(named(store, out, kin));
}

/** The inbox's files all of whose statements are in the vault: they need not wait on the server any more. */
export function finishedDrops(items: readonly Item[]): string[] {
  const all = new Set(items.flatMap((item) => (item.drop ? [item.drop] : [])));
  for (const item of items) if (item.drop && !(item.at === "saved" || (item.at === "found" && nothingNew(item)))) all.delete(item.drop);
  return [...all];
}
