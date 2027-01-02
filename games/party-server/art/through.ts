// The page behind scripts/through-check.cjs: a teacher in a song's costume through every move of its dance, every part
// of it in one flat colour, and wherever a small island of one part lies inside another.
import { LinearSRGBColorSpace, NoToneMapping, PerspectiveCamera, Scene, WebGLRenderer, type Material, type Mesh } from "three";
import { poseOf, type Doing } from "../src/client/coach/moves";
import { gripsOf } from "../src/client/stage/hands";
import { unpackHead } from "../src/client/stage/head";
import { outfitOf } from "../src/client/stage/outfits";
import { unpackSuit } from "../src/client/stage/suit";
import { Teacher } from "../src/client/stage/teacher";
import { SONGS, songMoves } from "../src/shared/songs";

const W = 360;
const H = 660;
/** how much of the world the picture's height is (m), and the height it looks at */
const TALL = 2.25;
const MID = 1.03;
/** smaller than this is the edge of something, bigger is the thing itself (pixels; one is 3.4 mm) */
const LEAST = 7;
const MOST = 500;

const r = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
r.setSize(W, H);
r.outputColorSpace = LinearSRGBColorSpace;
r.toneMapping = NoToneMapping;
const gl = r.getContext();
const px = new Uint8Array(W * H * 4);
const get = async (n: string) => new Uint8Array(await (await fetch(`/coach/${n}.gz`)).arrayBuffer());

/** [move, beat, seen from (degrees), what, inside what, how big (pixels), where: aside and up (m)] */
export type Island = [string, number, number, string, string, number, number, number];

/** every part of it in a colour of its own, as a number in the red: a suit's colours from 1, the head and the hair */
function flat(t: Teacher): void {
  t.mesh.traverse((m) => {
    const mat = (m as Mesh).material as Material | undefined;
    if (!mat || Array.isArray(mat)) return;
    const kind = mat.customProgramCacheKey();
    const was = mat.onBeforeCompile.bind(mat);
    const red = kind.startsWith("teacher") ? "(float(slot) + 1.0) / 255.0" : kind.startsWith("head") ? "0.784" : "0.863";
    mat.onBeforeCompile = (s, x) => {
      was(s, x);
      s.fragmentShader = s.fragmentShader.replace("#include <dithering_fragment>", `gl_FragColor = vec4(${red}, 0.0, 0.0, 1.0);`);
    };
    mat.customProgramCacheKey = () => `flat ${kind}`;
  });
}

/** the picture's islands: each patch of one colour that's small and has hardly anything but one other round it */
function islands(names: readonly string[]): [string, string, number, number, number][] {
  const out: [string, string, number, number, number][] = [];
  const name = (c: number) => (c >= 219 ? "hair" : c >= 199 ? "head" : (names[c - 1] ?? String(c)));
  const seen = new Uint8Array(W * H);
  const q = new Int32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (seen[i]) continue;
    const c = px[i * 4]!;
    const rim = new Map<number, number>();
    let [a, b, sx, sy, round] = [0, 1, 0, 0, 0];
    q[0] = i;
    seen[i] = 1;
    while (a < b) {
      const j = q[a++]!;
      const x = j % W;
      const y = (j - x) / W;
      sx += x;
      sy += y;
      for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const n = Y * W + X;
        const o = px[n * 4]!;
        if (o !== c) rim.set(o, (rim.get(o) ?? 0) + 1), round++;
        else if (!seen[n]) (seen[n] = 1), (q[b++] = n);
      }
    }
    if (c === 0 || b < LEAST || b > MOST || !round) continue;
    const [into, edge] = [...rim].sort((u, v) => v[1] - u[1])[0]!;
    if (into !== 0 && edge / round > 0.8) out.push([name(c), name(into), b, +(((sx / b - W / 2) * TALL) / H).toFixed(2), +(MID + ((sy / b - H / 2) * TALL) / H).toFixed(2)]);
  }
  return out;
}

async function scan(song: string, beats: readonly number[], yaws: readonly number[]): Promise<{ suit: string; found: Island[] }> {
  const o = outfitOf(song);
  const suit = unpackSuit(await get(o.suit));
  const t = new Teacher(suit, unpackHead(await get(`head-${suit.who}`)), { ...o });
  flat(t);
  const s = new Scene();
  s.add(t.mesh);
  const found: Island[] = [];
  for (const id of new Set(songMoves(SONGS.find((x) => x.id === song)!))) {
    for (const p of beats) {
      const doing: Doing = { kind: "move", id };
      t.setHands(...gripsOf(doing, p));
      t.bones.still();
      t.frame(poseOf(doing, p, 0), 0);
      for (const yaw of yaws) {
        const a = (yaw * Math.PI) / 180;
        const far = TALL / (2 * Math.tan((10 * Math.PI) / 180));
        const cam = new PerspectiveCamera(20, W / H, 0.1, 40);
        cam.position.set(Math.sin(a) * far, MID + 0.07 * far, Math.cos(a) * far);
        cam.lookAt(0, MID, 0);
        r.render(s, cam);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (const i of islands(suit.slots)) found.push([id, p, yaw, ...i]);
      }
    }
  }
  return { suit: o.suit, found };
}

Object.assign(window, { scan, songs: SONGS.map((s) => s.id), ready: true });
