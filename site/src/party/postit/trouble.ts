import { oops } from "../../lib/oops";

/**
 * What this game gets round by itself and a player notices all the same (a camera that won't open, an empty film, a
 * phone that can't write the words into it): told to the site, so it is on the back office's list (数据 · 出错) and
 * can be put right without a phone like theirs. Which step it was and what the browser called it, never a word of
 * anyone's.
 */
export function trouble(step: string, e?: unknown) {
  const told = new Error(`postit: ${step}${e instanceof Error ? `: ${e.name} ${e.message}`.slice(0, 120) : ""}`);
  if (e instanceof Error && e.stack) told.stack = e.stack;
  oops("error", told);
}
