// The phone's line to its room on the server (a WebSocket), reconnecting by itself.
import type { ClientMsg, Lang, Role, RoomInfo, ServerMsg } from "../room/protocol";
import { BASE } from "./base";
import { seatKey } from "./prefs";

export type ConnectionState = "connecting" | "online" | "offline";
export type MessageHandler = (message: ServerMsg) => void;
export type StatusHandler = (status: ConnectionState) => void;

export interface RoomConnection {
  /** false when it couldn't go out (the line is down): the caller may try again */
  send(message: ClientMsg): boolean;
  close(): void;
  /** the quickest round trip to the room lately, in ms (0 until measured; practice has none) */
  roundTrip?(): number;
}

/** a ping to the room this often, to know how far behind its frames are (predict.ts) */
const PING_EVERY_MS = 2_000;
/** the round trip is the quickest of this many pings (a slow one is a moment's jam, not the line) */
const PINGS_KEPT = 6;
/** an open line that has brought nothing for this long, not even a pong, is dead: three pings' worth */
const SILENT_MS = 6_500;
/**
 * knocking this long without an answer is no use (a network that's there but leads nowhere): it's begun again. Each time
 * in a row it gets longer, for a network so slow that five seconds never were enough: it still has to get in
 */
const OPEN_WITHIN_MS = [5_000, 8_000, 12_000];
/** a phone that slept, or found its network again, often has a line that only looks open: it has this long to bring something */
const PROVE_WITHIN_MS = 2_500;
const PING = JSON.stringify({ t: "ping" } satisfies ClientMsg);
/** time on this page that only goes forward: a device clock put forward or back changes nothing here */
const clock = () => performance.now();

/** A new room (the computer's own start page; on changle.ca the table opens it). */
export async function createRoom(): Promise<string> {
  const response = await fetch(`${BASE}/api/rooms`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  if (!response.ok) throw new Error("create");
  const data = (await response.json()) as { code?: string };
  if (!data.code || !/^\d{4}$/.test(data.code)) throw new Error("create");
  return data.code;
}

export async function roomInfo(code: string): Promise<RoomInfo> {
  const response = await fetch(`${BASE}/api/rooms/${encodeURIComponent(code)}`, { cache: "no-store" });
  if (!response.ok) return { exists: false };
  return (await response.json()) as RoomInfo;
}

export function openRoomClient(
  code: string,
  role: Role,
  id: string,
  name: string,
  lang: Lang,
  onMessage: MessageHandler,
  onStatus: StatusHandler
): RoomConnection {
  let stopped = false;
  /** the room said no (4004: gone, full, or not this device): nothing knocks again, not even a wake */
  let refused = false;
  let socket: WebSocket | null = null;
  let retry: number | undefined;
  let opening: number | undefined;
  let proving: number | undefined;
  let tries = 0;
  /** attempts in a row that came to nothing without a word */
  let hung = 0;
  let pinger: number | undefined;
  /**
   * the ping still out (one at a time: a pong is then always its own ping's), and when anything last
   * came, on the page's own clock: on the device's, a clock put forward 10 s dropped a healthy line,
   * and one put back hid a dead one (a second look from GPT, 2026-12-12)
   */
  let pingAt: number | null = null;
  let heardAt = 0;
  const trips: number[] = [];

  const again = () => {
    if (stopped || refused) return;
    tries++;
    retry = window.setTimeout(connect, Math.min(4_000, 600 + tries * 400));
  };

  /** Let go of a socket for good: nothing it says later is listened to. */
  const drop = (old: WebSocket | null) => {
    if (!old) return;
    old.onopen = old.onmessage = old.onerror = old.onclose = null;
    try {
      old.close(1000, "leave");
    } catch {
      // (already gone)
    }
  };

  /** The line that looks open isn't, or the knock that's still out never gets there: a new one at once. */
  const renew = (dead: WebSocket) => {
    drop(dead);
    socket = null;
    window.clearInterval(pinger);
    pingAt = null;
    onStatus("offline");
    connect();
  };

  const beat = () => {
    const live = socket;
    if (live?.readyState !== WebSocket.OPEN) return;
    const now = clock();
    // a line that looks open but brings nothing, not even its pongs (a phone that changed network,
    // or slept): given up on and opened again, where before it hung until the phone itself noticed,
    // half a minute or more. Not while the page is hidden: a sleeping page's timers say nothing.
    if (document.visibilityState === "visible" && now - heardAt > SILENT_MS) return renew(live);
    // (a ping whose pong is late isn't followed by another: a late pong would be taken for the new one's)
    if (pingAt !== null) return;
    pingAt = now;
    live.send(PING);
  };

  const connect = () => {
    if (stopped || refused) return;
    onStatus("connecting");
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    const query = new URLSearchParams({ cid: id, key: seatKey(), role, name, lang });
    const next = new WebSocket(`${scheme}//${location.host}${BASE}/api/rooms/${encodeURIComponent(code)}/ws?${query}`);
    socket = next;
    window.clearTimeout(opening);
    // (nobody says when an attempt has come to nothing: a phone that changed network in the middle of one waited for
    // a minute and more)
    opening = window.setTimeout(() => {
      if (socket !== next) return;
      hung++;
      renew(next);
    }, OPEN_WITHIN_MS[Math.min(hung, OPEN_WITHIN_MS.length - 1)]);
    next.onopen = () => {
      window.clearTimeout(opening);
      tries = 0;
      hung = 0;
      // (a new line: the old one's round trips say nothing about it, Wi-Fi to mobile data say)
      trips.length = 0;
      pingAt = null;
      heardAt = clock();
      onStatus("online");
      window.clearInterval(pinger);
      beat();
      pinger = window.setInterval(beat, PING_EVERY_MS);
    };
    next.onmessage = (event) => {
      heardAt = clock();
      let message: ServerMsg;
      try {
        message = JSON.parse(String(event.data)) as ServerMsg;
      } catch {
        // a broken frame: the next one brings the whole picture again
        return;
      }
      if (message.t === "pong") {
        if (pingAt !== null) trips.push(heardAt - pingAt);
        if (trips.length > PINGS_KEPT) trips.shift();
        pingAt = null;
        return;
      }
      onMessage(message);
    };
    next.onerror = () => onStatus("offline");
    next.onclose = (event) => {
      window.clearTimeout(opening);
      window.clearInterval(pinger);
      pingAt = null;
      onStatus("offline");
      // 4004: the room said no (gone, full, or not this device): don't knock again
      if (event.code === 4004) refused = true;
      again();
    };
  };

  // back from the background (a locked phone), or the network's back: not a moment is waited for a timer
  const wake = () => {
    if (document.visibilityState !== "visible" || stopped || refused) return;
    // (the time asleep isn't silence: the line gets a fresh count before it's judged)
    const woke = (heardAt = clock());
    const live = socket;
    window.clearTimeout(proving);
    if (live?.readyState === WebSocket.OPEN) {
      // it's asked at once, and anything it brings will do
      beat();
      proving = window.setTimeout(() => {
        if (socket === live && live.readyState === WebSocket.OPEN && heardAt === woke && document.visibilityState === "visible") renew(live);
      }, PROVE_WITHIN_MS);
      return;
    }
    // (closed, or an attempt from before it slept)
    if (retry !== undefined) window.clearTimeout(retry);
    hung = 0;
    drop(live);
    connect();
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);

  connect();
  return {
    send(message) {
      if (socket?.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    close() {
      // (from here on nothing of this connection reaches the page: its last "offline" used to land
      // on whatever connection had taken its place)
      stopped = true;
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      for (const timer of [retry, opening, proving]) window.clearTimeout(timer);
      window.clearInterval(pinger);
      drop(socket);
      socket = null;
    },
    roundTrip() {
      return trips.length ? Math.min(...trips) : 0;
    }
  };
}
