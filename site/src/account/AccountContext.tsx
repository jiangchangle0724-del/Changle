import type { Membership } from "../shared/member";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { API } from "../config";
import { api, sessionToken, setSessionToken } from "../lib/api";
import type { Choices } from "../shared/draw";
import type { Toy } from "../shared/toy";
import type { Age } from "../shared/profile";

export type Gender = "female" | "male" | "nonbinary" | "private";
/** `figure`: their face is an AI-drawn anime figure (at /figure/:id), not a photo or a letter. */
/** `frame`: a reward frame round their face ("gold": a game they wished for went live). `member`: a running membership (docs/membership.md). */
export type PublicUser = { id: string; name: string; city: string; gender: Gender; bio: string; av: number; ac: number; handle: string; since: number; figure?: boolean; frame?: string; member?: boolean; /** their 公仔, when it's the face they show (shared/toy.ts) */ toy?: Toy };
/** `hasFigure`: you have a drawn figure (kept while a photo shows); `choices`: what you picked for it. `owner`: the account is the site's owner's; `master`: and his rights are open on this phone (once he has a key, only after using it: AdminSecurity.tsx). */
export type SelfUser = PublicUser & { email: string; phone: string; /** friends may find you by either of those (worker/friendAsks.ts) */ findable?: boolean; admin: boolean; owner?: boolean; master?: boolean; hasFigure?: boolean; /** may have AI drawings made (a member's: worker/hub.ts, mayDraw) */ draws?: boolean; choices?: Choices | null; /** which of your faces shows (your toy is in `toy` whichever it is) */ face?: "toy" | "anime" | "photo" | "none"; /** there's a picture of your toy at a table (shared/seat.ts); false: draw one */ seated?: boolean; /** the version of what stands for you on the games' stages and at a table, as a seat has it */ fg?: number; cut?: boolean; perks?: string[]; /** one of their wishes came true and they haven't been told (PerkNews.tsx) */ wish?: { id: number; text: string; zh?: string; en?: string; made?: string }; /** a running membership, or null (src/shared/member.ts) */ member?: Membership | null; /** a 换邮箱 waiting its three days: the new address and when */ emailPending?: { email: string; at: number } | null; /** a deletion waiting its 7 days (an account that has used MoneyLens): when */ deletePending?: { at: number } | null; /** deleting this account waits 7 days (it has used MoneyLens) */ deleteWaits?: boolean; /** a band, or "" from before it was asked (src/shared/profile.ts) */ age?: Age | ""; /** "03-07", or "" */ birthday?: string; /** its month's free membership: to take, taken this year, or from next year (told only lately) */ birthdayGift?: "ready" | "had" | "wait" | null };
/** The site's owner, whether or not his rights are open on this phone. (`master` alone: from a rooms server before Dec 22, 2026.) */
export const isOwner = (me: SelfUser | null | undefined) => !!(me?.owner || me?.master);
export type ChatMsg = { id: number; from: string; body: string; at: number; read: boolean };

/** A message as it arrives. `who`: with a call over to a table (shared/calls.ts), whose it is. */
export type Ring = { t: "msg"; with: string; msg: ChatMsg; who?: PublicUser };
/** Somebody asks to be friends (`ask`), or said yes to you (`yes`): who it is, for the page you have open (account/Asked.tsx). */
export type Hand = { t: "friends"; ask?: PublicUser; yes?: PublicUser };
export type LiveEvent =
  | Ring
  | Hand
  | { t: "unread"; n: number }
  | { t: "hello"; unread: number; requests?: number; paused?: boolean }
  | { t: "read"; with: string }
  | { t: "paused"; on: boolean }
  | { t: "kicked" }
  | { t: "banned" }
  /** a reward came: "wish" (a game they wished for went live) */
  | { t: "perk"; perk: string; about: string }
  /** the account changed on another phone or by a link (a 换邮箱 waiting, cancelled or made): fetch it again */
  | { t: "me" };

type Account = {
  me: SelfUser | null;
  status: "loading" | "out" | "in";
  unread: number;
  /** friend requests waiting for an answer */
  requests: number;
  setMe: (u: SelfUser | null) => void;
  signedIn: (token: string, user: SelfUser) => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Live events (chat, friend requests) while signed in. */
  onLive: (fn: (e: LiveEvent) => void) => () => void;
  signInOpen: boolean;
  openSignIn: (open?: boolean) => void;
};

const Ctx = createContext<Account | null>(null);

// Who you are, kept on the phone, so a signed-in phone opens signed in straight away (and stays
// so when the network is down) while the server is asked in the background.
const ME = "changle.me";
const KEPT = "changle.kept";
function cachedMe(): SelfUser | null {
  try {
    const s = localStorage.getItem(ME);
    return s ? (JSON.parse(s) as SelfUser) : null;
  } catch {
    return null;
  }
}
function cacheMe(u: SelfUser | null) {
  try {
    if (u) localStorage.setItem(ME, JSON.stringify(u));
    else localStorage.removeItem(ME);
  } catch {
    /* fine */
  }
}
function markKept() {
  try {
    localStorage.setItem(KEPT, String(Date.now()));
  } catch {
    /* fine */
  }
}
function keptLately() {
  try {
    return Date.now() - Number(localStorage.getItem(KEPT) ?? 0) < 20 * 3600_000;
  } catch {
    return true;
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [me, setMeState] = useState<SelfUser | null>(() => (sessionToken() ? cachedMe() : null));
  // a phone with a session and a remembered profile is signed in from the first frame
  const [status, setStatus] = useState<"loading" | "out" | "in">(() => (sessionToken() ? (cachedMe() ? "in" : "loading") : "out"));
  const [unread, setUnread] = useState(0);
  const [requests, setRequests] = useState(0);
  const [signInOpen, setSignInOpen] = useState(false);
  const fns = useRef(new Set<(e: LiveEvent) => void>());
  const cutTried = useRef(false);

  const setMe = useCallback((u: SelfUser | null) => {
    setMeState(u);
    cacheMe(u);
  }, []);

  /** Gone from this phone: the session was ended (signed out elsewhere, kicked, deleted). */
  const dropLocal = useCallback(() => {
    setSessionToken(null);
    cacheMe(null);
    setMeState(null);
    setStatus("out");
    setUnread(0);
    setRequests(0);
  }, []);

  // the sign-in cookie gets renewed about once a day (and set for the first time on phones that
  // signed in before there was one)
  const keep = useCallback(() => {
    const tok = sessionToken();
    if (!tok || keptLately()) return;
    void fetch(`${API}/auth/keep`, { method: "POST", credentials: "include", headers: { Authorization: `Bearer ${tok}` } }).then(
      (r) => r.ok && markKept(),
      () => {},
    );
  }, []);

  const refresh = useCallback(async () => {
    if (!sessionToken()) {
      setMeState(null);
      setStatus("out");
      return;
    }
    try {
      const d = await api<{ user: SelfUser }>("/me");
      setMe(d.user);
      setStatus("in");
      keep();
      // a figure from before the games' stages: cut it out for them now, once
      if (d.user.figure && d.user.hasFigure && d.user.cut === false && !cutTried.current) {
        cutTried.current = true;
        void import("./avatar/backfill")
          .then((m) => m.cutSavedFigure())
          .then((u) => u && setMe(u))
          .catch(() => {});
      }
    } catch (e) {
      const st = (e as { status?: number }).status;
      if (st === 401) dropLocal();
      // offline, or the server is busy: still signed in; asked again when the phone is back
      else setStatus((s) => (s === "loading" ? (cachedMe() ? "in" : "out") : s));
    }
  }, [dropLocal, keep, setMe]);

  useEffect(() => {
    if (sessionToken()) {
      void refresh();
      return;
    }
    // no session on this phone: Safari may have wiped it; the cookie may still hold one
    let gone = false;
    void fetch(`${API}/auth/restore`, { method: "POST", credentials: "include" })
      .then((r) => (r.status === 200 ? (r.json() as Promise<{ token: string; user: SelfUser }>) : null))
      .then((d) => {
        if (gone || !d?.token || sessionToken()) return;
        setSessionToken(d.token);
        setMe(d.user);
        setStatus("in");
        markKept();
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [refresh, setMe]);

  // the back office locked itself (a day went by, or it was locked from another phone): the page
  // hears it with the next thing it asks for
  useEffect(() => {
    const locked = () => void refresh();
    window.addEventListener("changle:locked", locked);
    return () => window.removeEventListener("changle:locked", locked);
  }, [refresh]);

  // back online, or back to the app: check in again if the last try didn't get through
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === "visible" && sessionToken()) void refresh();
    };
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, [refresh]);

  // one live line while signed in: chat messages and friend requests arrive as they happen (account/live.ts,
  // a file of its own: guests never need it, and nobody does before the page is there)
  useEffect(() => {
    if (status !== "in") return;
    let gone = false;
    let hangUp: (() => void) | undefined;
    const start = () =>
      void import("./live").then(
        (m) => {
          if (!gone && !hangUp) hangUp = m.listen({ mine: me?.id, setUnread, setRequests, refresh, dropLocal, tell: (e) => fns.current.forEach((fn) => fn(e)) });
        },
        () => {}, // (offline: the page works without it, and it's asked for again once there's a network)
      );
    start();
    window.addEventListener("online", start);
    return () => {
      gone = true;
      window.removeEventListener("online", start);
      hangUp?.();
    };
    // the line belongs to the session, not to profile edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, me?.id]);

  const value = useMemo<Account>(
    () => ({
      me,
      status,
      unread,
      requests,
      setMe,
      signedIn: (token, user) => {
        setSessionToken(token);
        setMe(user);
        setStatus("in");
        // (signing in set the cookie too)
        markKept();
      },
      signOut: async () => {
        try {
          await api("/auth/logout", { body: {} });
        } catch {
          /* gone anyway */
        }
        dropLocal();
      },
      refresh,
      onLive: (fn) => {
        fns.current.add(fn);
        return () => {
          fns.current.delete(fn);
        };
      },
      signInOpen,
      openSignIn: (open = true) => setSignInOpen(open),
    }),
    [me, status, unread, requests, refresh, signInOpen, setMe, dropLocal],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAccount outside AccountProvider");
  return c;
}

export function useLive(fn: (e: LiveEvent) => void) {
  const { onLive } = useAccount();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => onLive((e) => ref.current(e)), [onLive]);
}
