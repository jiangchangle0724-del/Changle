/**
 * What stands on the stage in the pictures of 追着镜头跑 (shot_how.py): the players doing the game's own poses on a phone, and
 * its 团子 (public/art/v1/shot). The stage and the people are 额头便利贴's (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Poser } from "../../src/party/shot/Poser";
import type { Hat } from "../../src/shared/looks";
import { draw, type Shot } from "./postit_stage";

type Thing = { pic: string; x: number; y: number; w: number; turn?: number };
export type ShotShot = Shot & { sheet?: { x: number; y: number; w: number; h: number; poses: { pose: number; c: number; h?: Hat }[]; pick?: number }; things?: Thing[]; said?: { zh: string; en: string; x: number; y: number; size: number; gel: string }[]; dashes?: { x: number; y: number; w: number }[] };

export async function drawShot(shot: ShotShot, zh: boolean) {
  await draw(shot, zh);
  const stage = document.querySelector<HTMLElement>("#shot > div")!;
  const on = document.createElement("div");
  on.style.cssText = "position:absolute;inset:0";
  stage.append(on);
  const s = shot.sheet;
  flushSync(() =>
    createRoot(on).render(
      <>
        {s && (
          <div style={{ position: "absolute", left: s.x - s.w / 2, top: s.y, width: s.w, height: s.h, display: "grid", gridTemplateColumns: `repeat(${s.poses.length}, minmax(0, 1fr))`, gap: 8, padding: 10, boxSizing: "border-box", borderRadius: 20, border: "5px solid var(--color-text)", background: "var(--color-bg)", color: "var(--gel-cyan)" }}>
            {s.poses.map((p, i) => (
              <span key={i} style={{ display: "grid", placeItems: "center", borderRadius: 12, background: `color-mix(in oklab, ${i === s.pick ? "var(--gel-amber)" : "var(--gel-cyan)"} 24%, var(--color-bg))`, color: i === s.pick ? "var(--gel-amber)" : undefined }}>
                <span style={{ width: s.h - 40, margin: "0 -30px" }}>
                  <Poser pose={p.pose} who={{ id: `${i}`, name: "", c: p.c, h: p.h }} />
                </span>
              </span>
            ))}
          </div>
        )}
        {shot.dashes?.map((d, i) => <i key={i} style={{ position: "absolute", left: d.x, top: d.y, width: d.w, height: 6, borderRadius: 3, background: "var(--gel-cyan)" }} />)}
        {shot.things?.map((x, i) => (
          <img key={i} src={x.pic} alt="" style={{ position: "absolute", left: x.x - x.w / 2, top: x.y - x.w / 2, width: x.w, height: x.w, objectFit: "contain", rotate: `${x.turn ?? 0}deg` }} />
        ))}
        {shot.said?.map((x) => (
          <b key={x.en} style={{ position: "absolute", left: x.x, top: x.y, translate: "-50% -50%", padding: ".1em .6em", borderRadius: "1em", background: `var(--gel-${x.gel})`, color: "var(--color-bg)", font: `900 ${x.size}px/1.4 var(--font-display)`, whiteSpace: "nowrap" }}>{zh ? x.zh : x.en}</b>
        ))}
      </>,
    ),
  );
  await Promise.all([...on.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
