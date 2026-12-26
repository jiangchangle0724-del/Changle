import { ArrowDownWideNarrow, Dices, type LucideIcon } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { title, W, type T } from "../src/home/wish/words";
import { LIGHTS } from "../src/lib/motion";
import { type Built, filesOf, type Opening } from "./openings";

/**
 * 许愿罐's first picture (/wish and every wish's own address), in the page itself as an online table's is
 * (openings.ts): most people come to it by a link in a chat or on 小红书, on a phone's data, and the app takes
 * seconds there. The jar stands there at once, out of focus until its picture has come (styles/wish.css), under
 * the heading of the day and over its button. A tap on the button isn't lost: it is done once the app is there.
 *
 * It is what WishlistTab.tsx and Jar.tsx draw, in the same styles, so nothing moves when the app takes over
 * (tests/visual/openings.spec.ts measures it). Nothing in it may hold the app up: the bar at the top comes with
 * the app, for its name is set in a font of 50 KB.
 */
export function openingWish(html: string, built: Built): Opening {
  const icon = (what: LucideIcon) => renderToStaticMarkup(createElement(what, { "aria-hidden": true }));
  // the heading goes with the season (words.ts): the days it changes, for as long as this page may be up
  const headings: [number, T][] = [];
  for (let day = Date.now() - 864e5, k = 0; k < 420; k++, day += 864e5) {
    const at = new Date(day);
    at.setHours(0, 0, 0, 0);
    const now = title(at);
    if (now.zh !== headings.at(-1)?.[1].zh) headings.push([at.getTime(), now]);
  }
  const words: [string, T][] = [
    [".wish-sub", W.sub],
    [".is-shake", W.shake],
    [".pick-start", W.wish],
    [".is-all", W.all],
  ];
  const script = `
        (function () {
          var shell = document.getElementById("shell"), root = document.getElementById("root"), lang;
          if (!/^\\/wish(\\/|$)/.test(location.pathname)) return shell.remove();
          try { lang = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).lang; } catch (e) {}
          var zh = /^zh/i.test(lang || (navigator.languages || [])[0] || navigator.language || "zh");
          document.documentElement.lang = zh ? "zh-CN" : "en";
          var say = function (where, words) { shell.querySelector(where).textContent = words[zh ? "zh" : "en"]; };
          var worn = document.documentElement.dataset.skin;
          var today = ${JSON.stringify(headings)}.filter(function (h, i) { return !i || h[0] <= Date.now(); }).pop();
          say(".wish-title", worn === "xmas" ? ${JSON.stringify(W.xmas)} : today[1]);
          ${JSON.stringify(words)}.forEach(function (w) { say(w[0], w[1]); });
          // (not seen before its words: a phone may draw before it runs this, and the jar stood a line higher then)
          shell.style.visibility = "";
          var scene = shell.querySelector(".jar-scene");
          scene.onload = function () { shell.querySelector(".jar").setAttribute("data-laid", ""); };
          // (the app's own file first: a slow line isn't shared with a picture until that is here)
          var draw = function () { if (!scene.getAttribute("src")) scene.src = worn ? "/art/" + worn + "/v1/jar/scene.webp" : "/art/v1/jar/scene.webp"; };
          try {
            new PerformanceObserver(function (list) {
              if (list.getEntries().some(function (e) { return /\\/assets\\/index-[^/]+\\.js/.test(e.name); })) draw();
            }).observe({ type: "resource", buffered: true });
          } catch (e) { draw(); }
          // (once the picture has gone, these change nothing that anyone sees)
          setTimeout(function () { say(".wish-sub", ${JSON.stringify({ zh: "网有点慢，马上就好", en: "Slow connection, nearly there" })}); }, 5000);
          setTimeout(function () {
            if (!shell.isConnected) return;
            say(".wish-sub", ${JSON.stringify({ zh: "还没连上，点一下屏幕再试", en: "Not getting through. Tap to try again" })});
            shell.style.pointerEvents = "auto";
            shell.onclick = function () { location.reload(); };
          }, 15000);
          var wants = false;
          shell.querySelector(".pick-start").onclick = function () { wants = true; };
          new MutationObserver(function (_, watch) {
            var home = root.querySelector(".home"), in_it = root.querySelector(home ? ".home-panel > :not(.tab-loading)" : ".screen > *");
            if (home) shell.setAttribute("data-app", "");
            if (!in_it) return;
            watch.disconnect();
            shell.remove();
            if (wants) setTimeout(function () { var b = root.querySelector(".wish .pick-start"); if (b) b.click(); }, 60);
          }).observe(root, { childList: true, subtree: true });
        })();
      `;
  return {
    head: [
      // (dark from the first moment, not white until the styles are here)
      `<meta name="color-scheme" content="dark" />`,
      `<link rel="preconnect" href="https://rooms.changle.ca" crossorigin />`,
      ...filesOf(html, built, "WishlistTab"),
    ],
    script,
    root: `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; overflow: hidden; pointer-events: none; visibility: hidden">
      <div class="room-light"></div>
      <div class="app"><div class="screen"><div class="screen home home-wish">
        <div class="home-head"></div>
        <div class="home-panel"><div class="wish"><div class="wish-hero">
          <div class="wish-words"><h2 class="wish-title"></h2><p class="wish-sub"></p></div>
          <div class="jar">
            <div class="jar-glow"></div>
            <img class="jar-scene" alt="" width="1296" height="956" decoding="sync" />
            <span class="jar-shade"></span>
            <span class="jar-mascot"><img src="/art/v1/mascot/idle.webp" alt="" width="300" height="300" decoding="sync" /></span>
          </div>
          <div class="wish-go">
            <button type="button" class="pick-side" tabindex="-1">${icon(Dices)}<span class="is-shake"></span></button>
            <button type="button" class="pick-start" tabindex="-1" style="pointer-events: auto"></button>
            <button type="button" class="pick-side" tabindex="-1">${icon(ArrowDownWideNarrow)}<span class="is-all"></span></button>
          </div>
        </div></div></div>
      </div></div></div>
      <div class="dock"></div>
      <script>${script}</script>
    </div>`,
  };
}

/** The light a page with this picture starts in: the wish page's own (or it would glide there in front of everyone). */
export const WISH_LIGHT = LIGHTS.wish;
