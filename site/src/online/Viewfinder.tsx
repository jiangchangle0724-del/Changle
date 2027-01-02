import { useEffect, useRef, useState, type CSSProperties } from "react";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import { litStep, look, nearest, ownZoom, PAD, pinches, share, STEPS, times, type Own } from "./lens";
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

/** said after what to look for, where there are fingers to do it with */
const FAR: Say = { zh: "离得远，双指放大", en: "Far away? Pinch to zoom" };
/** (a sharper picture than the screen needs: a code across the room is only a few of its dots wide) */
const PICTURE = { width: { ideal: 1920 }, height: { ideal: 1080 } };

/**
 * The camera, looking for a QR code in its picture (the square on the screen) a few times a second.
 * `onText` is told what a code says, and answers whether that was it: true, and the camera stops; or
 * why not, said for a moment before it looks on. It also stops when it is no longer `on`, or gone.
 * Two fingers on the picture bring the camera nearer, and never the page; so do the three steps on it (lens.ts).
 * The decoder (qr, 17 KB) downloads with it.
 */
export function Viewfinder({ on = true, looking, onText, onBlocked }: { on?: boolean; looking: Say; onText: (text: string) => true | Say | Promise<true | Say>; onBlocked?: (blocked: boolean) => void }) {
  const { lang } = useStore();
  const view = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>("starting");
  const [why, setWhy] = useState<Say>(looking);
  const [mirror, setMirror] = useState(false);
  const tell = useRef(onText);
  tell.current = onText;
  /** how many times nearer than the camera stands by itself; `most`, as near as it goes; `cut`, what of that isn't the camera's own doing */
  const [zoom, setZoom] = useState(1);
  const [cut, setCut] = useState(1);
  const near = useRef({ zoom: 1, most: 1, cut: 1, own: null as Own | null, track: null as MediaStreamTrack | null, busy: false });
  /** the camera's own zoom, moved to where it should be: one step at a time, always the latest */
  const bring = async () => {
    const n = near.current;
    const { lens, cut } = share(n.zoom, n.own);
    n.cut = cut;
    setCut(cut);
    if (lens === null || !n.track || n.busy) return;
    const track = n.track;
    n.busy = true;
    // (what was asked for before no longer counts, so its size is asked for again with it; older Chromes won't have the two in one)
    const asked = { advanced: [{ zoom: lens } as MediaTrackConstraintSet] };
    const went = await track.applyConstraints({ ...PICTURE, ...asked }).catch(() => track.applyConstraints(asked)).then(() => true, () => false);
    n.busy = false;
    if (n.track !== track) return;
    // (it says it can and then won't: its picture is cut instead)
    if (!went) n.own = null;
    if (!went || share(n.zoom, n.own).lens !== lens) void bring();
  };
  const zoomTo = (to: number) => {
    const n = near.current;
    n.zoom = Math.max(1, Math.min(n.most, to));
    setZoom(n.zoom);
    void bring();
  };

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
      near.current.track = null;
      window.clearTimeout(timer);
      window.clearTimeout(calm);
      stream?.getTracks().forEach((t) => t.stop());
      player.srcObject = null;
    };
    setState("starting");
    near.current = { zoom: 1, most: 1, cut: 1, own: null, track: null, busy: false };
    setZoom(1);
    setCut(1);
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState("nocamera");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, ...PICTURE },
          audio: false,
        });
      } catch (e) {
        if (stopped) return;
        const name = (e as { name?: string } | null)?.name;
        return setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "nocamera");
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      // a laptop's camera faces you: its picture is shown mirrored, as a mirror would (the frames read stay as they are)
      const track = stream.getVideoTracks()[0];
      const facing = track?.getSettings().facingMode === "user";
      setMirror(facing);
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
      // (what faces you has the code held up to it: nothing there is far away)
      if (track && !facing) {
        const own = ownZoom(track);
        near.current = { ...near.current, own, track, most: nearest(own) };
      }
      setState("looking");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PAD;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      let turn = 0;
      const again = async () => {
        if (stopped || !ctx) return;
        if (player.readyState >= 2 && player.videoWidth && player.videoHeight) {
          const text = look(player, near.current.cut, turn++, ctx, decodeQR);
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
        timer = window.setTimeout(() => void again(), 150);
      };
      void again();
    })();
    return stop;
  }, [on]);

  const nearer = useRef(zoomTo);
  nearer.current = zoomTo;
  useEffect(() => (on ? pinches(() => view.current, () => (near.current.track ? near.current.zoom : null), (to) => nearer.current(to)) : undefined), [on]);

  const blocked = state === "denied" || state === "nocamera";
  useEffect(() => onBlocked?.(blocked), [blocked, onBlocked]);
  const line = state === "looking" ? looking : state === "no" ? why : WORDS[state];
  const steps = !blocked && !mirror && state !== "starting";
  const lit = litStep(zoom);
  return (
    <>
      <div ref={view} className={`scan-view${blocked ? " is-off" : ""}`} data-got={state === "asking" || undefined} style={{ "--cut": cut } as CSSProperties}>
        <video ref={video} className={mirror ? "is-mirrored" : undefined} playsInline muted aria-hidden="true" />
        <span className="scan-frame" aria-hidden="true" />
        {steps && (
          <div className="scan-steps" role="group" aria-label={lang === "zh" ? "镜头远近" : "Camera zoom"}>
            {STEPS.map((s) => {
              const says = times(s === lit ? zoom : s);
              return (
                <button key={s} type="button" aria-pressed={s === lit} aria-label={lang === "zh" ? `镜头 ${says}` : `Zoom ${says}`} onClick={() => (haptic(8), zoomTo(s))}>
                  <span>{says}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <p className={`scan-status${state === "no" || blocked ? " is-warn" : ""}`} role="status">
        {line[lang]}
        {state === "looking" && steps && navigator.maxTouchPoints > 0 && `${lang === "zh" ? "。" : ". "}${FAR[lang]}`}
      </p>
    </>
  );
}
