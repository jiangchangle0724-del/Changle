/**
 * Her as a film (Dec 24; Steve: "人物模特还可以优化，我要这是你见过最逼真惊艳的模特，长相造型细节人物还原度要大幅提升"). A page draws
 * her sixty times a second with what a TV has; drawn ahead of time instead, the same figure in the same dances can have every
 * hair a hair, light that goes into her skin, silk that falls as silk (scripts/dj-dancer/film: Blender's path tracer). A film
 * is one dance's loop, whole bars long, and the page picks its frame by the song's beat, so she's on it as she always was.
 *
 * Each frame is its own small picture (WebP), not a video: many TVs can play only one video at a time, and that one is the
 * song's. (A browser that can read a video one picture at a time has them as one: tape.ts.) This file fetches a film and keeps the next few frames ready.
 *
 * A picture holds her, on black, already faded at her edges; under it, half as big, on the left what the two lights behind
 * her add when they're white (draw.ts gives them the room's colour), on the right how solid she is; under those, a quarter
 * as big, how far each place goes till the next frame: from that the page draws where she is between two frames, so she
 * moves as smoothly as the TV shows (a film's twenty-four a second, slowed to a slow song, stuttered).
 */
export type FilmHead = {
  id: string;
  /** what she dances (dances.ts) and wears in it */
  dance: string;
  outfit: string;
  beats: number;
  bpm: number;
  /** her frame's size, in pixels (the pictures are three quarters as tall again) */
  w: number;
  h: number;
  frames: number;
  /** the line her feet stand on, from the top of her frame (0 to 1) */
  foot: number;
  /** the farthest a place goes till the next frame, in pixels: what the strip that says so is measured in */
  far: number;
  /** each picture's bytes, in order */
  sizes: number[];
  /**
   * 1 when one picture more than `frames` comes after them, the first of the film that goes on
   * from here (films.ts `part`): she moves from the last frame into it, not back to this one's start. A longer dance's last
   * film has 0, and stands in its last frame till the next dance; a loop doesn't say.
   */
  over?: 0 | 1;
  /**
   * How far to the side her hips are in each frame, metres from the middle of the dance. The camera goes with them, so in the
   * pictures her hips stay in the middle; put back where they were, it's her feet that stand still (Dec 31: without it they
   * slid under her as her weight went from one to the other, 57 cm a second in the salsa). (With `over`, one more.)
   */
  travel?: number[];
  /**
   * The camera stood still and she came and went (Jan 1; Steve: "把人物做得更有3D 感一些，可以让人物前进后退类似的"): where it stood (metres, from her place on
   * the floor); what part of what it sees each picture is ([to the right, up, high], metres at her place, from the middle of what it sees: a picture is as
   * much as she fills then); and where on the floor she is ([to the right, towards you]). (With `over`, one more. scripts/dj-dancer/film/box.py)
   */
  eye?: readonly [number, number, number];
  box?: (readonly [number, number, number])[];
  ground?: (readonly [number, number])[];
  /** Its pictures are one video track (tape.ts): how they're packed, every how many of them one stands on its own, how high they are (a line may be added: even). */
  video?: { codec: string; key: number; high: number };
};
export type FilmFile = { head: FilmHead; bytes: Uint8Array; at: number[] };

/** A film as scripts/dj-dancer/film/develop.py wrote it: the header's length, the header (JSON), the pictures one after another. */
export function readFilm(buf: ArrayBuffer): FilmFile {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as FilmHead;
  const at: number[] = [];
  let o = 4 + n;
  for (const s of head.sizes) {
    at.push(o);
    o += s;
  }
  if (o > buf.byteLength || head.sizes.length !== head.frames + (head.over ?? 0)) throw new Error(`${head.id}: film short`);
  return { head, bytes: new Uint8Array(buf), at };
}
export async function fetchFilm(url: string): Promise<FilmFile> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return readFilm(await res.arrayBuffer());
}

export type Picture = ImageBitmap | HTMLImageElement | VideoFrame;
/** One frame, ready to be drawn. (Read off the page's own thread where the browser can.) */
async function develop(b: Blob): Promise<Picture> {
  if (typeof createImageBitmap === "function") return createImageBitmap(b);
  const url = URL.createObjectURL(b);
  try {
    const i = new Image();
    i.src = url;
    await i.decode();
    return i;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** How many frames ahead are kept ready, and how many are read at once. */
const AHEAD = 7;
const AT_ONCE = 3;

export class Reel {
  protected ready = new Map<number, Picture>();
  private busy = new Set<number>();
  protected gone = false;
  /** how many of the next frames are kept ready */
  protected ahead = AHEAD;
  /** every how many frames one is shown (a TV that can't read them all: every other) */
  step = 1;
  /** it can't be read here after all */
  broken = false;
  constructor(
    readonly film: FilmFile,
    private read: (b: Blob) => Promise<Picture> = develop,
  ) {}
  /** The frame at `beat` beats into the dance. */
  frameAt(beat: number): number {
    return this.place(beat).frame;
  }
  /** The frame at `beat`, how far she is from it to the one after (0 to 1), which that is, and how many frames on from it (a film that's no loop: her last frame, once it's over). */
  place(beat: number): { frame: number; on: number; then: number; apart: number } {
    const { beats, frames, over } = this.film.head;
    const once = over !== undefined;
    const x = Math.min(frames - 1e-6, ((once ? Math.min(Math.max(beat, 0), beats) : ((beat % beats) + beats) % beats) / beats) * frames);
    const f = Math.floor(x);
    const frame = f - (f % this.step);
    const apart = Math.min(this.step, frames - frame);
    const then = frame + apart;
    if (then < frames || over) return { frame, on: (x - frame) / apart, then, apart };
    return once ? { frame, on: 0, then: frame, apart } : { frame, on: (x - frame) / apart, then: 0, apart };
  }
  /** Whether it's danced to its end (a loop never is). */
  over(beat: number): boolean {
    return this.film.head.over !== undefined && beat >= this.film.head.beats;
  }
  /** How far to the side she is at `beat`, metres. */
  aside(beat: number): number {
    const t = this.film.head.travel;
    if (!t) return 0;
    const x = this.place(beat);
    return (t[x.frame] ?? 0) + ((t[x.then] ?? 0) - (t[x.frame] ?? 0)) * x.on;
  }
  /** Where she is at `beat` when the camera stood still: the part of what it saw her picture is then, and where on the floor she stands. Null: it went with her. */
  seen(beat: number): { box: readonly [number, number, number]; ground: readonly [number, number] } | null {
    const { box, ground } = this.film.head;
    if (!box || !ground) return null;
    const x = this.place(beat);
    const [a, b] = [box[x.frame], box[x.then] ?? box[x.frame]];
    const [g, h] = [ground[x.frame], ground[x.then] ?? ground[x.frame]];
    const mix = (p: number, q: number) => p + (q - p) * x.on;
    return { box: [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])], ground: [mix(g[0], h[0]), mix(g[1], h[1])] };
  }
  /** The picture of frame `i`, if it's ready. */
  get(i: number): Picture | null {
    return this.ready.get(i) ?? null;
  }
  /**
   * The picture for frame `i`, or the latest one before it that's ready (`late`: how many frames old), none yet: null. The
   * next ones are asked for, the ones gone by let go.
   */
  at(i: number): { picture: Picture; frame: number; late: number } | null {
    const { frames: n, over } = this.film.head;
    const s = this.step;
    const ahead = this.ahead;
    // (past the end of one that's no loop there's only the picture it goes on into)
    const soon: number[] = [];
    for (let k = 0; k < ahead; k++) if (over === undefined || i + k * s < n) soon.push((i + k * s) % n);
    if (over && i + ahead * s > n) soon.push(n);
    this.want(soon);
    let got: { picture: Picture; frame: number; late: number } | null = null;
    for (let back = 0; back < n && !got; back += 1) {
      const j = (i - back + n) % n;
      const p = this.ready.get(j);
      if (p) got = { picture: p, frame: j, late: back };
      if (back > 24) break;
    }
    for (const [j, p] of this.ready) {
      const on = j === n ? n - i : (j - i + n) % n;
      if (on >= ahead * s && j !== got?.frame) {
        this.ready.delete(j);
        if ("close" in p) p.close();
      }
    }
    return got;
  }
  /** Whether the first frames from `i` on are ready (before she's shown, or changed to). */
  has(i: number, many = 3): boolean {
    const { frames: n, over } = this.film.head;
    const first = Array.from({ length: many }, (_, k) => (over === undefined ? (i + k * this.step) % n : Math.min(i + k * this.step, n - 1)));
    this.want(first);
    return first.every((j) => this.ready.has(j));
  }
  /** These are shown next, in this order: the ones that aren't ready are read. */
  protected want(soon: readonly number[]) {
    for (const j of soon) this.ask(j);
  }
  private ask(j: number) {
    if (this.gone || this.ready.has(j) || this.busy.has(j) || this.busy.size >= AT_ONCE) return;
    this.busy.add(j);
    const { bytes, at, head } = this.film;
    this.read(new Blob([bytes.slice(at[j], at[j] + head.sizes[j])], { type: "image/webp" })).then(
      (p) => {
        this.busy.delete(j);
        if (this.gone) {
          if ("close" in p) p.close();
        } else this.ready.set(j, p);
      },
      () => this.busy.delete(j),
    );
  }
  /** Everything ready let go (the file stays: it can be asked again). */
  rest() {
    for (const p of this.ready.values()) if ("close" in p) p.close();
    this.ready.clear();
  }
  dispose() {
    this.gone = true;
    this.rest();
  }
}
