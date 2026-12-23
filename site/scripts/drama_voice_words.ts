/** What scripts/drama_voice.py records, as JSON: the narrator's own lines, and every scene from the book. */
import { SCENES } from "../src/data/drama";
import { CLASSICS } from "../src/data/dramaClassics";
import { GALA, openingOf, SHOW, stamp } from "../src/data/dramaVoiceWords";

const both = (x: { zh: string; en: string }) => ({ ...x, stamp: { zh: stamp(x.zh), en: stamp(x.en) } });
process.stdout.write(
  JSON.stringify({
    show: SHOW,
    gala: GALA,
    scenes: [
      ...SCENES.map((s) => ({ id: s.id, open: both(openingOf(s)), twist: both(s.twist) })),
      ...CLASSICS.map((c) => ({ id: `classic-${c.id}`, open: both(openingOf(c)), twist: null })),
    ],
  }),
);
