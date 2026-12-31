/** Friends, requests and the people you've sat with: what /me, /me/friends and the add-a-friend sheet share. */
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useAccount, useLive, type PublicUser } from "../AccountContext";

export type FriendRow = PublicUser & { last: { from: string; body: string; at: number } | null; unread: number };
/** Asked by an address or a number: what's left of it to know it by. Whether anybody is there isn't known (worker/friendAsks.ts). */
export type Waits = { id: string; said: string; at: number };
/** `by`: they found you by your address or number */
export type Asker = PublicUser & { by?: "email" | "phone" };
export type Lists = { friends: FriendRow[]; incoming: Asker[]; outgoing: PublicUser[]; blocked: PublicUser[]; /** (none from a rooms server before Dec 26, 2026) */ asks?: Waits[] };
export type Relation = "self" | "friends" | "sent" | "received" | "none" | "blocked";
export type Found = PublicUser & { relation: Relation };
/** someone who finished a game at your table lately: when, and how many times */
export type Met = Found & { at: number; n: number };

/** Something waiting for you first, then whoever wrote last, then the newest friend. */
export const byNews = (a: FriendRow, b: FriendRow) => Number(b.unread > 0) - Number(a.unread > 0) || (b.last?.at ?? 0) - (a.last?.at ?? 0) || b.since - a.since;

export function useFriends() {
  const { status } = useAccount();
  const [lists, setLists] = useState<Lists | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const d = await api<Lists>("/friends");
      setLists({ ...d, friends: [...d.friends].sort(byNews) });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (status === "in") void load();
  }, [status, load]);
  useLive((e) => {
    if (e.t === "friends" || e.t === "msg") void load();
  });
  return { lists, load, failed, loading };
}

/** People from your tables who aren't friends yet. Nothing at all when it can't be asked: it's a hint, not a list to wait for. */
export function useMet() {
  const { status } = useAccount();
  const [met, setMet] = useState<Met[]>([]);
  const load = useCallback(async () => {
    try {
      setMet((await api<{ people: Met[] }>("/friends/met")).people);
    } catch {
      /* no hint, then */
    }
  }, []);
  useEffect(() => {
    if (status === "in") void load();
  }, [status, load]);
  useLive((e) => {
    if (e.t === "friends") void load();
  });
  return { met, load };
}

/** Asks someone to be friends (or says yes to them): what they are to you now, or null when it didn't go through. */
export async function befriend(id: string): Promise<Relation | null> {
  try {
    return (await api<{ relation?: Relation }>(`/friends/${id}`, { body: {} })).relation ?? "sent";
  } catch {
    return null;
  }
}
