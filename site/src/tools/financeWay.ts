/**
 * Straight into 心里有数 · MoneyLens from its card, for whoever is signed in here and may go in (FinanceCard.tsx). Steve, 2027-01-01:
 * "如果我已经在主站登陆后，点进这个程序就可以直接进入". The same round as financeDoor.ts tells, with two pages fewer on the way: this page
 * asks MoneyLens for a nonce (it goes into a cookie only money.changle.ca can set, and is told to this page alone:
 * tools/moneylens/src/server/worker.ts, `knock`), gets the code bound to it from the accounts service, and goes there with it.
 *
 * What it gives back is always an address of MoneyLens's own: with a code, or its front page, which finds its own way in from
 * there (signing in first when nobody is). So whatever goes wrong here costs a moment and no more.
 */
import { api } from "../lib/api";
import { AUDIENCE, isNonce, MONEY, wayIn } from "./financeDoor";

/** Who was last taken in from this browser, and when. */
const TAKEN = "changle.money";
/** MoneyLens's own session ends half an hour after it was last used. Within that, whoever was taken in is in still, and no new one is begun (it counts them: twelve an hour). */
const STILL_IN = 25 * 60_000;
/** Longer than this nobody waits for an answer: its front page is asked instead. */
const PATIENCE = 4000;

export async function straightIn(id: string): Promise<string> {
  const front = `${MONEY}/`;
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const now = Date.now();
    const [who, at] = (localStorage.getItem(TAKEN) ?? "").split(" ");
    if (who === id && now - Number(at) >= 0 && now - Number(at) < STILL_IN) return front;
    const knocked = await fetch(`${MONEY}/knock`, { method: "POST", credentials: "include", cache: "no-store", signal: stop.signal });
    const { nonce } = (await knocked.json()) as { nonce?: unknown };
    if (!isNonce(nonce)) return front;
    const { code } = await api<{ code?: unknown }>("/handoff", { body: { aud: AUDIENCE, nonce }, signal: stop.signal });
    const way = wayIn(code);
    if (!way) return front;
    localStorage.setItem(TAKEN, `${id} ${now}`);
    return way;
  } catch {
    return front;
  } finally {
    clearTimeout(late);
  }
}
