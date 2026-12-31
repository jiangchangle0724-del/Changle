import { COLLECTIONS } from "../src/games/collections";
import { firstWorlds } from "../src/split/season";
import { cny } from "../src/season/cnyText";
import { nye } from "../src/season/nyeText";
import { LIGHTS } from "../src/lib/motion";
import type { Lang } from "../src/i18n";
import { CNY } from "../src/shared/dj/midnight";
import { SEAT_COLORS } from "../src/shared/looks";
import { firstCities } from "../src/tools/clock/list";
import { NOTES } from "../src/tools/notes/note";
import { PERMANENT_TIME } from "../src/tools/permanent";
import { CITY_BY_ID } from "../src/tools/tz";
import { drawn, type Phone } from "./draw/page";
import { type Built, filesOf, type Opening } from "./openings";

/**
 * The first pictures of the pages people come to by a post, a chat, a notification or a search (New Year's Eve, 两清 and the links to its
 * ledgers, the tools, the games for an occasion, a friend's profile and chat), in the page itself as an online table's is (openings.ts): on a phone's
 * data there was nothing to see on them for two and a half to four seconds, and now the page stands there as soon as its
 * styles have come.
 *
 * Nobody draws them by hand: each is what the app itself shows at that address, drawn by its own components while the
 * site is built (draw/page.ts), in both languages. So nothing moves when the app takes over (tests/visual/drawn.spec.ts measures
 * it), and a page that changes brings its first picture along. What goes by the hour or by the phone is written in before
 * anybody sees it (OWN, below). A tap isn't lost: it is done, at the same place, once the app is there.
 */
type Spot = {
  /** its addresses: a regular expression's source; the first group may name a language */
  at: string;
  /** the files the page is made of, as Vite calls them */
  parts: string[];
  /** the phones it is drawn on. More than one: OWN says which of them somebody has */
  faces: Record<string, Omit<Phone, "lang">>;
  /** what of the app's says that the page is its own now, and the picture that has to have come too, or the page would go dark for it */
  app: string;
  waits?: string;
  /** the light the page is in, or it would glide there in front of everyone */
  light: string;
};

const SOMEBODY = { "changle.session": "somebody" };
const AMBER = "#ffb82e";
const BRAIN = "#b072ff";
/** what the room is lit with until a page says otherwise (styles/tokens.css) */
const DUSK = "#8c86ff";
const SPLIT = "split(?:/([\\w-]{6,64})(?:/[a-z]{2,12})?)?";
/**
 * A countdown is drawn as it is well before its day, whenever the site is built. On December 31, 2026 it was drawn as that day has it, without the
 * number of days: what writes this phone's own time into the picture found nothing there and stopped, and the picture stood over the page for good.
 */
const BEFORE = { nye: "2026-12-18T12:00:00-07:00", cny: "2027-01-18T12:00:00-07:00" };
const A_LEDGER = { path: "/split/somebodys/table#k=0123456789abcdefghijkl" };
const SPOTS: Record<string, Spot> = {
  nye: { at: "nye", parts: ["screens", "Nye"], faces: { page: { path: "/nye", at: BEFORE.nye } }, app: ".nye-city", waits: ".nye-city", light: "#ffcf6b" },
  cny: { at: "cny", parts: ["screens", "Cny"], faces: { page: { path: "/cny", at: BEFORE.cny } }, app: ".cny-street", waits: ".cny-street", light: "#b52f24" },
  // (/split/<id> is this page as well, and with its world's name after it, as links that are sent have it, one of split-in/: public/_redirects)
  split: { at: SPLIT, parts: ["screens", "SplitApp"], faces: { page: { path: "/split" }, finding: { path: "/split", keeps: SOMEBODY }, ledger: A_LEDGER }, app: ".split-page", waits: ".split-show-one.is-on img", light: AMBER },
  ledger: { at: SPLIT, parts: ["screens", "SplitApp"], faces: { ledger: A_LEDGER }, app: ".split-page", light: AMBER },
  tools: { at: "tools", parts: ["ToolsTab"], faces: { page: { path: "/tools", dock: "tools" } }, app: ".tools", light: LIGHTS.tools },
  price: { at: "tools/price", parts: ["screens", "ToolsTab", "PricePage"], faces: { page: { path: "/tools/price" } }, app: ".shop", light: AMBER },
  currency: { at: "tools/currency", parts: ["screens", "ToolsTab", "Currency"], faces: { page: { path: "/tools/currency" } }, app: ".cash", light: AMBER },
  clock: { at: "tools/clock", parts: ["screens", "ToolsTab", "WorldClock"], faces: { page: { path: "/tools/clock" } }, app: ".clock", light: AMBER },
  // (what is on these only the server knows: they start as the app does while it asks, as a page that is on its way, and the page's own
  // files come beside the app's instead of after them. A profile and a chat are opened by a friend's link or a notification)
  me: { at: "me(?:/friends)?", parts: ["screens", "MePage"], faces: { page: { path: "/me", keeps: SOMEBODY, dock: "me" } }, app: ".screen > *", light: LIGHTS.me },
  u: { at: "u/u[a-z0-9]{6,20}", parts: ["screens", "UserPage"], faces: { page: { path: "/u/usomebody" } }, app: ".screen > *", light: DUSK },
  chat: { at: "chat/u[a-z0-9]{6,20}", parts: ["screens", "ChatPage"], faces: { page: { path: "/chat/usomebody", keeps: SOMEBODY } }, app: ".screen > *", light: LIGHTS.me },
  privacy: { at: "privacy", parts: ["screens", "LegalPage"], faces: { page: { path: "/privacy" } }, app: ".legal", light: LIGHTS.me },
  terms: { at: "terms", parts: ["screens", "LegalPage"], faces: { page: { path: "/terms" } }, app: ".legal", light: LIGHTS.me },
  ...Object.fromEntries(COLLECTIONS.map(({ id }) => [`games/${id}`, { at: `games/${id}`, parts: ["screens", "CollectionPage"], faces: { page: { path: `/games/${id}` } }, app: ".collection", light: BRAIN }])),
};

const both = (w: { zh: string; en: string }) => JSON.stringify([w.zh, w.en]);

/** Whose cities the clock is drawn with (draw/page.ts draws in Vancouver). */
const HOME = "America/Vancouver";

/**
 * What each page needs besides, run in the browser before its picture is seen. At hand: `one`, `all`, `hide`, `pick`, `zh`, `at`
 * (the address), `set` (this phone's settings), `kept` (whatever else it keeps), `here` (what time it is) and `plain` (no numbers of
 * somebody's came with the address). `own`: once, `every`: each second as well. `faces`: which of its pictures.
 */
const OWN = (file: (source: string) => string) => {
  // 两清's first page shows a world after the other, the season's own first: which one that is, day by day
  const worlds: [number, string, string, string][] = [];
  for (let day = Date.now() - 864e5, k = 0; k < 420; k++, day += 864e5) {
    const at = new Date(day);
    at.setHours(0, 0, 0, 0);
    const [world, name] = firstWorlds(at.toLocaleDateString("en-CA"))[0];
    const src = file(`src/split/worlds/${world}.webp`);
    if (src !== worlds.at(-1)?.[1]) worlds.push([at.getTime(), src, name.zh, name.en]);
  }
  const clock = (until: string, year: string) => `
              // (what a tap does is the app's to say, a moment after it comes)
              hide(".nye-tap");
              var clock = one(".nye-clock"), digits = all(".nye-digit"), days = one(".nye-days");
              every = function () {
                var now = here(), to = ${year};
                var left = to ? Math.ceil((to - now) / 1000) : 0, d = Math.floor(left / 86400);
                // (the last seconds, and the day itself, look otherwise: the app draws those)
                clock.style.visibility = left > 11 ? "" : "hidden";
                if (left <= 11) return;
                one(".nye-until").textContent = ${until};
                if (d) {
                  days.firstElementChild.textContent = d;
                  days.lastElementChild.textContent = pick(d === 1 ? ${both(nye.oneDay)} : ${both(nye.days)});
                } else if (days.isConnected) {
                  days.remove();
                  clock.setAttribute("data-near", "true");
                  one(".nye-hms").className = "nye-hms nye-gold";
                }
                [Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].forEach(function (n, i) {
                  digits[i * 2].textContent = Math.floor(n / 10);
                  digits[i * 2 + 1].textContent = n % 10;
                });
              };
              shore();`;
  return `
          // whoever plays on this phone stands on the shore, not just anyone
          var shore = function () {
            var mine = (set.players || []).slice(0, 8), row = one(".nye-shore"), colors = ${JSON.stringify(SEAT_COLORS)};
            if (!mine.length) return;
            var guest = row.firstElementChild;
            row.textContent = "";
            row.style.setProperty("--n", mine.length);
            mine.forEach(function (p, i) {
              var who = guest.cloneNode(true), c = colors[p.c] ? p.c : i, layers = who.querySelectorAll("img"), hat = layers[layers.length - 1];
              who.style.setProperty("--i", i);
              who.firstElementChild.style.setProperty("--c", colors[c]);
              layers[0].setAttribute("data-src", layers[0].getAttribute("data-src").replace(/body-\\d+/, "body-" + c));
              if (/^\\w+$/.test(p.h || "")) hat.setAttribute("data-src", hat.getAttribute("data-src").replace(/hat-\\w+/, "hat-" + p.h));
              else hat.remove();
              row.appendChild(who);
            });
          };
          var own = {
            // (what the two cards say of this moment, the app says; and the music's button is lit if it plays here)
            tools: function () {
              hide(".tools [href='/tools/clock'] .ui-tile-line"), hide(".tools [href='/tools/currency'] .ui-tile-line");
              if (set.music && set.sound) one(".home-music").setAttribute("aria-pressed", "true");
            },
            // (the bar at the bottom is the site's four places', not a page's under one of them)
            me: function () { if (/friends/.test(location.pathname)) all(".dock, .foot-edge").forEach(function (bar) { bar.remove(); }); },
            nye: function () {${clock(`pick(${both(nye.until)}).replace("{year}", to.getFullYear())`, `now.getMonth() || now.getDate() > 1 ? new Date(now.getFullYear() + 1, 0, 1) : null`)}
            },
            cny: function () {
              var years = ${JSON.stringify(CNY)};${clock(`pick(${both(cny.until)}).replace("{animal}", years[k][zh ? 3 : 4])`, `null, k = 0; while (years[k] && now >= new Date(years[k][0], years[k][1] - 1, years[k][2] + 15)) k++; if (years[k]) to = new Date(years[k][0], years[k][1] - 1, years[k][2])`)}
            },
            split: function () {
              var on = one(".split-show-one.is-on"), today = ${JSON.stringify(worlds)}.filter(function (w, i) { return !i || w[0] <= Date.now(); }).pop();
              if (!on) return;
              all(".split-show-one:not(.is-on)").forEach(function (other) { other.remove(); });
              on.firstElementChild.setAttribute("data-src", today[1]);
              on.firstElementChild.onload = function () { this.classList.add("is-here"); };
              on.lastElementChild.textContent = pick([today[2], today[3]]);
            },
            // the shelf stands where the app will measure it to (PackCompare.tsx), its keypad away; the jars come with the app
            price: function () {
              hide(".shop-pad"), hide(".jar-label");
              // (whoever has compared here before finds their own things, not the two shampoos)
              if (!plain || ["", ".compare", ".past", ".book"].some(function (what) { return kept("changle.price" + what); })) hide(".shop-say"), hide(".shop-tag"), hide(".shop-panel");
              if (/book|convert/.test(kept("changle.price.mode") || "")) hide(".shop-modes"), hide(".shop-stage");
              var counter = one(".shop-counter"), panel = one(".shop-panel"), place = function () {
                var h = one(".shop-stage").clientHeight, below = panel.offsetHeight + panel.offsetTop;
                counter.style.transform = "translate3d(0, " + (h - below) + "px, 0)";
                counter.style.minHeight = below + 60 + "px";
              };
              place();
              if (window.ResizeObserver) new ResizeObserver(place).observe(panel);
            },
            // its notes in their colours; whoever has their own currencies here sees those once the app has them
            currency: function () {
              var inks = ${JSON.stringify(Object.fromEntries(Object.entries(NOTES).map(([code, { ink }]) => [code, ink.slice(0, 2)])))};
              var mine = !plain || kept("changle.fx.codes") || kept("changle.fx.base");
              if (mine) hide(".note > span");
              else all(".note").forEach(function (note) { note.style.background = "linear-gradient(100deg, " + inks[note.getAttribute("data-code")].join(", ") + ")"; });
            },
            // what time it is there now; whose day it is and whether they sleep, the app says
            clock: function () {
              var zones = ${JSON.stringify(firstCities(HOME).map((id) => CITY_BY_ID[id].tz))}, times = all(".window-time");
              hide(".clock-now");
              // (their lines, and nothing on them: what they said where this was built would push at the names)
              all(".window-day, .window-note").forEach(function (line) { line.textContent = "\\u00a0"; });
              if (!plain || kept("changle.clock.cities") || kept("changle.clock.names") || zone !== ${JSON.stringify(HOME)}) {
                // (whose cities they are, only the app knows: their places, faint)
                hide(".window-words");
                return all(".window").forEach(function (w) { w.style.opacity = 0.1; });
              }
              every = function () {
                zones.forEach(function (tz, i) {
                  var now = i ? new Date(new Date().toLocaleString("en-US", { timeZone: tz })) : here(), h = now.getHours(), m = ("0" + now.getMinutes()).slice(-2);
                  times[i].firstChild.data = zh ? ("0" + h).slice(-2) + ":" + m : (h % 12 || 12) + ":" + m;
                  if (!zh) times[i].children[0].textContent = h < 12 ? "am" : "pm";
                });
              };
            },
          };
          var faces = {
            ledger: function () { return "ledger"; },
            // (its ledgers are on this phone, or the account may have some: their shape, not the page for somebody new)
            split: function () { return at[2] ? "ledger" : kept("changle.session") || /"held":\\[\\{/.test(kept("changle.split.v2") || "") ? "finding" : "page"; },
          };`;
};

export type Drawn = { script: string; head: (id: string) => string[]; light: (id: string) => string; of: (id: string, lang?: Lang) => Opening | null };

export async function openingsDrawn(html: string, built: Built): Promise<Drawn> {
  const file = (source: string) => {
    const f = built[source]?.file;
    if (!f) throw new Error(`no ${source} in Vite's manifest: did it move?`);
    return `/${f}`;
  };
  const styles = (id: string) => [...new Set(SPOTS[id].parts.flatMap((part) => filesOf(html, built, part)).filter((tag) => tag.startsWith('<link rel="stylesheet"')))];
  // (an iPhone has every file it is told of come at once, and shows nothing until it has the styles: the scripts are asked for after them)
  const scripts = (id: string) => [...new Set(SPOTS[id].parts.flatMap((part) => filesOf(html, built, part)).filter((tag) => !tag.startsWith('<link rel="stylesheet"')).map((tag) => /href="([^"]+)"/.exec(tag)![1]))];
  const stale = Object.fromEntries(Object.entries(PERMANENT_TIME).map(([zone, { stale, fixed }]) => [zone, [stale, fixed]]));

  // one script for all of them: each script written into a page is one more in the site's policy, which has room for few (csp.ts)
  const script = `
        (function () {
          var shell = document.getElementById("shell"), root = document.getElementById("root"), page = document.documentElement;
          var spot = JSON.parse(document.getElementById("spot").textContent), set = {}, every, timer;
          var all = function (where) { return Array.prototype.slice.call(shell.querySelectorAll(where)); };
          var one = function (where) { return shell.querySelector(where); };
          var kept = function (what) { try { return localStorage.getItem(what); } catch (e) { return null; } };
          var hide = function (where) { all(where).forEach(function (what) { what.style.visibility = "hidden"; }); };
          var fetch = function () {
            spot.files.forEach(function (file) {
              var link = document.createElement("link");
              link.rel = "modulepreload";
              link.crossOrigin = "";
              link.href = file;
              document.head.appendChild(link);
            });
          };
          var not = function (e) { fetch(); shell.remove(); if (e) setTimeout(function () { throw e; }); };
          var at = new RegExp("^/(?:(zh|en)/)?" + spot.at + "/?$").exec(location.pathname);
          if (!at || /^#\\//.test(location.hash)) return not();
          try { set = JSON.parse(kept("lazysusan.settings.v1")) || {}; } catch (e) {}
          var zh = at[1] ? at[1] === "zh" : /^zh/i.test(set.lang || (navigator.languages || [])[0] || navigator.language || "zh");
          var pick = function (w) { return w[zh ? 0 : 1]; };
          var plain = /^(\\?from=[\\w-]*)?$/.test(location.search);
          // what time it is where this phone is (lib/here.ts: an older one has B.C. an hour behind all winter)
          var stale = ${JSON.stringify(stale)}, zone = "";
          try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
          var here = function () {
            var ms = Date.now(), told = -new Date(ms).getTimezoneOffset(), right = stale[zone];
            return new Date(ms + (right && told === right[0] ? (right[1] - told) * 6e4 : 0));
          };
${OWN(file)}
          try {
            var face = faces[spot.id] ? faces[spot.id]() : "page";
            all("[data-face]").forEach(function (one) { if (one.getAttribute("data-face") !== face || one.lang !== pick(["zh-CN", "en"])) one.remove(); });
            if (own[spot.id]) own[spot.id]();
            // (whatever goes wrong with a picture, it goes, and the app is there: it would stand over the page for good)
            if (every) every();
          } catch (e) { return not(e); }
          (function tick() {
            if (every) timer = setTimeout(function () { try { every(); } catch (e) { return not(e); } tick(); }, 1000 - here().getMilliseconds());
          })();
          page.lang = pick(["zh-CN", "en"]);
          // (what comes in with a movement doesn't a second time when the app takes over)
          page.setAttribute("data-opened", "");
          // (Safari starts no movement before the whole page is loaded: what comes in with one would wait, unseen, for as long as the line is slow)
          try { shell.getAnimations({ subtree: true }).forEach(function (a) { try { a.finish(); } catch (e) {} }); } catch (e) {}
          shell.style.visibility = "";
          // somebody is whole once their pictures are here (online/table/Guest.tsx)
          all(".guest").forEach(function (guest) {
            var main = Array.prototype.slice.call(guest.querySelectorAll("[data-main]"));
            main.forEach(function (i) {
              i.onload = function () { if (main.every(function (i) { return i.complete && i.naturalWidth; })) guest.setAttribute("data-whole", ""); };
            });
          });
          // the app's files once this has been seen, and the pictures once the app's own file is here: a slow line isn't shared
          requestAnimationFrame(function () { setTimeout(fetch); });
          var draw = function () { all("img[data-src]").forEach(function (i) { i.src = i.getAttribute("data-src"); i.removeAttribute("data-src"); }); };
          try {
            new PerformanceObserver(function (list) {
              if (list.getEntries().some(function (e) { return /\\/assets\\/index-[^/]+\\.js/.test(e.name); })) draw();
            }).observe({ type: "resource", buffered: true });
          } catch (e) { draw(); }
          // (once the picture has gone, these change nothing that anyone sees)
          var says = one("#shell-says"), tapped, again;
          var say = function (w) { says.textContent = pick(w); says.style.visibility = ""; };
          setTimeout(function () { say(["网有点慢，马上就好", "Slow connection, nearly there"]); }, 7000);
          setTimeout(function () { again = true; say(["还没连上，点一下屏幕再试", "Not getting through. Tap to try again"]); }, 20000);
          shell.onclick = function (e) {
            if (e.target.closest(".ui-hall")) return location.assign("/");
            if (again) return location.reload();
            tapped = e;
          };
          new MutationObserver(function (_, watch) {
            if (!root.querySelector(spot.app)) return;
            watch.disconnect();
            var since = performance.now(), mine = spot.waits && one(spot.waits), theirs = mine && root.querySelector(spot.waits);
            // (its picture is on the phone already, but a new <img> may take a moment over it)
            (function go() {
              if (theirs && mine.naturalWidth && !theirs.complete && performance.now() - since < 1200) return requestAnimationFrame(go);
              clearTimeout(timer);
              shell.remove();
              setTimeout(function () { page.removeAttribute("data-opened"); }, 900);
              var hit = tapped && document.elementFromPoint(tapped.clientX, tapped.clientY);
              if (hit) hit.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: tapped.clientX, clientY: tapped.clientY }));
            })();
          }).observe(root, { childList: true, subtree: true });
        })();
      `;

  const pictures: Record<string, string> = {};
  /** those that couldn't be drawn: their pages go without, as they did before (and tests/visual/drawn.spec.ts says so on every pull request) */
  const without = new Set<string>();
  for (const [id, { faces }] of Object.entries(SPOTS))
    try {
      for (const [face, phone] of Object.entries(faces))
        for (const lang of ["zh", "en"] as const) {
          const picture = (await drawn({ ...phone, lang }))
            .replace(/<link rel="preload"[^>]*>/g, "")
            // (the pictures that Vite names)
            .replace(/file:\/\/[^"]*?\/site\/(src\/[^"]+)/g, (_, source: string) => file(source))
            .replace(/(<img[^>]*?) src="/g, '$1 data-src="')
            // (names within a page are the app's own, a moment later)
            .replace(/ (?:id|for|aria-labelledby|aria-controls|aria-describedby|popovertarget)="[^"]*"/gi, "")
            .replace(/<(button|a|input|select|textarea)(?=[ >])/g, '<$1 tabindex="-1"')
            // (Cloudflare writes "[email protected]" over an address it finds in a page, and a script of its own that puts it back)
            .replace(/@(?=[\w-]+\.\w)/g, "&#64;");
          const stray = /.{0,60}(?:file:\/\/|undefined|NaN).{0,60}/.exec(picture)?.[0];
          if (stray) throw new Error(`it has something in it that isn't for anybody's eyes: ${stray}`);
          pictures[`${id} ${face} ${lang}`] = `<div class="screen" data-face="${face}" lang="${lang === "zh" ? "zh-CN" : "en"}">${picture}</div>`;
        }
    } catch (e) {
      without.add(id);
      console.warn(`postbuild: NO FIRST PICTURE of /${id}. A page is drawn in Node here, where a browser's things are only there in a component's effects (scripts/draw/page.ts has the few it does find). ${(e as Error).stack}`);
    }

  return {
    script,
    // (dark from the first moment, not white until the styles are here: the pages in daylight say so themselves)
    head: (id) => [...(["price", "currency", "clock"].includes(id) ? [] : [`<meta name="color-scheme" content="dark" />`]), ...styles(id), ...(without.has(id) ? scripts(id).map((file) => `<link rel="modulepreload" crossorigin href="${file}" />`) : [])],
    light: (id) => SPOTS[id].light,
    of: (id, lang) => {
      if (without.has(id)) return null;
      const { at, faces, app, waits } = SPOTS[id];
      const langs: Lang[] = lang ? [lang] : ["zh", "en"];
      const spot = JSON.stringify({ id, at, app, waits, files: scripts(id) }).replace(/</g, "\\u003c");
      return {
        head: [], // (`head`, above, for all of a page's languages)
        script,
        root: `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; z-index: 50; overflow: hidden; background: inherit; visibility: hidden">
      <style>#shell img[data-src] { visibility: hidden }</style>
      <div class="room-light"></div>
      <div class="app">${Object.keys(faces).flatMap((face) => langs.map((lang) => pictures[`${id} ${face} ${lang}`])).join("")}</div>
      <p id="shell-says" style="position: fixed; z-index: 9; left: 50%; bottom: calc(var(--space-6) + var(--safe-bottom)); width: max-content; margin: 0; padding: var(--space-3) var(--space-4); border-radius: var(--r-pill); background: var(--night); box-shadow: 0 0 0 2px var(--fog); color: var(--color-paper); font: 700 var(--text-sm) / var(--leading-tight) var(--font-text); transform: translateX(-50%); visibility: hidden"></p>
      <script type="application/json" id="spot">${spot}</script>
      <script>${script}</script>
    </div>`,
      };
    },
  };
}
