// What another tool on changle.ca may do with a ticket, on a phone that has it: the tools' pages are on one
// address, so they can read what this one keeps in the browser (src/client/api.ts), and ask its server.
// 随便 (tools/suibian/src/client/ticket.ts) says with it at which of its tables a ticket's people choose
// where to eat. A change of the names here is a change there too.
import { BASE } from "./base";
import { CODE_RE } from "./engine/ids";
import type { AtTable } from "./engine/spot";
import { KEY_HEADER } from "./room/protocol";

/** Where a gathering's page is; null for what isn't a gathering's code. */
export const ticketPath = (code: string | null): string | null => (code && CODE_RE.test(code) ? `${BASE}/${code}` : null);

/** The gathering's name, on a phone that has opened its page. */
export function ticketTitle(code: string): string | null {
  try {
    const list = JSON.parse(localStorage.getItem("when.recent") ?? "[]") as { code?: unknown; title?: unknown }[];
    const title = list.find((it) => it.code === code)?.title;
    return typeof title === "string" ? title : null;
  } catch {
    return null;
  }
}

/** The name this phone's person goes by on their tickets; empty where they haven't said. */
export function nameOnTickets(): string {
  try {
    return (localStorage.getItem("when.name") ?? "").trim();
  } catch {
    return "";
  }
}

/** They choose at this table: the ticket has the way to it from now on, and then its answer. Only its host's phone can say so; false when it isn't that, or wasn't heard. */
export async function tableOnTicket(code: string, { table, born }: AtTable): Promise<boolean> {
  try {
    const key = localStorage.getItem(`when.k.${code}`);
    if (!key || !CODE_RE.test(code)) return false;
    const res = await fetch(`${BASE}/api/e/${code}/host`, {
      method: "POST",
      headers: { [KEY_HEADER]: key, "content-type": "application/json" },
      body: JSON.stringify({ do: "edit", spot: { table, born } }),
      // (whoever opens the table is on their way to it)
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}
