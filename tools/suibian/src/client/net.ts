// Talking to the room. The WebSocket reconnects by itself (phone locked, network switched,
// app backgrounded), and the server puts this phone back in its seat using its id + key.
// Paths here are the server's ("/api/…"); BASE (/eat) is put in front of them in one place.
import { BASE } from "../base";
import type { ClientMsg, Lang, ServerMsg } from "../room/protocol";
import { siteSession } from "./session";

export type Status = "idle" | "connecting" | "open" | "reconnecting" | "fatal";

export interface Conn {
  send(msg: ClientMsg): void;
  close(): void;
}

export interface Handlers {
  onMsg(msg: ServerMsg): void;
  onStatus(status: Status, why?: string): void;
}

export interface JoinInfo {
  cid: string;
  key: string;
  name: string;
  lang: Lang;
}

/** Word for word what the server's Cloudflare side answers by itself (worker.ts). */
const PING = '{"t":"ping"}';

export function connectWs(code: string, info: JoinInfo, h: Handlers): Conn {
  let ws: WebSocket | null = null;
  let closed = false;
  let tries = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let lastMsg = 0;
  // The latest of each kind, sent again on the next connection when the socket was down, or in the
  // last minute (a phone just unlocked sends its first taps into a socket that is already dead), so a
  // diet card or a vote isn't lost. Only what someone *is* (name, card, votes so far; sending one twice
  // changes nothing, and the server drops votes from an older round), never a button press: a "start
  // over" replayed minutes later would wipe a fresh result.
  const kept = new Map<ClientMsg["t"], { msg: ClientMsg; sent: number | null }>();
  const KEEP: ClientMsg["t"][] = ["name", "lang", "limits", "mood", "ballot"];

  const open = () => {
    if (closed) return;
    h.onStatus(tries ? "reconnecting" : "connecting");
    const url = new URL(`${BASE}/api/rooms/${code}/ws`, location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    // v=2: this page keeps the list between views, so the server may leave it out when it hasn't changed.
    url.search = new URLSearchParams({ cid: info.cid, key: info.key, name: info.name, lang: info.lang, v: "2" }).toString();
    const sock = new WebSocket(url.toString());
    ws = sock;
    sock.onopen = () => {
      tries = 0;
      lastMsg = Date.now();
      h.onStatus("open");
      const now = Date.now();
      for (const [kind, k] of kept) {
        if (k.sent !== null && now - k.sent > 60_000) kept.delete(kind);
        else {
          sock.send(JSON.stringify(k.msg));
          k.sent = now;
        }
      }
    };
    sock.onmessage = (e) => {
      lastMsg = Date.now();
      let msg: ServerMsg;
      try {
        msg = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (msg.t === "fatal") {
        closed = true;
        h.onStatus("fatal", msg.key);
      }
      h.onMsg(msg);
    };
    sock.onclose = () => {
      if (ws === sock) ws = null;
      if (!closed) later();
    };
    sock.onerror = () => {
      try {
        sock.close();
      } catch {
        // ignore
      }
    };
  };

  const later = () => {
    clearTimeout(retry);
    h.onStatus("reconnecting");
    retry = setTimeout(open, Math.min(5000, 300 * 2 ** tries++));
  };

  // Back from a locked screen or another app: a socket often looks open and is dead. Ask at once, and
  // without an answer in three seconds connect again (it used to take up to a minute to notice). In the
  // middle of things a slow answer is more likely slow Wi-Fi than a dead socket: that one waits longer.
  let asking: ReturnType<typeof setTimeout> | undefined;
  const ask = (wait: number) => {
    const sock = ws;
    if (!sock || sock.readyState !== 1) return;
    const before = lastMsg;
    sock.send(PING);
    clearTimeout(asking);
    asking = setTimeout(() => {
      if (closed || ws !== sock || lastMsg !== before) return;
      // Closing a dead socket can take minutes to say so: leave it and open the next one.
      ws = null;
      sock.onclose = sock.onmessage = sock.onerror = null;
      sock.close();
      tries = 0;
      open();
    }, wait);
  };

  const wake = () => {
    if (closed) return;
    if (ws && ws.readyState <= 1) return ask(3_000);
    clearTimeout(retry);
    tries = Math.min(tries, 1);
    open();
  };

  const onVisible = () => document.visibilityState === "visible" && wake();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", wake);
  window.addEventListener("pageshow", wake);
  const pinger = setInterval(() => {
    if (ws && ws.readyState === 1 && document.visibilityState === "visible") ask(9_000);
  }, 20_000);

  open();
  return {
    send(msg) {
      const up = !!ws && ws.readyState === 1;
      if (KEEP.includes(msg.t)) {
        kept.delete(msg.t);
        kept.set(msg.t, { msg, sent: up ? Date.now() : null });
      }
      if (up) ws!.send(JSON.stringify(msg));
    },
    close() {
      closed = true;
      clearInterval(pinger);
      clearTimeout(retry);
      clearTimeout(asking);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", wake);
      window.removeEventListener("pageshow", wake);
      ws?.close();
    },
  };
}

/** Call the server; `path` is the server's own ("/api/me"), BASE is added here. */
export async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    // Signed in on changle.ca is signed in here (server/who.ts).
    const token = siteSession();
    const res = await fetch(BASE + path, { ...init, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init?.headers ?? {}) } });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} as T };
  }
}
