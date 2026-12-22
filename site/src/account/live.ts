import { SERVER } from "../config";
import { api, sessionToken, siteNotice } from "../lib/api";
import type { LiveEvent } from "./AccountContext";

/** What the account does with what it hears (AccountContext.tsx). */
type Ears = {
  /** the account's own id: its own messages, sent from another phone, aren't news */
  mine: string | undefined;
  setUnread: (n: number | ((n: number) => number)) => void;
  setRequests: (n: number) => void;
  refresh: () => Promise<void>;
  dropLocal: () => void;
  /** everyone on the page who listens (useLive) */
  tell: (e: LiveEvent) => void;
};

/**
 * The live line to the hub, for as long as someone is signed in: chat messages, friend requests, a reward, the
 * site pausing. It comes back by itself when it breaks, and when the phone is picked up again. Returns how to
 * hang up.
 */
export function listen({ mine, setUnread, setRequests, refresh, dropLocal, tell }: Ears): () => void {
  let ws: WebSocket | null = null;
  let dead = false;
  let tries = 0;
  let ping = 0;
  let retry = 0;
  const hear = (e: LiveEvent) => {
    if (e.t === "hello") {
      setUnread(e.unread);
      setRequests(e.requests ?? 0);
      if (e.paused) siteNotice("paused");
    }
    if (e.t === "paused") siteNotice(e.on ? "paused" : "open");
    if (e.t === "banned") siteNotice("banned");
    if (e.t === "friends")
      void api<{ incoming: unknown[] }>("/friends").then(
        (d) => setRequests(d.incoming.length),
        () => {},
      );
    if (e.t === "unread") setUnread(e.n);
    // a reward: fetch the profile again (the frame, the outfits)
    if (e.t === "perk" || e.t === "me") void refresh();
    if (e.t === "msg" && e.msg.from !== mine) setUnread((n) => n + 1);
    tell(e);
  };
  const open = () => {
    if (dead || !sessionToken()) return;
    // (the session goes as a second protocol name, not in the address: addresses are written down in logs)
    try {
      ws = new WebSocket(`${SERVER.replace(/^http/, "ws")}/api/live`, ["changle", sessionToken()]);
    } catch {
      schedule();
      return;
    }
    ws.onopen = () => {
      tries = 0;
      ping = window.setInterval(() => ws?.readyState === 1 && ws.send("ping"), 25_000);
    };
    ws.onmessage = (ev) => {
      if (typeof ev.data !== "string" || ev.data === "pong") return;
      let e: LiveEvent;
      try {
        e = JSON.parse(ev.data);
      } catch {
        return;
      }
      hear(e);
    };
    ws.onclose = (ev) => {
      window.clearInterval(ping);
      // 4003 the account was deleted, 4005 banned, 4006 the owner signed this person out
      if (ev.code === 4003 || ev.code === 4005 || ev.code === 4006) {
        if (ev.code === 4005) siteNotice("banned");
        dropLocal();
        return;
      }
      schedule();
    };
  };
  const schedule = () => {
    if (dead) return;
    tries++;
    retry = window.setTimeout(open, Math.min(30_000, 1000 * 2 ** Math.min(tries, 5)));
  };
  const vis = () => {
    if (document.visibilityState === "visible" && (!ws || ws.readyState > 1)) {
      window.clearTimeout(retry);
      open();
    }
  };
  open();
  document.addEventListener("visibilitychange", vis);
  return () => {
    dead = true;
    window.clearTimeout(retry);
    window.clearInterval(ping);
    document.removeEventListener("visibilitychange", vis);
    try {
      ws?.close();
    } catch {
      /* fine */
    }
  };
}
