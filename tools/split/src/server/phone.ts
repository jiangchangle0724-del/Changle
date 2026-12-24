// A phone nobody is signed in on, as the server knows it.
//
// Starting a ledger needs no account (Steve, 2026-12-22), so what opens it, its key, is only on the
// phone. And a phone can lose that with nobody touching it: after seven days of Safari without a
// visit, Safari clears whatever a page's own scripts have kept (webkit.org/tracking-prevention).
// What it leaves alone is a cookie the server set. So the first ledger such a phone holds gets it
// one: a long random name, which says nothing about anybody, which no page's script can read, and
// which only this server's own addresses are sent. Under that name's fingerprint the server keeps
// the phone's list of ledgers, just as it keeps an account's (src/room/account.ts), and a phone
// that comes back with nothing left asks for it (site/src/split/syncing.ts, `spare`).
//
// It is a spare: the phone's own copy is the one that counts, and nothing here ever takes a ledger
// off a phone. A ledger that goes to an account leaves this list (the account keeps it from then
// on), and so does one its owner deletes. A list nobody has come back for in PHONE_DAYS is forgotten.

export const PHONE_COOKIE = "split_phone";
/**
 * A word for the page itself, the one thing here its scripts can read: ledgers are waiting for this
 * phone, its own or its account's. A phone that has lost everything looks just like one that was
 * never here. Told by this which it is, the page says it is looking for them, and doesn't greet its
 * owner as someone new, or ask who they are, before it has heard.
 */
export const WAITING_COOKIE = "split_waiting";
/** How long a phone's list waits for the phone, in days: as long as a browser lets a cookie live. Each time it is used, it starts again. */
export const PHONE_DAYS = 400;
const NAME_RE = /^[A-Za-z0-9_-]{43}$/;

/** The phone a request comes from, by its cookie. Null for one that has none, or not one of ours. */
export function phoneOf(req: Request): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    const value = part.slice(at + 1).trim();
    if (at > 0 && part.slice(0, at).trim() === PHONE_COOKIE && NAME_RE.test(value)) return value;
  }
  return null;
}

/** A name for a phone that has none yet: 32 random bytes written in letters, digits, - and _. */
export const newPhone = (): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** (Not `Secure` only where there is no https: this server run on a computer by itself.) */
const secure = (req: Request) => (new URL(req.url).protocol === "https:" ? "; Secure" : "");

/** The answer, with the phone's cookie on it, good for PHONE_DAYS from now. */
export function withPhone(res: Response, phone: string, req: Request): Response {
  res.headers.append("set-cookie", `${PHONE_COOKIE}=${phone}; Max-Age=${PHONE_DAYS * 86_400}; Path=/split/api; HttpOnly; SameSite=Lax${secure(req)}`);
  return res;
}

/** The answer, with the word for the page beside it: `some` ledgers are waiting for this phone (for as many days), or none is any more (and one that was told so before is told). */
export function saysWaiting(res: Response, some: boolean, req: Request): Response {
  const had = (req.headers.get("cookie") ?? "").includes(`${WAITING_COOKIE}=`);
  if (some || had) res.headers.append("set-cookie", `${WAITING_COOKIE}=1; Max-Age=${some ? PHONE_DAYS * 86_400 : 0}; Path=/split; SameSite=Lax${secure(req)}`);
  return res;
}
