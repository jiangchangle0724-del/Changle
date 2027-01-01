// What time it is, by the server (T225). A phone's own clock may be wrong: set by hand to the hour here with the time zone
// left at home's, it's sixteen hours out, and 今天 was yesterday: the first day to pick on home, the day an order closes.
// Every answer says the time (`now`), and the phone's own hand carries it on.
const NEAR = 5 * 60_000;
/** The server's clock less the phone's, as last heard. */
let ahead: number | null = null;
/** An answer is in. (One that was kept a minute on its way is that much behind, so of two near each other the later counts; further off, the phone's clock has been put right, or wrong: the newest does.) */
export function heardNow(now: unknown): void {
  if (typeof now !== "number" || !Number.isFinite(now)) return;
  const by = now - Date.now();
  if (ahead === null || by > ahead || ahead - by > NEAR) ahead = by;
}
/** Now, as the server has it; the phone's own till an answer has said. */
export const nowish = (): number => Date.now() + (ahead ?? 0);
