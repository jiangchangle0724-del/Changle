/**
 * 进门先登录, at a tool's own page (shared/doors.ts): with nobody signed in on this phone and the door
 * shut, off to sign in on changle.ca, and back to `next` once that's done. For the pages of 随便, 玩什么
 * and 温村好物, which share this phone's storage with the site, the sign-in included.
 *
 * Only a tool's front page asks. A friend's table, a shared event, a shop's link: straight in.
 */
import { doorsFrom, type Door } from "../shared/doors";

const SESSION = "changle.session";
/** how the doors stood when last asked: a phone that comes back is sent on before anything shows */
const KEPT = "changle.doors";
const ASK = "https://rooms.changle.ca/api/doors";

const read = (key: string): string => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** Whether someone is signed in on this phone (or was: the tool's own server says if that's still good). */
export const signedIn = (): boolean => read(SESSION) !== "";

/** Shut when this phone last asked. (null: it never has.) */
export function shutLast(door: Door): boolean | null {
  const kept = read(KEPT);
  return kept ? doorsFrom(parsed(kept))[door] : null;
}

/** Off to sign in, and back to `next`. */
export const toSignIn = (next: string) => location.replace(`/signin?next=${encodeURIComponent(next)}`);

/**
 * Asked as a tool's front page opens. True: this page is on its way to signing in, so nothing more
 * needs drawing. The rooms server not answering (or slow: `patience`, ms) leaves the door open.
 */
export async function atTheDoor(door: Door, next: string, patience = 2500): Promise<boolean> {
  if (signedIn()) return false;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), patience);
  try {
    const res = await fetch(ASK, { signal: stop.signal });
    if (!res.ok) return false;
    const doors = doorsFrom(await res.json());
    try {
      localStorage.setItem(KEPT, JSON.stringify(doors));
    } catch {
      /* (asked again next time) */
    }
    // (someone may have signed in in another tab meanwhile)
    if (!doors[door] || signedIn()) return false;
    toSignIn(next);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
