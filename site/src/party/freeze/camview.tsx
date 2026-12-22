import { SwitchCamera, UserX } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { haptic } from "../../lib/sfx";
import { useStore } from "../../store";
import { freezeCamera, WECHAT, type CamStatus, type FreezeCamera } from "./camera";
import type { Sign } from "./club/ClubStage";
import { clubNoise, woodWave } from "./club/noise";
import { PosePic } from "./poses";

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
    /** it can't judge, and why is on the screen: the button tries again */
    down: camDown(cam.status),
    /** while it's loading: how much of the judge is here, 0 to 1 */
    coming: cam.coming,
    /** somebody is in the picture */
    here: cam.here,
    moved: cam.moved,
    held: cam.held,
    /** turn it on (best inside a tap); `facing`: which one first (the page keeps the one it was last switched to) */
    start: (facing?: "user" | "environment") => {
      const c = get();
      c.word = lang === "zh" ? "动了" : "moved";
      if (c.status === "off" || camDown(c.status)) void c.start(c.switched ? c.facing : facing);
    },
    stop: () => cam.stop(),
  };
}

/** it tried and can't */
export const camDown = (status: CamStatus) => status === "denied" || status === "noCamera" || status === "failed" || status === "lost";

/** Why the camera isn't judging, in words (null when it is). `coming`: how much of the judge has arrived, once the camera is on. */
export function camTrouble(status: CamStatus, zh: boolean, coming: number | null = null): string | null {
  if (WECHAT && (status === "denied" || status === "noCamera")) {
    const iphone = /iPhone|iPad/.test(navigator.userAgent);
    return zh
      ? `微信里开不了摄像头：点右上角「···」，选「${iphone ? "在 Safari 中打开" : "在浏览器打开"}」`
      : `WeChat can't open the camera: tap ··· at the top right, then ${iphone ? "Open in Safari" : "Open in Browser"}`;
  }
  switch (status) {
    case "loading":
      if (coming !== null) return zh ? `裁判在路上 ${Math.floor(coming * 100)}%` : `The judge is on its way: ${Math.floor(coming * 100)}%`;
      return zh ? "摄像头准备中……" : "Getting the camera ready…";
    case "denied":
      return zh ? "没拿到摄像头权限：在浏览器里允许，或者换 Safari、Chrome 打开，再点一次" : "No camera permission: allow it in the browser, or open this page in Safari or Chrome, then try again";
    case "noCamera":
      return zh ? "这部手机找不到摄像头" : "No camera found on this phone";
    case "lost":
      return zh ? "裁判没请来：网络太慢或者断了，再点一次" : "The judge didn't arrive: the connection is slow or gone. Try again";
    case "failed":
      return zh ? "这部手机认不出画面里的人，大家自己看谁动了" : "This phone can't make people out. Judge by eye";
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
      if (!cam.here) return later(turn, 500);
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

/** What the club's wall would say, in a corner of the mirror: the pose to strike, slow motion, gotcha. Lit while they dance; carved, once it's all wood. */
function CornerSign({ sign, wood }: { sign: Sign; wood: boolean }) {
  return (
    <span className={`fz-corner ${wood ? "is-wood" : ""}`} aria-hidden="true" key={`${sign.word}-${wood}`}>
      {sign.pose !== undefined && <PosePic pose={sign.pose} />}
      <strong>{sign.word}</strong>
      {sign.sub && <small>{sign.sub}</small>}
    </span>
  );
}

/**
 * The camera's picture in the club's place: everyone it sees with a glowing edge while it's being set
 * up, the room under the club's lights while they dance, wood through the hold, then the photo of its
 * end with whoever moved boxed in red. The picture stays on this phone.
 */
export function CamView({ cam, status, here, sign, wood = false }: { cam: FreezeCamera; status: CamStatus; here: boolean; /** what to say in its corner, if anything, and whether it's cut in wood by now */ sign?: Sign | null; wood?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current && cam.view.parentElement !== box.current) box.current.prepend(cam.view);
  }, [cam]);
  const trouble = camTrouble(status, zh, cam.coming);
  return (
    <div className="fz-cam" ref={box}>
      {/* (in the picture's own frame, whatever its shape) */}
      {createPortal(
        <>
          {trouble ? (
            <span className="fz-chip fz-cam-note tabular" style={{ ["--come" as string]: cam.coming ?? 0 } as CSSProperties}>
              {trouble}
            </span>
          ) : (
            status === "on" &&
            (here ? (
              sign && <CornerSign sign={sign} wood={wood} />
            ) : (
              <span className="fz-chip fz-cam-nobody">
                <UserX size={16} aria-hidden="true" />
                {zh ? "没看到人" : "Nobody in view"}
              </span>
            ))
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
