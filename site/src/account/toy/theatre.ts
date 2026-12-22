/**
 * The one stage stickers come alive on: a canvas that goes into whichever sticker is playing, so a long
 * chat never has more than one toy moving, and one picture for each of the rest.
 */
import type { MoveId, Toy } from "../../shared/toy";
import { MOVE } from "./moves";
import { ToyStage } from "./stage";

let canvas: HTMLCanvasElement | null = null;
let stage: ToyStage | null = null;
let ends: (() => void) | null = null;
let timer = 0;
let turn = 0;
let idle = 0;

function stop() {
  window.clearTimeout(timer);
  turn++;
  stage?.stop();
  canvas?.remove();
  const f = ends;
  ends = null;
  f?.();
  // (nobody's touched a sticker for a while: its memory goes back)
  window.clearTimeout(idle);
  idle = window.setTimeout(() => {
    stage?.dispose();
    stage = null;
    canvas = null;
  }, 20_000);
}

/** Plays it in `host`: twice through a short move, once through a long one. `on` when it's really moving, `off` when it's over (or something else took the stage). */
export async function perform(host: HTMLElement, toy: Toy, move: MoveId, slow: boolean, on: () => void, off: () => void) {
  stop();
  window.clearTimeout(idle);
  const mine = turn;
  ends = off;
  try {
    if (!canvas || !stage) {
      canvas = document.createElement("canvas");
      canvas.className = "sticker-live";
      host.append(canvas);
      stage = new ToyStage({ canvas, toy, color: "#8c86ff", bare: true, slow });
      await stage.ready;
      stage.settle();
    } else {
      host.append(canvas);
      stage.resize();
    }
    if (mine !== turn) return;
    await stage.become(toy);
    if (mine !== turn) return;
    stage.play(move);
    stage.start();
    on();
    const { loop } = MOVE[move];
    timer = window.setTimeout(() => mine === turn && stop(), Math.min(9, loop < 3.2 ? loop * Math.ceil(3.4 / loop) : loop) * 1000);
  } catch {
    if (mine === turn) stop();
    stage = null;
    canvas = null;
  }
}
/** the page with the stickers is gone */
export function dark() {
  if (stage) stop();
}
