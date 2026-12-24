/**
 * Everybody in a picture, found on this phone: MediaPipe's pose model, the one 一起跳 has at /party/camera (built by
 * games/party-server), on the engine 木头人蹦迪 and 憋住别笑 use too (camera/engine.ts). It only ever looks at the
 * pictures the game took, after they were taken, so the phone stays cool while it is being carried about. Nothing it
 * sees leaves the phone.
 */
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { bring, ENGINE_BYTES, WASM } from "../camera/engine";
import { apiece, type Body } from "./judge";

const MODEL = "/party/camera/pose_landmarker_lite.task";
const MODEL_BYTES = 5_777_746;

let come = 0;
const told = new Set<() => void>();
/** how much of it is here, 0 to 1 */
export const coming = () => come;
export function onComing(f: () => void) {
  told.add(f);
  return () => void told.delete(f);
}

let model: Promise<PoseLandmarker> | null = null;
export function loadBodies(): Promise<PoseLandmarker> {
  model ??= (async () => {
    come = 0;
    const got = [0, 0];
    const on = (i: number) => (n: number) => {
      got[i] = n;
      const now = Math.min(0.99, (got[0] + got[1]) / (ENGINE_BYTES + MODEL_BYTES));
      if (Math.floor(now * 100) === Math.floor(come * 100)) return;
      come = now;
      for (const f of told) f();
    };
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(WASM);
    const [engine, task] = await Promise.all([bring(files.wasmBinaryPath.toString(), on(0)), bring(MODEL, on(1))]);
    const url = URL.createObjectURL(new Blob(engine, { type: "application/wasm" }));
    const bytes = new Uint8Array(await new Blob(task).arrayBuffer());
    const make = (delegate: "GPU" | "CPU") =>
      PoseLandmarker.createFromOptions({ ...files, wasmBinaryPath: url }, { canvas: document.createElement("canvas"), baseOptions: { modelAssetBuffer: bytes.slice(), delegate }, runningMode: "IMAGE", numPoses: 6, minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4 });
    try {
      // (three pictures a round: the processor is quick enough, and the same on every phone)
      return await make("CPU").catch(() => make("GPU"));
    } finally {
      URL.revokeObjectURL(url);
      come = 1;
      for (const f of told) f();
    }
  })();
  model.catch(() => {
    model = null;
  });
  return model;
}

/**
 * Everybody in this picture (which is as the phone shows it: already a mirror). The model finds people in a small
 * square, so a line of five across a room is too small for it: it looks at the whole picture, then at squares of it.
 */
export async function bodiesIn(pic: HTMLCanvasElement): Promise<Body[]> {
  const m = await loadBodies();
  const { width: W, height: H } = pic;
  const w = W / H;
  const seen: Body[] = [];
  const part = document.createElement("canvas");
  const g = part.getContext("2d")!;
  for (const side of [0, 0.72, 0.5]) {
    const long = Math.max(W, H);
    const sq = Math.round(side ? Math.min(W, H, long * side) : long);
    const steps = (len: number) => (len <= sq ? [0] : Array.from({ length: Math.ceil((len - sq) / (sq * 0.5)) + 1 }, (_, i, n = Math.ceil((len - sq) / (sq * 0.5))) => Math.round(((len - sq) * i) / n)));
    for (const x0 of steps(W))
      for (const y0 of steps(H)) {
        part.width = part.height = Math.min(512, sq);
        const k = part.width / sq;
        g.drawImage(pic, x0, y0, Math.min(sq, W - x0), Math.min(sq, H - y0), 0, 0, Math.min(sq, W - x0) * k, Math.min(sq, H - y0) * k);
        for (const points of m.detect(part).landmarks) seen.push({ w, points: points.map((p) => ({ x: (x0 + p.x * sq) / H, y: (y0 + p.y * sq) / H, v: p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 ? 0 : (p.visibility ?? 1) })) });
        // (a frame's breath for the page between two looks)
        await new Promise((r) => setTimeout(r));
      }
  }
  return apiece(seen);
}
