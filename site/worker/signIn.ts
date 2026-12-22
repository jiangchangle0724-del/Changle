/**
 * `SignIn`: the rooms server's door for 随便's Worker, which holds the site's key with Google and is
 * told there who is signing in (googleIn.ts). A named entrypoint: the only way in is a service
 * binding, no address on rooms.changle.ca leads here.
 *
 *   "services": [{ "binding": "SIGNIN", "service": "changle-rooms", "entrypoint": "SignIn" }]
 */
import { WorkerEntrypoint } from "cloudflare:workers";
import type { Claims } from "./googleIn";
import type { Hub } from "./hub";

export class SignIn extends WorkerEntrypoint<{ HUB: DurableObjectNamespace<Hub> }> {
  /** Google says it's this person: a code for the page that set out with `nonce`, or null. */
  async google(claims: Claims, nonce: string): Promise<string | null> {
    try {
      return await this.env.HUB.get(this.env.HUB.idFromName("hub")).googleCode(claims, nonce);
    } catch (e) {
      console.error("sign-in", e instanceof Error ? e.message : e);
      return null;
    }
  }
}
