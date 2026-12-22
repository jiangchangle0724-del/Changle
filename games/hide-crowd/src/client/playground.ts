// The lobby's warm-up, on the big screen's own page: while a table gathers, everyone who has come in is
// already in the crowd there, their 团子 over whoever they dropped into, and their phone's little stick
// walks them about (from Steve's list of what the Steam original does better: its menu is a place you can
// already run round and hit each other in). The room only passes the sticks and the punches on (room.ts
// `relays`); the crowd walks here, by the rules themselves (engine createWarmUp): 20 steps a second in
// the page, nothing for the server to work out. Nobody hides and nothing counts: it's to find yourself,
// learn the stick, and knock a friend over before the first round.
import { advanceMatch, characterForOwner, createWarmUp, enterCrowd, INPUT_STALE_MS, leaveCrowd, SIMULATION_STEP_MS, startPunch, type ArenaId, type MatchState, type Vector } from "../engine";
import type { AvatarView } from "../room/protocol";
import { wallNow } from "./now";

export interface Guest {
  seat: number;
  name: string;
}

/** one step of it, as the arena draws it */
export interface WarmFrame {
  arena: ArenaId;
  avatars: AvatarView[];
  /** the latest blow: a new number each, and what it was */
  impact: { id: number; type: "tag" | "foul" | "swing" };
  /** someone has just dropped in, or is playing: the big screen shows the whole floor (else its title picture) */
  playing: boolean;
}

export interface Playground {
  /** who's in the lobby now: whoever's new steps into the crowd, whoever's gone leaves it */
  gather(guests: readonly Guest[]): void;
  /** the place it's in (the crowd goes along) */
  go(arena: ArenaId): void;
  stick(seat: number, x: number, y: number): void;
  punch(seat: number): void;
  close(): void;
}

/** how long the big screen stays on the floor after someone drops in, and after the last push or punch */
export const DROPPED_IN_MS = 7_500;
export const PLAYED_MS = 14_000;

const idOf = (seat: number) => `seat-${seat}`;
const seatOf = (id: string | null) => (id?.startsWith("seat-") ? Number(id.slice(5)) : -1);
const r2 = (value: number) => Math.round(value * 100) / 100;

/** The warm-up without a clock of its own, for the tests: `step` moves it on to `now`. */
export class WarmUp {
  private state: MatchState;
  private readonly sticks = new Map<number, { v: Vector; at: number }>();
  private readonly names = new Map<number, string>();
  private seen: number;
  private impact: WarmFrame["impact"] = { id: 0, type: "swing" };
  private playingUntil = 0;

  constructor(
    arena: ArenaId,
    now: number,
    seed: number,
    /** who knocked out whom, by their colours */
    private readonly onBonk: (by: number, who: number) => void = () => undefined,
    /** the crowd the big screen was already showing (its demo): this one walks on from it */
    from?: MatchState | null
  ) {
    this.state = createWarmUp(now, seed, arena, from);
    this.seen = this.state.nextEventId;
  }

  gather(guests: readonly Guest[], now: number): void {
    const here = new Map(guests.map((guest) => [guest.seat, guest.name]));
    for (const body of this.state.characters) {
      if (body.kind === "player" && !here.has(seatOf(body.ownerId))) this.state = leaveCrowd(this.state, body.ownerId!);
    }
    for (const [seat, name] of here) {
      if (!this.names.has(seat)) this.play(now + DROPPED_IN_MS);
      this.state = enterCrowd(this.state, { id: idOf(seat), name }, now);
    }
    this.names.clear();
    for (const [seat, name] of here) this.names.set(seat, name);
    for (const seat of [...this.sticks.keys()]) if (!here.has(seat)) this.sticks.delete(seat);
  }

  go(arena: ArenaId): void {
    if (arena !== this.state.arena) this.state = { ...this.state, arena };
  }

  stick(seat: number, x: number, y: number, now: number): void {
    if (!this.names.has(seat)) return;
    if (x || y) this.play(now + PLAYED_MS);
    this.sticks.set(seat, { v: { x, y }, at: now });
  }

  punch(seat: number, now: number): void {
    if (!this.names.has(seat)) return;
    this.play(now + PLAYED_MS);
    this.state = startPunch(this.state, idOf(seat), now);
  }

  step(now: number): WarmFrame {
    const inputs: Record<string, Vector> = {};
    // (a phone that has gone quiet with its stick held: let go, as in a round)
    for (const [seat, { v, at }] of this.sticks) if (now - at <= INPUT_STALE_MS) inputs[idOf(seat)] = v;
    this.state = advanceMatch(this.state, now, inputs);
    for (const event of this.state.events) {
      if (event.id < this.seen) continue;
      if (event.t === "tag") {
        const by = seatOf(event.actor);
        const who = seatOf(event.target);
        if (by >= 0 && who >= 0) this.onBonk(by, who);
      }
      if (event.t === "tag" || event.t === "foul" || event.t === "swing") this.impact = { id: event.id, type: event.t };
    }
    this.seen = this.state.nextEventId;
    return { arena: this.state.arena, avatars: this.avatars(), impact: this.impact, playing: now < this.playingUntil };
  }

  /** where someone is (for the tests) */
  body(seat: number): { x: number; y: number } | null {
    const body = characterForOwner(this.state, idOf(seat));
    return body ? { x: body.x, y: body.y } : null;
  }

  private play(until: number): void {
    this.playingUntil = Math.max(this.playingUntil, until);
  }

  private avatars(): AvatarView[] {
    return this.state.characters.map((body) => {
      const avatar: AvatarView = { x: r2(body.x), y: r2(body.y), f: r2(body.facing), vx: r2(body.velocity.x), vy: r2(body.velocity.y), p: body.pose };
      const seat = body.kind === "player" ? seatOf(body.ownerId) : -1;
      if (seat >= 0) Object.assign(avatar, { n: this.names.get(seat) ?? body.name, s: seat, live: 1 });
      return avatar;
    });
  }
}

export function openPlayground(options: { arena: ArenaId; from?: MatchState | null; onFrame: (frame: WarmFrame) => void; onBonk: (by: number, who: number) => void }): Playground {
  const warm = new WarmUp(options.arena, wallNow(), Math.floor(Math.random() * 0x7fffffff), options.onBonk, options.from);
  const timer = window.setInterval(() => {
    // (a hidden page's crowd stands still: its first step back is one step, the rules cap it)
    if (!document.hidden) options.onFrame(warm.step(wallNow()));
  }, SIMULATION_STEP_MS);
  return {
    gather: (guests) => warm.gather(guests, wallNow()),
    go: (arena) => warm.go(arena),
    stick: (seat, x, y) => warm.stick(seat, x, y, wallNow()),
    punch: (seat) => warm.punch(seat, wallNow()),
    close: () => window.clearInterval(timer)
  };
}
