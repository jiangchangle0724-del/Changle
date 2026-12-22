/** The toy on this phone: made without signing in, kept until there's an account to take it. */
import { checkToy, type Toy } from "../../shared/toy";

const KEY = "changle.toy";

export function readToy(): Toy | null {
  try {
    const s = localStorage.getItem(KEY);
    return s ? checkToy(JSON.parse(s)) : null;
  } catch {
    return null;
  }
}
export function keepToy(t: Toy | null) {
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  } catch {
    /* it lasts as long as the page does */
  }
}
export const sameToy = (a: Toy, b: Toy) => (Object.keys(a) as (keyof Toy)[]).every((k) => a[k] === b[k]);
