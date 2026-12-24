import { Play } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GAME_BY_ID } from "../src/games/registry";
import { asking } from "../src/party/draw/neon/digits";
import { type Built, filesOf, type Opening } from "./openings";

/**
 * The first picture of a drawing that somebody sent (画给朋友猜, /g/draw-and-guess/guess?c=…), in the page itself
 * as an online table's is (openings.ts). It is opened from a chat, on a phone's data, by people who have never
 * been here: the board, the question mark on it and the button are there at once, as glass that isn't lit yet,
 * and the app switches it on. A tap on the button isn't lost: the drawing begins as soon as the app is there.
 *
 * It is what party/draw/friend/Friend.tsx draws, in the same styles, so nothing moves when the app takes over
 * (tests/visual/guess-opening.spec.ts measures it).
 */
export function openingGuess(html: string, built: Built): Opening {
  const words = { line: { zh: "朋友画了一幅，给你猜", en: "A friend drew this for you" }, go: { zh: "开始猜", en: "Start guessing" }, slow: { zh: "网有点慢，马上就好", en: "Slow connection, nearly there" }, stuck: { zh: "还没连上，点一下屏幕再试", en: "Not getting through. Tap to try again" } };
  const script = `
        (function () {
          var shell = document.getElementById("shell"), root = document.getElementById("root"), lang;
          if (!/[?&]c=[\\w-]{6}/.test(location.search)) return shell.remove();
          try { lang = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).lang; } catch (e) {}
          var zh = /^zh/i.test(lang || (navigator.languages || [])[0] || navigator.language || "zh");
          document.documentElement.lang = zh ? "zh-CN" : "en";
          document.documentElement.setAttribute("data-portrait", "");
          var words = ${JSON.stringify(words)};
          var say = function (where, what) { shell.querySelector(where).textContent = words[what][zh ? "zh" : "en"]; };
          say(".dg-top .dg-line", "line");
          say(".btn span", "go");
          shell.style.visibility = "";
          // (once the picture has gone, these change nothing that anyone sees)
          setTimeout(function () { say(".fr-says", "slow"); }, 5000);
          setTimeout(function () {
            if (!shell.isConnected) return;
            say(".fr-says", "stuck");
            shell.onclick = function () { location.reload(); };
          }, 15000);
          var wants = false;
          shell.querySelector(".btn").onclick = function () { wants = true; };
          new MutationObserver(function (_, watch) {
            // (not yet when it is only the app's own "loading": a phone on slow data sees that before the board)
            if (!root.querySelector(".screen:not(.game-loading) > :not(.game-loading)")) return;
            watch.disconnect();
            // (the app's words and button are where these were: they don't come in a second time)
            document.documentElement.setAttribute("data-glass", "");
            shell.remove();
            if (wants) setTimeout(function () { var b = root.querySelector('.is-friend[data-phase="open"] .btn-primary'); if (b) b.click(); }, 60);
          }).observe(root, { childList: true, subtree: true });
        })();
      `;
  const path = (p: readonly number[]) => `M${Array.from({ length: p.length / 2 }, (_, i) => `${p[2 * i].toFixed(3)} ${p[2 * i + 1].toFixed(3)}`).join("L")}${p.length === 2 ? "h0" : ""}`;
  const glass = asking("").map((l) => `<path d="${path(l.p)}" stroke-width="${l.w}" />`);
  return {
    head: [
      `<meta name="robots" content="noindex" />`,
      // (dark from the first moment, not white until the styles are here)
      `<meta name="color-scheme" content="dark" />`,
      ...new Set(["screens", "DrawGuess", "Friend"].flatMap((name) => filesOf(html, built, name))),
    ],
    script,
    root: `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; overflow: hidden; background: var(--color-bg); visibility: hidden; --gel: ${GAME_BY_ID.draw.gel}">
      <div class="room-light"></div>
      <div class="app"><div class="screen"><div class="screen game-screen">
        <div class="ui-game-header"></div>
        <div class="game-body"><div class="dg is-friend is-glass" data-phase="open">
          <div class="dg-top"><p class="dg-line"></p></div>
          <div class="dg-stage"><div class="dg-board"><svg viewBox="0 0 1 1" fill="none" stroke-linecap="round" stroke-linejoin="round">${glass.join("")}</svg></div></div>
          <div class="dg-foot">
            <p class="dg-line fr-says"></p>
            <div class="dg-rack"><button type="button" class="btn btn-lg btn-primary" tabindex="-1">${renderToStaticMarkup(createElement(Play, { size: 20, "aria-hidden": true }))}<span></span></button></div>
          </div>
        </div></div>
      </div></div></div>
      <script>${script}</script>
    </div>`,
  };
}
