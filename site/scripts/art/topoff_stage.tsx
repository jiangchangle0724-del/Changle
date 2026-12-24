/**
 * What stands on the stage in the pictures of 顶住了 (topoff_how.py): the game's own 团子 with its glass
 * (public/art/v1/topoff) and its two tubs. The stage and the people are 额头便利贴's (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Tubs } from "../../src/party/topoff/Tubs";
import "../../src/party/topoff/topoff.css";
import { draw, type Shot } from "./postit_stage";

type Thing = { pic: string; x: number; y: number; w: number; turn?: number; dark?: number };
export type TopoffShot = Shot & { things: Thing[]; tubs?: { x: number; y: number; w: number; pink: number; mint: number }; up?: { x: number; y: number; size: number } };

export async function drawTopoff(shot: TopoffShot, zh: boolean) {
  await draw(shot, zh);
  const stage = document.querySelector<HTMLElement>("#shot > div")!;
  const on = document.createElement("div");
  on.style.cssText = "position:absolute;inset:0";
  stage.append(on);
  const t = shot.tubs;
  flushSync(() =>
    createRoot(on).render(
      <>
        <style>{`.tio-shot .tio-tub > :is(b, span){display:none}.tio-shot .tio-tub > svg{width:100%}.tio-shot *{animation:none!important;transition:none!important}`}</style>
        {t && (
          <div className="tio-shot" style={{ position: "absolute", left: t.x - t.w / 2, top: t.y, width: t.w }}>
            <Tubs zh={zh} ml={{ pink: t.pink, mint: t.mint }} most={100} pouring={["mint"]} win="mint" />
          </div>
        )}
        {shot.things.map((x, i) => (
          <img key={i} src={x.pic} alt="" style={{ position: "absolute", left: x.x - x.w / 2, top: x.y - x.w / 2, width: x.w, height: x.w, objectFit: "contain", rotate: `${x.turn ?? 0}deg`, filter: `brightness(${1 - (x.dark ?? 0)}) drop-shadow(0 10px 12px rgba(8,6,20,.6))` }} />
        ))}
        {shot.up && (
          <b style={{ position: "absolute", left: shot.up.x, top: shot.up.y, translate: "-50% -50%", rotate: "-8deg", padding: "0 .5em", borderRadius: 99, background: "var(--gel-lemon)", color: "var(--color-bg)", font: `900 ${shot.up.size}px/1.5 var(--font-display)` }}>{zh ? "起！" : "Up!"}</b>
        )}
      </>,
    ),
  );
  await Promise.all([...on.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
