// The room this phone was last in, for the game's own start page to lead back to: someone who opened one for
// their friends and then closed the page has no link to it of their own.
import { BASE } from "./base";
import { api } from "./net";

const KEY = "bt.room";
/** How long after it was left there's any use in going back. */
const KEEP = 6 * 3600_000;
const WAY = new RegExp(`^${BASE}/r/(\\d{4})(\\?table=[A-HJ-NP-Z2-9]{4})?$`);

export interface LastRoom {
  code: string;
  href: string;
  /** Its game is on (else it's still in its lobby). */
  playing: boolean;
}

/** The way back to that room, for this phone. */
export function noteRoom(code: string, table: string | null) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ href: `${BASE}/r/${code}${table ? `?table=${table}` : ""}`, at: Date.now() }));
  } catch {
    // private mode: the link is the only way back
  }
}

/** This phone is in that room: noted now, and again as it leaves. Returns what stops it. */
export function inRoom(code: string, table: string | null): () => void {
  const note = () => noteRoom(code, table);
  note();
  addEventListener("pagehide", note);
  return () => removeEventListener("pagehide", note);
}

export function forgetRoom() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/** The room this phone was last in, if it's still open and its game isn't over (its server says). */
export async function lastRoom(): Promise<LastRoom | null> {
  let href = "";
  try {
    const last = JSON.parse(localStorage.getItem(KEY) ?? "null") as { href?: unknown; at?: unknown } | null;
    if (typeof last?.href !== "string" || typeof last.at !== "number" || Date.now() - last.at > KEEP) return null;
    href = last.href;
  } catch {
    return null;
  }
  const code = WAY.exec(href)?.[1];
  if (!code) return null;
  const res = await api<{ exists?: boolean; phase?: string }>(`/api/rooms/${code}`);
  if (!res.ok) return null;
  if (!res.data.exists || res.data.phase === "over") {
    forgetRoom();
    return null;
  }
  return { code, href, playing: res.data.phase === "playing" };
}
