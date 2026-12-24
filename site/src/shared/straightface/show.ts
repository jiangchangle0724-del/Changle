/**
 * The reveal's running order: the books open one at a time, those nobody named first (blank, blank…), a
 * drum roll, then the one the judge named; if that one is blank too, a breath, and the honest one's. The
 * phones and the big screen play it from here, and the rooms server waits this long before anyone drinks.
 */
export type Beat =
  /** the judge's word, before any book opens */
  | { at: number; k: "say" }
  /** this book opens: is there a meaning in it? */
  | { at: number; k: "open"; id: string; true: boolean }
  /** all eyes on this one */
  | { at: number; k: "roll"; id: string }
  | { at: number; k: "end" };

/** `quick`: for one person going through five of these (party/straightface/SoloStraightFace.tsx): the same show, with less waiting in it. */
export function running(speakers: string[], accused: string, honest: string, quick = false): Beat[] {
  const rest = speakers.filter((id) => id !== accused && id !== honest);
  const gap = rest.length > 4 ? 460 : quick ? 420 : 620;
  const out: Beat[] = [{ at: 0, k: "say" }];
  let t = quick ? 640 : 1000;
  for (const id of rest) {
    out.push({ at: t, k: "open", id, true: false });
    t += gap;
  }
  t += quick ? 60 : 160;
  out.push({ at: t, k: "roll", id: accused });
  t += quick ? 1250 : 1700;
  out.push({ at: t, k: "open", id: accused, true: accused === honest });
  if (accused !== honest) {
    t += quick ? 1000 : 1350;
    out.push({ at: t, k: "roll", id: honest });
    // (time for the one book to go back and the other to come forward)
    t += quick ? 950 : 1100;
    out.push({ at: t, k: "open", id: honest, true: true });
  }
  // (long enough to see who it was, before anybody drinks)
  t += quick ? 1700 : 2300;
  out.push({ at: t, k: "end" });
  return out;
}

/** The gavel comes down first (Stage.tsx's GavelDown), on every phone at once: the show starts as it lands. */
export const GAVEL_MS = 620;

/** How long it runs, in ms. */
export const runningTime = (speakers: string[], accused: string, honest: string) => running(speakers, accused, honest).at(-1)!.at;
