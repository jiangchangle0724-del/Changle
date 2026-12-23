/**
 * 打碟 · 跨年 and 春节 (Dec 21): the two midnights a year a whole room counts down to. From the evening
 * before, the table puts songs forward for the new year's first one and votes; the last ten seconds
 * take over the big screen and every phone; at midnight the song the most wanted plays. Pure: the
 * phones, the big screen and the rooms server.
 */
export type Midnight = {
  /** the same on every screen, once a year: what the room remembers it by */
  key: string;
  /** the local date whose first moment it is */
  y: number;
  /** 1 to 12 */
  m: number;
  d: number;
  kind: "nye" | "cny";
  /** the word on the screen at midnight, and as part of a sentence: 2027 年第一首歌, 2027's first song */
  word: { zh: string; en: string };
  of: { zh: string; en: string };
  hello: { zh: string; en: string };
};

/** 春节's days and animals (there's no working them out from the date; the Hong Kong Observatory's tables have them). /cny counts to them too. */
export const CNY: [number, number, number, string, string][] = [
  [2027, 2, 6, "羊", "Goat"],
  [2028, 1, 26, "猴", "Monkey"],
  [2029, 2, 13, "鸡", "Rooster"],
  [2030, 2, 3, "狗", "Dog"],
];

const nyeOf = (y: number): Midnight => ({
  key: `nye${y}`,
  y,
  m: 1,
  d: 1,
  kind: "nye",
  word: { zh: String(y), en: String(y) },
  of: { zh: `${y} 年`, en: `${y}'s` },
  hello: { zh: "新年快乐", en: "Happy New Year" },
});
const cnyOf = ([y, m, d, zh, en]: (typeof CNY)[number]): Midnight => ({
  key: `cny${y}`,
  y,
  m,
  d,
  kind: "cny",
  word: { zh: `${zh}年`, en: `Year of the ${en}` },
  of: { zh: `${zh}年`, en: "the new year's" },
  hello: { zh: "恭喜发财", en: "Happy Lunar New Year" },
});

export const MIDNIGHT = {
  /** the phones put songs forward from this many seconds before (five in the afternoon) */
  pickS: 7 * 3600,
  /** the big screen shows the time left from this many before */
  chipS: 4 * 3600,
  /** and the last of it takes over every screen */
  countS: 10,
  /** how long the new year stays over the big screen, and over a phone */
  showS: 9,
  phoneS: 7,
  /** a table's songs put forward at most */
  most: 12,
} as const;

/** The midnight this moment is near: up to `pickS` before it, or an hour after. `t`: ms since 1970, `left`: seconds to go (less than 0: since). `off`: minutes the place is ahead of UTC (the table's, or lib/here.ts's). */
export function midnightNear(t: number, off: number): { on: Midnight; at: number; left: number } | null {
  const y = new Date(t + off * 60_000).getUTCFullYear();
  const all = [nyeOf(y), nyeOf(y + 1), ...CNY.filter((c) => c[0] === y).map(cnyOf)];
  for (const on of all) {
    const at = Date.UTC(on.y, on.m - 1, on.d) - off * 60_000;
    const left = (at - t) / 1000;
    if (left <= MIDNIGHT.pickS && left > -3600) return { on, at, left };
  }
  return null;
}

/** Whether one of them is within a day and a half: the phones tell the table what time it is where they are (`mostSay`). */
export function midnightSoon(t: number): boolean {
  const y = new Date(t).getUTCFullYear();
  return [nyeOf(y), nyeOf(y + 1), ...CNY.filter((c) => c[0] === y).map(cnyOf)].some((on) => Math.abs(Date.UTC(on.y, on.m - 1, on.d) - t) < 36 * 3600_000);
}

/** What the table's clock is ahead of UTC, in minutes: what most of the phones here say theirs is (`first`'s of two the same), or null while none has. A TV may be years behind on its updates, or on another country's time; a guest's phone too, but not everyone's. */
export function mostSay(said: Record<string, number>, here: readonly string[], first: string | null): number | null {
  const n = new Map<number, number>();
  for (const pid of here) if (said[pid] !== undefined) n.set(said[pid], (n.get(said[pid]) ?? 0) + (pid === first ? 1.5 : 1));
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** The midnight a key names, or null. */
export function midnightOf(key: string): Midnight | null {
  const y = Number(key.slice(3));
  const on = key.startsWith("nye") ? nyeOf(y) : key.startsWith("cny") ? CNY.filter((c) => c[0] === y).map(cnyOf)[0] : undefined;
  return on?.key === key ? on : null;
}

/** What a year's first song is called on the night's record: 2027 第一首. */
export function firstName(key: string, zh: boolean): string {
  const on = midnightOf(key);
  if (!on || (!zh && on.kind === "cny")) return zh ? "新年第一首" : "New year's first";
  return zh ? `${on.word.zh}${on.kind === "nye" ? " " : ""}第一首` : `First of ${on.y}`;
}

/** Whether `key` is a midnight somewhere on Earth about `now`: the room takes no other from a screen (`anyDay`: local runs do). */
export function midnightOk(key: unknown, now: number, anyDay = false): key is string {
  const on = typeof key === "string" ? midnightOf(key) : null;
  if (!on || anyDay) return !!on;
  // (UTC+14 has it 14 hours before UTC does, UTC-12 twelve after; a few minutes for clocks)
  const utc = Date.UTC(on.y, on.m - 1, on.d);
  return now > utc - 14.2 * 3600_000 && now < utc + 13.2 * 3600_000;
}

/** A song put forward: who by, and everyone who wants it (them too, while they do). */
export type FirstSong = { yt: string; text: string; artist?: string; by: string; votes: string[]; at: number };

/** `by` wants this one: their vote moves to it; a song nobody wants any more goes. */
export function wants(list: readonly FirstSong[], by: string, song: Omit<FirstSong, "votes" | "by"> | string): FirstSong[] {
  const yt = typeof song === "string" ? song : song.yt;
  const there = list.some((x) => x.yt === yt);
  if (!there && (typeof song === "string" || list.length >= MIDNIGHT.most)) return [...list];
  const next = list.map((x) => ({ ...x, votes: x.yt === yt ? [...x.votes.filter((p) => p !== by), by] : x.votes.filter((p) => p !== by) }));
  if (!there && typeof song !== "string") next.push({ ...song, by, votes: [by] });
  return next.filter((x) => x.votes.length > 0);
}

/** The one the most want (the first put forward, of two the same). */
export const ahead = (list: readonly FirstSong[]): FirstSong | null => [...list].sort((a, b) => b.votes.length - a.votes.length || a.at - b.at)[0] ?? null;

/** How long is left, as a clock says it: 3:07:09, 7:09, 0:42. */
export function leftText(s: number): string {
  const n = Math.max(0, Math.ceil(s));
  const two = (x: number) => String(x).padStart(2, "0");
  return n >= 3600 ? `${Math.floor(n / 3600)}:${two(Math.floor(n / 60) % 60)}:${two(n % 60)}` : `${Math.floor(n / 60)}:${two(n % 60)}`;
}
