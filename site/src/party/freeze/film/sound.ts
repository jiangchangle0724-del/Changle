/**
 * 木头人蹦迪 · what the film sounds like (Dec 24): the song each round really danced to, from the same part
 * of it; the scratch, the wood running out over the floor and 「木头人！」 at the cut; every thud, crack and
 * chime where the picture has it; and the winner's fanfare, with the song back under the address. Worked
 * out ahead of time on offline contexts: nothing is heard while the film is being made.
 */
import type { Lang } from "../../../i18n";
import { burst, busTo, crash, kick, midiHz, note, tone, type Bus } from "../../../lib/audio/engine";
import { playStep } from "../../../lib/music";
import { desk, levelled, piece, RATE } from "../../../film/filming";
import { sectionOf } from "../../../shared/engine/games/freezeRound";
import { clubNoise, creak, woodWave, type On } from "../club/noise";
import { styleOf } from "../groove";
import { playTape, warm, type Tape } from "../tape";
import { voiceOf } from "../voice";
import { VOICE } from "../voiceLines";
import type { Part, Script } from "./script";
import type { Heard } from "./stage";

/** The band's own level (engine.ts), and what makes the recordings as loud as the live music (groove.ts). */
const BAND = 0.8 * 1.25;
/** How long everything goes on ringing after it's played (s). */
const RING = 1.4;

/** The songs this film dances to, fetched while its first pictures are drawn. (One that can't be had is played live.) */
export async function songsOf(script: Script): Promise<Map<string, Tape | null>> {
  const ids = new Set(script.parts.flatMap((p) => (p.k === "dance" ? [p.take.song] : p.k === "end" ? [p.song] : [])));
  return new Map(await Promise.all([...ids].map(async (id) => [id, await warm(id, true)] as const)));
}

/** The music cuts out: a scratch and a power-down (lib/sfx.ts scratch, on another bus). */
function scratch(b: Bus, at: number) {
  burst(b, { at, dur: 0.09, attack: 0.005, f: 700, f2: 2600, q: 2.2, peak: 0.3, wet: 0.1 });
  burst(b, { at: at + 0.09, dur: 0.1, attack: 0.005, f: 2600, f2: 500, q: 2.2, peak: 0.3, wet: 0.1 });
  tone(b, { f: 420, f2: 38, glide: 0.5, type: "sawtooth", at: at + 0.16, peak: 0.12, attack: 0.005, decay: 0.55, wet: 0.1 });
}

/** The winner: brass, a cymbal, two poppers and everyone clapping. */
function fanfare(b: Bus, at: number) {
  [60, 64, 67, 72].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: at + i * 0.11, dur: 0.14, peak: 0.1 }));
  for (const [m, peak] of [
    [76, 0.11],
    [72, 0.08],
    [67, 0.06],
  ])
    note(b, "brass", { f: midiHz(m), at: at + 0.44, dur: 0.75, peak });
  kick(b, { at: at + 0.44, peak: 0.7 });
  crash(b, { at: at + 0.44, peak: 0.18 });
  for (const [t, peak] of [
    [0.46, 0.35],
    [0.62, 0.3],
  ])
    burst(b, { at: at + t, dur: 0.004, decay: 0.09, type: "bandpass", f: 1500, q: 0.6, peak, wet: 0.4 });
  for (let i = 0; i < 96; i++) {
    const u = Math.random();
    burst(b, { at: at + 0.5 + u * 2.2, dur: 0.002, decay: 0.012 + Math.random() * 0.02, f: 900 + Math.random() * 1900, q: 1.4, peak: (0.03 + Math.random() * 0.05) * (1 - 0.7 * u), wet: 0.4 });
  }
}

/** Everything in a part but the music and the voice. `at`: a moment of the film, on this piece's clock. */
function noises(b: Bus, p: Part, heard: Heard[], last: On["last"], at: (t: number) => number) {
  const on = (t: number): On => ({ b, at: at(t), last, now: t * 1000 });
  if (p.k === "open") {
    // everything is wood, and it's about to give: a heavy knock, then it creaks more and more
    woodWave(on(p.at));
    creak(on(p.at + 0.45), p.end - p.at - 0.45);
  }
  if (p.k === "dance") {
    if (p.at > 3) creak(on(p.at - 0.55), 0.55);
    kick(b, { at: at(p.at), peak: 0.7 });
    crash(b, { at: at(p.at), peak: 0.12, decay: 1.1 });
  }
  if (p.k === "freeze") {
    scratch(b, at(p.at));
    woodWave(on(p.at));
    // nobody breathes: one heartbeat before somebody goes
    kick(b, { at: at(p.at + 1.24), peak: 0.42, tone: 0.55 });
    kick(b, { at: at(p.at + 1.44), peak: 0.3, tone: 0.5 });
  }
  if (p.k === "end") fanfare(b, at(p.at + 0.42));
  for (const h of heard) if (h.at >= p.at && h.at < p.end) clubNoise(h.what, on(h.at));
}

export async function filmSound(script: Script, heard: Heard[], songs: Map<string, Tape | null>, lang: Lang, won: boolean): Promise<AudioBuffer> {
  const { parts, secs } = script;
  const LEAD = 0.6;
  const last: On["last"] = {};
  /** a stretch of music: where it sounds, and which part of the song */
  const music = parts.flatMap((p) => (p.k === "dance" ? [{ song: p.take.song, round: p.take.round, from: p.at, to: p.end }] : p.k === "end" ? [{ song: p.song, round: p.round + 1, from: p.music, to: p.end }] : []));
  const [scenes, live, voice] = await Promise.all([
    Promise.all(parts.map((p) => piece(p.end - p.at + LEAD + RING, (b) => noises(b, p, heard, last, (t) => Math.max(0, t - p.at + LEAD))))),
    // the club's own nine are played, not recorded: note by note, once, into a piece of their own
    Promise.all(
      music.map(({ song, from, to }) => {
        if (songs.get(song)) return null;
        const s = styleOf(song);
        const step = 60 / s.bpm / 4;
        return piece(to - from + RING, (b) => {
          const g = b.c.createGain();
          g.gain.value = s.gain;
          g.connect(b.out);
          for (let i = 0; i * step < to - from - 0.01; i++) playStep(b, s, i, i * step + (i % 2 ? (s.swing ?? 0) * step : 0), step, g);
        });
      }),
    ),
    voiceOf(lang).catch(() => null),
  ]);

  const c = new OfflineAudioContext(2, Math.ceil(secs * RATE), RATE);
  const out = desk(c);
  const b = busTo(c, out, false);
  const play = (sound: AudioBuffer, at: number, to: AudioNode, loud = 1, from = 0, long?: number) => {
    const src = c.createBufferSource();
    src.buffer = sound;
    const g = c.createGain();
    g.gain.value = loud;
    src.connect(g).connect(to);
    src.start(Math.max(0, at), from + Math.max(0, -at), long);
  };
  parts.forEach((p, i) => play(scenes[i], p.at - LEAD, out));
  music.forEach(({ song, round, from, to }, i) => {
    const g = c.createGain();
    g.connect(out);
    const loud = BAND;
    const end = parts[parts.length - 1].end;
    if (to < end) {
      // cut dead, as the game cuts it
      g.gain.setValueAtTime(loud, 0);
      g.gain.setValueAtTime(loud, to - 0.002);
      g.gain.setTargetAtTime(0, to, 0.004);
    } else {
      // back again under the winner's name, and away with the picture
      g.gain.setValueAtTime(loud * 0.45, 0);
      g.gain.setValueAtTime(loud * 0.45, from + 0.7);
      g.gain.linearRampToValueAtTime(loud, from + 1.3);
      g.gain.setValueAtTime(loud, to - 0.6);
      g.gain.linearRampToValueAtTime(0, to - 0.04);
    }
    const tape = songs.get(song);
    if (tape) playTape(b, g, tape, { origin: from, bar: tape.starts[sectionOf(round, tape.starts.length)] ?? 0, slow: 0, end: 0, from }).stop(to + 0.06);
    else if (live[i]) play(live[i], from, g);
  });

  /* what the voice says: over everything else */
  if (voice) {
    const say = (line: string, at: number) => {
      const [from, long] = VOICE[lang].lines[line] ?? [0, 0];
      if (long) play(voice, at, out, 0.95, from, long);
    };
    for (const p of parts) {
      if (p.k === "freeze") say("freeze", p.at + 0.16);
      if (p.k === "end" && won) say("win", p.at + 1.25);
    }
  }
  return levelled(await c.startRendering());
}
