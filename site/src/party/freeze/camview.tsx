import { SwitchCamera, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "../../lib/sfx";
import { useStore } from "../../store";
import { freezeCamera, type CamStatus, type FreezeCamera } from "./camera";
import { clubNoise, woodWave } from "./club/noise";

/** The judge's camera (the page's one), and what it's showing; it stops when the game's screen goes. */
export function useFreezeCam() {
  const [cam] = useState(freezeCamera);
  const [, setTick] = useState(0);
  const { lang } = useStore();
  const get = () => cam;
  useEffect(() => cam.on(() => setTick((n) => n + 1)), [cam]);
  useEffect(() => {
    cam.word = lang === "zh" ? "动了" : "moved";
    // someone comes out of the wood: a crack, in the middle of everyone's silence
    cam.onCatch = () => {
      clubNoise("burst");
      haptic(120);
    };
  });
  // the camera rests once no screen uses it (a moment later: React may mount a screen twice)
  useEffect(() => {
    cam.users++;
    return () => {
      cam.users--;
      window.setTimeout(() => {
        if (!cam.users) cam.stop();
      }, 0);
    };
  }, [cam]);
  return {
    /** the camera */
    get,
    status: cam.status as CamStatus,
    people: cam.seen.length,
    moved: cam.moved,
    held: cam.held,
    /** turn it on (best inside a tap); `facing`: which one first (the page keeps the one it was last switched to) */
    start: (facing?: "user" | "environment") => {
      const c = get();
      c.word = lang === "zh" ? "动了" : "moved";
      if (c.status === "off" || c.status === "denied" || c.status === "noCamera" || c.status === "failed") void c.start(c.switched ? c.facing : facing);
    },
    stop: () => cam.stop(),
  };
}

/** Why the camera isn't judging, in words (null when it is). */
export function camTrouble(status: CamStatus, zh: boolean): string | null {
  switch (status) {
    case "loading":
      return zh ? "摄像头准备中……" : "Getting the camera ready…";
    case "denied":
      return zh ? "没拿到摄像头权限：在浏览器设置里允许，或者关掉摄像头裁判" : "No camera permission: allow it in the browser settings, or turn the camera judge off";
    case "noCamera":
      return zh ? "这部手机找不到摄像头" : "No camera found on this phone";
    case "failed":
      return zh ? "这部手机跑不动姿势模型，靠裁判自己看" : "This phone can't run the pose model. Judge by eye";
    default:
      return null;
  }
}

/**
 * Before the game the mirror shows what it does: every few seconds, once someone is in the picture, it
 * all turns to wood, and whoever moves comes out of it. `on`: nobody is playing yet.
 */
export function useMirrorDemo(cam: FreezeCamera, on: boolean) {
  useEffect(() => {
    if (!on) return;
    let id = 0;
    let turns = 0;
    const later = (f: () => void, ms: number) => {
      id = window.setTimeout(f, ms);
    };
    const look = () => {
      cam.live();
      later(turn, 4200);
    };
    const turn = () => {
      if (!cam.seen.length) return later(turn, 500);
      cam.freeze();
      if (turns++ < 2) woodWave();
      later(() => {
        cam.arm();
        later(look, 3000);
      }, 950);
    };
    later(turn, 1800);
    return () => window.clearTimeout(id);
  }, [cam, on]);
}

/**
 * The camera's picture in the club's place: the room under the club's lights while they dance, wood
 * through the hold, then the photo of its end with whoever moved boxed in red. The picture stays on
 * this phone.
 */
export function CamView({ cam, status, people, moved, held }: { cam: FreezeCamera; status: CamStatus; people: number; moved: number; held: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current && cam.view.parentElement !== box.current) box.current.prepend(cam.view);
  }, [cam]);
  const trouble = camTrouble(status, zh);
  return (
    <div className="fz-cam" ref={box}>
      {/* (in the picture's own frame, whatever its shape) */}
      {createPortal(
        <>
          {trouble ? (
            <span className="fz-chip fz-cam-note">{trouble}</span>
          ) : (
            status === "on" && (
              <span className="fz-cam-chips">
                <span className="fz-chip tabular">
                  <Users size={15} aria-hidden="true" />
                  {zh ? `看到 ${people} 人` : `${people} in view`}
                </span>
                {held && <span className={`fz-chip tabular ${moved ? "is-moved" : ""}`}>{moved ? (zh ? `红框：${moved} 人动了` : `Red: ${moved} moved`) : zh ? "没看到谁动" : "Nobody seen moving"}</span>}
              </span>
            )
          )}
          {status === "on" && (
            <button type="button" className="fz-cam-flip" aria-label={zh ? "换前后摄像头" : "Switch camera"} onClick={() => void cam.flip()}>
              <SwitchCamera size={20} aria-hidden="true" />
            </button>
          )}
        </>,
        cam.view,
      )}
    </div>
  );
}
