// Who the host means to ask, and who of them hasn't answered yet (还差谁). A name on the list
// counts as answered when someone of that name has a row: the host writes 小王 and 小王 fills in.
// Letters match in any case or width, so "may" finds "May" and "Ｍａｙ". Without a list the host can
// say how many there will be (连你一共几个人): that many chairs, and the free ones are who's missing.
import { cleanText } from "./text";
import type { EventState, Person } from "./types";

/** The most names a list holds: as many as can answer. */
export const INVITED_MAX = 40;

/** Names as the host types them: one a line, or between 、，,;；. Never split at a space: "Mary Ann" is one name. */
export const splitNames = (text: string): string[] =>
  text
    .split(/[\n\r、，,;；]+/)
    .map((name) => name.trim())
    .filter(Boolean);

/** A name as compared: full-width letters made ordinary, one space between words, any case. */
const key = (name: string): string => name.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
export const sameName = (a: string, b: string): boolean => key(a) === key(b);

/** The list as kept: each name cleaned like a person's, each name once. Null when it isn't a list, or has more than `most` names. */
export function cleanInvited(input: unknown, nameMax: number, most: number): string[] | null {
  if (!Array.isArray(input)) return null;
  const out: string[] = [];
  for (const raw of input) {
    const name = cleanText(raw, nameMax);
    if (name && !out.some((had) => sameName(had, name))) out.push(name);
  }
  return out.length <= most ? out : null;
}

/** Who on the list has no row yet, in the list's order. Someone with a row has answered, even with no slot free. */
export const missing = (invited: readonly string[], people: readonly Pick<Person, "name">[]): string[] => invited.filter((name) => !people.some((p) => sameName(p.name, name)));

/** Who is still to answer: `names` where there's a list, `n` of them. `known`: the host said who, or how many, so nobody missing means everyone is in. */
export type Left = { names: string[]; n: number; known: boolean };
export function leftOf({ invited, seats }: Pick<EventState, "invited" | "seats">, people: readonly Pick<Person, "name">[]): Left {
  if (invited.length === 0) return { names: [], n: Math.max(0, seats - people.length), known: seats > 0 };
  const names = missing(invited, people);
  return { names, n: names.length, known: true };
}
/** Everyone the host means to ask has answered. (One alone is most often the host.) */
export const everyoneIn = (state: Pick<EventState, "invited" | "seats">, people: readonly Pick<Person, "name">[]): boolean => people.length >= 2 && (({ n, known }) => known && n === 0)(leftOf(state, people));

/**
 * Who to ask next time (同一帮人再约): the host's list, then everyone else who answered, each name
 * once, without the host's own name; at most `most`.
 */
export function crewOf(invited: readonly string[], people: readonly Pick<Person, "name">[], self: string | null, most = INVITED_MAX): string[] {
  const out: string[] = [];
  for (const name of [...invited, ...people.map((p) => p.name)]) {
    if (out.length >= most) break;
    if ((self === null || !sameName(name, self)) && !out.some((had) => sameName(had, name))) out.push(name);
  }
  return out;
}

/** `names` with those of `more` not on it yet: a remembered list brought onto what is already typed. */
export const withNames = (names: readonly string[], more: readonly string[]): string[] => [...names, ...more.filter((name) => !names.some((had) => sameName(had, name)))];
