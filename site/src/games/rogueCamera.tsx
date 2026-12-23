/**
 * 流氓十三张's camera card takes a real photo (Steve, 12-02): a tap on 拍照 opens this phone's camera
 * in the polaroid's frame, the table has the freeze's seconds to hold still, then the shutter
 * goes (the flash and the paparazzi burst) and the still develops in the frame, for the holder to
 * see who moved and to keep. The picture never leaves the phone: nothing is uploaded, and online
 * the other phones see the freeze as before. A phone with no camera, or one that says no, plays
 * the card the old way, with the freeze and the holder's word.
 *
 * The back camera first, since the holder points the phone at the table; a tap on the corner
 * turns it round for a selfie. The still is the square the frame showed (the front camera's is
 * saved the right way round, not as the mirror shows it).
 *
 * Since Dec 22 the camera watches while the table holds still (rogueEye.ts), and the still comes up
 * with a red ring drawn round whatever moved. The freeze waits for the camera: the first time, a
 * phone asks whether it may, and the seconds used to run out behind the question.
 */
import { Download, SwitchCamera } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { handOut } from "../lib/handOut";
import { haptic } from "../lib/sfx";
import { usePenaltyText, useStore } from "../store";
import { EYE, makeEye, type Eye, type Spot } from "./rogueEye";
import { hostSays, warmCam } from "./rogueHost";
import { playMarker } from "./rogueSounds";
import "../styles/rogue.css";

/** The still; `spots`: where something moved before it (none when nobody did, null when the camera can't say). */
export type Shot = { url: string; blob: Blob; spots?: Spot[] | null };
export type Facing = "environment" | "user";
export type ViewStatus = "off" | "opening" | "on" | "failed";

/** This browser can open a camera at all (a desktop without one still says yes and then fails, which is fine). */
export const canShoot = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/** The longest side of a kept photo. */
const SHOT_PX = 1080;

/**
 * The camera while `on`: it opens as soon as it can, shows in the `<video>` the viewfinder renders,
 * and closes when `on` ends or the screen goes. `snap` takes the still the frame shows.
 */
export function useViewfinder(on: boolean) {
  const videoEl = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<ViewStatus>("off");
  const [facing, setFacing] = useState<Facing>("environment");
  // the <video> may come and go with the screen's steps: whichever is up shows the stream
  const video = useCallback((el: HTMLVideoElement | null) => {
    if (!el) return;
    videoEl.current = el;
    if (stream.current && el.srcObject !== stream.current) {
      el.srcObject = stream.current;
      el.play().catch(() => undefined);
    }
    // (one step's may go after the next one's has come)
    return () => {
      if (videoEl.current === el) videoEl.current = null;
    };
  }, []);

  useEffect(() => {
    if (!on || !canShoot()) {
      setStatus("off");
      return;
    }
    let live = true;
    setStatus("opening");
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (!live) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = s;
        const el = videoEl.current;
        if (el) {
          el.srcObject = s;
          el.play().catch(() => undefined);
        }
        setStatus("on");
      })
      .catch(() => {
        if (live) setStatus("failed");
      });
    return () => {
      live = false;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      if (videoEl.current) videoEl.current.srcObject = null;
    };
  }, [on, facing]);

  /** What the frame shows now, small, into `ctx` (`px` across); false when there is nothing yet. */
  const peek = useCallback((ctx: CanvasRenderingContext2D, px: number) => {
    const el = videoEl.current;
    if (!el || !stream.current || el.videoWidth === 0) return false;
    const side = Math.min(el.videoWidth, el.videoHeight);
    ctx.drawImage(el, (el.videoWidth - side) / 2, (el.videoHeight - side) / 2, side, side, 0, 0, px, px);
    return true;
  }, []);

  const flip = useCallback(() => {
    haptic(8);
    setFacing((f) => (f === "user" ? "environment" : "user"));
  }, []);

  /** The still: the square the frame showed, from the middle of the camera's picture. */
  const snap = useCallback(async (): Promise<Shot | null> => {
    const el = videoEl.current;
    if (!el || !stream.current) return null;
    // a <video> that has just come up may not have its first frame yet
    if (el.videoWidth === 0) await new Promise<void>((done) => window.setTimeout(done, 120));
    if (el.videoWidth === 0) return null;
    const side = Math.min(el.videoWidth, el.videoHeight);
    const out = Math.min(SHOT_PX, side);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sx = (el.videoWidth - side) / 2;
    const sy = (el.videoHeight - side) / 2;
    ctx.drawImage(el, sx, sy, side, side, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
    if (!blob) return null;
    return { url: URL.createObjectURL(blob), blob };
  }, []);

  return { video, status, facing, flip, snap, peek };
}

/** How long after the shout the watching begins: people need a moment to stop. */
const SETTLE_MS = 900;
const LOOK_MS = 80;

/**
 * The eye on the viewfinder while `on` (the freeze, with the camera up). What comes back is asked once,
 * as the shutter goes: where something moved.
 */
export function useEye(vf: ReturnType<typeof useViewfinder>, on: boolean) {
  const eye = useRef<Eye | null>(null);
  const { peek, facing } = vf;
  useEffect(() => {
    // (what it saw is kept when the freeze ends: it is asked for after that)
    if (!on) return;
    eye.current = null;
    const px = EYE * 2;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = px;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let every = 0;
    const wait = window.setTimeout(() => {
      const it = (eye.current = makeEye());
      every = window.setInterval(() => {
        if (!peek(ctx, px)) return;
        const { data } = ctx.getImageData(0, 0, px, px);
        const grey = new Float32Array(EYE * EYE);
        // (four points to one: a dim room's picture is grainy)
        for (let y = 0; y < px; y++)
          for (let x = 0; x < px; x++) {
            const i = (y * px + x) * 4;
            grey[(y >> 1) * EYE + (x >> 1)] += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 4;
          }
        it.see(grey);
      }, LOOK_MS);
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(wait);
      window.clearInterval(every);
    };
  }, [on, facing, peek]);
  return useCallback((): Spot[] | null => {
    const it = eye.current;
    eye.current = null;
    return it?.verdict() ?? null;
  }, []);
}

/** A ring drawn by hand round a spot (the picture is 100 across): once round and a bit more, and not quite round. */
function ringOf(s: Spot): string {
  const seed = (s.x * 7 + s.y * 13) * 10;
  const N = 30;
  const at = (k: number) => {
    const f = k / N;
    const a = -2.3 + f * Math.PI * 2.24;
    const r = s.r * 100 * (1.07 - 0.1 * f) * (1 + 0.045 * Math.sin(a + seed) + 0.025 * Math.sin(2 * a + seed * 1.7));
    return [s.x * 100 + r * Math.cos(a) * 1.04, s.y * 100 + r * Math.sin(a)];
  };
  const p = (v: number[]) => `${v[0].toFixed(2)} ${v[1].toFixed(2)}`;
  let d = `M${p(at(0))}`;
  for (let k = 1; k < N; k++) {
    const a = at(k);
    const b = at(k + 1);
    d += `Q${p(a)} ${p([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])}`;
  }
  return d;
}
/** Where the word goes: over the ring, or under it at the top of the picture; never past its sides. */
const tagAt = (s: Spot) => ({ x: Math.max(0.17, Math.min(0.83, s.x)), y: s.y - s.r > 0.15 ? s.y - s.r - 0.055 : Math.min(0.94, s.y + s.r + 0.065) });

/** The first ring goes on once the picture has come up, the next when that one is round. */
const RING_AT = 950;
const RING_NEXT = 620;

/** The still, developing in the frame; then whatever moved is ringed in red, and the host tells the table (they can't see this phone). */
export function Snapshot({ shot }: { shot: Shot }) {
  const { lang, sound } = useStore();
  const custom = usePenaltyText().isCustom;
  const spots = shot.spots ?? NONE;
  const rings = useMemo(() => spots.map(ringOf), [spots]);
  useEffect(() => {
    const ids = spots.map((_, i) =>
      window.setTimeout(() => {
        if (sound) playMarker();
        haptic([10, 40, 14]);
      }, RING_AT + i * RING_NEXT),
    );
    if (sound && shot.spots) ids.push(window.setTimeout(() => hostSays(spots.length > 1 ? "both" : spots.length ? "caught" : "steady", { lang, custom }), RING_AT + 260));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots]);
  return (
    <>
      <img className="rg-shot" src={shot.url} alt="" />
      {rings.length > 0 && (
        <svg className="rg-rings" viewBox="0 0 100 100" aria-hidden="true">
          {rings.map((d, i) => (
            <g key={i} style={{ "--at": `${RING_AT + i * RING_NEXT}ms` } as CSSProperties}>
              <path className="is-under" d={d} pathLength={1} />
              <path d={d} pathLength={1} />
            </g>
          ))}
        </svg>
      )}
      {spots.map((s, i) => {
        const at = tagAt(s);
        return (
          <b key={i} className="rg-tag" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, "--at": `${RING_AT + 420 + i * RING_NEXT}ms` } as CSSProperties} aria-hidden="true">
            {lang === "zh" ? "动了！" : "Moved!"}
          </b>
        );
      })}
    </>
  );
}
const NONE: Spot[] = [];

/** What the photo asks its holder, by what the camera saw. */
export function askOf(shot: Shot | null, zh: boolean): string {
  const n = shot?.spots?.length;
  if (n === 1) return zh ? "红圈里的动了，是谁？" : "Who moved in the ring?";
  if (n) return zh ? "两个红圈都动了，罚谁？" : "Both moved. Who pays?";
  if (n === 0) return zh ? "一直盯着，没人动" : "I watched. Nobody moved.";
  return zh ? "谁动了？" : "Who moved?";
}

/** The camera's picture in the polaroid's frame, and the button that turns the camera round. */
export function Viewfinder({ vf }: { vf: ReturnType<typeof useViewfinder> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <>
      <video ref={vf.video} className={`rg-viewfinder ${vf.facing === "user" ? "is-mirror" : ""} ${vf.status === "on" ? "is-on" : ""}`} playsInline muted autoPlay aria-hidden="true" />
      {vf.status === "on" && (
        <button type="button" className="rg-flip" onClick={vf.flip} aria-label={zh ? "换另一个摄像头" : "Switch camera"}>
          <SwitchCamera size={20} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

/**
 * Before the freeze: the camera is opening, and the first time the phone asks whether it may. Nothing
 * runs meanwhile. If it takes a moment, a word about the question, and a way on without it.
 */
export function Opening({ vf, onSkip, onCancel }: { vf: ReturnType<typeof useViewfinder>; onSkip: () => void; onCancel: () => void }) {
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (sound) warmCam(lang);
    const id = window.setTimeout(() => setSlow(true), 1200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="interrupt-stage">
      <div className="rg-photo">
        <div className="rg-photo-pic">
          <p className="rg-aim">{zh ? "对准大家" : "Point it at everyone"}</p>
          <Viewfinder vf={vf} />
        </div>
        <p className="rg-photo-line" role="status">
          {zh ? "镜头一开就定格" : "It opens, they freeze"}
        </p>
      </div>
      <div className="rg-ask" hidden={!slow}>
        <p className="hint">{zh ? "手机问能不能用摄像头，点「允许」。照片只留在这部手机上。" : "If your phone asks for the camera, allow it. The photo stays on this phone."}</p>
        <div className="rg-photo-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {zh ? "先不拍" : "Not now"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            {zh ? "不用摄像头" : "No camera"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The photo to keep and send round: the polaroid itself, rings and all, with a line under it. */
async function polaroid(shot: Shot, zh: boolean): Promise<Blob | null> {
  const img = new Image();
  img.src = shot.url;
  await img.decode();
  const W = 1080;
  const edge = 54;
  const side = W - edge * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = edge + side + 214;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const css = getComputedStyle(document.documentElement);
  const color = (name: string, other: string) => css.getPropertyValue(name).trim() || other;
  const paper = color("--color-paper", "#ffffff");
  const red = color("--color-danger", "#ff4d5e");
  const ink = color("--night", "#0e0c22");
  const family = css.getPropertyValue("--font-display").trim() || "sans-serif";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.save();
  ctx.translate(edge, edge);
  ctx.beginPath();
  ctx.rect(0, 0, side, side);
  ctx.clip();
  ctx.drawImage(img, 0, 0, side, side);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of shot.spots ?? []) {
    ctx.save();
    ctx.scale(side / 100, side / 100);
    const ring = new Path2D(ringOf(s));
    ctx.strokeStyle = paper;
    ctx.lineWidth = 3.4;
    ctx.stroke(ring);
    ctx.strokeStyle = red;
    ctx.lineWidth = 1.7;
    ctx.stroke(ring);
    ctx.restore();
  }
  ctx.restore();
  const n = shot.spots?.length;
  const line = n ? (zh ? "说了别动。" : "I said don’t move.") : n === 0 ? (zh ? "一个都没动。" : "Nobody moved an inch.") : zh ? "定格！" : "Freeze!";
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${zh ? 68 : 56}px ${family}`;
  ctx.fillText(line, W / 2, edge + side + 84, side);
  ctx.globalAlpha = 0.6;
  ctx.font = `600 30px ${family}`;
  ctx.fillText(`${zh ? "流氓十三张" : "Rogue Thirteen"} · changle.ca`, W / 2, edge + side + 158, side);
  return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.9));
}

/** The button that keeps the photo (lib/handOut). */
export function SavePhoto({ shot, name }: { shot: Shot; name: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // (drawn as soon as there is a photo: a share sheet opens only straight from the tap)
  const made = useRef<Blob | null>(null);
  useEffect(() => {
    let live = true;
    made.current = null;
    void polaroid(shot, zh).then(
      (b) => live && (made.current = b),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [shot, zh]);
  const save = () => {
    haptic(10);
    void handOut(new File([made.current ?? shot.blob], `${name}.jpg`, { type: "image/jpeg" }), { lang, title: zh ? "这张照片" : "This photo", seen: true });
  };
  return (
    <button type="button" className="btn btn-ghost rg-save" onClick={save}>
      <Download size={18} aria-hidden="true" />
      {zh ? "存这张照片" : "Keep the photo"}
    </button>
  );
}

/** Let a kept still go when it is replaced or the screen leaves. */
export function releaseShot(shot: Shot | null) {
  if (shot) URL.revokeObjectURL(shot.url);
}
