// The phone's camera: the camera stands a couple of metres away, looking at its player, and the pose
// model (MediaPipe's Pose Landmarker, its lite model, run on this phone) finds their body in every
// frame. The picture never leaves the phone: only the moves made of it do (match.ts). The model and
// its WebAssembly come from changle.ca itself (/party/camera/), loaded the first time the camera is
// turned on.

import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { HIGH, angleOf, oneUp, playerBody, raised, type Body, type Landmark } from "./body";

/** Where the camera's files are served (scripts/build.mjs puts them there). */
const FILES = "/party/camera";
/** From a frame being taken to the page getting it, when the browser doesn't say (ms) */
const CAPTURE_MS = 50;

export type CamStatus = "off" | "loading" | "denied" | "noCamera" | "failed" | "nobody" | "feet" | "ok";

/**
 * The skeleton drawn on the picture (image landmarks): arms, legs, the back, the shoulders and hips,
 * each with its part in body.ts PARTS (-1: none), which turns red a moment when the beat got it wrong.
 */
const LINES: [number, number, string, number][] = [
  [12, 14, "arm", 0],
  [14, 16, "arm", 1],
  [11, 13, "arm", 2],
  [13, 15, "arm", 3],
  [24, 26, "leg", 4],
  [26, 28, "leg", 5],
  [23, 25, "leg", 6],
  [25, 27, "leg", 7],
  [28, 32, "leg", 8],
  [27, 31, "leg", 9],
  [11, 23, "back", 10],
  [12, 24, "back", 10],
  [11, 12, "back", -1],
  [23, 24, "back", -1],
];
const INK: Record<string, string> = { arm: "#5cf2ff", leg: "#ff5fd2", back: "#ffffff" };
/** A part the last beat got wrong, and for how long it shows (ms) */
const WRONG = "#ff4d6d";
const WRONG_MS = 600;

/** A sign held: since when, and when last seen (page clock). A few pictures that miss it (or a phone busy for a moment) don't end it. */
const HELD_GAP_MS = 700;
class Held {
  private since = -1;
  private last = -1e9;
  take(on: boolean, local: number) {
    if (!on) return;
    if (this.since < 0 || local - this.last >= HELD_GAP_MS) this.since = local;
    this.last = local;
  }
  ms(local: number): number {
    return this.since >= 0 && local - this.last < HELD_GAP_MS ? this.last - this.since : 0;
  }
}

export class CameraSense {
  status: CamStatus = "off";
  facing: "user" | "environment" = "user";
  /** The preview: the camera's picture as a mirror, with the body it sees drawn on it. */
  readonly view: HTMLElement;
  private readonly video: HTMLVideoElement;
  private readonly ink: HTMLCanvasElement;
  private stream: MediaStream | null = null;
  private model: PoseLandmarker | null = null;
  private loop = 0;
  private lastVideoTime = -1;
  /** which of the people seen is this phone's player: where their hips were last (picture, 0 to 1) */
  private mine: { x: number; y: number } | null = null;
  private prev: { body: Body; at: number } | null = null;
  private energy = { v: 0, at: 0 };

  /** This device draws the stage as well (one phone by itself): when finding the body takes long, it's done on every second or third picture, so the dance stays smooth. */
  shares = false;
  /** how long finding the body has taken lately (ms), and the pictures gone by */
  private cost = 0;
  private pictures = 0;

  /** the signs given from across the room: both hands up; both well over the head; one */
  private readonly up = new Held();
  private readonly both = new Held();
  private readonly one = new Held();

  /** The parts the last beat got wrong (body.ts offParts) and when it was judged: red on the preview a moment. */
  wrong = { mask: 0, at: -1e9 };

  /**
   * `onFrame(local, body, world)`: a frame taken at this page's time `local` (performance.now()), the
   * player's body in it (null: not seen) and the landmarks it came from.
   */
  constructor(private readonly onFrame: (local: number, body: Body | null, world: readonly Landmark[] | null) => void) {
    this.view = document.createElement("div");
    this.view.className = "cam-view";
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute("playsinline", "");
    this.video.setAttribute("muted", "");
    this.ink = document.createElement("canvas");
    this.view.append(this.video, this.ink);
  }

  get on(): boolean {
    return this.stream !== null || this.status === "loading";
  }

  /** Whether this browser can open a camera at all. */
  static supported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  }

  /** Must run inside a tap (the browser asks for the camera then). True when the camera is on. */
  async start(facing: "user" | "environment" = this.facing): Promise<boolean> {
    this.facing = facing;
    this.status = "loading";
    // (its files come while the browser asks and its player steps back)
    void fetchAhead();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      this.status = (e as Error)?.name === "NotAllowedError" || (e as Error)?.name === "SecurityError" ? "denied" : "noCamera";
      this.stream = null;
      return false;
    }
    this.video.srcObject = this.stream;
    try {
      await this.video.play();
    } catch {
      // (it plays once the page is tapped again; the frames wait for it)
    }
    if (!this.model) {
      try {
        this.model = await load("GPU");
      } catch {
        try {
          this.model = await load("CPU");
        } catch {
          this.stop();
          this.status = "failed";
          return false;
        }
      }
    }
    if (!this.stream) return false;
    this.status = "nobody";
    // (the front camera shows as a mirror, as a selfie does; the back one as it sees)
    this.view.classList.toggle("is-mirror", facing === "user");
    this.mine = null;
    this.next();
    return true;
  }

  /** The other camera (front or back). */
  async flip(): Promise<boolean> {
    const to = this.facing === "user" ? "environment" : "user";
    this.stopStream();
    return this.start(to);
  }

  stop(): void {
    this.stopStream();
    this.status = "off";
  }

  /** How hard the player is moving now, 0 to 1. */
  level(local = performance.now()): number {
    return this.energy.v * Math.exp(-Math.max(0, local - this.energy.at) / 400);
  }

  /** How long (ms) the player has held up both hands (`both`: well over the head), or one: what they want, told from across the room. */
  signs(local = performance.now()): { up: number; both: number; one: number } {
    return { up: this.up.ms(local), both: this.both.ms(local), one: this.one.ms(local) };
  }

  /** A frame's landmarks (world, then picture), as the model gives them or the checks make them. */
  take(world: readonly Landmark[] | null, picture: readonly Landmark[] | null, local: number): void {
    const body = world ? playerBody(world) : null;
    if (!body) this.status = "nobody";
    else {
      const feet = (picture ?? world)!;
      const seen = (i: number) => (feet[i]?.visibility ?? 0) > 0.5;
      this.status = seen(27) || seen(28) ? "ok" : "feet";
    }
    if (body) {
      this.up.take(raised((picture ?? world)!), local);
      this.both.take(raised((picture ?? world)!, HIGH), local);
      this.one.take(oneUp((picture ?? world)!), local);
    }
    if (body && this.prev && local > this.prev.at) {
      let turn = 0;
      for (let k = 0; k < 10; k++) turn += angleOf(body, this.prev.body, k) * Math.min(body.sure[k]!, this.prev.body.sure[k]!);
      const v = 1 - Math.exp(-turn / ((local - this.prev.at) / 1000) / 12);
      this.energy = { v: Math.max(v, this.level(local)), at: local };
    }
    this.prev = body ? { body, at: local } : null;
    this.onFrame(local, body, body ? world : null);
  }

  private stopStream() {
    cancelAnimationFrame(this.loop);
    this.loop = 0;
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.video.srcObject = null;
    this.prev = null;
  }

  private next() {
    const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { captureTime?: number; presentationTime?: number }) => void) => number };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((now, meta) => this.frame(meta.captureTime ?? (meta.presentationTime ?? now) - CAPTURE_MS));
    else this.loop = requestAnimationFrame(() => this.frame(performance.now() - CAPTURE_MS - 30));
  }

  private frame(local: number) {
    if (!this.stream || !this.model) return;
    const v = this.video;
    const each = !this.shares || this.cost < 12 ? 1 : this.cost < 26 ? 2 : 3;
    if (v.readyState >= 2 && v.currentTime !== this.lastVideoTime && ++this.pictures % each === 0) {
      this.lastVideoTime = v.currentTime;
      let r: ReturnType<PoseLandmarker["detectForVideo"]> | null = null;
      const from = performance.now();
      try {
        r = this.model.detectForVideo(v, from);
      } catch {
        r = null;
      }
      this.cost += (performance.now() - from - this.cost) * 0.15;
      const k = r ? this.pick(r.landmarks) : -1;
      this.draw(k >= 0 ? r!.landmarks[k]! : null);
      this.take(k >= 0 ? r!.worldLandmarks[k]! : null, k >= 0 ? r!.landmarks[k]! : null, local);
    }
    this.next();
  }

  /** Of the people seen, this phone's player: the one nearest where they were, or at first the biggest. */
  private pick(people: Landmark[][]): number {
    let best = -1;
    let bestScore = Infinity;
    people.forEach((lm, i) => {
      const x = (lm[23]!.x + lm[24]!.x) / 2;
      const y = (lm[23]!.y + lm[24]!.y) / 2;
      const size = Math.hypot((lm[11]!.x + lm[12]!.x) / 2 - x, (lm[11]!.y + lm[12]!.y) / 2 - y);
      const score = this.mine ? Math.hypot(x - this.mine.x, y - this.mine.y) : -size;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0) {
      const lm = people[best]!;
      this.mine = { x: (lm[23]!.x + lm[24]!.x) / 2, y: (lm[23]!.y + lm[24]!.y) / 2 };
    }
    return best;
  }

  private draw(lm: Landmark[] | null) {
    const c = this.ink;
    const w = this.video.videoWidth || 640;
    const h = this.video.videoHeight || 480;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
      this.view.style.aspectRatio = `${w} / ${h}`;
    }
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, w, h);
    if (!lm) return;
    g.lineWidth = Math.max(4, w / 90);
    g.lineCap = "round";
    const wrong = performance.now() - this.wrong.at < WRONG_MS ? this.wrong.mask : 0;
    for (const [a, b, kind, part] of LINES) {
      const p = lm[a]!;
      const q = lm[b]!;
      if ((p.visibility ?? 1) < 0.4 || (q.visibility ?? 1) < 0.4) continue;
      g.strokeStyle = part >= 0 && wrong & (1 << part) ? WRONG : INK[kind]!;
      g.beginPath();
      g.moveTo(p.x * w, p.y * h);
      g.lineTo(q.x * w, q.y * h);
      g.stroke();
    }
  }
}

/**
 * The model and its WebAssembly, 17 MB (about 9 over the line), fetched as soon as they're likely to be
 * wanted: `part` is how far along, 0 to 1. The WebAssembly goes into the browser's own store, where
 * MediaPipe finds it; the model is handed over.
 */
export const ahead = { part: 0, got: null as Promise<Uint8Array | null> | null };
const BYTES = 17_000_000;
export function fetchAhead(): Promise<Uint8Array | null> {
  return (ahead.got ??= (async () => {
    let had = 0;
    const get = async (url: string, keep: boolean): Promise<Uint8Array[]> => {
      const res = await fetch(url);
      if (!res.ok || !res.body) throw new Error(`${res.status}`);
      const reader = res.body.getReader();
      const parts: Uint8Array[] = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return parts;
        if (keep) parts.push(value);
        had += value.byteLength;
        ahead.part = Math.min(0.99, had / BYTES);
      }
    };
    try {
      const wasm = (await FilesetResolver.forVisionTasks(`${FILES}/wasm`)).wasmBinaryPath;
      const [model] = await Promise.all([get(`${FILES}/pose_landmarker_lite.task`, true), get(wasm, false)]);
      const whole = new Uint8Array(model.reduce((n, p) => n + p.byteLength, 0));
      let at = 0;
      for (const p of model) {
        whole.set(p, at);
        at += p.byteLength;
      }
      ahead.part = 1;
      return whole;
    } catch {
      // (MediaPipe asks for them itself, then, and says what's wrong)
      ahead.got = null;
      return null;
    }
  })());
}

async function load(delegate: "GPU" | "CPU"): Promise<PoseLandmarker> {
  const model = await fetchAhead();
  const files = await FilesetResolver.forVisionTasks(`${FILES}/wasm`);
  return PoseLandmarker.createFromOptions(files, {
    // (a copy: it's given away, and a second try with the processor needs it too)
    baseOptions: { ...(model ? { modelAssetBuffer: model.slice() } : { modelAssetPath: `${FILES}/pose_landmarker_lite.task` }), delegate },
    runningMode: "VIDEO",
    numPoses: 2,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}
