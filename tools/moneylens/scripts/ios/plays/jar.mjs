/** (a try-out, not to be merged) From an app opened by its icon to another address of the same site, and back: are its cookies there, who does it say it comes from, and what does the phone show in between? */
import { createServer } from "node:http";

export default async (h) => {
  const BACK = "http://127.0.0.1:4173", AWAY = "http://127.0.0.1:8899";
  const kinds = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" };
  const there = createServer((q, a) => {
    const { cookie = "", referer = "-", origin = "-" } = q.headers, f = (n) => q.headers[`sec-fetch-${n}`] ?? "-";
    h.say("asked:", q.method, q.url, `| cookies [${cookie}] | site ${f("site")} mode ${f("mode")} user ${f("user")} | referer ${referer} | origin ${origin}`);
    const open = origin === "-" ? {} : { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" };
    const { pathname } = new URL(q.url, AWAY);
    if (pathname === "/knock") a.writeHead(200, { ...open, "content-type": "application/json", "set-cookie": "nonce=KNOCK; Path=/; HttpOnly; SameSite=Strict; Max-Age=600" }).end('{"nonce":"KNOCK"}');
    else if (pathname === "/enter") a.writeHead(302, { "set-cookie": "nonce=ENTER; Path=/; HttpOnly; SameSite=Strict; Max-Age=600", location: `${BACK}/touch-setup.html?handoff=ENTER` }).end();
    else if (pathname === "/") a.writeHead(200, { ...kinds, "set-cookie": "been=there; Path=/; SameSite=Lax; Max-Age=600" }).end(`<!doctype html><meta name="viewport" content="width=device-width"><title>there</title><body style="font:24px system-ui;background:#dfe;padding:40px"><h1>there</h1><p>${q.url}</p><script>
      try { localStorage.setItem("been", (localStorage.getItem("been") ?? "") + "x") } catch {}
      fetch("/told?ref=" + encodeURIComponent(document.referrer) + "&alone=" + navigator.standalone + "&kept=" + localStorage.getItem("been") + "&cookies=" + encodeURIComponent(document.cookie));
      if (location.search === "?enter") setTimeout(() => location.replace("/enter"), 2500);
    </script>`);
    else a.writeHead(204, open).end();
  }).listen(8899, "127.0.0.1");
  const where = () => h.js("location.href").catch((e) => "no answer: " + String(e).slice(0, 80));

  await h.open("/touch-setup.html");
  h.say("in Safari, by the address:");
  await h.js(`(location.assign("${AWAY}/?safari"), 1)`).catch(() => {});
  await h.wait(5000);

  await h.app("心里有数");
  await h.wait(8000);
  await h.js(`(location.assign("${BACK}/touch-setup.html"), 1)`).catch(() => {});
  await h.wait(3000);
  h.say("the app by its icon is at", await where());

  // (what the app's own page hears while another lies over it)
  const LISTEN = `(() => { for (const what of ["visibilitychange", "pagehide", "pageshow", "blur", "focus"]) addEventListener(what, () => navigator.sendBeacon("${AWAY}/note?" + what + "=" + document.visibilityState), true); return 1; })()`;
  await h.js(LISTEN);
  // 1. asked from the app's own page first, then gone to
  await h.js(`(fetch("${AWAY}/knock", { method: "POST", credentials: "include" }).then((r) => r.json()).then((j) => (document.title = j.nonce), (e) => (document.title = String(e))), 1)`);
  await h.wait(3000);
  h.say("knocked:", await h.js("document.title").catch(String));
  await h.js(`(location.assign("${AWAY}/?knocked"), 1)`).catch(() => {});
  await h.wait(6000);
  await h.shot("knocked");
  h.say("gone there:", await where());
  // (its X, on the left or on the right)
  for (const [side, x] of [["left", 32], ["right", 370]]) {
    h.say(`a finger at the top ${side}`);
    await h.glass({ do: "tap", x, y: 84 });
    await h.wait(3500);
    await h.shot(`closed-${side}`);
  }
  h.say("closed:", await where(), await h.js("document.visibilityState").catch(String));
  // (and gone to by a finger on a link)
  await h.js(`(document.body.insertAdjacentHTML("afterbegin", '<a id="over" href="${AWAY}/?tapped" style="display:block;font:30px system-ui;padding:30px;background:#fd8">over</a>'), scrollTo(0, 0), 1)`).catch((e) => h.say(String(e).slice(0, 100)));
  await h.tap("#over").catch((e) => h.say("no tap:", String(e).slice(0, 120)));
  await h.wait(5000);
  await h.shot("tapped");

  // 2. back in the app, and there again by itself over its own way in
  await h.app("心里有数").catch((e) => h.say("the icon again:", String(e).slice(0, 120)));
  await h.wait(6000);
  await h.shot("app-again");
  h.say("opened again by its icon:", await where());
  await h.js(`(location.assign("${BACK}/touch-setup.html"), 1)`).catch(() => {});
  await h.wait(2500);
  await h.js(`(location.assign("${AWAY}/?enter"), 1)`).catch(() => {});
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) { await h.wait(1000); await h.shot(`enter-${n}`); }
  h.say("after its way in:", await where());
  await h.js(`(location.replace("${AWAY}/?code"), 1)`).catch(() => {});
  await h.wait(5000);
  await h.shot("code");
  h.say("with a code:", await where());
  there.close();
};
