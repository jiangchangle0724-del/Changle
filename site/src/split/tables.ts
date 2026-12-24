/**
 * What goes back to a table that was handed over (table.ts). Once something is recorded in its ledger,
 * 约时间's server hears which ledger it is and the key that opens it, so that the gathering's ticket can
 * say what was spent, and let in the people who are in the ledger and nobody else (tools/when,
 * src/room/event.ts). The key goes in the body of a request to this same address: it stands in no link.
 *
 * What there is to tell is kept on the phone until it has been: a bill paid in a basement with no
 * signal goes on the ticket the next time 两清 is open.
 */
import { isRecord, isText } from "./shape";
import { heldOf } from "./store";
import { sentAll } from "./syncing";
import type { Table } from "./table";

const KEPT = "changle.split.tables";
type Owed = Record<string, { code: string; key: string; instead?: boolean }>;
function owed(): Owed {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? "null");
    return isRecord(kept) ? (Object.fromEntries(Object.entries(kept).filter(([, o]) => isRecord(o) && isText(o.code) && isText(o.key))) as Owed) : {};
  } catch {
    return {};
  }
}
function keep(all: Owed) {
  try {
    if (Object.keys(all).length) localStorage.setItem(KEPT, JSON.stringify(all));
    else localStorage.removeItem(KEPT);
  } catch {
    // told now or not at all
  }
}

/** This ledger is that table's: its ticket is to hear of it. */
export const oweTable = (ledger: string, { code, key, instead }: Pick<Table, "code" | "key" | "instead">) => keep({ ...owed(), [ledger]: { code, key, ...(instead ? { instead } : {}) } });

/** How telling it went. "other": the ticket has a ledger already, somebody else's. "no": it won't take one from this phone, or there is no such gathering any more. "away": nothing answered; it is told next time. */
export type Told = "told" | "other" | "no" | "away";

/** A ledger whose ticket has another on it already: its own page says so, once (LedgerPage.tsx). */
let beside: string | null = null;
export function takeBeside(ledger: string): boolean {
  if (beside !== ledger) return false;
  beside = null;
  return true;
}

/** Tell the ticket, once the server has everything recorded here (waited for `ms` at most). One telling at a time. */
export function tellTable(ledger: string, ms: number): Promise<Told> {
  const now = telling.get(ledger) ?? tell(ledger, ms).finally(() => telling.delete(ledger));
  telling.set(ledger, now);
  return now;
}
const telling = new Map<string, Promise<Told>>();
async function tell(ledger: string, ms: number): Promise<Told> {
  const to = owed()[ledger];
  if (!to) return "no";
  if (!(await sentAll(ledger, ms))) return "away";
  const h = heldOf(ledger);
  if (!h) return "away";
  let status = 0;
  try {
    const res = await fetch(`/when/api/e/${to.code}/ledger`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-when-key": to.key },
      body: JSON.stringify({ id: ledger, key: h.key, people: h.server.members.map((m) => m.id), ...(to.instead ? { instead: true } : {}) }),
    });
    status = res.status;
  } catch {
    // no signal
  }
  if (!status || status >= 500 || status === 429) return "away";
  const { [ledger]: _told, ...rest } = owed();
  keep(rest);
  if (status === 409) beside = ledger;
  return status < 300 ? "told" : status === 409 ? "other" : "no";
}

/** 两清 is open: whatever is still to be told is told as soon as it can be. */
export async function tellTables() {
  for (const ledger of Object.keys(owed())) {
    // (taken off this phone since: there is nothing to say any more)
    if (!heldOf(ledger)) {
      const { [ledger]: _gone, ...rest } = owed();
      keep(rest);
    } else await tellTable(ledger, 30_000);
  }
}
