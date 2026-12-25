import { register } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { GameMeta } from "../src/games/registry";
import type { Lang } from "../src/i18n";
import { art } from "../src/lib/art";
import { type Built, filesOf } from "./openings";

/**
 * A game's card, there before any script has run: /g/<slug> is the address in every post, on every poster and in every
 * group chat, and whoever opened one looked at a dark page for a second and a half, then at the home page with another
 * game in front, then at the card rising over it (3.2 s on a middling phone). Now the card is the first thing on the screen.
 *
 * It is the app's own card (src/home/DrawnCard.tsx), drawn while the site is built, in both languages, as somebody sees it
 * who has never been here. The app's takes its place without a movement (components/Sheet.tsx), and a tap that came too
 * early is passed on to it. Behind it there is only the room's light: the table's pictures would come between the card and
 * its own, and the app brings them.
 */
export async function drawCards(built: Built) {
  const font = (name: string) => `/${built[`node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`].file}`;
  const scripts = [WHO.replace("{{fonts}}", JSON.stringify([font("unbounded"), font("figtree")])), HANDOVER];
  register("./no-css.mjs", import.meta.url);
  const [{ StoreProvider }, { DrawnCard }] = await Promise.all([import("../src/store"), import("../src/home/DrawnCard")]);

  const card = (game: GameMeta, lang: Lang) => {
    // what the components ask the browser for while they draw, answered as a phone would that has never been here
    const phone = { window: { matchMedia: () => ({ matches: false }), location: { host: "changle.ca" } }, localStorage: { getItem: () => JSON.stringify({ lang }) } };
    Object.assign(globalThis, phone);
    const drawn = renderToStaticMarkup(createElement(StoreProvider, { children: createElement(DrawnCard, { game }) }));
    for (const name of Object.keys(phone)) Reflect.deleteProperty(globalThis, name);
    return drawn
      .replaceAll("<button", '<button tabindex="-1"')
      // (its picture comes with the page, `head` below, and is there with the words)
      .replace(/<link rel="preload"[^>]*>/g, "")
      .replace('decoding="async"', 'decoding="sync"')
      // (a photograph with words in it is another one in the other language, whose card nobody sees)
      .replace(OWN_WORDS, '<img loading="lazy" $&');
  };

  /** Over the app's empty #root. (`only`: a page in one language, with the guide under its card.) */
  const root = (g: GameMeta, only?: Only) => `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; z-index: 50; overflow: hidden; background: var(--color-bg); --gel: ${g.gel}">
      <div class="room-light"></div>
      ${only?.lang === "en" ? "" : `<div lang="zh-CN">${card(g, "zh")}</div>`}
      ${only?.lang === "zh" ? "" : `<div lang="en">${card(g, "en")}</div>`}
      <script>${scripts[1]}</script>
    </div>`;

  /** What the card is made of comes beside the first download. */
  const head = (html: string, g: GameMeta) => [
    `<link rel="preload" as="image" href="${art("hero", g.id)}" fetchpriority="high" />`,
    ...filesOf(html, built, "GameModes"),
  ];
  const drawn = (page: string, g: GameMeta, only?: Only) => {
    const photo = OWN_WORDS.exec(card(g, "zh"))?.[1];
    const all = page
      .replace(/<html lang="([\w-]+)">/, `<html lang="$1" style="--light: ${g.gel}"${photo ? ` data-photo="${photo}"` : ""}>`)
      .replace('<meta name="viewport"', (first) => `<script>${scripts[0]}</script>\n    <style>${WHICH}</style>\n    ${first}`)
      .replace('<div id="root"></div>', () => root(g, only))
      .replace(GUIDE, () => (only ? `<div>${only.guide}</div>` : ""));
    if (!["--light", WHICH, 'id="shell"'].every((part) => all.includes(part))) throw new Error(`no card in ${g.slug}'s page: did index.html change?`);
    return all;
  };
  return { head, drawn, scripts };
}

type Only = { lang: Lang; guide: string };
/** Where src/home/DrawnCard.tsx leaves room for it, as src/ui/Guide.tsx does in the app. */
const GUIDE = /<div data-guide=""><\/div>/g;

/** A photograph on the card that is another one in each language (games/rules/frames.ts). */
const OWN_WORDS = /class="rs-photo" src="([^"]*)\.(?:zh|en)\.webp"/;

/** One language's card, and its ways to play or the empty shape. */
const WHICH = `:root:lang(en) #shell > [lang="zh-CN"], :root:lang(zh) #shell > [lang="en"], [data-knows] #shell .game-card > :not(.game-card-loading), :root:not([data-knows]) #shell .game-card-loading { display: none; }`;

/** Before the styles, so that nothing waits for it: who is reading. (Both scripts are the same on every card's page: their fingerprints are in the pages' policy.) */
const WHO = `
      (function () {
        var saved = {}, page = document.documentElement;
        try { saved = JSON.parse(localStorage.getItem("lazysusan.settings.v1")) || {}; } catch (e) {}
        // (/zh/g/…, /en/g/…: a page in one language, whoever reads it)
        var asked = /^[/](zh|en)[/]/.exec(location.pathname) || [];
        var zh = /^zh/i.test(asked[1] || saved.lang || (navigator.languages || [])[0] || navigator.language || "zh");
        page.lang = zh ? "zh-CN" : "en";
        var soon = function (as, href) {
          var link = document.createElement("link");
          link.rel = "preload";
          link.as = as;
          if (as === "font") link.crossOrigin = "";
          link.href = href;
          document.head.appendChild(link);
        };
        // (an English card is made of the site's own letters, and everything moved when they came)
        if (!zh) {{fonts}}.forEach(function (href) { soon("font", href); });
        // a photograph with words in it
        var photo = page.getAttribute("data-photo");
        if (photo) soon("image", photo + (zh ? ".zh" : ".en") + ".webp");
        // people or a penalty of their own, or a computer: the ways to play are others, and wait for the app
        if ((saved.players || []).length || saved.customPenalty || saved.family || matchMedia("(min-width: 900px) and (hover: hover)").matches) page.setAttribute("data-knows", "");
      })();
    `;

/** After the card: a tap that came before the app is kept for it, and the card makes way for the app's own (or for another page, when it is that which comes up). */
const HANDOVER = `
        (function () {
          var shell = document.getElementById("shell"), wanted = -1;
          var buttons = function (where) { return Array.prototype.slice.call(where.querySelectorAll("button")); };
          shell.onclick = function (e) {
            var tapped = e.target.closest("button");
            // (the app isn't coming: once more from the start)
            if (performance.now() > 15000) return location.reload();
            if (!tapped) return;
            wanted = buttons(tapped.closest(".sheet")).indexOf(tapped);
            buttons(shell).forEach(function (b) { b.classList.toggle("is-wanted", b === tapped); });
          };
          new MutationObserver(function (_, watch) {
            var card = document.querySelector("body > .sheet-backdrop");
            // (back pressed again before the app was here: it comes up at / and brings no card, and this one lay dead over the front page)
            var elsewhere = !/^(?:[/](?:zh|en))?[/]g[/][^/]+[/]?$/.test(location.pathname) && document.querySelector("#root > *");
            if (!card && !elsewhere && !document.querySelector(".closed-sign")) return;
            watch.disconnect();
            var down = 0;
            shell.querySelectorAll(".sheet-body").forEach(function (body) { down += body.scrollTop; });
            shell.remove();
            if (card && down) card.querySelector(".sheet-body").scrollTop = down;
            document.documentElement.removeAttribute("data-knows");
            if (card && wanted >= 0) setTimeout(function () { (buttons(card)[wanted] || card).click(); });
          }).observe(document.body, { childList: true, subtree: true });
        })();
      `;
