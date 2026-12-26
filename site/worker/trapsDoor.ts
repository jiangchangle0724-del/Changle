/**
 * `Traps`: the rooms server's door for the tools' Workers to ask which networks are shut out (traps.ts), and to say that
 * somebody filled in the box nobody sees in one of their forms. A named entrypoint, so the only way in is a service
 * binding: no address on rooms.changle.ca leads here. A tool binds it in its wrangler.jsonc:
 *
 *   "services": [{ "binding": "TRAPS", "service": "changle-rooms", "entrypoint": "Traps" }]
 *
 * and asks it through shut.ts, once a minute at most.
 */
import { WorkerEntrypoint } from "cloudflare:workers";
import type { Hub } from "./hub";
import type { Hit } from "./traps";

type TrapsEnv = { HUB: DurableObjectNamespace<Hub> };

export class Traps extends WorkerEntrypoint<TrapsEnv> {
  private hub() {
    return this.env.HUB.get(this.env.HUB.idFromName("hub"));
  }

  /** The networks shut out now (guard.ts, `networkOf`). */
  async shut(): Promise<string[]> {
    return this.hub().shutNets();
  }

  /** What a tool's own `hitOf` made of the request. */
  async ring(hit: Hit): Promise<void> {
    await this.hub().trap(hit);
  }
}
