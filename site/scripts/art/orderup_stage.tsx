/**
 * What stands on the stage in the pictures of 暗号上菜 (orderup_how.py) besides its people: the game's own dishes
 * (party/orderup/Board.tsx) on a tablecloth, and the clue as a ticket. The stage, the people and the bubbles are
 * 额头便利贴's (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Board } from "../../src/party/orderup/Board";
import type { Owner } from "../../src/shared/orderup/rules";
import { draw, type Shot } from "./postit_stage";

export type Dishes = { x: number; y: number; w: number; cols: number; tall: number; words: string[]; keyed?: Owner[]; shown?: (Owner | null)[]; fresh?: number; turn?: number };
export type OrderShot = Shot & { dishes: Dishes[]; clue?: { x: number; y: number; size: number; say: string; n: number } };

const pick = (s: string, zh: boolean) => s.split("|")[zh ? 0 : 1] ?? s;

export async function drawOrder(shot: OrderShot, zh: boolean) {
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
        {shot.dishes.map((d, k) => (
          <div key={k} className="ou-shot" style={{ position: "absolute", left: d.x - d.w / 2, top: d.y, width: d.w, rotate: `${d.turn ?? 0}deg` }}>
            <style>{`.ou-shot .ou-grid{grid-template-columns:repeat(${d.cols},minmax(0,1fr));gap:7px}.ou-shot .ou-dish{height:${d.tall}px;background-color:#241c4d}.ou-shot .ou-dish[data-owner]{background:color-mix(in oklab,var(--ou) 40%,#17112f)}.ou-shot .ou-dish{opacity:1!important}.ou-shot .ou-flood{animation:none;transform:scale(3.4);opacity:.7}.ou-shot .ou-plate{inset:0 0 16px}`}</style>
            <Board words={d.words.map((w) => pick(w, zh))} shown={d.shown ?? d.words.map(() => null)} up={d.words.map((_, i) => !!d.shown?.[i])} lang={zh ? "zh" : "en"} zh={zh} keyed={d.keyed} fresh={null} />
          </div>
        ))}
        {shot.clue && (
          <div style={{ position: "absolute", left: shot.clue.x, top: shot.clue.y, translate: "-50% -50%", rotate: "-3deg", display: "flex", alignItems: "center", gap: shot.clue.size * 0.4, padding: `${shot.clue.size * 0.36}px ${shot.clue.size * 0.7}px`, borderRadius: shot.clue.size * 0.7, background: "#fffdf4", color: "#0e0c22", font: `900 ${shot.clue.size}px/1.1 var(--font-display)`, boxShadow: "0 10px 26px rgba(8,6,20,.6)", whiteSpace: "nowrap" }}>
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
