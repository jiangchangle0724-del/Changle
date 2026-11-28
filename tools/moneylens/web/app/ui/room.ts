// This device's copy of the vault, opened: for the open vault's screen and for the import screen laid over it, each
// of which holds it while it is shown (one tab at a time: src/web/idbcache.ts).
import type { OpenVault } from "../../../src/vault/crypto";
import { MemoryCache } from "../../../src/vault/memory";
import { Store } from "../../../src/vault/sync";
import { holdCache } from "../../../src/web/idbcache";

/** The store, how this device keeps it ("none": in memory only, where the browser keeps nothing), and how to let go of it. */
export type Room = { store: Store; cache: "ok" | "none"; release: () => void };

/** Opens this device's copy of the vault. "taken": another tab of this browser has it open. Nothing is asked of the server. */
export async function openRoom(vault: OpenVault): Promise<Room | "taken"> {
  const held = await holdCache();
  if (held === "taken") return "taken";
  try {
    const store = await Store.open(vault, held === "unavailable" ? new MemoryCache() : held.cache);
    return { store, cache: held === "unavailable" ? "none" : "ok", release: held === "unavailable" ? () => undefined : held.release };
  } catch (e) {
    if (held !== "unavailable") held.release();
    throw e;
  }
}
