/** What a 公仔 does in each of its moods at a table (shared/seat.ts), and the one picture they all go in. */
import type { SeatMood } from "../../shared/seat";
import type { MoveId } from "../../shared/toy";
import type { Mood as Feeling } from "./face";
import { P, type Pose } from "./pose";

/** `turn`: the whole of it, in degrees; `pose`: on top of the move's own; `holds`: with what the move has in its hand; `heart`: one floats over its right hand, so far from it */
export type Caught = { move: MoveId; holds?: boolean; heart?: [number, number, number]; at?: number; mood?: Feeling; blink?: number; look?: [number, number]; open?: number; turn?: number; pose?: (p: Pose) => void };

const head = (yaw: number, pitch = 0, roll = 0) => (p: Pose) => {
  p[P.hdY] = yaw;
  p[P.hdP] = pitch;
  p[P.hdR] = roll;
};
const arms = (up: number, fwd: number, up2: number, fwd2: number) => (p: Pose) => {
  p[P.Lu] = p[P.Ru] = up;
  p[P.Lf] = p[P.Rf] = fwd;
  p[P.Lu2] = p[P.Ru2] = up2;
  p[P.Lf2] = p[P.Rf2] = fwd2;
};
const raise = (up: number, fwd: number, up2: number, fwd2: number) => (p: Pose) => {
  p[P.Ru] = up;
  p[P.Rf] = fwd;
  p[P.Ru2] = up2;
  p[P.Rf2] = fwd2;
};
export const CAUGHT: Record<SeatMood, Caught> = {
  idle: { move: "idle" },
  blink: { move: "idle", blink: 1 },
  left: { move: "idle", turn: -13, look: [-0.8, -0.15], pose: head(-15) },
  right: { move: "idle", turn: 13, look: [0.8, -0.15], pose: head(15) },
  down: { move: "idle", look: [0, -0.8], pose: head(0, 13) },
  happy: { move: "idle", mood: { eye: "smile", mouth: "grin", blush: 0.7 }, pose: head(0, -4) },
  cheer: { move: "cheer", at: 0.3, mood: { eye: "smile", mouth: "open" }, open: 0.7, pose: (p) => ((p[P.y] = 0), (p[P.sq] = 0)) },
  wave: { move: "wave", at: 0.36, mood: { mouth: "grin" }, pose: (p) => ((p[P.y] = 0), (p[P.sq] = 0)) },
  wow: { move: "idle", mood: { eye: "wide", mouth: "o" }, pose: arms(66, 40, 138, 52) },
  dizzy: { move: "idle", mood: { eye: "spiral", mouth: "tiny" }, pose: (p) => (arms(84, 10, 74, 30)(p), head(0, 2, 9)(p)) },
  squeeze: { move: "idle", mood: { eye: "squeeze", mouth: "grit" }, pose: arms(52, 60, 100, 96) },
  sleep: { move: "idle", mood: { eye: "closed", mouth: "tiny" }, pose: head(6, 15, 13) },
  // (the words: a glass up beside its face, a long drink from it, a belly laugh, a heart)
  toast: { move: "cheers", holds: true, at: 0.19, mood: { eye: "smile", mouth: "open", blush: 0.6 }, open: 0.7, pose: (p) => (raise(104, 26, 112, 26)(p), (p[P.sq] = 0), head(0, -4, 6)(p)) },
  drink: { move: "cheers", holds: true, at: 0.56, mood: { eye: "closed", mouth: "o", blush: 0.4 }, pose: (p) => (raise(88, 78, 150, 118)(p), (p[P.sq] = 0)) },
  laugh: { move: "laugh", at: 0.35, mood: { eye: "squeeze", mouth: "open", blush: 0.5 }, open: 1 },
  love: { move: "heart", at: 0.62, heart: [-0.12, 0.35, 0.16], mood: { eye: "smile", mouth: "grin", blush: 0.8 }, pose: (p) => ((p[P.y] = 0), (p[P.sq] = 0)) },
};

/** The moods as they were drawn, see-through behind, made into the one picture that is kept. */
export function seatPicture(moods: HTMLCanvasElement, night: string): HTMLCanvasElement {
  const { width: w, height: h } = moods;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h * 2;
  const g = c.getContext("2d")!;
  g.drawImage(moods, 0, 0);
  // its colours go on a little past its edge, so nothing of the dark behind shows at the rim
  g.globalCompositeOperation = "destination-over";
  for (const r of [1, 2.5, 4]) for (let i = 0; i < 8; i++) g.drawImage(moods, r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4));
  g.fillStyle = night;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over";
  // and its shape, white on black
  const m = document.createElement("canvas");
  m.width = w;
  m.height = h;
  const k = m.getContext("2d")!;
  k.drawImage(moods, 0, 0);
  k.globalCompositeOperation = "source-in";
  k.fillStyle = "#fff";
  k.fillRect(0, 0, w, h);
  g.fillStyle = "#000";
  g.fillRect(0, h, w, h);
  g.drawImage(m, 0, h);
  return c;
}
