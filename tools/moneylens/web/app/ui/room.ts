import { openLedger } from "../../../src/app/relationships";
// This device's copy of the vault, opened: one opening for every screen of the open vault, each of which holds it while
// it is shown (one tab at a time: src/web/idbcache.ts).
import { useEffect, useState } from "preact/hooks";
import { accounts, goByFunds } from "../../../src/app/ledger";
import { yearsWanted } from "../../../src/app/onemoney";
import type { OpenVault } from "../../../src/vault/crypto";
import { MemoryCache } from "../../../src/vault/memory";
import type { Store } from "../../../src/vault/sync";
import { holdCache } from "../../../src/web/idbcache";
import { HttpRemote } from "../../../src/web/remote";
import type { Remote } from "../../../src/vault/sync";

/**
 * Has the exchange rates ready that a book in more than one currency is told in one by (rates.ts), and, for one with a
 * payment app's bill in it, what tells the cards' lines that only put money into the app (funds.ts); nothing for any
 * other. Whatever comes of it, the book can be shown: without them, each currency is added up by itself.
 */
export async function priced(store: Store): Promise<void> {
  if (accounts(store).some((a) => a.wallet && a.wallet !== "cash")) await import("../../../src/app/funds").then(({ fundsOf }) => { if (goByFunds(fundsOf)) dispatchEvent(new Event("rates")); }).catch(() => undefined);
  // (which years: the day in London does)
  if (yearsWanted(store, new Date().toISOString().slice(0, 10)).length) await import("./rates").then(({ ratesFor }) => ratesFor(store)).catch(() => undefined);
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

/** Something was written down by hand on a screen that does not look after the server itself: kept on this device and sent. */
export async function sendOn(store: Store): Promise<void> {
  try {
    await store.flush();
    await store.sync(roomRemote());
  } catch { /* (kept here: it goes the next time a screen looks at the server) */ }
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
export const roomRemote = (): ScreenRemote => demo?.remote ?? new HttpRemote();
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
 */
type Opening = {
  vault: OpenVault;
  got: Promise<Room | "taken">;
  /** how many screens hold it now */
  screens: number;
  /** runs while none does (`LINGER_MS`) */
  idle?: ReturnType<typeof setTimeout>;
  /** it could not be written when the last screen let go of it */
  stale?: true;
};
let open: Opening | null = null;
/** How long the copy stays open once no screen holds it (a menu, a page of words): then another tab may take it. */
export const LINGER_MS = 30_000;

async function take(vault: OpenVault): Promise<Room | "taken"> {
  const held = await holdCache();
  if (held === "taken") return "taken";
  try {
    const store = await openLedger(vault, held === "unavailable" ? new MemoryCache() : held.cache);
    await priced(store);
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

/** Closes the copy at once, for a vault that locked, was signed out of or erased: its records do not wait in memory. */
export function closeRoom(): void {
  if (open) close(open);
}

/** Opens this device's copy of the vault. "taken": another tab of this browser has it open. Nothing is asked of the server. */
export async function openRoom(vault: OpenVault): Promise<Room | "taken"> {
  opened = true;
  if (demo) {
    if (vault !== demo.vault) throw new Error("another demo vault");
    await priced(demo.store);
    return { store: demo.store, cache: "none", release: () => void demo!.store.flush() };
  }
  if (open && (open.vault !== vault || open.stale)) close(open);
  const before = open !== null, mine = (open ??= { vault, got: take(vault), screens: 0 });
  mine.screens++;
  clearTimeout(mine.idle);
  const forget = (): void => {
    if (open === mine) open = null;
  };
  let room: Room | "taken";
  try {
    room = await mine.got;
  } catch (e) {
    forget(); // (the next screen tries afresh)
    throw e;
  }
  // (another tab has it, or this window keeps nothing: each screen asks for itself, as each always did)
  if (room === "taken" || room.cache === "none") {
    forget();
    return room;
  }
  const { store, cache } = room;
  // (open already: a first line in another currency may have come since)
  if (before) await priced(store);
  let gone = false;
  return {
    store,
    cache,
    release: () => {
      if (gone) return;
      gone = true;
      // What this screen changed is written now. A copy that will not be written (a full disk; a phone that closed the
      // storage of a page left for long) is opened anew for the next screen, as every screen used to do.
      void store.flush().then(() => void delete mine.stale, () => void (mine.stale = true));
      if (--mine.screens === 0 && open === mine) mine.idle = setTimeout(() => close(mine), LINGER_MS);
    },
  };
}
