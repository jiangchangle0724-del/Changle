/**
 * 投票请离桌: the players can ask somebody to leave the table, not only the host (Steve, 2027-01-01: 「玩家也可以投票踢出某个
 * 玩家」). Anybody asks; everybody else whose phone is here says yes or no; more than half of them, and that seat goes, as
 * when the host asks somebody to leave (the code lets them back in). The room counts (engine/room.ts), and nobody is
 * told who said what.
 */
export const VOTE = {
  /** how long a table has to make up its mind */
  ms: 45_000,
  /** somebody the table has just let stay can't be voted on again for this long, whoever asks */
  spareMs: 180_000,
  /** and one person asks this often at most */
  askMs: 20_000,
} as const;

export type VoteData = {
  /** which vote this is: an answer says which one it is to */
  n: number;
  who: string;
  by: string;
  /** who may answer: everybody else who had a seat when it was asked (one whose phone is asleep, once it is back) */
  can: string[];
  yes: string[];
  no: string[];
  until: number;
  /** their phone had dropped when it was asked: back at the table, there is nothing left to vote on */
  away?: true;
};

/** What a screen is told of it: how many say yes, of how many it takes, who it is up to now (`can`), and who of them has answered (not what). */
export type VoteView = { n: number; who: string; by: string; yes: number; need: number; can: string[]; voted: string[]; until: number };

/** More than half of them. */
export const needed = (voters: number) => Math.floor(voters / 2) + 1;
