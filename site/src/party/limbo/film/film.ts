import type { AudioCodec, VideoCodec } from "mediabunny";
import { pieces } from "../../../film/pieces";
import type { StagePerson } from "../Stage";
import { SHOW, hourAt, showAt } from "../hours";
import { limboStyle } from "../music";
import { takeLight, takeWord, type Highlight } from "../replay";
import { films3d } from "../scene3d/gl";
import type { ShotName } from "../scene3d/shots";
import { createWorld, slowly, type World } from "../scene3d/world";
import { festiveNow } from "../season";
import { typefaces } from "../sky";
import { H, W, makePainter, type FilmPainter, type Say, type Tag } from "./paint";
import { FPS, filmAt, filmScript, type Now, type Script, type Shot } from "./script";
import { filmSound, type Heard } from "./sound";

/**
 * 回放视频: the best of the game as a film to send to the group or to 小红书, upright, a quarter of a
 * minute, with the band, the splashes and the announcer. Made on this phone out of the same stage as
 * the game's (its own `createWorld`, wound on a picture at a time: nothing is filmed off the screen,
 * so a slow phone's film is as smooth as a fast one's, it only takes longer), and it goes nowhere until
 * its owner sends it. Loaded when somebody asks for one (Keepsake.tsx).
 */

/** What the film is about: everybody, the turns to show (the deepest one last), and how it ended. */
export type Reel = {
  zh: boolean;
  gel: string;
  people: Pick<StagePerson, "id" | "name" | "color" | "seat" | "hair">[];
  clips: Highlight[];
  /** who has the plinth at the end (nobody: everybody in a group again), and what it says over them */
  star: string | null;
  word: string;
  tag: Tag;
  /** the deepest bar anyone got under: whose evening the end is (degrees), and which bar the last one was (how hard the band plays) */
  angle: number;
  level: number;
  /** the day, as the first picture has it */
  day: string;
};

/** One way to make it: how wide, how many bits a second that takes, with everybody drawn flat, and how long it may take (seconds, going by its first pictures) before the next way is tried instead. */
type Way = { wide: number; bits: number; flat?: boolean; within: number };
const BIG = { wide: 1080, bits: 7_000_000 };
const SMALL = { wide: 720, bits: 3_600_000 };
/** The best first. A film with flat people in it (as a phone that can't keep up with the 3D has them on its stage) is better than none, and than minutes of waiting. */
const ways = (): Way[] => {
  const all: Way[] = films3d()
    ? [{ ...BIG, within: 24 }, { ...SMALL, within: 60 }, { ...SMALL, flat: true, within: Infinity }]
    : [{ ...BIG, flat: true, within: 24 }, { ...SMALL, flat: true, within: Infinity }];
  const small = dev()?.wide;
  // (18 by 32: whole, even numbers of pixels either way)
  return small ? all.map((w) => ({ ...w, wide: 18 * Math.round((small * w.wide) / BIG.wide / 18), bits: 2_500_000, within: Infinity })) : all;
};
/** Nothing has come of a picture (or of the last of it) for this long (seconds): this way isn't going to work. */
const STUCK_S = 30;
/** The stage works in a phone's own pixels, so names and all come out as big as they are in the game. */
const PHONE = 360;
/** The part of the picture the stage has to itself (Stage.tsx's `free`), on that phone. */
const FREE = { x: PHONE / 2, y: 356, w: PHONE, h: 540 };
/** ...and once the last words are up under it (above what an app writes along the bottom: paint.ts): under the plinth, or under somebody who played alone, whose horizon has to stay low enough for a big number. */
const FREE_CLOSE = { top: { x: PHONE / 2, y: 235, w: PHONE, h: 408 }, photo: { x: PHONE / 2, y: 267, w: PHONE, h: 358 } };
/** The last words come up this long after the champion does (seconds). */
const CLOSE_S = 1.5;

class TooSlow extends Error {
  name = "TooSlow";
}
/** The phone took the 3D's graphics away half way (it went off to do something else, or it needed them): what's left can still be drawn. */
class Interrupted extends Error {
  name = "Interrupted";
}
/** This browser writes no kind of video: trying again won't help. */
class NoFilms extends Error {
  name = "NoFilms";
}

/** The checks make a small film with fewer pictures in it (they draw without a graphics chip). */
type Dev = { __limboFilm?: { wide?: number; fps?: number } };
const dev = () => (import.meta.env.DEV ? (window as unknown as Dev).__limboFilm : undefined);

/** Everybody else gets a turn (the page has to breathe, and show how far it is) without waiting for the next frame. */
const pipe = new MessageChannel();
const breathe = () =>
  new Promise<void>((go) => {
    pipe.port1.onmessage = () => go();
    pipe.port2.postMessage(0);
  });
/** An encoder that takes a picture and never answers would keep everybody waiting for ever (Safari's has done that: mediabunny's issue 587). */
const soon = async <T>(work: Promise<T>, secs = STUCK_S): Promise<T> => {
  let id = 0;
  try {
    return await Promise.race([work, new Promise<never>((_, no) => (id = window.setTimeout(() => no(new Error("no answer")), secs * 1000)))]);
  } finally {
    window.clearTimeout(id);
  }
};

/** The evening of a turn: its own bar's, so the film goes from sunset to night. */
const FIRST = 20;

/** Puts the stage where the script says it is. */
function director(world: World, painter: FilmPainter, reel: Reel, stop: string) {
  let was = -1;
  let shot: ShotName = "photo";
  let hour = hourAt(FIRST);
  const { people, gel } = reel;
  const end = reel.star ? "top" : "photo";
  return (n: Now) => {
    const { shot: s, take } = n;
    const jump = n.i !== was;
    const stage = s.k === "all" ? "photo" : s.k === "top" ? end : take!.stage === "lean" ? "lean" : take!.clip.how;
    if (jump) {
      was = n.i;
      hour = s.k === "all" ? hourAt(FIRST) : s.k === "turn" ? hourAt(s.clip.angle) : showAt(Math.max(SHOW, reel.angle));
      world.sync(people.map((p) => ({ ...p, at: s.k === "all" ? "photo" : s.k === "turn" ? (p.id === s.clip.who ? "bar" : "crowd") : !reel.star ? "photo" : p.id === reel.star ? "top" : "round" })));
      world.light(gel, hour, true);
      const next = s.k === "turn" ? s.clip : reel.clips[s.k === "all" ? 0 : reel.clips.length - 1];
      world.setBar(next.angle, next.side, true);
      const who = s.k === "turn" ? people.find((p) => p.id === s.clip.who) : undefined;
      painter.scene(hour, s.k === "all" ? FIRST : s.k === "turn" ? s.clip.angle : reel.angle, s.k === "turn" ? (s.clip.how === "pass" ? "gel" : "stop") : null, s.k === "all" ? { text: `${reel.zh ? "精彩回放" : "Best moments"} · ${reel.day}` } : s.k === "top" ? reel.tag : { name: who?.name || undefined, color: who?.color, text: `${s.clip.title[reel.zh ? 0 : 1]} · ${s.clip.angle}°` });
    }
    people.forEach((p, i) => {
      if (s.k === "turn") {
        if (p.id === s.clip.who) world.pose(p.id, { pose: take!.stage === "lean" ? "lean" : s.clip.how, lean: take!.lean, side: take!.side, phone: true }, true);
        else world.pose(p.id, { pose: "idle", lean: 0, side: 0 });
      } else if (s.k === "top" && reel.star) world.pose(p.id, { pose: p.id === reel.star ? "champ" : "clap", lean: 0, side: 0, phone: p.id === reel.star });
      else world.pose(p.id, { pose: i % 3 === 2 ? "clap" : "wave", lean: 0, side: 0 });
    });
    const light = take ? takeLight(take) : null;
    world.names(s.k === "all" && people.length > 1 && people.length <= 9);
    world.flood(light?.tone === "stop" ? stop : gel, light?.flood ?? 0);
    if (jump || stage !== shot) {
      shot = stage;
      world.shot(stage, jump);
    }
    if (jump) {
      world.celebrate(s.k === "top", s.k === "top");
      world.cut();
    }
    return { light, say: saying(reel, n) };
  };
}

/** The giant word. */
function saying(reel: Reel, { shot, take, i }: Now): Say {
  if (shot.k === "all") return { id: "all", text: "LIMBO", tone: "moon", enter: "slam" };
  if (shot.k === "top") return { id: "top", text: reel.word, tone: "moon", enter: "slam" };
  const w = takeWord(take!, "", reel.zh);
  return take!.stage === "lean" ? { id: `lean${i}`, text: w.text, tone: "moon", enter: "rise", fit: "88°", aside: 0.12 } : { id: `how${i}`, text: w.text, tone: take!.clip.how === "pass" ? "gel" : "stop", enter: "slam" };
}

/** Everything the film says, for the typefaces. */
const wordsOf = (r: Reel) => ["LIMBO", r.word, r.tag.name ?? "", r.tag.text, r.day, ...r.people.map((p) => p.name), ...r.clips.flatMap((c) => c.title), "过了摔了没过差你能仰多低？林波舞一部手机就能玩精彩回放Under!Splash!Missed short How low can you go?one phone is all it takes · Best moments changle.ca"].join("");

export type Shooting = { signal: AbortSignal; /** how far it is (0 to 1) */ progress(p: number): void; /** it's going to be a silent one: nothing here writes sound */ silent?(): void };

/** One go at it, this way. (`mark`: where it has got to, for whoever has to find out why it didn't come out.) */
async function shoot(reel: Reel, script: Script, on: HTMLCanvasElement, way: Way, codec: VideoCodec, sound: AudioCodec | null, type: { display: string; body: string }, mark: { at: string }, { signal, progress }: Shooting): Promise<Blob> {
  const { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const k = way.wide / W;
  const fps = dev()?.fps ?? FPS;
  const css = getComputedStyle(on);
  const stop = css.getPropertyValue("--stop").trim() || "#ff4d6d";
  const painter = makePainter(on, k, { zh: reel.zh, gel: reel.gel, ...type });
  const people = document.createElement("canvas");
  let lost = false;
  people.addEventListener("webglcontextlost", () => (lost = true));
  const heard: Heard[] = [];
  let at = 0;
  const world = createWorld(people, { gel: reel.gel, hour: hourAt(FIRST), reduced: false, drawn: !!way.flat, festive: festiveNow(), heard: (what) => heard.push({ what, at }) });
  const tall = (PHONE * H) / W;
  const view = (v: typeof FREE) => world.resize(PHONE, tall, way.wide / PHONE, v);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const picture = new CanvasSource(on, { codec, quality: new Quality({ bitrate: way.bits }), keyFrameInterval: 2 });
  output.addVideoTrack(picture, { frameRate: fps });
  const band = sound ? new AudioBufferSource({ codec: sound, quality: new Quality({ bitrate: 160_000 }) }) : null;
  if (band) output.addAudioTrack(band);
  /** (`drawing`: once every picture is in, the 3D may go) */
  const check = (drawing = true) => {
    if (signal.aborted) throw new DOMException("called off", "AbortError");
    if (lost && drawing) throw new Interrupted();
  };
  try {
    view(FREE);
    const direct = director(world, painter, reel, stop);
    // everybody is there and moving before the first picture, the mascot too (its picture is on its way: a moment's grace)
    const first = filmAt(script, 0);
    direct(first);
    let clock = 0;
    for (let i = 0; i < 9; i++) world.frame((clock += 0.09));
    for (const t0 = performance.now(); !world.frame((clock += 0.01)).mascot && performance.now() - t0 < 1500; ) {
      check();
      await new Promise((r) => setTimeout(r, 60));
    }
    for (let i = 0; i < 6; i++) world.frame((clock += 0.09));
    heard.length = 0;

    await soon(output.start());
    const count = Math.round(script.total * fps);
    const dt = 1 / fps;
    const top = script.shots[script.shots.length - 1];
    let closing = false;
    let began = 0;
    let pace = 1;
    for (let i = 0; i < count; i++) {
      mark.at = `${i}/${count}`;
      check();
      at = i * dt;
      const n = filmAt(script, at);
      const { light, say } = direct(n);
      const close = at - top.at - CLOSE_S;
      // (the picture makes room for them first)
      if (close > -0.55 && !closing) {
        closing = true;
        view(FREE_CLOSE[reel.star ? "top" : "photo"]);
      }
      // (time on the stage goes a little faster or slower while they are under the bar, so they come up on the beat)
      const { people: here } = world.frame((clock += dt * pace));
      const how = n.take?.stage === "how";
      const along = how ? (here.find((p) => p.id === n.take!.clip.who)?.way ?? 0) : 0;
      if (!along || n.shot.k !== "turn") pace = 1;
      else if (pace === 1 && at < n.shot.through) pace = slowly(along, dt) / (n.shot.through - n.shot.how);
      else if (at >= n.shot.through) pace = 1;
      painter.draw({ dt, horizon: (world.horizon() * W) / PHONE, yaw: world.yaw(), people, say, near: light?.near ?? 0, flood: light?.flood ?? 0, tone: light?.tone ?? "gel", dusk: how, wipe: n.wipe, close: Math.max(0, close / 0.7) });
      await soon(picture.add(at, dt));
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
      const mix = await soon(filmSound(script, reel, heard), STUCK_S * 2).catch(() => hush(script.total));
      check(false);
      for (const piece of pieces(mix)) await soon(band.add(piece));
      band.close();
    }
    mark.at = "the end";
    progress(0.98);
    await soon(output.finalize());
    check(false);
    const { buffer } = output.target;
    if (!buffer || buffer.byteLength < 10_000) throw new Error("nothing written");
    progress(1);
    return new Blob([buffer], { type: "video/mp4" });
  } catch (e) {
    if (output.state === "started" || output.state === "pending") await soon(output.cancel(), 5).catch(() => undefined);
    throw e;
  } finally {
    world.dispose();
    painter.dispose();
    people.width = people.height = 0;
  }
}

const RATE = 48_000;
const hush = (secs: number) => new AudioBuffer({ numberOfChannels: 2, length: Math.ceil(secs * RATE), sampleRate: RATE });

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
    // (over whatever connection a bar has: asked for twice)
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

/** The film, drawn on `on` as it is made (what it shows is worth watching, faster or slower than life). */
export async function makeFilm(reel: Reel, on: HTMLCanvasElement, how: Shooting): Promise<Blob> {
  const { getFirstEncodableVideoCodec, Quality } = await import("mediabunny");
  // (started over smaller, it doesn't count from nothing again)
  let most = 0;
  const work: Shooting = { signal: how.signal, progress: (p) => how.progress((most = Math.max(most, p))) };
  const [type, sound] = await Promise.all([typefaces(wordsOf(reel)), soundOf()]);
  if (!sound) how.silent?.();
  const script = filmScript(reel.clips, limboStyle(Math.max(3, reel.level)).bpm);
  /** what went wrong with each way */
  const notes: string[] = [];
  let flatOnly = false;
  for (const way of ways()) {
    if (flatOnly && !way.flat) continue;
    const mark = { at: "the start" };
    let codec: VideoCodec | null = null;
    try {
      // (every chat and album plays H.264; the others are for a computer that can't write it)
      codec = await soon(getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width: way.wide, height: (way.wide * H) / W, frameRate: FPS, quality: new Quality({ bitrate: way.bits }) }));
      if (codec) return await shoot(reel, script, on, way, codec, sound, type, mark, work);
    } catch (e) {
      // (too slow that way, or it said it could write one that big and couldn't, or the 3D was taken away)
      if (how.signal.aborted) throw e;
      if (e instanceof Interrupted) flatOnly = true;
      notes.push(`${way.wide}${way.flat ? " flat" : ""} ${codec} at ${mark.at}: ${e instanceof Error ? `${e.name} ${e.message}`.trim() : String(e)}`);
    }
  }
  throw notes.length ? new Error(`limbo film: ${notes.join("; ")}`) : new NoFilms();
}

export type { Shot };
