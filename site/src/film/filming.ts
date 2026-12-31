/**
 * Films made on the phone (Dec 24): pictures drawn on a canvas one at a time, with a sound worked out
 * ahead of time, into an upright MP4 every chat plays. Nothing is filmed off the screen, so a slow
 * phone's film is as smooth as a fast one's, it only takes longer; and it goes nowhere until its owner
 * sends it. (What limbo's 回放视频 learned the hard way, party/limbo/film/film.ts, with nothing of limbo
 * in it. Loaded when somebody asks for a film.)
 */
import type { AudioCodec, VideoCodec } from "mediabunny";
import { busTo, type Bus } from "../lib/audio/engine";
import { pieces } from "./pieces";

export const RATE = 48_000;

/** One way to make it: how wide, how many bits a second that takes, and how long it may take (seconds, going by its first pictures) before the next way is tried instead. */
export type Way = { wide: number; bits: number; within: number; /** drawn plainer, for a phone that can't keep up */ plain?: boolean };
export type Shooting = { signal: AbortSignal; /** how far it is (0 to 1) */ progress(p: number): void; /** it's going to be a silent one: nothing here writes sound */ silent?(): void };

/** Nothing has come of a picture (or of the last of it) for this long (seconds): this way isn't going to work. */
const STUCK_S = 30;

class TooSlow extends Error {
  name = "TooSlow";
}
/** This browser writes no kind of video: trying again won't help. */
export class NoFilms extends Error {
  name = "NoFilms";
}

/** Everybody else gets a turn (the page has to breathe, and show how far it is) without waiting for the next frame. */
const pipe = typeof MessageChannel === "undefined" ? null : new MessageChannel();
const breathe = () =>
  new Promise<void>((go) => {
    if (!pipe) return go();
    pipe.port1.onmessage = () => go();
    pipe.port2.postMessage(0);
  });
/** An encoder that takes a picture and never answers would keep everybody waiting for ever (Safari's has done that: mediabunny's issue 587). */
export const soon = async <T>(work: Promise<T>, secs = STUCK_S): Promise<T> => {
  let id = 0;
  try {
    return await Promise.race([work, new Promise<never>((_, no) => (id = window.setTimeout(() => no(new Error("no answer")), secs * 1000)))]);
  } finally {
    window.clearTimeout(id);
  }
};
export const hush = (secs: number) => new AudioBuffer({ numberOfChannels: 2, length: Math.ceil(secs * RATE), sampleRate: RATE });

/** The site's two typefaces, loaded with every letter these words need (a canvas doesn't wait for a font by itself). */
export async function typefaces(words: string): Promise<{ display: string; body: string }> {
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  await soon(Promise.all([document.fonts.load(`900 100px ${display}`, words + "0123456789"), document.fonts.load(`800 40px ${body}`, words)]), 6).catch(() => undefined);
  return { display, body };
}

/* ------------------------------------------------------------------ the sound */

/**
 * A room for it to be in: a few echoes that feed on themselves. (Not the live games' reverb: an iPhone
 * keeps every offline context that had one of those in memory for good, lib/audio/engine.ts.)
 */
export function roomIn(c: BaseAudioContext, from: AudioNode, to: AudioNode) {
  [29.7, 37.1, 41.1, 43.7].forEach((ms, i) => {
    const far = c.createDelay(0.1);
    far.delayTime.value = ms / 1000;
    const dull = c.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 3000;
    const back = c.createGain();
    back.gain.value = 0.72;
    const side = c.createStereoPanner();
    side.pan.value = [-0.8, 0.8, -0.3, 0.3][i];
    from.connect(far);
    far.connect(dull).connect(back).connect(far);
    dull.connect(side).connect(to);
  });
}

/**
 * A piece of it, worked out by itself and kept. (All in one go, every note of a quarter of a minute waits
 * its turn in the same context, and a context goes through all of them for every few milliseconds of
 * sound: twenty times the work.)
 */
export async function piece(seconds: number, play: (b: Bus) => void): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const b = busTo(c, c.destination, false);
  roomIn(c, b.verb, c.destination);
  play(b);
  return c.startRendering();
}

/** The desk the pieces meet at: everything a little closer together, and nothing over the top. What goes into `out` comes out of `c`. */
export function desk(c: BaseAudioContext): GainNode {
  const out = c.createGain();
  out.gain.value = 0.9;
  const squeeze = c.createDynamicsCompressor();
  squeeze.threshold.value = -16;
  squeeze.ratio.value = 3;
  squeeze.attack.value = 0.006;
  squeeze.release.value = 0.16;
  const lid = c.createDynamicsCompressor();
  lid.threshold.value = -3;
  lid.knee.value = 0;
  lid.ratio.value = 20;
  lid.attack.value = 0.001;
  lid.release.value = 0.08;
  out.connect(squeeze).connect(lid).connect(c.destination);
  return out;
}

/** As loud as it can be without breaking up, whatever happened in it, and it ends in silence instead of a click. */
export function levelled(mix: AudioBuffer): AudioBuffer {
  let most = 0;
  const parts = Array.from({ length: mix.numberOfChannels }, (_, i) => mix.getChannelData(i));
  for (const p of parts) for (let i = 0; i < p.length; i++) most = Math.max(most, Math.abs(p[i]));
  if (most < 1e-4) return mix;
  const k = 0.89 / most;
  const tail = Math.round(mix.sampleRate * 0.12);
  for (const p of parts) for (let i = 0; i < p.length; i++) p[i] *= k * Math.min(1, (p.length - i) / tail);
  return mix;
}

/* ------------------------------------------------------------------ the film */

/** What there is to film: `secs` long, `draw` puts the picture of a moment (s) on the canvas, `mix` is its sound once every picture is drawn. */
export type Roll = { secs: number; fps: number; draw: (t: number, i: number) => void | Promise<void>; mix: () => Promise<AudioBuffer> };

/** One go at it, this way. (`mark`: where it has got to, for whoever has to find out why it didn't come out.) */
async function shoot(roll: Roll, on: HTMLCanvasElement, way: Way, codec: VideoCodec, sound: AudioCodec | null, mark: { at: string }, { signal, progress }: Shooting): Promise<Blob> {
  const { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const picture = new CanvasSource(on, { codec, quality: new Quality({ bitrate: way.bits }), keyFrameInterval: 2 });
  output.addVideoTrack(picture, { frameRate: roll.fps });
  const band = sound ? new AudioBufferSource({ codec: sound, quality: new Quality({ bitrate: 160_000 }) }) : null;
  if (band) output.addAudioTrack(band);
  const check = () => {
    if (signal.aborted) throw new DOMException("called off", "AbortError");
  };
  try {
    await soon(output.start());
    const count = Math.round(roll.secs * roll.fps);
    const dt = 1 / roll.fps;
    let began = 0;
    for (let i = 0; i < count; i++) {
      mark.at = `${i}/${count}`;
      check();
      await roll.draw(i * dt, i);
      await soon(picture.add(i * dt, dt));
      progress((i / count) * 0.94);
      await breathe();
      // (the first few are the slow ones: everything is being made ready. Eight more show whether there's any hope, thirty whether it's worth it)
      if (i === 14) began = performance.now();
      if (i === 22 || i === 44) {
        const secs = (((performance.now() - began) / (i - 14)) * count) / 1000;
        if (secs > way.within * (i === 22 ? 2 : 1)) throw new TooSlow(`${Math.round(secs)} s`);
      }
    }
    mark.at = "the sound";
    picture.close();
    if (band) {
      // (a film without its sound is better than none)
      const mix = await soon(roll.mix(), STUCK_S * 2).catch(() => hush(roll.secs));
      check();
      for (const piece of pieces(mix)) await soon(band.add(piece));
      band.close();
    }
    mark.at = "the end";
    progress(0.98);
    await soon(output.finalize());
    check();
    const { buffer } = output.target;
    if (!buffer || buffer.byteLength < 10_000) throw new Error("nothing written");
    progress(1);
    return new Blob([buffer], { type: "video/mp4" });
  } catch (e) {
    if (output.state === "started" || output.state === "pending") await soon(output.cancel(), 5).catch(() => undefined);
    throw e;
  }
}

/** How this phone writes sound a chat will play (AAC): by itself, or with an encoder brought along for it; or not at all. */
async function soundOf(): Promise<AudioCodec | null> {
  const { AudioBufferSource, BufferTarget, canEncodeAudio, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const quality = new Quality({ bitrate: 160_000 });
  // (it says it can; a tenth of a second of silence shows whether it does, before a whole film is made for it)
  const writes = async () => {
    if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE, quality }))) return false;
    const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const band = new AudioBufferSource({ codec: "aac", quality });
    out.addAudioTrack(band);
    await out.start();
    await band.add(hush(0.1));
    await out.finalize();
    return (out.target.buffer?.byteLength ?? 0) > 200;
  };
  try {
    if (await soon(writes(), 10).catch(() => false)) return "aac";
    // (286 KB, over whatever connection a bar has: asked for twice)
    const { registerAacEncoder } = await import("@mediabunny/aac-encoder").catch(async () => {
      await new Promise((r) => window.setTimeout(r, 1500));
      return import("@mediabunny/aac-encoder");
    });
    registerAacEncoder();
    return (await soon(writes(), 15)) ? "aac" : null;
  } catch {
    return null;
  }
}

/**
 * The film, drawn on `on` as it is made (what it shows is worth watching, faster or slower than life).
 * `set`: gets everything ready to draw it this way, and clears it away again (a way that turns out too
 * slow is left for the next). `name`: whose film, for the errors.
 */
export async function makeFilm(name: string, on: HTMLCanvasElement, ways: Way[], set: (way: Way) => Promise<Roll & { done: () => void }>, how: Shooting): Promise<Blob> {
  const { getFirstEncodableVideoCodec, Quality } = await import("mediabunny");
  // (started over smaller, it doesn't count from nothing again)
  let most = 0;
  const work: Shooting = { signal: how.signal, progress: (p) => how.progress((most = Math.max(most, p))) };
  const sound = await soundOf();
  if (!sound) how.silent?.();
  /** what went wrong with each way */
  const notes: string[] = [];
  for (const way of ways) {
    const mark = { at: "the start" };
    let codec: VideoCodec | null = null;
    let roll: Awaited<ReturnType<typeof set>> | null = null;
    try {
      // (every chat and album plays H.264; the others are for a computer that can't write it)
      codec = await soon(getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width: way.wide, height: (way.wide * 16) / 9, frameRate: 30, quality: new Quality({ bitrate: way.bits }) }));
      if (!codec) continue;
      on.width = way.wide;
      on.height = (way.wide * 16) / 9;
      roll = await set(way);
      return await shoot(roll, on, way, codec, sound, mark, work);
    } catch (e) {
      // (too slow that way, or it said it could write one that big and couldn't, or the 3D was taken away)
      if (how.signal.aborted) throw e;
      notes.push(`${way.wide}${way.plain ? " plain" : ""} ${codec} at ${mark.at}: ${e instanceof Error ? `${e.name} ${e.message}`.trim() : String(e)}`);
    } finally {
      roll?.done();
    }
  }
  throw notes.length ? new Error(`${name} film: ${notes.join("; ")}`) : new NoFilms();
}
