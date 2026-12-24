// Who is signed in. A merchant uses their changle.ca account: the page sends the session the site
// keeps on the phone, and this Worker asks the rooms server (site/worker) whose it is, Worker to
// Worker (the ROOMS binding), never over the public address. The answer is kept for five minutes,
// under the session's fingerprint, so a merchant working through their orders asks once.
import { sha256 } from "./gate";
import { SLUG_RE } from "../engine/ids";
import { ACCOUNT_HEADER } from "../api";

export interface Who {
  id: string;
  /** lower case, as accounts keep it */
  email: string;
  name: string;
  /** the site's owner, his rights open on this phone */
  owner: boolean;
  /** the site's owner, on a phone his key hasn't opened (site/worker/passkeys.ts) */
  locked?: true;
  /** 示例店的商家后台 (T72): a visitor looking at this example shop's back office, which they may only read */
  look?: string;
  /** a changle.ca member (会员) */
  member?: true;
}

/** 示例店的商家后台 (T72): a page's word that it looks at an example shop's back office, in place of a sign-in. Not a secret: any visitor may. */
export const LOOK_PREFIX = "tuan-look--";
/** The example shop a look names, or null. */
export function lookSlug(token: string): string | null {
  if (!token.startsWith(LOOK_PREFIX)) return null;
  const slug = token.slice(LOOK_PREFIX.length).replace(/-+$/, "");
  return SLUG_RE.test(slug) ? slug : null;
}

export type Asked = { ok: true; who: Who } | { ok: false; error: "signin" | "down" | "limit" };

/** A session as the site makes them (site/worker/hub.ts). */
const TOKEN_RE = /^[A-Za-z0-9_-]{20,80}$/;
const KEEP_SECONDS = 300;

/** Where an answer is kept: an address nobody can ask for, named by the session's fingerprint (never the session itself). */
export const whoKey = (fingerprint: string): Request => new Request(`https://who.tuan.invalid/${fingerprint}`);

/** The session a request carries, or null. */
export function tokenOf(req: Request): string | null {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  return TOKEN_RE.test(token) ? token : null;
}
/** A buyer's session, or null. */
export function buyerToken(req: Request): string | null {
  const token = (req.headers.get(ACCOUNT_HEADER) ?? "").trim();
  return TOKEN_RE.test(token) && !lookSlug(token) ? token : null;
}

let door: { at: number; shut: boolean } | null = null;
/**
 * 下单先登录 (Steve, 2026-12-22): does an order need a changle.ca account? The owner turns it in the site's back office
 * (site/src/shared/doors.ts, `order`). Its answer is kept for a minute; without one it's as it last was, and before
 * the first one, no: a rooms server that doesn't answer never costs a shop an order.
 */
export async function orderDoor(env: Pick<Env, "ROOMS">, now = Date.now()): Promise<boolean> {
  if (door && now - door.at < 60_000) return door.shut;
  try {
    const res = await env.ROOMS.fetch("https://rooms.changle.ca/api/doors");
    if (res.ok) door = { at: now, shut: (await res.json<{ order?: unknown } | null>())?.order === true };
  } catch {
    // as it last was
  }
  return door?.shut ?? false;
}

/** `mayAsk`: whether this network may still have the rooms server asked today (sessions that turn out to be nobody's are counted). */
export async function whoIs(token: string, env: Env, ctx: ExecutionContext | undefined, mayAsk: () => Promise<boolean>): Promise<Asked> {
  const cache = caches.default;
  const key = whoKey(await sha256(token));
  // (keeping the answer is a saving, not something signing in depends on: a cache that fails is passed by)
  try {
    const kept = await cache.match(key);
    if (kept) return { ok: true, who: await kept.json<Who>() };
  } catch {
    // ask
  }
  if (!(await mayAsk())) return { ok: false, error: "limit" };

  let res: Response;
  try {
    res = await env.ROOMS.fetch("https://rooms.changle.ca/api/me", { headers: { authorization: `Bearer ${token}` } });
  } catch {
    return { ok: false, error: "down" };
  }
  // 401: no such session, or it ran out. 403: the account is shut out.
  if (res.status === 401 || res.status === 403) return { ok: false, error: "signin" };
  if (!res.ok) return { ok: false, error: "down" };
  let user: Record<string, unknown> | undefined;
  try {
    user = (await res.json<{ user?: Record<string, unknown> }>()).user;
  } catch {
    return { ok: false, error: "down" };
  }
  if (!user || typeof user.id !== "string" || typeof user.email !== "string" || !user.email) return { ok: false, error: "signin" };

  const who: Who = { id: user.id, email: user.email.toLowerCase(), name: typeof user.name === "string" ? user.name : "", owner: user.master === true, ...(user.member ? { member: true } : {}) };
  // the owner is asked about every time: his phones open and lock from one moment to the next
  if (user.owner === true || who.owner) return { ok: true, who: who.owner ? who : { ...who, locked: true } };
  const keep = cache.put(key, new Response(JSON.stringify(who), { headers: { "content-type": "application/json", "cache-control": `max-age=${KEEP_SECONDS}` } })).catch(() => {});
  if (ctx) ctx.waitUntil(keep);
  else await keep;
  return { ok: true, who };
}
