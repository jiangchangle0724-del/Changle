// A song's short turn for another of changle.ca's games, /party/bit (shared/bits.ts): a dare in 真心话大冒险
// says everybody dances Gangnam Style, this page opens over the game in a frame of its own, the teacher
// teaches two moves, the song plays its chorus, and the game goes on where it was. It's the TV's page
// (screen.ts) with a room of its own that lives in the page (client/bitroom.ts): the same rules as every room
// (server/session.ts), with nobody else on the line, so nothing here waits for a network but the song.
//
// The page around it starts it in a tap (partyBit.start, so an iPhone lets the sound out), may skip the
// lesson or stop it, and is told how far it is (`{ bit: … }`, postMessage). Without YouTube (it isn't to
// be reached, or won't play the song here) the dance goes on to the teacher's own drums.
// ?song=<id>: which. ?tv: laid out for a big screen, with the table's people beside the teacher; without
// it, for one phone. ?lang=zh|en.
import { bitOf } from "../../shared/bits";
import type { ClientMsg, HostAction, ServerMsg } from "../../shared/protocol";

/** A room's line as screen.ts uses it: a WebSocket's (common.ts RoomSocket), or this page's own room. */
export interface Line {
  send(m: ClientMsg): void;
  pause(ms: number): void;
  readonly isOpen: boolean;
}

const root = document.documentElement;
const song = new URLSearchParams(location.search).get("song") ?? "";
/** This page is a short turn: of which song, and whether on a big screen. Null on every other page. */
export const BIT: { song: string; tv: boolean } | null = root.classList.contains("bit") ? { song: bitOf(song) ? song : "song-gangnam-style", tv: !root.classList.contains("solo") } : null;

/** Somebody at the table, for their 团子 on the stage: their name and their colour there. */
export interface Guest {
  name: string;
  color: string;
}
/** How far it is: here (its page is there), on (it has begun), dance (the lesson's over), over (all of it), gone (stopped before). */
export type BitIs = "here" | "on" | "dance" | "over" | "gone";
/** What the page around it may ask for. */
export interface PartyBit {
  /** In a tap of the page around it: the sound on, and off it goes. */
  start(o?: { people?: Guest[] }): void;
  /** They know the moves: on with the dance. */
  skip(): void;
  stop(): void;
}
/** The room that lives in the page (bitroom.ts): only this page's script has it (bitpage.ts). */
export interface OwnRoom extends Line {
  /** no song to be had: the dance goes to the teacher's own drums */
  readonly drums: boolean;
  begin(): void;
  /** what a host would press, this page presses */
  host(action: HostAction): void;
  /** The song's video stopped and doesn't come back: on without it, from where the dance was held. */
  onWithDrums(): void;
  end(): void;
}
declare global {
  interface Window {
    partyBit?: PartyBit;
    partyRoom?: (song: string, people: readonly Guest[], onMsg: (m: ServerMsg) => void) => OwnRoom;
  }
}

export const framed = window.parent !== window;
export function tell(is: BitIs) {
  if (framed) window.parent.postMessage({ bit: is, song: BIT?.song }, location.origin);
}
