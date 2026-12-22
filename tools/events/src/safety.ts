// The headers every answer goes out with (10 December 2026: the pages had none of them).
//
// The pages are their own HTML, styles and scripts in one answer, pictures from the events' own
// sites, the map's tiles from OpenStreetMap, and nothing else from anywhere: the policy says so, so
// a script from elsewhere can't be made to run here, the page can't be framed by another site, and
// a form can't be pointed away. Of scripts written in a page, only ours run, each let in by its
// fingerprint (src/scripts.ts; 22 December 2026: until then any script in a page would have).
// Cloudflare adds two of its own to pages it serves: the visitor statistics' beacon, from
// static.cloudflareinsights.com, is let in and reports to cloudflareinsights.com; its small check for
// robots is turned away, as on the rest of changle.ca. Every piece of a source's text already goes
// through `esc` (src/labels.ts).
import { fingerprints } from "./scripts";

/** What a page may load and where it may send (Content-Security-Policy). */
export const policy = async (): Promise<string> =>
  [
    "default-src 'self'",
    `script-src 'self' ${await fingerprints()} https://static.cloudflareinsights.com`,
    "style-src 'self' 'unsafe-inline'",
    // the events' pictures (always asked for over https), a poster being sent in (data:), one let in (blob:)
    "img-src 'self' https: data: blob:",
    // (rooms.changle.ca: the site's own count of visits, src/client/track.ts)
    "connect-src 'self' https://rooms.changle.ca https://cloudflareinsights.com https://static.cloudflareinsights.com",
    "font-src 'self' data:",
    "frame-src 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");

/**
 * What the list, a picture or a calendar file says: it's data, nothing in it runs. (Not the pages' own
 * scripts: a service worker lives by the policy its file came with, and has pages to fetch.)
 */
const DATA = "default-src 'none'; frame-ancestors 'none'";
const IS_DATA = /^(application\/json|image\/|text\/calendar)/i;

/**
 * The same answer with the headers: for every answer no sniffing, and https only; for a page the
 * policy, no framing elsewhere, a short referrer, and only the map's use of where the reader is. A page
 * kept at the edge (src/edge.ts) keeps the policy it was made with: its scripts are that policy's.
 */
export async function safe(res: Response): Promise<Response> {
  // (an answer handed straight on from elsewhere has headers that can't be set: a copy has)
  let out = res;
  try {
    out.headers.set("x-content-type-options", "nosniff");
  } catch {
    out = new Response(res.body, res);
    out.headers.set("x-content-type-options", "nosniff");
  }
  out.headers.set("strict-transport-security", "max-age=63072000; includeSubDomains");
  const type = out.headers.get("content-type") ?? "";
  const page = /^text\/html/i.test(type);
  if ((page || IS_DATA.test(type)) && !out.headers.has("content-security-policy")) out.headers.set("content-security-policy", page ? await policy() : DATA);
  if (page) {
    out.headers.set("x-frame-options", "SAMEORIGIN");
    out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    out.headers.set("cross-origin-opener-policy", "same-origin-allow-popups");
    out.headers.set("permissions-policy", "geolocation=(self), camera=(), microphone=(), payment=(), usb=()");
  }
  return out;
}
