/**
 * Signing in with Google. The one address Google sends people back to is 随便's (/eat/auth/…), whose
 * Worker asks Google who it is and hands that to the rooms server; what comes back here, to /signin, is
 * a code after the #, good once and only with the nonce this phone set out with (worker/googleIn.ts).
 */
const KEY = "changle.google";
const WAIT = 15 * 60_000;

/** Google turns away the browsers inside other apps (微信、小红书、Instagram): there, it's the email code. */
export const googleWorks = () => !/MicroMessenger|xhsdiscover|Instagram|FBAN|FBAV|Line\/|Weibo|QQ\//i.test(navigator.userAgent);

/** Off to Google. `next`: where to land once signed in. */
export function goToGoogle(next: string) {
  const n = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_");
  try {
    localStorage.setItem(KEY, JSON.stringify({ n, next, at: Date.now() }));
  } catch {
    /* (no storage: the code can't be matched on the way back, and the page says so) */
  }
  location.assign(`/eat/auth/google?for=site&n=${n}`);
}

export type Back = { code: string; nonce: string; next: string } | { trouble: "failed" | "cancelled" };
let came: Back | null | undefined;
/** Back from Google: what the address brought, taken out of it. Null: nobody is back from there. (Read once a page load: React may start a page over before it shows.) */
export const backFromGoogle = (): Back | null => (came === undefined ? (came = read()) : came);
function read(): Back | null {
  const said = /^#g=([A-Za-z0-9_-]+)$/.exec(location.hash)?.[1];
  if (!said) return null;
  history.replaceState(history.state, "", location.pathname + location.search);
  let set: { n?: string; next?: string; at?: number } = {};
  try {
    set = JSON.parse(localStorage.getItem(KEY) ?? "{}") as typeof set;
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
  if (said === "cancelled") return { trouble: "cancelled" };
  if (said === "failed" || !set.n || Date.now() - Number(set.at) > WAIT) return { trouble: "failed" };
  return { code: said, nonce: set.n, next: typeof set.next === "string" ? set.next : "" };
}
