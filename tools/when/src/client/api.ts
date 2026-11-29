// Talking to the server, and what this phone remembers: its key for each gathering (made here, never
// shown, sent with every request), the name last used, and the gatherings it has opened.
import { BASE } from "../base";
import { sameName } from "../engine/invited";
import type { Day, Grain } from "../engine/types";
import type { HostAction } from "../room/event";
import { KEY_HEADER, type ApiError, type Claimed, type CreateBody, type Created, type Hosted, type SaveBody, type Saved, type Snapshot, type Voted } from "../room/protocol";

const memory = new Map<string, string>();
const read = (name: string): string | null => {
  try {
    return localStorage.getItem(name) ?? memory.get(name) ?? null;
  } catch {
    return memory.get(name) ?? null;
  }
};
const write = (name: string, value: string): void => {
  memory.set(name, value);
  try {
    localStorage.setItem(name, value);
  } catch {
    // private mode: it lasts as long as the page
  }
};

/** 32 random bytes as base64url. */
export function newKey(): string {
  let text = "";
  for (const byte of crypto.getRandomValues(new Uint8Array(32))) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** This phone's key for a gathering: the one it already has, or a new one. */
export function keyFor(code: string): string {
  const name = `when.k.${code}`;
  const key = read(name) ?? newKey();
  write(name, key);
  return key;
}
export const adoptKey = (code: string, key: string): void => write(`when.k.${code}`, key);
/** The key this phone already has for a gathering, if any (keyFor makes one when there is none). */
export const storedKey = (code: string): string | null => read(`when.k.${code}`);

/**
 * 换手机也能改: the gathering's link with this phone's key for it after "#k=", for the person's own
 * other phone or browser. What follows "#" never goes to a server, and the page takes it off the
 * address the moment it opens (takeMoveKey).
 */
export const moveLink = (link: string, code: string): string => `${link}#k=${keyFor(code)}`;
/** A key such a link brought (32 random bytes as base64url), taken off the address at once so it goes no further. */
export function takeMoveKey(): string | null {
  if (!location.hash.startsWith("#k=")) return null;
  const found = /^#k=([A-Za-z0-9_-]{43})$/.exec(location.hash);
  history.replaceState(history.state, "", location.pathname + location.search);
  return found ? found[1] : null;
}

export const savedName = (): string => read("when.name") ?? "";
export const saveName = (name: string): void => write("when.name", name);

/** `days` and `grain` (since 2026-11-29): which of them could lend this phone's answers to another (照别的聚会填). */
export type Recent = { code: string; title: string; mine: boolean; at: number; days?: Day[]; grain?: Grain };
export function recents(): Recent[] {
  try {
    const list: unknown = JSON.parse(read("when.recent") ?? "[]");
    return Array.isArray(list) ? (list as Recent[]).filter((r) => r && typeof r.code === "string" && typeof r.title === "string") : [];
  } catch {
    return [];
  }
}
/** Newest first, twelve at most; forgotten after the 60 days a gathering lasts. */
export function remember(entry: Recent): void {
  const fresh = recents().filter((r) => r.code !== entry.code && entry.at - r.at < 60 * 86_400_000);
  write("when.recent", JSON.stringify([entry, ...fresh].slice(0, 12)));
}
export const forget = (code: string): void => write("when.recent", JSON.stringify(recents().filter((r) => r.code !== code)));

/** The people of a gathering this phone hosts, kept for the next one (同一帮人再约). */
export type Crew = { code: string; title: string; names: string[]; at: number };
export function crews(): Crew[] {
  try {
    const list: unknown = JSON.parse(read("when.crews") ?? "[]");
    return Array.isArray(list) ? (list as Crew[]).filter((c) => c && typeof c.code === "string" && typeof c.title === "string" && Array.isArray(c.names) && c.names.length > 0) : [];
  } catch {
    return [];
  }
}
/** Newest first, three at most; one the same as a newer one isn't kept twice; forgotten after 60 days. */
export function rememberCrew(crew: Crew): void {
  if (crew.names.length === 0) return;
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((name) => b.some((other) => sameName(other, name)));
  const rest = crews().filter((c) => c.code !== crew.code && !same(c.names, crew.names) && crew.at - c.at < 60 * 86_400_000);
  write("when.crews", JSON.stringify([crew, ...rest].slice(0, 3)));
}

/** An answer that wasn't the thing asked for; `network` when the server couldn't be reached at all. */
export class ApiFail extends Error {
  constructor(
    public code: ApiError["error"] | "network",
    public status: number,
  ) {
    super(code);
  }
}

async function call<T>(path: string, key: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { [KEY_HEADER]: key, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiFail("network", 0);
  }
  const data = (await res.json().catch(() => null)) as (T & Partial<ApiError>) | null;
  if (!res.ok || !data) throw new ApiFail(data?.error ?? (res.status === 404 ? "notfound" : "bad"), res.status);
  return data;
}

export const api = {
  create: (body: CreateBody, key: string) => call<Created>("/events", key, body),
  get: (code: string) => call<Snapshot>(`/e/${code}`, keyFor(code)),
  /** the gathering as another key sees it: whose row that key's is, and whether it runs the gathering */
  peek: (code: string, key: string) => call<Snapshot>(`/e/${code}`, key),
  save: (code: string, body: SaveBody) => call<Saved>(`/e/${code}/me`, keyFor(code), body),
  host: (code: string, action: HostAction) => call<Hosted>(`/e/${code}/host`, keyFor(code), action),
  /** the start times asked about that suit this phone's person (几点开始) */
  vote: (code: string, starts: number[]) => call<Voted>(`/e/${code}/start`, keyFor(code), { starts }),
  claim: (code: string, adminCode: string) => call<Claimed>(`/e/${code}/claim`, keyFor(code), { adminCode }),
};

/** Copy to the clipboard: the new way, then the old way (some Android WeChat versions only have that one). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // fall through to the old way
  }
  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.className = "copy-scratch";
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    const done = document.execCommand("copy");
    field.remove();
    return done;
  } catch {
    return false;
  }
}
