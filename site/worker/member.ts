/**
 * `Member`: the rooms server's door for the tools' Workers to ask about membership
 * (docs/membership.md). A named entrypoint, so the only way in is a service binding: no address
 * on rooms.changle.ca leads here. Games and tools are free without limit (Steve, 2026-12-12); what an
 * AI does is the members' (Steve, 2026-12-22). A Worker with an AI feature binds it in its
 * wrangler.jsonc:
 *
 *   "services": [{ "binding": "MEMBER", "service": "changle-rooms", "entrypoint": "Member" }]
 *
 * and, once it knows who is asking (the account id its own sign-in check gave it), calls:
 *
 *   await env.MEMBER.use(uid, "ai")      // before the AI runs: { ok, member, left }
 *   await env.MEMBER.status(uid)         // to show the way in or the feature: { member, master, left }
 *
 * `use` says ok for a member and the owner; when it says not ok, the AI doesn't run (offer what's
 * free instead) and the page points to changle.ca/member. What it is asked for is in
 * src/shared/member.ts (COUNTED: "ai", with FREE_AI_A_DAY free ones a day for everyone else, none
 * since 2026-12-22); any other name, an unknown account or a banned one gets `{ ok: false }`. If the hub
 * can't be reached, `use` throws: the feature decides (a friendly "try again" is better than
 * letting it through or blocking for good).
 */
import { WorkerEntrypoint } from "cloudflare:workers";
import type { Standing, UseResult } from "../src/shared/member";
import type { Hub } from "./hub";

type MemberEnv = { HUB: DurableObjectNamespace<Hub> };

export class Member extends WorkerEntrypoint<MemberEnv> {
  private hub() {
    return this.env.HUB.get(this.env.HUB.idFromName("hub"));
  }

  async use(uid: string, tool: string): Promise<UseResult> {
    return this.hub().memberUse(String(uid), String(tool));
  }

  async status(uid: string): Promise<Standing | null> {
    return this.hub().memberStatus(String(uid));
  }
}
