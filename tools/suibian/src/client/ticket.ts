// The ticket in 约时间 (changle.ca/when) this meal is for (2026-12-23). Its host comes from there to choose
// where to eat; the table opened here goes on the ticket, so its people come straight in from there, and
// it says what the table chose. The ticket asks the table itself (`info` in server/worker.ts): nothing of
// Google's goes there. How a ticket is told, and what it is called: tools/when/src/ticket.ts.
import { useEffect, useState } from "preact/hooks";
import { nameOnTickets, tableOnTicket, ticketPath, ticketTitle } from "../../../when/src/ticket";
import { vancouverDay } from "../engine";
import type { RoomView } from "../room/protocol";
import { meal, type Meal } from "./draft";
import { api } from "./net";
import { prefs } from "./prefs";

export interface Ticket {
  code: string;
  /** Its page. */
  path: string;
  /** What the gathering is called, on a phone that has the ticket. */
  title: string | null;
}

/** The one in this page's address, which is how the ticket's own links come (?ticket=…). */
export function ticketHere(): Ticket | null {
  const code = new URLSearchParams(location.search).get("ticket");
  const path = ticketPath(code);
  return path ? { code: code!, path, title: ticketTitle(code!) } : null;
}

const sameDay = (a: number, b: number) => {
  const [x, y] = [vancouverDay(a), vancouverDay(b)];
  return x.y === y.y && x.m === y.m && x.d === y.d;
};

/** The home page's: the one it was opened from, and still that one back from its table. `link`: the meal as the link says it. */
export function ticketFor(link: { at: number | null; occasion: Meal["occasion"] }): Meal | null {
  const ticket = ticketHere();
  if (ticket) {
    const mine = { ticket, at: link.at ?? Date.now(), occasion: link.occasion };
    meal.set(mine);
    return mine;
  }
  return meal.get();
}
/** What goes in the address of a table opened for it: a meal on another day is another meal. */
export const along = (mine: Meal | null, at: number | null) => (mine && sameDay(at ?? Date.now(), mine.at) ? `?ticket=${mine.ticket.code}` : "");

/** Someone comes to a table from their ticket: the table knows them by the name they have there. */
export function knownFromTicket() {
  const name = !prefs.name && ticketHere() ? nameOnTickets().slice(0, 16) : "";
  if (name) prefs.name = name;
}

/** The last table this phone put on a ticket, in this visit: said once, because the ticket's host may have written something else there since. */
const TOLD = "suibian:told";
function toldOf(table: string): boolean {
  try {
    return sessionStorage.getItem(TOLD) === table;
  } catch {
    return false;
  }
}

/** The ticket this table is on. Whoever isn't the table's host came from it; the host's phone puts the table there, and tries again at the end if it wasn't heard. */
export function useTicket(v: RoomView | null): Ticket | null {
  const [ticket] = useState(ticketHere);
  const [told, setTold] = useState(false);
  const host = !!v?.you.host;
  const ended = v?.phase === "result";
  useEffect(() => {
    if (!ticket || !v || !host || told) return;
    if (toldOf(v.code)) return setTold(true);
    const table = v.code;
    void (async () => {
      const { data } = await api<{ born?: number }>(`/api/rooms/${table}`);
      if (!data.born || !(await tableOnTicket(ticket.code, { table, born: data.born }))) return;
      try {
        sessionStorage.setItem(TOLD, table);
      } catch {
        // private mode: this page still knows
      }
      setTold(true);
    })();
  }, [v?.code, host, ended]);
  return v && (told || !host) ? ticket : null;
}
