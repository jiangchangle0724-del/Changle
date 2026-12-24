/**
 * 追着镜头跑's front camera: a picture to run after, and three taken from it. Nothing looks at it while it runs
 * (bodies.ts looks at the pictures afterwards). They stay in this page's memory and go when it is closed.
 */
import type { CamStatus } from "../camera/engine";

/** a picture's longer side, at most */
const LONG = 1280;
let shared: ShotCam | null = null;
export const shotCam = (): ShotCam => (shared ??= new ShotCam());

export class ShotCam {
  status: CamStatus = "off";
  users = 0;
  readonly video: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private run = 0;
  private readonly subs = new Set<() => void>();

  constructor() {
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute("playsinline", "");
    this.video.setAttribute("muted", "");
  }
  on(f: () => void) {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  }
  private say(s: CamStatus) {
    this.status = s;
    for (const f of this.subs) f();
  }

  /** Inside a tap: the browser asks for the camera then. */
  async start(): Promise<boolean> {
    if (this.stream && this.status === "on") return true;
    this.drop();
    const run = this.run;
    if (!navigator.mediaDevices?.getUserMedia) return this.say("noCamera"), false;
    this.say("loading");
    let mine: MediaStream;
    try {
      mine = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      const name = (e as Error)?.name;
      if (run === this.run) this.say(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "noCamera");
      return false;
    }
    if (run !== this.run) {
      for (const t of mine.getTracks()) t.stop();
      return false;
    }
    this.stream = mine;
    // (a call, or another app, took it)
    mine.getVideoTracks()[0]?.addEventListener("ended", () => this.stream === mine && this.stop());
    this.play();
    this.say("on");
    return true;
  }
  /** (Safari stops a video that is moved to another place in the page) */
  play() {
    if (this.video.srcObject !== this.stream) this.video.srcObject = this.stream;
    void this.video.play().catch(() => {});
  }
  private drop() {
    this.run++;
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.video.srcObject = null;
  }
  stop() {
    this.drop();
    this.say("off");
  }

  /** This moment, as the screen shows it: a mirror. */
  photo(): HTMLCanvasElement | null {
    const v = this.video;
    if (v.readyState < 2 || !v.videoWidth) return null;
    return mirrored(v, v.videoWidth, v.videoHeight, true);
  }
}

export function mirrored(from: CanvasImageSource, w: number, h: number, flip: boolean): HTMLCanvasElement {
  const k = Math.min(1, LONG / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  if (flip) {
    g.translate(c.width, 0);
    g.scale(-1, 1);
  }
  g.drawImage(from, 0, 0, c.width, c.height);
  return c;
}
/** A picture taken with the phone's own camera app. */
export async function fromFile(f: File): Promise<HTMLCanvasElement | null> {
  const url = URL.createObjectURL(f);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return mirrored(im, im.naturalWidth, im.naturalHeight, false);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
