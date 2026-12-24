// What a phone's page shows (ui.tsx) and what its buttons ask for. The page's clockwork (join.ts: the
// room, the clock, the sensor, the judge) makes a PhoneView of where things stand and hands it over;
// the few things that change every frame (the word, the glow, the count) it moves by itself, through
// `live`.
import type { HostAction, How, Results, Team } from "../../shared/protocol";
import type { Mode } from "../../shared/show";
import type { VideoIs } from "../tv/solo";

export interface Mate {
  id: string;
  name: string;
  look: number;
  color: string;
  isHost: boolean;
  how: How;
  want?: string;
  team?: Team;
}

export type Screen = "join" | "joining" | "lobby" | "calibrating" | "run" | "results" | "over";

/** What's over the page: a song the host picked, everything else there is to set, or someone in the room. */
export type SheetOf = { kind: "dance"; id: string } | { kind: "more" } | { kind: "person"; id: string } | { kind: "card" };

export interface PhoneView {
  screen: Screen;
  /** changes when a new screen comes on: it comes in once */
  key: string;
  code: string;
  codeKnown: boolean;
  name: string;
  look: number;
  notice: string;
  me: Mate | null;
  mates: Mate[];
  teams: { wins: [number, number] } | null;
  /** the big screen is there */
  speaker: boolean;
  follow: How;
  motion: { can: boolean; asks: boolean; on: boolean; denied: boolean; dead: boolean };
  /** they've waved it and it felt it */
  waved: boolean;
  camera: { can: boolean; opening: boolean; on: boolean; view: HTMLElement | null; wechat: boolean };
  sheet: SheetOf | null;
  /** the picture to save or send, once drawn */
  card: { src: string; canSend: boolean } | null;
  endArmed: boolean;
  /** the teacher says nothing out loud (the host's choice) */
  quiet: boolean;
  /** the dance under way */
  run: { title: string; artist: string; id: string; lesson: boolean; teach: boolean; /** still warming up */ warm: boolean; paused: boolean; held: boolean; running: boolean; song: boolean } | null;
  results: Results | null;
  /** they've beaten their own best at this song */
  record: boolean;
  /** songs to offer after this one */
  after: string[];
  over: "noRoom" | "full" | "ended" | "badRequest" | null;
  calTaps: number;
  back: string | null;
  measure: boolean;
  /** one phone by itself (solo.tsx) */
  solo: Solo | null;
}

export interface Solo {
  /** the song the coach is showing on the stage behind this page */
  demo: string | null;
  /** getting ready for the song picked, or null (`slow`: its video is taking its time) */
  ready: { id: string; mode: Mode; step: "ask" | "tap" | "look" | "wait"; video: VideoIs; slow: boolean; seen: boolean; up: number } | null;
  /** at the results: how far along (0 to 1) the sign for the same song again (both hands up) and the next one (one hand) are, or null when the camera isn't watching for them */
  signs: { both: number; one: number } | null;
  /** the camera is to score the dances */
  scoring: boolean;
}

export interface Do {
  join(): void;
  setCode(c: string): void;
  setName(n: string): void;
  look(step: number): void;
  lang(): void;
  act(a: HostAction): void;
  start(id: string, mode: Mode): void;
  want(id: string): void;
  pick(id: string): void;
  surprise(): void;
  open(s: SheetOf | null): void;
  motion(): void;
  camera(on: boolean): void;
  flip(): void;
  calTap(e: PointerEvent): void;
  end(): void;
  again(): void;
  share(): Promise<void>;
  send(): Promise<void>;
  /** one phone by itself: start the song picked now; without the camera; or pick another */
  go(): void;
  noCamera(): void;
  unready(): void;
}

/** The parts join.ts moves every frame. */
export const live: {
  word: HTMLElement | null;
  me: HTMLElement | null;
  flash: HTMLElement | null;
  dots: HTMLElement | null;
  stage: HTMLElement | null;
  move: HTMLElement | null;
  next: HTMLElement | null;
  level: HTMLElement | null;
  finish: HTMLElement | null;
  camStatus: HTMLElement | null;
  camAlike: HTMLElement | null;
  sync: HTMLElement | null;
  clock: HTMLElement | null;
} = { word: null, me: null, flash: null, dots: null, stage: null, move: null, next: null, level: null, finish: null, camStatus: null, camAlike: null, sync: null, clock: null };
