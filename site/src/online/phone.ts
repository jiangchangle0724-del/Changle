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

const LAST = "lazysusan.lastRoom";
/** The table this phone sat at last and never left on purpose, for as long as an evening lasts. */
const EVENING_MS = 5 * 3600_000;
export function lastRoom(now = Date.now()) {
  const [code, at] = (read(globalThis.localStorage, LAST) ?? "").split(" ");
  return now - Number(at) < EVENING_MS ? code : "";
}
export const saveLastRoom = (code: string | null) => write(globalThis.localStorage, LAST, code && `${code} ${Date.now()}`);
