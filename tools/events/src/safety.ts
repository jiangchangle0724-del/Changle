// The headers every answer goes out with (10 December 2026: the pages had none of them).
//
// The pages are their own HTML, styles and scripts in one answer, pictures from the events' own
// sites, the map's tiles from OpenStreetMap, and nothing else from anywhere: the policy says so, so
// a script from elsewhere can't be made to run here, the page can't be framed by another site, and
// a form can't be pointed away. Scripts in the page itself stay allowed ('unsafe-inline'): ours are
// in the page, and Cloudflare adds its own to pages it serves (the visitor statistics' beacon from
// static.cloudflareinsights.com, which reports to cloudflareinsights.com; bot checks from
// /cdn-cgi/). Every piece of a source's text already goes through `esc` (src/labels.ts).

/** What a page may load and where it may send (Content-Security-Policy). */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  // the events' pictures (always asked for over https), a poster being sent in (data:), one let in (blob:)
  "img-src 'self' https: data: blob:",
  // (rooms.changle.ca: the site's own count of visits, src/client/track.ts)
  "connect-src 'self' https://rooms.changle.ca https://cloudflareinsights.com https://static.cloudflareinsights.com",
  "font-src 'self' data:",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

/** The same answer with the headers: for every answer no sniffing; for a page the policy, no framing elsewhere, a short referrer, and only the map's use of where the reader is. */
export function safe(res: Response): Response {
  // (an answer handed straight on from elsewhere has headers that can't be set: a copy has)
  let out = res;
  try {
    out.headers.set("x-content-type-options", "nosniff");
  } catch {
    out = new Response(res.body, res);
    out.headers.set("x-content-type-options", "nosniff");
  }
  if (/^text\/html/i.test(out.headers.get("content-type") ?? "")) {
    out.headers.set("content-security-policy", CSP);
    out.headers.set("x-frame-options", "SAMEORIGIN");
    out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    out.headers.set("permissions-policy", "geolocation=(self), camera=(), microphone=(), payment=(), usb=()");
  }
  return out;
}
