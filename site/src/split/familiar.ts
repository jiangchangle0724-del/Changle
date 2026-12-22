/**
 * Who you have shared ledgers with, off the ledgers on this phone: the faces a new ledger offers, so
 * that nobody types the same three names for every trip. By name, which is all a person is in a
 * ledger. And the names in what was typed, several at a time.
 */
import type { Ledger } from "./core";
import { NAME_MAX, tidy } from "./ops";

export type Familiar = {
  /** everyone else, whoever is in the most ledgers first, and of those whoever was in one last */
  people: string[];
  /** everyone else in the ledger last written in, when there were two or more */
  last: string[];
};

/** The latest anything happened in a ledger; one nobody wrote in yet says nothing, and comes last. */
const touched = (l: Ledger) => l.entries.reduce((at, e) => Math.max(at, e.at, e.gone ?? 0), 0);
const plain = (name: string) => name.normalize("NFKC").toLowerCase();

/** Never you, by any of the names you go by in them. */
export function familiar(ledgers: { ledger: Ledger; me?: string }[], me = "", most = 12): Familiar {
  const mine = new Set([plain(me), ...ledgers.flatMap(({ ledger, me: id }) => ledger.members.filter((m) => m.id === id).map((m) => plain(m.name)))]);
  const recent = [...ledgers].sort((a, b) => touched(b.ledger) - touched(a.ledger));
  const others = recent.map(({ ledger }) => ledger.members.map((m) => m.name).filter((n) => !mine.has(plain(n))));
  const seen = new Map<string, { name: string; count: number }>();
  for (const names of others)
    for (const name of names) {
      const was = seen.get(plain(name));
      if (was) was.count++;
      else seen.set(plain(name), { name, count: 1 });
    }
  return {
    people: [...seen.values()].sort((a, b) => b.count - a.count).slice(0, most).map((p) => p.name),
    last: others[0]?.length > 1 ? others[0] : [],
  };
}

/** The name you go by in the ledger you came by last (they come newest first), for a phone the site has no name for. */
export const nameOnce = (ledgers: { ledger: Ledger; me?: string }[]): string => ledgers.flatMap(({ ledger, me }) => ledger.members.filter((m) => m.id === me))[0]?.name ?? "";

/**
 * The names in what was typed: apart at commas, 、 and line ends, and at the spaces between short
 * Chinese ones (小美 大伟 are two people, Mary Ann is one).
 */
export function namesIn(text: string): string[] {
  return text
    .split(/[,，、;；\n\t]+/)
    .flatMap((part) => {
      const bits = part.trim().split(/\s+/);
      return bits.every((b) => /^\p{Script=Han}{1,4}$/u.test(b)) ? bits : [part];
    })
    .map((name) => tidy(name, NAME_MAX))
    .filter(Boolean);
}

/** The names typed that are nobody's here yet, each once, as many as there is room for. */
export function freshNames(text: string, here: string[], room: number): string[] {
  const taken = new Set(here.map(plain));
  return namesIn(text)
    .filter((name) => !taken.has(plain(name)) && !!taken.add(plain(name)))
    .slice(0, Math.max(0, room));
}
