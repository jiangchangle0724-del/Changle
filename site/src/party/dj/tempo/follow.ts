/**
 * 打碟: her place in the song, in beats (Dec 31), from three things that get better while it plays: when it began (the room's word, then the video's own
 * player's, up to half a second apart), how fast it goes, and where its beats fall, once somebody has tapped them (step.ts).
 *
 * A correction never jumps: she dances a little faster or slower till she's on it, a few seconds, which nobody sees; a jump they would. The song itself
 * jumping (a phone's 快进, 暂停) she follows at once. Pure: the time comes in.
 */

/** the song as it's known now: when it began (server time), its tempo, and where a "one" falls after its start (null: nobody knows) */
export type Now = { id: string; at: number; bpm: number; first: number | null };

/** how much faster or slower she may go to get back on the beat, and a start this much elsewhere is the song's own jump */
const RATE = 0.12;
const JUMP_MS = 700;

export class Follow {
  private was: Now | null = null;
  /** her beat 0 (server time), and where it's going */
  private zero = 0;
  private aim = 0;
  private t = 0;

  /** The beat she's at. */
  beat(t: number, s: Now): number {
    const w = this.was;
    const beat = 60_000 / s.bpm;
    if (!w || w.id !== s.id || Math.abs(w.at - s.at) > JUMP_MS) {
      // (a new song, or another place in it: from there at once. She begins with it, not a bar later)
      this.zero = this.aim = s.at + (s.first ? s.first - 4 * beat : 0);
    } else if (w.bpm !== s.bpm || w.first !== s.first) {
      // the tempo, or the beat, better known: as many beats in as she was, then to the nearest "one"
      const b = (t - this.zero) / (60_000 / w.bpm);
      this.zero = t - b * beat;
      // (nobody knows where: the start of the song is as good a guess as any, and the same one every time)
      const off = s.at + (s.first ?? 0) - this.zero;
      this.aim = this.zero + off - Math.round(off / (4 * beat)) * 4 * beat;
    } else if (w.at !== s.at) this.aim += s.at - w.at;
    const most = Math.min(1000, Math.max(0, t - this.t)) * RATE;
    this.zero += Math.max(-most, Math.min(most, this.aim - this.zero));
    this.t = t;
    this.was = s;
    return (t - this.zero) / beat;
  }
}
