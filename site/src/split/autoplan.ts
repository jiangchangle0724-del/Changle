/**
 * 过几天没转，自动提醒一次 (Steve, 2026-12-24, his 可以 to it: off until he switches it on). One account has it in one ledger, for
 * itself. When each reminder goes, worked out here for the page that says so (AutoRemind.tsx) and for the server that sends
 * it (tools/split, room/thanks.ts), so that both say the same:
 *
 *  - To whoever the account would remind by hand (owing.ts, stillOwing), `days` after the last thing that changed what is
 *    owed (an expense recorded, or taken out: as 过几天没转加利息 counts), at eleven in the morning in B.C. Whoever was reminded by
 *    hand since is left alone for as many days from then.
 *  - Never to anybody the account hasn't been told of the day before: a friend who has paid is often only waiting for a tick,
 *    and a reminder then is an embarrassment for them both.
 *  - Once each. Somebody who has paid since, and owes for something new, can have one again; so can everyone, once it has
 *    been off and is switched on again.
 *  - An address there was no sending to isn't tried again, until another is written down for them.
 */
import { bcDay, changedAt, type Ledger } from "./core";
import type { Owing } from "./owing";

/** The most days, and what they are unless somebody says otherwise. */
export const AUTO_DAYS_MOST = 60;
export const AUTO_BEST = 3;
/** The hour in B.C. (UTC-7 all year since March 2026): a time to read a mail and do something about it. */
export const AUTO_HOUR = 11;
export const soundDays = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 1 && (n as number) <= AUTO_DAYS_MOST;

/** That hour of a day counted from 1970 (bcDay). */
export const autoTime = (day: number) => (day * 24 + 7 + AUTO_HOUR) * 3_600_000;
/** The day the server looks next: today's, until that hour. */
export const nextLook = (now: number) => bcDay(now) + (now < autoTime(bcDay(now)) ? 0 : 1);

/** What has gone to one person of a ledger: when they were last reminded by hand, and last by itself; when there was no sending to their address; and when the account was last told that one is coming. */
export type Mark = { hand?: number; self?: number; no?: number; told?: number };
export type Marks = Record<string, Mark>;
/** What counts of it as it is switched on: only who was reminded by hand. */
export const afresh = (marks: Marks): Marks => Object.fromEntries(Object.entries(marks).flatMap(([id, m]) => (m.hand === undefined ? [] : [[id, { hand: m.hand }]])));
/** How one account has it in a ledger: after how many days (null: off), whom it leaves out, and what went to whom there. */
export type AutoState = { days: number | null; skip: string[]; marks: Marks };

/** Somebody it is coming to: the day it goes, and the day the account is told before (null: it has been). `due`: the first day it may go. */
export type Coming = Owing & { day: number; tell: number | null; due: number };
/** Somebody it has gone to, and when; or there was no sending to their address then (`no`). */
export type Gone = Owing & { at: number; no?: true };

/** Whom it is coming to, the first to go first, and whom it has gone to. `all`: whoever there is to remind now (those left out, left out); `look`: the day of the next look. */
export function autoplan(l: Ledger, all: Owing[], days: number, marks: Marks, look: number): { coming: Coming[]; gone: Gone[] } {
  const changed = changedAt(l);
  const coming: Coming[] = [];
  const gone: Gone[] = [];
  for (const o of all) {
    const m = marks[o.who.id] ?? {};
    if (m.no !== undefined) {
      gone.push({ ...o, at: m.no, no: true });
      continue;
    }
    if (m.self !== undefined) {
      const paid = Math.max(0, ...l.entries.map((e) => (e.kind === "transfer" && !e.gone && e.from === o.who.id ? e.at : 0)));
      if (!(paid > m.self && changed > paid)) {
        gone.push({ ...o, at: m.self });
        continue;
      }
    }
    const due = Math.max(bcDay(changed), m.hand === undefined ? 0 : bcDay(m.hand)) + days;
    // (told for the last time it was due says nothing of this one)
    const told = m.told !== undefined && bcDay(m.told) >= due - 1 ? bcDay(m.told) : null;
    const tell = told === null ? Math.max(due - 1, look) : null;
    coming.push({ ...o, due, tell, day: tell === null ? Math.max(due, (told ?? 0) + 1, look) : tell + 1 });
  }
  return { coming: coming.sort((a, b) => a.day - b.day), gone };
}

/** Those the account is told of by the page itself as it is switched on: it would hear of them today, and here they are. */
export const toldNow = (coming: Coming[], now: number) => coming.filter((c) => c.tell !== null && c.due - 1 <= bcDay(now)).map((c) => c.who.id);
