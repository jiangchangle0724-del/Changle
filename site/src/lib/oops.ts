/**
 * What goes wrong on somebody's page is told to the site, so that it can be put right without anyone having to
 * describe it. Here it is only caught, from the first moment on; what tells of it comes after the first paint
 * (oopsSend.ts), and the back office lists it (account/AdminOops.tsx).
 */
export type Wrong = [kind: "error" | "promise" | "screen" | "file", error: unknown, at?: string];
let early: Wrong[] = [];
let tell = (w: Wrong): unknown => early.push(w);
/** Something broke, and what broke. (`file`: one of the site's own didn't come.) */
export const oops = (...w: Wrong) => void tell(w);
export function listen() {
  addEventListener("error", (e) => e.message && oops("error", e.error ?? e.message, `${e.filename}:${e.lineno}:${e.colno}`));
  addEventListener("unhandledrejection", (e) => oops("promise", e.reason));
}
export function hear(teller: (w: Wrong) => void) {
  tell = teller;
  early.forEach(teller);
  early = [];
}
