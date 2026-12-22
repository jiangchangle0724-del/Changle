import { useEffect, useRef, useState } from "react";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import "./scan.css";

type Say = { zh: string; en: string };
type State = "starting" | "looking" | "asking" | "denied" | "nocamera" | "no";

const WORDS: Record<Exclude<State, "looking" | "no">, Say> = {
  starting: { zh: "正在打开相机", en: "Opening the camera" },
  asking: { zh: "扫到了", en: "Got it" },
  denied: {
    zh: "相机没打开。在浏览器设置里允许 changle.ca 用相机，或者输入桌号。",
    en: "The camera is blocked. Allow changle.ca to use it in the browser's settings, or type the code.",
  },
  nocamera: { zh: "这台设备没有能用的相机。用手机扫，或者输入桌号。", en: "No camera to use here. Scan with a phone, or type the code." },
};

/**
 * The camera, looking for a QR code in the middle of its picture (the square the frame shows) a few times
 * a second. `onText` is told what a code says, and answers whether that was it: true, and the camera
 * stops; or why not, said for a moment before it looks on. It also stops when it is no longer `on`, or gone.
 * The decoder (qr, 17 KB) downloads with it.
 */
export function Viewfinder({ on = true, looking, onText, onBlocked }: { on?: boolean; looking: Say; onText: (text: string) => true | Say | Promise<true | Say>; onBlocked?: (blocked: boolean) => void }) {
  const { lang } = useStore();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>("starting");
  const [why, setWhy] = useState<Say>(looking);
  const [mirror, setMirror] = useState(false);
  const tell = useRef(onText);
  tell.current = onText;

  useEffect(() => {
    const player = video.current;
    if (!on || !player) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    let calm = 0;
    const decoder = import("qr/decode.js");
    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(calm);
      stream?.getTracks().forEach((t) => t.stop());
      player.srcObject = null;
    };
    setState("starting");
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState("nocamera");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (e) {
        if (stopped) return;
        const name = (e as { name?: string } | null)?.name;
        return setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "nocamera");
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      // a laptop's camera faces you: its picture is shown mirrored, as a mirror would (the frames read stay as they are)
      setMirror(stream.getVideoTracks()[0]?.getSettings().facingMode === "user");
      player.muted = true;
      player.srcObject = stream;
      await player.play().catch(() => {});
      let decodeQR: (typeof import("qr/decode.js"))["default"];
      try {
        decodeQR = (await decoder).default;
      } catch {
        return !stopped && setState("nocamera");
      }
      if (stopped) return;
      setState("looking");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const look = async () => {
        if (stopped || !ctx) return;
        const w = player.videoWidth;
        const h = player.videoHeight;
        if (player.readyState >= 2 && w && h) {
          // the square in the middle, as the frame shows it, at most 640 across: quick to read
          const s = Math.min(w, h);
          const n = Math.min(s, 640);
          canvas.width = n;
          canvas.height = n;
          ctx.drawImage(player, (w - s) / 2, (h - s) / 2, s, s, 0, 0, n, n);
          let text: string | null = null;
          try {
            text = decodeQR(ctx.getImageData(0, 0, n, n));
          } catch {
            // no code in this picture: the next one
          }
          if (text !== null) {
            const answer = tell.current(text);
            if (answer instanceof Promise) setState("asking");
            const said = await answer;
            if (stopped) return;
            if (said === true) {
              haptic(20);
              return stop();
            }
            setWhy(said);
            setState("no");
            window.clearTimeout(calm);
            calm = window.setTimeout(() => !stopped && setState("looking"), 2500);
          }
        }
        timer = window.setTimeout(() => void look(), 150);
      };
      void look();
    })();
    return stop;
  }, [on]);

  const blocked = state === "denied" || state === "nocamera";
  useEffect(() => onBlocked?.(blocked), [blocked, onBlocked]);
  const line = state === "looking" ? looking : state === "no" ? why : WORDS[state];
  return (
    <>
      <div className={`scan-view${blocked ? " is-off" : ""}`} data-got={state === "asking" || undefined}>
        <video ref={video} className={mirror ? "is-mirrored" : undefined} playsInline muted aria-hidden="true" />
        <span className="scan-frame" aria-hidden="true" />
      </div>
      <p className={`scan-status${state === "no" || blocked ? " is-warn" : ""}`} role="status">
        {line[lang]}
      </p>
    </>
  );
}
