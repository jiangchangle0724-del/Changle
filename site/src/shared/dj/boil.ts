/**
 * 打碟 · DJ Booth: 甩表情 and 全场沸腾 (Dec 21). A face flicked up on a phone flies onto the big screen;
 * everyone's throws together fill one meter that keeps falling by itself, and full, the whole stage
 * goes off (`boil`). Pure, and the same sum on the rooms server (which says when it's full), on every
 * phone and on the big screen (which draw it from the throws they hear, no message of its own).
 */

/** What a phone can throw, in the order it shows them: 0 is 🔥, the night's heat; the last, ❄️'s own, says the floor's dragging. */
export const TOSS_FACES = [
  { face: "🔥", zh: "嗨", en: "Fire" },
  { face: "👏", zh: "鼓掌", en: "Clap" },
  { face: "❤️", zh: "爱了", en: "Love" },
  { face: "🎉", zh: "庆祝", en: "Party" },
  { face: "🍻", zh: "干杯", en: "Cheers" },
  { face: "😂", zh: "笑死", en: "Haha" },
  { face: "🌹", zh: "送花", en: "Rose" },
  { face: "🥶", zh: "冷场了", en: "Dragging" },
] as const;

export const TOSS = {
  kinds: TOSS_FACES.length,
  /** the one that says it's dragging (the room's ❄️): it doesn't fill the meter */
  cold: TOSS_FACES.length - 1,
  /** a phone gathers its throws and says them at most this often, this many at most in one message;
   *  the room takes one message per `takeMs` a phone (a little under, as the network bunches them) */
  gapMs: 250,
  takeMs: 180,
  most: 4,
} as const;

export const BOIL = {
  /** what's in the meter falls by itself: to a third of it in this long */
  tauMs: 6000,
  /** what fills it: a table of one, and more for each player after (everyone has to join in) */
  base: 22,
  each: 13,
  /** after one, the meter rests this long */
  restMs: 40_000,
  /** how long the stage goes off */
  showMs: 7000,
} as const;

export type Meter = { m: number; at: number };

/** What's in the meter at `now`. */
export const meterAt = (x: Meter, now: number) => x.m * Math.exp(-Math.max(0, now - x.at) / BOIL.tauMs);
/** `n` more throws into it. */
export const meterAdd = (x: Meter, n: number, now: number): Meter => ({ m: meterAt(x, now) + n, at: now });
/** How much fills it, for so many players with their phones on. */
export const fillOf = (players: number) => BOIL.base + BOIL.each * Math.max(0, Math.min(15, players) - 1);
/** Whether the meter rests: just after the last one. */
export const resting = (last: number, now: number) => last > 0 && now - last < BOIL.restMs;
