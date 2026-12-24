// /party/camera.js: the camera mode (as Just Dance 2026's: the phone stands in front of its player and
// its camera watches the whole body). The phone page (join.ts) loads it when its player turns the
// camera on, so the page itself stays small; it sets window.partyCamera.
//
// The camera's frames go to its judge (camera/match.ts) with the room's clock, and the judge tells
// the page's beat judge, beat by beat, when the player danced each beat or that they didn't. From
// there it is as with the motion sensor: the verdicts, the bars sent to the room, the TV's floor.

import type { Difficulty } from "../../../party-base/src/index";
import { spotAt, type RunBeat } from "../shared/show";
import { coachLandmarks, liveJoints, type Landmark } from "./camera/body";
import { CameraJudge, decidedAfter } from "./camera/match";
import { CameraSense, ahead, fetchAhead, type CamStatus } from "./camera/sense";
import { doingAt } from "./coach/index";
import { poseOf, type Doing } from "./coach/moves";
import { BASE } from "./coach/pose";

export interface CameraHooks {
  /** speaker time at this page's time `local` (null: the clock isn't set yet) */
  speakerNow(local: number): number | null;
  /** the beats as the room hears them and the room's difficulty, while a dance plays (else null) */
  heard(): { run: readonly RunBeat[]; difficulty: Difficulty } | null;
  /** beat i of that run was danced at speaker time t, or not (null); how alike to the coach, and the parts wrong */
  decide(i: number, t: number | null, how: { alike: number; off: number }): void;
  /** the player's joints for the TV (body.ts liveJoints), a dozen times a second */
  pose(joints: number[]): void;
  /** this device draws the stage as well */
  shares?: boolean;
}

/** How often the player's joints go to the TV (ms) */
const POSE_MS = 80;

/** From a frame being taken to the camera's judge having it (ms): the pose model's time, roughly. */
const LAG_MS = 150;

export class PhoneCamera {
  private readonly sense: CameraSense;
  private readonly judge: CameraJudge;
  private pretending = 0;

  private posedAt = -1e9;

  constructor(private readonly hooks: CameraHooks) {
    this.judge = new CameraJudge((i, t, how) => {
      // (the parts it got wrong: red on the preview a moment, as on the TV)
      this.sense.wrong = { mask: how.off, at: performance.now() };
      hooks.decide(i, t, how);
    });
    this.sense = new CameraSense((local, body, world) => {
      const t = hooks.speakerNow(local);
      if (t === null) return;
      this.judge.push(t, body);
      const h = hooks.heard();
      if (h) this.judge.decide(h.run, h.difficulty);
      if (world && local - this.posedAt >= POSE_MS) {
        const j = liveJoints(world);
        if (j) {
          this.posedAt = local;
          hooks.pose(j);
        }
      }
    });
    this.sense.shares = !!hooks.shares;
  }

  get on(): boolean {
    return this.sense.on || this.pretending !== 0;
  }
  get status(): CamStatus {
    return this.sense.status;
  }
  get facing(): "user" | "environment" {
    return this.sense.facing;
  }
  /** How alike to the coach the player has looked on the last beats, 0 to 1. */
  get alike(): number {
    return this.judge.alike;
  }
  /** The preview (the picture with the body seen drawn on it): the page puts it where it likes. */
  get view(): HTMLElement {
    return this.sense.view;
  }

  start(): Promise<boolean> {
    return this.sense.start();
  }
  flip(): Promise<boolean> {
    return this.sense.flip();
  }
  stop(): void {
    clearInterval(this.pretending);
    this.pretending = 0;
    this.sense.stop();
    this.judge.reset();
  }

  /** How hard the player is moving now, 0 to 1 (their little dancer on the TV). */
  level(local = performance.now()): number {
    return this.sense.level(local);
  }

  /** How long (ms) the player has held up both hands (`both`: well over the head), or one: the signs they give from where they dance. */
  signs(local = performance.now()): { up: number; both: number; one: number } {
    return this.sense.signs(local);
  }

  /** Its files, before it's turned on (they're likely to be wanted soon), and how much of them is here, 0 to 1. */
  prepare(): void {
    void fetchAhead();
  }
  get part(): number {
    return ahead.part;
  }

  /** How long after a beat the page's judge should wait before settling it (ms). */
  lagMs(d: Difficulty, beatMs: number): number {
    return decidedAfter(d, beatMs) + LAG_MS;
  }

  /**
   * (the checks) No camera and no model: a pretend player, 30 frames a second, dancing the coach's
   * moves `lagMs` late, another move all along (`wrong`), or standing still; with `up`, both hands
   * over their head (or one) while no dance plays.
   */
  pretend(how: { lagMs?: number; wrong?: string; still?: boolean; up?: boolean | "one" } = {}): void {
    clearInterval(this.pretending);
    this.sense.status = "nobody";
    this.pretending = window.setInterval(() => {
      const local = performance.now();
      const t = this.hooks.speakerNow(local);
      const h = this.hooks.heard();
      let lm: Landmark[] = coachLandmarks(BASE);
      const spot = t !== null && h ? spotAt(h.run, t - (how.lagMs ?? 0)) : null;
      if (spot && h && !how.still) {
        const b = h.run[spot.i]!;
        const now = doingAt(b, spot.frac);
        const doing: Doing = how.wrong ? { kind: "move", id: how.wrong } : now.doing;
        lm = coachLandmarks(poseOf(doing, how.wrong ? b.count - 1 + spot.frac : now.p, 0));
      }
      const lifted = how.up === "one" ? [16, 14] : [15, 16, 13, 14];
      if (how.up && !spot) lm = lm.map((p, i) => (!lifted.includes(i) ? p : { ...p, y: i >= 15 ? lm[0]!.y - 0.4 : (lm[11]!.y + lm[12]!.y) / 2 }));
      this.sense.take(lm, lm, local);
    }, 33);
  }
}

Object.assign(window, { partyCamera: { PhoneCamera, supported: CameraSense.supported } });
