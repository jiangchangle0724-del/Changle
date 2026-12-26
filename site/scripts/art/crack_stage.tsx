/**
 * What stands on the stage in the pictures of 憋住别笑 (crack_how.py) besides its people: the game's own dumplings
 * (public/art/v1/crack), and what the screen tells the audience to do. The stage and the people are 额头便利贴's
 * (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { draw, type Shot } from "./postit_stage";

type Thing = { pic: string; x: number; y: number; w: number };
export type CrackShot = Shot & { things: Thing[]; says?: { zh: string; en: string; x: number; y: number; w: number } };

export async function drawCrack(shot: CrackShot, zh: boolean) {
  await draw(shot, zh);
  const stage = document.querySelector<HTMLElement>("#shot > div")!;
  const on = document.createElement("div");
  on.style.cssText = "position:absolute;inset:0";
  stage.append(on);
  const s = shot.says;
  flushSync(() =>
    createRoot(on).render(
      <>
        {shot.things.map((t, i) => (
          <img key={i} src={t.pic} alt="" style={{ position: "absolute", left: t.x - t.w / 2, top: t.y - t.w / 2, width: t.w, height: t.w, objectFit: "contain", filter: "drop-shadow(0 10px 12px rgba(8,6,20,.6))" }} />
        ))}
        {s && (
          <p style={{ position: "absolute", left: s.x, top: s.y, translate: "-50% -50%", width: "max-content", maxWidth: s.w, margin: 0, padding: "8px 16px", borderRadius: 16, background: "var(--gel-lemon)", color: "var(--color-bg)", font: `900 ${zh ? 20 : 17}px / 1.25 var(--font-display)`, textAlign: "center" }}>{zh ? s.zh : s.en}</p>
        )}
      </>,
    ),
  );
  await Promise.all([...on.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
