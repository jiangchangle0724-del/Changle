import type { T } from "../../i18n";
import type { Fx, GameAction, GameId, GameView, PenaltyKind, SpinScope } from "../protocol";

/** What a game may do to the room. One instance per call; `now` is fixed for the call. */
export interface Api {
  now: number;
  /** The host set the table's own penalty instead of drinking: no line may tell anyone to drink. */
  customPenalty: boolean;
  rand(): number;
  int(n: number): number;
  shuffle<X>(a: X[]): X[];
  /** Seated player ids in seat order (not those just watching). */
  ids(): string[];
  /** One of `ids()`: a player, not someone just watching. */
  has(pid: string): boolean;
  /** Seated (playing or just watching) and with the app open right now. */
  online(pid: string): boolean;
  /** What they are called at this table: "" once they have left (the rooms server knows; a one-phone stand-in needn't). */
  name?(pid: string): string;
  isHost(pid: string): boolean;
  /** A seat's name, for a line that has to say it (a card about someone at the table). In a room only. */
  nameOf?(pid: string): string;
  /** Everyone is where they really sit (RoomView.placed): `ids()` goes round the table as a clock does, the next one on your left. In a room only. */
  placed?: boolean;
  /** Who is known to sit where (the same way round), when anybody is: somebody who has just come isn't yet. In a room only. */
  seated?: string[];
  /** Signed in with one of the site owner's accounts (only the rooms server knows; false elsewhere). */
  isOwner(pid: string): boolean;
  /** local runs only: a new year's midnight on any day (Host.anyDay) */
  anyDay?: boolean;
  /** The id after `after` in seat order (restricted to `among` when given). */
  next(after: string | null, among?: string[]): string;
  /** The id before `before` in seat order. */
  prev(before: string, among?: string[]): string;
  /** `say`: what to do instead of drinking, when the game names it (push-ups, a dare). */
  penalty(who: string[], kind: PenaltyKind, note?: T, opts?: { buddy?: string; delay?: number; say?: T; times?: number; much?: T; glass?: [number, number]; quiet?: boolean }): void;
  /** Penalties given a `delay` that hasn't run out land now: what they were waiting for is over. In a room only. */
  land?(): void;
  fx(fx: Fx, pid?: string, data?: number[]): void;
  /** These players have just won a match of this game (a team, a side, a tie: all of them): tonight's record at the table counts it. */
  won(pids: string[]): void;
  spin(scope: SpinScope, by: string, index: number, delta: number, duration: number): void;
  /** Set (or replace) a game timer; it fires `timer(key)` on the game. */
  timer(key: string, at: number, data?: unknown): void;
  clear(key: string): void;
  resetStrokes(): void;
  /**
   * This action changed nothing that can't wait for the next save: send it now, store it later (a
   * tap that comes many times a minute, like the DJ booth's 🔥). Only for actions that set no timer
   * and give no penalty.
   */
  light(): void;
  /**
   * This action changed nothing the table needs to hear now: send nothing, store nothing (a tap the
   * game turned away, or one it keeps to add a moment later). Anything it did keep goes out with
   * the next change. `keep`: store that now, all the same (a room nobody touches for ten seconds is
   * put to sleep, and wakes up with what was stored).
   */
  quiet(keep?: boolean): void;
}

export interface GameDef<S> {
  id: GameId;
  min: number;
  /** a big screen opening a table for this game starts it straight away (the DJ booth) */
  auto?: boolean;
  /** it's played on a page of its own: nobody's line to this table is open meanwhile, and they are all still in the game */
  out?: boolean;
  /** moves someone just watching may still make (木头人蹦迪: a phone on the table judging through its camera) */
  watcherActs?: readonly string[];
  init(api: Api): S;
  act(s: S, pid: string, g: GameAction, api: Api): void;
  /**
   * What a big screen showing the table may tell the game (the booth's speaker); seats use `act`.
   * True when it changed something (anything else costs nothing: a screen can't be kicked).
   */
  screen?(s: S, sid: string, g: GameAction, api: Api): boolean;
  /** A big screen's line closed (its page shut, its Wi-Fi gone). */
  screenGone?(s: S, sid: string, api: Api): void;
  view(s: S, pid: string, api: Api): GameView;
  timer?(s: S, key: string, data: unknown, api: Api): void;
  join?(s: S, pid: string, api: Api): void;
  leave?(s: S, pid: string, api: Api): void;
  /** They said on their phone that they have done their penalty (Action "drank"), the one that landed `at`. True when the table has something new to hear. */
  drank?(s: S, pid: string, api: Api, at: number): boolean;
  /** The host may put people in other seats now (Actions "sit" and "line"): nothing going on counts on a place in `ids()`. */
  reseat?(s: S): boolean;
  /** Somebody who came late may be put between two of the others now (Action "beside"). Left out: whenever all of them may be. */
  squeeze?(s: S): boolean;
  /** They sit elsewhere now: all of them (`all`), or somebody who came late has said where they are. */
  reseated?(s: S, api: Api, all: boolean): void;
  /** A seated player's phone dropped off (on: false) or came back (on: true) mid-game. */
  presence?(s: S, pid: string, on: boolean, api: Api): void;
  canStroke?(s: S, pid: string): boolean;
  /** A game's big, rarely changing data (the DJ booth's song list), fetched over HTTP instead of sent with every view. */
  data?(s: S): unknown;
}

export const t = (zh: string, en: string): T => ({ zh, en });

/** The line that fits the table's penalty: `drink` by default, `custom` when the host set their own. */
export const byPenalty = (api: Api, drink: T, custom: T): T => (api.customPenalty ? custom : drink);

export function range(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}

export function clean(text: unknown, max: number) {
  return String(text ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function num(v: unknown, lo: number, hi: number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.min(hi, Math.max(lo, n));
}

export function intIn(v: unknown, lo: number, hi: number): number | null {
  const n = num(v, lo, hi);
  return n === null ? null : Math.round(n);
}
