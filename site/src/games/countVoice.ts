/**
 * 报数, heard: a note higher for each of them, and a voice that says the number. It is 流氓十三张's host (rogueHost.ts), and
 * whoever has silenced him there has here too; but nothing of that game comes along, because the lobby counts off as well.
 * One screen sounds it: the big one when there is one, else the host's phone, or the only one.
 */
import { useEffect, useRef } from "react";
import type { Lang } from "../i18n";
import { bus } from "../lib/audio/engine";
import { sfx } from "../lib/sfx";
import { HOST } from "./rogueHostLines";
import { fetchTape, speaker, tapeWithin } from "./rogueTape";

const silent = () => {
  try {
    return localStorage.getItem("changle.rogue.host") === "0";
  } catch {
    return false;
  }
};

/** The numbers are in a file of their own: fetched when a table is asked whether it wants to count off. */
export function warmCount(lang: Lang) {
  const b = silent() ? null : bus();
  if (b) void fetchTape(b, HOST[lang].line);
}

const mouth = speaker(1.2, 0.22);
function say(line: string, lang: Lang, after: number) {
  const b = silent() ? null : bus();
  if (b) mouth.say(b, HOST[lang].line, line, after);
}

/** How long the first word may take to get here: after that they have begun without it. */
const FIRST_MS = 1800;

/** Everybody is in their seat. */
export function saySeated(lang: Lang) {
  sfx.sit();
  say("seated", lang, 0.5);
}

/** `line`: who has, so far (nobody is counting off: null). */
export function useCountSound(line: string[] | null | undefined, on: boolean, lang: Lang) {
  const was = useRef<number | null>(null);
  const n = line ? line.length : null;
  useEffect(() => {
    const before = was.current;
    was.current = n;
    if (!on || n === null) return;
    if (before === null) {
      // (the lobby hasn't fetched it: said as soon as it is here, unless somebody has pressed by then)
      const b = silent() ? null : bus();
      if (b) void tapeWithin(b, HOST[lang].line, FIRST_MS).then((tape) => tape && was.current === n && say("line", lang, 0.1));
      return;
    }
    if (n > before) {
      sfx.pluck(n - 1);
      if (n <= 20) say(`n${n}`, lang, 0.06);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, on]);
}
