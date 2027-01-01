/**
 * 打碟: how fast the song on the big screen goes, for her dances, the lights and the floor (Dec 31; Steve: "感觉她的舞步不够真实": a dance at 120 to a
 * song at 149 can't look real, and three songs in four were danced to at 120).
 *
 * One of ours: the rooms server knows it, and what it is to dance to (shared/dj/tempos.ts); another video of one of ours too (shared/dj/ours.ts). Any other: what a catalogue says, where it has one; it gives
 * many a ballad's twice over (its eighths), so one that would be very fast is taken for the slow song it mostly is.
 */
import type { Look } from "../dancer/dances";
import { ytTempo } from "../phone/youtube";

export type Tempo = { bpm: number; look?: Look; /** another version of one of ours: about this fast */ near?: boolean };
/** A catalogue's tempo from here on is a slow song's, counted double, oftener than a fast one's. */
const DOUBLED = 156;

export const songTempo = (video: string): Promise<Tempo | null> => ytTempo(video).then((t) => (t && !t.look && t.bpm >= DOUBLED ? { bpm: t.bpm / 2 } : t));
