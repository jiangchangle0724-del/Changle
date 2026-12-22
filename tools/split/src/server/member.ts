// Whether an account may use what an AI does here: reading receipts (src/server/read.ts). What an AI
// does is the members' and the owner's, on all of changle.ca (Steve, 2026-12-22, docs/membership.md),
// and the rooms server knows who that is: its named entrypoint `Member` (site/worker/member.ts),
// bound here as MEMBER. If that door changes, this changes with it.
import type { UseResult } from "../../../../site/src/shared/member";

interface MemberDoor {
  /** asked before the AI runs, each time: `ok`, it may */
  use(account: string, what: "ai"): Promise<UseResult>;
}

/** Null: the rooms server can't say now. Then nothing runs, and nobody is told that they aren't a member. (The binding is a service to this Worker's types: the method is the other Worker's.) */
export async function mayUseAi(door: unknown, account: string): Promise<boolean | null> {
  try {
    return (await (door as MemberDoor).use(account, "ai")).ok;
  } catch {
    return null;
  }
}
