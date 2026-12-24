/**
 * 木头人蹦迪 · the floor for the film (Dec 24): a club of its own (club/club.ts) on a canvas nobody sees,
 * wound on a picture at a time by the script's clock instead of the phone's. The same 团子, the same wood
 * and the same camera as in the game, only the night is cut down to its best moments. Whatever makes a
 * noise there is written down, with when, for film/sound.ts.
 */
import { songBpm } from "../../../shared/engine/games/freezeRound";
import type { Prop } from "../../dj/crowd/moves";
import type { ClubEvent, Tag } from "../club/club";
import type { Gels } from "../club/room";
import { cutSign, litSign, titleSign } from "../parts";
import type { Script, Take } from "./script";

export type Cast = { id: string; name: string; color: string; prop: Prop };
export type Heard = { what: ClubEvent; at: number };

/** The floor works in a phone's own pixels, so everything is as big as it is in the game. */
export const PHONE = 360;
const TALL = 640;
/** What of the picture isn't the floor's: the heading over it, the caption and an app's own buttons under it (paint.ts)... */
const FREE = { top: 86, bottom: 182, side: 14, right: 0 };
/** ...and once the board with the address is up. */
const FREE_END = { top: 62, bottom: 326, side: 14, right: 0 };
/** The film's first moment on the club's clock (ms): it has been going for a while by then. */
const ZERO = 60_000;

export async function makeStage(cast: Cast[], script: Script, winner: string | null, o: { zh: boolean; gels: Gels; font: string; wide: number; plain: boolean; /** only the end is danced here: the rest is the camera's */ ending?: boolean; heard: (h: Heard) => void; lost: () => void }) {
  const [THREE, { RoundedBoxGeometry }, { makeClub }] = await Promise.all([import("three"), import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), import("../club/club")]);
  const canvas = document.createElement("canvas");
  let at = -9;
  const club = makeClub(THREE, RoundedBoxGeometry, canvas, { gels: o.gels, wide: false, calm: false, font: o.font, close: 0.82, onEvent: (what) => at >= 0 && o.heard({ what, at }) });
  canvas.addEventListener("webglcontextlost", o.lost);
  if (o.plain) {
    // a weaker chip: without the floor's reflections or the shadows (as on the page)
    club.crowd.mirror.visible = false;
    club.renderer.shadowMap.enabled = false;
  }
  const ms = (t: number) => ZERO + t * 1000;
  const view = (free: typeof FREE) => club.resize(PHONE, TALL, o.wide / PHONE, free);
  const here = (take: Take | null, t: number, moved: string[] = []) => club.guests(cast.map((g) => ({ id: g.id, color: g.color, prop: g.prop, out: take ? take.out.includes(g.id) : !!winner && g.id !== winner, moved: moved.includes(g.id) })), ms(t));
  const lit = (take: Take) => litSign({ zh: o.zh, round: take.round, pose: take.pose, part: "play", fresh: null, fooled: false, song: take.song });

  /* what happens, and when */
  const todo: { at: number; go: () => void }[] = [];
  const when = (t: number, go: () => void) => todo.push({ at: t, go });
  const open = script.parts[0];
  if (open.k !== "open") throw new Error("no beginning");
  const before = o.ending ? { ...open.take, out: [] } : open.take;
  // before the first picture: they've danced, it has cut, and the camera has come round again
  when(-2.7, () => {
    view(FREE);
    here(before, -2.7);
    club.show({ kind: "dance", round: before.round, tempo: { bpm: songBpm(before.song), start: ms(-2.7) } }, ms(-2.7));
    // (the boards are bare: the film's own title is over them)
    club.signs(lit(before), null);
  });
  when(-1.8, () => club.show({ kind: "freeze", at: ms(-1.8), pose: before.pose, round: before.round }, ms(-1.8)));
  for (const p of script.parts) {
    if (o.ending && p.k !== "end") continue;
    if (p.k === "dance") {
      const { take } = p;
      // (they strain at the wood just before the first beat)
      when(p.at - 0.75, () => {
        club.show({ kind: "dance", round: take.round, tempo: { bpm: songBpm(take.song), start: ms(p.at) } }, ms(p.at - 0.75));
        club.signs(lit(take), null);
      });
      when(p.at, () => here(take, p.at));
    } else if (p.k === "freeze") {
      const { take } = p;
      when(p.at, () => {
        club.show({ kind: "freeze", at: ms(p.at), pose: take.pose, round: take.round }, ms(p.at));
        club.signs(lit(take), cutSign(o.zh, take.pose));
      });
      if (take.moved.length) when(p.falls, () => here(take, p.falls, take.moved));
    } else if (p.k === "end") {
      const won = cast.some((g) => g.id === winner);
      when(p.at, () => {
        view(FREE_END);
        here(null, p.at);
        club.show({ kind: "end", at: ms(p.at), winner: won ? winner : null, tempo: { bpm: songBpm(p.song), start: ms(p.music) } }, ms(p.at));
        // (whose night it was is on the board under them: nothing on the wall behind a raised arm)
        club.signs(titleSign(o.zh), null);
        if (won) club.room.uniforms.uScreen.value.y = 99;
      });
    }
  }
  todo.sort((a, b) => a.at - b.at);

  let last = -9;
  /** On to `t` (s), without a picture of it. */
  const step = (t: number) => {
    while (todo.length && todo[0].at <= t + 1e-6) {
      const next = todo.shift()!;
      // (the club goes as far as the moment it happens at)
      if (next.at > last + 0.004) {
        at = next.at;
        club.update(ms(next.at));
        last = next.at;
      }
      next.go();
    }
    at = t;
    club.update(ms(t));
    last = t;
  };
  for (let t = -2.7; t < -0.02; t += 0.045) step(t);

  return {
    canvas,
    step,
    /** On to `t` (s), and drawn: where everyone is in it. */
    show(t: number): readonly Tag[] {
      step(t);
      club.draw();
      return club.tags;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", o.lost);
      club.dispose();
      canvas.width = canvas.height = 0;
    },
  };
}
export type Stage = Awaited<ReturnType<typeof makeStage>>;
