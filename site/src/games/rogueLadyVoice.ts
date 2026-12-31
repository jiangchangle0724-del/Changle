/**
 * 小姐's voice (Steve, 12-24: 声音要更性感，多几句台词): she says hello when the 2 (陪酒) turns up, answers when
 * an older phone calls its buddy, and has something nice for whoever is drinking (rogueLady.tsx). Recorded and cut by
 * scripts/rogue_lady_voices.ts and rogue_lady.py; a phone that hasn't got it yet hears the old "hello" (rogueSounds.ts).
 *
 * As with the host, one phone speaks for the table: the only one there is; online the big screen when there
 * is one, else the phone it was asked on.
 *
 * She has to be heard (Steve on his iPhone, 12-26: 我听不到这些声音): a line asked for before its tape is here is
 * said when it comes, an iPhone's sound is started afresh for her when nothing else is playing, and a line that came
 * to nothing says so on the screen.
 */
import { bus, refreshIfQuiet } from "../lib/audio/engine";
import type { Lang } from "../i18n";
import type { Table } from "./rogueHost";
import { LADY_FILES, LADY_HI, LADY_MORE, type LadyLine } from "./rogueLadyLines";
import { playPower } from "./rogueSounds";
import { fetchTape, speaker, tapeWithin } from "./rogueTape";

/** Fetch her words ahead: the first ones with the deck, the rest as soon as somebody holds the 2. */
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
/** When she was last on, on any screen of this table that this one knows of. */
let onAt = -Infinity;
/** She has said this one already, asked by another phone: this one has something else for her. */
export function lineHeard(id: string) {
  onAt = performance.now();
  const old = said.get("more") ?? new Set<string>();
  said.set("more", old);
  old.add(id);
  last = id;
}

/** One of her first words, if they are here; how long it takes her. */
function greet(id: string, lang: Lang): number {
  const b = bus();
  const tape = LADY_FILES[lang].hi;
  return b && mouth.say(b, tape, id) ? tape.lines[id][1] : 0;
}

/** How long after it was asked for a line may still come, in milliseconds (its words are up all that while); sooner than `PROMPT_MS` nobody notices. */
const LATE_MS = 8000;
const PROMPT_MS = 350;

/**
 * She says a line she was asked for; how long it takes her, in seconds (told or not: the picture keeps to it).
 * `then` hears of what came differently: "late", it begins only now (her tape was still on its way), or "mute",
 * no sound came of it.
 */
export function ladySays(id: string, lang: Lang, out: boolean, then?: (how: "late" | "mute") => void): number {
  const tape = LADY_FILES[lang].more;
  const long = tape.lines[id]?.[1] ?? 2.4;
  const asked = (onAt = performance.now());
  if (!out) return long;
  mouth.hush();
  let still = mouth.mark();
  void refreshIfQuiet(300).then(async () => {
    const b = still() ? bus() : null;
    const here = b && (await tapeWithin(b, tape, LATE_MS));
    // (the stamp has gone by then, or she was asked for another line)
    if (!still()) return;
    if (!b || !here || !mouth.say(b, tape, id)) return then?.("mute");
    still = mouth.mark();
    if (performance.now() - asked > PROMPT_MS) then?.("late");
    // (as much of it to come as there was: the phone's sound stands still)
    window.setTimeout(() => still() && mouth.left() > long * 1000 - 100 && then?.("mute"), 900);
  });
  return long;
}

/** The 2 has turned up: hello. When the host may begin, in seconds. */
export function ladyHello({ lang, custom }: Table): number | undefined {
  const long = greet(pick("hi", fit(LADY_HI, custom, "hi")), lang);
  if (long) return long + 0.12;
  playPower("buddy");
  return undefined;
}

/** Somebody has called their buddy: here she comes (unless she is on already, with the line the caller's phone gave her). */
export function ladyComes({ lang, custom }: Table) {
  if (performance.now() - onAt < 3000) return;
  if (!greet(pick("come", fit(LADY_HI, custom, "come")), lang)) playPower("buddy", 0.9);
}
