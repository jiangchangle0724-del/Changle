/**
 * The judge's phone as a camera (摄像头当裁判): the back camera looks at the dance floor and the pose
 * model (MediaPipe's Pose Landmarker, its lite model, run on this phone) finds everyone in each frame.
 * camjudge.ts says who moved during the hold; here each person gets a box, red with 动了 if they
 * moved, and the end of the hold is kept as a photo. The picture never leaves the phone. The model
 * and its WebAssembly are the ones 一起跳 serves from changle.ca itself (/party/camera/, built by
 * games/party-server), and the library loads the first time a camera is turned on, so none of it
 * is in the site's first download.
 */
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { camJudge, type Seen } from "./camjudge";

const FILES = "/party/camera";
/** at most this many people found in a frame */
const MAX_PEOPLE = 6;

export type CamStatus = "off" | "loading" | "denied" | "noCamera" | "failed" | "on";

let model: Promise<PoseLandmarker> | null = null;
function loadModel(): Promise<PoseLandmarker> {
  model ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(`${FILES}/wasm`);
    const make = (delegate: "GPU" | "CPU") =>
      PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${FILES}/pose_landmarker_lite.task`, delegate },
        runningMode: "VIDEO",
        numPoses: MAX_PEOPLE,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    try {
      return await make("GPU");
    } catch {
      return await make("CPU");
    }
  })();
  model.catch(() => {
    model = null;
  });
  return model;
}

let shared: FreezeCamera | null = null;
/**
 * The page's one camera. A phone just watching starts it in the tap that makes it the camera, while
 * it still shows the big screen's view; the game's own screen then takes over the same camera.
 */
export function freezeCamera(): FreezeCamera {
  return (shared ??= new FreezeCamera());
}

export class FreezeCamera {
  status: CamStatus = "off";
  facing: "user" | "environment" = "environment";
  /** everyone followed in the last frame */
  seen: Seen[] = [];
  /** the photo is up: the end of the hold, still */
  held = false;
  /** the preview: the camera's picture, boxes drawn over it, and the photo when held */
  readonly view: HTMLDivElement;
  private readonly video: HTMLVideoElement;
  private readonly ink: HTMLCanvasElement;
  private readonly shot: HTMLCanvasElement;
  private stream: MediaStream | null = null;
  private pose: PoseLandmarker | null = null;
  private loop = 0;
  private lastVideoTime = -1;
  private readonly judge = camJudge();
  private readonly subs = new Set<() => void>();
  /** how many screens are using it (it stops when none is) */
  users = 0;
  /** the word on a box whose person moved */
  word = "动了";

  constructor() {
    this.view = document.createElement("div");
    this.view.className = "fz-cam-view";
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute("playsinline", "");
    this.video.setAttribute("muted", "");
    this.ink = document.createElement("canvas");
    this.shot = document.createElement("canvas");
    this.shot.className = "fz-cam-shot";
    this.view.append(this.video, this.ink, this.shot);
  }

  static supported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  }

  /** told when the status or who's seen changes */
  on(f: () => void) {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  }
  private tell() {
    for (const f of this.subs) f();
  }

  /** Best inside a tap (the browser asks for the camera then). True when the camera is on. */
  async start(facing = this.facing): Promise<boolean> {
    this.facing = facing;
    this.status = "loading";
    this.tell();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      const name = (e as Error)?.name;
      this.status = name === "NotAllowedError" || name === "SecurityError" ? "denied" : "noCamera";
      this.stream = null;
      this.tell();
      return false;
    }
    this.video.srcObject = this.stream;
    try {
      await this.video.play();
    } catch {
      // (it plays once the page is tapped again; the frames wait for it)
    }
    try {
      this.pose = await loadModel();
    } catch {
      this.stop();
      this.status = "failed";
      this.tell();
      return false;
    }
    if (!this.stream) return false;
    this.status = "on";
    this.view.classList.toggle("is-mirror", facing === "user");
    this.tell();
    this.next();
    return true;
  }

  /** The other camera (front or back). */
  async flip(): Promise<boolean> {
    this.stopStream();
    return this.start(this.facing === "user" ? "environment" : "user");
  }

  stop(): void {
    this.stopStream();
    this.status = "off";
    this.seen = [];
    this.tell();
  }

  /** the hold has settled: from now on, whoever moves is caught */
  arm() {
    this.live();
    this.judge.arm();
  }

  /** The hold is over: keep this moment as the photo, boxes and all. */
  hold() {
    this.judge.disarm();
    const v = this.video;
    const w = v.videoWidth || 640;
    const h = v.videoHeight || 480;
    this.shot.width = w;
    this.shot.height = h;
    const g = this.shot.getContext("2d");
    if (g && v.readyState >= 2) {
      // (the front camera shows as a mirror; the photo too)
      g.save();
      if (this.facing === "user") {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      g.drawImage(v, 0, 0, w, h);
      g.restore();
      this.boxes(g, w, h);
    }
    this.held = true;
    this.view.classList.add("is-held");
    this.tell();
  }

  /** The photo of the last hold, as a square for the strip (null before the first). */
  still(size = 720): HTMLCanvasElement | null {
    if (!this.held || !this.shot.width) return null;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const w = this.shot.width;
    const h = this.shot.height;
    const side = Math.min(w, h);
    c.getContext("2d")!.drawImage(this.shot, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
    return c;
  }

  /** Back to the live picture, with nobody caught. */
  live() {
    this.judge.clear();
    this.held = false;
    this.view.classList.remove("is-held");
    this.tell();
  }

  /** how many moved (in the last hold) */
  get moved() {
    return this.seen.filter((s) => s.moved).length;
  }

  private stopStream() {
    cancelAnimationFrame(this.loop);
    this.loop = 0;
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.video.srcObject = null;
  }

  private next() {
    const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => this.frame());
    else this.loop = requestAnimationFrame(() => this.frame());
  }

  private frame() {
    if (!this.stream || !this.pose) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      const t = performance.now();
      let people: { x: number; y: number; visibility?: number }[][] = [];
      try {
        people = this.pose.detectForVideo(v, t).landmarks;
      } catch {
        people = [];
      }
      const before = this.seen.length + this.moved * 100;
      this.seen = this.judge.feed(people, t);
      this.draw();
      if (this.seen.length + this.moved * 100 !== before) this.tell();
    }
    this.next();
  }

  private draw() {
    const c = this.ink;
    const w = this.video.videoWidth || 640;
    const h = this.video.videoHeight || 480;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, w, h);
    this.boxes(g, w, h);
  }

  /** Everyone's box: thin and pale while they're still, thick and red with the word once they moved. */
  private boxes(g: CanvasRenderingContext2D, w: number, h: number) {
    const css = getComputedStyle(this.view);
    const still = css.getPropertyValue("--cam-still").trim() || "white";
    const red = css.getPropertyValue("--cam-moved").trim() || "red";
    const ink = css.getPropertyValue("--cam-ink").trim() || "black";
    const mirror = this.facing === "user";
    for (const s of this.seen) {
      const x0 = (mirror ? 1 - s.box.x1 : s.box.x0) * w;
      const x1 = (mirror ? 1 - s.box.x0 : s.box.x1) * w;
      const y0 = s.box.y0 * h;
      const y1 = s.box.y1 * h;
      g.lineWidth = s.moved ? Math.max(5, w / 110) : Math.max(2, w / 260);
      g.strokeStyle = s.moved ? red : still;
      g.setLineDash(s.moved || this.judge.armed || this.held ? [] : [w / 60, w / 90]);
      g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      if (s.moved) {
        const size = Math.max(16, Math.round(w / 22));
        g.font = `800 ${size}px ${css.getPropertyValue("--font-text").trim() || "sans-serif"}`;
        const tw = g.measureText(this.word).width;
        const pad = size * 0.35;
        g.fillStyle = red;
        g.fillRect(x0, Math.max(0, y0 - size - pad * 2), tw + pad * 2, size + pad * 2);
        g.fillStyle = ink;
        g.textBaseline = "top";
        g.fillText(this.word, x0 + pad, Math.max(0, y0 - size - pad * 2) + pad);
      }
    }
    g.setLineDash([]);
  }
}
