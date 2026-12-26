/**
 * The phone as 憋住别笑's judge: its front camera, a face model that runs on this phone (MediaPipe's face landmarker),
 * and the last second and a half kept in memory for 回看. Every look goes to `onLook` as plain numbers (read.ts).
 * Nothing it sees leaves the phone, is written down, or outlives the page; the model loads when a camera is first
 * turned on, so it isn't in the site's first download.
 */
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { bring, ENGINE_BYTES, Lost, WASM, type CamStatus } from "../camera/engine";
import type { Face } from "./judge";
import { facesOf } from "./read";

const MODEL = "/models/crack/face_landmarker.task";
const MODEL_BYTES = 3_758_596;
/** how often it looks (ms), and at a picture how wide or high */
const LOOK_MS = 50;
const LOOK = 480;
const PX = 200;
/** 回看: this many small pictures, this far apart */
const STRIP = 16;
const STRIP_MS = 100;
/** darker than this and the model is guessing (0 to 255) */
const DARK = 42;

let come = 0;
let onCome: (() => void) | null = null;
let model: Promise<FaceLandmarker> | null = null;
/** the graphics chip let it down on this phone: it thinks without it from then on */
let plain = false;
function loadModel(): Promise<FaceLandmarker> {
  model ??= (async () => {
    come = 0;
    const got = [0, 0];
    const on = (i: number) => (n: number) => {
      got[i] = n;
      const now = Math.min(0.99, (got[0] + got[1]) / (ENGINE_BYTES + MODEL_BYTES));
      if (Math.floor(now * 100) === Math.floor(come * 100)) return;
      come = now;
      onCome?.();
    };
    const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(WASM);
    const [engine, task] = await Promise.all([bring(files.wasmBinaryPath.toString(), on(0)), bring(MODEL, on(1))]);
    const url = URL.createObjectURL(new Blob(engine, { type: "application/wasm" }));
    const bytes = new Uint8Array(await new Blob(task).arrayBuffer());
    // (a canvas of the page: the one it makes for itself has no WebGL in some of Apple's browsers, and then it sees nobody)
    // (it keeps the bytes it is given: a second try gets its own)
    const make = (delegate: "GPU" | "CPU") =>
      FaceLandmarker.createFromOptions({ ...files, wasmBinaryPath: url }, { canvas: document.createElement("canvas"), baseOptions: { modelAssetBuffer: bytes.slice(), delegate }, runningMode: "VIDEO", numFaces: 4, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    try {
      return plain ? await make("CPU") : await make("GPU").catch(() => make("CPU"));
    } finally {
      URL.revokeObjectURL(url);
    }
  })();
  model.catch(() => {
    model = null;
  });
  return model;
}

let shared: FaceCam | null = null;
/** The page's one front camera. */
export const faceCam = (): FaceCam => (shared ??= new FaceCam());

export class FaceCam {
  status: CamStatus = "off";
  /** the room is too dark to judge by */
  dark = false;
  /** how many faces it saw last */
  faces: Face[] = [];
  /** every look, with when it was (performance.now) */
  onLook: ((faces: Face[], t: number) => void) | null = null;
  users = 0;
  readonly video: HTMLVideoElement;

  private stream: MediaStream | null = null;
  private run = 0;
  private loop = 0;
  private keeper = 0;
  private lastVideoTime = -1;
  private frameAt = 0;
  private keptAt = 0;
  private tries = 0;
  private lookedAt = 0;
  private blind = 0;
  private keptPicAt = 0;
  private sees: FaceLandmarker | null = null;
  private readonly small = document.createElement("canvas");
  private readonly tiny = document.createElement("canvas");
  private strip: HTMLCanvasElement[] = [];
  private readonly subs = new Set<() => void>();

  constructor() {
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute("playsinline", "");
    this.video.setAttribute("muted", "");
  }

  get coming(): number | null {
    return this.stream ? come : null;
  }
  on(f: () => void) {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  }
  private tell() {
    for (const f of this.subs) f();
  }

  /** Best inside a tap: the browser asks for the camera then. True when it is judging. */
  async start(): Promise<boolean> {
    if (this.status === "on") return true;
    const run = ++this.run;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.status = "noCamera";
      this.tell();
      return false;
    }
    this.status = "loading";
    onCome = () => this.tell();
    const sees = loadModel();
    sees.catch(() => {});
    this.tell();
    let mine: MediaStream;
    try {
      mine = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      if (run !== this.run) return false;
      const name = (e as Error)?.name;
      this.status = name === "NotAllowedError" || name === "SecurityError" ? "denied" : "noCamera";
      this.tell();
      return false;
    }
    if (run !== this.run) {
      for (const t of mine.getTracks()) t.stop();
      return false;
    }
    this.stream = mine;
    // (a call, or another app, can take the camera for good: ask for it again)
    mine.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (this.stream !== mine) return;
      this.drop();
      void this.start();
    });
    this.frameAt = this.keptAt = performance.now();
    this.keeper = window.setInterval(this.keep, 400);
    await Promise.race([this.attach(), new Promise((r) => window.setTimeout(r, 1500))]);
    this.tell();
    try {
      this.sees = await sees;
    } catch (e) {
      if (this.stream !== mine) return false;
      this.stop();
      this.status = e instanceof Lost || navigator.onLine === false ? "lost" : "failed";
      this.tell();
      return false;
    }
    if (this.stream !== mine) return false;
    this.status = "on";
    this.next();
    this.tell();
    return true;
  }

  private async attach(): Promise<void> {
    this.video.srcObject = null;
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
  }

  /** Safari sometimes shows no picture, or no more of them after the phone was put away: give it the stream anew, then ask for the camera again (freeze/camera.ts has the story). */
  private readonly keep = () => {
    const now = performance.now();
    const away = document.hidden || now - this.keptAt > 1500 || !!this.stream?.getVideoTracks()[0]?.muted;
    this.keptAt = now;
    if (away || this.status !== "on") this.frameAt = now;
    if (now - this.frameAt < 2500 * (this.tries + 1)) return;
    this.frameAt = now;
    if (++this.tries % 3) return void this.attach();
    this.drop();
    this.status = "off";
    void this.start();
  };

  stop(): void {
    this.drop();
    this.status = "off";
    this.tell();
  }
  private drop() {
    this.run++;
    window.clearInterval(this.keeper);
    cancelAnimationFrame(this.loop);
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.video.srcObject = null;
    this.faces = [];
    this.strip = [];
  }

  private next() {
    const run = this.run;
    const go = () => {
      if (run === this.run) this.frame();
    };
    const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go);
    else this.loop = requestAnimationFrame(go);
  }

  private frame() {
    const v = this.video;
    if (v.readyState >= 2 && v.videoWidth && v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      const t = performance.now();
      this.frameAt = t;
      this.tries = 0;
      if (t - this.lookedAt >= LOOK_MS) this.look(t);
    }
    this.next();
  }

  private look(t: number) {
    const v = this.video;
    this.lookedAt = t;
    const draw = (c: HTMLCanvasElement, side: number) => {
      const k = Math.min(1, side / Math.min(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * k);
      const h = Math.round(v.videoHeight * k);
      if (c.width !== w || c.height !== h) ((c.width = w), (c.height = h));
      const g = c.getContext("2d", { willReadFrequently: side === PX });
      g?.drawImage(v, 0, 0, w, h);
      return g;
    };
    if (t - this.keptPicAt >= STRIP_MS) {
      this.keptPicAt = t;
      const c = this.strip.length >= STRIP ? this.strip.shift()! : document.createElement("canvas");
      draw(c, 300);
      this.strip.push(c);
    }
    draw(this.small, LOOK);
    const g = draw(this.tiny, PX);
    if (!g || !this.sees) return;
    const { width: w, height: h } = this.tiny;
    const d = g.getImageData(0, 0, w, h).data;
    let faces: Face[];
    try {
      faces = facesOf(this.sees.detectForVideo(this.small, t), { d, w, h }, w / h);
      this.blind = 0;
    } catch {
      // (the graphics chip was taken away for a moment; or for good, and then the page says so and offers another go)
      if (++this.blind > 40) {
        this.blind = 0;
        model = null;
        if (plain) {
          this.stop();
          this.status = "failed";
          this.tell();
        } else {
          plain = true;
          this.drop();
          this.status = "off";
          void this.start();
        }
      }
      return;
    }
    const dark = lightOf(d, w, h, faces) < DARK;
    const changed = dark !== this.dark || faces.length !== this.faces.length;
    this.dark = dark;
    this.faces = faces;
    this.onLook?.(faces, t);
    if (changed) this.tell();
  }

  /** The last second and a half, oldest first, as it is now (the camera goes on to new ones). */
  replay(): HTMLCanvasElement[] {
    const out = this.strip;
    this.strip = [];
    return out;
  }

  /** This moment, as large as the camera has it, as a mirror. */
  photo(): HTMLCanvasElement | null {
    const v = this.video;
    if (v.readyState < 2 || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.drawImage(v, 0, 0);
    return c;
  }
}

/** How bright it is where the faces are (or in the middle, while there are none). */
function lightOf(d: Uint8ClampedArray, w: number, h: number, faces: Face[]): number {
  const f = faces.length ? faces.reduce((a, b) => (b.size > a.size ? b : a)) : { x: 0.5, y: 0.5, size: 0.5 };
  const r = f.size * 0.4;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 12; j++) {
      const x = Math.floor((1 - f.x + (i / 11 - 0.5) * 2 * r * (h / w)) * w);
      const y = Math.floor((f.y + (j / 11 - 0.5) * 2 * r) * h);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const k = (y * w + x) * 4;
      sum += (d[k] * 3 + d[k + 1] * 6 + d[k + 2]) / 10;
      n++;
    }
  return n ? sum / n : 255;
}
