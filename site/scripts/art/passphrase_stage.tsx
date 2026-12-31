/**
 * What stands on the stage in the pictures of 接头暗号 (passphrase_how.py) besides its people: a piece of the game's own
 * building (party/passphrase/Board.tsx), and the clue as a strip off the telegraph. The stage, the people and the bubbles are
 * 额头便利贴's (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Board } from "../../src/party/passphrase/Board";
import { Clue } from "../../src/party/passphrase/Parts";
import { Night } from "../../src/party/passphrase/Scene";
import { art } from "../../src/party/passphrase/who";
import type { Owner } from "../../src/shared/passphrase/rules";
import { draw, type Shot } from "./postit_stage";

export type Cards = { x: number; y: number; w: number; cols: number; tall: number; words: string[]; keyed?: Owner[]; shown?: (Owner | null)[]; fresh?: number; turn?: number };
export type PassShot = Shot & { cards: Cards[]; clue?: { x: number; y: number; size: number; say: string; n: number } };

const pick = (s: string, zh: boolean) => s.split("|")[zh ? 0 : 1] ?? s;

export async function drawPass(shot: PassShot, zh: boolean) {
  await draw(shot, zh);
  const stage = document.querySelector<HTMLElement>("#shot > div")!;
  const on = document.createElement("div");
  on.style.cssText = "position:absolute;inset:0";
  // (under the bubbles, which come last)
  stage.append(on);
  const root = createRoot(on);
  flushSync(() =>
    root.render(
      <>
        {shot.cards.map((d, k) => (
          <div key={k} className="psp-shot" style={{ position: "absolute", left: d.x - d.w / 2, top: d.y, width: d.w, rotate: `${d.turn ?? 0}deg` }}>
            <style>{`.psp-shot .psp-board{--row:${d.tall}px!important;width:100%;margin:0}.psp-shot .psp-grid{grid-template-columns:repeat(${d.cols},minmax(0,1fr))}.psp-shot .psp-win{opacity:1!important}`}</style>
            {/* (`over`: whoever has been found is still at the window) */}
            <Board own over={!!d.shown} words={d.words.map((w) => pick(w, zh))} shown={d.shown ?? d.words.map(() => null)} up={d.words.map((_, i) => !!d.shown?.[i])} zh={zh} keyed={d.keyed} first="red" />
          </div>
        ))}
        {shot.clue && (
          <div style={{ position: "absolute", left: shot.clue.x, top: shot.clue.y, translate: "-50% -50%", rotate: "-3deg", display: "flex", alignItems: "center", gap: shot.clue.size * 0.4, padding: `${shot.clue.size * 0.36}px ${shot.clue.size * 0.7}px`, borderRadius: 5, borderInline: "4px dashed rgba(14,12,34,.7)", background: "#fff6dd", color: "#0e0c22", font: `900 ${shot.clue.size}px/1.1 var(--font-display)`, boxShadow: "0 10px 26px rgba(8,6,20,.6)", whiteSpace: "nowrap" }}>
            {pick(shot.clue.say, zh)}
            <b style={{ display: "grid", placeItems: "center", width: shot.clue.size * 1.35, height: shot.clue.size * 1.35, borderRadius: "50%", background: "var(--gel-coral)", font: `900 ${shot.clue.size}px/1 var(--font-display)` }}>{shot.clue.n}</b>
          </div>
        )}
      </>,
    ),
  );
  await Promise.all([...on.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/** Both languages, as a mixed table has them; the middle row is the one a square cut out of the picture shows whole. */
const LIT = ["月亮", "Honey", "珍珠奶茶", "Ghost", "灯塔", "Lion", "雨伞", "Moustache", "钢琴", "Cactus", "暗门", "Pirate", "螃蟹", "Opera", "泡面"];
const AT_HOME: (Owner | null)[] = [null, null, "red", null, null, null, "civil", null, "killer", null, null, null, null, null, null];

/** What a chat shows with a link to the game: 1200 x 630, and all that matters in the square in the middle (x 285 to 915). */
export async function drawLink() {
  document.getElementById("shot")?.remove();
  const at = Object.assign(document.createElement("div"), { id: "shot" });
  at.style.cssText = "position:fixed;left:0;top:0;width:1200px;height:630px;overflow:hidden;z-index:99999;isolation:isolate;background:var(--color-bg);color:var(--color-text)";
  document.body.append(at);
  const root = createRoot(at);
  flushSync(() =>
    root.render(
      <div className="psp-tv psp-link" style={{ position: "absolute", inset: 0 }}>
        <style>{`
          .psp-link .psp-night { position: absolute; }
          .psp-link .psp-night::before { right: auto; bottom: 34px; left: -60px; width: 1320px; height: 391px; opacity: 0.8; }
          .psp-link .psp-night::after { left: 0; height: 74px; }
          .psp-link .psp-rain { animation: none; opacity: 0.62; }
          .psp-link .psp-board { --row: 116px !important; position: absolute; left: 262px; top: 206px; width: 676px; padding: 18px 16px; }
          .psp-link .psp-board::before { content: ""; inset: 0 -14px -40px; border-radius: 10px 10px 0 0; box-shadow: 0 -12px 0 0 var(--frame), 0 0 90px 6px color-mix(in oklab, var(--gel-honey) 34%, transparent); }
          .psp-link .psp-win { opacity: 1 !important; }
          .psp-link .psp-board .psp-win .psp-word { --most: 44px; }
          .psp-link .psp-board .psp-win .psp-word.is-plate { --most: 25px; }
          .psp-link h1 { position: absolute; top: 22px; right: 0; left: 0; z-index: 3; margin: 0; font: 900 104px/1.08 var(--font-text); letter-spacing: 0.04em; text-indent: 0.04em; text-align: center; color: #fff6dd; text-shadow: 0 0 10px #ff7350, 0 0 34px #ff7350, 0 6px 22px var(--color-bg); }
          .psp-link h1 small { display: block; margin-top: 2px; font: 800 40px/1.1 var(--font-display); letter-spacing: 0; text-indent: 0; color: #ffb39f; }
          .psp-link .is-tape { position: absolute; left: 14px; top: 262px; z-index: 4; rotate: -7deg; scale: 0.8; transform-origin: 0 0; }
          .psp-link .is-tape * { animation: none !important; }
          .psp-link .is-tape .psp-clue { animation: none; box-shadow: 0 14px 30px rgba(8, 6, 20, 0.6); }
          .psp-link .is-down { position: absolute; z-index: 4; left: 944px; top: 196px; width: 250px; rotate: 7deg; filter: drop-shadow(0 14px 18px rgba(8, 6, 20, 0.5)); }
          .psp-link .is-down img { display: block; }
          .psp-link .is-down img + img { width: 132px; margin: -66px auto 0; }
          .psp-link .is-van { position: absolute; z-index: 4; bottom: 14px; width: 214px; }
          .psp-link .is-us { position: absolute; right: 34px; top: 30px; font: 700 24px/1 var(--font-text); letter-spacing: 0.03em; opacity: 0.86; }
        `}</style>
        <Night />
        <h1 lang="zh-CN">
          接头暗号
          <small lang="en">Passphrase</small>
        </h1>
        <Board own over words={LIT} shown={AT_HOME} up={AT_HOME.map(Boolean)} zh first="red" />
        <div className="is-tape">
          <Clue turn={{ team: "red", word: "海边", n: 3, hits: [] }} zh />
        </div>
        <span className="is-down">
          <img src={art("chute-blue")} alt="" width={250} />
          <img src={art("blue2")} alt="" />
        </span>
        <img className="is-van" style={{ left: 28 }} src={art("van-red")} alt="" />
        <img className="is-van" style={{ right: 22 }} src={art("van-blue")} alt="" />
        <b className="is-us">changle.ca</b>
      </div>,
    ),
  );
  await Promise.all([...at.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
