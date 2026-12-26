/**
 * Whoever sits in front of the camera, from the moment they are in the picture to the one that goes: who is who, their
 * faces at rest, and a meter each. No camera and no page in here: it is fed looks (cam.ts), and tests feed it too.
 */
import { calibration, grinning, hiding, laughJudge, seated, sitters, type Base, type Crack, type Face, type Hiding } from "./judge";

export const CALM_MS = 3000;
/** laughing this long while it learns, all told: then that is the face it learns (nobody waits for ever; at a table, the others are asked long before) */
export const GRIN_MS = 15_000;
type Seat = { face: Face | null; level: number; hiding: Hiding };

export class Sitting {
  /** what the picture shows over each of them (Parts.tsx reads it on every frame) */
  readonly heads: { current: Seat[] } = { current: [] };
  /** they are all in the picture */
  seen = false;
  /** look: who is there; calm: faces at rest; ready: known, not judged yet; judge; still: nothing counts */
  mode: "look" | "calm" | "ready" | "judge" | "still" = "look";
  /** how much of the three seconds is done, 0 to 1 */
  calm = 0;
  /** somebody is laughing in those three seconds: they wait for it to pass */
  laughing = false;
  onReady: (() => void) | null = null;
  onCrack: ((i: number, c: Crack) => void) | null = null;

  private spots: { x: number; y: number }[] = [];
  private calib: ReturnType<typeof calibration>[] = [];
  private judges: ReturnType<typeof laughJudge>[] = [];
  private bases: (Base | null)[] = [];
  private calmFor = 0;
  private grinFor = 0;
  private last = 0;
  private armed = false;

  constructor(readonly n: number) {
    this.clear();
  }
  private clear() {
    this.heads.current = Array.from({ length: this.n }, () => ({ face: null, level: 0, hiding: null }));
  }

  /** just watching the chairs */
  look() {
    this.mode = "look";
    this.armed = this.laughing = false;
    for (const h of this.heads.current) Object.assign(h, { level: 0, hiding: null });
  }
  /** Straight faces, please: three seconds with everyone in the picture. */
  learn() {
    this.mode = "calm";
    this.armed = this.laughing = false;
    this.calmFor = this.calm = this.grinFor = 0;
    this.calib = Array.from({ length: this.n }, calibration);
    this.judges = [];
    for (const h of this.heads.current) Object.assign(h, { level: 0, hiding: null });
  }
  /** From now on it counts (as soon as their faces are known). */
  arm() {
    this.armed = true;
    if (this.mode === "ready") this.mode = "judge";
  }
  hold() {
    this.mode = "still";
  }
  /** On with it; `i`: this one hadn't laughed after all. */
  resume(i?: number) {
    if (i !== undefined) {
      this.judges[i]?.pardon();
      if (this.heads.current[i]) this.heads.current[i].level = this.judges[i]?.level ?? 0;
    }
    this.mode = this.judges.length ? "judge" : "calm";
  }
  get known() {
    return this.judges.length > 0;
  }

  feed(faces: Face[], t: number) {
    // (an old phone that looks twice a second learns a face in eight looks; more than that between two is a gap)
    const dt = this.last ? Math.min(400, t - this.last) : 0;
    this.last = t;
    const heads = this.heads.current;
    if (this.mode === "still") return;
    if (this.mode === "look") {
      const who = sitters(faces, this.n);
      this.seen = !!who;
      heads.forEach((h, i) => (h.face = who?.[i] ?? null));
      if (who) this.spots = who.map((f) => ({ x: f.x, y: f.y }));
      return;
    }
    if (!this.spots.length) {
      const who = sitters(faces, this.n);
      this.seen = !!who;
      if (!who) return;
      this.spots = who.map((f) => ({ x: f.x, y: f.y }));
    }
    const mine = seated(faces, this.spots);
    this.seen = mine.every(Boolean);
    mine.forEach((f, i) => {
      if (f) this.spots[i] = { x: f.x, y: f.y };
      heads[i].face = f;
    });
    if (this.mode === "calm") {
      // (nobody they know in the picture: whoever sits down now is it)
      if (mine.every((f) => !f)) this.spots = [];
      this.laughing = false;
      if (!this.seen) return;
      // (somebody who grins through it couldn't be caught laughing afterwards)
      const grin = this.grinFor < GRIN_MS ? mine.map((f) => grinning(f!)) : [];
      this.laughing = grin.includes(true);
      heads.forEach((h, i) => (h.hiding = grin[i] ? "grin" : null));
      if (this.laughing) return void (this.grinFor += dt);
      mine.forEach((f, i) => this.calib[i].feed(f));
      this.calmFor += dt;
      this.calm = Math.min(1, this.calmFor / CALM_MS);
      if (this.calmFor < CALM_MS) return;
      this.bases = this.calib.map((c) => c.base());
      if (this.bases.some((b) => !b)) return;
      this.judges = this.bases.map((b) => laughJudge(b!));
      this.mode = this.armed ? "judge" : "ready";
      this.onReady?.();
      return;
    }
    if (this.mode === "ready") {
      mine.forEach((f, i) => (heads[i].hiding = f ? hiding(f, this.bases[i]!) : "gone"));
      return;
    }
    for (let i = 0; i < this.n; i++) {
      const c = this.judges[i].feed(mine[i], t);
      heads[i].level = this.judges[i].level;
      heads[i].hiding = this.judges[i].hidFor > 250 ? this.judges[i].hiding : null;
      if (c) {
        this.mode = "still";
        this.onCrack?.(i, c);
        return;
      }
    }
  }
}
