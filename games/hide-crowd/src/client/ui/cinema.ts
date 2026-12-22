// The camera's big moves, as the big games make them, and the confetti: a round opens on a low shot
// across the place that swings up into the game's view (2.4 s); someone's distraction turns the camera
// towards the passer-by's swing for a moment (as the Steam game's pans away from the action); and once
// a round is over and the last blow has landed in slow motion, the camera comes down in front of the
// winner, dancing in the middle of the crowd's ring (party.ts), while confetti bursts over them and goes
// on raining. The results stand beside them, so the shot moves over to make room (`aside`). A tagged
// player bursts into a little confetti too (as the Steam game punches the confetti out of your friends).
// With reduced motion the camera stays where it is and no confetti falls.
import * as THREE from "three";
import type { ArenaId } from "../../engine";
import { CLOSE_AFTER_MS, CLOSE_MS } from "./useLanded";

/** how long the opening shot takes to settle into the game's view */
export const INTRO_MS = 2_400;

const CONFETTI = 220;
/** a distraction's glance: how far the camera turns towards the swing (of the way), how far it moves in, how fast it goes there and back */
const GLANCE_PULL = 0.36;
const GLANCE_DOLLY = 0.08;
const GLANCE_IN_MS = 420;
const GLANCE_OUT_MS = 600;
/** the replay's camera: how far from the blow, how long it takes to get there and to go back */
const REPLAY_DISTANCE = 9.5;
const REPLAY_IN_MS = 700;
const REPLAY_OUT_MS = 650;
/** the winner's shot: how far off, how steep, and how far it swings from side to side while they dance */
const WINNER_DISTANCE = 9.2;
const WINNER_PITCH = THREE.MathUtils.degToRad(8);
const WINNER_SWING = 0.2;
/** the confetti goes on falling: this often, this many at a time */
const RAIN_EVERY_MS = 620;
const RAIN = 15;

/**
 * each place's title picture (the big screen's lobby): where the camera stands and looks, low by the crowd
 * with what's behind it in sight. Over to the left a little, so the middle of the place shows between the
 * title and the code to scan, and the crowd between the title and the players along the foot
 */
const TITLE: Record<ArenaId, { eye: readonly [number, number, number]; look: readonly [number, number, number] }> = {
  plaza: { eye: [-4.6, 5.4, 11], look: [-1.6, 1.5, -7] },
  metro: { eye: [0.6, 5, 11], look: [-2.6, 1.2, -7] },
  gallery: { eye: [-4.4, 4.8, 11.6], look: [-2, 2, -7] },
  market: { eye: [0.2, 5.6, 12], look: [-1.9, 2.3, -7] }
};
/** it drifts from side to side, this far and this slowly */
const TITLE_SWAY = 1.5;
const TITLE_SWAY_MS = 38_000;

export function titleShot(arena: ArenaId, time: number, reduced: boolean, outEye: THREE.Vector3, outLook: THREE.Vector3): void {
  const { eye, look } = TITLE[arena];
  const sway = reduced ? 0 : Math.sin((time / TITLE_SWAY_MS) * Math.PI * 2);
  outEye.set(eye[0] + sway * TITLE_SWAY, eye[1] + sway * 0.25, eye[2]);
  outLook.set(look[0] + sway * 0.4, look[1], look[2]);
}

export interface Cinema {
  /**
   * Where the camera is and looks this frame: the game's view (`eye`, `look`), or a move away from it.
   * Writes into `outEye` and `outLook`.
   */
  shot: (time: number, eye: THREE.Vector3, look: THREE.Vector3, reduced: boolean, outEye: THREE.Vector3, outLook: THREE.Vector3) => void;
  /** someone's distraction: the passer-by swung at (x, z), and the camera looks that way for `lastsMs` */
  glance: (time: number, x: number, z: number, lastsMs: number) => void;
  /** the round is over (every frame from then on): where the winner stands, or null (a draw) */
  ending: (time: number, winner: { x: number; z: number } | null, reduced: boolean) => void;
  /** the winner's photo for the poster: the same shot, square on and still (false: nobody won, the game's own view will do) */
  portrait: (outEye: THREE.Vector3, outLook: THREE.Vector3) => boolean;
  /** where on the screen the winner stands (-1 to 1 each way; the middle: 0, 0): the results take the rest */
  aside: (x: number, y: number) => void;
  /** a tagged player, knocked off their feet at (x, z): a little burst of confetti out of them */
  pop: (time: number, x: number, z: number, reduced: boolean) => void;
  /** the confetti flies, flutters and falls */
  update: (time: number, delta: number) => void;
  /**
   * the big screen's replay (every frame while it plays: where the blow was, and which side to look from;
   * null once it's over): the camera comes down low to it and drifts round it, then goes back to
   * whatever it was showing
   */
  replay: (time: number, focus: { x: number; z: number; angle: number } | null) => void;
  /** the next round on the same arena (the arena stays up between rounds): the opening shot again */
  restart: () => void;
  dispose: () => void;
}

const ease = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

/** `intro`: the round has just begun on this screen (a phone that joins mid-round gets no opening shot); `lens`: the camera, for how much it sees */
export function addCinema(scene: THREE.Scene, colors: readonly string[], intro: boolean, lens: THREE.PerspectiveCamera): Cinema {
  let introAt: number | null = intro ? null : -Infinity;
  let endedAt: number | null = null;
  const winnerAt = new THREE.Vector3();
  let hasWinner = false;
  let burstDone = false;
  let rainAt = 0;
  /** where the winner's shot puts them on the screen, and where it's asked to */
  const place = new THREE.Vector2();
  const placeAsked = new THREE.Vector2();
  const right = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const glanceAt = new THREE.Vector3();
  let glanceFrom = 0;
  let glanceUntil = 0;

  // the confetti: little cards in the room's colours
  const geometry = new THREE.PlaneGeometry(0.16, 0.09);
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
  const pieces = new THREE.InstancedMesh(geometry, material, CONFETTI);
  pieces.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pieces.count = 0;
  pieces.frustumCulled = false;
  scene.add(pieces);
  const palette = colors.map((value) => new THREE.Color(value));
  // (the colours are there from the start, so the confetti's shader is built while the round opens, not as it ends)
  pieces.setColorAt(0, palette[0] ?? new THREE.Color());
  interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: THREE.Vector3; turn: number; rate: number; born: number; life: number; color: THREE.Color }
  const flying: Piece[] = [];
  const dummy = new THREE.Object3D();
  const card = (time: number, x: number, y: number, z: number, angle: number, out: number, up: number, life: number, index: number) => {
    if (flying.length >= CONFETTI) return;
    flying.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * out,
      vy: up,
      vz: Math.sin(angle) * out,
      spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      turn: Math.random() * Math.PI * 2,
      rate: 5 + Math.random() * 9,
      born: time,
      life,
      color: palette[index % palette.length]
    });
  };
  const burst = (time: number) => {
    // (from just over the winner's head, out and only a little up: the close camera sees it rain down;
    // whatever is still falling from a tag makes room for it)
    flying.length = 0;
    for (let index = 0; index < CONFETTI; index++) {
      const angle = Math.random() * Math.PI * 2;
      card(time, winnerAt.x + Math.cos(angle) * 0.3, 2.7 + Math.random() * 0.5, winnerAt.z + Math.sin(angle) * 0.3, angle, 1.2 + Math.random() * 2.6, 0.8 + Math.random() * 1.8, 3_000 + Math.random() * 1_400, index);
    }
  };

  /** a few more cards, from high over the ring */
  const rain = (time: number) => {
    for (let index = 0; index < RAIN; index++) {
      const angle = Math.random() * Math.PI * 2;
      const away = Math.sqrt(Math.random()) * 3;
      card(time, winnerAt.x + Math.cos(angle) * away, 4.6 + Math.random() * 0.9, winnerAt.z + Math.sin(angle) * away, angle, 0.3 + Math.random() * 0.5, 0, 3_400 + Math.random() * 900, Math.floor(Math.random() * 97));
    }
  };

  // the opening shot: from low across the place, looking at its far side, swinging up into the game's view
  const offset = new THREE.Vector3();
  const startLook = new THREE.Vector3();
  const closeEye = new THREE.Vector3();
  const closeLook = new THREE.Vector3();
  // the replay: where it looks, since when, and once it's over, the shot it leaves from
  const replayAt = new THREE.Vector3();
  let replayAngle = 0;
  let replayFrom: number | null = null;
  let replayLeft: number | null = null;
  const replayEye = new THREE.Vector3();
  const replayLook = new THREE.Vector3();
  const shotEye = new THREE.Vector3();
  const shotLook = new THREE.Vector3();
  // (the shot as it was last frame: a replay eases in from wherever the camera was)
  const lastEye = new THREE.Vector3();
  const lastLook = new THREE.Vector3();
  const fromEye = new THREE.Vector3();
  const fromLook = new THREE.Vector3();
  /** the replay's shot: low, near, a slow drift round the blow, eased in from the game's view */
  const replayShot = (time: number) => {
    const since = time - (replayFrom ?? time);
    const c = ease(since / REPLAY_IN_MS);
    // (a slow drift round it, across the clear side)
    const around = replayAngle - 0.14 + (since / 1000) * 0.05;
    const pitch = THREE.MathUtils.degToRad(15);
    replayLook.set(replayAt.x, 1.0, replayAt.z);
    replayEye.set(
      replayLook.x + Math.sin(around) * Math.cos(pitch) * REPLAY_DISTANCE,
      replayLook.y + Math.sin(pitch) * REPLAY_DISTANCE,
      replayLook.z + Math.cos(around) * Math.cos(pitch) * REPLAY_DISTANCE
    );
    replayEye.lerpVectors(fromEye, replayEye, c);
    replayLook.lerpVectors(fromLook, replayLook, c);
  };
  /** the shot without the replay: the opening sweep, a distraction's glance, the move to the winner */
  const baseShot = (time: number, eye: THREE.Vector3, look: THREE.Vector3, outEye: THREE.Vector3, outLook: THREE.Vector3) => {
    outEye.copy(eye);
    outLook.copy(look);
    if (introAt === null) introAt = time;
    const k = ease((time - introAt) / INTRO_MS);
    if (k < 1) {
      offset.subVectors(eye, look);
      const distance = offset.length();
      const pitch = Math.asin(offset.y / distance);
      const yaw = Math.atan2(offset.x, offset.z);
      const r = distance * (1.22 - 0.22 * k);
      const p = THREE.MathUtils.lerp(THREE.MathUtils.degToRad(20), pitch, k);
      const y = THREE.MathUtils.lerp(-0.62, yaw, k);
      startLook.set(look.x, look.y + 1.5, look.z - 3.4);
      outLook.lerpVectors(startLook, look, k);
      outEye.set(outLook.x + Math.sin(y) * Math.cos(p) * r, outLook.y + Math.sin(p) * r, outLook.z + Math.cos(y) * Math.cos(p) * r);
      return;
    }
    if (endedAt === null) {
      // a distraction: the camera turns part of the way to the swing and moves in a little, then back
      if (time < glanceUntil) {
        const g = Math.min(ease((time - glanceFrom) / GLANCE_IN_MS), ease((glanceUntil - time) / GLANCE_OUT_MS));
        outLook.lerp(glanceAt, GLANCE_PULL * g);
        outEye.lerp(outLook, GLANCE_DOLLY * g);
      }
      return;
    }
    if (!hasWinner) return;
    // the winner: down in front of them, where the ring is open, swinging slowly from side to side as they dance
    const since = time - endedAt - CLOSE_AFTER_MS;
    if (since <= 0) return;
    const c = ease(since / CLOSE_MS);
    const drift = Math.max(0, since - CLOSE_MS) / 1000;
    const around = Math.sin(drift * 0.32) * WINNER_SWING;
    closeLook.set(winnerAt.x, 1.18, winnerAt.z);
    // (a phone held upright sees less to the sides: from a little further off)
    const off = WINNER_DISTANCE * (lens.aspect < 1 ? 1.35 : 1);
    closeEye.set(closeLook.x + Math.sin(around) * Math.cos(WINNER_PITCH) * off, closeLook.y + Math.sin(WINNER_PITCH) * off, closeLook.z + Math.cos(around) * Math.cos(WINNER_PITCH) * off);
    // (and over, so they stand where the results leave them room)
    const tall = Math.tan(THREE.MathUtils.degToRad(lens.fov) / 2) * off;
    right.set(Math.cos(around), 0, -Math.sin(around)).multiplyScalar(-place.x * tall * lens.aspect);
    upward.set(-Math.sin(around) * Math.sin(WINNER_PITCH), Math.cos(WINNER_PITCH), -Math.cos(around) * Math.sin(WINNER_PITCH)).multiplyScalar(-place.y * tall);
    closeEye.add(right).add(upward);
    closeLook.add(right).add(upward);
    outEye.lerpVectors(eye, closeEye, c);
    outLook.lerpVectors(look, closeLook, c);
  };
  return {
    shot(time, eye, look, reduced, outEye, outLook) {
      outEye.copy(eye);
      outLook.copy(look);
      if (reduced) return;
      if (replayFrom !== null) {
        replayShot(time);
        outEye.copy(replayEye);
        outLook.copy(replayLook);
      } else if (replayLeft !== null && time - replayLeft < REPLAY_OUT_MS) {
        // (just after a replay: from where it left off, back to whatever the shot is now)
        baseShot(time, eye, look, shotEye, shotLook);
        const c = ease((time - replayLeft) / REPLAY_OUT_MS);
        outEye.lerpVectors(replayEye, shotEye, c);
        outLook.lerpVectors(replayLook, shotLook, c);
      } else baseShot(time, eye, look, outEye, outLook);
      lastEye.copy(outEye);
      lastLook.copy(outLook);
    },
    replay(time, focus) {
      if (focus) {
        if (replayFrom === null) {
          replayFrom = time;
          fromEye.copy(lastEye);
          fromLook.copy(lastLook);
        }
        replayAt.set(focus.x, 0, focus.z);
        replayAngle = focus.angle;
        replayLeft = null;
      } else if (replayFrom !== null) {
        replayFrom = null;
        replayLeft = time;
      }
    },
    glance(time, x, z, lastsMs) {
      glanceAt.set(x, 0.9, z);
      glanceFrom = time;
      glanceUntil = time + Math.max(GLANCE_IN_MS, lastsMs);
    },
    pop(time, x, z, reduced) {
      if (reduced) return;
      // (from the chest, out and up: it rains down round the body as it falls)
      for (let index = 0; index < 60; index++) {
        const angle = Math.random() * Math.PI * 2;
        card(time, x, 1.3, z, angle, 0.8 + Math.random() * 2.2, 1.6 + Math.random() * 2.6, 1_400 + Math.random() * 900, index);
      }
    },
    ending(time, winner, reduced) {
      if (endedAt === null) endedAt = time;
      hasWinner = winner !== null;
      if (winner) winnerAt.set(winner.x, 0, winner.z);
      if (!burstDone && hasWinner && !reduced && time - endedAt >= CLOSE_AFTER_MS + CLOSE_MS * 0.55) {
        burstDone = true;
        rainAt = time + 1_500;
        burst(time);
      }
      if (burstDone && !reduced && time >= rainAt) {
        rainAt = time + RAIN_EVERY_MS;
        rain(time);
      }
    },
    aside(x, y) {
      placeAsked.set(x, y);
    },
    portrait(outEye, outLook) {
      if (!hasWinner) return false;
      // (a photo catches the confetti in the air: a shower of it for this one frame, then the falling cards again)
      for (let index = 0; index < 120; index++) {
        dummy.position.set(winnerAt.x + (Math.random() - 0.5) * 7.5, 1.2 + Math.random() * 3, winnerAt.z - 2.2 + Math.random() * 5);
        dummy.rotation.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
        dummy.scale.setScalar(0.8 + Math.random() * 0.5);
        dummy.updateMatrix();
        pieces.setMatrixAt(index, dummy.matrix);
        pieces.setColorAt(index, palette[index % palette.length]);
      }
      pieces.count = 120;
      pieces.instanceMatrix.needsUpdate = true;
      if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
      outLook.set(winnerAt.x, 1.32, winnerAt.z);
      outEye.set(outLook.x, outLook.y + Math.sin(WINNER_PITCH) * 9.8, outLook.z + Math.cos(WINNER_PITCH) * 9.8);
      return true;
    },
    restart() {
      replayFrom = null;
      replayLeft = null;
      introAt = null;
      endedAt = null;
      glanceUntil = 0;
      hasWinner = false;
      burstDone = false;
      place.set(0, 0);
      placeAsked.set(0, 0);
      flying.length = 0;
      pieces.count = 0;
    },
    update(time, delta) {
      place.lerp(placeAsked, 1 - Math.exp(-delta / 260));
      if (!flying.length) return;
      const step = delta / 1000;
      let live = 0;
      for (const piece of flying) {
        const age = time - piece.born;
        if (age >= piece.life) continue;
        // paper: falls slowly, sways, and the air soon takes its speed
        piece.vy = Math.max(-0.9, piece.vy - 4.5 * step);
        const drag = Math.max(0, 1 - step * 2.4);
        piece.vx *= drag;
        piece.vz *= drag;
        piece.x += (piece.vx + Math.sin(age * 0.004 + piece.rate) * 0.5) * step;
        piece.y = Math.max(0.02, piece.y + piece.vy * step);
        piece.z += piece.vz * step;
        piece.turn += piece.rate * step;
        const size = age > piece.life - 500 ? (piece.life - age) / 500 : 1;
        dummy.position.set(piece.x, piece.y, piece.z);
        dummy.quaternion.setFromAxisAngle(piece.spin, piece.turn);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        pieces.setMatrixAt(live, dummy.matrix);
        pieces.setColorAt(live, piece.color);
        flying[live++] = piece;
      }
      flying.length = live;
      pieces.count = live;
      pieces.instanceMatrix.needsUpdate = true;
      if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    }
  };
}
