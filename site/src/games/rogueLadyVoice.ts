/**
 * 小姐's voice (Steve, 12-24: 声音要更性感，多几句台词): she says hello when the 2 (陪酒) turns up, answers when
 * somebody shouts for their buddy, and has something nice for whoever is drinking (rogueLady.tsx). Recorded
 * with an open voice model and acted by scripts/rogue_lady.py; a phone that hasn't got it yet hears the old
 * "hello" (rogueSounds.ts).
 *
 * As with the host, one phone speaks for the table: the only one there is; online the big screen when there
 * is one, else the phone it was asked on.
 */
import { bus } from "../lib/audio/engine";
import type { Lang } from "../i18n";
import type { Table } from "./rogueHost";
import { LADY_FILES, LADY_HI, LADY_MORE, type LadyLine } from "./rogueLadyLines";
import { playPower } from "./rogueSounds";
import { fetchTape, speaker } from "./rogueTape";

/** Fetch her words ahead: the first ones with the deck, the rest once the cards' pictures are in. */
export function warmLady(lang: Lang, part: "hi" | "more") {
  const b = bus();
  if (b) void fetchTape(b, LADY_FILES[lang][part]);
}

const mouth = speaker(1.35, 0.16);
export const hushLady = mouth.hush;

/** What she says when asked, by its id (a newer phone at the table may know one this one doesn't). */
export const ladyLine = (id: string): LadyLine | null => (Object.prototype.hasOwnProperty.call(LADY_MORE, id) ? LADY_MORE[id] : null);

/** Every line once before any comes again, and never the same one twice in a row. */
const said = new Map<string, Set<string>>();
let last = "";
function pick(bag: string, ids: string[]): string {
  const old = said.get(bag) ?? new Set<string>();
  said.set(bag, old);
  let left = ids.filter((id) => !old.has(id));
  if (!left.length) {
    ids.forEach((id) => old.delete(id));
    left = ids.filter((id) => id !== last);
  }
  const id = left[Math.floor(Math.random() * left.length)] ?? ids[0];
  old.add(id);
  return (last = id);
}
/** At a table with a penalty of its own nobody drinks, and she doesn't speak of it. */
const fit = (lines: Record<string, LadyLine>, custom: boolean, word = "") => Object.keys(lines).filter((id) => id.startsWith(word) && !(custom && lines[id].drink));

/** The next thing she has to say to whoever is paying. */
export const nextLine = (custom: boolean) => pick("more", fit(LADY_MORE, custom));
/** She has said this one already, asked by another phone: this one has something else for her. */
export function lineHeard(id: string) {
  const old = said.get("more") ?? new Set<string>();
  said.set("more", old);
  old.add(id);
  last = id;
}

function say(part: "hi" | "more", id: string, lang: Lang, after = 0): number {
  const b = bus();
  const tape = LADY_FILES[lang][part];
  if (!b || !mouth.say(b, tape, id, after)) return 0;
  return tape.lines[id][1] + after;
}

/** She says a line she was asked for; how long it takes her, in seconds (told or not: the picture keeps to it). */
export function ladySays(id: string, lang: Lang, out: boolean): number {
  const long = LADY_FILES[lang].more.lines[id]?.[1] ?? 2.4;
  if (out) say("more", id, lang);
  return long;
}

/** The 2 has turned up: hello. When the host may begin, in seconds. */
export function ladyHello({ lang, custom }: Table): number | undefined {
  const long = say("hi", pick("hi", fit(LADY_HI, custom, "hi")), lang);
  if (long) return long + 0.12;
  playPower("buddy");
  return undefined;
}

/** Somebody has shouted for their buddy: here she comes. */
export function ladyComes({ lang, custom }: Table) {
  if (!say("hi", pick("come", fit(LADY_HI, custom, "come")), lang)) playPower("buddy", 0.9);
}
