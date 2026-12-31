import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { register } from "node:module";
import { GAMES } from "../src/games/registry";
import { type Built, filesOf, type Opening } from "./openings";

export const SERIOUS = GAMES.find((g) => g.id === "straightface")!;

/**
 * 一个人当裁判's first page (/g/in-all-seriousness/play?c=solo, where changle.ca/cidian and /guonian lead), in the page itself
 * as the wish jar's is (openingWish.ts): whoever comes has typed the address off a post, on a phone's data, and the
 * app takes five seconds there. The judge and the three are there at once, somebody in their own colour until their
 * pictures have come (online/table/guest.css), over the button. A tap on it isn't lost: it is done once the app is there.
 *
 * It is the app's own (party/straightface/SoloHello.tsx), drawn while the site is built, in both languages, so nothing
 * moves when the app takes over (tests/visual/openings.spec.ts measures it). The bar at the top comes with the app.
 * At the same address without ?c=solo, the round one phone plays, there is no first picture: it takes itself away.
 */
export async function openingSerious(html: string, built: Built): Promise<Opening> {
  register("./no-css.mjs", import.meta.url);
  const [{ SoloHello }, { S }] = await Promise.all([import("../src/party/straightface/SoloHello"), import("../src/party/straightface/text")]);
  const page = (lang: "zh" | "en") => `<div lang="${lang === "zh" ? "zh-CN" : "en"}">${renderToStaticMarkup(createElement(SoloHello, { lang, note: S.soloToday[lang] })).replace(/<link rel="preload"[^>]*>/g, "")}</div>`;
  const words = (lang: "zh" | "en") => {
    const file = Object.entries(built).find(([key]) => key.endsWith(`straightfaceSolo/${lang}.json`))?.[1].file;
    if (!file) throw new Error(`no words for one (${lang}) in Vite's manifest: did their file move?`);
    return `/${file}`;
  };
  const both = (w: { zh: string; en: string }) => JSON.stringify([w.zh, w.en]);
  // (an iPhone has every file it is told of come at once, and shows nothing until it has the styles: with the app's
  // scripts beside them that was 2.8 seconds on a slow line, and 1 without. So the scripts are asked for after them)
  const files = filesOf(html, built, "SoloStraightFace");
  const styles = files.filter((tag) => tag.startsWith('<link rel="stylesheet"'));
  const scripts = files.filter((tag) => !styles.includes(tag)).map((tag) => /href="([^"]+)"/.exec(tag)![1]);
  const script = `
        (function () {
          var shell = document.getElementById("shell"), root = document.getElementById("root"), lang;
          var fetch = function (files) {
            files.forEach(function (file) {
              var link = document.createElement("link");
              link.rel = "modulepreload";
              link.crossOrigin = "";
              link.href = file;
              document.head.appendChild(link);
            });
          };
          var app = ${JSON.stringify(scripts)};
          if (!/^\\/g\\/${SERIOUS.slug}\\/play/.test(location.pathname) || !/[?&]c=solo/.test(location.search)) return fetch(app), shell.remove();
          try { lang = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).lang; } catch (e) {}
          var zh = /^zh/i.test(lang || (navigator.languages || [])[0] || navigator.language || "zh");
          var pick = function (w) { return w[zh ? 0 : 1]; };
          document.documentElement.lang = zh ? "zh-CN" : "en";
          // (it is there already when the app comes: nothing comes in a second time, solo.css)
          document.documentElement.setAttribute("data-opened", "");
          shell.querySelector('.solo-hello-' + (zh ? "en" : "zh")).remove();
          var button = shell.querySelector(".btn"), note = shell.querySelector(".sf-note");
          button.textContent = pick(${both(S.soloStart)});
          // (whoever has had the day's five, or comes by a friend's link, reads something else there, which the app knows)
          var asked = /[?&]c=solo(?:_(vancouver|newyear))?(?:&|$)/.exec(location.search), pack = asked && asked[1];
          if (pack) note.textContent = pick(pack === "newyear" ? ${both(S.soloNewYear)} : ${both(S.soloLocal)});
          try { if (!asked || localStorage.getItem("changle.sf.run") || localStorage.getItem("changle.sf.day" + (pack ? "." + pack : ""))) note.textContent = "\\u00a0"; } catch (e) {}
          shell.style.visibility = "";
          // somebody is whole once their pictures are here (online/table/Guest.tsx)
          Array.prototype.forEach.call(shell.querySelectorAll(".guest"), function (guest) {
            var main = Array.prototype.slice.call(guest.querySelectorAll("[data-main]"));
            var look = function () { if (main.every(function (i) { return i.complete && i.naturalWidth; })) guest.setAttribute("data-whole", ""); };
            main.forEach(function (i) { i.onload = look; });
            look();
          });
          // the app, once this has been seen; and the words, in this language, beside it and not after it
          requestAnimationFrame(function () { setTimeout(function () { fetch(app.concat(pick(${JSON.stringify([words("zh"), words("en")])}))); }); });
          // (once the picture has gone, these change nothing that anyone sees)
          setTimeout(function () { note.textContent = pick(${both({ zh: "网有点慢，马上就好", en: "Slow connection, nearly there" })}); }, 6000);
          setTimeout(function () {
            if (!shell.isConnected) return;
            note.textContent = pick(${both({ zh: "还没连上，点一下屏幕再试", en: "Not getting through. Tap to try again" })});
            shell.onclick = function () { location.reload(); };
          }, 20000);
          var wants = false;
          button.onclick = function () { wants = true; button.classList.add("is-wanted"); };
          new MutationObserver(function (_, watch) {
            var hello = root.querySelector(".solo-hello");
            if (!hello) return;
            watch.disconnect();
            var since = performance.now();
            // (its pictures are on the phone already, but a new <img> may take a moment over them)
            (function go() {
              var here = Array.prototype.every.call(hello.querySelectorAll("img"), function (i) { return i.complete; });
              if (!here && performance.now() - since < 1200) return requestAnimationFrame(go);
              shell.remove();
              if (wants) setTimeout(function () { var b = root.querySelector(".game-actions .btn-primary"); if (b) b.click(); }, 60);
            })();
          }).observe(root, { childList: true, subtree: true });
        })();
      `;
  return {
    head: [
      // (dark from the first moment, not white until the styles are here)
      `<meta name="color-scheme" content="dark" />`,
      ...styles,
    ],
    script,
    root: `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; z-index: 50; overflow: hidden; background: var(--color-bg); visibility: hidden; --gel: ${SERIOUS.gel}">
      <div class="room-light"></div>
      <div class="app"><div class="screen"><div class="screen game-screen has-actions">
        <header class="ui-game-header"></header>
        <div class="game-body"><div class="sf solo" data-phase="hello"><div class="sf-phase" data-phase="hello">
          ${page("zh").replace("<div", '<div class="solo-hello-zh"')}
          ${page("en").replace("<div", '<div class="solo-hello-en"')}
        </div></div></div>
        <div class="game-foot"><div class="game-actions"><button type="button" class="btn btn-primary btn-lg" tabindex="-1"></button></div></div>
      </div></div></div>
      <script>${script}</script>
    </div>`,
  };
}
