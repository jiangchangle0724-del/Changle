/**
 * 木头人蹦迪 · what the camera saw, for the film (Dec 24). With the phone standing up as the judge, the last
 * seconds before the music cuts and the hold after it are kept the way the screen showed them: the club's
 * lights on the real room, then everyone in it carved in wood, and whoever moves coming back out. In this
 * page's memory only, a few seconds a round and no sound: nothing is sent anywhere, and it's gone with the
 * page unless somebody makes a film of it at the end (film.ts). Loaded once the camera is on (camera.ts).
 */
import { CanvasSource, BufferTarget, getFirstEncodableVideoCodec, Mp4OutputFormat, Output, Quality, type VideoCodec } from "mediabunny";
import type { Box } from "../camjudge";
import type { Tempo } from "../club/time";

/** One round as the camera had it. Times are in seconds from the clip's first picture; those of `music` and `movers` from the cut. */
export type Clip = {
  blob: Blob;
  /** its shape */
  w: number;
  h: number;
  cut: number;
  secs: number;
  music: Tempo;
  /** who the judge saw moving: when, and where in the picture (0 to 1) */
  movers: { at: number; box: Box }[];
  /** the box round everyone */
  around: Box | null;
};

/** The long side of what's kept, and how far apart the pictures are at least (ms). */
const LONG = 960;
const GAP_MS = 28;
const BITS = 5_000_000;
/** More pictures than this waiting for the encoder: this one is let go. */
const QUEUE = 3;

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

type Rolling = { out: Output<Mp4OutputFormat, BufferTarget>; pictures: CanvasSource; began: number; last: number; waiting: number; ready: boolean; bad: boolean; cut: number; n: number };

export type Shoot = ReturnType<typeof makeShoot>;

export function makeShoot() {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d", { alpha: false });
  /** what this phone writes (null: nothing it could, or it has let us down once) */
  let codec: VideoCodec | null = null;
  let sized = "";
  let now: Rolling | null = null;

  const drop = () => {
    const was = now;
    now = null;
    if (was && was.out.state !== "canceled" && was.out.state !== "finalized") void was.out.cancel().catch(() => undefined);
  };

  return {
    /** The camera's picture is this big: find out how to write it, before it's needed. */
    async prepare(w: number, h: number) {
      const k = Math.min(1, LONG / Math.max(w, h));
      const [cw, ch] = [even(w * k), even(h * k)];
      const key = `${cw}x${ch}`;
      if (key === sized || !g) return;
      sized = key;
      codec = null;
      drop();
      codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9"], { width: cw, height: ch, quality: new Quality({ bitrate: BITS }) }).catch(() => null);
      canvas.width = cw;
      canvas.height = ch;
    },
    get rolling() {
      return !!now;
    },
    /** A new clip, from the next picture on. */
    begin() {
      drop();
      if (!codec || !g) return;
      const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
      const pictures = new CanvasSource(canvas, { codec, quality: new Quality({ bitrate: BITS }), keyFrameInterval: 1, latencyMode: "realtime" });
      out.addVideoTrack(pictures, { frameRate: 30 });
      const mine: Rolling = { out, pictures, began: 0, last: 0, waiting: 0, ready: false, bad: false, cut: -1, n: 0 };
      now = mine;
      out.start().then(
        () => (mine.ready = true),
        () => (mine.bad = true),
      );
    },
    /** The picture on the screen (`mirror`: turned over, as it's shown). `must`: this one whatever happens. */
    picture(src: CanvasImageSource, mirror: boolean, at: number, must = false) {
      const r = now;
      if (!r || !g || !r.ready || r.bad || (!must && (r.waiting >= QUEUE || at - r.last < GAP_MS))) return;
      if (!r.n++) r.began = at;
      // (Safari's clock goes by whole milliseconds: two pictures never have the same time)
      const when = r.n > 1 ? Math.max(at, r.last + 1) : at;
      r.last = when;
      g.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? canvas.width : 0, 0);
      g.drawImage(src, 0, 0, canvas.width, canvas.height);
      r.waiting++;
      r.pictures.add((when - r.began) / 1000, 1 / 30).then(
        () => r.waiting--,
        () => (r.bad = true),
      );
    },
    /** The music stopped. */
    cut(at: number) {
      if (now && now.cut < 0) now.cut = at;
    },
    /** The hold is over: the clip, or null when nothing came of it. */
    async end(at: number, about: { music: Tempo | null; movers: { at: number; box: Box }[]; around: Box | null; mirror: boolean }): Promise<Clip | null> {
      const r = now;
      now = null;
      if (!r) return null;
      try {
        if (r.bad || !r.n || r.cut < 0 || !about.music) throw new Error("nothing");
        r.pictures.close();
        await r.out.finalize();
        const { buffer } = r.out.target;
        if (!buffer || buffer.byteLength < 4000) throw new Error("nothing");
        const from = (ms: number | undefined) => (ms ? (ms - r.cut) / 1000 : undefined);
        const turned = (b: Box): Box => (about.mirror ? { ...b, x0: 1 - b.x1, x1: 1 - b.x0 } : b);
        const m = about.music;
        return {
          blob: new Blob([buffer], { type: "video/mp4" }),
          w: canvas.width,
          h: canvas.height,
          cut: Math.max(0, (r.cut - r.began) / 1000),
          secs: (at - r.began) / 1000,
          music: { bpm: m.bpm, start: from(m.start)!, slowAt: from(m.slowAt), slowEnd: from(m.slowEnd), fakeAt: from(m.fakeAt), fakeEnd: from(m.fakeEnd) },
          movers: about.movers.map((x) => ({ at: Math.max(0, (x.at - r.cut) / 1000), box: turned(x.box) })),
          around: about.around && turned(about.around),
        };
      } catch {
        if (r.out.state !== "finalized") void r.out.cancel().catch(() => undefined);
        // (an encoder that has failed once isn't asked again)
        if (r.bad) codec = null;
        return null;
      }
    },
    drop,
  };
}
