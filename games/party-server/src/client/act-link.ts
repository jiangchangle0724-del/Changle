// What /party/act and the game it's shown in say to each other. They're both changle.ca, one in a frame
// in the other, so they talk directly: the game's page has `window.partyAct` (ActHost) before the frame
// is made, the frame has `window.partyActPage` (ActPage) once its script runs. The game's side has the
// same shapes in site/src/party/king/DanceAct.tsx (the two are built apart; tests/act.test.ts reads both).

/** wait: ready, nobody has asked for it yet. title, learn, cue (the song on its way), dance, over (the cheer). gone: that was it, or somebody stopped it. */
export type ActStep = "wait" | "title" | "learn" | "cue" | "dance" | "over" | "gone";

export interface ActWho {
  id: string;
  name: string;
  /** the number called */
  n?: number;
  color: string;
  /** what they wear at the table (site/src/shared/looks.ts), or a crown */
  hat?: string;
}

export interface ActAsk {
  /** a song's id, or a practice dance's */
  dance: string;
  who: ActWho[];
  lang: "zh" | "en";
  /** false: a second screen beside the one that's heard: it dances along, song and all, without a sound */
  sound: boolean;
  /** straight to the music */
  quick?: boolean;
  /** the line over the title: whose order it is */
  by?: string;
}

export interface ActHost {
  ask(): ActAsk;
  /** it may begin (else it gets ready and waits for go) */
  on(): boolean;
  /** the site's own sound, when it's running, and that page's performance.now() */
  audio(): { ctx: AudioContext; clock: () => number } | null;
  at(step: ActStep): void;
}

export interface ActPage {
  go(): void;
  /** they know it already: the music */
  skip(): void;
  stop(): void;
  speak(lang: "zh" | "en"): void;
}
