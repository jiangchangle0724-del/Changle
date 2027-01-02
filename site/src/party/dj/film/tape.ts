/**
 * Her film as one video track, its pictures taken out of it one at a time (WebCodecs; Jan 1, Steve after New Year's Eve, his iPad as the TV: "模特有时候会很卡…
 * 声音一卡一卡的"). Safari reads a WebP on the page's own thread, 6 to 12 ms of it for each of her pictures, and YouTube's player shares that thread: 24
 * times a second its sound had to wait. A picture of a video is read by the decoder and holds the page for a tenth of a millisecond or so; the film's a
 * third smaller too. What's shown, and when, is the Reel's as ever.
 *
 * Each picture is packed from the one before it, and every `key`-th on its own: read in order, or from the nearest of those after a jump.
 */
import { type FilmFile, Reel } from "./reel";

/** How many are kept ready: a decoder has only so many pictures to lend. */
const READY = 4;
/** This many behind, and one that stands on its own gone by meanwhile: it goes on from that one. (One that can't keep up would fall further and further behind.) */
const BEHIND = 6;
/** So many breaks within this long, and it's no good here. */
const BREAKS = 3;
const BREAKS_MS = 30_000;
const TICK = 41_667;

/** TVs and consoles play one video at a time, and that's the song's: they keep the WebP films. */
const ONE_VIDEO = /Tizen|Web0S|WebOS|SMART-?TV|HbbTV|VIDAA|NetCast|PlayStation|Xbox|CrKey/i;
/** (Android's own decoder chips may be as few, a stick's above all: the one in software, then, which every Android has) */
const config = (v: NonNullable<FilmFile["head"]["video"]>, w: number): VideoDecoderConfig => ({
  codec: v.codec,
  codedWidth: w,
  codedHeight: v.high,
  optimizeForLatency: true,
  ...(/Android/i.test(navigator.userAgent) ? { hardwareAcceleration: "prefer-software" as const } : {}),
});

let can: Promise<boolean> | null = null;
/** Whether this browser can have her films as video (looked at once). */
export const tapes = (): Promise<boolean> => (can ??= look());
async function look(): Promise<boolean> {
  // (local runs: a check says)
  const said = import.meta.env?.DEV && typeof window !== "undefined" ? (window as unknown as { __djTape?: boolean }).__djTape : undefined;
  if (said !== undefined) return said;
  try {
    if (typeof VideoDecoder !== "function" || typeof EncodedVideoChunk !== "function" || ONE_VIDEO.test(navigator.userAgent)) return false;
    return (await VideoDecoder.isConfigSupported(config({ codec: "avc1.640028", key: 1, high: 1646 }, 720))).supported === true;
  } catch {
    return false;
  }
}

export class Tape extends Reel {
  protected ahead = READY;
  private dec: VideoDecoder | null = null;
  /** the picture the decoder gets next; -1: none yet, or it has to start over */
  private next = -1;
  /** what it's been given and hasn't given back, by its time stamp: which picture that is, and whether it's only read on the way to another */
  private sent = new Map<number, { j: number; way: boolean }>();
  private stamp = 0;
  private breaks: number[] = [];

  protected want(soon: readonly number[]) {
    if (this.gone || this.broken) return;
    const { frames: n, over, video } = this.film.head;
    const round = over === undefined;
    /** how many pictures on from `a` is `b` */
    const from = (a: number, b: number) => (round ? (b - a + n) % n : b - a);
    const now = soon[0];
    const { value: oldest } = this.sent.values().next();
    const behind = oldest ? from(oldest.j, now) : 0;
    if (behind > BEHIND && behind < n / 2 && now % video!.key < behind) this.next = -1;
    else if (this.sent.size > 2 * video!.key) return;
    const coming = new Set(this.next < 0 ? [] : [...this.sent.values()].filter((x) => !x.way).map((x) => x.j));
    const miss = soon.find((j) => !this.ready.has(j) && !coming.has(j));
    if (miss === undefined) return;
    const last = soon[soon.length - 1];
    // going on from where it is, or from the key picture before the one that's missing: whichever's the shorter way
    const key = miss - (miss % video!.key);
    const on = this.next < 0 || !this.dec ? -1 : from(this.next, miss);
    if (on < 0 || on > miss - key) {
      if (!this.start()) return;
      this.next = key;
    }
    let way = this.next !== miss;
    for (let guard = 0; guard < n + 2; guard++) {
      const j = this.next;
      if (j === miss) way = false;
      this.give(j, way);
      if (!this.dec) return;
      this.next = round ? (j + 1) % n : j + 1;
      if (this.next >= this.film.head.sizes.length) {
        // (nothing comes after it to push the last ones out)
        this.next = -1;
        this.dec.flush().catch(() => {});
      }
      if (j === last || this.next < 0) return;
    }
  }
  private give(j: number, way: boolean) {
    const { bytes, at, head } = this.film;
    this.stamp += TICK;
    this.sent.set(this.stamp, { j, way });
    try {
      this.dec!.decode(new EncodedVideoChunk({ type: j % head.video!.key ? "delta" : "key", timestamp: this.stamp, data: bytes.subarray(at[j], at[j] + head.sizes[j]) }));
    } catch {
      this.broke();
    }
  }
  private start(): boolean {
    this.sent.clear();
    try {
      if (this.dec && this.dec.state !== "closed") this.dec.reset();
      else {
        const dec: VideoDecoder = new VideoDecoder({
          output: (f) => {
            const x = dec === this.dec ? this.sent.get(f.timestamp) : undefined;
            this.sent.delete(f.timestamp);
            if (!x || x.way || this.gone) return f.close();
            const old = this.ready.get(x.j);
            if (old && "close" in old) old.close();
            this.ready.set(x.j, f);
          },
          error: () => dec === this.dec && this.broke(),
        });
        this.dec = dec;
      }
      this.dec.configure(config(this.film.head.video!, this.film.head.w));
      return true;
    } catch {
      this.broke();
      return false;
    }
  }
  /** (a tablet takes a decoder back from a page that's been out of sight: a new one goes on from there) */
  private broke() {
    this.close();
    const t = performance.now();
    this.breaks = [...this.breaks.filter((b) => t - b < BREAKS_MS), t];
    if (this.breaks.length >= BREAKS) this.broken = true;
  }
  private close() {
    const dec = this.dec;
    this.dec = null;
    this.next = -1;
    this.sent.clear();
    try {
      if (dec && dec.state !== "closed") dec.close();
    } catch {
      // (closed already)
    }
  }
  rest() {
    super.rest();
    this.close();
  }
}
