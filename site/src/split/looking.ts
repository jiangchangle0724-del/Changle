/**
 * A ledger that can only be looked at (a 查看链接, or one that is locked): who is looking, and what one
 * expense came to for everyone (Steve, 2027-01-01, a friend's phone on a 查看链接: 别的玩家点进去，看不到哪个账单他们是不是有
 * involved). The link is the same for the whole group, so the page can't know whose eyes it is before; once they say,
 * every expense says whether they are in on it and what their part is, as it does for those in the ledger.
 *
 * Which of the ledger's people they said is kept on their phone, and nothing else of the ledger is. The screens are
 * ViewLink.tsx (who) and Look.tsx (an expense).
 */
import { paidBy, portionsOf, type Expense, type Ledger } from "./core";
import { seated } from "./lines";

const KEY = "changle.split.looking.v1";
/** This many ledgers are remembered, the latest. */
const MOST = 60;

const kept = (): Record<string, string> => {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return x && typeof x === "object" && !Array.isArray(x) ? (Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v === "string")) as Record<string, string>) : {};
  } catch {
    return {};
  }
};

/** Who was looking at this ledger on this phone: one of its people, "" for somebody who is only looking, undefined when it was never said. */
export const lookedAs = (ledger: string): string | undefined => kept()[ledger];

/** They say who they are, or that they are only looking (""). A phone that keeps nothing asks again next time. */
export function lookAs(ledger: string, who: string): void {
  const { [ledger]: _was, ...others } = kept();
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...Object.entries(others), [ledger, who]].slice(-MOST))));
  } catch {
    // (then it is only for now)
  }
}

/**
 * What one expense came to: who paid how much, who bears how much of it, and who else isn't in on it (whether whoever
 * looks is, they are told by itself). Whoever looks first, then as everyone sits.
 */
export function lookAt(e: Expense, l: Ledger, me?: string): { paid: [string, number][]; shared: [string, number][]; out: string[] } {
  const people = seated(l, me);
  const [paid, parts] = [paidBy(e), portionsOf(e, l)];
  // (a part that comes to nothing, of a cent between three, is a part too)
  const those = (of: Record<string, number>) => people.flatMap((m): [string, number][] => (m.id in of ? [[m.id, of[m.id]]] : []));
  return { paid: those(paid), shared: those(parts), out: people.filter((m) => !(m.id in parts) && !m.away && m.id !== me).map((m) => m.id) };
}
