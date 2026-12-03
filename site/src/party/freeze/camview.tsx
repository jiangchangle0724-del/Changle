import { Camera, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStore } from "../../store";
import { FreezeCamera, type CamStatus } from "./camera";

/** The judge's camera (one per game), and what it's showing; it stops when the game goes. */
export function useFreezeCam() {
  const ref = useRef<FreezeCamera | null>(null);
  const [, setTick] = useState(0);
  const { lang } = useStore();
  const get = () => {
    if (!ref.current) {
      ref.current = new FreezeCamera();
      ref.current.on(() => setTick((n) => n + 1));
    }
    return ref.current;
  };
  useEffect(() => {
    if (ref.current) ref.current.word = lang === "zh" ? "动了" : "moved";
  });
  useEffect(() => () => ref.current?.stop(), []);
  const cam = ref.current;
  return {
    /** the camera, made on first use */
    get,
    status: (cam?.status ?? "off") as CamStatus,
    people: cam?.seen.length ?? 0,
    moved: cam?.moved ?? 0,
    held: cam?.held ?? false,
    /** turn it on (best inside a tap) */
    start: () => {
      const c = get();
      c.word = lang === "zh" ? "动了" : "moved";
      if (c.status === "off" || c.status === "denied" || c.status === "noCamera" || c.status === "failed") void c.start();
    },
    stop: () => ref.current?.stop(),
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
 * The camera's picture: small in the corner while they dance (so the judge can aim it at the floor),
 * big through the hold with a box on everyone it sees, then the photo of the end of the hold with
 * whoever moved boxed in red. The picture stays on this phone.
 */
export function CamPanel({ cam, big, status, people, moved, held, word }: { cam: FreezeCamera; big: boolean; status: CamStatus; people: number; moved: number; held: boolean; word?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current && cam.view.parentElement !== box.current) box.current.prepend(cam.view);
  }, [cam]);
  const trouble = camTrouble(status, zh);
  return (
    <div className={`fz-cam ${big ? "is-big" : "is-mini"}`} ref={box}>
      {big && word && <span className="fz-cam-word">{word}</span>}
      {trouble ? (
        <span className="fz-cam-note">{trouble}</span>
      ) : (
        status === "on" && (
          <span className="fz-cam-chips">
            <span className="fz-chip tabular">
              <Camera size={13} aria-hidden="true" />
              {big ? (zh ? `看到 ${people} 人` : `${people} in view`) : people}
            </span>
            {big && held && <span className={`fz-chip tabular ${moved ? "is-moved" : ""}`}>{moved ? (zh ? `红框：${moved} 人动了` : `Red: ${moved} moved`) : zh ? "没看到谁动" : "Nobody seen moving"}</span>}
          </span>
        )
      )}
      {big && status === "on" && (
        <button type="button" className="fz-cam-flip" aria-label={zh ? "换前后摄像头" : "Switch camera"} onClick={() => void cam.flip()}>
          <RefreshCw size={18} />
        </button>
      )}
    </div>
  );
}
