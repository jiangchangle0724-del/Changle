// What the teacher says, and when: a word on every count of the parts everybody does (the feet's own when
// it's only the feet), the way a dance class is called; what comes next while they're counted in, with
// "seven, eight" on the last two; and while they watch, the move's name and how it goes. In the dances
// with a tune of our own, the next move's name just before it comes. Only the plan, no sound (voice.ts).
import { HALVES } from "../shared/halves";
import type { Cue } from "../shared/realsteps";
import type { RunBeat } from "../shared/show";
import { STEPS } from "../shared/steps";

/** The dances a man teaches (stage/outfits.ts: whose clothes are his): his voice, and hers for the rest. */
const HIS = new Set([
  "song-gangnam-style", "song-cupid-shuffle", "song-cha-cha-slide", "song-ymca", "song-watch-me", "song-hai-cao-wu", "song-dynamite",
  "song-gentleman", "song-zui-xuan-min-zu-feng", "song-yi-xiao-jiang-hu", "song-uptown-funk", "song-cant-stop-the-feeling", "song-gong-xi-fa-cai",
  "square-hard", "pop-hard", "flash-step", "song-wu-dong-qing-chun",
]);
export const manTeaches = (dance: string | null | undefined): boolean => !!dance && HIS.has(dance);

/** How long each short line is, and each move's name and its name and how together (voice-times.ts), in seconds. */
export interface Times {
  words: Readonly<Record<string, readonly number[]>>;
  moves: Readonly<Record<string, readonly number[]>>;
}
export interface Said {
  /** speaker time (ms) */
  t: number;
  /** a short line (voice-lines.ts), or a move: its name and how it goes, or its name alone */
  line?: string;
  move?: string;
  name?: true;
  /** a called word gives way to the next beat's: this long at most (ms) */
  most?: number;
}

/** Between two lines said one after the other (ms). */
const BREATH = 90;
/** A word sits on its beat when it starts a hair before it: its vowel is what's heard as the beat. */
const EARLY = 45;
/** A word may start while the last one dies away (ms). */
const TAIL = 90;

/** The move being shown, said from beat `i` on when its recording has only just come: all of it if there's still time while they watch, or its name. */
export function sayLate(run: readonly RunBeat[], i: number, times: Times): Said[] {
  const b = run[i]!;
  const m = b.part === "look" && b.move ? times.moves[b.move.id] : undefined;
  if (!m) return [];
  const left = (run.slice(i).find((x) => x.part !== "look" || x.n !== b.n)?.t ?? Infinity) + TAIL - b.t;
  if (m[0]! * 1000 > left) return [];
  return [{ t: b.t, move: b.move!.id, ...(m[1]! * 1000 <= left ? {} : { name: true as const }) }];
}

/** The words called on the eight counts: the feet's own or the hands', or the move's. */
export function callsOf(id: string, part: RunBeat["part"]): readonly (Cue | null)[] {
  const half = part === "feet" || part === "hands" ? HALVES[id]?.[part] : undefined;
  return half ?? STEPS[id]?.cue ?? [];
}

/**
 * What to say from beat `i` of the run on (asked once a beat, as it's about to come). `again`: this part
 * has been here before (the host asked for it once more). `own`: the dance has its own tune, so there's
 * room to call the next move in it; over a song's video the teacher only counts everybody in.
 */
export function sayOn(run: readonly RunBeat[], i: number, times: Times, how: { again?: boolean; own?: boolean } = {}): Said[] {
  const b = run[i]!;
  const prev = run[i - 1];
  const long = (line: string) => (times.words[line]?.[1] ?? 0) * 1000;
  const line = (id: string, t = b.t): Said[] => (times.words[id] ? [{ t, line: id }] : []);
  /** a word on this beat */
  const call = (id: string): Said[] => line(id, b.t - EARLY).map((s) => ({ ...s, most: b.ms }));
  if (b.part && b.move) {
    if (!b.ready) {
      if (b.part === "look") return [];
      const cue = callsOf(b.move.id, b.part);
      const word = cue.length ? cue[(b.count - 1) % cue.length] : null;
      // (a word longer than its beat, at full speed, would run into the next)
      if (!word || long(word) > b.ms * 1.3) return [];
      return call(word);
    }
    if (b.part === "look") {
      if (b.count !== 5) return [];
      const n = b.n ?? 1;
      const praise = n > 1 ? [`p${n % 4}`] : [];
      const which = n > 1 && n === b.of ? "last" : `n${n}`;
      const m = times.moves[b.move.id];
      // (its whole look, counting in and all, is what there is to talk in: less of a run-up where the move takes long to say)
      const end = run.slice(i).find((x) => x.part !== "look" || x.n !== b.n)?.t ?? Infinity;
      const starts = how.again ? [["again"], []] : [[...praise, which], praise, [which], []];
      const spend = (words: readonly string[]) => words.reduce((ms, w) => ms + long(w) + BREATH, 0);
      const fits = (words: readonly string[]) => !!m && b.t + spend(words) + m[1]! * 1000 <= end + TAIL;
      const whole = starts.some(fits);
      const words = starts.find(fits) ?? starts[0]!;
      let t = b.t;
      const said: Said[] = [];
      for (const w of words) {
        said.push(...line(w, t));
        t += long(w) + BREATH;
      }
      if (!m) return said;
      // ("watch me" the first time, when there's room for it)
      if (n === 1 && !how.again && whole && t + long("watch") + BREATH + m[1]! * 1000 <= end) {
        said.push(...line("watch", t));
        t += long("watch") + BREATH;
      }
      said.push({ t, move: b.move.id, ...(whole ? {} : { name: true as const }) });
      return said;
    }
    const apart = b.part === "slow" && run.some((x) => x.n === b.n && x.part === "feet");
    const what = how.again ? "again" : b.part === "slow" ? (apart ? "slow" : "with") : b.part;
    if (b.count === 5) return line(what);
    // ("seven, eight", unless what comes next is still being said)
    const five = run[i - (b.count - 5)];
    return b.count >= 7 && five && five.t + long(what) <= b.t - EARLY + TAIL ? call(`c${b.count}`) : [];
  }
  if (b.stage === "warmup" && !prev) return line("warm");
  // (the lesson's over: straight from its last beat, if there's time before the count-in)
  if (prev?.part && !b.part) {
    const count = run.find((x, k) => k >= i && x.stage === "countdown");
    if (b.stage !== "countdown" && (!count || count.t - b.t > long("done") + BREATH)) return line("done");
  }
  if (b.stage === "countdown") {
    // (the last four: five, six, seven, eight)
    const left = run.slice(i).findIndex((x) => x.stage !== "countdown");
    return left >= 1 && left <= 4 ? call(`c${9 - left}`) : [];
  }
  if (b.stage === "cooldown" && prev?.stage !== "cooldown") return line("cool");
  if (b.stage === "dance" && how.own) {
    // the next move by name, on the last beats before it
    const at = run.findIndex((x, k) => k > i && (x.stage !== "dance" || x.move?.id !== b.move?.id));
    const next = at > 0 ? run[at]! : null;
    if (next?.stage === "dance" && next.move && times.moves[next.move.id]) {
      const name = times.moves[next.move.id]![0]! * 1000 + 120;
      const start = next.t - name;
      if (start >= b.t && start < b.t + b.ms && at - i <= 4) return [{ t: start, move: next.move.id, name: true }];
    }
    // now and then, a word for everybody: on the first beat of a move's second time round
    if (b.count === 1 && prev?.move?.id === b.move?.id && b.danceBeat !== null && (b.danceBeat / 8) % 5 === 1) return line(`up${1 + (Math.floor(b.danceBeat / 40) % 3)}`, b.t + 60);
  }
  return [];
}
