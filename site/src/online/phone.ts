// API calls need this phone's id before anyone opens a room.
const PID = "lazysusan.pid";

export function read(store: Storage | undefined, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
export function write(store: Storage | undefined, key: string, value: string | null) {
  try {
    if (value === null) store?.removeItem(key);
    else store?.setItem(key, value);
  } catch {
    /* private window: the seat lasts as long as the tab */
  }
}

let memoryPid: string | null = null;
/** One id per phone, kept across reloads, so a dropped phone gets its own seat back. */
export function phoneId(): string {
  const saved = read(globalThis.localStorage, PID);
  if (saved) return saved;
  if (!memoryPid) {
    const r = new Uint32Array(2);
    try {
      crypto.getRandomValues(r);
    } catch {
      r[0] = Math.floor(Math.random() * 1e9);
      r[1] = Date.now();
    }
    memoryPid = `p${r[0].toString(36)}${r[1].toString(36)}`.slice(0, 20);
  }
  write(globalThis.localStorage, PID, memoryPid);
  return memoryPid;
}

const KEY = "lazysusan.key";
let memoryKey: string | null = null;
/**
 * This phone's key to the seats it sits in. The id above is no secret: a table sends everyone the
 * ids of everyone at it. The key goes to the rooms server only (the hello, socket.ts), so nobody
 * else can come back as this phone.
 */
export function phoneKey(): string {
  const saved = read(globalThis.localStorage, KEY);
  if (saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved)) return saved;
  if (!memoryKey) {
    try {
      memoryKey = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch {
      return ""; // (no way to make a key nobody can guess: the table takes the phone at its word, as before)
    }
  }
  write(globalThis.localStorage, KEY, memoryKey);
  return memoryKey;
}

const LAST = "lazysusan.lastRoom";
/**
 * The table this phone sat at last and never left on purpose, for as long as an evening lasts. `left`: or did, for
 * the home page to offer (回大厅 is sometimes a slip: Steve, 2026-12-24).
 */
const EVENING_MS = 5 * 3600_000;
export function lastRoom(now = Date.now(), left = false) {
  const [code, at, gone] = (read(globalThis.localStorage, LAST) ?? "").split(" ");
  return now - Number(at) < EVENING_MS && (left || !gone) ? code : "";
}
export const saveLastRoom = (code: string | null, left = false) => write(globalThis.localStorage, LAST, code && `${code} ${Date.now()}${left ? " left" : ""}`);

const SHOWN = "changle.screen.table";
/**
 * The DJ table this browser was the big screen of, and how long ago, for as long as an evening lasts: its
 * page closed in the middle of a night and opened again at changle.ca/dj goes back to it (TvApp.tsx). Kept
 * while it's on the screen; let go of when the night's over, or this screen is taken off it on purpose.
 */
export function lastShown(now = Date.now()): { code: string; ago: number } | null {
  const [code, at] = (read(globalThis.localStorage, SHOWN) ?? "").split(" ");
  const ago = now - Number(at);
  return code && ago >= 0 && ago < EVENING_MS ? { code, ago } : null;
}
export const saveShown = (code: string | null) => write(globalThis.localStorage, SHOWN, code && `${code} ${Date.now()}`);
