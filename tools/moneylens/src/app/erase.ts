/**
 * Erase an open vault immediately; and, for a person who exported it first, not before what they exported is all there is.
 */
import type { OpenVault } from "../vault/crypto";
import type { Remote, Store } from "../vault/sync";
import type { Ask } from "./door";
import { settingsJson, transactionsCsv } from "./export";
import type { ExportKind } from "./exports";
import { troubleOf, type Trouble } from "./trouble";

/**
 * What became of it. "gone": the account holds no vault any more, which is what was asked. "locked": on the server this
 * session no longer has it open. "another": the account holds another vault now, and nothing was erased. "written": it
 * was written to since the version `seen`, and nothing was erased.
 */
export type Erased = "ok" | "gone" | "locked" | "another" | "written" | Trouble;

/** Erases, at once, the vault this device has open. `seen`: only if the server's count of versions is still this one. */
export async function eraseNow(ask: Ask, vault: string, seen?: number): Promise<Erased> {
  const answer = await ask("vault/erase", { vault, ...(seen === undefined ? {} : { seen }) });
  if (answer?.status === 200 && answer.json.ok === true) return "ok";
  if (answer?.status === 404 && answer.json.why === "no-vault") return "gone";
  if (answer?.status === 423) return "locked";
  if (answer?.status === 409) return answer.json.why === "written-since" ? "written" : "another";
  return troubleOf(answer);
}

/** What an export of this kind would hold now, whatever the day and the language. */
const holding = (store: Store, kind: ExportKind): string => (kind === "transactions" ? transactionsCsv(store, "en") : settingsJson(store, "2000-01-01"));
/** What was exported from each open vault, in this page's memory alone and for no longer than the vault is open. */
const made = new WeakMap<OpenVault, Map<ExportKind, string>>();
/**
 * An export is made: what it holds, as it is made. Called once the person has the file (a phone's own sheet stays open as
 * long as they like, and the vault may have changed by then), it is remembered, to be held against the vault if that is to
 * be erased.
 */
export function noteExport(vault: OpenVault, store: Store, kind: ExportKind): () => void {
  const held = holding(store, kind);
  return () => {
    if (!made.has(vault)) made.set(vault, new Map());
    made.get(vault)!.set(kind, held);
  };
}

/** How often a vault that is being written to is looked at again before it is said that nothing can be known. */
const TRIES = 4;
/**
 * Erases the vault, but where the person exported it first, only if that is all of it: brought into line with the
 * server, held against the exports, and erased only if nothing was written since (the server compares, in the same
 * moment). "newer": there is more than was exported. "unsure": that cannot be known now. With either nothing is erased;
 * the person is told, and can have it erased all the same (`eraseNow`). The review of #1856, finding 2, and its second
 * look, findings 1, 2, 9 and 10.
 */
export async function eraseExported(ask: Ask, vault: OpenVault, store: Store | null, remote: Remote): Promise<Erased | "newer" | "unsure"> {
  const exports = made.get(vault);
  if (!exports) return eraseNow(ask, vault.id);
  if (!store) return "unsure"; // (this device's copy could not be opened)
  for (let tries = 0; tries < TRIES; tries++) {
    try {
      const synced = await store.sync(remote);
      if (!synced.ok || store.status().pending) return "unsure";
      for (const [kind, held] of exports) if (holding(store, kind) !== held) return "newer";
    } catch {
      return "unsure";
    }
    const done = await eraseNow(ask, vault.id, store.seen);
    if (done !== "written") return done;
  }
  return "unsure";
}
