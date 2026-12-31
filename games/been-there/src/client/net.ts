// Talking to the room. The WebSocket reconnects by itself (phone locked, network switched,
// app backgrounded), and the server puts this phone back in its seat using its id + key.
//
// A tap is never lost to a dead socket. A phone back from its lock screen, or one that switched
// networks, can hold a socket that still says it's open but carries nothing: a throw or an end of turn
// sent on it went nowhere, and the buttons seemed stuck until the ping gave up on it 40 s later. Now an
// answer the room hasn't answered within a moment, or one tapped while the socket is down, brings a
// new socket at once, and goes again on it if the room is still waiting for it (11-28).
//
// Nor does a phone sit on a dead one while the others play: a page on screen asks every few seconds
// whether the line's still up, and one that doesn't answer is let go. And an attempt to connect that
// comes to nothing (Wi-Fi at its edge, or the change from it to mobile data), which a browser takes a
// minute or two to say, is given up after six seconds and begun again (12-31: friends far apart, each
// on a network of their own).
import { LINE_ASK, LINE_OK, type ClientMsg, type Lang, type Role, type ServerMsg } from "../room/protocol";
import { BASE } from "./base";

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
  role: Role;
}

/** How long the room has to answer a tap (or a ping after the phone was away) before the socket is
 * taken for dead. It answers in well under a second. */
const ANSWER_MS = 3000;
/** How often a page on screen asks whether its line is up; and how long the line may say nothing, two
 * of those asked, before it's taken for down. (A room's server from before this never answers one: its
 * line has the pings, and 40 s.) */
const ASK_MS = 4000;
const LOST_MS = 9500;
/** How long an attempt to connect has. The next ones in a row have longer: a slow network still gets in. */
const KNOCK_MS = [6000, 9000, 14_000];

export function connectWs(code: string, info: JoinInfo, h: Handlers): Conn {
  let ws: WebSocket | null = null;
  let closed = false;
  let tries = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let lastMsg = 0;
  // (how many messages have come, on any socket: one since a tap says the room is there)
  let heard = 0;
  // (the last answer to a question tapped that the room may not have had, and the socket it went on,
  // if any: to go again on a new one)
  let owed: { msg: Extract<ClientMsg, { t: "act" }>; on: WebSocket | null } | null = null;
  let watch: ReturnType<typeof setTimeout> | undefined;
  let hiddenAt: number | null = null;
  // (attempts in a row that came to nothing without a word)
  let hung = 0;
  let knock: ReturnType<typeof setTimeout> | undefined;
  // (this line has answered an ask; how many have gone out since it last said anything)
  let answers = false;
  let asked = 0;

  const open = () => {
    if (closed) return;
    h.onStatus(tries ? "reconnecting" : "connecting");
    const url = new URL(`${BASE}/api/rooms/${code}/ws`, location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    url.search = new URLSearchParams({ cid: info.cid, key: info.key, name: info.name, lang: info.lang, role: info.role }).toString();
    const sock = new WebSocket(url.toString());
    ws = sock;
    answers = false;
    asked = 0;
    clearTimeout(knock);
    knock = setTimeout(() => {
      if (closed || ws !== sock || sock.readyState !== 0) return;
      hung++;
      renew();
    }, KNOCK_MS[Math.min(hung, KNOCK_MS.length - 1)]);
    sock.onopen = () => {
      clearTimeout(knock);
      hung = 0;
      tries = 0;
      lastMsg = Date.now();
      h.onStatus("open");
    };
    sock.onmessage = (e) => {
      lastMsg = Date.now();
      heard++;
      asked = 0;
      if (e.data === LINE_OK) {
        answers = true;
        // (what was tapped went before what this answers)
        if (owed?.on === sock) owed = null;
        return;
      }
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
      if (!owed) return;
      // (anything on the socket the answer went on: it's alive, and the answer is there before it)
      if (owed.on === sock) owed = null;
      // (on a new one, an answer that may have gone nowhere goes again once the room has said where the
      // game is, if it's still waiting for that very question: one it had would come back "too late")
      else if (msg.t === "view") {
        const again = owed.msg;
        owed = null;
        if (msg.view.game?.decision === again.d) put(again, true);
      }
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

  /** Give up on this socket now, without waiting for it to say it's closed (a dead one may never), and
   * open a new one. */
  const renew = () => {
    const old = ws;
    ws = null;
    if (old) {
      old.onopen = old.onmessage = old.onclose = old.onerror = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    if (closed) return;
    clearTimeout(retry);
    tries = Math.min(tries, 1);
    open();
  };

  /** The room should say something within a moment (to a tap, a ping): if it doesn't, the socket is
   * dead. */
  const expect = () => {
    clearTimeout(watch);
    const before = heard;
    watch = setTimeout(() => {
      if (!closed && heard === before) renew();
    }, ANSWER_MS);
  };

  // (`again`: the second and last time an answer goes; if it went nowhere again, the player taps anew)
  const put = (msg: ClientMsg, again = false) => {
    if (!ws || ws.readyState !== 1) return false;
    ws.send(JSON.stringify(msg));
    if (msg.t === "act") {
      owed = again ? null : { msg, on: ws };
      expect();
    }
    return true;
  };

  const wake = () => {
    if (closed || (ws && ws.readyState <= 1)) return;
    clearTimeout(retry);
    tries = Math.min(tries, 1);
    open();
  };

  // (back after a while away, a socket that says it's open may be dead: a ping finds out at once)
  const onVisible = () => {
    if (document.visibilityState === "hidden") return void (hiddenAt = Date.now());
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (ws && ws.readyState === 1 && away > 3000) {
      ws.send(JSON.stringify({ t: "ping" }));
      expect();
    } else wake();
  };
  // (a network again: an attempt from before it isn't waited for)
  const online = () => {
    if (!closed && ws?.readyState !== 1) renew();
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", online);
  window.addEventListener("pageshow", wake);
  const asker = setInterval(() => {
    if (!ws || ws.readyState !== 1 || document.visibilityState === "hidden") return;
    // (two asked and nothing heard, not just a long silence: a page that was busy, or asleep, for ten
    // seconds has the answers waiting for it)
    if (answers && asked >= 2 && Date.now() - lastMsg > LOST_MS) return renew();
    asked++;
    ws.send(LINE_ASK);
  }, ASK_MS);
  const pinger = setInterval(() => {
    if (!ws || ws.readyState !== 1) return;
    // A socket that went quiet after the phone slept is often dead without saying so (and may not say
    // so when it's closed either: a new one is opened at once).
    if (Date.now() - lastMsg > 40_000) return renew();
    ws.send(JSON.stringify({ t: "ping" }));
  }, 15_000);

  open();
  return {
    send(msg) {
      if (put(msg)) return;
      // (tapped while the socket is down: a new one now, not at the end of its backoff, and the answer
      // goes on it)
      if (msg.t === "act") owed = { msg, on: null };
      wake();
    },
    close() {
      closed = true;
      clearInterval(pinger);
      clearInterval(asker);
      clearTimeout(retry);
      clearTimeout(watch);
      clearTimeout(knock);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", online);
      window.removeEventListener("pageshow", wake);
      ws?.close();
    },
  };
}

/** A call to the game's server; `path` starts with /api. */
export async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    const res = await fetch(BASE + path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} as T };
  }
}
