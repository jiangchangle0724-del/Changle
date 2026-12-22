// The changle.ca account on this phone: the session the site keeps in this browser (site/src/lib/api.ts),
// which these pages can read because they are on the site's own address. It goes only to this tool's
// server and to the site's own sign-in.
const KEY = "changle.session";

export function siteSession(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function keepSession(token: string | null): boolean {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

/** Where the site's accounts live. */
const ACCOUNTS = "https://rooms.changle.ca/api/auth";

/** One step of the site's sign-in: a code by email, or the code back. Its answer, or why not. */
export async function signIn<T>(step: "code" | "verify" | "logout", body: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    // (the site keeps a cookie of its own too, as when signing in there)
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (step === "logout" && siteSession()) headers.authorization = `Bearer ${siteSession()}`;
    const res = await fetch(`${ACCOUNTS}/${step}`, { method: "POST", headers, body: JSON.stringify(body), credentials: "include", cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return res.ok ? { ok: true, data } : { ok: false, error: String(data.error ?? res.status) };
  } catch {
    return { ok: false, error: "network" };
  }
}
