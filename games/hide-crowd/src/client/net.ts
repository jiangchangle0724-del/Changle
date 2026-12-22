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
  let tries = 0;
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

  const beat = () => {
    const live = socket;
    if (live?.readyState !== WebSocket.OPEN) return;
    const now = clock();
    // a line that looks open but brings nothing, not even its pongs (a phone that changed network,
    // or slept): given up on and opened again, where before it hung until the phone itself noticed,
    // half a minute or more. Not while the page is hidden: a sleeping page's timers say nothing.
    if (document.visibilityState === "visible" && now - heardAt > SILENT_MS) {
      drop(live);
      socket = null;
      window.clearInterval(pinger);
      pingAt = null;
      onStatus("offline");
      connect();
      return;
    }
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
    next.onopen = () => {
      tries = 0;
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
      window.clearInterval(pinger);
      pingAt = null;
      onStatus("offline");
      // 4004: the room said no (gone, full, or not this device): don't knock again
      if (event.code === 4004) refused = true;
      again();
    };
  };

  // back from the background (a locked phone): reconnect at once rather than wait for the timer
  const wake = () => {
    if (document.visibilityState !== "visible" || stopped || refused) return;
    // (the time asleep isn't silence: the line gets a fresh count before it's judged)
    heardAt = clock();
    if (socket && socket.readyState === WebSocket.CLOSED) {
      if (retry !== undefined) window.clearTimeout(retry);
      connect();
    }
  };
  document.addEventListener("visibilitychange", wake);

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
      if (retry !== undefined) window.clearTimeout(retry);
      window.clearInterval(pinger);
      drop(socket);
      socket = null;
    },
    roundTrip() {
      return trips.length ? Math.min(...trips) : 0;
    }
  };
}
