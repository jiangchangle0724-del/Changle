import { openLedger } from "../../../src/app/relationships";
// This device's copy of the vault, opened: one opening for every screen of the open vault, each of which holds it while
// it is shown (one tab at a time: src/web/idbcache.ts).
import { useEffect, useState } from "preact/hooks";
import { accounts, bookOf, goByFunds } from "../../../src/app/ledger";
import { yearsWanted } from "../../../src/app/onemoney";
import { unsorted } from "../../../src/app/unsorted";
import type { OpenVault } from "../../../src/vault/crypto";
import { MemoryCache } from "../../../src/vault/memory";
import type { Store } from "../../../src/vault/sync";
import { holdCache } from "../../../src/web/idbcache";
import { remoteUntil } from "../../../src/web/remote";
import type { Remote, Synced } from "../../../src/vault/sync";

/**
 * Has ready what some books are told by and others are not: for one with a line that nothing files, the cities' lists of
 * shops (places.ts); for one in more than one currency, the exchange rates that it is told in one by (rates.ts); for one
 * with a payment app's bill in it, what tells the cards' lines that only put money into the app (funds.ts). Whatever
 * comes of it, the book can be shown: without them, those lines are not filed yet, and each currency is added up by itself.
 * It never fails.
 */
export async function priced(store: Store): Promise<void> {
  try {
    // (waited for this long and no longer, script and all: the book is shown without them and drawn again when they come.
    // The demo's shops are made up, and in no city's list)
    if (!demo && !bookOf(store).places && unsorted(store).length)
      await Promise.race([import("./later").then(({ placesSoon }) => placesSoon()).catch(() => undefined), new Promise((done) => setTimeout(done, 300))]);
    if (accounts(store).some((a) => a.wallet && a.wallet !== "cash")) await import("../../../src/app/funds").then(({ fundsOf }) => { if (goByFunds(fundsOf)) dispatchEvent(new Event("rates")); }).catch(() => undefined);
    // (which years: the day in London does)
    if (yearsWanted(store, new Date().toISOString().slice(0, 10)).length) await import("./later").then(({ ratesFor }) => ratesFor(store)).catch(() => undefined);
  } catch { /* (as above) */ }
}

/** For a screen that is up while a first line in another currency is saved or comes from another device: the rates are fetched, and it is drawn again with them. */
export function useRates(store: Store | null): void {
  const [, redraw] = useState(0);
  useEffect(() => {
    const again = (): void => redraw((n) => n + 1);
    addEventListener("rates", again);
    return () => removeEventListener("rates", again);
  }, []);
  useEffect(() => { if (store) void priced(store); }, [store, store?.changes]);
}

/**
 * Something was written down by hand on a screen that does not look after the server itself: kept on this device and
 * sent. False: this device would not keep it (it stays in the open records, and is tried again with the next look).
 */
export async function sendOn(store: Store): Promise<boolean> {
  const remote = roomRemote(); // (now: after a wait it could be the next vault's)
  try { await store.flush(); } catch { return false; }
  await store.sync(remote).catch(() => undefined); // (kept here: it goes the next time a screen looks at the server)
  return true;
}

type ScreenRemote = Remote & { readonly signedOut: number | null; readonly locked: boolean };
let demo: { vault: OpenVault; store: Store; remote: ScreenRemote; sample: () => File } | null = null;
let opened = false;

/** Only the demo entry calls this, once, before rendering. The real app keeps its usual cache and HTTP remote. */
export function setDemoRoom(value: NonNullable<typeof demo>): void {
  if (opened || demo) throw new Error("room already configured");
  demo = value;
}
export const isDemo = (): boolean => demo !== null;
/** Ends what the screens of the open vault still ask of the server, once it is open no more (`closeRoom`). */
let asking = new AbortController();
/** The server, for a screen of the open vault. */
export const roomRemote = (): ScreenRemote => demo?.remote ?? remoteUntil(asking.signal);
export const sampleStatement = (): File => {
  if (!demo) throw new Error("no sample outside the demo");
  return demo.sample();
};

/**
 * The store, how this device keeps it ("none": in memory only, where the browser keeps nothing), and how to let go of
 * it: what the store still has to write into the copy is written first (its last flush, after whatever it is doing),
 * so that a change made just before the screen went is not lost (the review of the transactions screen, finding 2).
 */
export type Room = { store: Store; cache: "ok" | "none"; release: () => void };

/**
 * One opening of this device's copy for all the screens of an open vault. Each screen holds it while it is shown, and
 * between one and the next it stays open: the next is drawn at once, from the same records, and does not wait for what
 * the last one was still sending (on a dead network that took ten seconds, and then called this very page "another
 * tab"). Nothing is held that the open vault does not hold already: its key is there for as long as it is open.
 *
 * What a screen changed and this device would not write (a full disk) stays in these records, and they stay open for as
 * long as that is so: the next screen's own look at the server tries to write it again first, and says so when it cannot.
 */
type Opening = {
  vault: OpenVault;
  got: Promise<Room | "taken">;
  /** how many screens hold it now, and works on all of its records (`renewing`) */
  held: number;
  /** runs while none does (`LINGER_MS`) */
  idle?: ReturnType<typeof setTimeout>;
  /** its records are being put anew: over once they are, or once that failed */
  renewed?: Promise<void>;
};
let open: Opening | null = null;
/** How many times a vault has closed here: a screen that was still waiting for its copy then does not get one after all. */
let closings = 0;
/** How long the copy stays open once no screen holds it (a menu, a page of words): then another tab may take it. */
export const LINGER_MS = 30_000;

async function take(vault: OpenVault): Promise<Room | "taken"> {
  const held = await holdCache();
  if (held === "taken") return "taken";
  try {
    const store = await openLedger(vault, held === "unavailable" ? new MemoryCache() : held.cache);
    return { store, cache: held === "unavailable" ? "none" : "ok", release: held === "unavailable" ? () => undefined : () => held.release(store.flush()) };
  } catch (e) {
    if (held !== "unavailable") held.release();
    throw e;
  }
}

/** The copy closed: what is still to be written is written first, and until then this page does not take it again. */
function close(which: Opening): void {
  clearTimeout(which.idle);
  if (open === which) open = null;
  void which.got.then((room) => room !== "taken" && room.release(), () => undefined);
}

function hold(which: Opening): void {
  which.held++;
  clearTimeout(which.idle);
}
/** With nobody left to hold it, it closes after a while: not under what still goes on, nor with a change only it has. */
function leave(which: Opening): void {
  if (--which.held || open !== which) return;
  which.idle = setTimeout(async () => {
    const room = await which.got, kept = room !== "taken" && (await room.store.settled().then(() => true, () => false));
    // (a screen came meanwhile, or the vault closed)
    if (which.held || open !== which) return;
    if (kept) return close(which);
    hold(which);
    leave(which);
  }, LINGER_MS);
}

/**
 * Closes the copy at once, for a vault that locked, was signed out of or erased: its records do not wait in memory, nor
 * for an answer from the server. (A request that is cut off is one whose answer is not known, as on a lost connection.)
 */
export function closeRoom(): void {
  closings++;
  asking.abort();
  asking = new AbortController();
  if (open) close(open);
}

type Renewal = Promise<Synced>;
/**
 * Work that puts all the records of the open copy anew (the server's taken in place of this device's, or the two put
 * together). It holds the copy itself, whatever screen is shown. A screen that comes while it goes on waits for its end,
 * and it and every later one opens the copy afresh: what it changed in the records as they were would be gone with them
 * (the review of #1856, finding 1).
 */
export function renewing(work: Renewal): Renewal {
  const mine = open;
  if (mine) {
    hold(mine);
    mine.renewed = work.then(() => leave(mine), () => leave(mine));
  }
  return work;
}

/** Opens this device's copy of the vault. "taken": another tab of this browser has it open. Nothing is asked of the server. */
export async function openRoom(vault: OpenVault): Promise<Room | "taken"> {
  opened = true;
  if (demo) {
    if (vault !== demo.vault) throw new Error("another demo vault");
    await priced(demo.store);
    return { store: demo.store, cache: "none", release: () => void demo!.store.flush() };
  }
  const closed = closings, still = (): void => { if (closed !== closings) throw new Error("vault closed"); };
  while (open?.vault === vault && open.renewed) {
    const was: Opening = open;
    await was.renewed;
    still();
    if (open === was) close(was);
  }
  if (open && open.vault !== vault) close(open);
  const joined = open !== null, mine = (open ??= { vault, got: take(vault), held: 0 });
  hold(mine);
  let room: Room | "taken";
  try {
    room = await mine.got;
  } catch (e) {
    if (open === mine) open = null; // (the next screen tries afresh)
    throw e;
  }
  still();
  const alone = room === "taken" || room.cache === "none";
  // (another tab has it, or this window keeps nothing: each screen asks for itself, as each always did, and one that came
  // while the first was asking has a copy of its own in memory too)
  if (alone && open === mine) open = null;
  if (room === "taken") return room;
  if (alone && joined) room = { ...room, store: await openLedger(vault, new MemoryCache()) };
  // (not while the copy is being taken: a vault that closes then would wait for the rates before it could let go of it.
  // And for every screen: a first line in another currency may have come since the copy was opened)
  await priced(room.store);
  still();
  if (alone) return room;
  const { store, cache } = room;
  let gone = false;
  return {
    store,
    cache,
    release: () => {
      if (gone) return;
      gone = true;
      // (what this screen changed is written now, not when the copy closes)
      void store.flush().catch(() => undefined);
      leave(mine);
    },
  };
}
