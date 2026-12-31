/** An account's last statements in a row, for the list of them on the import screen (Statements.tsx), which loads it. */
import { isDay, type Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { imports } from "./ledger";
import { ownOf, type StatementDue } from "./statements";

/** One statement in an account's row of them, by its last day. */
export type InRow = { end: Day; is: "here" | "missing" | "next" };
/** An account's last `most` statements, those that are missing among them, and the next. */
export function rowOf(store: Store, due: StatementDue, most: number): InRow[] {
  if (!due.next) return [];
  const here = ownOf(imports(store).filter((r) => r.account === due.account && isDay(r.to))).map((r) => r.to!);
  const missing = new Set([...(due.holes ?? []).flatMap((h) => h.ends), ...due.missing]);
  const all: InRow[] = [...[...new Set(here)].map((end) => ({ end, is: "here" as const })), ...[...missing].map((end) => ({ end, is: "missing" as const }))];
  return [...all.sort((a, b) => a.end.localeCompare(b.end)).slice(-most), { end: due.next.end, is: "next" }];
}
