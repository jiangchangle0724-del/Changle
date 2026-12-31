/**
 * A tool's side of the traps (traps.ts). Its Worker asks the rooms server's `Traps` door (trapsDoor.ts) which networks
 * are shut out, once in a few minutes (shut.ts), and tells it when a box nobody sees comes back filled in. Bound in the
 * tool's wrangler.jsonc:
 *
 *   "services": [{ "binding": "TRAPS", "service": "changle-rooms", "entrypoint": "Traps" }]
 *
 * A tool refuses such a network only what isn't just looking, and only without a sign-in, with the words it has for one
 * that has asked too much today. Without the binding, or with the door shut, everyone is let in.
 */
import { networkOf } from "./guard";
import { ShutOut } from "./shut";
import { filled, hitOf, type FormTrap, type Hit } from "./traps";

/** The door, as a service binding gives it. */
export interface TrapsDoor {
  shut(): Promise<string[]>;
  ring(hit: Hit): Promise<void>;
}
/** (a service binding's own type doesn't say what the other side has) */
type Bound = object | undefined;
type Later = { waitUntil(p: Promise<unknown>): void } | undefined;

// (the same address in the edge's cache as the rooms server's own: one list for all of them)
const out = new ShutOut("https://rooms.changle.ca/__shut/v1");
const net = (req: Request) => networkOf(req.headers.get("CF-Connecting-IP"));

/** Is this request's network shut out? */
export async function isShutOut(req: Request, door: Bound, ctx: Later): Promise<boolean> {
  return !!door && out.has(net(req), () => (door as TrapsDoor).shut(), (p) => ctx?.waitUntil(p));
}

/** Did the unseen box of `trap` come back filled in? Then it's told, after the answer, and what was sent is to be let go. */
export function isRobot(req: Request, door: Bound, ctx: Later, trap: FormTrap, body: unknown): boolean {
  if (!filled(body)) return false;
  const hit = hitOf(req, net(req), trap);
  if (door && hit) {
    const told = (door as TrapsDoor).ring(hit).catch(() => undefined);
    ctx?.waitUntil(told);
  }
  return true;
}
