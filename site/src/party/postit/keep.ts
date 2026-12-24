import type { Film } from "./film";
import type { Dress } from "./overlay";

/** The long side of a film that is kept: what the chats take without squeezing it again. */
const LONG = 1280;
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/**
 * The words written into the film: every picture of it decoded, drawn over (overlay.ts) and encoded
 * again, as an MP4, by the phone's own chips. Nothing leaves the phone. Loaded only when somebody
 * keeps a film; a phone that can't throws, and the film goes out as it was shot (Replay.tsx).
 */
export async function keepFilm(film: Film, dress: Dress, onProgress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
  const { BlobSource, BufferTarget, canEncodeAudio, Conversion, Input, MP4, Mp4OutputFormat, Output, QTFF, Quality, WEBM } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(film.blob), formats: [MP4, QTFF, WEBM] });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error("no picture");
  const [w0, h0] = [await track.getDisplayWidth(), await track.getDisplayHeight()];
  const side = film.turn === 90 || film.turn === -90;
  const [sw, sh] = side ? [h0, w0] : [w0, h0];
  const k = Math.min(1, LONG / Math.max(sw, sh));
  const [w, h] = [even(sw * k), even(sh * k)];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  const from = await track.getFirstTimestamp();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  // (sound recorded in Opus goes into an MP4, but WeChat and an iPhone's album play it silent: AAC where this phone can)
  const aac = await canEncodeAudio("aac");
  const work = await Conversion.init({
    input,
    output,
    showWarnings: false,
    tags: {},
    video: {
      width: w,
      height: h,
      fit: "cover",
      rotate: (((film.turn % 360) + 360) % 360) as 0 | 90 | 180 | 270,
      allowTransformationMetadata: false,
      codec: "avc",
      quality: new Quality({ bitrate: 3_200_000 }),
      keyFrameInterval: 2,
      forceTranscode: true,
      processedWidth: w,
      processedHeight: h,
      process: (sample) => {
        sample.draw(ctx, 0, 0, w, h);
        dress(ctx, w, h, Math.max(0, (sample.timestamp - from) * 1000));
        return canvas;
      },
    },
    audio: aac ? { codec: "aac" } : {},
  });
  if (!work.isValid || !work.utilizedTracks.includes(track)) throw new Error("can't be written here");
  work.onProgress = onProgress;
  const stop = () => void work.cancel();
  signal.addEventListener("abort", stop);
  try {
    if (signal.aborted) throw new Error("called off");
    await work.execute();
  } finally {
    signal.removeEventListener("abort", stop);
    input.dispose();
  }
  const buffer = (output.target as InstanceType<typeof BufferTarget>).buffer;
  if (!buffer || buffer.byteLength < 4000) throw new Error("nothing written");
  return new Blob([buffer], { type: "video/mp4" });
}

/** The same name in either language, in plain letters, with the day. */
export function filmName(at: number, ext: string) {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return `changle-sticky-note-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.${ext}`;
}
