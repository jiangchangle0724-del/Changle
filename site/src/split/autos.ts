/**
 * 过几天没转，自动提醒一次 (Steve, 2026-12-24): the phone's side of it. How the signed-in account has it in a ledger is asked for
 * as 结清 opens and as the phone comes back to the front, and kept in memory only; switching it is asked of the server, and
 * counts once that has said yes. Who gets one when is autoplan.ts's to say; the screens are AutoRemind.tsx; the sending is
 * the server's alone (tools/split, src/room/thanks.ts), whether this phone is there or not.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { Lang } from "../i18n";
import { autoTime, type AutoState } from "./autoplan";
import { autoNet, mineNet } from "./net";
import { markReminded, remindedAt } from "./remind";
import { heldOf, meOf } from "./store";
import { hearNow } from "./syncing";

/** How it stands; or "old", from a server that doesn't have this yet (a page can be a few minutes newer than it). */
export type Known = AutoState | "old";
/** By account and ledger; and the last thing asked about each, so that an older answer never lands on a newer one. */
const known = new Map<string, Known>();
const asked = new Map<string, { turn: number; at: number }>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const ask = (as: string) => {
  const turn = (asked.get(as)?.turn ?? 0) + 1;
  asked.set(as, { turn, at: Date.now() });
  return turn;
};

/** What the server said. Whoever was reminded, by itself or from another phone, was reminded as far as this one is concerned too. */
function heard(as: string, ledger: string, now: Known) {
  if (now !== "old") {
    for (const [who, { hand = 0, self = 0 }] of Object.entries(now.marks)) if (Math.max(hand, self) > (remindedAt(ledger, who) ?? 0)) markReminded(ledger, who, Math.max(hand, self));
  }
  known.set(as, now);
  for (const l of listeners) l();
}

async function look(account: string, ledger: string) {
  const as = `${account}/${ledger}`;
  const turn = ask(as);
  const got = await autoNet.read(ledger);
  if (asked.get(as)?.turn !== turn) return;
  if (got.data) heard(as, ledger, got.data);
  else if (got.error === "notfound") heard(as, ledger, "old");
}

/** How the account has it in the ledger that is open; null until that is known. `sent`: asked again when it changes (somebody was reminded from here); `next`: the day of the next one, and it is asked again once that has gone. */
export function useAuto(account: string | undefined, ledger: string, sent: unknown): Known | null {
  const as = `${account}/${ledger}`;
  const now = useSyncExternalStore(subscribe, () => known.get(as) ?? null);
  useEffect(() => {
    if (account) void look(account, ledger);
  }, [account, ledger, sent]);
  useEffect(() => {
    if (!account) return;
    const wake = () => {
      if (document.visibilityState === "visible" && Date.now() - (asked.get(`${account}/${ledger}`)?.at ?? 0) > 4_000) void look(account, ledger);
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [account, ledger]);
  return now;
}

/** With the page open as one goes: asked again a little after, for what became of it. */
export function useAfter(day: number | undefined, account: string | undefined, ledger: string) {
  useEffect(() => {
    if (day === undefined || !account) return;
    const left = autoTime(day) - Date.now();
    if (left <= 0 || left > 86_400_000) return;
    const timer = window.setTimeout(() => void look(account, ledger), left + 30_000);
    return () => window.clearTimeout(timer);
  }, [day, account, ledger]);
}

/**
 * Switched on after so many days, or changed, or (null) off. True once the server has it so. What was recorded here goes up
 * first, and the account's list hears who they are in the ledger, and that they started it when they did: whom they may
 * remind hangs on that.
 */
export async function setAuto(account: string, ledger: string, to: { days: number; skip: string[] } | null, lang: Lang): Promise<boolean> {
  const as = `${account}/${ledger}`;
  if (to && !(await hearNow(ledger))) return false;
  const h = heldOf(ledger);
  if (!h) return false;
  if (to) await mineNet.put(ledger, h.key, h.owner, meOf(ledger));
  const got = await autoNet.write(ledger, h.key, to ? { ...to, lang } : { days: 0 });
  if (!got.data) return false;
  ask(as);
  heard(as, ledger, got.data);
  return true;
}
