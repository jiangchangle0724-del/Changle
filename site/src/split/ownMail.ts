/**
 * 朋友自己留的邮箱 (Steve, 2026-12-24): a friend who comes into a ledger by its link can leave their own email for whoever
 * started it, who then needn't write everyone's down (大家的邮箱, mailbook.ts). This is the friend's phone's side; its
 * screens are OwnMail.tsx.
 *
 *  - Whom it would be left with is the server's to say: whoever started the ledger, when they are signed in and thank by
 *    mail, and only while they have none for this very person.
 *  - It is asked for by itself until they have answered once, right after they have said which one they are, and never in
 *    the way: 先不用, or putting the sheet away, is for good on this phone, for every ledger. The line on 结清 and in 成员
 *    stays.
 *  - Once is enough: in the next ledger of the same person's it is there by itself, and they are told. (The server looks
 *    whether it is the same person: a name proves nothing. For anybody else it is asked for, typed already.)
 *  - It is theirs, not the name's: said they were someone else at first, and it goes along when they put that right.
 *  - What was left is remembered on this phone, theirs: to change it, and to take it back. Whether it is still there is
 *    the server's to say.
 */
import { useEffect, useSyncExternalStore } from "react";
import { ownMailNet } from "./net";
import { isEmail } from "./remind";
import { isRecord, isText } from "./shape";
import { heldOf, meOf } from "./store";
import { sentAll } from "./syncing";

/** `email`: the last one left (or about to be). `no`: 先不用. `left`: in which ledgers, as whom, and which (`not`: there was one for them there already, so this one isn't there). */
type Left = { member: string; email: string; not?: true };
type Own = { email?: string; no?: true; left?: Record<string, Left> };
const KEPT = "changle.split.own.v1";

type Store = Pick<Storage, "getItem" | "setItem">;
const here = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
/** What this phone keeps of it. */
export function ownKept(store: Store | null = here()): Own {
  try {
    const x: unknown = JSON.parse(store?.getItem(KEPT) ?? "null");
    if (!isRecord(x)) return {};
    const left = isRecord(x.left) ? Object.fromEntries(Object.entries(x.left).flatMap(([id, l]) => (isRecord(l) && isText(l.member) && isText(l.email) && isEmail(l.email) ? [[id, { member: l.member, email: l.email, ...(l.not === true ? { not: true as const } : {}) }]] : []))) : undefined;
    return { ...(isText(x.email) && isEmail(x.email) ? { email: x.email } : {}), ...(x.no === true ? { no: true } : {}), ...(left ? { left } : {}) };
  } catch {
    return {};
  }
}
function keep(next: Own, store: Store | null = here()) {
  try {
    store?.setItem(KEPT, JSON.stringify(next));
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}
function keepLeft(id: string, one: Left) {
  const now = ownKept();
  keep({ ...now, left: { ...now.left, [id]: one } });
}

// ---------- what the server said, by ledger ----------

type Asks = { from: string | null; want: string[]; left: string[] };
const asks = new Map<string, Asks>();
let version = 0;
const listeners = new Set<() => void>();
const tell = () => {
  version++;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Ledgers where theirs got there by itself on this visit (they had left it for the same person before), and nobody has told them yet. */
const known = new Set<string>();
/** Now they are told; false when they were already. */
export const toldKnown = (id: string) => known.delete(id);
/** The most ledgers named as those it was left in before (the server takes no more). */
const BEFORE = 20;

/** One thing at a time, so that one who says twice in a row who they are ends up as the last. */
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(what: () => Promise<T>): Promise<T> {
  const mine = turn.then(what);
  turn = mine.catch(() => undefined);
  return mine;
}

/** What the server says of a ledger; and first, what this phone can put right by itself. */
async function ask(id: string, key: string, me: string) {
  if (meOf(id) !== me) return;
  const got = await ownMailNet.ask(id, key);
  if (got.status !== 200 || !got.data) return;
  let { from, want, left } = got.data;
  const kept = ownKept();
  const mine = kept.left?.[id];
  const wanted = want.includes(me);
  const there = () => {
    want = want.filter((m) => m !== me);
    left = [...left, me];
  };
  if (from && mine && mine.member !== me && (left.includes(mine.member) || (mine.not && !kept.no))) {
    // it was left as somebody else: it goes along with whom they are (and the server leaves alone one that is there for them)
    const was = mine.member;
    if ((await ownMailNet.leave(id, key, me, mine.email, { was })).status === 200) {
      keepLeft(id, { member: me, email: mine.email, ...(wanted ? {} : { not: true }) });
      if (!mine.not && left.includes(was)) {
        left = left.filter((m) => m !== was);
        want = [...want, was];
      }
      if (wanted) there();
    }
  } else if (from && !mine && wanted) {
    const before = Object.entries(kept.left ?? {}).flatMap(([l, x]) => (x.email === kept.email && !x.not ? [l] : []));
    if (kept.email && before.length && (await ownMailNet.leave(id, key, me, kept.email, { before: before.slice(-BEFORE) })).status === 200) {
      keepLeft(id, { member: me, email: kept.email });
      known.add(id);
      there();
    }
  }
  asks.set(id, { from, want, left });
  tell();
}

/** One person's own email in a ledger: whom it is for, whether it is wanted, whether it is there; which, when it was left on this phone; and whether it got there by itself, and they are still to be told. */
export type OwnMail = { from: string; wanted: boolean; left: boolean; email: string; known: boolean };

/** Mine in this ledger. Null while there is nobody to leave it with, or that isn't known. `on`: worth asking (someone in it, who didn't start it, and the server has it). */
export function useOwnMail(id: string, key: string | undefined, me: string | undefined, on: boolean): OwnMail | null {
  useSyncExternalStore(subscribe, () => version);
  useEffect(() => {
    if (!on || !key || !me) return;
    let live = true;
    // (someone who has just put their own name in: the server has to have them first)
    void sentAll(id, 8_000).then((there) => {
      if (there && live) void inTurn(() => ask(id, key, me));
    });
    return () => {
      live = false;
    };
  }, [id, key, me, on]);
  if (!on || !me) return null;
  const said = asks.get(id);
  if (!said?.from) return null;
  const left = said.left.includes(me);
  const mine = left ? ownKept().left?.[id] : undefined;
  return { from: said.from, wanted: said.want.includes(me), left, email: mine?.member === me && !mine.not ? mine.email : "", known: left && known.has(id) };
}

/** 先不用 said in a ledger on this visit, and as whom: said as somebody else by mistake, it was no answer of theirs. */
const refused = new Map<string, Set<string>>();
/** Ledgers where they meant to leave one on this visit, and it didn't get there: asked again the next time. */
const later = new Set<string>();
/** Is it to be asked for by itself? Not after 先不用; nor where they left one, and whoever it was for has taken it out since. */
export function mayAsk(id: string, me: string | undefined): boolean {
  const { no, left } = ownKept();
  const as = refused.get(id);
  return !!me && !left?.[id] && !later.has(id) && (!no || (!!as && !as.has(me)));
}

/** Left with whoever started the ledger, or taken back (""). True once it is there; what happened otherwise. */
export async function leaveMine(id: string, me: string, email: string): Promise<"ok" | "away" | "failed"> {
  if (!(await sentAll(id, 8_000))) return "away";
  const h = heldOf(id);
  if (!h) return "failed";
  const got = await inTurn(() => ownMailNet.leave(id, h.key, me, email));
  if (got.status !== 200) return got.status ? "failed" : "away";
  const was = ownKept();
  const old = was.left?.[id]?.email;
  // (changed: it is, for the same person, in their other ledgers too. Which those are only the server knows: that it is there still shows in each, and no longer which)
  const others = Object.fromEntries(Object.entries(was.left ?? {}).filter(([l, x]) => l !== id && !(email && old && old !== email && x.email === old)));
  // (taken back: not typed already in the next ledger, and not asked for there)
  keep(email ? { email, left: { ...others, [id]: { member: me, email } } } : { ...(was.email && was.email !== old ? { email: was.email } : {}), no: true, left: others });
  known.delete(id);
  const said = asks.get(id);
  if (said) {
    const rest = (list: string[]) => list.filter((x) => x !== me);
    asks.set(id, email ? { ...said, want: rest(said.want), left: [...rest(said.left), me] } : { ...said, want: [...rest(said.want), me], left: rest(said.left) });
  }
  tell();
  return "ok";
}

/** It didn't get there (no signal), and the sheet is put away: that is no 先不用. It is typed already the next time. */
export function leaveLater(id: string, email: string) {
  keep({ ...ownKept(), email });
  later.add(id);
}

/** 先不用: not asked again on this phone. */
export function declineOwn(id: string, me: string | undefined) {
  keep({ ...ownKept(), no: true });
  if (me) refused.set(id, (refused.get(id) ?? new Set()).add(me));
}

/**
 * The ends most emails here have, for one tap. Three of them, or those what is typed after the @ could go on to be; the
 * one that is there already is `on` (another tap changes it). One that looks like a slip (gmial.com) offers what it was
 * meant to be (`near`): a mail to it goes nowhere, and nobody would ever know. None for an email that ends some other way.
 */
const ENDS = { zh: ["gmail.com", "qq.com", "outlook.com", "icloud.com", "hotmail.com", "163.com", "yahoo.com"], en: ["gmail.com", "outlook.com", "icloud.com", "hotmail.com", "yahoo.com", "shaw.ca", "telus.net"] };
export type End = { end: string; on: boolean; near?: true };
export function endsFor(typed: string, lang: "zh" | "en"): End[] {
  const [name, tail = "", ...more] = typed.trim().normalize("NFKC").toLowerCase().split("@");
  if (more.length || /\s/.test(name)) return [];
  const all = ENDS[lang];
  const three = all.slice(0, 3);
  const now = all.includes(tail) ? (three.includes(tail) ? three : [tail, ...three.slice(0, 2)]) : all.filter((e) => e.startsWith(tail)).slice(0, 3);
  const meant = now.length ? null : meantBy(tail);
  return meant ? [{ end: meant, on: false, near: true }] : now.map((end) => ({ end, on: end === tail }));
}
/** What is typed, with that end on it. */
export const withEnd = (typed: string, end: string) => `${typed.trim().normalize("NFKC").split("@")[0]}@${end}`;

const USUAL = [...new Set([...ENDS.zh, ...ENDS.en])];
/** Right as they are, however like one of those. */
const RIGHT = ["foxmail.com", "mail.com", "ymail.com", "email.com", "me.com", "126.com"];
/** The usual end somebody meant by one with a slip in it; null when it is a real one, or like none of them. */
function meantBy(tail: string): string | null {
  if (USUAL.includes(tail) || RIGHT.includes(tail)) return null;
  const dot = tail.indexOf(".");
  // (yahoo.ca, hotmail.fr: theirs in another country. Gmail has none; and .co, .cm and .om are a finger's slip)
  if (dot > 0 && !tail.startsWith("gmail.") && /^(?!co$|cm$|om$)[a-z]{2}$/.test(tail.slice(dot + 1)) && USUAL.some((e) => e.startsWith(tail.slice(0, dot + 1)))) return null;
  const [end, n] = USUAL.map((e) => [e, slips(tail, e)] as const).reduce((a, b) => (b[1] < a[1] ? b : a));
  return n <= (end.length > 8 ? 2 : 1) ? end : null;
}
/** How many slips of a finger apart two are: a letter too many, one missing, another one, or two the wrong way round. */
function slips(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}
