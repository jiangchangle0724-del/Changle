/**
 * What stands on the stage in the pictures of 接头暗号 (passphrase_how.py) besides its people: a piece of the game's own
 * building (party/passphrase/Board.tsx), and the clue as a strip off the telegraph. The stage, the people and the bubbles are
 * 额头便利贴's (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Board } from "../../src/party/passphrase/Board";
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
