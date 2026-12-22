/**
 * 木头人蹦迪 · where the beat is (Dec 21): beats since a round's first one, at any moment, through the
 * slow stretch (慢动作, at half speed) and straight on through a fake stop (假停: the music only
 * drops out). The dancers, the floor, the lamps and the phones' light all read this one count, so
 * they stay on the music on every screen at once.
 */
export type Tempo = {
  bpm: number;
  /** the first beat, and the slow stretch if any (performance.now ms) */
  start: number;
  slowAt?: number;
  slowEnd?: number;
  /** the fake stop, if any */
  fakeAt?: number;
  fakeEnd?: number;
};

/** Beats since the first (below 0 before it). */
export function beatAt(t: Tempo, now: number): number {
  const ms = 60000 / t.bpm;
  if (!t.slowAt || !t.slowEnd || now <= t.slowAt) return (now - t.start) / ms;
  const before = (t.slowAt - t.start) / ms;
  if (now <= t.slowEnd) return before + (now - t.slowAt) / (2 * ms);
  return before + (t.slowEnd - t.slowAt) / (2 * ms) + (now - t.slowEnd) / ms;
}

/** What the music is doing at a moment. */
export function partAt(t: Tempo, now: number): "wait" | "play" | "slow" | "fake" {
  if (now < t.start) return "wait";
  if (t.fakeAt && t.fakeEnd && now >= t.fakeAt && now < t.fakeEnd) return "fake";
  if (t.slowAt && t.slowEnd && now >= t.slowAt && now < t.slowEnd) return "slow";
  return "play";
}
