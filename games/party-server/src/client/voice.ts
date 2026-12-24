// The teacher's voice: files made beforehand (scripts/voice.py), one of short lines for each voice and one
// a move, fetched when a lesson needs them and played on the synth's own clock, so a word lands on its
// beat. Which voice: the page's language, and whoever teaches the song (stage/outfits.ts: a man's suits
// end in -b).
import type { RunBeat } from "../shared/show";
import { getLang } from "./common";
import { sayLate, sayOn, type Said, type Times } from "./speech";
import type { Synth } from "./synth";
import { VOICE_TIMES } from "./voice-times";

const VERSION = "__VOICE__";

/** Where a file's first sound is, in seconds. */
function onset(sound: AudioBuffer): number {
  const x = sound.getChannelData(0);
  let i = 0;
  while (i < x.length && Math.abs(x[i]!) < 0.02) i++;
  return i / sound.sampleRate;
}

export class TeacherVoice {
  /** each file once: its sound, null when it couldn't be had, or on its way */
  private files = new Map<string, AudioBuffer | null | "coming">();
  /** the last beat asked about, to know a part that's come round again */
  private last = -1;
  /** how late this browser's copy of a file starts (s): some keep the silence an MP3's encoder puts before it */
  private late = 0;

  /** the move being shown whose recording wasn't here when it was due (a slow network) */
  private owed: string | null = null;
  /** the last things said, for the checks */
  readonly said: string[] = [];

  constructor(private readonly synth: Synth) {}

  private key(man: boolean): string {
    return `${getLang()}-${man ? "m" : "f"}`;
  }
  timesOf(man: boolean): Times {
    return VOICE_TIMES[this.key(man)] ?? { words: {}, moves: {} };
  }

  private fetch(path: string) {
    if (this.files.has(path)) return;
    this.files.set(path, "coming");
    void (async () => {
      let sound: AudioBuffer | null = null;
      try {
        const r = await fetch(`/party/voice/${path}.mp3?v=${VERSION}`);
        if (r.ok) sound = await this.synth.decode(await r.arrayBuffer());
      } catch {
        // (offline, or a browser that can't: the words are all on the screen)
      }
      this.files.set(path, sound);
      if (sound && VOICE_TIMES[path]) this.late = Math.max(0, onset(sound) - VOICE_TIMES[path]!.at) || 0;
      // (another go the next time it's wanted)
      if (!sound) setTimeout(() => this.files.get(path) === null && this.files.delete(path), 15000);
    })();
  }

  /** Has what a run says ready: the short lines, and the moves it names, soonest first. */
  ready(man: boolean, moves: readonly string[]) {
    const key = this.key(man);
    if (!VOICE_TIMES[key]) return;
    this.fetch(key);
    for (const m of moves) if (VOICE_TIMES[key]!.moves[m]) this.fetch(`${key}/${m}`);
  }

  /** The dance is over, or another's picked: its lesson starts from the top the next time. */
  over() {
    this.last = -1;
  }

  /** What's said from this beat on, sent to the audio clock (once a beat). */
  beat(run: readonly RunBeat[], i: number, man: boolean, own: boolean) {
    const b = run[i]!;
    const key = this.key(man);
    const again = i <= this.last && !!b.ready;
    this.last = i;
    if (b.part !== "look" || b.move?.id !== this.owed) this.owed = null;
    const due = this.owed && this.here(`${key}/${this.owed}`) ? sayLate(run, i, this.timesOf(man)) : sayOn(run, i, this.timesOf(man), { again, own });
    for (const s of due) {
      const said = this.say(s, key);
      if (s.move && b.part === "look") this.owed = said ? null : s.move;
    }
  }

  /** One line, or a move's name and how it goes, at speaker time t (the practice room says its own). How long it takes (ms), 0 when it can't. */
  tell(what: Pick<Said, "line" | "move" | "most">, man: boolean, t: number): number {
    const key = this.key(man);
    const times = VOICE_TIMES[key];
    const long = what.move ? times?.moves[what.move]?.[1] : times?.words[what.line ?? ""]?.[1];
    const f = this.files.get(what.move ? `${key}/${what.move}` : key);
    if (!long || !f || f === "coming") return 0;
    this.say({ t, ...what }, key);
    return long * 1000;
  }

  private here(path: string): boolean {
    const f = this.files.get(path);
    return !!f && f !== "coming";
  }

  /** Whether it could be said: not while its recording is still on its way. */
  private say(s: Said, key: string): boolean {
    const t = VOICE_TIMES[key]!;
    const f = this.files.get(s.move ? `${key}/${s.move}` : key);
    const at = s.move ? null : t.words[s.line!];
    if (!f || f === "coming" || (!s.move && !at)) return false;
    if (this.said.push(s.move ?? s.line!) > 60) this.said.shift();
    if (s.move) {
      const [name, whole] = t.moves[s.move]!;
      this.synth.voice(f, s.t, this.late, s.name ? name! : whole!);
    } else if (at) this.synth.voice(f, s.t, at[0]! + this.late, Math.min(at[1]!, (s.most ?? Infinity) / 1000));
    return true;
  }
}
