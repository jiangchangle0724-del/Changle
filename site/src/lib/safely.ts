import { oops } from "./oops";

/**
 * Something that only goes along with the game (a tick, a pair of eyes, a sound): should it break, the game goes on
 * without it, and the site is told, as of any other error.
 */
export function safely<A extends unknown[], R>(does: (...a: A) => R) {
  return (...a: A): R | undefined => {
    try {
      return does(...a);
    } catch (e) {
      oops("error", e);
    }
  };
}

/**
 * A set of sounds, none of which can break anything. A phone that couldn't make one threw in the middle of a turn of
 * the bottle, or as a card came up, and took the picture or the whole screen with it.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function quietly<T extends Record<string, (...a: any[]) => unknown>>(cues: T): T {
  return Object.fromEntries(Object.entries(cues).map(([name, cue]) => [name, safely(cue)])) as T;
}
