/**
 * Pictures of toys, off stage: one small ToyStage nobody sees, made when a picture is first asked for and
 * let go a while after the last. Jobs wait their turn. Loaded only by what shows them (stickers, the
 * evening's photo).
 */
import type { MoveId, Toy } from "../../shared/toy";
import { packToy } from "../../shared/toy";
import { MOVE } from "./moves";
import { ToyStage } from "./stage";

let stage: Promise<ToyStage> | null = null;
let queue: Promise<unknown> = Promise.resolve();
let idle = 0;

async function open(toy: Toy): Promise<ToyStage> {
  const s = new ToyStage({ canvas: document.createElement("canvas"), toy, color: "#8c86ff", still: true, bare: true });
  await s.ready;
  s.stop();
  await s.readyProps();
  // (drawn once, so its shadow is there for the pictures that don't draw one of their own)
  s.step(0.016);
  s.draw();
  return s;
}
/** Does this with the studio's stage, once whoever asked before is done. */
export function inStudio<T>(toy: Toy, job: (s: ToyStage) => T | Promise<T>): Promise<T> {
  const turn = queue.then(async () => {
    window.clearTimeout(idle);
    stage ??= open(toy);
    try {
      const s = await stage;
      await s.dress(toy);
      return await job(s);
    } catch (e) {
      // (a lost graphics context, a file that didn't come: the next one starts afresh)
      const broken = stage;
      stage = null;
      void broken?.then((s) => s.dispose(), () => {});
      throw e;
    } finally {
      idle = window.setTimeout(() => {
        const old = stage;
        stage = null;
        void old?.then((s) => s.dispose(), () => {});
      }, 9000);
    }
  });
  queue = turn.catch(() => {});
  return turn;
}

/** how a sticker is framed; the live one stands in the same place (Sticker.tsx) */
export const STICKER = { w: 150, h: 190 };
const kept = new Map<string, Promise<HTMLCanvasElement>>();

/** A toy caught in the middle of a move, see-through behind. The last sixty stay at hand. */
export function stillOf(toy: Toy, move: MoveId): Promise<HTMLCanvasElement> {
  const key = `${move}:${packToy({ ...toy, move: "idle" })}`;
  let p = kept.get(key);
  if (p) kept.delete(key);
  else {
    const k = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    p = inStudio(toy, (s) => s.shot({ w: STICKER.w * k, h: STICKER.h * k, view: "full", yaw: 10, move, at: s.stillOf(move) * MOVE[move].loop }));
    p.catch(() => kept.delete(key));
  }
  kept.set(key, p);
  if (kept.size > 60) kept.delete(kept.keys().next().value!);
  return p;
}

let tray: { key: string; pics: Promise<HTMLCanvasElement[]> } | null = null;
/** Your own toy in every move, for the tray (kept until it's dressed differently). */
export function everyMove(toy: Toy, moves: readonly MoveId[], px: number): Promise<HTMLCanvasElement[]> {
  const key = `${packToy({ ...toy, move: "idle" })}.${px}.${moves.join()}`;
  if (tray?.key === key) return tray.pics;
  const pics = inStudio(toy, (s) => s.sheet(moves.map((move) => ({ toy, move })), "full", px));
  tray = { key, pics };
  pics.catch(() => tray?.key === key && (tray = null));
  return pics;
}
