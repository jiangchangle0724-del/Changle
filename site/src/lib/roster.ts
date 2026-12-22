/** What is done to tonight's list on the sheet where names and places are (components/PlayersSheet): one list in, the next one out. tests/crowd.test.ts. */
import type { Lang } from "../i18n";
import { isHat } from "../shared/looks";
import { dressed, MOST, numbered, seatName, someone, type Person } from "./crowd";
import { seatNumber } from "./people";

/** What anyone may be called. */
export const LONGEST = 14;

export const without = (people: Person[], id: string, lang: Lang) => numbered(people.filter((p) => p.id !== id), lang);

/** Someone takes another place; everyone between moves up by one. */
export function moved(people: Person[], id: string, to: number, lang: Lang): Person[] {
  const from = people.findIndex((p) => p.id === id);
  const at = Math.min(people.length - 1, Math.max(0, to));
  if (from < 0 || from === at) return people;
  const now = [...people];
  now.splice(at, 0, ...now.splice(from, 1));
  return numbered(now, lang);
}

/** Two people of one name would be one to a game: the second is 小明 2. */
function alone(name: string, others: readonly Person[]) {
  const taken = (x: string) => others.some((p) => p.name.toLowerCase() === x.toLowerCase());
  if (!taken(name)) return name;
  for (let n = 2; ; n++) {
    const next = `${name.slice(0, LONGEST - 3)} ${n}`;
    if (!taken(next)) return next;
  }
}

/** Someone new, at the end, while a game is on: it knows everybody else by name, so nobody else's changes. */
export const joined = (people: Person[], name: string, lang: Lang): Person[] =>
  name.trim() && people.length < MOST ? dressed([...people, { ...someone(lang, people.length + 1), name: alone(name.trim().slice(0, LONGEST), people) }]) : people;

/** Another name for one of them, and nothing else (a game is on, as above). */
export const renamed = (people: Person[], id: string, name: string): Person[] =>
  name.trim() ? people.map((p) => (p.id === id ? { ...p, name: alone(name.trim().slice(0, LONGEST), people.filter((x) => x.id !== id)) } : p)) : people;

/** The names in what someone typed or pasted: 小明、阿美 大刘. (3号 is a place, not a name.) */
export const namesIn = (text: string) =>
  (seatNumber(text.trim()) ? "" : text)
    .split(/[\s,，、;；/|]+/)
    .map((s) => s.trim().slice(0, LONGEST))
    .filter((s) => s && !seatNumber(s));

/**
 * Names written down: the first for the person chosen (`id`), if one is, the others for whoever has none
 * yet, going round from there, and new people for what is left. An empty line for someone chosen gives them
 * their number back.
 */
export function written(people: Person[], text: string, lang: Lang, id?: string): Person[] {
  const now = [...people];
  const put = (at: number, name: string) => {
    now[at] = { ...now[at], name: alone(name, now.filter((_, i) => i !== at)) };
  };
  let names = namesIn(text);
  const chosen = id ? now.findIndex((p) => p.id === id) : -1;
  if (chosen >= 0) {
    // (Mary Ann, written for one person, is one name; 小明 阿美 are two)
    if (names.length === 2 && /^\s*[A-Za-z'.-]+ [A-Za-z'.-]+\s*$/.test(text)) names = [text.trim().slice(0, LONGEST)];
    if (names.length) put(chosen, names[0]);
    else now[chosen] = { ...now[chosen], name: seatName(lang, chosen + 1) };
    names = names.slice(1);
  }
  let from = chosen;
  for (const name of names) {
    let at = now.findIndex((p, i) => i > from && seatNumber(p.name));
    if (at < 0) at = now.findIndex((p) => seatNumber(p.name));
    if (at < 0) {
      if (now.length >= MOST) break;
      at = now.push(someone(lang, now.length + 1)) - 1;
    }
    put(at, name);
    from = at;
  }
  return dressed(numbered(now, lang));
}

/** Somebody who has been here before sits down, looking as they did unless someone has that on: where the one chosen is (`id`), if that seat has no name yet, or the first that has none, or a new one. */
export function welcomed(people: Person[], who: Pick<Person, "name" | "c" | "h">, lang: Lang, id?: string): Person[] {
  const free = (p?: Person) => !!p && !!seatNumber(p.name);
  const chosen = people.findIndex((p) => p.id === id);
  let at = free(people[chosen]) ? chosen : people.findIndex((p) => free(p));
  const now = [...people];
  if (at < 0) {
    if (now.length >= MOST) return people;
    at = now.push(someone(lang, now.length + 1)) - 1;
  }
  const others = now.filter((_, i) => i !== at);
  const c = typeof who.c === "number" && !others.some((p) => p.c === who.c) ? who.c : now[at].c;
  const h = isHat(who.h) && !others.some((p) => p.h === who.h) ? who.h : now[at].h;
  now[at] = { ...now[at], name: alone(who.name.slice(0, LONGEST), others), c, h };
  return dressed(numbered(now, lang));
}
