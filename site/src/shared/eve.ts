/**
 * 零点节目 (Steve, 2026-12-30: 「明天跨年到12点后要隆重一点」, 「等这些结束后大家干一杯，然后一起大合唱」): what comes at a table once the
 * year has been counted in, one step after another, the same on every screen. The table keeps where it is, so a big
 * screen that was opened again is back in it. The next step comes when the big screen says this one is over, or when the
 * host does; without a big screen the host's phone says it. Pure: the phones, the big screen and the rooms server.
 */
import { midnightOf } from "./dj/midnight";

export const EVE_STEPS = ["sky", "lamps", "film", "words", "toast", "sing", "bye"] as const;
/**
 * `sky`: the last minute, ten to one, the year, and the fireworks (online/fire). `lamps`: everybody's wish for the year goes
 * up over the city. `film`: the big screen's own film of the year. `words`: what there is to say at its end (a film has them
 * in it). `toast`: everybody's glass. `sing`: one song, all of them. `bye`: the table as it is, for a picture together.
 */
export type EveStep = (typeof EVE_STEPS)[number];

/** with the singer, or only the music */
export type EveSong = "voice" | "music";

export type EveShow = {
  /** which midnight (shared/dj/midnight.ts) */
  key: string;
  step: EveStep;
  /** when this step begins (server time); `sky`: the midnight itself */
  at: number;
  /** counts the steps: "this one is over" is said of one of them, and only once */
  n: number;
  /** tried out before the night: nothing of it is kept */
  test?: true;
};

/** what the big screen here has ready: a film of its own (how long, s), and the song's player, which has had its tap */
export type EveHas = { film?: number; sing?: boolean };

/** What a table keeps of it. */
export type EveData = {
  /** by seat: the wish, and whether it has gone up */
  lamps: Record<string, { t: string; up?: true }>;
  has?: EveHas;
  song?: EveSong;
  show?: EveShow;
  /** the midnight that has been counted in here already (server time): no second screen counts it again. (Another one, hours away, was a phone's clock on another country's.) */
  done?: number;
};

/** What one phone or a big screen sees of it: somebody else's wish only once it has gone up. */
export type EveView = {
  lamps: { id: string; t?: string; up?: true }[];
  has?: EveHas;
  song: EveSong;
  show?: EveShow;
};

/** as long as a wish may be, for what fits a lantern: thirty characters, or sixty letters (each half as wide) */
export const LAMP_CHARS = 60;
export function lampCut(text: string): string {
  let room = LAMP_CHARS;
  const said = [...text];
  const over = said.findIndex((c) => (room -= c > "\u2e7f" ? 2 : 1) < 0);
  return over < 0 ? text : said.slice(0, over).join("").trimEnd();
}
/** a film no longer than this, s */
export const FILM_MOST = 20 * 60;
/** a tried-out one begins this long after somebody asks for it: into the last ten seconds */
export const TEST_IN_MS = 12_500;
/** from one step to the next: the last thing fades, and every screen has heard */
export const STEP_IN_MS = 900;
/** The table is told of midnight this long before at most: the last minute is part of it. */
export const EVE_TOLD_MS = 75_000;
/** Wishes, and trying it out, from this long before a new year's midnight till this long after. */
const EVE_FROM_MS = 3 * 86_400_000;
const EVE_TILL_MS = 86_400_000;

/** The 1 January there is a program for about `now`, anywhere on Earth: its key, or null. (除夕 has the countdown and the fireworks, as before.) */
export function eveKey(now: number, anyDay = false): string | null {
  const y = new Date(now + 14 * 86_400_000).getUTCFullYear();
  const utc = Date.UTC(y, 0, 1);
  return anyDay || (now > utc - EVE_FROM_MS && now < utc + EVE_TILL_MS) ? `nye${y}` : null;
}
export const isNye = (key: string) => midnightOf(key)?.kind === "nye";

/** The step after this one, or null: that was the last. `tv`: there is a big screen, for what only one can do. */
export function stepAfter(from: EveStep, e: EveData, tv: boolean): EveStep | null {
  const film = tv && !!e.has?.film;
  const there: Record<EveStep, boolean> = { sky: true, lamps: Object.keys(e.lamps).length > 0, film, words: !film, toast: true, sing: tv, bye: true };
  return EVE_STEPS.slice(EVE_STEPS.indexOf(from) + 1).find((s) => there[s]) ?? null;
}

export const eveView = (e: EveData, pid: string): EveView => ({
  lamps: Object.entries(e.lamps).map(([id, l]) => ({ id, ...(l.up || id === pid ? { t: l.t } : {}), ...(l.up ? { up: true as const } : {}) })),
  ...(e.has ? { has: e.has } : {}),
  song: e.song ?? "voice",
  ...(e.show ? { show: e.show } : {}),
});
