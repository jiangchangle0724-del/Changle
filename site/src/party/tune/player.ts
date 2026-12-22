/**
 * The record on the phone's own player (one phone; a table's phones follow the server's clock instead):
 * put it on, stop it with a hand, let it go, turn it back. Knows where in the song it is, sound or no
 * sound: a phone on mute still plays the game.
 */
import type { PreviewHandle } from "../../lib/preview";
import { startSong, type SongAudio } from "./parts";

export class SongPlayer {
  private h: PreviewHandle | null = null;
  private from = 0;
  private t0 = 0;
  private end = 30;
  private held = 0;
  /** the record is turning */
  on = false;

  play(a: SongAudio, from: number, o: { seconds?: number; wind?: boolean; fadeIn?: number; fadeOut?: number } = {}) {
    this.h?.stop(0.05);
    const length = a.buf?.duration ?? 29.9;
    this.from = Math.max(0, Math.min(from, length - 0.5));
    this.end = Math.min(length, this.from + (o.seconds ?? Infinity));
    this.h = startSong(a, { offset: this.from, seconds: o.seconds, fadeIn: o.fadeIn ?? (o.wind ? 0.1 : 0.04), fadeOut: o.fadeOut, wind: o.wind ? 0.34 : 0 });
    this.t0 = performance.now() + 30;
    this.on = true;
  }

  /** seconds into the song */
  pos(now = performance.now()) {
    if (!this.on) return this.held;
    return Math.min(this.end, this.from + Math.max(0, now - this.t0) / 1000);
  }

  /** a hand on it: the pitch falls away and it stops */
  hold() {
    if (!this.on) return;
    this.held = this.pos();
    this.h?.stop(0.26, true);
    this.h = null;
    this.on = false;
  }

  stop(fade = 0.12) {
    this.held = this.pos();
    this.h?.stop(fade);
    this.h = null;
    this.on = false;
  }

  /** turned by hand while held: where it will pick up from */
  seek(to: number) {
    this.held = Math.max(0, Math.min(this.end, to));
  }
}
