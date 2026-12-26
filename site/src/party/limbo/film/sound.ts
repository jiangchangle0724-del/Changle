import { burst, busTo, crash, kick, midiHz, note, tom, type Bus } from "../../../lib/audio/engine";
import { HYPE_LINES, hypeTier, hypeUrl, type HypeTier } from "../hype";
import { bandStep, boom, limboLift, limboStyle, plop, riser, splash, whoops, type On } from "../music";
import type { Reel } from "./film";
import type { Script, Shot } from "./script";

/**
 * What 回放视频 sounds like: the band of the last bar anyone got to, holding its breath while somebody goes
 * down and coming back in when they are through; the whistle and the splash of a fall; the crowd; the
 * announcer. It is worked out ahead of time on an offline context (nothing is heard while the film is
 * being made), from the same instruments and noises as the game.
 */

/** Something the stage did, and when in the film (world.ts `heard`; seconds). */
export type Heard = { what: "splash" | "plop" | "boom"; at: number };

const RATE = 48_000;
/** The band's own level (engine.ts), and how far back it steps while the announcer shouts. */
const BAND = 0.8;
/** The door, open. */
const OPEN = 18_000;

/**
 * A room for it to be in: a few echoes that feed on themselves. (Not the live game's reverb: an iPhone
 * keeps every offline context that had one of those in memory for good, lib/audio/engine.ts.)
 */
function room(c: BaseAudioContext, from: AudioNode, to: AudioNode) {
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

/** Everybody clapping, for `seconds`. */
function clapping({ b, at }: On, seconds: number, loud: number) {
  const n = Math.round(seconds * 42);
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const swell = Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.08)) * 0.8 + 0.2;
    burst(b, { at: at + u * seconds, dur: 0.002, decay: 0.012 + Math.random() * 0.02, f: 900 + Math.random() * 1900, q: 1.4, peak: (0.03 + Math.random() * 0.05) * swell * loud, wet: 0.4 });
  }
  burst(b, { at, dur: seconds, attack: seconds * 0.25, type: "bandpass", f: 1400, q: 0.5, peak: 0.028 * loud, wet: 0.4 });
}
/** The stripes going by. */
const whoosh = ({ b, at }: On) => burst(b, { at: at - 0.26, dur: 0.5, attack: 0.24, type: "bandpass", f: 500, f2: 5200, q: 0.9, peak: 0.13, wet: 0.2 });

/** One of the announcer's lines for this (not one that has been said already, if there's another). */
function lineFor(tier: HypeTier, said: Set<string>, only?: string) {
  const pool = HYPE_LINES.filter((l) => l.tier === tier && (!only || l.id === only));
  const fresh = pool.filter((l) => !said.has(l.id));
  const from = fresh.length ? fresh : pool;
  const { id } = from[Math.floor(Math.random() * from.length)];
  said.add(id);
  return id;
}

/** How long everything goes on ringing after it is played (seconds), and how much of a shot's noises come before it (the stripes). */
const RING = 1.3;
const LEAD = 0.3;

/**
 * A piece of it, worked out by itself and kept. (All in one go, every note of a quarter of a minute waits
 * its turn in the same context, and a context goes through all of them for every few milliseconds of
 * sound: twenty times the work.)
 */
async function piece(seconds: number, play: (b: Bus) => void): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const b = busTo(c, c.destination, false);
  room(c, b.verb, c.destination);
  play(b);
  return c.startRendering();
}

/** Everything in a shot but the band and the announcer. `at`: a moment of the film, on this piece's clock; `key`: how many semitones up the band plays. */
function noises(b: Bus, script: Script, s: Shot, heard: Heard[], key: number, at: (t: number) => number) {
  const { beat, total } = script;
  const on = (t: number): On => ({ b, at: Math.max(0, at(t)) });
  if (s.at > 0) whoosh(on(s.at));
  if (s.k === "all") {
    crash(b, { at: at(0), peak: 0.12, decay: 1.2 });
    kick(b, { at: at(0), peak: 0.8 });
  }
  if (s.k === "turn") {
    const { clip, how } = s;
    riser(Math.max(0.4, how - s.at - s.hold), 4, on(s.at + s.hold));
    if (clip.how === "pass") {
      [79, 81, 84, 86, 91].forEach((m, i) => note(b, "marimba", { f: midiHz(m), at: at(how) + i * 0.05, peak: 0.17 }));
      crash(b, { at: at(s.through), peak: 0.16, decay: 1.4 });
      kick(b, { at: at(s.through), peak: 0.8 });
      clapping(on(s.through - 0.1), Math.max(0.6, s.end - s.through + 0.2), 1.25);
    } else if (clip.how === "fail") {
      // the bar catches them, and a trombone has something to say about it
      tom(b, { at: at(how), peak: 0.7, pitch: 0.8 });
      [51, 50, 49].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: at(how) + 0.12 + i * 0.2, dur: i === 2 ? 0.55 : 0.17, peak: 0.11 }));
    } else whoops(on(how + 0.06));
  }
  if (s.k === "top") {
    crash(b, { at: at(s.at), peak: 0.2, decay: 1.8 });
    clapping(on(s.at + 0.05), s.end - s.at - 0.5, 1.2);
    [60, 64, 67, 72].forEach((m, i) => note(b, "brass", { f: midiHz(m + key), at: at(s.at) + i * beat * 0.25, dur: i === 3 ? beat * 1.6 : beat * 0.22, peak: 0.075 }));
    // everybody together, once, to finish
    const end = at(total - beat);
    kick(b, { at: end, peak: 0.9 });
    crash(b, { at: end, peak: 0.22, decay: 1.2 });
    note(b, "bass", { f: midiHz(36 + key), at: end, dur: beat * 0.9, peak: 0.24 });
    for (const m of [60, 64, 67, 72]) note(b, "steel", { f: midiHz(m + key), at: end, dur: beat * 0.9, peak: 0.12 });
  }
  for (const h of heard) {
    if (h.at < s.at || h.at >= s.end) continue;
    if (h.what === "splash") splash(1, on(h.at));
    else if (h.what === "plop") plop(0.8, on(h.at));
    else boom(0.7, on(h.at));
  }
}

export async function filmSound(script: Script, reel: Reel, heard: Heard[]): Promise<AudioBuffer> {
  const { beat, shots, total } = script;
  const level = Math.max(3, reel.level);
  const style = limboStyle(level);
  const stepS = beat / 4;
  const barS = beat * 4;
  // (the calypso goes round every four bars: those four, and it can play all night)
  const [bars, scenes] = await Promise.all([
    Promise.all([0, 1, 2, 3].map((bar) => piece(barS + RING, (b) => Array.from({ length: 16 }, (_, i) => bandStep(b, style, level, bar * 16 + i, i * stepS, stepS, b.out))))),
    Promise.all(shots.map((s) => piece(s.end - s.at + LEAD + RING, (b) => noises(b, script, s, heard, limboLift(level), (t) => t - s.at + LEAD)))),
  ]);

  const c = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
  // ---- the desk: everything a little closer together, and nothing over the top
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
  const play = (sound: AudioBuffer, at: number, to: AudioNode, loud = 1) => {
    const src = c.createBufferSource();
    src.buffer = sound;
    const g = c.createGain();
    g.gain.value = loud;
    src.connect(g).connect(to);
    src.start(Math.max(0, at), Math.max(0, -at));
  };

  // ---- the band, behind a door that closes while somebody goes down
  const band = c.createGain();
  const door = c.createBiquadFilter();
  const desk = c.createGain();
  door.type = "lowpass";
  door.Q.value = 0.8;
  desk.gain.setValueAtTime(BAND, 0);
  door.frequency.setValueAtTime(OPEN, 0);
  band.gain.setValueAtTime(style.gain, 0);
  band.connect(door).connect(desk).connect(out);
  const open = (t: number) => {
    door.frequency.setTargetAtTime(OPEN, t, 0.02);
    band.gain.setTargetAtTime(style.gain, t, 0.015);
  };
  // (the last beat of the film is one chord for everybody)
  const end = total - beat;
  // (it comes in part of the way through, so that the champion does on the one)
  const top = Math.round(shots[shots.length - 1].at / beat);
  const before = Math.ceil(top / 4);
  for (let bar = -before; (top + bar * 4) * beat < end - 0.01; bar++) play(bars[((bar % 4) + 4) % 4], (top + bar * 4) * beat, band);
  shots.forEach((s, i) => play(scenes[i], s.at - LEAD, out));

  const said = new Set<string>();
  const shouts: { id: string; at: number }[] = [];
  const shout = (tier: HypeTier, at: number, only?: string) => shouts.push({ id: lineFor(tier, said, only), at });
  for (const s of shots) {
    if (s.k === "top") {
      open(s.at);
      shout(hypeTier(reel.angle), s.at + beat * 2);
    }
    if (s.k !== "turn") continue;
    const { clip, how } = s;
    const from = s.at + s.hold;
    door.frequency.setValueAtTime(OPEN, from);
    door.frequency.exponentialRampToValueAtTime(clip.how === "pass" ? 1500 : 900, how - 0.02);
    band.gain.setValueAtTime(style.gain, from);
    band.gain.linearRampToValueAtTime(style.gain * 0.7, how - 0.02);
    if (clip.how === "pass") {
      shout(hypeTier(clip.angle), how + 0.22);
      // through: it flies open
      open(s.through);
    } else if (clip.how === "fail") {
      // (the band stumbles too)
      band.gain.linearRampToValueAtTime(style.gain * 0.12, how + 0.03);
      shout("miss", how + 0.34, clip.angle > clip.top && clip.angle - clip.top < 6 ? "so-close" : "oh-no");
      open(Math.max(how + 1.05, s.end - 2 * beat));
    } else {
      // over backwards: everything stops for the whistle all the way down
      band.gain.linearRampToValueAtTime(0, how + 0.04);
      shout("miss", how + 1.02, "oh-no");
      open(how + Math.ceil(1 / beat) * beat);
    }
  }
  band.gain.setTargetAtTime(0, end - 0.01, 0.012);

  // ---- the announcer, and the band steps back for it
  await Promise.all(
    shouts.map(async ({ id, at }) => {
      try {
        // (they were fetched for the game: here at once, or not worth waiting for)
        const res = await fetch(hypeUrl(id, reel.zh ? "zh" : "en"), { signal: AbortSignal.timeout?.(5000) });
        if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return;
        const line = await c.decodeAudioData(await res.arrayBuffer());
        play(line, at, out, 1.15);
        desk.gain.setTargetAtTime(BAND * 0.42, at, 0.03);
        desk.gain.setTargetAtTime(BAND, at + line.duration, 0.18);
      } catch {
        /* no line, then: the crowd is still there */
      }
    }),
  );
  return level0(await c.startRendering());
}

/** As loud as it can be without breaking up, whatever happened in it. */
function level0(mix: AudioBuffer): AudioBuffer {
  let most = 0;
  const parts = Array.from({ length: mix.numberOfChannels }, (_, i) => mix.getChannelData(i));
  for (const p of parts) for (let i = 0; i < p.length; i++) most = Math.max(most, Math.abs(p[i]));
  if (most < 1e-4) return mix;
  const k = 0.89 / most;
  // (and it ends in silence, not in a click)
  const tail = Math.round(mix.sampleRate * 0.12);
  for (const p of parts) for (let i = 0; i < p.length; i++) p[i] *= k * Math.min(1, (p.length - i) / tail);
  return mix;
}
