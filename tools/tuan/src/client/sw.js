// The tool's service worker (/tuan/sw.js, for everything under /tuan/), so it opens like an app
// put on a phone's home screen, and an order opened on this phone opens again with no network (its
// pickup code with it, at a pickup point with no signal). scripts/build.mjs fills in VERSION and
// SHELL; main.tsx registers it. What it does:
//   - the page and what it loads first (SHELL) are kept when it's put in place, a set for each
//     version: a new version keeps its own and drops the old (pages kept go with them)
//   - scripts, styles and fonts (/tuan/assets/, a hash in every name): from what's kept, else fetched and kept;
//     not the 开店 page's films (/tuan/assets/media/), which play from the network a piece at a time
//   - a page: from the network, a copy kept; with no network, the copy, else the page kept first
//     (it opens, and says what it can't reach)
//   - an order (GET /tuan/api/orders/<code>): from the network, a copy kept with the last four
//     digits it was opened with; with no network, the copy, only for those same digits, marked as
//     kept (x-tuan-kept) so the page says it's as it was. The last ORDERS_MAX opened.
//   - anything else (the rest of the API, pictures, other sites): as if there were no worker.
//   - a push (src/server/push.ts; ui/push.tsx asks for them): shown as a notification, each order's
//     newest replacing its last; a tap opens its page, in a window of the app already open if
//     there is one. A merchant's new order has a button, 确认订单, where the phone shows buttons:
//     pressed, its pass confirms the order (POST /tuan/api/push/act) and the notification says
//     what came of it; if that can't be done from here, the order's page opens. One that waits for
//     the merchant's word is one more on the app's icon, on what its pages counted last (waiting.ts).
const VERSION = "__VERSION__";
const SHELL = __SHELL__;
const KEEP = `tuan-${VERSION}`;
const ORDERS = "tuan-orders";
const ORDERS_MAX = 20;
const WAITING = "tuan-waiting";
const PAGES_MAX = 30;
const TAIL = "x-tail";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(KEEP)
      .then((cache) => Promise.all(SHELL.map(async (path) => {
        const res = await fetch(path);
        if (!res.ok) throw new TypeError(path);
        await cache.put(path, bare(res));
      })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("tuan-") && name !== KEEP && name !== ORDERS && name !== WAITING).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/tuan")) return;
  // (a film is asked for a piece at a time, as it plays: from the network, never kept)
  if (url.pathname.startsWith("/tuan/assets/media/")) return;
  if (url.pathname.startsWith("/tuan/assets/")) return event.respondWith(kept(request));
  // Never substitute an old shell (or the buyer fallback) for a merchant navigation.
  if (url.pathname === "/tuan/my" || url.pathname.startsWith("/tuan/my/")) return;
  if (request.mode === "navigate") return event.respondWith(page(request));
  if (/^\/tuan\/api\/orders\/[A-Za-z0-9]+$/.test(url.pathname)) return event.respondWith(order(request));
});

self.addEventListener("push", (event) => {
  let said = {};
  try {
    said = event.data ? event.data.json() : {};
  } catch {
    said = {};
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(said.t || "温村好物", {
        body: said.b || "",
        tag: said.g || undefined,
        renotify: Boolean(said.g),
        icon: "/tuan/icons/icon-192.png",
        badge: "/tuan/icons/badge.png",
        actions: Array.isArray(said.a) && said.k ? said.a.slice(0, 2) : [],
        data: { url: said.u || "/tuan/", pass: said.k || "", tag: said.g || "" },
      }),
      said.w ? oneMore().catch(() => undefined) : undefined,
    ]),
  );
});

/** One more waits for the merchant: the number on the app's icon, where the phone has one there. */
async function oneMore() {
  if (!self.navigator.setAppBadge) return;
  const cache = await caches.open(WAITING);
  const counted = await cache.match("/tuan/waiting");
  const n = (counted ? Number(await counted.text()) || 0 : 0) + 1;
  // (taken out first, as in waiting.ts)
  await cache.delete("/tuan/waiting");
  await cache.put("/tuan/waiting", new Response(String(n)));
  await self.navigator.setAppBadge(n);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  if (event.action === "confirm" && data.pass) {
    event.waitUntil(
      (async () => {
        try {
          const res = await fetch("/tuan/api/push/act", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "confirm", pass: data.pass }) });
          if (res.ok) {
            const said = await res.json();
            return self.registration.showNotification(said.t, { body: said.b, tag: data.tag || undefined, icon: "/tuan/icons/icon-192.png", badge: "/tuan/icons/badge.png", data: { url: data.url } });
          }
        } catch {
          // (no network: the page, below)
        }
        return self.clients.openWindow(new URL(data.url || "/tuan/", self.location.origin).href);
      })(),
    );
    return;
  }
  const url = new URL(data.url || "/tuan/", self.location.origin);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/tuan")) return;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const exact = open.find((client) => client.url === url.href);
      if (exact) return exact.focus();
      // a window of the app already open goes to it (one this worker doesn't answer for can't be sent: a new one then)
      const ours = open.find((client) => new URL(client.url).pathname.startsWith("/tuan"));
      if (ours) {
        try {
          const went = await ours.navigate(url.href);
          if (went) return went.focus();
        } catch {
          // (a new window, below)
        }
      }
      return self.clients.openWindow(url.href);
    })(),
  );
});

// (asked by a page whether it can put away one that's never to be read from the disk again: src/client/has.ts saysItKeeps)
self.addEventListener("message", (event) => {
  if (event.data === "k" && event.ports[0]) event.ports[0].postMessage(true);
});
/** A page as it can be put away: one that says it's never the same twice (`Vary: *`, so the browser doesn't answer with it by itself) couldn't be. */
function bare(res) {
  if (!res.headers.get("vary")) return res;
  const headers = new Headers(res.headers);
  // (the body goes in as it came, unpacked: what said how it was sent doesn't hold for the copy)
  for (const name of ["vary", "content-encoding", "content-length"]) headers.delete(name);
  return new Response(res.body, { status: res.status, headers });
}

/** A file whose name changes with it: kept for good once fetched. */
async function kept(request) {
  const cache = await caches.open(KEEP);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

/** A page: the network's, its copy kept; with no network, the copy, or the page kept first. */
async function page(request) {
  const cache = await caches.open(KEEP);
  try {
    const res = await fetch(request);
    if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) {
      await cache.put(request, bare(res.clone()));
      await trim(cache, PAGES_MAX, (key) => {
        const path = new URL(key.url).pathname;
        return !path.startsWith("/tuan/assets/") && !SHELL.includes(path);
      });
    }
    return res;
  } catch (failed) {
    const hit = (await cache.match(request, { ignoreSearch: true })) || (await cache.match("/tuan/"));
    if (!hit) throw failed;
    // (said to be a copy: what came inside it is as it was, and so is the time it says; src/client/api.ts booted)
    const headers = new Headers(hit.headers);
    headers.delete("content-length");
    return new Response((await hit.text()).replace('<script id="boot"', '<script id="boot" data-kept'), { status: hit.status, headers });
  }
}

/** An order: the network's, a copy kept with the digits that opened it; with no network, the copy, for the same digits only. */
async function order(request) {
  const cache = await caches.open(ORDERS);
  const tail = request.headers.get(TAIL) || "";
  try {
    const res = await fetch(request);
    if (res.ok && tail) {
      const headers = new Headers(res.headers);
      // (the body is kept as it came, unpacked: what said how it was sent doesn't hold for the copy)
      for (const name of ["content-encoding", "content-length", "vary"]) headers.delete(name);
      headers.set("x-tuan-tail", tail);
      await cache.put(request.url, new Response(await res.clone().blob(), { status: res.status, headers }));
      await trim(cache, ORDERS_MAX);
    }
    return res;
  } catch (failed) {
    const hit = await cache.match(request.url);
    if (!hit || !tail || hit.headers.get("x-tuan-tail") !== tail) throw failed;
    const headers = new Headers(hit.headers);
    headers.delete("x-tuan-tail");
    headers.set("x-tuan-kept", "1");
    return new Response(await hit.blob(), { status: hit.status, headers });
  }
}

/** The oldest kept first: past `most` of those `which` picks, the oldest go. */
async function trim(cache, most, which = () => true) {
  const keys = (await cache.keys()).filter(which);
  await Promise.all(keys.slice(0, Math.max(0, keys.length - most)).map((key) => cache.delete(key)));
}
