/**
 * What time it is where this device stands (Dec 22). Its own tables know, except that B.C., Alberta and
 * Manitoba stopped changing their clocks in 2026 (tools/permanent.ts): an older phone, or a TV nobody
 * updates, has them an hour behind all winter, and a countdown to midnight on it would end at one in the
 * morning. Not in the home page's download (router.ts): what's there can be an hour out.
 */
import { nyeNow } from "../router";
import { permanentOffset } from "../tools/permanent";

const AKA: Record<string, string> = { "Canada/Pacific": "America/Vancouver", "Canada/Mountain": "America/Edmonton", "Canada/Central": "America/Winnipeg" };
const zone = () => {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return AKA[z] ?? z ?? "";
  } catch {
    return "";
  }
};
const told = (ms: number) => -new Date(ms).getTimezoneOffset();

/** set by `askWhere`: a screen on Los Angeles's time that stands in Canada, so in B.C. */
let canada = false;

/** Minutes the place this device stands in is ahead of UTC at `ms`. */
export function hereOffset(ms = Date.now(), tz = zone(), raw = told(ms)): number {
  return permanentOffset(tz, ms, raw) ?? (canada ? permanentOffset("America/Vancouver", ms, raw) : null) ?? raw;
}

/**
 * Now (`nyeNow`: a local run's ?now= too), for this device's own date functions to read the right time of day there.
 * `drawnAt`: set only while the site is built, for the picture a countdown has before the app is there (scripts/draw/page.ts).
 */
export function hereNow(): Date {
  const ms = (globalThis as { drawnAt?: number }).drawnAt ?? nyeNow().getTime();
  return new Date(ms + (hereOffset(ms) - told(ms)) * 60_000);
}

/**
 * Many a TV has Los Angeles for all of the Pacific coast. One on its winter time asks Cloudflare, once,
 * which country it's in: nowhere in Canada is on that time any more.
 */
export async function askWhere(): Promise<void> {
  const ms = Date.now();
  if (canada || permanentOffset("America/Vancouver", ms, hereOffset(ms)) === null) return;
  const said = await fetch("/cdn-cgi/trace", { cache: "no-store" }).then(
    (r) => (r.ok ? r.text() : ""),
    () => "",
  );
  canada = /^loc=CA$/m.test(said);
}
