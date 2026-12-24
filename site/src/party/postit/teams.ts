import type { T } from "../../i18n";
import type { PaperColor } from "./art";

/**
 * Sides to play for. A side has the colour of its paper, and a 团子 in the same colour (its number in
 * shared/looks.ts) for a table that hasn't said its names.
 */
export type Team = { paper: PaperColor; who: number; name: T };
export const TEAMS: Team[] = [
  { paper: "pink", who: 4, name: { zh: "粉队", en: "Pink" } },
  { paper: "aqua", who: 3, name: { zh: "蓝队", en: "Blue" } },
  { paper: "lime", who: 5, name: { zh: "绿队", en: "Green" } },
  { paper: "peach", who: 9, name: { zh: "橙队", en: "Orange" } },
];

/** Two to a side at least: one guesses, one acts it out. */
export const MATES = 2;
/** From this many people on there are sides; fewer take turns by themselves. */
export const SIDED = MATES * 2;
/** How many sides these people can make. */
export const mostTeams = (people: number) => Math.max(2, Math.min(TEAMS.length, Math.floor(people / MATES)));

/** Dealt out round the table, so whoever sits next to you is against you. */
export function dealOut(ids: string[], n: number): string[][] {
  const out: string[][] = Array.from({ length: n }, () => []);
  ids.forEach((id, i) => out[i % n].push(id));
  return out;
}

/** The same sides with the people who are here now: whoever has gone is out of them, whoever is new joins the smallest. */
export function tidy(teams: string[][], ids: string[], n: number): string[][] {
  if (teams.length !== n) return dealOut(ids, n);
  const out = teams.map((t) => t.filter((id) => ids.includes(id)));
  for (const id of ids)
    if (!out.some((t) => t.includes(id))) out.reduce((least, t) => (t.length < least.length ? t : least)).push(id);
  return out;
}

/** Over to the next side. */
export function cross(teams: string[][], id: string): string[][] {
  const from = teams.findIndex((t) => t.includes(id));
  if (from < 0) return teams;
  const to = (from + 1) % teams.length;
  return teams.map((t, i) => (i === from ? t.filter((x) => x !== id) : i === to ? [...t, id] : t));
}

/** Whoever goes up for a side in a round: everybody in turn. */
export const upFor = (team: string[], round: number): string | undefined => (team.length ? team[round % team.length] : undefined);
