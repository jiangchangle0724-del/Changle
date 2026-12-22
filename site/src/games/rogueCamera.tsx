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
 */
import { Download, SwitchCamera } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import "../styles/rogue.css";

export type Shot = { url: string; blob: Blob };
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
    videoEl.current = el;
    if (el && stream.current && el.srcObject !== stream.current) {
      el.srcObject = stream.current;
      el.play().catch(() => undefined);
    }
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

  return { video, status, facing, flip, snap };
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

/** The still, developing in the frame. */
export function Snapshot({ shot }: { shot: Shot }) {
  return <img className="rg-shot" src={shot.url} alt="" />;
}

/** The button that keeps the photo: the phone's share sheet where there is one, a download otherwise. */
export function SavePhoto({ shot, name }: { shot: Shot; name: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const save = async () => {
    haptic(10);
    const file = new File([shot.blob], `${name}.jpg`, { type: "image/jpeg" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file] });
        return;
      } catch {
        /* closed the sheet: nothing to do */
        return;
      }
    }
    const a = document.createElement("a");
    a.href = shot.url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  return (
    <button type="button" className="btn btn-ghost rg-save" onClick={() => void save()}>
      <Download size={18} aria-hidden="true" />
      {zh ? "存这张照片" : "Keep this photo"}
    </button>
  );
}

/** Let a kept still go when it is replaced or the screen leaves. */
export function releaseShot(shot: Shot | null) {
  if (shot) URL.revokeObjectURL(shot.url);
}
