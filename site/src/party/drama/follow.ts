import { bitsOf } from "./cues";

/**
 * 朗读, 「听着我读」 (Steve on Dec 22: 可以识别我读到哪里了，读到哪就 highlight 到哪): where in the words someone
 * reading them out loud has got to, from what the phone's speech recognition has heard so far.
 *
 * What it hears is never quite the words: the right sound in the wrong character, a word left out, a guess
 * it takes back a moment later. So the last dozen sounds heard are laid along the words around the place
 * they had got to (a local alignment, as for two strands of DNA), and the place moves to where they fit best.
 * A step on takes little to believe; back, or far away, takes a lot: the same words come round again in
 * a vow (我答应你：……), and a reader who repeats a line for effect hasn't gone back to it.
 *
 * Nothing in here touches a screen or a microphone (tests/drama-follow.test.ts).
 */

/** A piece of the words as it's lit: a character (a word, in English) with what's said in the same breath, or a direction. */
export type Piece = { s: string; line: number; ms: number; dir?: boolean };
type Sound = { c: string; /** the piece it is in */ at: number };
type SoundsOf = (c: string) => string[];

const HAN = /[㐀-鿿]/;
const DIGITS = "零一二三四五六七八九";
const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

/** 20: 二十. 1999 (a year, a phone number): one by one. */
export function zhNumber(d: string): string {
  const n = Number(d);
  if (!d || d.length > 3 || (d.length > 1 && d[0] === "0")) return Array.from(d, (x) => DIGITS[Number(x)] ?? "").join("");
  const [h, t, o] = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
  if (n < 10) return DIGITS[n];
  return (h ? `${DIGITS[h]}百` : "") + (t ? `${h || t > 1 ? DIGITS[t] : ""}十` : h && o ? "零" : "") + (o ? DIGITS[o] : "");
}
export function enNumber(d: string): string[] {
  const n = Number(d);
  if (d.length > 2 || (d.length > 1 && d[0] === "0")) return d.length === 4 ? [...enNumber(d.slice(0, 2)), ...enNumber(d.slice(2))] : Array.from(d, (x) => ONES[Number(x)] ?? "");
  return n < 20 ? [ONES[n]] : [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])];
}

/** The sounds in some words, in order. */
export function soundsIn(text: string): string[] {
  const out: string[] = [];
  const zh = HAN.test(text);
  for (const [w] of text.toLowerCase().replace(/[’']/g, "").matchAll(/[㐀-鿿]|\d+|(?:(?![㐀-鿿])\p{L})+/gu)) {
    if (/^\d/.test(w)) out.push(...(zh ? Array.from(zhNumber(w)) : enNumber(w)));
    else out.push(w);
  }
  return out;
}

/** Said nearly alike, and so mixed up by a listener: zh and z, n and l, -ing and -in. */
const blur = (y: string) => y.replace(/^([zcs])h/, "$1").replace(/^n(?=[aeiouv])/, "l").replace(/ng$/, "n").replace(/^h(?=u)/, "f");

/** One wrong letter in a word of four or more, two in a long one. */
function near(a: string, b: string): boolean {
  const most = Math.max(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 4 ? 1 : 0;
  if (!most || Math.abs(a.length - b.length) > most) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= most;
}

/** How many sounds back are looked at. */
const TAIL = { zh: 13, en: 8 };
const GAP = -0.7;
const MISS = -0.8;

export class Follower {
  readonly pieces: Piece[] = [];
  /** the pieces said so far (all of them: `pieces.length`) */
  at = 0;
  private sounds: Sound[] = [];
  /** the next sound to come */
  private next = 0;
  private before: string[] = [];
  private last: string[] = [];
  /** all this session has heard, and how much of that was said before a tap: it has no say any more */
  private all: string[] = [];
  private skip = 0;
  /** sounds heard since the place last moved: lost, if there are many */
  private stray = 0;
  private heard = 0;
  private tail: number;

  constructor(
    lines: string[],
    readonly zh: boolean,
    private soundsOf: SoundsOf = () => [],
  ) {
    this.tail = zh ? TAIL.zh : TAIL.en;
    lines.forEach((text, line) => {
      for (const b of bitsOf(text, zh)) {
        const at = this.pieces.length;
        this.pieces.push({ s: b.s, line, ms: b.ms, dir: b.dir });
        // (a direction in brackets isn't read out)
        if (b.dir) continue;
        // (20 is two sounds in one or two pieces: the first ones share, the last is the last piece's)
        for (const c of soundsIn(b.s)) this.sounds.push({ c, at });
      }
    });
    // (a digit, or a letter, is a piece of its own in a Chinese line)
    if (zh) this.runs();
    this.at = this.upTo(0);
  }

  /** A number, or a word in another alphabet, is one thing said, however many pieces it's lit in. */
  private runs() {
    const out: Sound[] = [];
    const piece = (i: number) => this.pieces[i]?.s ?? "";
    for (let i = 0; i < this.pieces.length; i++) {
      const kind = this.pieces[i].dir ? null : /^\d$/.test(piece(i)) ? /^\d$/ : /^\p{Script=Latin}$/u.test(piece(i)) ? /^[\p{Script=Latin}’']$/u : null;
      if (!kind) {
        out.push(...this.sounds.filter((s) => s.at === i));
        continue;
      }
      let j = i;
      while (kind.test(piece(j + 1))) j++;
      const run = this.pieces.slice(i, j + 1).map((p) => p.s).join("");
      const said = /^\d/.test(run) ? Array.from(zhNumber(run)) : soundsIn(run);
      said.forEach((c, k) => out.push({ c, at: k === said.length - 1 ? j : Math.min(j, i + k) }));
      i = j;
    }
    this.sounds = out;
  }

  /** How many pieces are said once `n` sounds are: what isn't a sound (a mark, a direction) goes with what's before it. */
  private upTo(n: number): number {
    if (n >= this.sounds.length) return this.pieces.length;
    // (a direction before the very first word waits to be read: it isn't lit yet)
    return n === 0 ? 0 : this.sounds[n].at;
  }

  /** Everything there is to say, and the piece each sound is in. */
  get heardAs(): readonly Sound[] {
    return this.sounds;
  }
  /** The line that's being read. */
  get line(): number {
    return this.pieces[Math.min(this.at, this.pieces.length - 1)]?.line ?? 0;
  }
  /** How much is left to say. */
  get left(): number {
    return this.sounds.length - this.next;
  }
  get done(): boolean {
    return this.next >= this.sounds.length;
  }

  /** Someone tapped a word: it's read from there. */
  jump(piece: number) {
    const k = this.sounds.findIndex((s) => s.at >= piece);
    this.next = k < 0 ? this.sounds.length : k;
    this.at = piece;
    this.stray = 0;
    this.before = [];
    this.last = [];
    this.skip = this.all.length;
    this.heard = 0;
  }

  /** The words' own pace, with nobody listening: on to piece `n`. */
  glide(n: number) {
    this.at = Math.max(0, Math.min(this.pieces.length, n));
    const k = this.sounds.findIndex((s) => s.at >= this.at);
    this.next = k < 0 ? this.sounds.length : k;
  }

  private alike(a: string, b: string): number {
    if (a === b) return 2;
    if (!this.zh || !HAN.test(a) || !HAN.test(b)) return near(a, b) ? 1.2 : 0;
    const [x, y] = [this.soundsOf(a), this.soundsOf(b)];
    if (x.some((s) => y.includes(s))) return 1.8;
    return x.some((s) => y.some((t) => blur(s) === blur(t))) ? 1 : 0;
  }

  /**
   * All that has been heard since the ear was last opened, as it stands now (`fresh`: it has just been
   * opened again, and starts from nothing). True when the place has moved.
   */
  hear(text: string, fresh = false): boolean {
    const all = soundsIn(text);
    // the ear starts over now and then by itself: what it had heard is still what came before
    if (fresh || (all.length < this.all.length * 0.6 && all[0] !== this.all[0])) {
      this.before = [...this.before, ...this.last].slice(-this.tail);
      this.heard = 0;
      this.skip = 0;
    }
    this.all = all;
    const now = all.slice(this.skip);
    if (now.length > this.heard) this.stray += now.length - this.heard;
    this.heard = now.length;
    this.last = now;
    if (!now.length) return false;
    const said = [...this.before, ...now].slice(-this.tail);
    // near by, unless it has lost its place
    const lost = this.stray > (this.zh ? 12 : 7);
    const spot = this.fit(said, now.length, lost ? 0 : Math.max(0, this.next - 14), lost ? this.sounds.length : Math.min(this.sounds.length, this.next + (this.zh ? 30 : 16)));
    if (spot === null || spot === this.next) return false;
    this.next = spot;
    this.at = this.upTo(spot);
    this.stray = 0;
    return true;
  }

  /** Where the last sounds end in the words, between `from` and `to`; null: nowhere that can be believed. */
  private fit(said: string[], fresh: number, from: number, to: number): number | null {
    const n = said.length;
    const m = to - from;
    if (!n || !m) return null;
    type Cell = { v: number; hits: number; start: number };
    const none: Cell = { v: 0, hits: 0, start: -1 };
    let above: Cell[] = Array.from({ length: m + 1 }, () => none);
    let best: { v: number; end: number } | null = null;
    for (let i = 1; i <= n; i++) {
      const row: Cell[] = [none];
      for (let j = 1; j <= m; j++) {
        const s = this.alike(said[i - 1], this.sounds[from + j - 1].c);
        const d = above[j - 1];
        let c: Cell = none;
        const take = (v: number, hits: number, start: number) => {
          if (v > c.v) c = { v, hits, start };
        };
        if (s) take(d.v + s, d.hits + 1, d.start < 0 ? j : d.start);
        else if (d.v) take(d.v + MISS, d.hits, d.start);
        if (above[j].v) take(above[j].v + GAP, above[j].hits, above[j].start);
        if (row[j - 1].v) take(row[j - 1].v + GAP, row[j - 1].hits, row[j - 1].start);
        row.push(c);
        // it ends with what was heard last (or the one before: the very last guess is often wrong)
        const late = n - i;
        if (!s || late > 2) continue;
        const end = from + j;
        const by = end - this.next;
        // how much it takes to believe it: a word or two for the next ones, a whole phrase to go back or far
        const near = by > 0 && by <= (this.zh ? 10 : 6);
        const need = near ? (by <= 3 && c.start === this.next - from + 1 ? 1 : 2) : by > 0 ? (by <= (this.zh ? 24 : 12) ? 4 : this.zh ? 7 : 5) : this.zh ? 9 : 6;
        if (c.hits < need || c.hits / (end - from - c.start + 1) < 0.6) continue;
        // (one lone sound right after the ear opened could be anything: it has to be the very next one)
        if (fresh < 2 && c.hits < 2 && by !== 1) continue;
        const far = by > 0 ? 0.04 * by + 0.1 * Math.max(0, by - (this.zh ? 12 : 7)) : 0.5 * (1 - by);
        const v = c.v - Math.min(6, far) - late * 0.9;
        if (!best || v > best.v + 1e-6) best = { v, end };
      }
      above = row;
    }
    return best?.end ?? null;
  }
}
