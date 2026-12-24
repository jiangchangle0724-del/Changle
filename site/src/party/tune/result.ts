/** A finished game of 猜歌名, from one phone or a whole table of them: what the last screen and the poster are made of. */
import type { OurTheme } from "../../data/ourThemes";
import type { Rec } from "../../data/records";
import type { Look } from "./looks";
import type { Challenge } from "./challenge";
import { PTS_COLOR, type Cut } from "./ScoreDisc";

export type Finisher = { id: string; name: string; score: number; look: Look };
/** How each takes it: the best cheer, last place is dizzy (and drinks); a draw all round, and nobody lost. */
export function takes(ranked: Finisher[], p: Finisher): "win" | "lose" | "easy" {
  const top = ranked[0]?.score ?? 0;
  const last = ranked[ranked.length - 1]?.score ?? 0;
  return p.score === top && top > 0 ? "win" : p.score === last && last < top ? "lose" : "easy";
}
/** a song that played, and who got it, the soonest first */
export type PlayedSong = { key: string; t: string; by: string; art: string; link: string; got: { id: string; pts: number }[]; /** 一人一首: who brought it, and who saw that */ from?: string[]; saw?: string[] };

export type Result = {
  rec: Rec;
  /** the record's name, or the singer's */
  title: string;
  /** the best first */
  people: Finisher[];
  /** one alone: scored out of three a song, not against anyone */
  solo: boolean;
  /** the songs in order (none: a game from their own music app) */
  songs: PlayedSong[];
  /** what each was worth, without saying what they were (today's record looked at again has only this) */
  worth: { got: { id: string; pts: number }[] }[];
  /** today's record: the day it was ("" for any other) */
  day: string;
  /** 一人一首: the question everyone's song answered */
  ours?: { theme: OurTheme };
  /** the same songs and titles for a friend, if they can be sent on */
  challenge: Challenge | null;
};

export const mostOf = (r: Result) => r.worth.length * 3;

/** the game pressed into a record */
export function cutsOf(r: Result): Cut[] {
  const color = new Map(r.people.map((p) => [p.id, p.look.color]));
  return r.worth.map(({ got }) => {
    const pts = Math.max(0, ...got.map((g) => g.pts));
    return { pts, colors: !pts ? [] : r.solo ? [PTS_COLOR[pts]] : got.filter((g) => g.pts > 0 && color.has(g.id)).slice(0, 5).map((g) => color.get(g.id)!) };
  });
}

/** what someone who got this much of a record is called */
export function verdict(share: number, zh: boolean) {
  if (share >= 0.999) return zh ? "满分，行走的曲库" : "Perfect. A walking jukebox";
  if (share >= 0.8) return zh ? "KTV 麦霸" : "Karaoke royalty";
  if (share >= 0.55) return zh ? "耳朵很灵" : "Sharp ears";
  if (share >= 0.3) return zh ? "热身完毕，再来一张" : "Warmed up. One more record";
  return zh ? "这张不熟，换一张试试" : "Not your record. Try another";
}

/** A name beside Chinese words: a space where Latin letters meet them (Steve 赢了), none after a Chinese name (小美赢了). */
export const joined = (...parts: string[]) =>
  parts.reduce((a, b) => (/[A-Za-z]$/.test(a) && /^[\u3400-\u9fff]/.test(b)) || (/[\u3400-\u9fff]$/.test(a) && /^[A-Za-z]/.test(b)) ? `${a} ${b}` : a + b);

/** The one line at the end: who won, or what a score like that makes you. */
export function headline(r: Result, zh: boolean) {
  const top = r.people[0]?.score ?? 0;
  if (r.solo) return verdict(mostOf(r) ? top / mostOf(r) : 0, zh);
  const won = top > 0 ? r.people.filter((p) => p.score === top).map((p) => p.name) : [];
  if (!won.length) return zh ? "一首都没猜到，再来一张" : "Not one! Another record?";
  if (won.length > 2) return zh ? `${won.length} 个人打平` : `A ${won.length}-way tie`;
  if (won.length === 2) return zh ? joined(won[0], "和", won[1], "打平") : `${won[0]} and ${won[1]} tie`;
  return zh ? joined(won[0], "赢了") : `${won[0]} wins`;
}
