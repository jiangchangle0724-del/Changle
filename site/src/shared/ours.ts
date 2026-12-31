import { decoysFor, seeded, sharesSinger, titleKey, type Song } from "./songs";

/**
 * 一人一首: everyone at the table sneaks a song in, then it's played as any other record, and once the title
 * is out there is one more thing to guess: whose it was. What the rooms server and one phone both work out
 * is here.
 */
export type OurSong = { song: Song; by: string[] };

/** three people, or there's nobody to guess about */
export const OURS_LEAST = 3;
/** and two songs at the very least (three people, and two of them thought of the same one) */
export const OURS_SONGS = 2;
export const OURS_MOST = 20;
/** how many each when nobody has said: two for three people, or it's over before it starts */
export const eachFor = (people: number) => (people <= 3 ? 2 : 1);

type Named = Pick<Song, "id" | "t" | "a">;
const same = (a: Named, b: Named) => a.id === b.id || (titleKey(a.t) === titleKey(b.t) && sharesSinger(a.a, b.a));

/** how many different songs these are */
export const differentOf = (songs: Named[]) => songs.filter((x, i) => !songs.slice(0, i).some((y) => same(x, y))).length;

/**
 * Everyone's songs as a record: shuffled, nobody's two in a row while that can be helped. The same song put
 * in by two people is on it once, and both of theirs.
 */
export function deckOf(put: { pid: string; song: Song }[], rand: () => number): OurSong[] {
  const songs: OurSong[] = [];
  for (const { pid, song } of put) {
    const twin = songs.find((x) => same(x.song, song));
    if (!twin) songs.push({ song, by: [pid] });
    else if (!twin.by.includes(pid)) twin.by.push(pid);
  }
  const left = songs.map((x) => ({ x, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.x);
  const out: OurSong[] = [];
  while (left.length) {
    const last = out[out.length - 1]?.by ?? [];
    // (whoever has most still to come goes first, or theirs would all be left at the end)
    const count = (o: OurSong) => left.filter((y) => y.by.some((p) => o.by.includes(p))).length;
    const free = left.filter((o) => !o.by.some((p) => last.includes(p)));
    const from = free.length ? free : left;
    const most = Math.max(...from.map(count));
    const next = from.find((o) => count(o) === most)!;
    left.splice(left.indexOf(next), 1);
    out.push(next);
  }
  return out;
}

/** records whose songs stand out among any others: a carol beside three love songs answers itself */
export const APART = ["xmas", "cny", "kids", "xmas-en", "kids-en"];
type Lists = Record<string, readonly number[]>;
const sets = new WeakMap<Lists, { rest: Set<number>; apart: Set<number>[] }>();
/** The songs people know that could be mistaken for this one: on our records, a carol's among the carols. */
function peersOf(song: Song, lists: Lists): Set<number> {
  let s = sets.get(lists);
  if (!s) {
    const apart = APART.map((l) => new Set(lists[l] ?? []));
    const rest = new Set(
      Object.entries(lists)
        .filter(([l]) => !APART.includes(l))
        .flatMap(([, ids]) => ids),
    );
    sets.set(lists, (s = { rest, apart }));
  }
  return s.apart.find((x) => x.has(song.id) && !s.rest.has(song.id)) ?? s.rest;
}

/**
 * The four titles for a song someone brought. The wrong ones are songs people know (`lists`: our records'),
 * or on the hard level the same singer's; never another one on this record, which would give it away.
 */
export function ourFour(song: Song, list: Song[], lists: Lists, seed: number, hard: boolean, others: Song[]): Song[] {
  const peers = peersOf(song, lists);
  const dice = seeded(seed, song.id);
  const taken = new Set(others.filter((s) => s !== song).map((s) => titleKey(s.t)));
  const free = list.filter((s) => !taken.has(titleKey(s.t)));
  // a song from Apple's search says little of itself (Mojito reads as English): it goes with its singer's others
  const kin = list.some((s) => s.id === song.id) ? [] : list.filter((s) => s.l !== 6 && sharesSinger(s.a, song.a));
  const tally = new Map<number, number>();
  for (const s of kin) tally.set(s.l, (tally.get(s.l) ?? 0) + 1);
  const l = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? song.l;
  const like: Song = kin.length ? { ...song, l, g: song.g || kin[0].g, y: song.y || kin[0].y } : song;
  const popular = free.filter((s) => peers.has(s.id));
  const wrong = decoysFor(like, hard ? free : popular, dice, hard);
  // (few songs in its language: any that people know)
  const pile = popular.map((s) => ({ s, k: dice() })).sort((a, b) => a.k - b.k);
  for (const { s } of pile) {
    if (wrong.length >= 3) break;
    if (titleKey(s.t) !== titleKey(song.t) && !wrong.some((w) => titleKey(w.t) === titleKey(s.t))) wrong.push(s);
  }
  const four = [song, ...wrong.slice(0, 3)];
  for (let i = four.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    [four[i], four[j]] = [four[j], four[i]];
  }
  return four;
}
