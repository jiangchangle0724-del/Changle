/**
 * Whether who is signed in may have a receipt read: that is an AI's work, and what an AI does is the
 * members' and the owner's, here as on the rest of changle.ca (Steve, 2026-12-22, docs/membership.md).
 * For anyone else the photo is kept all the same and the amount is typed, and where the reading would
 * be there is the way to membership (MembersAiLine). The server has the last word (syncing.ts,
 * readPhoto: "member").
 */
import { isOwner, useAccount } from "../account/AccountContext";

export function useMember(): boolean {
  const { me } = useAccount();
  return !!me?.member || isOwner(me);
}
