// One ledger on the server: the ledger itself, the key that opens it, and every change it has been
// sent. Plain logic over a small store, so the tests run it without Cloudflare; the Durable Object
// in src/server/worker.ts wraps it and keeps the store in SQLite.
//
// The rules for a change (what it does, that it counts once, what is refused) are not here: they
// are the phone's own, in site/src/split/changes.ts, so the phone and the server can't disagree.
// What is here is what only a server has: who may open the ledger, the order changes arrived in,
// and the record of them.
//
// Who may open it: whoever holds the key in the invitation link. The room never keeps the key,
// only its SHA-256 fingerprint.
//
// Its owner is the phone that made it, which holds a second key nobody else is given. That key
// opens three doors only: changing the invitation's key (the old one is turned away from then on),
// locking the ledger (it can be read, and takes no changes, until the owner opens it again), and
// deleting it. A deleted ledger is gone for everyone, and its id can't be used for another. And one
// kind of change is theirs alone (锁定怎么转, Steve, 2026-12-30): sent by anybody else it changes nothing.
//
// Receipt photos and files: the bytes are in the bucket (src/server/worker.ts), and the ledger
// keeps a list of what is there, each with whose account sent it. Whoever holds the key reads them,
// and takes one off; storing one also needs a sign-in, which is the Worker's to check, as is how
// much room the sender's account has (account.ts). A locked ledger takes no new file and lets none go.
//
// A file no expense on the ledger uses (taken off one, or on one deleted) is kept UNUSED_DAYS from
// when it stopped being used, so 改回去 and 恢复 in the record can still bring it back; the nightly
// check lets it go after that. Its sender can let it go sooner, from their account (the storage
// page), unless it was stored less than SETTLING_MS ago: then it may be on its way onto an expense
// that is still being written. A deleted account's files all go.
import { accept, isOwners, parseSent, type Sent, type Took } from "../../../../site/src/split/changes";
import { MAX_MEMBERS, type Ledger, type Member } from "../../../../site/src/split/core";
import { NAME_MAX, startLedger, tidy } from "../../../../site/src/split/ops";
import { isKnown } from "../../../../site/src/split/currencies";

/** Changes one request may carry. */
export const MAX_BATCH = 500;
/** Changes one ledger remembers having been sent, counted or not. Past this it takes no more. */
export const MAX_SENT = 20_000;
/** A ledger's id, as phones make them and the site's address takes them (site/src/router.ts). */
export const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const MEMBER_ID = /^[A-Za-z0-9_-]{1,64}$/;
const TEXT_MOST = 400;

export type Meta = {
  /** the fingerprint of the key that opens this ledger */
  keyHash: string;
  /** the fingerprint of its owner's key; a ledger made before there were owners has none, and no owner */
  ownerHash?: string;
  /** the fingerprint of its 查看链接's key, which lets people look (at the photos on its expenses too) and do nothing else; none until one is made */
  viewHash?: string;
  /**
   * the changle.ca account that started it, and what it is called there: whoever signed in with the owner's key. For
   * what is meant for them alone (an email a friend leaves them); no phone is ever told.
   */
  by?: { id: string; name: string };
  madeAt: number;
  /** how many changes have counted: the last one's number */
  seq: number;
  /** how many changes it has been sent, counted or not */
  sent: number;
};
/**
 * One line of the record: a change that counted (its number, when the server took it, and the
 * change as it was sent), or the ledger being locked or opened again by its owner.
 */
export type LoggedChange = { seq: number; at: number; sent: Sent };
export type LoggedLock = { seq: number; at: number; lock: boolean };
export type Logged = LoggedChange | LoggedLock;
export type Snapshot = { seq: number; ledger: Ledger };

/** A receipt photo or file kept with a ledger: its id (the phone's), its size in bytes, what kind it is, whose account sent it, and when. */
export type StoredFile = { id: string; size: number; type: string; by: string; at: number };
/** A file as anyone holding the key is told of it: not whose account sent it. */
export type FileInfo = Omit<StoredFile, "by">;
/** The most files one ledger keeps. */
export const MAX_LEDGER_FILES = 2000;
const info = ({ by: _by, ...rest }: StoredFile): FileInfo => rest;
/** How long a file no expense uses is kept: as long as a deleted expense can be brought back (site/src/split/history.ts, RESTORE_DAYS). */
export const UNUSED_DAYS = 30;
/** A file on no expense, stored less than this long ago, may be on its way onto one (记一笔 still open). */
export const SETTLING_MS = 60 * 60 * 1000;
const DAY_MS = 86_400_000;
/** How many of one account's files, and how big. */
export type Count = { count: number; bytes: number };
/** One account's files in a ledger: all of them, and those no expense uses that it may clear now. */
export type Usage = Count & { unused: Count };

/**
 * The files the ledger's expenses use: those on an expense still in it. A file on a deleted one
 * isn't, from when it was deleted (`since`); one used again is used.
 */
export function usedFiles(ledger: Ledger): { used: Set<string>; since: Map<string, number> } {
  const used = new Set<string>();
  const since = new Map<string, number>();
  for (const e of ledger.entries) {
    if (e.kind !== "expense" || !e.files) continue;
    for (const f of e.files) {
      if (e.gone === undefined) used.add(f);
      else since.set(f, Math.min(since.get(f) ?? Infinity, e.gone));
    }
  }
  for (const f of used) since.delete(f);
  return { used, since };
}

export interface Store {
  load(): { meta: Meta; ledger: Ledger } | null;
  save(meta: Meta, ledger: Ledger): void;
  /** Has this ledger been sent a change with this id, and did it count? Undefined when it hasn't. */
  seen(id: string): boolean | undefined;
  /** Remember a change's id and whether it counted, and the change itself when it did. */
  keep(id: string, logged: LoggedChange | null): void;
  /** Add a line to the record that is no phone's change (the ledger locked, or opened again). */
  note(logged: LoggedLock): void;
  /** The changes that counted after number `seq`, oldest first, at most `limit` of them. */
  since(seq: number, limit: number): Logged[];
  /** Everything kept for this ledger is deleted, and only when it was deleted is kept. */
  wipe(now: number): void;
  /** When this ledger was deleted; null when it wasn't. */
  buried(): number | null;
  /** Every file kept, the first stored first. */
  files(): StoredFile[];
  file(id: string): StoredFile | null;
  putFile(file: StoredFile): void;
  /** A file off the list (its mark, if it has one, with it). */
  dropFile(id: string): void;
  fileCount(): number;
  /** The files the nightly check found no expense uses, each with since when. */
  unused(): Map<string, number>;
  markUnused(id: string, since: number): void;
  clearUnused(id: string): void;
}

/** "owner": not the owner's key (or the ledger has no owner). "locked": the ledger is locked and this would change it. */
export type ErrorCode = "gone" | "exists" | "bad" | "key" | "full" | "owner" | "locked";
export type Fail = { ok: false; error: ErrorCode };
export type Ok<T = object> = { ok: true } & T;
const fail = (error: ErrorCode): Fail => ({ ok: false, error });

/** The ledger a phone asks to have made, or null when it isn't one: one to thirty people with names of their own (someone can start one alone and send the link: the others come in by themselves), a currency the site knows. */
function newLedger(x: { id: unknown; name: unknown; currency: unknown; members: unknown }): Ledger | null {
  if (typeof x.id !== "string" || !ID_RE.test(x.id) || typeof x.name !== "string" || x.name.length > TEXT_MOST) return null;
  if (!isKnown(x.currency)) return null;
  if (!Array.isArray(x.members) || x.members.length < 1 || x.members.length > MAX_MEMBERS) return null;
  const members: Member[] = [];
  for (const m of x.members as unknown[]) {
    if (typeof m !== "object" || m === null) return null;
    const { id, name } = m as { id?: unknown; name?: unknown };
    if (typeof id !== "string" || !MEMBER_ID.test(id) || typeof name !== "string" || name.length > TEXT_MOST) return null;
    const kept = tidy(name, NAME_MAX);
    if (!kept || members.some((y) => y.id === id || y.name.toLowerCase() === kept.toLowerCase())) return null;
    members.push({ id, name: kept });
  }
  const ledger = startLedger(x.id, x.name, x.currency, members);
  return ledger.name ? ledger : null;
}

export class LedgerRoom {
  private meta: Meta | null = null;
  private ledger: Ledger | null = null;

  constructor(private store: Store) {
    const kept = store.load();
    if (kept) {
      this.meta = kept.meta;
      this.ledger = kept.ledger;
    }
  }

  /** Does this key open the ledger? (No key opens one that isn't there.) */
  opens(keyHash: string | null): boolean {
    return this.meta !== null && keyHash !== null && keyHash === this.meta.keyHash;
  }

  /** Does this key let someone look at the ledger? Its own key does, and its 查看链接's, which does nothing else. */
  shows(keyHash: string | null): boolean {
    return this.opens(keyHash) || (this.meta?.viewHash !== undefined && keyHash !== null && keyHash === this.meta.viewHash);
  }

  /** Is this the owner's key? (No key is, for a ledger with no owner.) */
  owns(ownerHash: string | null): boolean {
    return this.meta?.ownerHash !== undefined && ownerHash !== null && ownerHash === this.meta.ownerHash;
  }

  /** The account signed in with the owner's key: it started the ledger. Is it the owner's key? */
  startedBy(ownerHash: string | null, account: { id: string; name: string }): boolean {
    if (!this.owns(ownerHash) || !this.meta || !this.ledger) return false;
    if (this.meta.by?.id !== account.id || this.meta.by.name !== account.name) {
      this.meta = { ...this.meta, by: { id: account.id, name: account.name } };
      this.store.save(this.meta, this.ledger);
    }
    return true;
  }

  /** That account is deleted: the ledger stays, and is nobody's there. */
  leftBy(account: string): void {
    if (!this.meta || !this.ledger || this.meta.by?.id !== account) return;
    const { by: _gone, ...rest } = this.meta;
    this.meta = rest;
    this.store.save(this.meta, this.ledger);
  }

  /** For whoever holds the owner's key, which is about to delete it: its id, and the account that started it. Null when nobody signed in has, or it isn't theirs to delete. */
  ownersOwn(ownerHash: string | null): { id: string; account: string } | null {
    return this.owns(ownerHash) && this.meta?.by && this.ledger ? { id: this.ledger.id, account: this.meta.by.id } : null;
  }

  /** Who started it, for whoever holds its key: null when nobody signed in has said so. */
  starter(keyHash: string | null): Ok<{ by: { id: string; name: string } | null; ledger: Ledger }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    return this.opens(keyHash) ? { ok: true, by: this.meta.by ?? null, ledger: this.ledger } : fail("key");
  }

  snapshot(): Snapshot | null {
    return this.meta && this.ledger ? { seq: this.meta.seq, ledger: this.ledger } : null;
  }

  /**
   * A new ledger, opened by this key from now on, and owned by whoever holds the owner's key (when
   * one is given). Asked for again with the same key (a phone that wasn't sure its request
   * arrived), it is the ledger already made, as it stands now, with the owner it had.
   */
  create(input: { id: unknown; name: unknown; currency: unknown; members: unknown; keyHash: string; ownerHash?: string | null; now: number }): Ok<Snapshot> | Fail {
    // (a deleted ledger's id isn't made into another: the phones that had it would open a stranger's)
    if (this.store.buried() !== null) return fail("gone");
    if (this.meta) return this.meta.keyHash === input.keyHash ? { ok: true, ...this.snapshot()! } : fail("exists");
    const ledger = newLedger(input);
    // (the owner's key is nobody else's: never the one that goes out in the invitation)
    if (!ledger || input.ownerHash === input.keyHash) return fail("bad");
    this.meta = { keyHash: input.keyHash, ...(input.ownerHash ? { ownerHash: input.ownerHash } : {}), madeAt: input.now, seq: 0, sent: 0 };
    this.ledger = ledger;
    this.store.save(this.meta, ledger);
    return { ok: true, ...this.snapshot()! };
  }

  read(keyHash: string | null): Ok<Snapshot> | Fail {
    if (!this.meta) return fail("gone");
    return this.opens(keyHash) ? { ok: true, ...this.snapshot()! } : fail("key");
  }

  /** The ledger as it stands, to look at: with its key, or only its 查看链接's (`read` is for the key alone). */
  look(keyHash: string | null): Ok<Snapshot> | Fail {
    if (!this.meta) return fail("gone");
    if (this.opens(keyHash)) return { ok: true, ...this.snapshot()! };
    if (!this.shows(keyHash)) return fail("key");
    // a 查看链接 sees the ledger as its people do, but nobody's 收款方式 or 收款码: those are for the people paying them
    const { seq, ledger } = this.snapshot()!;
    return { ok: true, seq, ledger: { ...ledger, members: ledger.members.map((m) => ({ id: m.id, name: m.name, ...(m.away ? { away: m.away } : {}) })) } };
  }

  /**
   * Whoever holds the key makes the ledger's 查看链接: from now on this other key lets people look,
   * and does nothing else. The phones make it from the ledger's key, so it is the same from every
   * one of them and making it again changes nothing. A locked ledger can have one: it isn't a change
   * to the ledger, and nothing is put in its record. It is never the ledger's own key, or its owner's.
   */
  view(keyHash: string | null, viewHash: string): Ok<{ changed: boolean }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    if (viewHash === this.meta.keyHash || viewHash === this.meta.ownerHash) return fail("bad");
    const changed = viewHash !== this.meta.viewHash;
    if (changed) {
      this.meta = { ...this.meta, viewHash };
      this.store.save(this.meta, this.ledger);
    }
    return { ok: true, changed };
  }

  /**
   * Take what one phone sent: its changes, oldest first. They are taken in that order, each one
   * counting once however often it is sent. A request with anything in it that isn't a change is
   * turned away whole, so a phone never has half of what it sent taken. `ownerHash`: the owner's key,
   * when the phone sent it along, for what only the owner changes (changes.ts, isOwners).
   */
  push(keyHash: string | null, raw: unknown, now: number, ownerHash: string | null = null): Ok<Snapshot & { took: Took[] }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    if (!Array.isArray(raw) || raw.length > MAX_BATCH) return fail("bad");
    const sent: Sent[] = [];
    for (const x of raw as unknown[]) {
      const s = parseSent(x);
      if (!s) return fail("bad");
      sent.push(s);
    }
    const fresh = new Set(sent.map((s) => s.id).filter((id) => this.store.seen(id) === undefined));
    // Locked, it takes nothing new. What it took before it still answers for: a phone whose answer
    // was lost has to hear that its change is in, or it would say the change is stuck outside.
    if (this.ledger.locked !== undefined && fresh.size) return fail("locked");
    if (this.meta.sent + fresh.size > MAX_SENT) return fail("full");

    const meta = { ...this.meta };
    let ledger = this.ledger;
    const took: Took[] = [];
    // accept() asks whether a change was sent before and says whether this one counted; the
    // store is told below, with the record of it when it did
    const seen = { get: (id: string) => this.store.seen(id), set: () => undefined };
    for (const s of sent) {
      const before = this.store.seen(s.id) !== undefined;
      const got = !before && isOwners(s.change) && !this.owns(ownerHash) ? { ledger, took: "nothing" as const } : accept(ledger, seen, s);
      took.push(got.took);
      if (before) continue;
      meta.sent += 1;
      ledger = got.ledger;
      this.store.keep(s.id, got.took === "new" ? { seq: ++meta.seq, at: now, sent: s } : null);
    }
    if (meta.sent !== this.meta.sent) {
      this.meta = meta;
      this.ledger = ledger;
      this.store.save(meta, ledger);
    }
    return { ok: true, ...this.snapshot()!, took };
  }

  /**
   * The owner changes the key: from now on only the new one opens the ledger, and the old
   * invitation is turned away, and so is its 查看链接 (the phones make the next one from the new key).
   * Nothing in the ledger changes. Asked again with the same new key (the answer was lost), it is
   * already so.
   */
  rekey(ownerHash: string | null, nextHash: string): Ok<Snapshot & { changed: boolean }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.owns(ownerHash)) return fail("owner");
    if (nextHash === this.meta.ownerHash) return fail("bad");
    const changed = nextHash !== this.meta.keyHash;
    if (changed) {
      const { viewHash: _let, ...meta } = this.meta;
      this.meta = { ...meta, keyHash: nextHash };
      this.store.save(this.meta, this.ledger);
    }
    return { ok: true, ...this.snapshot()!, changed };
  }

  /**
   * The owner locks the ledger, or opens it again. It is something everyone sees in the ledger, so
   * it has a number of its own and a line in the record, like a change. Asked for what is already
   * so, nothing happens (a ledger locked twice keeps the time it was first locked).
   */
  lock(ownerHash: string | null, locked: unknown, now: number): Ok<Snapshot & { changed: boolean }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.owns(ownerHash)) return fail("owner");
    if (typeof locked !== "boolean") return fail("bad");
    if (locked === (this.ledger.locked !== undefined)) return { ok: true, ...this.snapshot()!, changed: false };
    const { locked: _since, ...open } = this.ledger;
    const ledger: Ledger = locked ? { ...open, locked: now } : open;
    const meta = { ...this.meta, seq: this.meta.seq + 1 };
    this.store.note({ seq: meta.seq, at: now, lock: locked });
    this.meta = meta;
    this.ledger = ledger;
    this.store.save(meta, ledger);
    return { ok: true, ...this.snapshot()!, changed: true };
  }

  /**
   * The owner deletes the ledger: everything kept for it goes, and from then on it is gone for
   * everyone (404), the owner included. There is no undoing it. What comes back is its id and the
   * files it kept, for the bucket to let go of them and their senders' accounts to have the room back.
   */
  wipe(ownerHash: string | null, now: number): Ok<{ id: string; files: StoredFile[] }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.owns(ownerHash)) return fail("owner");
    const id = this.ledger.id;
    const files = this.store.files();
    this.store.wipe(now);
    this.meta = null;
    this.ledger = null;
    return { ok: true, id, files };
  }

  /**
   * May a file with this id be stored here, by whoever holds this key? The file already kept with
   * that id, when there is one (a phone sending it again: nothing more is stored or charged);
   * refused when the ledger is locked, or keeps as many files as it may.
   */
  mayStore(keyHash: string | null, id: string): Ok<{ kept: FileInfo | null }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    const kept = this.store.file(id);
    if (kept) return { ok: true, kept: info(kept) };
    if (this.ledger.locked !== undefined) return fail("locked");
    if (this.store.fileCount() >= MAX_LEDGER_FILES) return fail("full");
    return { ok: true, kept: null };
  }

  /** A file is in the bucket now: it goes on the ledger's list. Told again, it is there already, as it was first kept. */
  stored(file: StoredFile): Ok<{ file: FileInfo }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    const kept = this.store.file(file.id);
    if (kept) return { ok: true, file: info(kept) };
    if (this.ledger.locked !== undefined) return fail("locked");
    if (this.store.fileCount() >= MAX_LEDGER_FILES) return fail("full");
    this.store.putFile(file);
    return { ok: true, file: info(file) };
  }

  /** One file, for whoever holds the key ("gone" when there is none with that id). */
  file(keyHash: string | null, id: string): Ok<{ file: FileInfo }> | Fail {
    if (!this.meta) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    const kept = this.store.file(id);
    return kept ? { ok: true, file: info(kept) } : fail("gone");
  }

  /**
   * One file, to look at: for whoever holds the key, any the ledger keeps; through its 查看链接, one that is on an expense
   * in the ledger now (Steve, 2027-01-02: 别的玩家点进去某个账单，应该能看到我上传的receipt). One taken off its expense, or whose
   * expense was deleted, is kept a while for the record only, and the link shows neither.
   */
  showFile(keyHash: string | null, id: string): Ok<{ file: FileInfo }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (this.opens(keyHash)) return this.file(keyHash, id);
    if (!this.shows(keyHash)) return fail("key");
    const kept = this.store.file(id);
    return kept && usedFiles(this.ledger).used.has(id) ? { ok: true, file: info(kept) } : fail("gone");
  }

  /** Every file kept with the ledger, the first stored first, for whoever holds the key. */
  listFiles(keyHash: string | null): Ok<{ files: FileInfo[] }> | Fail {
    if (!this.meta) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    return { ok: true, files: this.store.files().map(info) };
  }

  /**
   * Whoever holds the key takes a file off the ledger (not while it is locked). What comes back is
   * its record, whose account sent it included: the bucket lets go of it, and that account has the
   * room back. Taken off twice, it is gone.
   */
  unstore(keyHash: string | null, id: string): Ok<{ file: StoredFile }> | Fail {
    if (!this.meta || !this.ledger) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    const kept = this.store.file(id);
    if (!kept) return fail("gone");
    if (this.ledger.locked !== undefined) return fail("locked");
    this.store.dropFile(id);
    return { ok: true, file: kept };
  }

  /**
   * The nightly check. Every file no expense uses is marked from when it stopped being used (one on
   * a deleted expense, from when that was deleted; any other, from the first night it is found
   * so); one used again loses its mark. Those marked UNUSED_DAYS ago or more come off the list, and
   * are returned for the bucket to let go of them and their senders to have the room back. What is
   * left: how many files the ledger still keeps. (Locked or not: what nobody can see isn't the
   * lock's to keep.)
   */
  nightly(now: number): { gone: StoredFile[]; left: number } {
    if (!this.meta || !this.ledger) return { gone: [], left: 0 };
    const { used, since } = usedFiles(this.ledger);
    const marks = this.store.unused();
    const gone: StoredFile[] = [];
    for (const f of this.store.files()) {
      if (used.has(f.id)) {
        if (marks.has(f.id)) this.store.clearUnused(f.id);
        continue;
      }
      const from = Math.min(marks.get(f.id) ?? now, since.get(f.id) ?? now);
      if (now - from >= UNUSED_DAYS * DAY_MS) {
        this.store.dropFile(f.id);
        gone.push(f);
      } else if (marks.get(f.id) !== from) this.store.markUnused(f.id, from);
    }
    // (a mark left from a file gone some other way)
    for (const id of marks.keys()) if (!this.store.file(id)) this.store.clearUnused(id);
    return { gone, left: this.store.fileCount() };
  }

  /** Is this file on the list? */
  keeps(id: string): boolean {
    return this.meta !== null && this.store.file(id) !== null;
  }

  /** One account's files here, and of those how many it may clear now. Null when the ledger isn't there. */
  usage(account: string, now: number): Usage | null {
    if (!this.meta || !this.ledger) return null;
    const { used } = usedFiles(this.ledger);
    const all: Count = { count: 0, bytes: 0 };
    const unused: Count = { count: 0, bytes: 0 };
    for (const f of this.store.files()) {
      if (f.by !== account) continue;
      all.count += 1;
      all.bytes += f.size;
      if (!used.has(f.id) && now - f.at >= SETTLING_MS) {
        unused.count += 1;
        unused.bytes += f.size;
      }
    }
    return { ...all, unused };
  }

  /**
   * An account clears its files here that no expense uses (and that weren't stored just now): off
   * the list, and returned for the bucket and the account. 改回去 can't bring them back after this.
   */
  dropUnused(account: string, now: number): StoredFile[] {
    if (!this.meta || !this.ledger) return [];
    const { used } = usedFiles(this.ledger);
    const gone = this.store.files().filter((f) => f.by === account && !used.has(f.id) && now - f.at >= SETTLING_MS);
    for (const f of gone) this.store.dropFile(f.id);
    return gone;
  }

  /** An account is deleted: every file it sent here comes off the list, and is returned for the bucket. (Expenses keep their ids, and show the photo as gone.) */
  dropBy(account: string): StoredFile[] {
    if (!this.meta) return [];
    const gone = this.store.files().filter((f) => f.by === account);
    for (const f of gone) this.store.dropFile(f.id);
    return gone;
  }

  /** One account's files as the list has them, for the account's nightly check; null when the ledger isn't there. */
  filesBy(account: string): StoredFile[] | null {
    if (!this.meta) return null;
    return this.store.files().filter((f) => f.by === account);
  }

  /** The record after number `seq` (who changed what, in order, and when it was locked or opened), at most MAX_BATCH lines at a time. */
  since(keyHash: string | null, seq: unknown): Ok<{ seq: number; changes: Logged[] }> | Fail {
    if (!this.meta) return fail("gone");
    if (!this.opens(keyHash)) return fail("key");
    if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) return fail("bad");
    return { ok: true, seq: this.meta.seq, changes: this.store.since(seq, MAX_BATCH) };
  }
}

/** A store that lives only as long as the test does. */
export function memoryStore(): Store & { ids: Map<string, boolean>; log: Logged[]; kept: Map<string, StoredFile>; marks: Map<string, number> } {
  let kept: { meta: Meta; ledger: Ledger } | null = null;
  const ids = new Map<string, boolean>();
  const log: Logged[] = [];
  const files = new Map<string, StoredFile>();
  const marks = new Map<string, number>();
  let buried: number | null = null;
  return {
    ids,
    log,
    kept: files,
    marks,
    unused: () => new Map(marks),
    markUnused(id, since) {
      marks.set(id, since);
    },
    clearUnused(id) {
      marks.delete(id);
    },
    files: () => [...files.values()].map((f) => structuredClone(f)),
    file: (id) => (files.has(id) ? structuredClone(files.get(id)!) : null),
    putFile(f) {
      files.set(f.id, structuredClone(f));
    },
    dropFile(id) {
      files.delete(id);
      marks.delete(id);
    },
    fileCount: () => files.size,
    load: () => (kept ? structuredClone(kept) : null),
    save(meta, ledger) {
      kept = structuredClone({ meta, ledger });
    },
    seen: (id) => ids.get(id),
    keep(id, logged) {
      ids.set(id, logged !== null);
      if (logged) log.push(structuredClone(logged));
    },
    note(logged) {
      log.push(structuredClone(logged));
    },
    since: (seq, limit) => log.filter((l) => l.seq > seq).slice(0, limit),
    wipe(now) {
      kept = null;
      ids.clear();
      log.length = 0;
      files.clear();
      marks.clear();
      buried = now;
    },
    buried: () => buried,
  };
}
