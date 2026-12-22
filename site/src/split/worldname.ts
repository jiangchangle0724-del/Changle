/** Which little world (worlds.ts) a ledger shows. The words each one goes by are in words.ts (WORLD_SAYS). */
import { WORLD_SAYS } from "./words";
import { isWorld, type World } from "./worlds";

/** The world a name asks for. Nothing in it says one: the table's own. */
export function worldFor(name: string): World {
  const words = name.normalize("NFKC");
  return WORLD_SAYS.find(([, says]) => says.test(words))?.[0] ?? "table";
}

/** The world a ledger shows: the one picked for it, else the one its name asks for. */
export const worldOf = (l: { name: string; world?: string }): World => (isWorld(l.world) ? l.world : worldFor(l.name));
