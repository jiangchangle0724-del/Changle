/**
 * What an app beside the main site (games/*, tools/*) says of its pages to a browser: which scripts,
 * pictures and addresses they may use, and that no other site may show them in a frame. Every app
 * on changle.ca shares one storage, the sign-in included, so a script from anywhere else must never
 * run on any of them. (The main site's own policy is scripts/csp.ts.)
 *
 * An app's build writes them into the `_headers` file beside its pages:
 *
 *   await writeFile("dist/client/_headers", caching + pageHeaders("/hide/*", { pages: [html] }));
 *
 * Something new from outside (a picture, a sound, an API) has to be let in there, under its kind.
 */

import { createHash } from "node:crypto";

/** The scripts written inside pages, by their fingerprints: the way a policy lets them in and no others. */
export const inside = (...pages) => [
  ...new Set(pages.flatMap((html) => [...html.matchAll(/<script(?![^>]*\ssrc=)(?![^>]*\stype="(?:text\/plain|application\/(?:ld\+)?json)")[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`))),
];

/** The policy's words. `more` adds to a kind: { "media-src": ["https://…"] }. */
export function policy(more = {}) {
  const only = {
    "default-src": ["'self'"],
    // our own files, and Cloudflare's visitor statistics
    "script-src": ["'self'", "https://static.cloudflareinsights.com"],
    // (styles written on elements: what moves, a person's colour)
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "media-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    // our own servers; the live line is named too, because older iPhones don't count it as our own;
    // the site's daily totals and sign-in; the statistics
    "connect-src": ["'self'", "data:", "blob:", "wss://changle.ca", "https://rooms.changle.ca", "https://cloudflareinsights.com"],
    "frame-src": ["'none'"],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
  };
  for (const [kind, those] of Object.entries(more)) {
    if (!only[kind]) throw new Error(`no such kind in the policy: ${kind}`);
    only[kind] = [...only[kind].filter((s) => s !== "'none'"), ...those];
  }
  return Object.entries(only).map(([kind, those]) => `${kind} ${those.join(" ")}`).join("; ");
}

/**
 * The lines of a `_headers` file for what's at `path`. `pages`: the pages' HTML as it's served, so a
 * script written inside one runs (hand them over once they're final: one letter more and it doesn't).
 * `may`: what the app asks the phone for (camera, microphone, …).
 */
export function pageHeaders(path, { pages = [], more = {}, may = [] } = {}) {
  const asked = ["camera", "microphone", "geolocation", "gyroscope", "accelerometer"].map((what) => `${what}=(${may.includes(what) ? "self" : ""})`);
  const never = ["payment", "usb", "serial", "hid", "midi", "browsing-topics"].map((what) => `${what}=()`);
  const csp = `Content-Security-Policy: ${policy({ ...more, "script-src": [...inside(...pages), ...(more["script-src"] ?? [])] })}`;
  // (Cloudflare reads at most 2,000 characters of a line)
  if (csp.length > 1900) throw new Error(`the policy is ${csp.length} characters long: Cloudflare would leave it out`);
  return [
    path,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  X-Frame-Options: SAMEORIGIN",
    `  ${csp}`,
    "  Strict-Transport-Security: max-age=63072000; includeSubDomains",
    "  Cross-Origin-Resource-Policy: same-site",
    "  Cross-Origin-Opener-Policy: same-origin-allow-popups",
    `  Permissions-Policy: ${[...asked, ...never].join(", ")}`,
    "",
  ].join("\n");
}
