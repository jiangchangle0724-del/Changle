/**
 * What the site's pages may load and run (their Content-Security-Policy). Every app on changle.ca
 * shares one storage, sign-in included, so a script from anywhere else must never run on any of them:
 * even text that slipped through as markup can't. Written into dist/_headers by postbuild.ts, with
 * the fingerprint of the one script written in index.html itself.
 *
 * Something new from outside (a picture, a sound, an API) has to be let in here, under its kind.
 * scripts/csp_check.mjs opens every page and says what was turned away. (On the live site that also
 * turns away the small script Cloudflare writes into every page to tell robots apart: its other
 * checks don't need it.)
 */
const ROOMS = "https://rooms.changle.ca wss://rooms.changle.ca";

export function csp(inline: string[], rooms = ROOMS): string {
  const only: Record<string, string[]> = {
    "default-src": ["'self'"],
    // our own files; the big screen's YouTube player; Cloudflare's visitor statistics; WebAssembly
    // (the camera's motion model, served from /party/camera)
    "script-src": ["'self'", ...inline, "'wasm-unsafe-eval'", "https://www.youtube.com", "https://static.cloudflareinsights.com"],
    // (styles written on elements: what moves, a person's colour)
    "style-src": ["'self'", "'unsafe-inline'"],
    // pictures drawn or chosen on the phone; faces; YouTube's and Apple's covers
    "img-src": ["'self'", "data:", "blob:", rooms.split(" ")[0], "https://i.ytimg.com", "https://*.mzstatic.com"],
    // Apple's half-minute previews
    "media-src": ["'self'", "data:", "blob:", "https://audio-ssl.itunes.apple.com"],
    "font-src": ["'self'", "data:"],
    // (两清's live line is on changle.ca itself, named because older iPhones don't count wss: as "self";
    // the Bank of Canada's daily rates draw 汇率's 走势, tools/notes/trend.ts)
    "connect-src": ["'self'", "data:", "blob:", "wss://changle.ca", rooms, "https://itunes.apple.com", "https://audio-ssl.itunes.apple.com", "https://open.er-api.com", "https://www.bankofcanada.ca", "https://cloudflareinsights.com"],
    // (戏精大赏's 看原片: five of the clips are only on Bilibili; ours: 一起跳's stage, /party/act, in the middle of 真心话大冒险 and 国王游戏)
    "frame-src": ["'self'", "https://www.youtube-nocookie.com", "https://www.youtube.com", "https://player.bilibili.com"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
  };
  return [...Object.entries(only).map(([k, v]) => `${k} ${v.join(" ")}`), "upgrade-insecure-requests"].join("; ");
}
