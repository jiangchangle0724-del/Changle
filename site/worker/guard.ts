/**
 * The guard at the door (Dec 22, 2026): how fast one network may ask, counted by Cloudflare where
 * its requests come in (the `ratelimits` bindings: free, nothing written down), before a table or
 * the hub is woken for it. The numbers in wrangler.jsonc are far above a room full of phones on one
 * Wi-Fi and far below a script. Plain functions, so tests/guard.test.ts runs them on their own.
 *
 * Every server of changle.ca uses this file: the rooms server here, and the ones of games/* and
 * tools/*, which import it from there. (So nothing in it is only the rooms server's.)
 */

/** A `ratelimits` binding. There is none in the tests, where nobody is counted. */
export type Limiter = { limit(o: { key: string }): Promise<{ success: boolean }> };

/**
 * The network a request comes from, for counting: an IPv4 address as it is, an IPv6 one by its first
 * half. One home, or one phone, has the whole second half to itself, so a count by full addresses
 * would never count anybody twice.
 */
export function networkOf(ip: string | null | undefined): string {
  const a = (ip ?? "").trim().toLowerCase();
  if (!a.includes(":")) return a;
  // (its last 32 bits may be written as an IPv4 address: two groups like the others)
  const v4 = /:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a);
  const hex = (hi?: string, lo?: string) => (Number(hi) * 256 + Number(lo)).toString(16);
  const full = v4 ? `${a.slice(0, v4.index)}:${hex(v4[1], v4[2])}:${hex(v4[3], v4[4])}` : a;
  const [head, tail] = full.split("::") as [string, string?];
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  // (`::` stands for as many groups of zeros as are missing)
  const all = tail === undefined ? front : [...front, ...Array<string>(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  const groups = all.map((x) => x.replace(/^0+(?=.)/, ""));
  // an IPv4 address dressed as an IPv6 one (::ffff:1.2.3.4) is that IPv4 address
  if (groups.length === 8 && groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    return groups.slice(6).flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]).join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

/** Whether this one goes through. A guard that can't count lets everyone in: the party comes first. */
export async function mayPass(limiter: Limiter | undefined, key: string): Promise<boolean> {
  if (!limiter || !key) return true;
  try {
    return (await limiter.limit({ key })).success;
  } catch {
    return true;
  }
}

/** This server running on a computer by itself (`wrangler dev`): Cloudflare never says that of a request of its own. */
export const isLocal = (req: Request): boolean => ["127.0.0.1", "::1"].includes(req.headers.get("CF-Connecting-IP") ?? "");

/** The network this request comes from, for mayPass; none on a computer by itself, where the browser tests open tables all day. */
export const doorOf = (req: Request): string => (isLocal(req) ? "" : networkOf(req.headers.get("CF-Connecting-IP")));

/** The answer to a network that asks too fast (the apps beside the site; the rooms server has its own, `slowDown`). */
export const tooFast = (): Response =>
  new Response(JSON.stringify({ error: "slow-down" }), { status: 429, headers: { ...ANSWER_HEADERS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "retry-after": "60" } });

/** A body's bytes. Null when there are more than `most` (the rest is never read), or it broke off. */
export async function smallBytes(req: Request, most: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const length = req.headers.get("Content-Length");
  if (Number(length ?? 0) > most) return null;
  if (!req.body) return new Uint8Array();
  const pieces: Uint8Array[] = [];
  let size = 0;
  try {
    const reader = (req.body as ReadableStream<Uint8Array>).getReader();
    for (;;) {
      const piece = await reader.read();
      if (piece.done) break;
      size += piece.value.byteLength;
      if (size > most) {
        await reader.cancel();
        return null;
      }
      pieces.push(piece.value);
    }
  } catch {
    return null;
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.byteLength;
  }
  return all;
}

/** A small JSON body. Null when there is none, it isn't JSON, or it's longer than `most` bytes (the rest is never read). */
export async function smallBody(req: Request, most = 8_192): Promise<unknown> {
  const bytes = await smallBytes(req, most);
  if (!bytes?.length) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}

/**
 * What every answer of this server says of itself to a browser: it is what it says it is, it is data
 * (nothing in it runs, no page shows it in a frame), and this address is only ever asked over https.
 */
export const ANSWER_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
};

/** An answer with those on it, where it doesn't say something of its own. (A live line's is left as it is.) */
export function sealed(res: Response): Response {
  if (res.status === 101) return res;
  const out = new Response(res.body, res);
  for (const [name, value] of Object.entries(ANSWER_HEADERS)) if (!out.headers.has(name)) out.headers.set(name, value);
  return out;
}

/** A browser from before 'wasm-unsafe-eval' was a word in a page's policy: iPhones before iOS 16, Chrome before 95. */
function beforeWasmWord(ua: string): boolean {
  const version = /Chrome\/(\d+)/.exec(ua);
  if (version) return Number(version[1]) < 95;
  const safari = /(?:iPhone|iPad|iPod).*? OS (\d+)_/.exec(ua) ?? /Version\/(\d+)\S* .*Safari\//.exec(ua);
  return !!safari && Number(safari[1]) < 16;
}

/**
 * A page that runs WebAssembly (the 3D models' decoder), as the phone asking for it needs it said:
 * an older one knows only the wider 'unsafe-eval', and without it would show no models. Everyone
 * else's page keeps the narrow word from the app's `_headers` (site/scripts/headers.mjs).
 */
export function pageFor(req: Request, res: Response): Response {
  const said = res.headers.get("Content-Security-Policy");
  if (!said?.includes("'wasm-unsafe-eval'") || !beforeWasmWord(req.headers.get("User-Agent") ?? "")) return res;
  const out = new Response(res.body, res);
  out.headers.set("Content-Security-Policy", said.replace("'wasm-unsafe-eval'", "'wasm-unsafe-eval' 'unsafe-eval'"));
  return out;
}

/* ---------------- how fast a live line may talk ---------------- */

/**
 * How fast one live line may talk: `burst` messages at once, then `perSecond`. What comes faster is
 * left out ("skip"), and a line that never lets up is to be closed ("cut"): every message costs
 * something even when nobody reads it. Counted in memory only: a table that slept starts anew.
 */
export class Pace {
  private readonly lines = new WeakMap<object, { left: number; at: number }>();
  private readonly burst: number;
  private readonly perSecond: number;

  constructor(burst: number, perSecond: number) {
    this.burst = burst;
    this.perSecond = perSecond;
  }

  /** One more message on this line (a heavy one counts for `cost`). */
  next(line: object, now = Date.now(), cost = 1): "take" | "skip" | "cut" {
    const a = this.lines.get(line) ?? { left: this.burst, at: now };
    a.left = Math.min(this.burst, a.left + (Math.max(0, now - a.at) / 1000) * this.perSecond) - cost;
    a.at = now;
    this.lines.set(line, a);
    return a.left >= 0 ? "take" : a.left < -this.burst ? "cut" : "skip";
  }
}

/** Closes a line that never lets up. */
export function cutOff(ws: { close(code: number, reason: string): void }): void {
  try {
    ws.close(4029, "slow down");
  } catch {
    // already closed
  }
}

/* ---------------- a seat's key ---------------- */

/** What a phone sends as its key (src/online/phone.ts makes it). */
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** A key as the table keeps it: its fingerprint, never the key. Empty for a page from before keys. */
export async function keyPrint(key: unknown): Promise<string> {
  if (typeof key !== "string" || !KEY_RE.test(key)) return "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`seat:${key}`));
  return [...new Uint8Array(digest).slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Where a room keeps its seats' keys (a Durable Object's storage). */
type KeyStore = { get<T>(name: string): Promise<T | undefined>; put(name: string, value: unknown): Promise<void>; delete(name: string): Promise<unknown> };

/**
 * The keys to the seats of an app's room, as fingerprints. A seat's id is no secret (everyone in the
 * room is sent it, to say whose turn it is), so the id alone must not open the seat: the phone that sat
 * down with a key is the only one that sits down there again. A phone with no key (a page from before
 * keys) sits down where nobody has shown one. (The rooms server's own seats: Room.opens in index.ts.)
 */
export class SeatKeys {
  private readonly store: KeyStore;
  private prints: Record<string, string> | null = null;

  constructor(store: KeyStore) {
    this.store = store;
  }

  private async load(): Promise<Record<string, string>> {
    return (this.prints ??= { ...((await this.store.get<Record<string, string>>("seatKeys")) ?? {}) });
  }

  /** Whether this key opens that seat. */
  async opens(seat: string, key: unknown): Promise<boolean> {
    const prints = await this.load();
    const print = await keyPrint(key);
    return !Object.hasOwn(prints, seat) || prints[seat] === print;
  }

  /** The phone with this key sat down there. `still`: which seats the room still has; the others' keys go. */
  async keep(seat: string, key: unknown, still: (seat: string) => boolean): Promise<void> {
    const prints = await this.load();
    const print = await keyPrint(key);
    if (!print || prints[seat] === print) return;
    const next = Object.fromEntries(Object.entries(prints).filter(([id]) => still(id)));
    next[seat] = print;
    this.prints = next;
    await this.store.put("seatKeys", next);
  }

  /** A new room under this code: nobody sits anywhere yet. */
  async forget(): Promise<void> {
    this.prints = {};
    await this.store.delete("seatKeys");
  }
}

/** A new id for a phone that said it was someone it can't show it is. */
export function strangerId(): string {
  return `p${[...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join("")}`;
}
