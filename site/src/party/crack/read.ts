/** What MediaPipe's face landmarker found, as the few numbers the judge reads (judge.ts). */
import type { FaceLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { Face } from "./judge";

/** A small copy of the picture, to read colours off. */
export type Pixels = { d: Uint8ClampedArray; w: number; h: number };
/** down the middle of the mouth, from under the nose to the chin */
const DOWN = [164, 0, 13, 14, 17, 18, 200];
/** round the mouth, but not on it; and the forehead, which says how bright the room is */
const ROUND = [164, 167, 393, 57, 287, 43, 273, 18, 200, 199, 202, 422, 212, 432];
const BROW = [10, 151, 9, 8];

export function facesOf(r: FaceLandmarkerResult, px: Pixels | null, aspect: number): Face[] {
  return r.faceLandmarks.map((p, i) => {
    const score = (name: string) => r.faceBlendshapes[i]?.categories.find((c) => c.categoryName === name)?.score ?? 0;
    // (heights and widths of the picture aren't the same length)
    const far = (a: number, b: number) => Math.hypot(p[a].x - p[b].x, (p[a].y - p[b].y) / aspect, p[a].z - p[b].z);
    const box = [10, 152, 234, 454].map((k) => p[k]);
    const m = r.facialTransformationMatrixes[i]?.data;
    const turned = m ? (Math.acos(Math.max(-1, Math.min(1, m[10] / Math.hypot(m[8], m[9], m[10])))) * 180) / Math.PI : 0;
    return {
      smile: (score("mouthSmileLeft") + score("mouthSmileRight")) / 2,
      jaw: score("jawOpen"),
      wide: far(61, 291) / far(234, 454),
      turned,
      lips: px ? lipsOf(p, px) : 1,
      skin: px ? skinOf(p, px) : [],
      x: 1 - (box[0].x + box[1].x) / 2,
      y: (box[0].y + box[1].y) / 2,
      size: Math.max(...box.map((b) => b.y)) - Math.min(...box.map((b) => b.y)),
    };
  });
}

/** How uneven the skin is down the middle of the mouth: lips and the line between them, or a flat hand. */
function lipsOf(p: NormalizedLandmark[], { d, w, h }: Pixels): number {
  const light: number[] = [];
  const red: number[] = [];
  for (const k of DOWN) {
    const x = Math.round(p[k].x * w);
    const y = Math.round(p[k].y * h);
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return 1;
    const at = (y * w + x) * 4;
    const sum = d[at] + d[at + 1] + d[at + 2] + 1;
    light.push(sum);
    red.push(d[at + 1] / sum);
  }
  const off = (a: number[]) => {
    const m = a.reduce((x, y) => x + y, 0) / a.length;
    return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) / m;
  };
  return off(light) + off(red) * 2;
}

function skinOf(p: NormalizedLandmark[], { d, w, h }: Pixels): number[] {
  const at = (k: number) => {
    const s = [0, 0, 0];
    const x0 = Math.max(1, Math.min(w - 2, Math.round(p[k].x * w)));
    const y0 = Math.max(1, Math.min(h - 2, Math.round(p[k].y * h)));
    for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) for (let c = 0; c < 3; c++) s[c] += d[((y0 + y) * w + x0 + x) * 4 + c] / 9;
    return s;
  };
  const brow = BROW.flatMap(at).reduce((a, b) => a + b, 0) / (BROW.length * 3);
  return brow < 4 ? [] : ROUND.flatMap(at).map((v) => v / brow);
}
