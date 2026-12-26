import { CODE_ALPHABET, CODE_RE } from "../shared/protocol";
import type { Hat } from "../shared/looks";
import { phoneId, read, write } from "./phone";
export { lastRoom, lastShown, phoneId, saveLastRoom, saveShown } from "./phone";

/** Where the room server lives. Set VITE_ROOMS_URL at build time for a local server (ws://127.0.0.1:8787). */
const ENV = ((import.meta.env.VITE_ROOMS_URL as string | undefined) ?? "").trim();
export const ROOMS_URL = (ENV || "wss://rooms.changle.ca").replace(/\/$/, "");

export const wsUrl = (code: string) => `${ROOMS_URL.replace(/^http/, "ws")}/room/${code}/ws`;
export const infoUrl = (code: string) => `${ROOMS_URL.replace(/^ws/, "http")}/room/${code}/info`;
/** A game's big, rarely changing data (the DJ booth's song list). */
export const dataUrl = (code: string) => `${ROOMS_URL.replace(/^ws/, "http")}/room/${code}/data`;
/** The DJ booth's Lyria stream for a table, asked for by one of its big screens (`sid`). */
export const lyriaUrl = (code: string, sid: string) => `${ROOMS_URL.replace(/^http/, "ws")}/room/${code}/lyria?sid=${encodeURIComponent(sid)}`;

/**
 * `table`: who is there as they look, without their names (an older rooms server sends none). `screens`: big screens showing it.
 * `out`: everybody is in a game with a page of its own (到此一游, 藏在人群里, 抓紧了, 一起跳), where nobody's line to the table is
 * open: how long since anything happened here (ms).
 */
export type RoomInfo = { exists: boolean; seated: number; online: number; host: string; game: string | null; full: boolean; screens?: number; out?: number; table?: { c: number; h?: Hat; on: boolean; host?: boolean }[] };

export async function fetchInfo(code: string, signal?: AbortSignal): Promise<RoomInfo> {
  const res = await fetch(infoUrl(code), { signal, cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as RoomInfo;
}

/**
 * This table goes up on a big screen: `screen` is the code that screen shows, `table` the one people are at.
 * "taken": somebody is sitting at the screen's own table; "none": no screen shows that code; "lost": no answer.
 */
export async function showOn(screen: string, table: string): Promise<"ok" | "taken" | "none" | "lost"> {
  try {
    const res = await fetch(`${ROOMS_URL.replace(/^ws/, "http")}/room/${screen}/show?table=${table}`, { method: "POST", signal: AbortSignal.timeout?.(8000) });
    return res.ok ? "ok" : res.status === 409 ? "taken" : res.status === 404 ? "none" : "lost";
  } catch {
    return "lost";
  }
}

export function newCode(): string {
  const out: string[] = [];
  const buf = new Uint32Array(4);
  try {
    crypto.getRandomValues(buf);
  } catch {
    for (let i = 0; i < 4; i++) buf[i] = Math.floor(Math.random() * 1e9);
  }
  for (let i = 0; i < 4; i++) out.push(CODE_ALPHABET[buf[i] % CODE_ALPHABET.length]);
  return out.join("");
}

/** What a person types: lower case, spaces, full-width letters (a Chinese keyboard's). Keep only what codes are made of. */
export function cleanCode(raw: string): string {
  return raw
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .split("")
    .filter((ch) => CODE_ALPHABET.includes(ch))
    .join("")
    .slice(0, 4);
}

export const isCode = (c: string) => CODE_RE.test(c);

/** A table's own link; `from` says how it travels, for the count of where people come from (lib/track.ts). */
export function inviteLink(code: string, from?: "qr" | "friend" | "poster") {
  return `${window.location.origin}/t/${code}${from ? `?from=${from}` : ""}`;
}

/* ---------- this phone ---------- */

const NAME = "lazysusan.name";
const INTENT = "lazysusan.intent";

/**
 * The id this phone sits at one table with: its own, unless the table recognised it as a seat that
 * had dropped (the same name, or account, on a phone that had forgotten the table) and handed it
 * that seat's id (RoomEngine.claim, the server's `adopt`). Kept per table, for the last few.
 */
const SEATS = "changle.seats";
export function tablePid(code: string): string {
  try {
    const m = JSON.parse(read(globalThis.localStorage, SEATS) ?? "{}") as Record<string, string>;
    if (typeof m[code] === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(m[code])) return m[code];
  } catch {
    /* fine */
  }
  return phoneId();
}
export function keepTablePid(code: string, pid: string) {
  let m: Record<string, string> = {};
  try {
    m = JSON.parse(read(globalThis.localStorage, SEATS) ?? "{}") as Record<string, string>;
  } catch {
    /* fine */
  }
  delete m[code];
  m[code] = pid;
  const keep = Object.entries(m).slice(-8);
  write(globalThis.localStorage, SEATS, JSON.stringify(Object.fromEntries(keep)));
}

/** A big screen's own id, separate from the phone id on the same browser. */
export function screenId(): string {
  const key = "changle.screen";
  const saved = read(globalThis.localStorage, key);
  if (saved && /^tv-[a-z0-9]{6,24}$/.test(saved)) return saved;
  let r = "";
  try {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    r = a[0].toString(36) + a[1].toString(36);
  } catch {
    r = Math.floor(Math.random() * 1e12).toString(36) + Date.now().toString(36);
  }
  const id = `tv-${r}`.slice(0, 20);
  write(globalThis.localStorage, key, id);
  return id;
}

export const savedName = () => read(globalThis.localStorage, NAME) ?? "";
export const saveName = (n: string) => write(globalThis.localStorage, NAME, n.trim().slice(0, 14));

/** What the person asked for on the way in: open a new table (maybe with a game queued), or sit at an existing one. */
export type Intent = { code: string; create: boolean; name: string; game?: string; /** it was the big screen, and plays from now on (tv/ways.tsx) */ play?: boolean };
export function setIntent(i: Intent) {
  write(globalThis.sessionStorage, INTENT, JSON.stringify(i));
}
export function readIntent(code: string): Intent | null {
  const raw = read(globalThis.sessionStorage, INTENT);
  if (!raw) return null;
  try {
    const i = JSON.parse(raw) as Intent;
    return i && i.code === code ? i : null;
  } catch {
    return null;
  }
}
export const clearIntent = () => write(globalThis.sessionStorage, INTENT, null);

export const QUEUE = "changle.queue";

/** Remember which game to put up first when this phone opens a new table. */
export function queueGame(code: string, game: string) {
  write(globalThis.sessionStorage, QUEUE, JSON.stringify({ code, game }));
}
