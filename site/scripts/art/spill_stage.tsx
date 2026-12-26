/**
 * What stands on the stage in the pictures of 端稳了 (spill_how.py) besides its people: the game's own bowls
 * (public/art/v1/spill), and the two fires as the phone says them. The stage and the people are 额头便利贴's
 * (postit_stage.tsx).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { GearSign } from "../../src/party/spill/Parts";
import type { Gear } from "../../src/shared/spill/rules";
import { draw, type Shot } from "./postit_stage";

type Thing = { pic: string; x: number; y: number; w: number; turn?: number; dark?: number };
type Fire = { gear: Gear; x: number; y: number; size: number; w: number };
export type SpillShot = Shot & { things: Thing[]; fires?: Fire[] };

export async function drawSpill(shot: SpillShot, zh: boolean) {
  await draw(shot, zh);
  const stage = document.querySelector<HTMLElement>("#shot > div")!;
  const on = document.createElement("div");
  on.style.cssText = "position:absolute;inset:0";
  stage.append(on);
  flushSync(() =>
    createRoot(on).render(
      <>
        <style>{`.sp-shot .sp-gear{min-height:0;gap:6px}.sp-shot .sp-gear b{font-size:inherit;animation:none}.sp-shot .sp-gear span{display:none}`}</style>
        {shot.fires?.map((f) => (
          <div key={f.gear} style={{ position: "absolute", left: f.x - f.w / 2, top: 0, width: f.w, height: "100%", background: `radial-gradient(60% 70% at 50% 60%, color-mix(in oklab, var(${f.gear === "slow" ? "--gel-cyan" : "--gel-coral"}) 62%, transparent), transparent)` }} />
        ))}
        {shot.things.map((t, i) => (
          <img key={i} src={t.pic} alt="" style={{ position: "absolute", left: t.x - t.w / 2, top: t.y - t.w / 2, width: t.w, height: t.w, objectFit: "contain", rotate: `${t.turn ?? 0}deg`, filter: `brightness(${1 - (t.dark ?? 0)}) drop-shadow(0 10px 12px rgba(8,6,20,.6))` }} />
        ))}
        {shot.fires?.map((f) => (
          <div key={f.gear} className="sp-shot" style={{ position: "absolute", left: f.x, top: f.y, translate: "-50% -50%", fontSize: f.size }}>
            <GearSign beat={{ gear: f.gear, soon: null, count: 0 }} zh={zh} />
          </div>
        ))}
      </>,
    ),
  );
  await Promise.all([...on.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
