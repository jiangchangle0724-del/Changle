// 我的护照 · My passport: every city this phone's player has been to, over all their games, and every city they have owned.
// A game's own passport starts empty each time (the stamps of ps[].stamps); this one fills up from game to game. It's
// kept on the phone, with nobody to sign in to and nobody told. A region whose cities have all been visited gives a pair of
// dice (diceLooks.ts), which everybody at the table sees thrown; having owned every city gives the gold ones.
// It's read off the game as it stands (who has which stamps, who owns what), so nothing is counted twice and a page
// loaded again loses nothing.
import { useEffect, useState } from "preact/hooks";
import { CITIES, CITY_SPACE, GROUPS } from "../engine";
import { DICE, type DiceId, type RoomView, type TeamView } from "../room/protocol";
import { DICE_OF } from "./diceLooks";

const KEY = "bt.passport";

export interface Album {
  /** City ids, in the order they were first visited, and first owned. */
  been: string[];
  own: string[];
  /** The dice picked (only ever a pair that's been earned). */
  dice: DiceId;
  /** The stamps that have been looked at in the album: a new one comes down as it's opened. */
  seen: string[];
  /** The game being played or just over (when it started), and what was in here as it began. */
  game: { at: number; been: string[]; own: string[] } | null;
}

const IDS = new Set(CITIES.map((c) => c.id));
const ids = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((y): y is string => typeof y === "string" && IDS.has(y)))] : []);
const fresh = (): Album => ({ been: [], own: [], dice: "ivory", seen: [], game: null });

/** What was kept, as far as it makes sense. */
export function readAlbum(raw: string | null): Album {
  try {
    const a = JSON.parse(raw ?? "null") as Partial<Record<keyof Album, unknown>> | null;
    if (!a || typeof a !== "object") return fresh();
    const own = ids(a.own);
    const been = ids([...ids(a.been), ...own]);
    const g = a.game as { at?: unknown; been?: unknown; own?: unknown } | null | undefined;
    const out: Album = { been, own, dice: "ivory", seen: ids(a.seen), game: g && typeof g.at === "number" ? { at: g.at, been: ids(g.been), own: ids(g.own) } : null };
    if (DICE.includes(a.dice as DiceId) && earned(out).includes(a.dice as DiceId)) out.dice = a.dice as DiceId;
    return out;
  } catch {
    return fresh();
  }
}

export const citiesOf = (group: number) => CITIES.filter((c) => c.group === group);
/** Whether every city of a region has been visited. */
export const filled = (a: Pick<Album, "been">, group: number): boolean => citiesOf(group).every((c) => a.been.includes(c.id));
/** The dice earned so far, ivory first. */
export function earned(a: Pick<Album, "been" | "own">): DiceId[] {
  return ["ivory", ...GROUPS.filter((g) => filled(a, g.id)).map((g) => DICE_OF[g.id]), ...(a.own.length >= CITIES.length ? (["gold"] as const) : [])];
}
/** The region nearest to being filled, and what it still wants: what to play for next. Null once all are. */
export function nextUp(a: Pick<Album, "been">): { group: number; missing: string[] } | null {
  const left = GROUPS.map((g) => ({ group: g.id, missing: citiesOf(g.id).flatMap((c) => (a.been.includes(c.id) ? [] : [c.id])) })).filter((x) => x.missing.length);
  // (the fewest still wanting; of two, the one with more in it already)
  return left.sort((x, y) => x.missing.length - y.missing.length || citiesOf(y.group).length - citiesOf(x.group).length)[0] ?? null;
}

/** What a game has just put in. */
export interface News {
  been: string[];
  own: string[];
  /** The dice that came with it. */
  dice: DiceId[];
}

/**
 * The album with what the game `at` (when it started) has in it so far for this phone's teams: `been`, the cities they have
 * stamps of, `own`, the ones they own. The same album when there's nothing new. Dice just earned are the ones thrown from here on.
 */
export function addTo(a: Album, at: number, been: readonly string[], own: readonly string[]): { album: Album; news: News | null } {
  let album = a;
  if (a.game?.at !== at) album = { ...a, game: { at, been: a.been, own: a.own } };
  const nb = [...new Set([...been, ...own])].filter((x) => IDS.has(x) && !a.been.includes(x));
  const no = [...new Set(own)].filter((x) => IDS.has(x) && !a.own.includes(x));
  if (!nb.length && !no.length) return { album, news: null };
  album = { ...album, been: [...a.been, ...nb], own: [...a.own, ...no] };
  const had = earned(a);
  const dice = earned(album).filter((x) => !had.includes(x));
  if (dice.length) album = { ...album, dice: dice[dice.length - 1] };
  return { album, news: { been: nb, own: no, dice } };
}

/** What the game that's on, or just over, has added: in the order it came. */
export const gained = (a: Album): { been: string[]; own: string[] } =>
  a.game ? { been: a.been.filter((x) => !a.game!.been.includes(x)), own: a.own.filter((x) => !a.game!.own.includes(x)) } : { been: [], own: [] };

// ---------- on this phone ----------

let now: Album | null = null;
const subs = new Set<() => void>();

export function album(): Album {
  if (!now) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      // (private mode: for this visit only)
    }
    now = readAlbum(raw);
  }
  return now;
}
function keep(a: Album) {
  if (a === now) return;
  now = a;
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch {
    // (full, or private mode: it's still right until the page goes)
  }
  for (const f of subs) f();
}

export function useAlbum(): Album {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return album();
}

/** Throw these from here on. */
export function pickDice(dice: DiceId) {
  const a = album();
  if (earned(a).includes(dice)) keep({ ...a, dice });
}
/** Everything in it has been looked at. */
export function lookedAt() {
  const a = album();
  if (a.been.some((x) => !a.seen.includes(x))) keep({ ...a, seen: a.been });
}

/** This phone's teams: its own, or, on a phone that several people share, all of theirs (gone broke or not). */
export const myTeams = (v: Pick<RoomView, "teams" | "you" | "settings">): TeamView[] => v.teams.filter((x) => (v.settings.hotseat ? !x.bot : x.id === v.you.team));

/** Put in what the game on this screen has for this phone's teams. What was new in it, or null. */
export function noteGame(v: RoomView): News | null {
  const g = v.game;
  const seats = g ? myTeams(v).flatMap((x) => (x.seat === null ? [] : [x.seat])) : [];
  if (!g || !seats.length) return null;
  const been = seats.flatMap((seat) => g.s.ps[seat]?.stamps ?? []);
  const own = CITIES.filter((c) => seats.includes(g.s.deeds[CITY_SPACE[c.id]]?.owner ?? -1)).map((c) => c.id);
  const { album: next, news } = addTo(album(), g.startedAt, been, own);
  keep(next);
  return news;
}
