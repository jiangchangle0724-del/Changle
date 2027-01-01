import { openLedger } from "../../../src/app/relationships";
// This device's copy of the vault, opened: for the open vault's screen and for the import screen laid over it, each
// of which holds it while it is shown (one tab at a time: src/web/idbcache.ts).
import { useEffect, useState } from "preact/hooks";
import { accounts, bookOf, goByFunds } from "../../../src/app/ledger";
import { yearsWanted } from "../../../src/app/onemoney";
import { unsorted } from "../../../src/app/unsorted";
import type { OpenVault } from "../../../src/vault/crypto";
import { MemoryCache } from "../../../src/vault/memory";
import type { Store } from "../../../src/vault/sync";
import { holdCache } from "../../../src/web/idbcache";
import { HttpRemote } from "../../../src/web/remote";
import type { Remote } from "../../../src/vault/sync";

/**
 * Has ready what some books are told by and others are not: for one with a line that nothing files, the cities' lists of
 * shops (places.ts); for one in more than one currency, the exchange rates that it is told in one by (rates.ts); for one
 * with a payment app's bill in it, what tells the cards' lines that only put money into the app (funds.ts). Whatever
 * comes of it, the book can be shown: without them, those lines are not filed yet, and each currency is added up by itself.
 */
export async function priced(store: Store): Promise<void> {
  // (waited for this long and no longer, script and all: the book is shown without them and drawn again when they come.
  // The demo's shops are made up, and in no city's list)
  if (!demo && !bookOf(store).places && unsorted(store).length)
    await Promise.race([import("./later").then(({ placesSoon }) => placesSoon()).catch(() => undefined), new Promise((done) => setTimeout(done, 300))]);
  if (accounts(store).some((a) => a.wallet && a.wallet !== "cash")) await import("../../../src/app/funds").then(({ fundsOf }) => { if (goByFunds(fundsOf)) dispatchEvent(new Event("rates")); }).catch(() => undefined);
  // (which years: the day in London does)
  if (yearsWanted(store, new Date().toISOString().slice(0, 10)).length) await import("./later").then(({ ratesFor }) => ratesFor(store)).catch(() => undefined);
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

/** Opens this device's copy of the vault. "taken": another tab of this browser has it open. Nothing is asked of the server. */
export async function openRoom(vault: OpenVault): Promise<Room | "taken"> {
  opened = true;
  if (demo) {
    if (vault !== demo.vault) throw new Error("another demo vault");
    await priced(demo.store);
    return { store: demo.store, cache: "none", release: () => void demo!.store.flush() };
  }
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
