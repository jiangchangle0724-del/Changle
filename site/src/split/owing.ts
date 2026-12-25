/**
 * 还没转的人 (Steve, 2026-12-24, 一键提醒所有还没转的人): everyone who still has a transfer to make, each with all of theirs, and
 * what a reminder to one of them says. The page shows it (RemindAll.tsx) and the server mails it (tools/split, remind): both
 * ask here, so what goes out is what was shown.
 *
 * Whoever started the ledger can remind everyone in it, whoever the money is for; anyone else, those who owe them.
 */
import type { Lang } from "../i18n";
import { settlement, type Ledger, type Member, type Step } from "./core";
import { money } from "./format";
import { dueNow, lateAsk } from "./interest";
import type { Reminder } from "./remind";

/** Someone who still has something to transfer: each of their transfers, the one to me first. */
export type Owing = { who: Member; steps: Step[] };

/** Transfers by whoever makes them, in the order they come. */
const byPerson = (l: Ledger, steps: Step[]): Owing[] =>
  [...new Set(steps.map((s) => s.from))].flatMap((id) => {
    const who = l.members.find((m) => m.id === id);
    return who ? [{ who, steps: steps.filter((s) => s.from === id) }] : [];
  });

/** Whoever still owes me. */
export const owingMe = (l: Ledger, me: string): Owing[] => byPerson(l, settlement(l).steps.filter((s) => !s.paid && s.to === me));

/**
 * Whoever it is time to remind, me left out: those who owe me first, then in the plan's order. `everyone`: also when the
 * money is for somebody else. Not the one everybody pays (都转给一个人) while somebody hasn't paid them: what they pass on
 * is still to come to them.
 */
export function stillOwing(l: Ledger, me: string | undefined, everyone: boolean): Owing[] {
  const left = settlement(l).steps.filter((s) => !s.paid);
  const collecting = left.some((s) => s.to === l.hub);
  const steps = left.filter((s) => s.from !== me && (everyone || s.to === me) && !(collecting && s.from === l.hub));
  return byPerson(l, [...steps.filter((s) => s.to === me), ...steps.filter((s) => s.to !== me)]);
}

/** All that one of them has left to transfer now, interest and all. */
export const leftOf = (l: Ledger, o: Owing, now: number) => o.steps.reduce((sum, s) => sum + dueNow(l, s, now), 0);

/** The most transfers a reminder says how to pay, each: past it a mail could be longer than the site's mail door takes. */
const PAYS_MOST = 10;

/** What a reminder to one of them says, from me (`from`: my name as they read it). One transfer to me reads as a reminder always has; to somebody else, it says to whom; several, each on a line. */
export function reminderOf(l: Ledger, o: Owing, me: string | undefined, from: string, now: number, lang: Lang): Reminder {
  const sum = (n: number) => money(n, l.currency, lang);
  const payee = (s: Step) => l.members.find((m) => m.id === s.to);
  const name = (s: Step) => (s.to === me ? from : (payee(s)?.name ?? ""));
  const said = { who: o.who.name, ledger: l.name, amount: sum(leftOf(l, o, now)), late: lateAsk(l, o.steps, now, lang) };
  const [one, ...more] = o.steps;
  if (more.length) return { ...said, each: o.steps.map((s) => ({ to: name(s), amount: sum(dueNow(l, s, now)), pay: o.steps.length > PAYS_MOST ? undefined : payee(s)?.pay })) };
  return { ...said, pay: payee(one)?.pay, ...(one.to === me ? {} : { to: name(one) }) };
}
