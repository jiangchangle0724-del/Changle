// A phone's way back to its own row, once it has lost what it kept.
//
// A phone's key for a gathering (src/client/api.ts) is all that says which row is its own and whether
// it runs the gathering, and only the phone has it. Safari clears whatever a page's own scripts have
// kept after seven days of use without a visit (webkit.org/tracking-prevention), and a gathering is
// often further off than that: whoever made it, or answered, would come back a stranger to it. What
// Safari leaves alone is a cookie a server set. So a phone the gathering knows is given its key back
// as one, which no page's script can read and which goes to that one gathering's addresses and no
// others: with it the server can say in the page itself who is opening it (Given), and a phone that
// comes with a key the gathering has never seen gets its own again (Snapshot, `key`). The gathering
// still keeps nothing but the key's fingerprint, and the cookie goes when the gathering does.
import { BASE } from "../base";
import { KEY_RE } from "../engine/ids";

export const KEY_COOKIE = "when_key";

/** The key this phone was given back, if it has one for the gathering it asks about. */
export function keptKey(req: Request): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    const value = part.slice(at + 1).trim();
    if (at > 0 && part.slice(0, at).trim() === KEY_COOKIE && KEY_RE.test(value)) return value;
  }
  return null;
}

/** The answer, with the phone's key for this gathering on it, for its page and for what the page asks, good until the gathering is deleted. (`Secure` wherever there is https: not when the server runs on a computer by itself.) */
export function withKey(res: Response, key: string, code: string, until: number, req: Request): Response {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  const seconds = Math.max(0, Math.floor((until - Date.now()) / 1000));
  for (const path of [code, `api/e/${code}`]) res.headers.append("set-cookie", `${KEY_COOKIE}=${key}; Max-Age=${seconds}; Path=${BASE}/${path}; HttpOnly; SameSite=Lax${secure}`);
  return res;
}
