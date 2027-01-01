/**
 * In the demo's build, in place of what keeps a vault on the device and of what talks to the server (src/web/idbcache.ts
 * and remote.ts: scripts/build-app.mjs puts this there). The demo's book is made up, and is held in memory until the
 * page is closed: it has no code for either, rather than some that is never used.
 */
const none = (): never => { throw new Error("the demo keeps nothing and asks nobody"); };
export const holdCache = none;
export const forgetCache = none;
export class HttpRemote {
  constructor() { none(); }
}
