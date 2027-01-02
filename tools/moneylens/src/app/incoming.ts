/**
 * The one way a statement gets into the vault (IMP-6).
 *
 * A statement is saved in two steps, because the person has to see it first:
 *
 * - `preview` changes nothing. It says which account the statement belongs to, whether its lines
 *   add up to its balances (ACC-2), which lines the account already holds (ACC-3), and what each
 *   new line would be filed under and why (CLS-1, CLS-2).
 * - `save` writes what the person confirmed: the account if it is new, the lines that are new,
 *   and a record of the import. All of it or none of it, and since they go to the server as one
 *   batch (sync.ts), all of it or none of it there too.
 *
 * What the phone wrote down as it was paid (heard.ts) is no line the account holds: the statement's own takes its place
 * (settle.ts), and that is said in the preview.
 *
 * Nothing here reads a file or touches the network. The lines come from core/read.ts, already
 * cut down to what may be kept (card numbers to four digits, no name, no address).
 */
import { classify, type Classified } from "../core/classify";
import { findDuplicates } from "../core/dedupe";
import { newId } from "../core/ids";
import type { Day } from "../core/dates";
import { unconfirmed, type Account, type AccountKind, type CsvLayout, type ImportRecord, type ParsedLine, type ParsedStatement, type Txn } from "../core/model";
import { reconcile, type Reconciliation } from "../core/reconcile";
import { entryOf, type Json, type Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, groupOf, imports, txns } from "./ledger";
import { pairSavedMoves } from "./moves";
import { numbers } from "./relationships";
import { confirmed, settle, type Settled } from "./settle";

export type Row = {
  line: ParsedLine;
  /** `exact`: the account holds this line already. `likely`: it probably does; the person says. */
  status: "fresh" | "exact" | "likely";
  /** For a line already held: that transaction. */
  held?: string;
  /** What a new line would be filed under, and what decided it. */
  classified: Classified;
};

export type Preview = {
  statement: ParsedStatement;
  /** The account the statement belongs to, when the vault has exactly one it can be. Null: the person picks, or makes one. */
  account: Account | null;
  /** The accounts it could go into: the same currency, and the same kind when the file says the kind. */
  candidates: Account[];
  reconciliation: Reconciliation;
  rows: Row[];
  counts: { fresh: number; exact: number; likely: number };
  /**
   * Lines the account holds and nothing files, that this file says the kind of merchant of (trade.ts) and an earlier
   * reading of it did not: saving it fills that in, and files them under `category`.
   */
  fills: { id: string; trade: string; category: string }[];
  /** What the phone had written down of these days: which line of the statement each is, and what of it the statement does not have. */
  heard?: Settled;
  /** The import this statement came in by before, where the day a card has to be paid by was not noted then: saving it notes that. */
  due?: string;
};

/**
 * What saving this statement would do. `into` is the account the person picked; without it the
 * account is the one whose last four digits the file names, if the vault has exactly one such.
 */
export function preview(store: Store, statement: ParsedStatement, into?: string): Preview {
  const open = accounts(store);
  // (a bank's statement is never cash's or a payment app's, nor one app's the other's)
  const candidates = open.filter((a) => !a.closed && a.wallet === statement.account.wallet && a.currency === statement.account.currency && (!statement.account.kind || a.kind === statement.account.kind));
  const named = statement.account.last4 ? candidates.filter((a) => a.last4 === statement.account.last4) : [];
  const account = into !== undefined ? (open.find((a) => a.id === into) ?? null) : named.length === 1 ? named[0]! : null;
  const all = account ? txns(store, account.id) : [], held = all.filter((t) => !unconfirmed(t)), waiting = all.filter(unconfirmed);
  const found = findDuplicates(
    held.map((t) => ({ id: t.id, posted: t.posted, amount: t.amount, description: t.description, ...(t.ref ? { ref: t.ref } : {}) })),
    statement.lines,
  );
  const status = new Map<number, { status: "exact" | "likely"; held: string }>();
  for (const d of found.exact) status.set(d.index, { status: "exact", held: d.held });
  for (const d of found.likely) status.set(d.index, { status: "likely", held: d.held });
  const book = bookOf(store);
  const rows = statement.lines.map((line, index): Row => {
    // (for an account not kept yet, the file's own kind says whether it is a card: a payment it thanks for is told in the preview already)
    const classified = classify({ account: account?.id ?? "", amount: line.amount, description: line.description, ...(line.memo ? { memo: line.memo } : {}), ...(line.trade ? { trade: line.trade } : {}), ...(account ? {} : { card: statement.account.kind === "credit" }) }, book);
    return { line, status: "fresh", classified, ...status.get(index) };
  });
  const heard = account && waiting.length ? settle(waiting, rows, toldBy(statement, imports(store).filter((i) => i.account === account.id))) : undefined;
  // (one the person has filed already stays filed so)
  for (const [index, { category }] of heard?.by ?? []) if (category && rows[index]!.status === "fresh") rows[index] = { ...rows[index]!, classified: classify({ account: account!.id, amount: rows[index]!.line.amount, description: rows[index]!.line.description, category }, book) };
  const byId = new Map(held.map((t) => [t.id, t]));
  const fills = rows.flatMap(({ status: is, held: id, line: { trade } }) => {
    const t = is === "exact" && trade ? byId.get(id!) : undefined;
    if (!t || t.trade || t.splits?.length || classify(t, book).category !== null) return [];
    const { category } = classify({ ...t, trade: trade! }, book);
    return category ? [{ id: t.id, trade: trade!, category }] : [];
  });
  // The balances to check the lines against (ACC-2) are the file's own. Many files state only the balance at the end.
  // Then, if this file carries on from the account's last import (every line up to that import's last day is one the
  // account holds, every line after it is new), the balance that import ended on is where this one starts: the new
  // lines must take the account from there to the balance this file states. A line missing in between shows as a mismatch.
  let reconciliation = reconcile(statement.lines, statement.opening, statement.closing);
  if (reconciliation.status === "unchecked" && statement.opening === undefined && statement.closing !== undefined && account) {
    const last = imports(store)
      .filter((i) => i.account === account.id && i.closing !== undefined && i.to !== undefined)
      .sort((a, b) => (a.to! < b.to! ? 1 : -1))[0];
    const added = rows.filter((row) => row.status === "fresh");
    const carriesOn = last && added.length > 0 && rows.every((row) => (row.status === "fresh" ? row.line.posted >= last.to! : row.status === "exact" && row.line.posted <= last.to!));
    if (last && carriesOn) reconciliation = reconcile(added.map((row) => row.line), last.closing, statement.closing);
  }
  const before = statement.due && account && !found.fresh.length ? imports(store).find((r) => r.account === account.id && r.to === statement.to && r.closing === statement.closing && r.due === undefined) : undefined;
  return {
    statement,
    account,
    candidates,
    reconciliation,
    rows,
    counts: { fresh: found.fresh.length, exact: found.exact.length, likely: found.likely.length },
    fills,
    ...(heard ? { heard } : {}),
    ...(before ? { due: before.id } : {}),
  };
}

/** The days a statement tells of, and those that the account's others do; an app's list off a screenshot tells of no day for certain. */
function toldBy(statement: ParsedStatement, others: readonly ImportRecord[]): { covered: (day: Day) => boolean; end: Day | null } {
  const days = statement.lines.map((line) => line.posted).sort(), from = statement.from ?? days[0], to = statement.to ?? statement.closingAsOf ?? days.at(-1);
  const spans = [{ from, to }, ...others].flatMap((one) => (one.from && one.to ? [{ from: one.from, to: one.to }] : []));
  return { covered: (day) => spans.some((one) => day >= one.from && day <= one.to), end: statement.parser === "scan" ? null : to ?? null };
}

export type Choice = {
  /** The account to save into: one the preview was made for, or a new one to make. */
  account: string | { name: string; kind: AccountKind };
  /** Lines the check was unsure about (`likely`) that the person says are new, by their place in `rows`. */
  alsoNew?: readonly number[];
  /** Lines the person leaves out, by their place in `rows`: read off a picture (shots.ts), and no payment of theirs. */
  without?: readonly number[];
  /** The layout a CSV file was read with, to keep with the account for the next file (anycsv.ts). */
  layout?: CsvLayout;
  /** What the phone wrote down and the statement does not have is kept all the same. */
  keepHeard?: boolean;
};

export type Saved =
  /**
   * `filled`: how many lines held already were filed by what this file says of their merchants. `noted`: the import it
   * came in by before, whose day to be paid by is noted now. An import that only did these is none.
   */
  | { ok: true; account: string; importId?: string; added: number; skipped: number; filled: number; noted?: string }
  /**
   * `another-account`: the preview was made for another account than the one chosen; make it again.
   * `nothing-new`: the account holds every line of the file already. `too-big`: something in the
   * file is larger than a record may be. Nothing was saved.
   */
  | { ok: false; why: "another-account" | "changed-account" | "wrong-account" | "nothing-new" | "too-big" };

/** Whether saving a preview saves its line at `index`. */
export const takes = (shown: Preview, index: number, { alsoNew = [], without: left = [] }: Pick<Choice, "alsoNew" | "without">): boolean =>
  !left.includes(index) && (shown.rows[index]!.status === "fresh" || (shown.rows[index]!.status === "likely" && alsoNew.includes(index)));

const without = <T extends object>(x: T): Value => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as Value;

/** Saves what the person confirmed in a preview. Call `flush`, then `sync`, afterwards. */
export function save(store: Store, shown: Preview, choice: Choice, now: Date = new Date()): Saved {
  const { statement } = shown;
  let account: Account;
  const records: { kind: string; group: string; value: Value }[] = [];
  if (typeof choice.account === "string") {
    if (shown.account?.id !== choice.account) return { ok: false, why: "another-account" };
    const held = accounts(store).find((a) => a.id === choice.account);
    if (!held || held.closed || held.kind !== shown.account.kind || held.currency !== shown.account.currency) return { ok: false, why: "changed-account" };
    if (held.currency !== statement.account.currency) return { ok: false, why: "wrong-account" };
    account = held;
  } else {
    // a new account has nothing in it: a preview made for an existing one would have marked lines as held
    if (shown.account) return { ok: false, why: "another-account" };
    account = { id: newId(), kind: choice.account.kind, currency: statement.account.currency, name: choice.account.name, ...(statement.institution ? { institution: statement.institution } : {}), ...(statement.account.last4 ? { last4: statement.account.last4 } : {}), ...(statement.account.wallet ? { wallet: statement.account.wallet } : {}) };
    records.push({ kind: "account", group: BOOK, value: without({ ...account, layout: choice.layout as Json | undefined }) });
  }
  const taken = shown.rows.filter((_, index) => takes(shown, index, choice));
  const fill = (): number => shown.fills.filter(({ id, trade }) => store.change(id, { trade }).ok).length;
  /** What a card's statement asks for, kept with its import. */
  const asks = { ...(statement.due ? { due: statement.due } : {}), ...(statement.due && statement.least !== undefined ? { least: statement.least } : {}) };
  if (!taken.length) {
    const noted = shown.due !== undefined && store.change(shown.due, asks).ok, filled = fill();
    return filled || noted ? { ok: true, account: account.id, added: 0, skipped: shown.rows.length, filled, ...(noted ? { noted: shown.due! } : {}) } : { ok: false, why: "nothing-new" };
  }
  const importId = newId(), places: { line: Txn; fields: Value }[] = [];
  shown.rows.forEach(({ line }, index) => {
    if (!takes(shown, index, choice)) return;
    const { balance: _balance, ...kept } = line, wrote = shown.heard?.by.get(index), now = wrote && store.get(wrote.id);
    // (written down as it was paid: the statement's own words and day take its place, if it is still there as it was)
    if (now && unconfirmed(now)) return void places.push({ line: now as unknown as Txn, fields: confirmed(now as unknown as Txn, line, importId, statement.parser) as Value });
    records.push({ kind: "txn", group: groupOf(account.id), value: without({ id: newId(), account: account.id, ...kept, importId, parser: statement.parser } satisfies Txn) });
  });
  // (what it does not have of them goes; and what the account held already from another statement was there twice)
  const gone = [...(choice.keepHeard ? [] : shown.heard?.gone ?? []), ...[...(shown.heard?.by ?? [])].flatMap(([index, line]) => (shown.rows[index]!.status === "fresh" || takes(shown, index, choice) ? [] : [line]))].filter((line) => { const now = store.get(line.id); return now !== undefined && unconfirmed(now); });
  // A CSV gives no statement period, and nor does an app's list off a screenshot. Keep their posted span before
  // removing duplicates, and the as-of day of a running balance so it can anchor the account.
  let { from, to = statement.closingAsOf } = statement;
  if (statement.parser === "csv" || statement.parser === "scan") {
    // Never date an undated closing by guessing which posted line it belongs to.
    const needEnd = !to && statement.closing === undefined;
    for (const { posted } of statement.lines) {
      if (!statement.from && (!from || posted < from)) from = posted;
      if (needEnd && (!to || posted > to)) to = posted;
    }
  }
  const record: ImportRecord = {
    id: importId,
    account: account.id,
    parser: statement.parser,
    at: now.toISOString(),
    lines: taken.length,
    duplicates: shown.rows.length - taken.length,
    reconciliation: shown.reconciliation.status,
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(statement.opening !== undefined ? { opening: statement.opening } : {}),
    ...(statement.closing !== undefined ? { closing: statement.closing } : {}),
    ...asks,
    ...(statement.account.last4 && (!numbers(account as unknown as Value).includes(statement.account.last4) || (statement.account.kind && statement.account.kind !== account.kind)) ? { number: statement.account.last4 } : {}),
  };
  records.push({ kind: "import", group: BOOK, value: without(record) });
  // Everything is looked at before anything is added, so that a file is saved whole or not at all.
  if (records.some((r) => !entryOf(r.kind, 0, r.value)) || places.some(({ line, fields }) => !entryOf("txn", 0, without({ ...line, ...fields })))) return { ok: false, why: "too-big" };
  const undo: (() => void)[] = [], all = (steps: readonly { run: () => { ok: boolean }; undo: () => void }[]): boolean => steps.every((step) => { const { ok } = step.run(); if (ok) undo.push(step.undo); return ok; });
  const whole = all(records.map((r) => ({ run: () => store.add(r.kind, r.group, r.value), undo: () => { store.remove(r.value.id); } })))
    && all(places.map(({ line, fields }) => ({ run: () => store.change(line.id, fields), undo: () => { store.change(line.id, Object.fromEntries(Object.keys(fields).map((key) => [key, (line as unknown as Value)[key]]))); } })))
    && all(gone.map((line) => ({ run: () => store.remove(line.id), undo: () => { store.add("txn", groupOf(line.account), line as unknown as Value); } })));
  if (!whole) {
    for (const back of undo.reverse()) back();
    return { ok: false, why: "too-big" };
  }
  if (typeof choice.account === "string" && choice.layout) store.change(account.id, { layout: choice.layout as Json });
  const filled = fill();
  // (only after all of it is in; and a move that could not be written down leaves the import as it is)
  pairSavedMoves(store);
  return { ok: true, account: account.id, importId, added: taken.length, skipped: shown.rows.length - taken.length, filled };
}
