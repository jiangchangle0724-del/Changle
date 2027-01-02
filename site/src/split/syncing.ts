/**
 * This phone's ledgers kept in step with the server while 两清 is open. Three things meet here:
 * what the phone keeps (store.ts), the server (net.ts), and for each ledger that has something to
 * send or is open on the screen, one syncer (syncer.ts) between the two.
 *
 * The screens come here to open a ledger, to change one (`record`), to lock it, change its key or
 * delete it (its owner's phone only), and to hear how the sending is going. A ledger that is open
 * on the screen also listens for what other phones record; the others only send what they have.
 * All of it stops when 两清 is left.
 *
 * Signed in to changle.ca, the phone's ledgers and the account's "my ledgers" on the server are
 * kept as one (syncMine): what the account has comes to the phone, and what the phone has goes to
 * the account. So a new phone signed in has every ledger, and is still the owner where it was.
 *
 * With nobody signed in, the ledgers are this phone's own, and the server keeps a spare of the list
 * (spare): a phone that has lost everything it kept gets them back. Either list also knows, of each
 * ledger, who this phone's owner is in it and whether it is theirs (hear).
 */
import { useSyncExternalStore } from "react";
import type { Change } from "./changes";
import type { Ledger } from "./core";
import type { Logged } from "./history";
import { deleteLedger, fileNet, itemsNet, mineNet, net, phoneNet, readNet, recordNet } from "./net";
import { shrink, troubleOf, type PhotoTrouble } from "./photos";
import { isRecord, isText, type Items, type Mine, type Reading } from "./shape";
import { isSample } from "./sample";
import { begin, blank, dropHeld, everyHeld, heldOf, keepHeld, meOf, newId, newKey, setMe, write } from "./store";
import { act, heard as caughtUp, hold, holds, join, notOwner, opened, shown, type Held } from "./sync";
import { syncer, type Syncer, type SyncState } from "./syncer";

type Running = { syncer: Syncer; state: SyncState; watchers: number };

const running = new Map<string, Running>();
const listeners = new Set<() => void>();
const IDLE: SyncState = { sending: false, live: false, away: false, trouble: null };
const same = (a: SyncState, b: SyncState) => a.sending === b.sending && a.live === b.live && a.away === b.away && a.trouble === b.trouble;

/** The syncer for a ledger this phone holds, started the first time it is wanted. None for an example: nothing of one is ever sent. */
function run(id: string): Running | null {
  const there = running.get(id);
  if (there) return there;
  if (isSample(id) || !heldOf(id)) return null;
  const r: Running = {
    watchers: 0,
    state: IDLE,
    syncer: syncer({
      read: () => heldOf(id),
      write: (how) => {
        const was = heldOf(id);
        write(id, how);
        const now = heldOf(id);
        if (!was || !now?.made || (was.made && was.key === now.key)) return;
        // Just made, or its key changed by its owner here. Signed in, the server put it in the
        // account's ledgers as it made it, and the phone hears so from the account's list, so it is
        // the account's on this phone at once (and the account hears of a new key). Nobody signed
        // in: it goes in this phone's spare.
        if (account) void syncMine();
        else void toSpare(id);
      },
      net,
      watching: false,
      changed: (next) => {
        if (same(next, r.state)) return;
        r.state = next;
        for (const l of listeners) l();
      },
      later: (go, ms) => {
        const timer = window.setTimeout(go, ms);
        return () => window.clearTimeout(timer);
      },
      newId,
      now: Date.now,
    }),
  };
  running.set(id, r);
  return r;
}

const wakeAll = () => {
  for (const r of running.values()) r.syncer.wake();
  askAgain();
};
const onFront = () => {
  if (document.visibilityState === "visible") wakeAll();
};

/** how many of 两清's screens are up (one; for a moment none, while one takes another's place) */
let open = 0;

/**
 * 两清 is open: send whatever this phone recorded and couldn't send last time, and from now on try
 * again whenever the page comes back to the front or the phone finds a signal. Returns how to stop
 * (两清 is left).
 *
 * Going from the list to a ledger takes one screen down and puts the next up in the same breath, so
 * leaving waits a moment to see whether anything came up in its place: a request that was on its
 * way isn't dropped and sent again just for changing screens.
 */
export function startSyncing(): () => void {
  if (open === 0) {
    window.addEventListener("online", wakeAll);
    document.addEventListener("visibilitychange", onFront);
  }
  open += 1;
  for (const h of everyHeld()) if (!h.made || h.waiting.length) run(h.server.id)?.syncer.wake();
  return () => {
    open -= 1;
    if (open > 0) return;
    window.removeEventListener("online", wakeAll);
    document.removeEventListener("visibilitychange", onFront);
    window.setTimeout(() => {
      if (open > 0) return;
      for (const r of running.values()) r.syncer.stop();
      running.clear();
      for (const l of listeners) l();
    });
  };
}

/** A ledger is open on the screen: listen for what others record, until the returned function is called. */
export function watch(id: string): () => void {
  const r = run(id);
  if (!r) return () => undefined;
  r.watchers += 1;
  r.syncer.watch(true);
  r.syncer.wake();
  return () => {
    r.watchers -= 1;
    // (a moment later, for the same reason: the page may only be redrawing itself)
    window.setTimeout(() => r.watchers === 0 && r.syncer.watch(false));
  };
}

/**
 * The list of ledgers is on the screen: ask the server where each one stands, now and whenever the
 * page comes back to the front, so a card says what you owe after what others recorded. Returns
 * how to stop (the list is left).
 */
export function browse(): () => void {
  const lookAll = () => {
    for (const h of everyHeld()) run(h.server.id)?.syncer.look();
  };
  const onBack = () => {
    if (document.visibilityState === "visible") lookAll();
  };
  lookAll();
  document.addEventListener("visibilitychange", onBack);
  return () => document.removeEventListener("visibilitychange", onBack);
}

/** How opening an invitation went: the phone holds the ledger now; or the link's key doesn't open it; or the ledger is gone; or nothing answered. */
export type Joined = "in" | "key" | "gone" | "away";

/**
 * Someone opened an invitation: a ledger's id, and the key that opens it. The ledger is read from
 * the server with that key, and from then on this phone holds it like any other (who its owner is
 * among the people in it isn't known yet: the ledger's page asks; unless whoever sent them said, and
 * the ledger has that person: `as`, table.ts).
 */
export async function joinLedger(id: string, key: string, as?: string): Promise<Joined> {
  const joined = await join1(id, key, as);
  // (signed in, a ledger joined goes to the account's ledgers; nobody signed in, to this phone's spare)
  if (joined === "in") {
    if (account) void syncMine();
    else void toSpare(id);
  }
  return joined;
}

async function join1(id: string, key: string, as?: string): Promise<Joined> {
  const has = heldOf(id);
  if (has) {
    // An invitation with another key than the phone's: its owner may have changed the key since
    // this phone came in. It is tried, and kept only if it opens the ledger; an old link, or a
    // wrong one, changes nothing. What this phone had waiting to send stays, and goes with the new key.
    if (has.key !== key && has.next !== key) {
      const now = await net.read(id, key);
      const data = now.data;
      if (now.status === 200 && data?.ledger.id === id && heldOf(id)) {
        write(id, (h) => opened(h, key, data));
        run(id)?.syncer.rekeyed();
      }
    }
    return "in";
  }
  const got = await net.read(id, key);
  // (an answer about some other ledger is no answer: only the one asked for is kept)
  if (got.status === 200 && got.data?.ledger.id === id) {
    // (not twice: another tab may have opened the same invitation meanwhile. And someone back by the
    // link in the chat, on a phone that was cleared, is still who they were, and still its owner)
    const was = told.get(id);
    if (!heldOf(id)) keepHeld({ ...join(got.data, key), ...(was?.owner ? { owner: was.owner } : {}) }, got.data.ledger.members.some((m) => m.id === as) ? as : was?.me);
    return "in";
  }
  return got.status === 403 ? "key" : got.status === 404 ? "gone" : "away";
}

/**
 * A new ledger, held on this phone from this moment and made on the server as soon as it can be
 * reached. This phone is its owner: it makes the key that opens the ledger, and a second one that
 * it never gives out. `filled`: what is in it from the start, each change one the ledger takes in
 * its turn (moved in from elsewhere, splitwise.ts): held all at once, and sent as any others.
 */
export function openLedger(ledger: Ledger, me: string, filled: Change[] = []) {
  const at = Date.now();
  keepHeld({ ...hold(ledger, newKey(), newKey()), waiting: filled.map((change) => ({ id: newId(), at, change, by: me })) }, me);
  run(ledger.id)?.syncer.wake();
}

/**
 * A ledger that starts with the first thing recorded in it (算账 from 约时间's ticket, FromTable.tsx).
 * Until then it is on the screen and nowhere else: someone who only had a look leaves no empty ledger
 * behind, on the phone or on the server.
 */
let coming: { held: Held; me: string } | null = null;
export function readyLedger(ledger: Ledger, me: string) {
  coming = { held: hold(ledger, newKey(), newKey()), me };
}
const isComing = (id: string) => coming?.held.server.id === id;
/** Something is about to be recorded in it: from this moment it is held, like any other. True when that is now. */
function begins(id: string): boolean {
  if (!coming || !isComing(id)) return false;
  const { held, me } = coming;
  coming = null;
  keepHeld(held, me);
  return true;
}

/** Closed again with no expense in it (someone added, perhaps, or a photo sent): as if it had never been. */
export function undoLedger(id: string) {
  if (isComing(id)) coming = null;
  const h = heldOf(id);
  if (!h?.owner || shown(h).entries.length) return;
  if (h.made) void deleteLedger(id, h.owner);
  forgetHere(id);
}

/** Once `there` is so of what this phone holds; false when it isn't within `ms` (no signal, most likely). */
async function once(id: string, there: (h: Held) => boolean, ms: number): Promise<boolean> {
  run(id)?.syncer.wake();
  for (let left = ms; ; left -= 50) {
    const h = heldOf(id);
    if (!h || left <= 0) return false;
    if (there(h)) return true;
    await new Promise((soon) => window.setTimeout(soon, 50));
  }
}
/** Once the server has the ledger and everything recorded in it here. */
export const sentAll = (id: string, ms: number): Promise<boolean> => once(id, (h) => h.made && !h.waiting.length, ms);

/**
 * What was recorded here sent, and the ledger as the server has it now heard: before anything is done that hangs on how it
 * stands this moment (carrying.ts). False when nothing answers within `ms` (no signal, most likely).
 */
export async function hearNow(id: string, ms = 8000): Promise<boolean> {
  if (!(await sentAll(id, ms))) return false;
  const h = heldOf(id);
  const got = h && (await net.read(id, h.key));
  const now = got?.status === 200 ? got.data : undefined;
  if (!now) return false;
  write(id, (x) => caughtUp(x, now));
  return true;
}

/** The owner locks a ledger, or opens it again. False when it couldn't be done just now (no signal). */
export const lockLedger = (id: string, locked: boolean): Promise<boolean> => run(id)?.syncer.lock(locked) ?? Promise.resolve(false);

/**
 * The owner changes the key that opens a ledger: every invitation sent so far stops working. The
 * phone holds the new key from this moment (`next`), and it is the ledger's key once the server
 * has it, which what the phone holds then shows.
 */
export function rekeyLedger(id: string) {
  run(id)?.syncer.rekey(newKey());
}

/**
 * The phone does something to a ledger. True when the ledger now says what the change was for: it
 * was recorded here (and goes to the server when it can), or it was already so.
 */
export function record(id: string, change: Change): boolean {
  if (isSample(id)) return tryOut(id, change);
  begins(id);
  // (who did it goes with it, for the ledger's record: the person this phone said it is, if it said)
  if (run(id)?.syncer.do(change, meOf(id))) return true;
  const h = heldOf(id);
  return !!h && holds(shown(h), change);
}

/** The same to an example: it is done here, where it stays. */
function tryOut(id: string, change: Change): boolean {
  let done = false;
  write(id, (h) => {
    const next = act(h, change, newId(), Date.now(), meOf(id));
    done = !!next || holds(shown(h), change);
    return next ?? h;
  });
  return done;
}

/** The screen has told the user about these changes that didn't stick. */
export function dismissLost(id: string, changes: string[]) {
  const r = run(id);
  for (const change of changes) r?.syncer.dismiss(change);
}

/** How long a photo waits for the ledger it started. */
const STARTING = 8_000;

/**
 * A receipt photo (or PDF) for one of this ledger's expenses: made smaller, then stored at the
 * server under an id of its own, charged to the account signed in. What comes back is that id
 * (for the expense to keep) and how much of its room the account now uses; or why it couldn't be.
 * Not queued like a change: a photo goes now, or the screen says why it didn't.
 */
export async function sendPhoto(id: string, file: File): Promise<{ ok: true; file: string; used: number; quota: number } | { ok: false; trouble: PhotoTrouble }> {
  // (the photo is what starts the ledger: it is on its way to the server, a moment before the photo can be)
  if (begins(id)) await once(id, (x) => x.made, STARTING);
  const h = heldOf(id);
  if (!h) return { ok: false, trouble: "gone" };
  // (a ledger made with no signal isn't on the server yet: nothing to keep a photo with)
  if (!h.made) return { ok: false, trouble: "notYet" };
  const made = await shrink(file);
  if ("error" in made) return { ok: false, trouble: made.error };
  const fileId = newId();
  const got = await fileNet.put(id, h.key, fileId, made.blob, made.type);
  if (got.data) {
    remember(id, fileId, made.blob);
    return { ok: true, file: fileId, used: got.data.used, quota: got.data.quota };
  }
  return { ok: false, trouble: troubleOf(got.status, got.error) };
}

/** Reading receipts can't be had on this page (the site has no key for it, or this month's is spent): not asked again until the page is opened anew. */
let readingOff = false;
/** Whether a receipt sent now for this ledger may be read: it is on the server (or starts with that photo), and nothing has said reading can't be had, on this page. */
export const readingOn = (id: string) => !readingOff && (!!heldOf(id)?.made || isComing(id));
/**
 * A receipt just sent, read by the server: what it says was paid (null: nothing could be read, or
 * nothing answered). "off": reading isn't to be had now (no key, the month spent, today's used up),
 * and isn't asked for again on this page. "member": it is a member's to ask (docs/membership.md), and
 * who is signed in isn't one, or isn't any more.
 */
export async function readPhoto(id: string, file: string): Promise<Reading | null | "off" | "member"> {
  const h = heldOf(id);
  if (readingOff || !h?.made) return "off";
  const got = await readNet(id, h.key, file);
  if (got.data) return got.data.read;
  if (got.error === "member") return "member";
  if (got.error === "off" || got.error === "budget" || got.error === "limit") {
    readingOff = true;
    return "off";
  }
  return null;
}

/** 小票逐项分: a receipt photo's lines, as readPhoto reads its total ("off" the same way: no more reading here today). */
export async function readItems(id: string, file: string): Promise<Items | null | "off" | "member"> {
  const h = heldOf(id);
  if (readingOff || !h?.made) return "off";
  const got = await itemsNet(id, h.key, file);
  if (got.data) return got.data.items;
  if (got.error === "member") return "member";
  if (got.error === "off" || got.error === "budget" || got.error === "limit") {
    readingOff = true;
    return "off";
  }
  return null;
}

/** Photos this phone has, by "<ledger>/<file>": the picture to show (an address on this page), and what kind of file it is. */
const pictures = new Map<string, Promise<{ url: string; type: string } | null>>();
function remember(id: string, file: string, blob: Blob) {
  pictures.set(`${id}/${file}`, Promise.resolve({ url: URL.createObjectURL(blob), type: blob.type }));
}

/** The keys of the 查看链接 open on this phone, for ledgers it isn't in: each shows the photos on its ledger's expenses, and is kept no longer than the page. */
const shownBy = new Map<string, string>();
export const showPhotosWith = (id: string, view: string) => void shownBy.set(id, view);

/**
 * A ledger's photo, to show: fetched once with the key, then kept while the page is open. Null when
 * it can't be had (gone from the server, or no signal: asked for again next time).
 */
export function photoOf(id: string, file: string): Promise<{ url: string; type: string } | null> {
  const at = `${id}/${file}`;
  const there = pictures.get(at);
  if (there) return there;
  const key = heldOf(id)?.key ?? shownBy.get(id);
  if (!key) return Promise.resolve(null);
  const asked = fileNet.get(id, key, file).then((got) => (got.data ? { url: URL.createObjectURL(got.data), type: got.data.type } : null));
  pictures.set(at, asked);
  // (no answer: not remembered, so it is asked for again)
  void asked.then((got) => got === null && pictures.delete(at));
  return asked;
}

/** A photo no expense keeps any more, taken off the server (its sender's room comes back). Done as best it can: one left behind is found later. */
export function dropPhoto(id: string, file: string) {
  const h = heldOf(id);
  if (h) void fileNet.drop(id, h.key, file);
}

/** A ledger off this phone: its syncer stopped, what is held of it dropped. */
function forgetHere(id: string) {
  running.get(id)?.syncer.stop();
  running.delete(id);
  dropHeld(id);
}

/**
 * A ledger taken off this phone; signed in, and in the account's ledgers, off those too (so it
 * comes back on no phone of the account). That needs the server: false when it couldn't be
 * reached, and nothing changed. The ledger itself stays on the server for the others.
 */
export async function removeLedger(id: string): Promise<boolean> {
  const h = heldOf(id);
  if (!h) return true;
  if (account && h.acct === account && (await mineNet.drop(id)).status !== 200) return false;
  // (off this phone's spare too, if it can be reached: it is only ever read by a phone with nothing left)
  if (nobody && !h.acct) void inTurn(() => phoneNet.drop(id));
  forgetHere(id);
  return true;
}

/** How many lines of the record the server gives at a time (tools/split/src/room/ledger.ts, MAX_BATCH). */
const RECORD_BATCH = 500;
/** No more than this many asked for in all (the server keeps at most 20,000 changes of a ledger). */
const RECORD_MOST = 50_000;

/**
 * A ledger's record from the start, as the server keeps it, asked for a batch at a time. Empty for
 * one not on the server yet (what this phone did is all there is, and the screen has that); null
 * when the server couldn't be reached or wouldn't say.
 */
export async function recordOf(id: string): Promise<Logged[] | null> {
  const h = heldOf(id);
  if (!h) return null;
  // (an example: all that was done to it is here)
  if (isSample(id)) return h.waiting.map((sent, i) => ({ seq: i + 1, at: sent.at, sent }));
  if (!h.made) return [];
  const all: Logged[] = [];
  let after = 0;
  while (all.length < RECORD_MOST) {
    const got = await recordNet(id, h.key, after);
    if (got.status !== 200 || !got.data) return null;
    const more = got.data.changes.filter((l) => l.seq > after);
    all.push(...more);
    if (more.length < RECORD_BATCH) return all;
    after = Math.max(...more.map((l) => l.seq));
  }
  return all;
}

/**
 * Its owner deletes a ledger, for everyone. True when it is gone (or was already), and then it is
 * off this phone too; false when the server couldn't be reached, or this phone isn't its owner
 * after all (and from then on doesn't take itself for one).
 */
export async function eraseLedger(id: string): Promise<boolean> {
  const h = heldOf(id);
  if (!h?.owner || !h.made) return false;
  const got = await deleteLedger(id, h.owner);
  if (got.status === 200 || got.status === 404) {
    forgetHere(id);
    return true;
  }
  if (got.status === 403) write(id, notOwner);
  return false;
}

/** Which person in a ledger this phone's owner is. Signed in, the account keeps it too; nobody signed in, this phone's spare does. */
export function iAm(id: string, member: string) {
  setMe(id, member);
  if (isSample(id)) return;
  const h = heldOf(id);
  if (account && h?.acct === account) void mineNet.put(id, h.key, h.owner, member);
  else void toSpare(id);
}

// ---------- the account's ledgers ----------

/** The changle.ca account signed in on this page; null while nobody is (or it isn't known yet). */
let account: string | null = null;

/**
 * Who is signed in, as the page knows it (`out`: nobody, for sure, not only not known yet). Signing
 * in brings the account's ledgers and sends this phone's. Nobody signed in, this phone's own are
 * gone over with their spare.
 */
export function setAccount(id: string | null, out = false) {
  const before = nobody;
  nobody = out && !id;
  if (id !== account) {
    account = id;
    told.clear();
    heard = null;
    if (id) {
      tellBack(null);
      void syncMine();
      wakeAll();
    } else tellMine({ account: null, state: "idle" });
  }
  if (nobody && !before) void spare();
}

// ---------- what the lists know of a ledger that this phone doesn't ----------

/** What was last said of each ledger by the account's list, or by this phone's spare. */
const told = new Map<string, Mine>();
/** The account whose list has been heard since this page opened; "" for this phone's own spare. */
let heard: string | null = null;

/** What a list has of a ledger and the phone's own copy hasn't: its owner's key, and who they are in it. */
function takeFrom(m: Mine) {
  const h = heldOf(m.id);
  if (h && m.owner && !h.owner) write(m.id, (x) => (x.owner ? x : { ...x, owner: m.owner }));
  if (h && m.me && !meOf(m.id)) setMe(m.id, m.me);
}
/**
 * A list has come: before anything else, the ledgers held already take from it what they lack, and
 * one being joined will as it is held (join1). Someone who comes back by the link in the chat, on a
 * phone that was cleared or a new one, isn't asked again who they are, and still owns what they own.
 */
function hear(whose: string, list: Mine[]) {
  told.clear();
  for (const m of list) told.set(m.id, m);
  list.forEach(takeFrom);
  heard = whose;
  for (const l of listeners) l();
}
/** Has the account's list, which would know who they are, been heard? */
export const useHeard = (who: string | null): boolean => useSyncExternalStore(subscribe, () => heard === who);

// ---------- nobody signed in: the phone's spare at the server ----------

/**
 * Everything this phone kept is gone, and its ledgers are on their way back: "looking", or "failed"
 * when nothing answered. Null when there is nothing to wait for. A phone that was never here is just
 * as empty: which of the two it is, the server says in a cookie of one word (tools/split, phone.ts).
 * That word is there for a signed-in phone too: cleared, it is signed out for the moment it takes the
 * site to find its sign-in again, and the spare has nothing for it. So then it waits a little longer.
 */
const SIGNING_IN_MS = 2500;
let back: "looking" | "failed" | null | undefined;
const backNow = () => {
  if (back === undefined) back = !account && blank() && waiting() ? "looking" : null;
  return back;
};
function waiting(): boolean {
  try {
    return /(?:^|;\s*)split_waiting=1(?:;|$)/.test(document.cookie);
  } catch {
    return false;
  }
}
function tellBack(next: "looking" | "failed" | null) {
  if (back === next) return;
  back = next;
  for (const l of listeners) l();
}
export const useBack = () => useSyncExternalStore(subscribe, backNow);
/** Once more, when nothing answered: from the list's own button, and as a signal or the page comes back. */
export function askAgain() {
  if (back !== "failed" || !nobody) return;
  tellBack("looking");
  void spare();
}

/** Nobody is signed in on this page, for sure (not while the page is finding out). */
let nobody = false;

/** What is asked about the spare is asked one at a time: the first answer gives the phone its cookie, and the next request has to carry it. */
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(ask: () => Promise<T>): Promise<T> {
  const mine = turn.then(ask);
  turn = mine.catch(() => undefined);
  return mine;
}

/** A ledger of this phone's own (no account's), kept in its spare: its keys, and who they are in it. What the server said, 0 for nothing: one that didn't get there does the next day (spare). */
function toSpare(id: string): Promise<number> {
  return inTurn(async () => {
    const h = heldOf(id);
    return nobody && h?.made && !h.acct ? (await phoneNet.put(id, h.key, h.owner, meOf(id))).status : 0;
  });
}

/** The day this phone's own ledgers were last gone over with the spare, and any that should have come back from it and couldn't be read. */
const SPARE = "changle.split.spare";
type Spare = { day: string; missing: string[] };
function lastSpare(): Spare {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(SPARE) ?? "null");
    if (isRecord(p) && isText(p.day) && Array.isArray(p.missing)) return { day: p.day, missing: p.missing.filter(isText) };
  } catch {
    // never gone over, as far as anyone knows
  }
  return { day: "", missing: [] };
}
function keepSpare(now: Spare) {
  try {
    localStorage.setItem(SPARE, JSON.stringify(now));
  } catch {
    // gone over again next time
  }
}
const today = () => new Date(Date.now()).toISOString().slice(0, 10);

/**
 * This phone's own ledgers and the spare of them. A phone that keeps nothing of 两清's at all asks
 * for its ledgers, and has them back, keys and all: that is what the spare is for. (So does one that
 * has never gone over them: it may have been cleared, had no signal, and started something new since.)
 * Any other makes sure, once a day, that the spare has what it has. It never works the other way: the
 * spare takes no ledger off a phone.
 */
async function spare(): Promise<void> {
  const was = lastSpare();
  const lost = blank() || !was.day;
  const own = () => everyHeld().filter((h) => h.made && !h.acct);
  if (!lost && !was.missing.length && (!own().length || was.day === today())) return;
  const got = await inTurn(() => phoneNet.list());
  if (got.status !== 200 || !got.data) return tellBack(backNow() && "failed");
  if (account) got.data.forEach(takeFrom);
  else hear("", got.data);

  // (the oldest first, so the newest ends up on top of the list. Someone signing in meanwhile stops
  // nothing: what comes back is this phone's own, and goes to their account like the rest of it)
  const missing: string[] = [];
  for (const m of [...got.data].reverse()) {
    if (heldOf(m.id) || !(lost || was.missing.includes(m.id))) continue;
    const read = await net.read(m.id, m.key);
    if (read.status === 200 && read.data?.ledger.id === m.id) keepHeld({ ...join(read.data, m.key), ...(m.owner ? { owner: m.owner } : {}) }, m.me);
    else if (read.status === 404) void inTurn(() => phoneNet.drop(m.id));
    // (403: its key was changed since; a new invitation puts it right)
    else if (read.status !== 403) missing.push(m.id);
  }
  begin();
  keepSpare({ day: was.day, missing });
  if (back === "looking" && !got.data.length) window.setTimeout(() => tellBack(null), SIGNING_IN_MS);
  else tellBack(null);
  if (account) return void syncMine();

  const kept = new Map(got.data.map((m) => [m.id, m]));
  for (const { key, owner, server } of own()) {
    const m = kept.get(server.id);
    if (m && m.key === key && (m.owner ?? "") === (owner ?? "") && (m.me ?? "") === (meOf(server.id) ?? "")) continue;
    // (no answer: gone over again next time. A ledger it refuses, deleted or with its key changed, is let be)
    if (!(await toSpare(server.id))) return;
  }
  keepSpare({ day: today(), missing });
}

/** Is this ledger shown in the list for whoever is signed in? (Another account's stay on the phone, out of sight, and still send what they have.) */
export const listed = (h: Pick<Held, "acct">, who: string | null): boolean => !h.acct || h.acct === who;

let mining: Promise<void> | null = null;
let mineAgain = false;

/**
 * How reading the account's ledgers is going, for the list to say so while it has none to show:
 * for which account; "looking" while it is read the first time, "failed" when that had no answer,
 * "done" once it was read (and from then on, for that account). ("idle": nobody signed in.) It
 * only says how the reading goes: what is read, and what is done with it, is as it was.
 */
export type MineState = { account: string | null; state: "idle" | "looking" | "failed" | "done" };
let mineState: MineState = { account: null, state: "idle" };
function tellMine(next: MineState) {
  if (next.account === mineState.account && next.state === mineState.state) return;
  mineState = next;
  for (const l of listeners) l();
}

/**
 * The phone's ledgers and the account's, made one. Asked again while it is going on, it goes once
 * more when it is done. Nothing answered: it is left for the next time (两清 opened, the page
 * back in front, signing in), and said (useMine).
 */
export function syncMine(): Promise<void> {
  if (mining) {
    mineAgain = true;
    return mining;
  }
  mining = (async () => {
    do {
      mineAgain = false;
      const who = account;
      // (read once for this account, it stays so: going again, as the page comes back to the
      // front, is the list keeping up, not looking for the first time)
      const first = !!who && !(mineState.account === who && mineState.state === "done");
      if (who && first) tellMine({ account: who, state: "looking" });
      const read = await mineOnce();
      // (signed out or in as someone else meanwhile: what was found is no one's to say)
      if (who && account === who && (read || first)) tellMine({ account: who, state: read ? "done" : "failed" });
    } while (mineAgain && account);
  })().finally(() => {
    mining = null;
  });
  return mining;
}

/** One go of syncMine. False when the account's list couldn't be read. */
async function mineOnce(): Promise<boolean> {
  const who = account;
  if (!who) return false;
  const got = await mineNet.list();
  if (got.status !== 200 || !got.data || account !== who) return false;
  const list = got.data;
  hear(who, list);
  const theirs = new Map(list.map((m) => [m.id, m]));

  // What the account has and this phone doesn't: read with its key and held, with the owner's key
  // and who they are. The oldest first, so the newest ends up on top of the list.
  for (const m of [...list].reverse()) {
    if (heldOf(m.id)) continue;
    const read = await net.read(m.id, m.key);
    if (account !== who) return false;
    if (read.status === 200 && read.data?.ledger.id === m.id) {
      if (!heldOf(m.id)) keepHeld({ ...join(read.data, m.key), ...(m.owner ? { owner: m.owner } : {}), acct: who }, m.me);
    } else if (read.status === 404) {
      // (deleted by its owner: off the list)
      await mineNet.drop(m.id);
    }
    // (403: its key was changed since; it stays on the list for a new invitation to put right)
  }

  // What this phone has: its own go to the account, the account's are brought up to date.
  for (const h of everyHeld()) {
    if (account !== who) return false;
    const id = h.server.id;
    // (another account's are left alone; one not yet made goes to the account as it is made)
    if ((h.acct && h.acct !== who) || !h.made) continue;
    const m = theirs.get(id);
    if (!m) {
      // The account had it and doesn't now: taken off on another phone, or deleted by its owner.
      // (What is still waiting to go up goes first: until then it stays.)
      if (h.acct === who) {
        if (!h.waiting.length) forgetHere(id);
      } else await toAccount(who, id);
      continue;
    }
    await sameAs(who, h, m);
  }
  return true;
}

/** A ledger this phone has goes to the account's list (or brings it up to date there); held as the account's once the server has it. */
async function toAccount(who: string, id: string): Promise<boolean> {
  const h = heldOf(id);
  if (!h) return false;
  const put = await mineNet.put(id, h.key, h.owner, meOf(id));
  if (put.status !== 200 || account !== who) return false;
  if (h.acct !== who) write(id, (x) => ({ ...x, acct: who }));
  return true;
}

/**
 * A ledger both have: whichever knows more, the other is told. A newer key (the owner changed it
 * on one of the account's phones), the owner's key, who they are: the phone takes what the account
 * has that it hasn't, and the account what the phone has that it hasn't.
 */
async function sameAs(who: string, h: Held, m: Mine): Promise<void> {
  const id = h.server.id;
  takeFrom(m);
  if (h.acct !== who) write(id, (x) => ({ ...x, acct: who }));
  const now = heldOf(id);
  if (!now) return;
  const me = meOf(id);
  if (m.key === now.key && (m.owner ?? "") === (now.owner ?? "") && (m.me ?? "") === (me ?? "")) return;
  if (m.key !== now.key) {
    // Two keys: the one that opens the ledger is the one to keep. The phone's first (the account may
    // not have heard of a change made here), then the account's (it was changed on another phone).
    if (await toAccount(who, id)) return;
    const read = await net.read(id, m.key);
    if (account !== who || read.status !== 200 || read.data?.ledger.id !== id || !heldOf(id)) return;
    const data = read.data;
    write(id, (x) => opened(x, m.key, data));
    run(id)?.syncer.rekeyed();
    return;
  }
  await toAccount(who, id);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** How the sending is going for one ledger, as of now. */
export const syncOf = (id: string): SyncState => running.get(id)?.state ?? IDLE;

/** The same, for a screen: redraws when it changes. */
export const useSync = (id: string): SyncState => useSyncExternalStore(subscribe, () => syncOf(id));

/** How reading the account's ledgers is going (syncMine), for a screen: redraws when it changes. */
export const useMine = (): MineState => useSyncExternalStore(subscribe, () => mineState);
