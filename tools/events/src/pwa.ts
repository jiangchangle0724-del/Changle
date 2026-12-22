// 玩什么 as an app on the phone (3 December 2026): its manifest, its icons (the site's chess piece, 玩
// on a tool's amber: assets/app, scripts/icons.mts), and a service worker for /go/ that keeps the
// pages people opened, to read again with no network (on the SkyTrain, in a basement venue): the list,
// an event's page, a saved list's, the weekend's pictures. With none kept, a page that says so, with
// the saved list (想去) still there from the phone. The site's own service worker
// (site/scripts/sw.template.js) leaves /go alone, and this one is scoped to /go/: they never meet.
import type { Lang } from "./labels";
import { ourScript } from "./scripts";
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
  return `<link rel="manifest" href="/go/manifest.webmanifest?lang=${lang}"><link rel="apple-touch-icon" href="/go/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="apple-mobile-web-app-title" content="${lang === "zh" ? "玩什么" : "What's On"}">`;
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
 * opened, else the offline page (fetched when it installs). The map's library and the icons: kept
 * once (their addresses change with them). A new version (`go-…-v2`) clears the old caches.
 */
export const SERVICE_WORKER = `// 玩什么's service worker (tools/events/src/pwa.ts), scoped to /go/.
const PAGES = "go-pages-v1", FILES = "go-files-v1", LAST = "/go/?last", KEEP = ${KEEP_PAGES};
const PAGE = ${KEPT_PAGE.toString()};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(FILES).then((c) => c.addAll(["/go/offline?lang=zh", "/go/offline?lang=en"])).then(() => self.skipWaiting()));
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
  else if (/^\\/go\\/(assets\\/|icon-|apple-touch-icon)/.test(u.pathname)) e.respondWith(file(e, r));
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
        const keys = (await c.keys()).filter((k) => !k.url.endsWith(LAST));
        for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) await c.delete(k);
      })());
    }
    return res;
  } catch (err) {
    const lang = u.searchParams.get("lang") || (/^zh/i.test(navigator.language || "") ? "zh" : "en");
    return (await c.match(r)) || (await c.match(LAST)) || (await caches.match("/go/offline?lang=" + (lang === "en" ? "en" : "zh"))) || Response.error();
  }
}
async function file(e, r) {
  const c = await caches.open(FILES);
  const hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok) e.waitUntil(c.put(r, res.clone()));
  return res;
}
`;

/**
 * Each page's: the service worker registered once it has loaded; with no network, a word that this
 * is the copy kept; and the way to put 玩什么 on the phone's home screen (the footer's button): the
 * browser's own prompt where there is one (Android, desktop Chrome), what to tap where there isn't
 * (Safari on iPhone and iPad), nothing where it can't be done (WeChat's browser) or it's done already.
 */
export const APP_SCRIPT = ourScript(
  '(function(){try{var zh=document.documentElement.getAttribute("data-lang")!=="en",note=document.querySelector(".toast"),tm=0;' +
  'function say(m){if(!note)return;note.textContent=m;note.classList.add("on");clearTimeout(tm);tm=setTimeout(function(){note.classList.remove("on")},4200)}' +
  'if("serviceWorker"in navigator)addEventListener("load",function(){navigator.serviceWorker.register("/go/sw.js",{scope:"/go/",updateViaCache:"none"}).catch(function(){})});' +
  'if(navigator.onLine===false&&!/\\/go\\/offline/.test(location.pathname))say(zh?"没有网络：这是上次打开时存下的":"Offline: this is the copy kept when you last opened it");' +
  'var p=document.querySelector(".install");if(!p)return;var b=p.querySelector("button"),ev=null,ua=navigator.userAgent||"";' +
  'if((window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone||/MicroMessenger/i.test(ua))return;' +
  'var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),safari=ios&&!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);' +
  'addEventListener("beforeinstallprompt",function(e){e.preventDefault();ev=e;p.hidden=false});if(safari)p.hidden=false;' +
  'addEventListener("appinstalled",function(){p.hidden=true});' +
  'b.addEventListener("click",function(){if(ev){ev.prompt();var c=ev.userChoice;ev=null;if(c&&c.then)c.then(function(r){if(r&&r.outcome==="accepted")p.hidden=true})}else if(safari)say(zh?"点 Safari 的分享按钮，再点「添加到主屏幕」":"Tap Safari\'s Share button, then Add to Home Screen")})' +
  "}catch(_){}})();");
