// 玩什么 as an app on the phone (3 December 2026): its manifest, its icons (the site's chess piece, 玩
// on a tool's amber: assets/app, scripts/icons.mts), and a service worker for /go/ that keeps the
// pages people opened, to read again with no network (on the SkyTrain, in a basement venue): the list,
// an event's page, a saved list's, the weekend's pictures. With none kept, a page that says so, with
// the saved list (想去) still there from the phone. The site's own service worker
// (site/scripts/sw.template.js) leaves /go alone, and this one is scoped to /go/: they never meet.
import type { Lang } from "./labels";
import { ICONS } from "./vendor/icons";

/** The icons' addresses. */
export const ICON_PATH = /^\/go\/(apple-touch-icon|icon-192|icon-512|icon-maskable-512)\.png$/;

/** One of the icons, as a PNG; null for a name there's none of. */
export function iconOf(name: string): Response | null {
  const b64 = ICONS[`${name}.png`];
  if (!b64) return null;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
}

/** The manifest, in the language of the page it's linked from: the app opens in it. */
export function manifestOf(lang: Lang, night: string): string {
  const zh = lang === "zh";
  return JSON.stringify({
    id: "/go/",
    name: zh ? "玩什么 · 大温这两周去哪玩" : "What's On · Greater Vancouver",
    short_name: zh ? "玩什么" : "What's On",
    description: zh ? "大温哥华未来两周的活动，每天早上更新。" : "What's on around Greater Vancouver in the next two weeks, updated every morning.",
    lang: zh ? "zh-CN" : "en",
    dir: "ltr",
    start_url: `/go/?lang=${lang}`,
    scope: "/go/",
    display: "standalone",
    background_color: night,
    theme_color: night,
    categories: ["lifestyle", "entertainment", "travel"],
    icons: [
      { src: "/go/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/go/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/go/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  });
}

/** In each page's head: the manifest, and the iPhone's icon, name and status bar. */
export function appHead(lang: Lang): string {
  return `<link rel="manifest" href="/go/manifest.webmanifest?lang=${lang}"><link rel="apple-touch-icon" href="/go/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="${lang === "zh" ? "玩什么" : "What's On"}">`;
}

/**
 * The pages it keeps: the list (/go/, any day, filter or search), an event's page, a saved list's,
 * the weekend's pictures. Not the forms, the owner's pages, the API or a calendar file.
 */
export const KEPT_PAGE = /^\/go(\/|\/(e|s)\/[0-9a-z,]+|\/weekly)?$/;

/** Pages kept, at most: the oldest go first. */
export const KEEP_PAGES = 40;

/**
 * The service worker, at /go/sw.js (scope /go/). A page is asked for from the network first, always,
 * and kept when it comes; with no network, the copy kept of that very address, else the last list
 * opened, else the offline page (fetched when it installs). The two weeks' data goes the same way.
 * What's under /go/a (the script, the city, the toys), the map's library and the icons are kept once:
 * their addresses change with them, and those of earlier deploys go when a new page comes. A new
 * version (`go-…-v3`) clears the old caches.
 */
export const SERVICE_WORKER = `// 玩什么's service worker (tools/events/src/pwa.ts), scoped to /go/.
const PAGES = "go-pages-v2", FILES = "go-files-v2", LAST = "/go/?last", KEEP = ${KEEP_PAGES};
const PAGE = ${KEPT_PAGE.toString()};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(FILES).then((c) => c.addAll(["/go/offline?lang=zh", "/go/offline?lang=en", "/go/a/v1/mascot/look.webp"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("go-") && k !== PAGES && k !== FILES) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode === "navigate" && PAGE.test(u.pathname)) e.respondWith(page(e, r, u));
  else if (u.pathname === "/go/api/deck") e.respondWith(data(e, r));
  else if (/^\\/go\\/(a\\/|assets\\/|icon-|apple-touch-icon)/.test(u.pathname)) e.respondWith(file(e, r, u));
});
async function page(e, r, u) {
  const c = await caches.open(PAGES);
  try {
    const res = await fetch(r);
    if (res.ok && res.type === "basic") {
      const copy = res.clone(), last = u.pathname === "/go" || u.pathname === "/go/" ? res.clone() : null;
      e.waitUntil((async () => {
        await c.put(r, copy);
        if (last) await c.put(LAST, last);
        const keys = (await c.keys()).filter((k) => !k.url.endsWith(LAST) && !k.url.includes("/go/api/"));
        for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) await c.delete(k);
      })());
    }
    return res;
  } catch (err) {
    const lang = u.searchParams.get("lang") || (/^zh/i.test(navigator.language || "") ? "zh" : "en");
    return (await c.match(r)) || (await c.match(LAST)) || (await caches.match("/go/offline?lang=" + (lang === "en" ? "en" : "zh"))) || Response.error();
  }
}
async function data(e, r) {
  const c = await caches.open(PAGES);
  try {
    const res = await fetch(r);
    if (res.ok) e.waitUntil(c.put(r, res.clone()));
    return res;
  } catch (err) {
    return (await c.match(r)) || Response.error();
  }
}
async function file(e, r, u) {
  const c = await caches.open(FILES);
  const hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok) e.waitUntil((async () => {
    // a new deploy's script: the last one's goes
    if (/\\/app-[^/]+$/.test(u.pathname)) for (const k of await c.keys()) if (/^\\/go\\/a\\/[^/]+\\.js$/.test(new URL(k.url).pathname)) await c.delete(k);
    await c.put(r, res.clone());
  })());
  return res;
}
`;
