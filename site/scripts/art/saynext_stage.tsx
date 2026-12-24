/**
 * What stands on the stage in the pictures of 接得上 (saynext_how.py): the game's own card with its fuse, a hand and
 * the 团子 it went off on (public/art/v1/saynext). The stage and the people are 额头便利贴's (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Fuse } from "../../src/party/saynext/Fuse";
import { draw, type Shot } from "./postit_stage";

type Said = { zh: string; en: string; x: number; y: number; size: number; side: "left" | "right" };
export type SaynextShot = Shot & { card?: { x: number; y: number; w: number; left: number; side: "left" | "right"; zh: string; en: string }; things?: { pic: string; x: number; y: number; w: number; turn?: number }[]; said?: Said[]; go?: { x: number; y: number; w: number } };

export async function drawSaynext(shot: SaynextShot, zh: boolean) {
  await draw(shot, zh);
  const stage = document.querySelector<HTMLElement>("#shot > div")!;
  const on = document.createElement("div");
  on.style.cssText = "position:absolute;inset:0";
  stage.append(on);
  const c = shot.card;
  flushSync(() =>
    createRoot(on).render(
      <>
        {c && (
          <div style={{ position: "absolute", left: c.x - c.w / 2, top: c.y, width: c.w }}>
            <Fuse burning={{ span: 1, left: c.left }} side={c.side}>
              <strong style={{ font: `900 ${c.w * (zh ? 0.19 : 0.15)}px/1.1 var(--font-display)`, color: "var(--color-text)" }}>{zh ? c.zh : c.en}</strong>
            </Fuse>
          </div>
        )}
        {shot.go && (
          <svg viewBox="0 0 100 40" style={{ position: "absolute", left: shot.go.x - shot.go.w / 2, top: shot.go.y, width: shot.go.w }}>
            <path d="M6 32Q48-6 84 22M84 22 70 20M84 22 82 7" fill="none" stroke="var(--gel-lemon)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {shot.things?.map((x, i) => (
          <img key={i} src={x.pic} alt="" style={{ position: "absolute", left: x.x - x.w / 2, top: x.y - x.w / 2, width: x.w, height: x.w, objectFit: "contain", rotate: `${x.turn ?? 0}deg` }} />
        ))}
        {shot.said?.map((s) => (
          <b key={s.en} data-side={s.side} style={{ position: "absolute", left: s.x, top: s.y, translate: "-50% -50%", padding: ".1em .6em", borderRadius: "1em", background: "var(--sn)", color: "var(--color-bg)", font: `900 ${s.size}px/1.4 var(--font-display)`, whiteSpace: "nowrap" }}>{zh ? s.zh : s.en}</b>
        ))}
      </>,
    ),
  );
  await Promise.all([...on.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
