/**
 * The phone as a mirror and a judge (摄像头当裁判): stood up in front of everyone (or held by the
 * judge, with the back camera), the pose model (MediaPipe's Pose Landmarker, its lite model, run on
 * this phone) finds everyone in each frame. camjudge.ts says who moved during the hold; here whoever
 * did is boxed in red with 动了, and the end of the hold is kept as a photo. The picture itself is the
 * club (woodcam.ts): its lights on the real room while the music plays, and all of it turned to wood
 * when it stops, live, with the people as painted figures; whoever moves comes back out of the wood.
 * The picture never leaves the phone. The pose model and the WebAssembly are the ones 一起跳 serves
 * from changle.ca itself (/party/camera/, built by games/party-server); the outlines come from a small
 * model of this game's own (/models/freeze/). All of it loads the first time a camera is turned on, so
 * none of it is in the site's first download.
 */
import type { ImageSegmenter, PoseLandmarker } from "@mediapipe/tasks-vision";
import { reduced } from "../../lib/anim";
import { camJudge, distinct, type Pt, type Seen } from "./camjudge";
import { beatAt, partAt, type Tempo } from "./club/time";
import { makeSteady, type Shift } from "./steady";
import { makeWoodCam, type Lights, type WoodCam } from "./woodcam";

const FILES = "/party/camera";
const OUTLINES = "/models/freeze/selfie_segmenter.tflite";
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

let outliner: Promise<ImageSegmenter> | null = null;
/** Where the people are, all of them at once (MediaPipe's selfie segmenter, 250 KB). */
function loadOutliner(): Promise<ImageSegmenter> {
  outliner ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(`${FILES}/wasm`);
    const make = (delegate: "GPU" | "CPU") => ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: OUTLINES, delegate }, runningMode: "VIDEO", outputConfidenceMasks: true, outputCategoryMask: false });
    try {
      return await make("GPU");
    } catch {
      return await make("CPU");
    }
  })();
  outliner.catch(() => {
    outliner = null;
  });
  return outliner;
}

/** the models look at a picture this wide (or high, on its side): all they need, and quicker than the camera's own */
const LOOK = 480;
/** the outlines, this wide; the room behind, for how far the phone has slid */
const OUTLINE_W = 240;
const GREY_W = 96;
/** the outlines are looked for again this often while everyone holds still */
const OUTLINE_MS = 180;
/** everyone is looked for this often while nobody is being judged (it only tells the judge who's in the picture) */
const IDLE_LOOK_MS = 160;
/** how long the wood takes to spread, and to go */
const WOOD_MS = 950;
const THAW_MS = 520;
/** the corners round everyone stay this long once the music plays: enough to see that the camera sees them */
const AIM_MS = 3200;
const DARK: Lights = { show: 0, beat: 0, pulse: 0, cold: 0, power: 1 };
const clamp = (x: number) => Math.max(0, Math.min(1, x));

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
  /** someone has chosen which camera, with the button on the picture */
  switched = false;
  /** everyone followed in the last frame */
  seen: Seen[] = [];
  /** the photo is up: the end of the hold, still */
  held = false;
  /** told the moment someone new is caught moving */
  onCatch: (() => void) | null = null;
  /** the preview: the camera's picture, what's drawn over it, the boxes, and the photo when held */
  readonly view: HTMLDivElement;
  private readonly video: HTMLVideoElement;
  /** undefined: not tried yet; null: this phone can't */
  private wood: WoodCam | null | undefined = undefined;
  /** this round's music, for the lights (null: the picture as it is) */
  private tempo: Tempo | null = null;
  /** when the music stopped, on the music's clock; when the wood began (0: no wood), and when the colour came back (0: not yet) */
  private cutAt = 0;
  private woodAt = 0;
  private thawAt = 0;
  private aimUntil = Infinity;
  private paint = 0;
  private paintedAt = 0;
  /** the camera has given a new frame since the last time it was drawn */
  private fresh = false;
  /** a phone that can't keep up draws it smaller */
  private fine = 1;
  private slow = 0;
  private outline: ImageSegmenter | null = null;
  private outlineAt = 0;
  private outlineOf: Uint8Array<ArrayBuffer> | null = null;
  private readonly small = document.createElement("canvas");
  private readonly grey = document.createElement("canvas");
  private readonly marks = document.createElement("canvas");
  private two = new Uint8Array(0);
  private steady: ReturnType<typeof makeSteady> | null = null;
  private slide: Shift = { x: 0, y: 0 };
  private readonly ink: HTMLCanvasElement;
  private readonly shot: HTMLCanvasElement;
  private stream: MediaStream | null = null;
  private pose: PoseLandmarker | null = null;
  private loop = 0;
  /** goes up each time the camera stops: a frame still on its way from before is dropped */
  private run = 0;
  private lastVideoTime = -1;
  private lookedAt = 0;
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
    this.aimUntil = Infinity;
    this.tell();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      const name = (e as Error)?.name;
      this.status = name === "NotAllowedError" || name === "SecurityError" ? "denied" : "noCamera";
      this.stream = null;
      this.tell();
      return false;
    }
    const mine = this.stream;
    this.video.srcObject = mine;
    this.view.classList.toggle("is-mirror", facing === "user");
    try {
      await this.video.play();
    } catch {
      // (it plays once the page is tapped again; the frames wait for it)
    }
    if (this.stream !== mine) return false;
    this.shape();
    // the lights and the wood, if this phone's graphics can (one that can't keeps the plain picture); the
    // outlines when they're ready: until then the people are carved into the boards with the rest of the room
    if (this.wood === undefined) {
      this.wood = makeWoodCam();
      if (this.wood) {
        this.wood.canvas.className = "fz-cam-wood";
        this.video.after(this.wood.canvas);
        // (drawn once unseen: a phone gets its shaders ready at the first use, which would show at the first cut)
        const blank = document.createElement("canvas");
        blank.width = blank.height = 32;
        blank.getContext("2d");
        for (const wood of [0, 0.5]) this.wood.draw(blank, 32, 32, { lights: { ...DARK, show: 0.5, cold: 1 }, wood, thaw: 0, size: 0.16, slide: { x: 0, y: 0 } });
      }
    }
    if (this.wood) {
      this.tick();
      if (!this.outline)
        void loadOutliner().then(
          (o) => (this.outline = o),
          () => {},
        );
    }
    try {
      this.pose = await loadModel();
    } catch {
      if (this.stream !== mine) return false;
      this.stop();
      this.status = "failed";
      this.tell();
      return false;
    }
    if (this.stream !== mine) return false;
    this.status = "on";
    this.tell();
    this.next();
    return true;
  }
  /** the picture's own shape (a phone turned on its side, too) */
  private shape() {
    this.view.style.setProperty("--cam-ar", String((this.video.videoWidth || 3) / (this.video.videoHeight || 4)));
  }

  /** The other camera (front or back). */
  async flip(): Promise<boolean> {
    this.switched = true;
    this.stopStream();
    return this.start(this.facing === "user" ? "environment" : "user");
  }

  stop(): void {
    this.stopStream();
    this.status = "off";
    this.seen = [];
    this.tell();
  }

  /** the music stopped: the picture turns to wood */
  freeze() {
    if (!this.wood || !this.stream) return;
    this.cutAt = performance.now();
    // (with less motion asked for, all of it at once)
    this.woodAt = this.cutAt - (reduced() ? WOOD_MS : 0);
    this.thawAt = 0;
    this.outlineAt = 0;
    this.outlineOf = null;
    this.wood.mask(null, 0, 0);
    this.view.classList.add("is-wood");
  }
  /** The club's lights right now: down with the house lights just before the first beat, and stopped dead with the music. */
  private lights(now: number): Lights {
    const t = this.tempo;
    if (!t) return DARK;
    const at = this.woodAt && !this.thawAt ? this.cutAt : now;
    const show = clamp((at - t.start + 750) / 850);
    if (!show) return DARK;
    const beat = beatAt(t, at);
    const calm = reduced();
    const cold = t.slowAt && t.slowEnd ? clamp((at - t.slowAt) / 300) * (1 - clamp((at - t.slowEnd) / 300)) : 0;
    const out = t.fakeAt && t.fakeEnd ? clamp((at - t.fakeAt) / 90) * (1 - clamp((at - t.fakeEnd) / 70)) : 0;
    return { show: show * show * (3 - 2 * show), beat: calm ? 5.5 : beat, pulse: calm || partAt(t, at) === "wait" ? 0 : Math.exp(-4.2 * (((beat % 1) + 1) % 1)), cold, power: 1 - out };
  }
  /** Draws the picture: each frame the camera gives, and in between while something of ours is moving over it (the lights, the wood spreading). */
  private readonly tick = () => {
    if (!this.stream || !this.wood) return;
    if (this.wood.lost) {
      // the graphics chip was taken away: the plain picture goes on
      this.view.classList.remove("is-lit", "is-wood");
      this.wood = null;
      this.woodAt = this.thawAt = 0;
      return;
    }
    this.paint = requestAnimationFrame(this.tick);
    if (this.held && !this.thawAt) return;
    const now = performance.now();
    const gap = now - this.paintedAt;
    if (gap < 14) return;
    if (this.thawAt && now - this.thawAt > THAW_MS) {
      this.woodAt = this.thawAt = 0;
      this.view.classList.remove("is-wood");
    }
    const spreading = this.woodAt > 0 && (this.thawAt > 0 || now - this.woodAt < WOOD_MS + 80);
    const lit = !this.woodAt && !!this.tempo && now > this.tempo.start - 750;
    if (!this.fresh && !spreading && !(lit && !reduced())) return;
    this.paintedAt = now;
    if (spreading || lit) {
      // too slow for this phone, a dozen frames running: draw it smaller
      this.slow = gap > 42 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
      if (this.slow > 12 && this.fine > 0.5) ((this.fine *= 0.75), (this.slow = 0));
    }
    this.carve();
  };

  /** the hold has settled: from now on, whoever moves is caught */
  arm() {
    this.held = false;
    this.view.classList.remove("is-held");
    this.judge.clear();
    this.judge.arm();
    this.slide = { x: 0, y: 0 };
    if (this.video.readyState >= 2) this.shrink();
    const g = this.greys();
    this.steady = g && makeSteady(g.w, g.h);
    if (g) this.steady!.begin(g.grey, this.peopleIn(g.w, g.h));
    this.tell();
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
      if (this.woodAt) this.carve(true);
      g.save();
      if (this.facing === "user") {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      g.drawImage(this.woodAt && this.wood ? this.wood.canvas : v, 0, 0, w, h);
      g.restore();
      this.boxes(g, w, h);
    }
    this.held = true;
    this.view.classList.add("is-held");
    this.tell();
  }

  /** The photo of the last hold, as a square for the strip, round everyone in it (null before the first). */
  still(size = 720): HTMLCanvasElement | null {
    if (!this.held || !this.shot.width) return null;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const w = this.shot.width;
    const h = this.shot.height;
    const full = Math.min(w, h);
    let side = full;
    let x = w / 2;
    let y = h / 2;
    const all = this.seen.filter((s) => s.box.x1 > s.box.x0);
    if (all.length) {
      const x0 = Math.min(...all.map((s) => s.box.x0)) * w;
      const x1 = Math.max(...all.map((s) => s.box.x1)) * w;
      const y0 = Math.min(...all.map((s) => s.box.y0)) * h;
      const y1 = Math.max(...all.map((s) => s.box.y1)) * h;
      side = Math.max(full * 0.6, Math.min(full, Math.max(x1 - x0, y1 - y0) * 1.14));
      x = (x0 + x1) / 2;
      // (someone taller than the square: their feet go before their face)
      y = y1 - y0 > side ? y0 + side * 0.46 : (y0 + y1) / 2;
      if (this.facing === "user") x = w - x;
    }
    const sx = Math.max(0, Math.min(w - side, x - side / 2));
    const sy = Math.max(0, Math.min(h - side, y - side / 2));
    c.getContext("2d")!.drawImage(this.shot, sx, sy, side, side, 0, 0, size, size);
    return c;
  }

  /** Back to the live picture, with nobody caught: the colour comes back. `tempo`: the round's music, for the lights. */
  live(tempo: Tempo | null = null) {
    this.judge.clear();
    this.steady = null;
    this.held = false;
    this.tempo = tempo;
    this.aimUntil = tempo ? tempo.start + AIM_MS : Infinity;
    this.view.classList.remove("is-held");
    if (this.woodAt && !this.thawAt) this.thawAt = performance.now() - (reduced() ? THAW_MS : 0);
    this.tell();
  }

  /** how many moved (in the last hold) */
  get moved() {
    return this.seen.filter((s) => s.moved).length;
  }

  /** The picture as the club, or as wood as far as it has got. `all`: every bit of it wood, as large as the camera's own (for the photo). */
  private carve(all = false) {
    const v = this.video;
    if (!this.wood || v.readyState < 2 || !v.videoWidth) return;
    const now = performance.now();
    const grown = this.woodAt ? clamp((now - this.woodAt) / WOOD_MS) : 0;
    const gone = this.thawAt ? clamp((now - this.thawAt) / THAW_MS) : 0;
    const k = all ? 1 : this.fine;
    this.wood.draw(v, Math.round(v.videoWidth * k), Math.round(v.videoHeight * k), {
      lights: this.lights(now),
      wood: all ? 1 : 1 - (1 - grown) * (1 - grown),
      thaw: all ? 0 : gone,
      size: this.seen.length ? this.seen.reduce((a, s) => a + s.size, 0) / this.seen.length : 0.16,
      slide: this.slide,
    });
    this.fresh = false;
    this.view.classList.add("is-lit");
  }

  /** Everyone's outline in this frame. */
  private trace(t: number) {
    if (!this.outline || !this.wood || this.held || t - this.outlineAt < OUTLINE_MS) return;
    this.outlineAt = t;
    const s = this.shrink();
    const w = OUTLINE_W;
    const h = Math.round((w * s.height) / s.width);
    try {
      this.outline.segmentForVideo(s, t, (r) => {
        const m = r.confidenceMasks?.at(-1);
        if (!m) return;
        const f = m.getAsFloat32Array();
        const was = this.outlineOf?.length === w * h ? this.outlineOf : null;
        const out = was ?? new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
          const row = Math.min(m.height - 1, Math.floor(((y + 0.5) * m.height) / h)) * m.width;
          for (let x = 0; x < w; x++) {
            const v = f[row + Math.min(m.width - 1, Math.floor(((x + 0.5) * m.width) / w))] * 255;
            const i = y * w + x;
            out[i] = was ? was[i] * 0.4 + v * 0.6 : v;
          }
        }
        this.outlineOf = out;
        this.show(w, h);
      });
    } catch {
      this.outline = null;
    }
  }
  /** Tell the wood where everyone is, and which of them has moved (a body drawn thick along its own points: the outline alone doesn't say whose it is). */
  private show(w: number, h: number) {
    const o = this.outlineOf;
    if (!o || !this.wood) return;
    const two = this.two.length === o.length * 2 ? this.two : (this.two = new Uint8Array(o.length * 2));
    const out = this.seen.filter((s) => s.moved);
    let mark: Uint8ClampedArray | null = null;
    if (out.length) {
      const c = this.marks;
      if (c.width !== w || c.height !== h) ((c.width = w), (c.height = h));
      const g = c.getContext("2d", { willReadFrequently: true });
      if (g) {
        g.fillStyle = g.strokeStyle = "#fff";
        g.lineCap = g.lineJoin = "round";
        g.clearRect(0, 0, w, h);
        for (const s of out) {
          const at = (i: number): [number, number] => [s.pts[i].x * w, s.pts[i].y * h];
          const t = s.size * h;
          const limb = (wide: number, ...js: number[]) => {
            g.lineWidth = t * wide;
            g.beginPath();
            js.forEach((j, i) => (i ? g.lineTo(...at(j)) : g.moveTo(...at(j))));
            g.stroke();
          };
          limb(0.62, 11, 12, 24, 23, 11);
          g.beginPath();
          g.moveTo(...at(11));
          for (const j of [12, 24, 23]) g.lineTo(...at(j));
          g.fill();
          limb(0.46, 11, 13, 15, 19);
          limb(0.46, 12, 14, 16, 20);
          limb(0.56, 23, 25, 27, 31);
          limb(0.56, 24, 26, 28, 32);
          g.beginPath();
          g.arc(at(0)[0], at(0)[1] - t * 0.06, t * 0.52, 0, Math.PI * 2);
          g.fill();
        }
        mark = g.getImageData(0, 0, w, h).data;
      }
    }
    for (let i = 0; i < o.length; i++) {
      two[i * 2] = o[i];
      two[i * 2 + 1] = mark ? mark[i * 4 + 3] : 0;
    }
    this.wood.mask(two, w, h);
  }
  private peopleIn(w: number, h: number): Uint8Array | null {
    const o = this.outlineOf;
    if (!o) return null;
    const ow = OUTLINE_W;
    const oh = o.length / ow;
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = o[Math.floor(((y + 0.5) * oh) / h) * ow + Math.floor(((x + 0.5) * ow) / w)] > 40 ? 1 : 0;
    return out;
  }
  /** this frame, small and grey */
  private greys(): { grey: Float32Array; w: number; h: number } | null {
    const s = this.small;
    if (!s.width) return null;
    const w = GREY_W;
    const h = Math.round((w * s.height) / s.width);
    const c = this.grey;
    if (c.width !== w || c.height !== h) ((c.width = w), (c.height = h));
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(s, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const grey = new Float32Array(w * h);
    for (let i = 0; i < grey.length; i++) grey[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    return { grey, w, h };
  }

  private stopStream() {
    this.run++;
    cancelAnimationFrame(this.loop);
    cancelAnimationFrame(this.paint);
    this.woodAt = this.thawAt = 0;
    this.tempo = null;
    this.steady = null;
    this.held = false;
    this.view.classList.remove("is-wood", "is-lit", "is-held");
    this.loop = 0;
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.video.srcObject = null;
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
    if (!this.stream || !this.pose) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      this.fresh = true;
      const t = performance.now();
      if (this.woodAt && !this.thawAt) this.trace(t);
      // judging looks at every frame; the rest of the time it is only to see who's in the picture
      if (!this.held && (this.judge.armed || t - this.lookedAt > IDLE_LOOK_MS)) this.look(t);
    }
    this.next();
  }
  /** this frame, as small as the models need it */
  private shrink(): HTMLCanvasElement {
    const v = this.video;
    const s = this.small;
    const k = Math.min(1, LOOK / Math.min(v.videoWidth, v.videoHeight));
    const w = Math.round(v.videoWidth * k);
    const h = Math.round(v.videoHeight * k);
    if (s.width !== w || s.height !== h) {
      s.width = w;
      s.height = h;
      this.shape();
    }
    s.getContext("2d")!.drawImage(v, 0, 0, w, h);
    return s;
  }
  private look(t: number) {
    this.lookedAt = t;
    const s = this.shrink();
    let people: Pt[][] = [];
    try {
      people = distinct(this.pose!.detectForVideo(s, t).landmarks);
    } catch {
      people = [];
    }
    if (this.steady && this.judge.armed) {
      const g = this.greys();
      if (g) this.slide = this.steady.since(g.grey);
    }
    const saw = this.seen.length;
    const out = this.moved;
    this.seen = this.judge.feed(people, t, this.slide);
    if (this.woodAt && (this.moved || out) && this.outlineOf) this.show(OUTLINE_W, this.outlineOf.length / OUTLINE_W);
    this.draw();
    if (this.moved > out) this.onCatch?.();
    if (this.seen.length !== saw || this.moved !== out) this.tell();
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

  /**
   * Who the camera sees: light corners round everyone while it is being aimed, gone soon after the
   * music starts; in the hold only whoever moved, in red with the word (everyone else is a wooden
   * figure, and says so by itself).
   */
  private boxes(g: CanvasRenderingContext2D, w: number, h: number) {
    const css = getComputedStyle(this.view);
    const v = (name: string, or: string) => css.getPropertyValue(name).trim() || or;
    const still = v("--cam-still", "white");
    const red = v("--cam-moved", "red");
    const ink = v("--cam-ink", "black");
    const mirror = this.facing === "user";
    const plain = !this.woodAt && performance.now() < this.aimUntil;
    g.lineCap = g.lineJoin = "round";
    for (const s of this.seen) {
      if (!plain && !s.moved) continue;
      const x0 = (mirror ? 1 - s.box.x1 : s.box.x0) * w;
      const x1 = (mirror ? 1 - s.box.x0 : s.box.x1) * w;
      const y0 = s.box.y0 * h;
      const y1 = s.box.y1 * h;
      const c = Math.min(x1 - x0, y1 - y0) * 0.26;
      g.lineWidth = s.moved ? Math.max(6, w / 90) : Math.max(2, w / 240);
      g.strokeStyle = s.moved ? red : still;
      for (const [x, y, dx, dy] of [
        [x0, y0, 1, 1],
        [x1, y0, -1, 1],
        [x0, y1, 1, -1],
        [x1, y1, -1, -1],
      ]) {
        g.beginPath();
        g.moveTo(x + dx * c, y);
        g.lineTo(x, y);
        g.lineTo(x, y + dy * c);
        g.stroke();
      }
      if (!s.moved) continue;
      const size = Math.max(18, Math.round(w / 19));
      g.font = `900 ${size}px ${v("--font-text", "sans-serif")}`;
      const pad = size * 0.4;
      const tw = g.measureText(this.word).width + pad * 2;
      const th = size * 1.5;
      const tx = Math.max(4, Math.min(w - tw - 4, (x0 + x1 - tw) / 2));
      const ty = Math.max(4, y0 - th - g.lineWidth);
      g.fillStyle = red;
      g.beginPath();
      g.roundRect(tx, ty, tw, th, th / 2);
      g.fill();
      g.fillStyle = ink;
      g.textBaseline = "middle";
      g.fillText(this.word, tx + pad, ty + th / 2 + size * 0.04);
    }
  }
}
