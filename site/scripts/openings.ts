import { GAMES } from "../src/games/registry";
import { neonSize } from "../src/tv/NeonSign";
import { BLUR, LANTERNS, roomArt } from "../src/tv/roomArt";

/**
 * The first pictures of an online table (/t/ABCD) and of the big screen (/tv, /tv/ABCD), there before any
 * script has run, as index.html has one for the home page. People get to a table by scanning a code on a
 * restaurant's slow Wi-Fi, and a TV takes seconds over a page's scripts.
 *
 * Each is what the app draws a moment later (src/online/table/TablePage.tsx, src/tv/TvLoading.tsx), out of the
 * same styles, which the page brings along: the home page's covered dishes on the online table, with its
 * number in the middle. It lies over the empty #root and goes the moment there is something in there, so
 * nothing moves when the app takes over.
 */
export type Built = Record<string, { file: string; name?: string; isDynamicEntry?: boolean; css?: string[]; imports?: string[] }>;
export type Opening = { head: string[]; root: string; script: string };

const gel = GAMES.find((g) => g.id === "truth")!.gel;

/** A part's files as tags, in the order Vite would load them: its own styles come after those of what it builds on. (What index.html loads already is left out.) */
export function filesOf(html: string, built: Built, name: string): string[] {
  const entry = Object.values(built).find((c) => c.name === name && c.isDynamicEntry);
  if (!entry) throw new Error(`no ${name} in Vite's manifest: did its file move?`);
  const all: string[] = [];
  const add = (part: Built[string]) => {
    if (all.includes(part.file) || html.includes(part.file)) return;
    all.push(part.file);
    for (const key of part.imports ?? []) if (built[key]) add(built[key]);
    for (const css of part.css ?? []) if (!all.includes(css) && !html.includes(css)) all.push(css);
  };
  add(entry);
  return all.map((file) => (file.endsWith(".css") ? `<link rel="stylesheet" crossorigin href="/${file}" />` : `<link rel="modulepreload" crossorigin href="/${file}" />`));
}

export function openings(html: string, built: Built): { table: Opening; tv: Opening } {
  const laid = /<div class="lazy-susan">([\s\S]*?)\s*<img class="susan-mascot"/.exec(html)?.[1];
  if (!laid) throw new Error("no covered table in dist/index.html: did its first picture change?");
  const susan = `<div class="lazy-susan round-table is-waiting">${laid}
                <span class="rt-sign"><img src="/art/v1/table/sign.webp" alt="" width="384" height="384" decoding="sync" /><span class="rt-sign-code"></span></span>
              </div>`;

  const head = (name: string) => [`<meta name="robots" content="noindex" />`, `<link rel="preconnect" href="https://rooms.changle.ca" crossorigin />`, ...filesOf(html, built, name)];

  /** Beside the picture: the table's number, a few words in the reader's language, and taking it all away in time. */
  const script = (address: string, up: string, words: string) => `
        (function () {
          var shell = document.getElementById("shell"), root = document.getElementById("root"), lang;
          var at = ${address}.exec(location.pathname);
          if (!at) return shell.remove();
          try { lang = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).lang; } catch (e) {}
          var zh = /^zh/i.test(lang || (navigator.languages || [])[0] || navigator.language || "zh");
          document.documentElement.lang = zh ? "zh-CN" : "en";
          var code = (at[1] || "").toUpperCase(), sign = shell.querySelector(".rt-sign-code");
          sign.textContent = code;
          var run = 0;
          for (var i = 0; i < code.length; i++) run += code[i] === "W" ? 1.4 : code[i] === "M" ? 1.26 : "ACDGHNQVY".indexOf(code[i]) >= 0 ? 0.98 : 0.9;
          if (run) sign.style.setProperty("--run", run.toFixed(2));
          var say = function (where, cn, en) { shell.querySelector(where).textContent = zh ? cn : en; };
          ${words}
          new MutationObserver(function (_, watch) {
            if (!root.querySelector("${up}")) return;
            watch.disconnect();
            shell.remove();
          }).observe(root, { childList: true, subtree: true });
        })();
      `;
  const over = (picture: string, js: string) => `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; overflow: hidden; --gel: ${gel}">
      ${picture}
      <script>${js}</script>
    </div>`;

  // (once the picture has gone, these change nothing that anyone sees)
  const slow = (where: string) => `setTimeout(function () { say("${where}", "网有点慢，马上就好", "Slow connection, nearly there"); }, 3000);
          setTimeout(function () {
            if (!shell.isConnected) return;
            say("${where}", "还没连上，点一下屏幕再试", "Not getting through. Tap to try again");
            var again = function () { if (shell.isConnected) location.reload(); };
            shell.onclick = again;
            addEventListener("keydown", again);
          }, 15000);`;
  const tableScript = script(String.raw`/^\/t\/([a-z0-9]{4})$/i`, ".screen > *", `say(".pick-name", "正在入座", "Sitting down");
          ${slow(".pick-line")}`);
  // (the stage is 1600 by 900 and scaled to the screen, the room behind it too: src/tv/Frame.tsx, Room.tsx)
  const laying = ["正在摆桌子", "Laying the table"] as const;
  const tvScript = script(String.raw`/^\/tv(?:\/([a-z0-9]{4}))?$/i`, ".screen > *, .tv-canvas > *", `say(".tv-neon h2", "${laying[0]}", "${laying[1]}");
          say(".tv-neon p", "${laying[1]}", "${laying[0]}");
          shell.querySelector(".tv-neon h2").style.fontSize = (zh ? ${neonSize(laying[0])} : ${neonSize(laying[1])}) + "px";
          var each = function (what, then) { Array.prototype.forEach.call(shell.querySelectorAll(what), then); };
          var fit = function () { each(".tv-behind, .tv-canvas", function (el) { el.style.transform = "translate(-50%, -50%) scale(" + Math.min(innerWidth / 1600, innerHeight / 900) + ")"; }); };
          fit();
          addEventListener("resize", fit);
          var left = 2, came = function () { if (!--left) shell.querySelector(".room").setAttribute("data-here", ""); };
          each(".room-city, .room-walls", function (img) { if (img.complete) came(); else img.onload = came; });
          ${slow(".tv-or")}`);
  const room = `<div class="tv-behind"><div class="room" style="--gel: ${gel}">
        <div class="room-sharp">
          <img class="room-city" src="${roomArt("city")}" alt="" width="2160" height="640" />
          <img class="room-walls" src="${roomArt("room")}" alt="" width="2160" height="1220" />
          <i class="room-gel"></i>
          ${LANTERNS.map(([x, y, w], i) => `<span class="room-lantern" style="left: ${x}px; top: ${y}px; width: ${w}px; --i: ${i}"><img src="${roomArt("lantern")}" alt="" width="420" height="735" /><i></i></span>`).join("\n          ")}
        </div>
        <div class="room-soft"><img src="${roomArt("soft")}" style="background: url(${BLUR}) 0 0 / 100% 100%" alt="" width="720" height="407" /><i></i></div>
      </div></div>`;
  return {
    table: {
      head: head("OnlineRoom"),
      script: tableScript,
      root: over(
        `<div class="room-light"></div>
      <div class="app"><div class="screen"><div class="screen net-screen lobby-screen door">
        <header class="topbar topbar-fit"><div class="topbar-side"><span class="icon-btn"></span></div></header>
        <div class="lobby">
          <div class="lobby-scene">
            <div class="lobby-light"></div>
            ${susan}
          </div>
          <div class="pick lobby-pick"><p class="pick-name"></p><p class="pick-line"></p></div>
        </div>
      </div></div></div>`,
        tableScript,
      ),
    },
    tv: {
      head: head("TvApp"),
      script: tvScript,
      root: over(
        `<div class="tv-fit">${room}<div class="tv-canvas has-room is-loose">
        <div class="tv-lobby">
          <div class="tv-neon"><i class="tv-neon-wire"></i><i class="tv-neon-wire is-right"></i><h2></h2><p></p></div>
          <div class="tv-table">
            ${susan}
          </div>
          <aside class="tv-side">
            <span class="tv-wordmark">changle<span class="tv-wordmark-dot">.</span></span>
            <div class="tv-qr is-coming"></div>
            <p class="tv-or"></p>
          </aside>
        </div>
      </div></div>`,
        tvScript,
      ),
    },
  };
}

/** The page with its opening in it, and the room lit as the app lights it (or the light would glide there in front of everyone). */
export function withOpening(page: string, opening: Opening): string {
  const lit = page.replace('<html lang="zh-CN">', `<html lang="zh-CN" style="--light: ${gel}">`).replace('<div id="root"></div>', () => opening.root);
  if (!lit.includes("--light") || !lit.includes('id="shell"')) throw new Error("no first picture in the page: did index.html change?");
  return lit;
}
