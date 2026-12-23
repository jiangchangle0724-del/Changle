// Your own moves, at once (Steve, 2026-12-22: "多人联机玩起来还是会有延迟"). A press of Punch or Blend in
// takes a trip to the room and its frame another trip back; until then this phone goes by its own clock:
// the fist winds up and flies out, the button's wait starts, the body blends in. The room gives a punch the
// trip back out of its wind-up (engine WINDUP_LEAST_MS), so its blow lands here as this phone's fist does.
// And where the room knows better (knocked down first, a punch it turned down), its word goes.
import { BLEND_MS, PUNCH_OUT_MS, PUNCH_WINDUP_MS, type Pose } from "../engine";

/** A move this phone pressed and the room should take. */
export interface Press {
  /** when, on this phone's clock */
  at: number;
  /** what the room's frames said then of when it would be ready */
  told: number;
  /** when it's ready again, by this phone (the room's time, as this phone sees it) */
  readyAt: number;
}

/** a frame made this long past the press's own trip there and back shows it, or the room turned it down */
const DOUBT_MS = 120;
/** the room's own word, this close to ours: ours goes on, or the ring round the button would start again */
const SAME_MS = 160;
/** a press this soon before its move is ready again is kept, and thrown the moment it is */
export const EARLY_MS = 220;

/** Whether a frame made then (this phone's clock) could already have shown a press at `at`. */
const answered = (at: number, madeAt: number, trip: number) => madeAt - at > trip + DOUBT_MS;

/** When a move is ready again (the room's time, as this phone sees it): `told` by its latest frame, or sooner known from the press here. */
export function readyAgain(press: Press | null, told: number, madeAt: number, trip: number): number {
  if (!press) return told;
  if (told === press.told) return answered(press.at, madeAt, trip) ? told : press.readyAt;
  return Math.abs(told - press.readyAt) <= SAME_MS ? press.readyAt : told;
}

/** What this phone's own body does, its punch by this phone's clock. */
export class OwnPunch {
  /** the press whose punch is over with here (or was turned down): the frames' word goes from then on */
  private over = 0;
  /** the press whose punch the frames have shown, and the one that has run its course here */
  private seen = 0;
  private done = 0;

  /** `told`: the latest frame's pose of it, made at `madeAt`; `press`: this phone's latest punch (both on this phone's clock). */
  pose(told: Pose, press: number, now: number, madeAt: number, trip: number): Pose {
    if (!press || this.over === press) return told;
    // (knocked down first, or it hit a passer-by: the room's word at once)
    if (told === "stunned") {
      this.over = press;
      return told;
    }
    const punching = told === "windup" || told === "punch";
    if (punching) this.seen = press;
    else if (this.seen !== press && answered(press, madeAt, trip)) {
      this.over = press;
      return told;
    }
    const into = now - press;
    if (into < PUNCH_WINDUP_MS) return "windup";
    if (into < PUNCH_WINDUP_MS + PUNCH_OUT_MS) return "punch";
    // the room's is a moment behind ours: the fist stays out until its own is in (but once it's in here, a
    // line that stood still and brings it only now doesn't throw it again)
    if (punching) return this.done === press ? "idle" : "punch";
    this.done = press;
    if (this.seen === press) this.over = press;
    return told;
  }
}

/** Blending in, at once: `told` unless this phone has just pressed it and no frame could say so yet. */
export function ownBlend(told: Pose, press: number, now: number, madeAt: number, trip: number): Pose {
  if (!press || now - press >= BLEND_MS || answered(press, madeAt, trip)) return told;
  return told === "idle" || told === "walk" ? "glance" : told;
}
