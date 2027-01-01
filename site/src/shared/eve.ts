/**
 * 零点节目 (Steve, 2026-12-30: 「明天跨年到12点后要隆重一点」, 「等这些结束后大家干一杯，然后一起大合唱」; 12-31: 「在我零点之前去放这个视频」,
 * 「最后十秒就留出来，我们伴随着音乐，大家一起倒数」): what comes at a table as the year turns, one step after another, the same on
 * every screen. The big screen's own film comes first and ends on the last second of the old year. The table keeps where it is, so
 * a big screen that was opened again is back in it. The next step comes when the big screen says this one is over, or when the
 * host does; without a big screen the host's phone says it. Pure: the phones, the big screen and the rooms server.
 */
import { midnightOf } from "./dj/midnight";

export const EVE_STEPS = ["film", "sky", "words", "toast", "sing", "lamps", "bye"] as const;
/**
 * `film`: the big screen's own film of the year; its last ten seconds are the old year's. `sky`: the last minute, ten to one, the
 * year, and the fireworks (online/fire). `words`: what there is to say (a film has them in it). `toast`: everybody's glass.
 * `sing`: one song, all of them. `lamps`: everybody's wish for the year goes up over the city. `bye`: the table as it is, for a
 * picture together.
 */
export type EveStep = (typeof EVE_STEPS)[number];

/** with the singer, or only the music */
export type EveSong = "voice" | "music";

export type EveShow = {
  /** which midnight (shared/dj/midnight.ts) */
  key: string;
  step: EveStep;
  /** when this step begins (server time); `sky`: the midnight itself; `film`: its first picture (a screen that comes later joins it where it is) */
  at: number;
  /** `film`: the moment it ends on, which is the midnight; none: only watched once more */
  zero?: number;
  /** the film has been part of it: nobody needs the words as well */
  film?: true;
  /** counts the steps: "this one is over" is said of one of them, and only once */
  n: number;
  /** tried out before the night: nothing of it is kept */
  test?: true;
};

/** what the big screen here has ready: a film of its own (how long, s, to the hundredth: its end is somebody's midnight), and the song's player, which has had its tap */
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
  /** the midnight the film has begun for by itself (server time): stopped, it doesn't begin again */
  rolled?: number;
};

/** What one phone or a big screen sees of it: somebody else's wish only once it has gone up. */
export type EveView = {
  lamps: { id: string; t?: string; up?: true }[];
  has?: EveHas;
  song: EveSong;
  show?: EveShow;
  rolled?: number;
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
/** with a film, a little sooner: the end of it, and then the ten seconds */
export const TEST_FILM_MS = 24_000;
/** the film is announced this long before its first picture, s: time to sit down */
export const SOON_S = 20;
/** and with less than this to go to midnight, s, it isn't begun any more */
export const FILM_LATE_S = 25;
/** from one step to the next: the last thing fades, and every screen has heard */
export const STEP_IN_MS = 900;
/** In the last half hour, s, whoever can still get something ready is told what the big screen lacks: till then it is there for whoever looks. */
export const LACK_S = 30 * 60;
/**
 * What the big screen hasn't been given yet, of the two things that only a finger on it can do. (2026-12-31: at three minutes
 * to midnight nobody had chosen the film, and nothing had said so.)
 */
export function lacks(has: EveHas | undefined, left: number): ("film" | "sing")[] {
  if (left <= 0 || left > LACK_S) return [];
  // (with less than two minutes to go, there is no time for a film)
  return [...(has?.film || left < 120 ? [] : (["film"] as const)), ...(has?.sing ? [] : (["sing"] as const))];
}
/** The table is told of midnight this long before at most: the last minute is part of it. */
export const EVE_TOLD_MS = 75_000;
/** With a film on, every screen hears of the midnight at its end this long before it, if nobody's phone has said so. */
export const FILM_TELLS_MS = 20_000;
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

/** What is on at `now`: with the film's last second the year begins, on every screen at once, before the table has said so. */
export const stepNow = (show: EveShow, now: number): EveStep => (show.step === "film" && show.zero !== undefined && now >= show.zero ? "sky" : show.step);

/** The step after this one, or null: that was the last. `tv`: there is a big screen, for what only one can do. */
export function stepAfter(from: EveStep, e: EveData, tv: boolean): EveStep | null {
  // (a film that nobody counts down to is the end of it)
  if (from === "film") return e.show?.zero ? "sky" : null;
  const there: Record<EveStep, boolean> = { film: false, sky: false, words: !e.show?.film, toast: true, sing: tv, lamps: Object.keys(e.lamps).length > 0, bye: true };
  return EVE_STEPS.slice(EVE_STEPS.indexOf(from) + 1).find((s) => there[s]) ?? null;
}

export const eveView = (e: EveData, pid: string): EveView => ({
  lamps: Object.entries(e.lamps).map(([id, l]) => ({ id, ...(l.up || id === pid ? { t: l.t } : {}), ...(l.up ? { up: true as const } : {}) })),
  ...(e.has ? { has: e.has } : {}),
  song: e.song ?? "voice",
  ...(e.show ? { show: e.show } : {}),
  ...(e.rolled ? { rolled: e.rolled } : {}),
});
