/** 一人一首 at a table of phones: what a phone and the big screen both work out from the room. */
import type { TuneView } from "../../shared/protocol";

/** who got the title */
export const gotIt = (v: TuneView): string[] => (v.quiz ? v.right : v.correct ? [v.correct] : []);

/** Who drinks to the song that's out: whoever missed it. One of their own: whoever brought it isn't one of those, and drinks when nobody knew it at all. */
export function drinksTo(v: TuneView, pid: string): boolean {
  if (v.free) return false;
  const got = gotIt(v);
  if (v.ours?.whose?.by?.includes(pid)) return !got.length;
  return v.quiz && !got.includes(pid) && (!v.ours || got.length > 0);
}

/** "小美、阿强", or how many when there are more than fit in a line */
export const someOf = (names: string[], zh: boolean) => (names.length > 3 ? (zh ? `${names.length} 个人` : `${names.length} people`) : names.join(zh ? "、" : ", "));
