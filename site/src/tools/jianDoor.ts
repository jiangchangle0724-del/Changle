/**
 * 见山 · Worth the Climb lives on an address of its own, jian.changle.ca (its code isn't in this
 * repository). Everything in it works without signing in, but for one thing that is the members':
 * having Claude write. For that it sends the browser to changle.ca/tools/jian with a nonce, and this
 * page sends a member who is signed in here back with a code, as with MoneyLens (financeDoor.ts
 * tells the whole round, and why it is safe). 见山's server trades the code for a pass, which says
 * that a member may ask and not who that is (worker/handoffCodes.ts, "Passes").
 */

/** Where a code is taken. Written out here and never read from the address, so that a code can be taken nowhere else. */
export const JIAN = "https://jian.changle.ca";

/** What the accounts service makes codes for (worker/handoffCodes.ts, `AUDIENCES`). */
export const AUDIENCE = "jian";

/** The address the browser goes back to with its code, in the fragment (sent to no server), or null when what came is not a code. */
export function wayBack(code: unknown): string | null {
  return typeof code === "string" && /^[A-Za-z0-9_-]{20,128}$/.test(code) ? `${JIAN}/#h=${code}` : null;
}
